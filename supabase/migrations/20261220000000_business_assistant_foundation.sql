-- =====================================================================
-- AL WASEEM Business Assistant: foundation schema
--
-- Security model
--   * Every table has Row Level Security turned on.
--   * Only a signed-in user whose profile role is 'owner' can read or
--     change business data (public.is_owner()).
--   * The first account ever created becomes the owner. Any later
--     account gets the role 'pending' and can see nothing until the
--     owner promotes it (a future feature).
--   * activity_logs can be added to but never edited or deleted.
--   * An outreach message can only be marked as sent when it has an
--     approval whose fingerprint matches the exact text, channel and
--     recipient that were approved. Editing a message after approval
--     cancels that approval.
--   * No figures are invented: the only sample data is created on
--     request by load_demo_data() and every such row has is_demo = true.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Lower-case, strip punctuation and common company words, for duplicate checks.
create or replace function public.normalize_name(p text)
returns text language sql immutable as $$
  select nullif(trim(regexp_replace(
    regexp_replace(lower(coalesce(p, '')),
      '\m(ltd|limited|nig|nigeria|enterprises?|ventures?|services?|company|co|plc|inc|the|and|travels?|tours?|agency|agencies|global|international|intl)\M', ' ', 'g'),
    '[^a-z0-9]+', '', 'g')), '')
$$;

-- Digits only, with a Nigerian leading 0 turned into 234.
create or replace function public.normalize_phone(p text)
returns text language sql immutable as $$
  select nullif(
    case
      when regexp_replace(coalesce(p, ''), '\D', '', 'g') ~ '^0[789]\d{9}$'
        then '234' || substr(regexp_replace(p, '\D', '', 'g'), 2)
      else regexp_replace(coalesce(p, ''), '\D', '', 'g')
    end, '')
$$;

-- "https://www.Example.com/about" -> "example.com"
create or replace function public.normalize_domain(p text)
returns text language sql immutable as $$
  select nullif(split_part(regexp_replace(lower(trim(coalesce(p, ''))), '^(https?://)?(www\.)?', ''), '/', 1), '')
$$;

-- ---------------------------------------------------------------------
-- Profiles and the owner check
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  email text,
  role text not null default 'pending' check (role in ('owner', 'pending')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'owner')
$$;

-- The first account becomes the owner; later ones wait as 'pending'.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('al_waseem_owner'));
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id, new.email, new.raw_user_meta_data ->> 'full_name',
    case when exists (select 1 from public.profiles where role = 'owner') then 'pending' else 'owner' end
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- A user may not promote themselves.
create or replace function public.protect_profile_role()
returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role and not public.is_owner() then
    raise exception 'Only the owner can change roles';
  end if;
  if new.role is distinct from old.role and old.id = auth.uid() then
    raise exception 'You cannot change your own role';
  end if;
  return new;
end $$;
create trigger profiles_protect_role before update on public.profiles
  for each row execute function public.protect_profile_role();

alter table public.profiles enable row level security;
create policy "profiles: read own or owner reads all" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_owner());
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = auth.uid() or public.is_owner())
  with check (id = auth.uid() or public.is_owner());

-- ---------------------------------------------------------------------
-- Settings (one row)
-- ---------------------------------------------------------------------
create table public.app_settings (
  id boolean primary key default true check (id),
  -- Assumptions for "estimated potential revenue". Empty = not estimated.
  est_applications_per_partner_month numeric check (est_applications_per_partner_month >= 0),
  est_margin_per_application numeric check (est_margin_per_application >= 0),
  est_currency text not null default 'NGN' check (est_currency in ('NGN', 'USD', 'EGP')),
  -- Messaging limits
  min_days_between_messages int not null default 3 check (min_days_between_messages between 0 and 60),
  max_unanswered_follow_ups int not null default 3 check (max_unanswered_follow_ups between 0 and 10),
  default_follow_up_days int not null default 4 check (default_follow_up_days between 1 and 60),
  -- AI cost controls
  ai_enabled boolean not null default true,
  ai_daily_request_limit int not null default 40 check (ai_daily_request_limit between 0 and 1000),
  ai_monthly_budget_usd numeric not null default 5 check (ai_monthly_budget_usd >= 0),
  -- How the business introduces itself in drafted messages
  sender_name text,
  sender_title text,
  business_phone text default '+234 814 994 5127',
  business_email text default 'alwaseemglobalsolutions@gmail.com',
  business_website text default 'https://alwaseemglobal.com.ng',
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (true);
create trigger app_settings_updated_at before update on public.app_settings
  for each row execute function public.set_updated_at();
alter table public.app_settings enable row level security;
create policy "settings: owner" on public.app_settings
  for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- ---------------------------------------------------------------------
-- Agencies (prospects, leads and partners: the CRM)
-- ---------------------------------------------------------------------
create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 200),
  contact_person text,
  phone text,
  whatsapp text,
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  website text,
  social_links text,
  city text,
  state text,
  country text not null default 'Nigeria',
  services text[] not null default '{}',
  offers_international boolean,
  egypt_interest_signals text,
  source text not null check (length(trim(source)) > 0),
  source_url text,
  discovered_at date not null default current_date,
  last_contacted_at timestamptz,
  next_follow_up date,
  status text not null default 'new_lead' check (status in (
    'new_lead', 'researching', 'message_prepared', 'awaiting_approval', 'contacted',
    'awaiting_response', 'responded', 'interested', 'negotiating', 'partnership_agreed', 'not_interested')),
  lead_score int check (lead_score between 0 and 100),
  score_reason text,
  score_method text check (score_method in ('rules', 'ai', 'owner')),
  notes text,
  is_demo boolean not null default false,
  norm_name text generated always as (public.normalize_name(name)) stored,
  norm_phone text generated always as (public.normalize_phone(coalesce(whatsapp, phone))) stored,
  norm_domain text generated always as (public.normalize_domain(website)) stored,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index agencies_status_idx on public.agencies (status);
create index agencies_follow_up_idx on public.agencies (next_follow_up);
create index agencies_norm_name_idx on public.agencies (norm_name);
create index agencies_norm_phone_idx on public.agencies (norm_phone);
create index agencies_norm_domain_idx on public.agencies (norm_domain);
create index agencies_email_idx on public.agencies (lower(email));
create trigger agencies_updated_at before update on public.agencies
  for each row execute function public.set_updated_at();
alter table public.agencies enable row level security;
create policy "agencies: owner" on public.agencies
  for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- Possible duplicates of the details given (name, phone, email or website).
create or replace function public.find_agency_duplicates(
  p_name text, p_phone text default null, p_email text default null,
  p_website text default null, p_exclude uuid default null)
returns table (id uuid, name text, city text, status text, match_reason text)
language sql stable security invoker set search_path = public as $$
  select a.id, a.name, a.city, a.status,
    concat_ws(', ',
      case when a.norm_name = public.normalize_name(p_name) then 'same name' end,
      case when a.norm_phone is not null and a.norm_phone = public.normalize_phone(p_phone) then 'same phone' end,
      case when a.email is not null and lower(a.email) = lower(trim(p_email)) then 'same email' end,
      case when a.norm_domain is not null and a.norm_domain = public.normalize_domain(p_website) then 'same website' end)
  from public.agencies a
  where (p_exclude is null or a.id <> p_exclude)
    and (
      a.norm_name = public.normalize_name(p_name)
      or (a.norm_phone is not null and a.norm_phone = public.normalize_phone(p_phone))
      or (a.email is not null and lower(a.email) = lower(trim(p_email)))
      or (a.norm_domain is not null and a.norm_domain = public.normalize_domain(p_website)))
  limit 10
$$;

-- Every group of records that look like the same agency.
create or replace function public.agency_duplicate_groups()
returns table (match_on text, match_value text, agency_ids uuid[], names text[])
language sql stable security invoker set search_path = public as $$
  select 'name', norm_name, array_agg(id order by created_at), array_agg(name order by created_at)
    from public.agencies where norm_name is not null group by norm_name having count(*) > 1
  union all
  select 'phone', norm_phone, array_agg(id order by created_at), array_agg(name order by created_at)
    from public.agencies where norm_phone is not null group by norm_phone having count(*) > 1
  union all
  select 'website', norm_domain, array_agg(id order by created_at), array_agg(name order by created_at)
    from public.agencies where norm_domain is not null group by norm_domain having count(*) > 1
  union all
  select 'email', lower(email), array_agg(id order by created_at), array_agg(name order by created_at)
    from public.agencies where email is not null group by lower(email) having count(*) > 1
$$;

-- Transparent rule-based lead score (0-100) with a written explanation.
create or replace function public.score_agency_rules(p_id uuid)
returns table (score int, reason text)
language plpgsql stable security invoker set search_path = public as $$
declare
  a public.agencies;
  s int := 0;
  r text[] := '{}';
begin
  select * into a from public.agencies where id = p_id;
  if not found then raise exception 'Agency not found'; end if;
  if coalesce(a.whatsapp, a.phone) is not null then s := s + 20; r := array_append(r, 'has a phone/WhatsApp number (+20)');
  else r := array_append(r, 'no phone number recorded (+0)'); end if;
  if a.email is not null then s := s + 10; r := array_append(r, 'has an email address (+10)'); end if;
  if a.website is not null or a.social_links is not null then s := s + 10; r := array_append(r, 'has a website or social page to research (+10)'); end if;
  if a.offers_international then s := s + 20; r := array_append(r, 'offers international travel (+20)');
  elsif a.offers_international is null then r := array_append(r, 'international services not yet confirmed (+0)'); end if;
  if exists (select 1 from unnest(a.services) sv where sv ~* 'visa') then s := s + 15; r := array_append(r, 'already sells visa services (+15)'); end if;
  if a.egypt_interest_signals is not null and length(trim(a.egypt_interest_signals)) > 0 then
    s := s + 15; r := array_append(r, 'public signs of Egypt or Middle East travel (+15)'); end if;
  if a.city ~* '(lagos|abuja|kano|ibadan|port harcourt|kaduna)' then s := s + 10; r := array_append(r, 'based in a major travel market city (+10)'); end if;
  if a.status = 'not_interested' then s := least(s, 10); r := array_append(r, 'said not interested (capped at 10)'); end if;
  return query select least(s, 100), array_to_string(r, '; ');
end $$;

create or replace function public.apply_rule_score(p_id uuid)
returns int language plpgsql security invoker set search_path = public as $$
declare v record;
begin
  select * into v from public.score_agency_rules(p_id);
  update public.agencies set lead_score = v.score, score_reason = v.reason, score_method = 'rules' where id = p_id;
  return v.score;
end $$;

-- ---------------------------------------------------------------------
-- Approvals (must exist before outreach_messages references it)
-- ---------------------------------------------------------------------
create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  action_type text not null check (action_type in (
    'send_whatsapp', 'send_email', 'bulk_message', 'final_quotation', 'payment_or_refund',
    'supplier_commitment', 'visa_submission', 'share_customer_data', 'confirm_booking', 'delete_record')),
  title text not null,
  reason text,
  consequences text,
  details jsonb not null default '{}'::jsonb,   -- exact snapshot of what is being approved
  target_table text,
  target_id uuid,
  fingerprint text,                             -- sha256 of the snapshot; binds approval to exact data
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled', 'executed')),
  requested_by text not null default 'owner' check (requested_by in ('owner', 'ai', 'system')),
  decided_at timestamptz,
  decided_by uuid references auth.users (id) on delete set null,
  decision_note text,
  executed_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index approvals_status_idx on public.approvals (status, created_at desc);
create index approvals_target_idx on public.approvals (target_table, target_id);
alter table public.approvals enable row level security;
create policy "approvals: owner read" on public.approvals for select to authenticated using (public.is_owner());
create policy "approvals: owner insert" on public.approvals for insert to authenticated
  with check (public.is_owner() and status = 'pending');
create policy "approvals: owner update" on public.approvals for update to authenticated
  using (public.is_owner()) with check (public.is_owner());
-- No delete policy: approvals are kept as a record.

-- Decisions can only move forward: pending -> approved/rejected/cancelled, approved -> executed/cancelled.
create or replace function public.guard_approval_transition()
returns trigger language plpgsql as $$
begin
  if new.fingerprint is distinct from old.fingerprint or new.details is distinct from old.details
     or new.action_type is distinct from old.action_type or new.target_id is distinct from old.target_id then
    raise exception 'An approval request cannot be changed after it is created. Create a new one.';
  end if;
  if old.status = new.status then return new; end if;
  if not (
    (old.status = 'pending' and new.status in ('approved', 'rejected', 'cancelled'))
    or (old.status = 'approved' and new.status in ('executed', 'cancelled'))) then
    raise exception 'Approval cannot move from % to %', old.status, new.status;
  end if;
  if new.status in ('approved', 'rejected') then
    new.decided_at := now();
    new.decided_by := auth.uid();
  end if;
  if new.status = 'executed' then new.executed_at := now(); end if;
  return new;
end $$;
create trigger approvals_guard before update on public.approvals
  for each row execute function public.guard_approval_transition();

-- ---------------------------------------------------------------------
-- Outreach messages (drafts, approvals, sent history)
-- ---------------------------------------------------------------------
create table public.outreach_messages (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  channel text not null check (channel in ('whatsapp', 'email')),
  kind text not null default 'introduction' check (kind in ('introduction', 'proposal', 'follow_up', 'reply', 'other')),
  recipient text,                     -- phone number or email address it will go to
  subject text,
  body text not null check (length(trim(body)) > 0 and length(body) <= 8000),
  status text not null default 'draft' check (status in ('draft', 'awaiting_approval', 'approved', 'rejected', 'sent', 'cancelled')),
  approval_id uuid references public.approvals (id) on delete set null,
  generated_by text not null default 'owner' check (generated_by in ('owner', 'ai')),
  ai_rationale text,
  suggested_follow_up_days int check (suggested_follow_up_days between 1 and 60),
  sent_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index outreach_agency_idx on public.outreach_messages (agency_id, created_at desc);
create index outreach_status_idx on public.outreach_messages (status);
create trigger outreach_updated_at before update on public.outreach_messages
  for each row execute function public.set_updated_at();
alter table public.outreach_messages enable row level security;
create policy "outreach: owner" on public.outreach_messages
  for all to authenticated using (public.is_owner()) with check (public.is_owner());

create or replace function public.message_fingerprint(p_channel text, p_recipient text, p_subject text, p_body text)
returns text language sql immutable set search_path = public, extensions as $$
  select encode(extensions.digest(
    coalesce(p_channel, '') || E'\x1f' || coalesce(p_recipient, '') || E'\x1f' ||
    coalesce(p_subject, '') || E'\x1f' || coalesce(p_body, ''), 'sha256'), 'hex')
$$;

-- Communication history (what actually happened, in or out)
create table public.communications (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  direction text not null check (direction in ('outbound', 'inbound', 'note')),
  channel text not null check (channel in ('whatsapp', 'email', 'phone', 'meeting', 'other')),
  summary text not null check (length(trim(summary)) > 0),
  message_id uuid references public.outreach_messages (id) on delete set null,
  occurred_at timestamptz not null default now(),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index communications_agency_idx on public.communications (agency_id, occurred_at desc);
alter table public.communications enable row level security;
create policy "communications: owner" on public.communications
  for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- Follow-ups
create table public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  due_date date not null,
  reason text,
  status text not null default 'pending' check (status in ('pending', 'done', 'skipped')),
  message_id uuid references public.outreach_messages (id) on delete set null,
  completed_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index follow_ups_due_idx on public.follow_ups (status, due_date);
create index follow_ups_agency_idx on public.follow_ups (agency_id);
alter table public.follow_ups enable row level security;
create policy "follow_ups: owner" on public.follow_ups
  for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- Stamp completion time when a follow-up is closed.
create or replace function public.stamp_follow_up_completed()
returns trigger language plpgsql as $$
begin
  if new.status <> 'pending' and new.completed_at is null then new.completed_at := now(); end if;
  if new.status = 'pending' then new.completed_at := null; end if;
  return new;
end $$;
create trigger follow_ups_before before update on public.follow_ups
  for each row execute function public.stamp_follow_up_completed();

-- Keep agencies.next_follow_up equal to the earliest pending follow-up.
create or replace function public.refresh_agency_follow_up()
returns trigger language plpgsql security definer set search_path = public as $$
declare aid uuid := coalesce(new.agency_id, old.agency_id);
begin
  update public.agencies set next_follow_up = (
    select min(due_date) from public.follow_ups where agency_id = aid and status = 'pending')
  where id = aid;
  return null;
end $$;
create trigger follow_ups_after after insert or update or delete on public.follow_ups
  for each row execute function public.refresh_agency_follow_up();

-- ---------------------------------------------------------------------
-- Message rules: fingerprint binding and anti-spam limits
-- ---------------------------------------------------------------------
-- Returns null when a message may be sent to this agency now, or the reason it may not.
create or replace function public.message_block_reason(p_agency uuid, p_kind text)
returns text language plpgsql stable security invoker set search_path = public as $$
declare
  s public.app_settings;
  last_sent timestamptz;
  unanswered int;
  ag public.agencies;
begin
  select * into s from public.app_settings where id;
  select * into ag from public.agencies where id = p_agency;
  if ag.status = 'not_interested' then
    return 'This agency said it is not interested. Change its status first if they asked to hear from you again.';
  end if;
  select max(sent_at) into last_sent from public.outreach_messages where agency_id = p_agency and status = 'sent';
  if last_sent is not null and last_sent > now() - make_interval(days => s.min_days_between_messages) then
    return format('A message was already sent on %s. Your limit is one message every %s days.',
      to_char(last_sent, 'DD Mon YYYY'), s.min_days_between_messages);
  end if;
  if p_kind = 'follow_up' then
    select count(*) into unanswered from public.outreach_messages m
      where m.agency_id = p_agency and m.status = 'sent' and m.kind = 'follow_up'
        and m.sent_at > coalesce((select max(occurred_at) from public.communications c
                                  where c.agency_id = p_agency and c.direction = 'inbound'), '-infinity');
    if unanswered >= s.max_unanswered_follow_ups then
      return format('%s follow-ups have already gone without a reply (your limit is %s). Record their reply, or stop following up.',
        unanswered, s.max_unanswered_follow_ups);
    end if;
  end if;
  return null;
end $$;

create or replace function public.guard_outreach_message()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare
  ap public.approvals;
  fp text;
  blocked text;
begin
  fp := public.message_fingerprint(new.channel, new.recipient, new.subject, new.body);

  if tg_op = 'INSERT' then
    if new.status not in ('draft', 'awaiting_approval') then
      raise exception 'New messages must start as drafts';
    end if;
    return new;
  end if;

  -- Content changed after it was submitted or approved: cancel the approval, back to draft.
  if (new.body, new.subject, new.recipient, new.channel) is distinct from (old.body, old.subject, old.recipient, old.channel) then
    if old.status = 'sent' then raise exception 'A sent message cannot be edited'; end if;
    if old.approval_id is not null then
      update public.approvals set status = 'cancelled', decision_note = 'Message edited after the request'
        where id = old.approval_id and status in ('pending', 'approved');
    end if;
    new.approval_id := null;
    new.status := 'draft';
    return new;
  end if;

  if new.status = old.status then return new; end if;

  if old.status = 'sent' then raise exception 'A sent message cannot change status'; end if;

  if new.status in ('approved', 'sent') then
    select * into ap from public.approvals where id = new.approval_id;
    if not found or ap.target_id <> new.id or ap.fingerprint <> fp then
      raise exception 'This message has no approval that matches its exact content';
    end if;
    if new.status = 'approved' and ap.status <> 'approved' then
      raise exception 'The approval request is %', ap.status;
    end if;
    if new.status = 'sent' then
      if ap.status <> 'approved' then raise exception 'The approval request is %', ap.status; end if;
      blocked := public.message_block_reason(new.agency_id, new.kind);
      if blocked is not null then raise exception '%', blocked; end if;
      new.sent_at := now();
      update public.approvals set status = 'executed' where id = ap.id;
    end if;
  end if;
  return new;
end $$;
create trigger outreach_guard before insert or update on public.outreach_messages
  for each row execute function public.guard_outreach_message();

-- Ask the owner to approve a message: creates an approval bound to its exact content.
create or replace function public.request_message_approval(p_message uuid, p_reason text default null)
returns uuid language plpgsql security invoker set search_path = public as $$
declare
  m public.outreach_messages;
  ag public.agencies;
  ap_id uuid;
  blocked text;
begin
  if not public.is_owner() then raise exception 'Not allowed'; end if;
  select * into m from public.outreach_messages where id = p_message for update;
  if not found then raise exception 'Message not found'; end if;
  if m.status not in ('draft', 'rejected') then raise exception 'Only drafts can be sent for approval (this one is %)', m.status; end if;
  if m.recipient is null or length(trim(m.recipient)) = 0 then
    raise exception 'Add the phone number or email address it will be sent to';
  end if;
  select * into ag from public.agencies where id = m.agency_id;
  blocked := public.message_block_reason(m.agency_id, m.kind);

  insert into public.approvals (action_type, title, reason, consequences, details, target_table, target_id, fingerprint, requested_by, is_demo)
  values (
    case m.channel when 'whatsapp' then 'send_whatsapp' else 'send_email' end,
    format('Send %s %s to %s', m.kind, case m.channel when 'whatsapp' then 'WhatsApp message' else 'email' end, ag.name),
    coalesce(p_reason, m.ai_rationale, 'Partnership outreach'),
    concat_ws(' ',
      'Once approved, you can send this exact text to ' || m.recipient || '. It will be recorded as sent and a follow-up will be scheduled.',
      'Any later edit cancels this approval.',
      case when blocked is not null then 'Warning: ' || blocked end),
    jsonb_build_object('agency', ag.name, 'agency_id', ag.id, 'channel', m.channel, 'kind', m.kind,
                       'recipient', m.recipient, 'subject', m.subject, 'body', m.body, 'generated_by', m.generated_by),
    'outreach_messages', m.id,
    public.message_fingerprint(m.channel, m.recipient, m.subject, m.body),
    case m.generated_by when 'ai' then 'ai' else 'owner' end,
    m.is_demo)
  returning id into ap_id;

  if m.approval_id is not null then
    update public.approvals set status = 'cancelled', decision_note = 'Replaced by a new request'
      where id = m.approval_id and status in ('pending', 'approved');
  end if;
  update public.outreach_messages set status = 'awaiting_approval', approval_id = ap_id where id = m.id;
  update public.agencies set status = 'awaiting_approval'
    where id = m.agency_id and status in ('new_lead', 'researching', 'message_prepared');
  return ap_id;
end $$;

-- Owner decision on an approval. For messages, the message status follows.
create or replace function public.decide_approval(p_approval uuid, p_approve boolean, p_note text default null)
returns text language plpgsql security invoker set search_path = public as $$
declare ap public.approvals;
begin
  if not public.is_owner() then raise exception 'Not allowed'; end if;
  select * into ap from public.approvals where id = p_approval for update;
  if not found then raise exception 'Approval not found'; end if;
  if ap.status <> 'pending' then raise exception 'This request is already %', ap.status; end if;
  update public.approvals set status = case when p_approve then 'approved' else 'rejected' end,
    decision_note = p_note where id = p_approval;
  if ap.target_table = 'outreach_messages' then
    update public.outreach_messages set status = case when p_approve then 'approved' else 'rejected' end
      where id = ap.target_id and approval_id = ap.id;
  end if;
  return case when p_approve then 'approved' else 'rejected' end;
end $$;

-- Record that an approved message has been sent (by the owner, from WhatsApp or email).
-- Updates the agency, logs the communication and schedules the next follow-up.
create or replace function public.mark_message_sent(p_message uuid, p_follow_up_days int default null)
returns uuid language plpgsql security invoker set search_path = public as $$
declare
  m public.outreach_messages;
  s public.app_settings;
  fu_id uuid;
  days int;
begin
  if not public.is_owner() then raise exception 'Not allowed'; end if;
  select * into s from public.app_settings where id;
  update public.outreach_messages set status = 'sent' where id = p_message returning * into m;
  if not found then raise exception 'Message not found'; end if;

  insert into public.communications (agency_id, direction, channel, summary, message_id, is_demo)
  values (m.agency_id, 'outbound', m.channel,
          initcap(replace(m.kind, '_', ' ')) || ' sent' || coalesce(': ' || m.subject, ''), m.id, m.is_demo);

  update public.agencies set last_contacted_at = now(),
    status = case when status in ('new_lead', 'researching', 'message_prepared', 'awaiting_approval', 'contacted')
                  then 'awaiting_response' else status end
  where id = m.agency_id;

  -- Close follow-ups that this message answered, then schedule the next one.
  update public.follow_ups set status = 'done', message_id = m.id
    where agency_id = m.agency_id and status = 'pending' and due_date <= current_date + 1;
  days := coalesce(p_follow_up_days, m.suggested_follow_up_days, s.default_follow_up_days);
  insert into public.follow_ups (agency_id, due_date, reason, is_demo)
  values (m.agency_id, current_date + days, 'No reply yet to the ' || replace(m.kind, '_', ' ') || ' sent on ' || to_char(now(), 'DD Mon'), m.is_demo)
  returning id into fu_id;
  return fu_id;
end $$;

-- Record a reply from an agency.
create or replace function public.record_reply(p_agency uuid, p_channel text, p_summary text, p_new_status text default 'responded')
returns void language plpgsql security invoker set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'Not allowed'; end if;
  insert into public.communications (agency_id, direction, channel, summary)
  values (p_agency, 'inbound', p_channel, p_summary);
  update public.agencies set status = coalesce(p_new_status, status) where id = p_agency;
  update public.follow_ups set status = 'skipped', reason = coalesce(reason, '') || ' (they replied)'
    where agency_id = p_agency and status = 'pending';
end $$;

-- ---------------------------------------------------------------------
-- Market intelligence (publicly advertised RETAIL prices only)
-- ---------------------------------------------------------------------
create table public.competitor_prices (
  id uuid primary key default gen_random_uuid(),
  competitor_name text not null check (length(trim(competitor_name)) > 1),
  agency_id uuid references public.agencies (id) on delete set null,
  visa_category text not null check (visa_category in (
    'visa_on_arrival_approval', 'otb_only', 'tourist_sticker', 'student', 'business', 'package', 'other')),
  advertised_price numeric check (advertised_price is null or advertised_price >= 0),
  currency text not null default 'NGN' check (currency in ('NGN', 'USD', 'EGP')),
  price_basis text not null default 'advertised_retail' check (price_basis in ('advertised_retail', 'quoted_on_enquiry')),
  services_included text,
  otb_mentioned boolean,
  processing_time text,
  source_url text,
  source_description text,
  checked_at date not null default current_date,
  notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  constraint competitor_source_required check (source_url is not null or source_description is not null)
);
create index competitor_prices_cat_idx on public.competitor_prices (visa_category, checked_at desc);
alter table public.competitor_prices enable row level security;
create policy "competitor_prices: owner" on public.competitor_prices
  for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- ---------------------------------------------------------------------
-- Suppliers (CONFIDENTIAL: owner only, never sent to the AI)
-- ---------------------------------------------------------------------
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  country text not null default 'Egypt',
  contact_name text,
  phone text,
  email text,
  services text,
  processing_requirements text,
  turnaround text,
  payment_terms text,
  refund_conditions text,
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger suppliers_updated_at before update on public.suppliers
  for each row execute function public.set_updated_at();
alter table public.suppliers enable row level security;
create policy "suppliers: owner" on public.suppliers
  for all to authenticated using (public.is_owner()) with check (public.is_owner());

create table public.supplier_quotes (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers (id) on delete cascade,
  service text not null,
  price numeric not null check (price >= 0),
  currency text not null default 'USD' check (currency in ('NGN', 'USD', 'EGP')),
  valid_from date default current_date,
  valid_until date,
  notes text,
  created_at timestamptz not null default now()
);
create index supplier_quotes_supplier_idx on public.supplier_quotes (supplier_id);
alter table public.supplier_quotes enable row level security;
create policy "supplier_quotes: owner" on public.supplier_quotes
  for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- ---------------------------------------------------------------------
-- AI usage and saved AI outputs (reports, analyst answers)
-- ---------------------------------------------------------------------
create table public.ai_tasks (
  id uuid primary key default gen_random_uuid(),
  task_type text not null,
  agency_id uuid references public.agencies (id) on delete set null,
  prompt_summary text,
  output text,
  model text,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  est_cost_usd numeric not null default 0,
  status text not null default 'ok' check (status in ('ok', 'error', 'blocked')),
  error text,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index ai_tasks_created_idx on public.ai_tasks (created_at desc);
alter table public.ai_tasks enable row level security;
create policy "ai_tasks: owner read" on public.ai_tasks for select to authenticated using (public.is_owner());
-- Rows are written by the server-side AI function only (service role).

create table public.saved_reports (
  id uuid primary key default gen_random_uuid(),
  report_type text not null,
  title text not null,
  content text not null,
  generated_by text not null default 'owner' check (generated_by in ('owner', 'ai', 'system')),
  created_at timestamptz not null default now()
);
alter table public.saved_reports enable row level security;
create policy "saved_reports: owner" on public.saved_reports
  for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- ---------------------------------------------------------------------
-- Activity log (append-only audit trail, written by triggers)
-- ---------------------------------------------------------------------
create table public.activity_logs (
  id bigint generated always as identity primary key,
  actor_id uuid default auth.uid(),
  actor text not null default 'owner' check (actor in ('owner', 'ai', 'system')),
  action text not null,
  entity_type text,
  entity_id uuid,
  summary text not null,
  details jsonb,
  created_at timestamptz not null default now()
);
create index activity_logs_created_idx on public.activity_logs (created_at desc);
create index activity_logs_entity_idx on public.activity_logs (entity_type, entity_id);
alter table public.activity_logs enable row level security;
create policy "activity: owner read" on public.activity_logs for select to authenticated using (public.is_owner());
create policy "activity: owner insert" on public.activity_logs for insert to authenticated
  with check (public.is_owner() and actor = 'owner');
-- No update or delete policies: the log cannot be altered from the app.

create or replace function public.log_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  rec jsonb := to_jsonb(coalesce(new, old));
  label text;
  act text := lower(tg_op);
  summ text;
  dets jsonb := null;
  who text := case when auth.uid() is null then 'system' else 'owner' end;
  verb text := case tg_op when 'INSERT' then 'Added' when 'UPDATE' then 'Updated' else 'Deleted' end;
begin
  label := coalesce(rec ->> 'name', rec ->> 'title', rec ->> 'competitor_name', rec ->> 'summary', rec ->> 'id');
  if tg_table_name = 'agencies' then
    if tg_op = 'UPDATE' and new.status is distinct from old.status then
      act := 'status_change';
      summ := format('%s: %s → %s', new.name, replace(old.status, '_', ' '), replace(new.status, '_', ' '));
    elsif tg_op = 'UPDATE' then
      -- Skip routine automatic updates (follow-up dates, scores, timestamps).
      if (to_jsonb(new) - '{updated_at,next_follow_up,last_contacted_at,lead_score,score_reason,score_method}'::text[])
         = (to_jsonb(old) - '{updated_at,next_follow_up,last_contacted_at,lead_score,score_reason,score_method}'::text[]) then
        return null;
      end if;
      summ := 'Agency updated: ' || new.name;
    elsif tg_op = 'INSERT' then summ := 'Agency added: ' || new.name || ' (source: ' || new.source || ')';
    else summ := 'Agency deleted: ' || old.name; dets := rec;
    end if;
  elsif tg_table_name = 'outreach_messages' then
    if tg_op = 'UPDATE' and new.status is distinct from old.status then
      act := 'message_' || new.status;
      summ := format('%s %s %s', initcap(replace(new.kind, '_', ' ')), new.channel, replace(new.status, '_', ' '));
    elsif tg_op = 'INSERT' then
      summ := format('%s %s drafted by %s', initcap(replace(new.kind, '_', ' ')), new.channel, new.generated_by);
      if new.generated_by = 'ai' then who := 'ai'; end if;
    elsif tg_op = 'DELETE' then summ := 'Message deleted';
    else return null;
    end if;
    dets := jsonb_build_object('agency_id', coalesce(new.agency_id, old.agency_id));
  elsif tg_table_name = 'approvals' then
    if tg_op = 'INSERT' then summ := 'Approval requested: ' || new.title;
    elsif new.status is distinct from old.status then
      act := 'approval_' || new.status; summ := initcap(new.status) || ': ' || new.title;
      dets := jsonb_build_object('note', new.decision_note, 'fingerprint', new.fingerprint);
    else return null;
    end if;
  elsif tg_table_name = 'app_settings' then
    summ := 'Settings updated';
  elsif tg_table_name in ('suppliers', 'supplier_quotes') then
    -- Never copy confidential supplier contents into the log.
    summ := verb || ' ' || replace(replace(tg_table_name, 'supplier_quotes', 'supplier price'), 'suppliers', 'supplier') || ' (details kept private)';
  else
    summ := verb || ' ' || replace(tg_table_name, '_', ' ') || coalesce(': ' || left(label, 120), '');
    if tg_op = 'DELETE' then dets := rec; end if;
  end if;
  if coalesce((rec ->> 'is_demo')::boolean, false) then summ := '[Demo] ' || summ; end if;
  insert into public.activity_logs (actor_id, actor, action, entity_type, entity_id, summary, details)
  values (auth.uid(), who, act, tg_table_name,
    case when (rec ->> 'id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then (rec ->> 'id')::uuid end,
    summ, dets);
  return null;
end $$;

create trigger log_agencies after insert or update or delete on public.agencies for each row execute function public.log_change();
create trigger log_outreach after insert or update or delete on public.outreach_messages for each row execute function public.log_change();
create trigger log_approvals after insert or update on public.approvals for each row execute function public.log_change();
create trigger log_competitors after insert or delete on public.competitor_prices for each row execute function public.log_change();
create trigger log_suppliers after insert or update or delete on public.suppliers for each row execute function public.log_change();
create trigger log_supplier_quotes after insert or update or delete on public.supplier_quotes for each row execute function public.log_change();
create trigger log_settings after update on public.app_settings for each row execute function public.log_change();

-- ---------------------------------------------------------------------
-- Dashboard figures (all counted from real rows)
-- ---------------------------------------------------------------------
create or replace function public.dashboard_stats(p_include_demo boolean default true)
returns jsonb language sql stable security invoker set search_path = public as $$
  with a as (select * from public.agencies where p_include_demo or not is_demo),
  s as (select * from public.app_settings where id)
  select jsonb_build_object(
    'total', (select count(*) from a),
    'new_leads_30d', (select count(*) from a where created_at > now() - interval '30 days'),
    'new_leads', (select count(*) from a where status in ('new_lead', 'researching')),
    'contacted', (select count(*) from a where last_contacted_at is not null),
    'contacted_this_month', (select count(distinct m.agency_id) from public.outreach_messages m join a on a.id = m.agency_id
                             where m.status = 'sent' and m.sent_at >= date_trunc('month', now())),
    'pending_responses', (select count(*) from a where status in ('contacted', 'awaiting_response')),
    'interested', (select count(*) from a where status in ('interested', 'negotiating')),
    'partners', (select count(*) from a where status = 'partnership_agreed'),
    'not_interested', (select count(*) from a where status = 'not_interested'),
    'follow_ups_due', (select count(*) from public.follow_ups f join a on a.id = f.agency_id
                       where f.status = 'pending' and f.due_date <= current_date),
    'follow_ups_overdue', (select count(*) from public.follow_ups f join a on a.id = f.agency_id
                           where f.status = 'pending' and f.due_date < current_date),
    'approvals_pending', (select count(*) from public.approvals where status = 'pending' and (p_include_demo or not is_demo)),
    'demo_rows', (select count(*) from public.agencies where is_demo),
    'by_status', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select status, count(*) n from a group by status) x),
    'revenue', (select case when s.est_applications_per_partner_month is null or s.est_margin_per_application is null then null
                  else jsonb_build_object(
                    'currency', s.est_currency,
                    'per_partner', s.est_applications_per_partner_month * s.est_margin_per_application,
                    'partners_monthly', (select count(*) from a where status = 'partnership_agreed') * s.est_applications_per_partner_month * s.est_margin_per_application,
                    'pipeline_monthly', (select count(*) from a where status in ('interested', 'negotiating')) * s.est_applications_per_partner_month * s.est_margin_per_application,
                    'applications', s.est_applications_per_partner_month, 'margin', s.est_margin_per_application)
                  end from s)
  )
$$;

-- ---------------------------------------------------------------------
-- Demonstration data (clearly labelled, removable)
-- ---------------------------------------------------------------------
create or replace function public.load_demo_data()
returns int language plpgsql security invoker set search_path = public as $$
declare a1 uuid; a2 uuid; a3 uuid; a4 uuid;
begin
  if not public.is_owner() then raise exception 'Not allowed'; end if;
  if exists (select 1 from public.agencies where is_demo) then return 0; end if;
  insert into public.agencies (name, contact_person, phone, city, state, services, offers_international, source, status, notes, is_demo)
  values ('[DEMO] Example Travels Lagos', 'Demo Contact', '+234 800 000 0001', 'Lagos', 'Lagos', '{flights,visa assistance}', true,
          'Demonstration data (not a real agency)', 'new_lead', 'Demonstration record. Delete with "Remove demo data".', true)
  returning id into a1;
  insert into public.agencies (name, phone, email, city, state, services, offers_international, egypt_interest_signals, source, status, last_contacted_at, is_demo)
  values ('[DEMO] Sample Tours Abuja', '+234 800 000 0002', 'demo@example.com', 'Abuja', 'FCT', '{flights,tours,visa assistance}', true,
          'Demo: advertises Dubai and Cairo packages', 'Demonstration data (not a real agency)', 'awaiting_response', now() - interval '6 days', true)
  returning id into a2;
  insert into public.agencies (name, phone, city, state, services, offers_international, source, status, is_demo)
  values ('[DEMO] Placeholder Voyages Kano', '+234 800 000 0003', 'Kano', 'Kano', '{hajj and umrah,flights}', true,
          'Demonstration data (not a real agency)', 'interested', true)
  returning id into a3;
  insert into public.agencies (name, city, state, services, source, status, is_demo)
  values ('[DEMO] Test Travel Port Harcourt', 'Port Harcourt', 'Rivers', '{flights}', 'Demonstration data (not a real agency)', 'researching', true)
  returning id into a4;
  insert into public.follow_ups (agency_id, due_date, reason, is_demo)
  values (a2, current_date - 1, 'Demo: no reply to introduction', true), (a3, current_date + 2, 'Demo: send rate card', true);
  insert into public.communications (agency_id, direction, channel, summary, occurred_at, is_demo)
  values (a2, 'outbound', 'whatsapp', 'Demo: introduction sent', now() - interval '6 days', true),
         (a3, 'inbound', 'whatsapp', 'Demo: asked for turnaround time and price list', now() - interval '2 days', true);
  insert into public.competitor_prices (competitor_name, visa_category, advertised_price, currency, otb_mentioned, processing_time, source_description, notes, is_demo)
  values ('[DEMO] Example competitor A', 'visa_on_arrival_approval', 100000, 'NGN', true, '3-5 working days', 'Demonstration data, not a real advert', 'Demo row', true),
         ('[DEMO] Example competitor B', 'visa_on_arrival_approval', 120000, 'NGN', false, '5-7 working days', 'Demonstration data, not a real advert', 'Demo row', true);
  perform public.apply_rule_score(x) from unnest(array[a1, a2, a3, a4]) x;
  return 4;
end $$;

create or replace function public.clear_demo_data()
returns int language plpgsql security invoker set search_path = public as $$
declare n int;
begin
  if not public.is_owner() then raise exception 'Not allowed'; end if;
  update public.approvals set status = 'cancelled', decision_note = 'Demo data removed' where is_demo and status in ('pending', 'approved');
  delete from public.competitor_prices where is_demo;
  delete from public.agencies where is_demo;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------------
-- Grants: signed-in users only (RLS then limits them to the owner).
-- ---------------------------------------------------------------------
-- Explicit grants, so the app works whether or not the project exposes new tables automatically.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from anon, public;
grant execute on all functions in schema public to authenticated, service_role;
