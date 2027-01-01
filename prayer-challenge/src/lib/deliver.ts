import 'server-only';
import nodemailer from 'nodemailer';
import { serviceClient } from './supabase-server';
import { buildEmail, type Claimed } from './email-content';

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
  const result = { sent: 0, failed: 0 };
  try {
    while (Date.now() - started < budgetMs) {
      const { data, error } = await db.rpc('claim_notifications', { p_limit: 20 });
      if (error) throw new Error(`claim_notifications: ${error.message}`);
      const batch = data as Claimed[];
      if (!batch.length) break;
      await Promise.all(batch.map(async (n) => {
        let problem: string | null = null;
        try {
          const m = buildEmail(n, process.env.NEXT_PUBLIC_SITE_URL!);
          await mail.sendMail({
            from: process.env.EMAIL_FROM, to: n.email, subject: m.subject, html: m.html, text: m.text,
            headers: m.unsubscribe ? { 'List-Unsubscribe': `<${m.unsubscribe}>` } : undefined,
          });
          result.sent++;
        } catch (e) {
          problem = e instanceof Error ? e.message : 'unknown error';
          result.failed++;
        }
        const { error: finishError } = await db.rpc('finish_notification', { p_id: n.id, p_error: problem });
        if (finishError) console.error('finish_notification', finishError.message);
      }));
    }
  } finally { mail.close(); }
  return result;
}
