import * as webpush from 'web-push';

export type Device = { id: string; endpoint: string; p256dh: string; auth: string };
export type PushMessage = { title: string; body: string; url: string; tag: string };

export const pushReady = () => Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);

/** Sends to every device. Reports how many accepted it and which no longer exist. */
export async function sendPush(devices: Device[], message: PushMessage, lifetimeSeconds = 600) {
  const gone: string[] = [];
  let delivered = 0;
  await Promise.all(devices.map(async (d) => {
    try {
      await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify(message), {
        vapidDetails: { subject: process.env.VAPID_SUBJECT!, publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, privateKey: process.env.VAPID_PRIVATE_KEY! },
        TTL: lifetimeSeconds, urgency: 'high', timeout: 8000,
      });
      delivered++;
    } catch (e) {
      // 404 and 410 mean the person removed the app or blocked notifications.
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) gone.push(d.id);
    }
  }));
  return { delivered, gone };
}
