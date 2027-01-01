-- 100 Days Prayer Consistency Challenge: tables, constraints and indexes.
-- Access rules live in ..._security.sql; behaviour lives in ..._functions.sql.

create schema if not exists private;
revoke all on schema private from public;

-- Nothing in this project is exposed unless it is granted explicitly.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  full_name   text not null check (char_length(full_name) between 1 and 120),
  phone       text check (phone ~ '^\+?[0-9 ()\-]{6,25}$'),
  country     text check (country ~ '^[A-Z]{2}$'),
  time_zone   text not null default 'UTC',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index profiles_email_key on public.profiles (lower(email));

-- viewer: aggregate reports only. manager: runs the challenge.
-- super_admin: also settings, administrator accounts, templates and the audit log.
create table public.admin_roles (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  role        text not null check (role in ('viewer', 'manager', 'super_admin')),
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index admin_roles_created_by_idx on public.admin_roles (created_by);

create table public.challenges (
  id                      uuid primary key default gen_random_uuid(),
  edition                 smallint not null unique check (edition > 0),
  title                   text not null check (char_length(title) between 3 and 120),
  status                  text not null default 'draft'
                          check (status in ('draft', 'registration_open', 'registration_closed', 'archived')),
  is_current              boolean not null default false,
  start_date              date,
  duration_days           smallint not null default 100 check (duration_days = 100),
  end_date                date generated always as (start_date + 99) stored,
  capacity                smallint not null default 100 check (capacity between 1 and 100),
  -- The published certificate requirement. Must be set before registration opens.
  min_completed_days      smallint check (min_completed_days between 1 and 100),
  -- Yesterday may still be recorded until this hour of the participant's morning.
  late_log_hours          smallint not null default 12 check (late_log_hours between 0 and 23),
  undo_window_minutes     smallint not null default 30 check (undo_window_minutes between 0 and 1440),
  correction_window_days  smallint not null default 7 check (correction_window_days between 0 and 30),
  contact_email           text check (contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  contact_phone           text check (char_length(contact_phone) <= 40),
  -- Confirms that the Foundation has reviewed the religious wording shown to participants.
  content_approved        boolean not null default false,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);
create unique index challenges_one_current on public.challenges (is_current) where is_current;

create table public.enrollments (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null references public.profiles (id) on delete cascade,
  challenge_id            uuid not null references public.challenges (id) on delete restrict,
  status                  text not null default 'pending'
                          check (status in ('pending', 'approved', 'rejected', 'withdrawn', 'removed')),
  added_manually          boolean not null default false,
  guidelines_accepted_at  timestamptz,
  reviewed_by             uuid references public.profiles (id) on delete set null,
  reviewed_at             timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  unique (user_id, challenge_id)
);
create index enrollments_challenge_status_idx on public.enrollments (challenge_id, status, created_at);
create index enrollments_reviewed_by_idx on public.enrollments (reviewed_by);

create table public.commitment_types (
  id              uuid primary key default gen_random_uuid(),
  name            text not null unique check (char_length(name) between 2 and 80),
  description     text not null check (char_length(description) between 10 and 600),
  requires_label  boolean not null default false,
  is_active       boolean not null default true,
  sort_order      smallint not null default 100,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.prayer_commitments (
  id             uuid primary key default gen_random_uuid(),
  enrollment_id  uuid not null unique references public.enrollments (id) on delete cascade,
  type_id        uuid not null references public.commitment_types (id) on delete restrict,
  custom_label   text check (char_length(custom_label) between 3 and 120),
  status         text not null check (status in ('pending', 'confirmed', 'declined')),
  confirmed_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index prayer_commitments_type_idx on public.prayer_commitments (type_id);

create table public.commitment_change_requests (
  id             uuid primary key default gen_random_uuid(),
  enrollment_id  uuid not null references public.enrollments (id) on delete cascade,
  from_type_id   uuid not null references public.commitment_types (id) on delete restrict,
  to_type_id     uuid not null references public.commitment_types (id) on delete restrict,
  custom_label   text check (char_length(custom_label) between 3 and 120),
  reason         text not null check (char_length(reason) between 3 and 300),
  state          text not null default 'pending' check (state in ('pending', 'approved', 'declined')),
  decided_by     uuid references public.profiles (id) on delete set null,
  decided_at     timestamptz,
  created_at     timestamptz not null default now()
);
create unique index commitment_change_one_pending
  on public.commitment_change_requests (enrollment_id) where state = 'pending';
create index commitment_change_from_idx on public.commitment_change_requests (from_type_id);
create index commitment_change_to_idx on public.commitment_change_requests (to_type_id);
create index commitment_change_decided_by_idx on public.commitment_change_requests (decided_by);

-- One row per participant per challenge date. Rows are never deleted by the
-- application: an undone entry is marked withdrawn.
create table public.daily_logs (
  id             uuid primary key default gen_random_uuid(),
  enrollment_id  uuid not null references public.enrollments (id) on delete cascade,
  log_date       date not null,
  status         text not null default 'completed' check (status in ('completed', 'withdrawn')),
  source         text not null default 'participant' check (source in ('participant', 'correction')),
  completed_at   timestamptz not null default now(),
  withdrawn_at   timestamptz,
  created_at     timestamptz not null default now(),
  unique (enrollment_id, log_date)
);

create table public.log_correction_requests (
  id              uuid primary key default gen_random_uuid(),
  enrollment_id   uuid not null references public.enrollments (id) on delete cascade,
  log_date        date not null,
  mark_completed  boolean not null,
  reason          text check (char_length(reason) <= 300),
  state           text not null default 'pending' check (state in ('pending', 'approved', 'declined')),
  decided_by      uuid references public.profiles (id) on delete set null,
  decided_at      timestamptz,
  created_at      timestamptz not null default now()
);
create unique index log_correction_one_pending
  on public.log_correction_requests (enrollment_id, log_date) where state = 'pending';
create index log_correction_decided_by_idx on public.log_correction_requests (decided_by);

create table public.announcements (
  id                  uuid primary key default gen_random_uuid(),
  challenge_id        uuid not null references public.challenges (id) on delete cascade,
  title               text not null check (char_length(title) between 3 and 140),
  body                text not null check (char_length(body) between 3 and 5000),
  email_participants  boolean not null default false,
  published_at        timestamptz,
  created_by          uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index announcements_challenge_idx on public.announcements (challenge_id, published_at desc);
create index announcements_created_by_idx on public.announcements (created_by);

create table public.notification_preferences (
  user_id                  uuid primary key references public.profiles (id) on delete cascade,
  daily_reminder           boolean not null default true,
  reminder_hour            smallint not null default 20 check (reminder_hour between 0 and 23),
  completion_confirmation  boolean not null default false,
  milestones               boolean not null default true,
  announcements            boolean not null default true,
  unsubscribe_token        uuid not null unique default gen_random_uuid(),
  updated_at               timestamptz not null default now()
);

create table public.notification_templates (
  kind         text primary key,
  label        text not null,
  description  text not null,
  enabled      boolean not null default true,
  subject      text not null check (char_length(subject) between 3 and 150),
  body         text not null check (char_length(body) between 3 and 3000),
  sort_order   smallint not null default 100,
  updated_at   timestamptz not null default now()
);

-- Outbox. Rows are queued by the database and delivered by /api/cron/notifications.
create table public.notifications (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  challenge_id     uuid references public.challenges (id) on delete cascade,
  kind             text not null references public.notification_templates (kind),
  dedupe_key       text not null unique,
  payload          jsonb not null default '{}',
  status           text not null default 'queued'
                   check (status in ('queued', 'sending', 'sent', 'failed', 'skipped')),
  attempts         smallint not null default 0,
  next_attempt_at  timestamptz not null default now(),
  claimed_at       timestamptz,
  sent_at          timestamptz,
  last_error       text,
  created_at       timestamptz not null default now()
);
create index notifications_due_idx on public.notifications (next_attempt_at) where status in ('queued', 'sending');
create index notifications_user_idx on public.notifications (user_id);
create index notifications_challenge_idx on public.notifications (challenge_id);

create table public.certificates (
  id                uuid primary key default gen_random_uuid(),
  enrollment_id     uuid not null unique references public.enrollments (id) on delete cascade,
  reference         text not null unique,
  participant_name  text not null,
  required_days     smallint not null,
  completion_date   date not null,
  issued_by         uuid references public.profiles (id) on delete set null,
  issued_at         timestamptz not null default now(),
  revoked_at        timestamptz
);
create index certificates_issued_by_idx on public.certificates (issued_by);

-- Append-only. Holds identifiers and changed settings, never names or prayer records.
create table public.audit_logs (
  id           uuid primary key default gen_random_uuid(),
  actor_id     uuid,
  action       text not null,
  entity_type  text not null,
  entity_id    text,
  details      jsonb not null default '{}',
  created_at   timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
