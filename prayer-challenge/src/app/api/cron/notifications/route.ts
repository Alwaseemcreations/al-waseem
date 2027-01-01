import { createHash, timingSafeEqual } from 'node:crypto';
import { deliverQueued } from '@/lib/deliver';
import { serviceClient } from '@/lib/supabase-server';

export const maxDuration = 60;
const hash = (s: string) => createHash('sha256').update(s).digest();

// Called by the scheduler within a minute of anything falling due (see supabase/scripts/schedule.sql).
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32) return Response.json({ error: 'CRON_SECRET is not configured' }, { status: 503 });
  if (!timingSafeEqual(hash(request.headers.get('authorization') ?? ''), hash(`Bearer ${secret}`))) {
    return Response.json({ error: 'unauthorised' }, { status: 401 });
  }
  const { error } = await serviceClient().rpc('enqueue_due_notifications');
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(await deliverQueued());
}
