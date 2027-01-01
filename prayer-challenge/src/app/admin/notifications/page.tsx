import type { Metadata } from 'next';
import { retryFailed, saveTemplate } from '@/actions/admin';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { Checkbox, Field, PageTitle, TextArea } from '@/components/ui';
import { plural } from '@/lib/format';
import { must, requireAdmin } from '@/lib/session';
export const metadata: Metadata = { title: 'Emails' };

export default async function Notifications() {
  const { db, rank } = await requireAdmin(2);
  const [a, b] = await Promise.all([db.from('notification_templates').select('*').order('sort_order'), db.rpc('get_notification_summary')]);
  const templates = must(a) ?? [];
  const counts = must(b) as Record<string, { sent: number; waiting: number; failed: number }>;
  const failed = Object.values(counts).reduce((n, c) => n + c.failed, 0);
  return (
    <div className="space-y-4"><PageTitle title="Emails">The messages the website sends. Participants choose which optional ones they receive.</PageTitle>
      {failed > 0 && <ActionForm action={retryFailed} className="panel"><p className="mb-3"><strong>{plural(failed, 'email')} could not be delivered.</strong></p><SubmitButton className="btn-quiet">Try them again</SubmitButton></ActionForm>}
      {templates.map((t) => { const c = counts[t.kind] ?? { sent: 0, waiting: 0, failed: 0 }; return (
        <details key={t.kind} className="panel"><summary className="text-lg"><strong>{t.label}</strong>{!t.enabled && ' (turned off)'} <span className="text-muted">{c.sent} sent{c.waiting ? `, ${c.waiting} waiting` : ''}{c.failed ? `, ${c.failed} failed` : ''}</span></summary>
          <p className="mt-2 text-muted">{t.description}</p>
          {rank >= 3 ? <ActionForm action={saveTemplate} className="mt-4 space-y-4"><input type="hidden" name="kind" value={t.kind} />
            <Checkbox name="enabled" defaultChecked={t.enabled} label="Send this email" />
            <Field label="Subject" name="subject" defaultValue={t.subject} required minLength={3} maxLength={150} />
            <TextArea label="Message" name="body" rows={8} defaultValue={t.body} required maxLength={3000} hint={<>These are filled in for you: {'{{name}}'}, {'{{challenge}}'} and, for daily messages, {'{{day}}'}.</>} />
            <SubmitButton className="btn-quiet">Save</SubmitButton></ActionForm> : <p className="mt-3 whitespace-pre-line">{t.body}</p>}
        </details>); })}
    </div>
  );
}
