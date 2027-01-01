import type { Metadata } from 'next';
import { FocusPage } from '@/components/ui';
import { formatHour } from '@/lib/format';
import { getCurrentChallenge } from '@/lib/session';
export const metadata: Metadata = { title: 'Guidelines' };

export default async function Guidelines() {
  const c = await getCurrentChallenge();
  const items: [string, string][] = [
    ['Your five daily prayers come first', 'The challenge is for voluntary prayer, offered in addition to what is obligatory.'],
    ['Choose prayers you can sustain', 'Choose one voluntary prayer or several. You can add another at any time. Once the challenge begins, ask the Foundation if you need to change or stop one.'],
    ['Pray privately, in your own time', 'Each person prays on their own. Your dashboard is there to help you stay consistent.'],
    ['Record each day honestly', `Once you have prayed, record it. A day counts when you have recorded at least one of your chosen prayers. It is your own declaration, and nobody will ask you to prove it. You can record yesterday until ${formatHour(c?.lateLogHours ?? 12)} your time.`],
    ['If you miss a day, continue', 'Your place is safe and your earlier days stay on your record. Carry on from today.'],
    ['Look after one another', 'Encourage others to keep going, and leave comparison aside. What each person records stays private.'],
    ['Certificates', c?.minCompletedDays ? `Participants who record at least ${c.minCompletedDays} of the 100 days can receive a certificate after the challenge ends. It recognises your consistency in taking part. Acceptance is with Allah alone.` : 'The Foundation will publish the requirement here before registration opens.'],
  ];
  return (
    <FocusPage title="Challenge guidelines" wide>
      <ol className="space-y-5">{items.map(([t, d]) => <li key={t}><h2 className="text-xl">{t}</h2><p className="mt-1 text-lg">{d}</p></li>)}</ol>
    </FocusPage>
  );
}
