const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) => values[key] ?? '');

export type Claimed = {
  id: string; kind: string; payload: Record<string, unknown>; email: string; full_name: string;
  unsubscribe_token: string; subject: string; body: string; challenge_title: string | null;
};

/** Builds a message from an editable template. All inserted values are escaped. */
export function buildEmail(n: Claimed, siteUrl: string) {
  const values: Record<string, string> = { name: n.full_name, challenge: n.challenge_title ?? '' };
  for (const [k, v] of Object.entries(n.payload)) values[k] = String(v);
  const subject = fill(n.subject, values).replace(/[\r\n]+/g, ' ');
  const text = fill(n.body, values);
  const alarm = n.kind === 'prayer_alarm';
  const unsubscribe = alarm || n.kind === 'daily_reminder' ? `${siteUrl}/unsubscribe?token=${n.unsubscribe_token}${alarm ? '&what=alarms' : ''}` : null;
  const stop = alarm ? 'Stop all prayer alarms' : 'Stop daily reminders';
  const button = n.kind === 'certificate_issued' ? ['View my certificate', '/certificate']
    : n.kind === 'application_declined' ? null : ['Open my account', '/home'];
  const paragraphs = text.split(/\n{2,}/).map((p) => `<p style="font-size:17px;line-height:1.55;margin:0 0 16px">${escape(p).replace(/\n/g, '<br>')}</p>`).join('');
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#f8f4ea"><div style="padding:24px 12px;font-family:Georgia,serif;color:#1c2b22">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px 28px">
<img src="${siteUrl}/logo-email.png" width="72" height="72" alt="Al Waseem Foundation" style="display:block;margin:0 0 24px">
${paragraphs}${button ? `<p style="margin:28px 0 8px"><a href="${siteUrl}${button[1]}" style="display:inline-block;background:#0a5b3a;color:#ffffff;padding:14px 24px;border-radius:8px;text-decoration:none;font-size:17px">${button[0]}</a></p>` : ''}
</div><p style="max-width:520px;margin:16px auto 0;font-size:13px;line-height:1.5;color:#55645b;text-align:center">Al Waseem Foundation for Da'wah and Islamic Research${
    unsubscribe ? `<br><a href="${unsubscribe}" style="color:#55645b">${stop}</a>` : ''}</p></div></body></html>`;
  const plain = `${text}\n\n${button ? `${button[0]}: ${siteUrl}${button[1]}\n\n` : ''}Al Waseem Foundation for Da'wah and Islamic Research${unsubscribe ? `\n${stop}: ${unsubscribe}` : ''}`;
  return { subject, html, text: plain, unsubscribe };
}
