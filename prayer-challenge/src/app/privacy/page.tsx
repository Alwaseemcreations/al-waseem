import type { Metadata } from 'next';
import { FocusPage } from '@/components/ui';
import { getCurrentChallenge } from '@/lib/session';
export const metadata: Metadata = { title: 'Privacy' };

export default async function Privacy() {
  const c = await getCurrentChallenge();
  const h = 'mt-7 text-xl'; const ul = 'mt-2 list-disc space-y-1.5 pl-5 text-lg marker:text-gold';
  return (
    <FocusPage title="How we look after your information" wide>
      <p className="text-lg">Al Waseem Foundation for Da&rsquo;wah and Islamic Research runs this challenge. Worship is personal, so we collect little and share less.</p>
      <h2 className={h}>What we keep</h2>
      <ul className={ul}>
        <li>Your name, email address, country and time zone, and your phone number if you choose to give it.</li>
        <li>The prayers you chose, your alarm times, and the days you record.</li>
        <li>If you turn on alarms, an address that lets us reach your phone or computer.</li>
        <li>Your email choices, and a list of the emails we sent you.</li>
      </ul>
      <h2 className={h}>Who can see it</h2>
      <ul className={ul}>
        <li><strong>You</strong> see everything in your own record.</li>
        <li><strong>Other participants</strong> see only totals for the whole group.</li>
        <li><strong>Foundation administrators</strong> see your registration details and the prayers you chose, so they can run the challenge. They see totals in place of your daily record. If you ask for a correction, they see the day and the reason you give. When the challenge ends, they can see whether you meet the certificate requirement.</li>
        <li><strong>Service providers</strong> store the data, host the website and deliver email for us: Supabase, Vercel and our email provider. Alarms travel, encrypted, through the maker of your browser, such as Google or Apple.</li>
      </ul>
      <h2 className={h}>What we do with it</h2>
      <p className="mt-2 text-lg">We use it to run the challenge and send the emails you have chosen. There is no advertising and no tracking on this website. The only cookies are the ones that keep you signed in.</p>
      <h2 className={h}>Your choices</h2>
      <ul className={ul}>
        <li>Change your details or your email choices in Settings.</li>
        <li>Download a copy of your information in Settings.</li>
        <li>Delete your account in Settings. Your details, your prayers, your daily records and any certificate are removed straight away. Backup copies expire on their normal schedule.</li>
      </ul>
      <p className="mt-2 text-lg">We keep a log of administrative actions for accountability. It uses reference numbers in place of names, and never holds prayer records.</p>
      {c?.contactEmail && <p className="mt-7 text-lg">Questions? Write to <a className="link" href={`mailto:${c.contactEmail}`}>{c.contactEmail}</a>.</p>}
    </FocusPage>
  );
}
