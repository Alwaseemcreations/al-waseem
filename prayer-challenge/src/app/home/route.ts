import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';

// Sends each person to the right place after signing in.
export async function GET() {
  const s = await getSession();
  if (!s) redirect('/login');
  if (s.current?.status === 'approved') redirect('/dashboard');
  if (s.role) redirect('/admin');
  redirect('/application');
}
