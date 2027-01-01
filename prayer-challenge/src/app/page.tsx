import Link from 'next/link';
import { JourneyGrid } from '@/components/day-grid';
import { isOpen, statusLine } from '@/components/registration-status';
import { Brand, Footer } from '@/components/ui';
import { formatDate, formatHour } from '@/lib/format';
import { getCurrentChallenge, getSession, must } from '@/lib/session';
import { userClient } from '@/lib/supabase-server';

const steps = [
  ['Register', 'Share a few details and confirm your email address.'],
  ['Receive your approval', 'The Foundation reviews each application and emails you when your place is confirmed.'],
  ['Choose your prayers', 'Pick one voluntary prayer or several, and set an alarm for each at the time that suits you.'],
  ['Pray, then record it', 'Pray privately, in your own time. Then open your dashboard and tap the prayer you have completed.'],
];

export default async function Landing({ searchParams }: PageProps<'/'>) {
  const [c, session, { deleted }] = await Promise.all([getCurrentChallenge(), getSession(), searchParams]);
  const types = must(await (await userClient()).from('commitment_types').select('id, name, description').eq('is_active', true).order('sort_order')) ?? [];
  const open = isOpen(c);
  const join = session ? <Link href="/home" className="btn">Open my account</Link> : open ? <Link href="/register" className="btn">Register to take part</Link> : null;
  const faqs: [string, string][] = [
    ['Who can take part?', `Any Muslim who would like to build a steady habit of voluntary prayer. This edition has ${c?.capacity ?? 100} places, and taking part is free.`],
    ['How many prayers can I choose?', 'As many as you would like to keep. You can begin with one and add more as the habit grows. A day counts once you have recorded at least one of your prayers, and your Journey page shows how often you have kept each one.'],
    ['When do I pray?', 'At the time that suits the prayers you have chosen and your own day. You pray on your own, wherever you are.'],
    ['Can I be reminded at the right time?', 'Yes. Set a separate alarm for each prayer, such as 4:00 am for Tahajjud and 10:00 am for Salat al-Duha. Alarms follow your own time zone and arrive on your phone or by email.'],
    ['What happens if I miss a day?', 'You carry on. Your place, your dashboard and every day you have already recorded stay with you. Simply continue from today.'],
    ['What if I forget to record a day?', `You can still record yesterday until ${formatHour(c?.lateLogHours ?? 12)} your time. After that, you can ask for a correction from your Journey page.`],
    ['Who can see my record?', 'Your daily record is yours alone. The community page shows only totals for the whole group.'],
    ['Do I need to install anything?', 'The website works on any phone or computer. If you like, you can add it to your home screen so it opens like an app.'],
    ['Will I receive a certificate?', c?.minCompletedDays ? `Participants who record at least ${c.minCompletedDays} of the 100 days can receive a digital certificate from the Foundation once the challenge ends.` : 'The Foundation will publish the certificate requirement before registration opens.'],
  ];
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="wrap flex items-center justify-between gap-4 py-4">
        <Brand />
        <Link href={session ? '/home' : '/login'} className="btn-quiet">{session ? 'My account' : 'Sign in'}</Link>
      </header>
      {deleted && <p role="status" className="bg-emerald-50 px-5 py-3 text-center text-emerald-800">Your account and your records have been deleted.</p>}
      <main>
        <section className="bg-ivory">
          <div className="wrap grid items-center gap-10 py-12 md:grid-cols-[1.1fr_1fr] md:gap-16 md:py-20">
            <div>
              <h1 className="!text-4xl sm:!text-5xl">Build a habit of prayer. Strengthen your connection with Allah.</h1>
              <p className="mt-5 max-w-lg text-xl">A personal journey towards consistency in prayer, spiritual discipline and closeness to Allah.</p>
              <div className="mt-8 flex flex-wrap items-center gap-4">{join}<a href="#how" className="link text-lg">See how it works</a></div>
              <p className="mt-5 text-lg font-medium text-emerald-800">{statusLine(c)}
                {c?.startDate && c.endDate && <span className="block font-normal text-muted">{formatDate(c.startDate)} to {formatDate(c.endDate)}</span>}
              </p>
            </div>
            <figure className="rounded-2xl bg-emerald-950 p-4 sm:p-6">
              <JourneyGrid />
              <figcaption className="mt-4 text-emerald-100">Your chosen prayers, kept for one hundred days. The gold days are milestones along the way.</figcaption>
            </figure>
          </div>
        </section>

        <section className="wrap grid gap-8 py-16 md:grid-cols-[1fr_1.4fr] md:gap-16">
          <h2 className="!text-3xl">Good intentions, given the structure to last</h2>
          <div className="space-y-4 text-xl">
            <p>Many of us begin a voluntary prayer with sincerity and find it hard to keep going after a few days. The 100 Days Prayer Consistency Challenge gives that intention a simple structure: the prayers you choose, one hundred days, and a quiet record of your own progress.</p>
            <p>It is an initiative of Al Waseem Foundation for Da&rsquo;wah and Islamic Research, for a small group of committed participants. You set out together and you pray privately, each at your own time.</p>
            <p>By the end, we hope the prayers you chose have become part of your life: a lasting habit of turning to Allah.</p>
          </div>
        </section>

        <section id="how" className="bg-emerald-950 text-emerald-100">
          <div className="wrap py-16">
            <h2 className="!text-3xl !text-white">How the challenge works</h2>
            <ol className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map(([t, d], i) => (
                <li key={t} className="border-t-2 border-gold pt-4">
                  <span className="font-serif text-2xl text-gold">{i + 1}</span>
                  <h3 className="mt-1 !text-white">{t}</h3><p className="mt-2 text-lg">{d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="wrap py-16">
          <h2 className="!text-3xl">Choose the prayers you will keep</h2>
          <p className="mt-3 max-w-2xl text-xl">These prayers are voluntary, offered in addition to your five daily prayers. Choose one or as many as you like once your place is confirmed.</p>
          <dl className="mt-8 divide-y divide-line border-y border-line">
            {types.map((t) => (
              <div key={t.id} className="grid gap-1 py-5 md:grid-cols-[1fr_2fr] md:gap-8">
                <dt className="font-serif text-xl font-bold text-emerald-950">{t.name}</dt><dd className="text-lg">{t.description}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="bg-ivory">
          <div className="wrap grid gap-12 py-16 md:grid-cols-2 md:gap-16">
            <div>
              <h2>What taking part asks of you</h2>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-lg marker:text-gold">
                <li>Keep the voluntary prayers you choose for 100 consecutive days.</li>
                <li>Record each day honestly, for yourself.</li>
                <li>Have an email address you check.</li>
                <li>Continue after a missed day.</li>
              </ul>
              <Link href="/guidelines" className="link mt-5 inline-block text-lg">Read the full guidelines</Link>
            </div>
            <div>
              <h2>Your worship stays private</h2>
              <p className="mt-4 text-lg">What you record is between you and Allah. Other participants never see it, and the Foundation&rsquo;s administrators work with totals for the whole group.</p>
              <p className="mt-3 text-lg">We ask only for what we need to run the challenge, and you can download or delete your information at any time.</p>
              <Link href="/privacy" className="link mt-5 inline-block text-lg">How we look after your information</Link>
            </div>
          </div>
        </section>

        <section className="wrap max-w-4xl py-16">
          <h2 className="!text-3xl">Questions people ask</h2>
          <div className="mt-6 divide-y divide-line border-y border-line">
            {faqs.map(([q, a]) => (
              <details key={q} className="group py-4">
                <summary className="flex list-none items-center justify-between gap-4 text-xl font-bold [&::-webkit-details-marker]:hidden">{q}
                  <span aria-hidden="true" className="text-2xl font-normal text-emerald-700 transition-transform group-open:rotate-45">+</span></summary>
                <p className="mt-2 max-w-2xl text-lg">{a}</p>
              </details>
            ))}
          </div>
          <div className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-4">
            {join}
            <p className="text-lg">{statusLine(c)}</p>
          </div>
          {c?.contactEmail && <p className="mt-6 text-lg">Something else on your mind? Write to us at <a className="link" href={`mailto:${c.contactEmail}`}>{c.contactEmail}</a>.</p>}
        </section>
      </main>
      <Footer email={c?.contactEmail} phone={c?.contactPhone} />
    </div>
  );
}
