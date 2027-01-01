import type { Metadata } from 'next';
import Link from 'next/link';
import { chooseCommitments, removeCommitment, requestCommitmentChange, saveAlarm } from '@/actions/participant';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { ChangeFields, CommitmentFields } from '@/components/commitment-fields';
import { DeviceAlarms } from '@/components/device-alarms';
import { Checkbox, Field, PageTitle } from '@/components/ui';
import { formatClock } from '@/lib/format';
import { commitmentName, confirmed, must, requireParticipant, type Progress } from '@/lib/session';
export const metadata: Metadata = { title: 'My prayers' };

export default async function Prayers() {
  const s = await requireParticipant();
  const e = s.current;
  const [a, b, c] = await Promise.all([
    s.db.from('commitment_types').select('id, name, description, requires_label').eq('is_active', true).order('sort_order'),
    s.db.from('commitment_change_requests').select('id').eq('enrollment_id', e.id).eq('state', 'pending'),
    s.db.rpc('get_my_progress', { p_enrollment: e.id }),
  ]);
  const types = must(a) ?? [];
  const waiting = (must(b) ?? []).length > 0;
  const begun = (must(c) as Progress | null)?.phase !== 'upcoming' && e.challenge.start_date !== null;
  // A declined personal prayer can be described again.
  const free = types.filter((t) => !e.commitments.some((m) => m.type_id === t.id && m.status !== 'declined'));
  const mine = confirmed(e);

  if (!e.commitments.length) return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title="Choose the prayers you will keep">Choose one or as many as you like. Begin with what you can sustain on your busiest days. You can add more later.</PageTitle>
      <ActionForm action={chooseCommitments} className="space-y-6">
        <input type="hidden" name="enrollment" value={e.id} /><input type="hidden" name="first" value="1" />
        <CommitmentFields types={types} legend="Your voluntary prayers" />
        {!e.guidelines_accepted_at && <Checkbox name="agree" required label={<>I have read and agree to the <Link href="/guidelines" target="_blank" className="link">challenge guidelines</Link>.</>} />}
        <SubmitButton>Save and set my alarms</SubmitButton>
      </ActionForm>
    </div>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageTitle title="My prayers">Set an alarm for each prayer, at a time that falls within its proper time where you live.</PageTitle>
      <ul className="space-y-4">{e.commitments.map((m) => (
        <li key={m.id} className="panel">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4"><h2>{commitmentName(m)}</h2>
            <p className={m.alarm_time ? 'font-bold text-emerald-800' : 'text-muted'}>{m.status === 'pending' ? 'Waiting to be confirmed' : m.status === 'declined' ? 'Not confirmed' : m.alarm_time ? `Alarm at ${formatClock(m.alarm_time)}` : 'No alarm'}</p></div>
          {m.status === 'pending' && <p className="mt-2">The Foundation will confirm this one shortly. Your other prayers are ready to use.</p>}
          {m.status === 'declined' && <p className="mt-2">The Foundation could not confirm this one. You can describe it differently below, or remove it.</p>}
          {m.status !== 'declined' && <ActionForm action={saveAlarm} className="mt-4">
            <input type="hidden" name="id" value={m.id} />
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-40"><Field key={m.alarm_time} label="Alarm time" name="time" type="time" defaultValue={m.alarm_time?.slice(0, 5) ?? ''} aria-label={`Alarm time for ${commitmentName(m)}`} /></div>
              <SubmitButton name="decision" value="set" className="btn-quiet" label={`Save alarm for ${commitmentName(m)}`}>Save alarm</SubmitButton>
              {m.alarm_time && <SubmitButton name="decision" value="off" className="link min-h-11" label={`Turn off alarm for ${commitmentName(m)}`}>Turn off</SubmitButton>}
            </div></ActionForm>}
          {(!begun || m.status !== 'confirmed') && <ActionForm action={removeCommitment} className="mt-3"><input type="hidden" name="id" value={m.id} /><SubmitButton className="link min-h-11" label={`Remove ${commitmentName(m)}`}>Remove this prayer</SubmitButton></ActionForm>}
        </li>))}</ul>
      <p>Alarms follow your time zone, <strong>{s.profile.time_zone.replaceAll('_', ' ')}</strong>, on each of the 100 days. If you travel, <Link href="/settings" className="link">change it in Settings</Link>. An alarm is skipped if you have already recorded that prayer.</p>

      <section className="panel"><h2 className="mb-3">Alarms on this device</h2><DeviceAlarms />
        <p className="mt-4 rounded-lg bg-ivory px-4 py-3">An alarm here sounds once, like a message. To be woken for Tahajjud, we suggest setting your phone&rsquo;s own clock alarm as well.</p>
        {mine.some((m) => m.alarm_time) && <p className="mt-4"><a href="/prayers/calendar" className="link">Add my alarms to my phone&rsquo;s calendar</a><span className="hint block">Works without the internet, and is most useful on iPhone. If you change a time here, add it again and delete the old one.</span></p>}
      </section>

      {free.length > 0 && <details className="panel"><summary className="link py-1 text-lg">Add another prayer</summary>
        <ActionForm action={chooseCommitments} className="mt-4 space-y-5"><input type="hidden" name="enrollment" value={e.id} /><CommitmentFields key={free.length} types={free} legend="Choose one or more" /><SubmitButton>Add to my prayers</SubmitButton></ActionForm></details>}
      {begun && mine.length > 0 && (waiting ? <p className="panel">Your request to change a prayer is waiting for review.</p> :
        <details className="panel"><summary className="link py-1 text-lg">Change or stop a prayer</summary>
          <p className="mt-2 mb-4">The Foundation reviews these requests, so that everyone is encouraged to keep what they began.</p>
          <ActionForm action={requestCommitmentChange} className="space-y-4"><input type="hidden" name="enrollment" value={e.id} />
            <ChangeFields mine={mine.map((m) => ({ id: m.type_id, name: commitmentName(m) }))} others={free} />
            <Field label="Reason" name="reason" required minLength={3} maxLength={300} hint="An administrator will see this. Please leave out anything private." />
            <SubmitButton className="btn-quiet">Send request</SubmitButton></ActionForm></details>)}
      <p><Link href="/dashboard" className="btn">Go to today</Link></p>
    </div>
  );
}
