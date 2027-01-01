'use client';
import { FocusPage } from '@/components/ui';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <FocusPage title="This page could not load"><p>Your records are safe. Please check your connection and try again.</p><button className="btn mt-6" onClick={reset}>Try again</button></FocusPage>;
}
