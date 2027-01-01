import type { Metadata } from 'next';
import Link from 'next/link';
import { createEdition, makeCurrent, saveChallenge } from '@/actions/admin';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { Checkbox, Field, PageTitle, Select } from '@/components/ui';
import { getEdition } from '@/lib/admin-data';
import { formatHour } from '@/lib/format';
import { requireAdmin } from '@/lib/session';
export const metadata: Metadata = { title: 'Challenge settings' };

export default async function ChallengeSettings({ searchParams }: PageProps<'/admin/settings'>) {
  const { db } = await requireAdmin(3);
  const { all, challenge: c } = await getEdition(db, (await searchParams).edition);
  return (
    <div className="space-y-6">
      <PageTitle title="Challenge settings">{c && `Edition ${c.edition}${c.is_current ? ', shown on the website' : ''}`}</PageTitle>
      {all.length > 1 && <p className="flex flex-wrap gap-4">{all.map((x) => <Link key={x.id} className="link" href={`?edition=${x.edition}`}>Edition {x.edition}{x.is_current ? ' (current)' : ''}</Link>)}</p>}
      {c && <section className="panel"><ActionForm key={c.id} action={saveChallenge} className="space-y-5">
        <input type="hidden" name="id" value={c.id} />
        <Field label="Title" name="title" defaultValue={c.title} required minLength={3} maxLength={120} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Start date (day 1)" name="start_date" type="date" defaultValue={c.start_date ?? ''} hint="Day 100 is 99 days later. Fixed once the challenge begins." />
          <Field label="Certificate requirement" name="min_completed_days" type="number" min={1} max={100} defaultValue={c.min_completed_days ?? ''} hint="Days that must be recorded, out of 100. Shown publicly and fixed once the challenge begins." />
          <Field label="Places" name="capacity" type="number" min={1} max={100} defaultValue={c.capacity} required hint="100 at most." />
          <Select label="Yesterday can be recorded until" name="late_log_hours" defaultValue={c.late_log_hours} hint="In the participant's own time zone.">{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{h === 0 ? 'Not allowed' : formatHour(h)}</option>)}</Select>
          <Field label="Undo time, in minutes" name="undo_window_minutes" type="number" min={0} max={1440} defaultValue={c.undo_window_minutes} required hint="For a button pressed by mistake." />
          <Field label="Corrections allowed for, in days" name="correction_window_days" type="number" min={0} max={30} defaultValue={c.correction_window_days} required hint="You approve each correction." />
          <Field label="Contact email" name="contact_email" type="email" defaultValue={c.contact_email ?? ''} hint="Shown on the website." />
          <Field label="Contact phone (optional)" name="contact_phone" type="tel" defaultValue={c.contact_phone ?? ''} hint="Shown on the website." />
        </div>
        <Checkbox name="content_approved" defaultChecked={c.content_approved} label="The Foundation has reviewed the prayer descriptions, guidelines and email wording" hint="Registration cannot open until this is ticked." />
        <Select label="Status" name="status" defaultValue={c.status} hint="Closing registration does not affect approved participants.">
          <option value="draft">Draft: not open yet</option><option value="registration_open">Registration open</option><option value="registration_closed">Registration closed</option><option value="archived">Archived: the edition is over</option>
        </Select>
        <SubmitButton confirm={{ title: 'Save these settings?', body: 'Changes appear on the website straight away.', action: 'Save' }}>Save settings</SubmitButton>
      </ActionForm>
      {!c.is_current && <ActionForm action={makeCurrent} className="mt-6 border-t border-line pt-5"><input type="hidden" name="id" value={c.id} /><SubmitButton className="btn-quiet" confirm={{ title: 'Show this edition on the website?', body: 'It replaces the current edition on the public website and in participants’ dashboards.', action: 'Make current' }}>Make this the current edition</SubmitButton></ActionForm>}</section>}
      <details className="panel"><summary className="link py-1 text-lg">Create a new edition</summary>
        <ActionForm action={createEdition} className="mt-4 space-y-4" resetOnSuccess>
          <Field label="Edition number" name="edition" type="number" min={1} defaultValue={(all[0]?.edition ?? 0) + 1} required /><Field label="Title" name="title" defaultValue={c?.title} required minLength={3} maxLength={120} /><input type="hidden" name="contact_email" value={c?.contact_email ?? ''} />
          <SubmitButton className="btn-quiet">Create as a draft</SubmitButton></ActionForm></details>
    </div>
  );
}
