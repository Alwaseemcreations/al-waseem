import 'server-only';
import nodemailer from 'nodemailer';
import { serviceClient } from './supabase-server';
import { buildEmail, type Claimed } from './email-content';
import { pushReady, sendPush, type Device } from './push';

/** Sends queued email until the outbox is empty or the time budget is used. */
export async function deliverQueued(budgetMs = 45_000) {
  const started = Date.now();
  const db = serviceClient();
  const port = Number(process.env.SMTP_PORT ?? 465);
  const mail = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port, secure: port === 465, pool: true, maxConnections: 4,
    connectionTimeout: 10_000, socketTimeout: 15_000,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
  });
  const finish = async (id: string, problem: string | null) => {
    const { error } = await db.rpc('finish_notification', { p_id: id, p_error: problem });
    if (error) console.error('finish_notification', error.message);
  };
  const result = { sent: 0, failed: 0 };
  try {
    while (Date.now() - started < budgetMs) {
      const { data, error } = await db.rpc('claim_notifications', { p_limit: 20 });
      if (error) throw new Error(`claim_notifications: ${error.message}`);
      const batch = data as (Claimed & { devices: Device[] })[];
      if (!batch.length) break;
      await Promise.all(batch.map(async (n) => {
        let problem: string | null = null;
        try {
          const m = buildEmail(n, process.env.NEXT_PUBLIC_SITE_URL!);
          // Alarms go to the person's devices. Email is the fallback, so none is lost.
          if (n.devices.length && pushReady()) {
            const push = await sendPush(n.devices, { title: m.subject, body: m.text.split('\n\n').slice(0, -2).join(' '), url: '/dashboard', tag: n.kind });
            if (push.gone.length) await db.from('push_devices').delete().in('id', push.gone);
            if (push.delivered) { result.sent++; await finish(n.id, null); return; }
          }
          await mail.sendMail({
            from: process.env.EMAIL_FROM, to: n.email, subject: m.subject, html: m.html, text: m.text,
            headers: m.unsubscribe ? { 'List-Unsubscribe': `<${m.unsubscribe}>` } : undefined,
          });
          result.sent++;
        } catch (e) {
          problem = e instanceof Error ? e.message : 'unknown error';
          result.failed++;
        }
        await finish(n.id, problem);
      }));
    }
  } finally { mail.close(); }
  return result;
}
