import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { RegisterForm } from '@/components/auth-forms';
import { isOpen, statusLine } from '@/components/registration-status';
import { FocusPage } from '@/components/ui';
import { countries, timeZones } from '@/lib/places';
import { getCurrentChallenge, getSession } from '@/lib/session';
export const metadata: Metadata = { title: 'Register' };

export default async function Page() {
  const [c, session] = await Promise.all([getCurrentChallenge(), getSession()]);
  if (session) redirect('/home');
  if (!isOpen(c)) return <FocusPage title="Registration"><p className="text-lg">{statusLine(c)}</p><Link href="/" className="btn mt-6">Read about the challenge</Link></FocusPage>;
  return (
    <FocusPage title="Register to take part">
      <p className="mb-6 text-lg text-muted">It takes about two minutes, and taking part is free.</p>
      <RegisterForm countries={countries} timeZones={timeZones()} />
    </FocusPage>
  );
}
