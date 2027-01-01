'use client';
import { useEffect, useState } from 'react';
import { Message } from '@/components/action-form';
import { explain } from '@/lib/messages';
import { browserClient } from '@/lib/supabase-browser';

type State = 'checking' | 'off' | 'on' | 'blocked' | 'unsupported' | 'install';
const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Turns alarms on or off for the phone or computer in front of you. */
export function DeviceAlarms() {
  const [state, setState] = useState<State>('checking');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok?: string; error?: string } | null>(null);

  useEffect(() => {
    (async () => {
      const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const installed = matchMedia('(display-mode: standalone)').matches;
      if (apple && !installed) return setState('install');
      if (!KEY || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return setState('unsupported');
      if (Notification.permission === 'denied') return setState('blocked');
      const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
      if (!sub) return setState('off');
      // The device may have been taken over by another account since.
      const { data } = await browserClient().from('push_devices').select('id').eq('endpoint', sub.endpoint).maybeSingle();
      setState(data ? 'on' : 'off');
    })().catch(() => setState('unsupported'));
  }, []);

  async function act(step: () => Promise<{ ok?: string; error?: string } | null>) {
    setBusy(true); setNote(null);
    try { setNote(await step()); } catch { setNote({ error: 'Alarms could not be turned on for this device. Please try again, or use the calendar below.' }); }
    setBusy(false);
  }
  const turnOn = () => act(async () => {
    const permission = await Notification.requestPermission();
    if (permission === 'denied') { setState('blocked'); return null; }
    if (permission !== 'granted') return { error: 'Please choose “Allow” when your browser asks.' };
    await navigator.serviceWorker.register('/sw.js');
    const worker = await navigator.serviceWorker.ready;
    const sub = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(KEY!) });
    const json = sub.toJSON();
    const { error } = await browserClient().rpc('save_push_device', { p_endpoint: sub.endpoint, p_p256dh: json.keys!.p256dh, p_auth: json.keys!.auth });
    if (error) { await sub.unsubscribe(); return { error: explain(error) }; }
    setState('on');
    await show();
    return { ok: 'Alarms are on for this device. You should see a test alarm now.' };
  });
  const show = async () => (await navigator.serviceWorker.ready).showNotification('Your prayer alarms are on', { body: 'This is how an alarm will look.', icon: '/icons/icon-192.png', tag: 'test' });
  const turnOff = () => act(async () => {
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
    if (sub) {
      const { error } = await browserClient().from('push_devices').delete().eq('endpoint', sub.endpoint);
      if (error) return { error: explain(error) };
      await sub.unsubscribe();
    }
    setState('off');
    return { ok: 'Alarms are off for this device.' };
  });

  return (
    <div>
      {state === 'checking' && <p className="text-muted">Checking this device…</p>}
      {state === 'off' && <><p>Allow alarms on this phone or computer. Until you do, we will send them to your email.</p><button className="btn mt-4" disabled={busy} onClick={turnOn}>{busy ? 'Please wait…' : 'Turn on alarms on this device'}</button></>}
      {state === 'on' && <><p>Alarms are on for this device.</p><div className="mt-4 flex flex-wrap gap-3"><button className="btn-quiet" disabled={busy} onClick={() => act(async () => { await show(); return { ok: 'Test alarm sent. If you did not see it, check that notifications are allowed and your phone is not on silent or Do Not Disturb.' }; })}>Try a test alarm</button><button className="btn-quiet" disabled={busy} onClick={turnOff}>Turn off on this device</button></div></>}
      {state === 'install' && <><p>On an iPhone or iPad, add this website to your home screen first:</p><ol className="mt-2 list-decimal space-y-1 pl-5"><li>Open this page in Safari and tap the Share button.</li><li>Choose “Add to Home Screen”, then “Add”.</li><li>Open it from your home screen and come back to this page.</li></ol><p className="mt-2">Until then, we will send your alarms to your email.</p></>}
      {state === 'blocked' && <p>Notifications are blocked for this website. Allow them in your browser’s settings for this site, then open this page again. Until then, we will send your alarms to your email.</p>}
      {state === 'unsupported' && <p>This browser cannot receive alarms. We will send them to your email, or you can add them to your calendar below.</p>}
      <div aria-live="polite">{note && <Message state={note} />}</div>
    </div>
  );
}
