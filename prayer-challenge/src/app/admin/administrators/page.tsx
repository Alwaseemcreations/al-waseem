import type { Metadata } from 'next';
import { removeAdmin, setAdminRole } from '@/actions/admin';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { Field, PageTitle, Select } from '@/components/ui';
import { must, requireAdmin } from '@/lib/session';
export const metadata: Metadata = { title: 'Administrators' };

const roles = { viewer: 'Viewer: reports only', manager: 'Manager: runs the challenge', super_admin: 'Super administrator: everything' };
export default async function Administrators() {
  const s = await requireAdmin(3);
  const list = (must(await s.db.from('admin_roles').select('user_id, role, profile:profiles!admin_roles_user_id_fkey(full_name, email)').order('created_at')) ?? []) as unknown as { user_id: string; role: keyof typeof roles; profile: { full_name: string; email: string } }[];
  return (
    <div className="space-y-6"><PageTitle title="Administrators">Give each person the least access they need.</PageTitle>
      <ul className="space-y-3">{list.map((a) => <li key={a.user_id} className="panel flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-xl">{a.profile.full_name}{a.user_id === s.profile.id && ' (you)'}</h2><p className="break-all text-muted">{a.profile.email}</p><p>{roles[a.role]}</p></div>
        <ActionForm action={removeAdmin}><input type="hidden" name="id" value={a.user_id} /><SubmitButton className="btn-danger" label={`Remove access for ${a.profile.full_name}`} confirm={{ title: 'Remove administrator access?', body: `${a.profile.full_name} keeps their account but can no longer open this area.`, action: 'Remove access' }}>Remove access</SubmitButton></ActionForm></li>)}</ul>
      <section className="panel"><h2>Add someone or change their access</h2><p className="mt-2 mb-4">They need a verified account first. Ask them to register, or to use an account they already have.</p>
        <ActionForm action={setAdminRole} className="space-y-4" resetOnSuccess><Field label="Their email address" name="email" type="email" required />
          <Select label="Access" name="role" defaultValue="manager">{Object.entries(roles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          <SubmitButton confirm={{ title: 'Give this access?', body: 'They will be able to open the administration area straight away.', action: 'Save access' }}>Save access</SubmitButton></ActionForm></section>
    </div>
  );
}
