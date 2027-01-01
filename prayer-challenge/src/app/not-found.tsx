import Link from 'next/link';
import { FocusPage } from '@/components/ui';
export default function NotFound() {
  return <FocusPage title="Page not found"><p>The page you are looking for is not here. It may have moved.</p><Link href="/home" className="btn mt-6">Go to my account</Link></FocusPage>;
}
