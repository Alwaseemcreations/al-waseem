import type { Metadata } from 'next';
import Link from 'next/link';
import { PrintButton } from '@/components/print-button';
import { FocusPage } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { must, requireUser } from '@/lib/session';
export const metadata: Metadata = { title: 'Certificate' };

export default async function Certificate() {
  const s = await requireUser();
  const found = must(await s.db.from('certificates').select('reference, participant_name, completion_date, enrollment_id')
    .in('enrollment_id', s.enrollments.map((e) => e.id)).is('revoked_at', null).order('issued_at', { ascending: false }).limit(1))?.[0];
  const challenge = s.enrollments.find((e) => e.id === found?.enrollment_id)?.challenge;
  if (!found || !challenge) {
    const min = s.current?.challenge.min_completed_days;
    return <FocusPage title="Your certificate"><p className="text-lg">Certificates are issued by the Foundation after the challenge ends.{min ? ` To receive one, record at least ${min} of the 100 days.` : ''} When yours is ready, we will email you and it will appear here.</p><Link href="/home" className="btn mt-6">Back to my account</Link></FocusPage>;
  }
  return (
    <div className="min-h-dvh bg-ivory-deep print:bg-white">
      <div className="no-print wrap flex flex-wrap items-center justify-between gap-3 py-5"><Link href="/home" className="link">Back to my account</Link><PrintButton /></div>
      <main className="px-3 pb-10 print:p-0">
        <article className="certificate @container mx-auto aspect-[297/209] w-full max-w-5xl rounded-lg bg-white p-[2.2%]">
          <div className="flex h-full flex-col items-center justify-between border-[0.35cqw] border-emerald-700 p-[3.5cqw] text-center outline-[0.12cqw] outline-offset-[-1cqw] outline-gold">
            <img src="/logo.webp" alt="Al Waseem Foundation for Da'wah and Islamic Research" className="w-[13cqw]" />
            <div>
              <h1 className="!text-[4.4cqw]">Certificate of Completion</h1>
              <p className="mt-[1.6cqw] text-[1.9cqw]">Al Waseem Foundation for Da&rsquo;wah and Islamic Research presents this certificate to</p>
              <p dir="auto" className="mt-[1cqw] font-serif text-[4.6cqw] leading-tight font-bold text-emerald-700">{found.participant_name}</p>
              <p className="mx-auto mt-[1.2cqw] max-w-[72cqw] text-[1.9cqw]">for completing the {challenge.title}, Edition {challenge.edition}, and for the consistency shown throughout.</p>
            </div>
            <dl className="flex w-full justify-between text-[1.6cqw]">
              <div className="text-left"><dt className="text-muted">Completion date</dt><dd className="font-bold">{formatDate(found.completion_date)}</dd></div>
              <div className="text-right"><dt className="text-muted">Certificate reference</dt><dd className="font-bold tabular-nums lining-nums">{found.reference}</dd></div>
            </dl>
          </div>
        </article>
      </main>
    </div>
  );
}
