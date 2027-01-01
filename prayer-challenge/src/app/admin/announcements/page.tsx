import type { Metadata } from 'next';
import { deleteAnnouncement, saveAnnouncement } from '@/actions/admin';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { Checkbox, Empty, Field, PageTitle, TextArea } from '@/components/ui';
import { getEdition } from '@/lib/admin-data';
import { formatMoment } from '@/lib/format';
import { must, requireAdmin } from '@/lib/session';
export const metadata: Metadata = { title: 'Announcements' };

type A = { id: string; title: string; body: string; email_participants: boolean; published_at: string | null };
const Form = ({ a, challenge }: { a?: A; challenge: string }) => (
  <ActionForm action={saveAnnouncement} className="mt-4 space-y-4" resetOnSuccess={!a}>
    {a && <input type="hidden" name="id" value={a.id} />}<input type="hidden" name="challenge" value={challenge} />
    <Field label="Title" name="title" defaultValue={a?.title} required minLength={3} maxLength={140} />
    <TextArea label="Message" name="body" rows={6} defaultValue={a?.body} required minLength={3} maxLength={5000} />
    {!a?.published_at && <Checkbox name="email_participants" defaultChecked={a?.email_participants} label="Also send it by email" hint="To approved participants who accept announcement emails." />}
    {a?.published_at && a.email_participants && <input type="hidden" name="email_participants" value="on" />}
    <div className="flex flex-wrap gap-3">
      {!a?.published_at && <SubmitButton name="decision" value="publish" confirm={{ title: 'Publish this announcement?', body: 'Approved participants will see it straight away. If you ticked email, it will also be sent to them.', action: 'Publish' }}>Publish</SubmitButton>}
      <SubmitButton name="decision" value="save" className="btn-quiet">{a?.published_at ? 'Save changes' : 'Save as draft'}</SubmitButton></div>
  </ActionForm>
);
export default async function Announcements() {
  const s = await requireAdmin(2);
  const { challenge } = await getEdition(s.db);
  if (!challenge) return <Empty>No edition has been created yet.</Empty>;
  const list = (must(await s.db.from('announcements').select('*').eq('challenge_id', challenge.id).order('created_at', { ascending: false })) ?? []) as A[];
  return (
    <div className="space-y-4"><PageTitle title="Announcements">Only approved participants can read these.</PageTitle>
      <section className="panel"><h2>Write an announcement</h2><Form challenge={challenge.id} /></section>
      {list.map((a) => <details key={a.id} className="panel"><summary className="text-lg"><strong>{a.title}</strong> <span className="text-muted">{a.published_at ? `Published ${formatMoment(a.published_at, s.profile.time_zone)}` : 'Draft'}</span></summary>
        <Form a={a} challenge={challenge.id} />
        <ActionForm action={deleteAnnouncement} className="mt-5 border-t border-line pt-4"><input type="hidden" name="id" value={a.id} /><SubmitButton className="btn-danger" confirm={{ title: 'Delete this announcement?', body: 'Participants will no longer see it. Emails already sent cannot be recalled.', action: 'Delete' }}>Delete</SubmitButton></ActionForm></details>)}
    </div>
  );
}
