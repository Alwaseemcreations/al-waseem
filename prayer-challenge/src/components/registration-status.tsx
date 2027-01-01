import type { PublicChallenge } from '@/lib/session';
import { plural } from '@/lib/format';

export const isOpen = (c: PublicChallenge | null) => c?.status === 'registration_open';

export function statusLine(c: PublicChallenge | null) {
  if (!c || c.status === 'draft') return 'Registration opens soon.';
  const left = Math.max(c.capacity - c.approved, 0);
  if (c.status === 'registration_open') {
    return left ? `Registration is open. ${plural(left, 'place')} of ${c.capacity} available.`
      : 'All places are filled. You can still apply, and we will contact you if a place becomes free.';
  }
  return c.status === 'registration_closed' ? 'Registration for this edition has closed.' : 'This edition is complete. Details of the next one will appear here.';
}
