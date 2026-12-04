// Cloudflare Pages Function: the Mail app's contact form.
// 1. Checks the visitor passed Cloudflare Turnstile (the CAPTCHA).
// 2. Replies at once, then hands the message to Dan's Apps Script web app (apps-script/Code.gs),
//    which logs it in a Google Sheet and emails Dan a DanOSaur-styled copy.
//    If that fails, it falls back to his Google Form, so nothing is lost.
// The script's URL and the form's ID live in secrets, not in this public
// repo, so bots can't skip the CAPTCHA by posting to them directly.
//
// Secrets (wrangler pages secret put … --project-name danosaur):
//   TURNSTILE_SECRET     the widget's secret key
//   CONTACT_HOOK_URL     the Apps Script web app's /exec URL
//   CONTACT_HOOK_SECRET  shared with the script's SECRET
//   CONTACT_FORM         fallback: {"id":"1FAIpQ…","name":"entry.…","email":"entry.…","message":"entry.…"}
// Binding: DB, the D1 database danosaur-contact, which keeps a backup copy of
// every message (db/schema.sql). Messages that reached neither Google path:
//   npx wrangler d1 execute danosaur-contact --remote --command "SELECT * FROM messages WHERE delivered IS NULL"

const LIMITS = { name: 100, email: 200, message: 5000 };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const reply = (status, error) => Response.json(error ? { ok: false, error } : { ok: true }, { status });

export async function onRequestPost({ request, env, waitUntil }) {
  let body;
  try { body = await request.json(); } catch { return reply(400, 'Bad request.'); }
  const f = {};
  for (const k of Object.keys(LIMITS)) f[k] = String(body[k] ?? '').trim();

  // A hidden field people never see; bots that fill in everything get a fake "sent".
  if (body.website) return reply(200);

  if (!f.name || !f.email || !f.message) return reply(400, 'Please fill in your name, email and message.');
  if (!EMAIL.test(f.email)) return reply(400, 'That email address doesn’t look right.');
  for (const [k, max] of Object.entries(LIMITS)) {
    if (f[k].length > max) return reply(400, `The ${k} is too long (${max} characters max).`);
  }

  // Turnstile: tokens are single-use and expire after five minutes.
  const check = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({
      secret: env.TURNSTILE_SECRET,
      response: String(body.token || ''),
      remoteip: request.headers.get('CF-Connecting-IP') || '',
    }),
  }).then((r) => r.json()).catch(() => ({ success: false }));
  if (!check.success) return reply(403, 'The human check didn’t go through. Please try again.');

  const cf = request.cf || {};
  const extra = {
    location: [cf.city, cf.region, cf.country].filter(Boolean).join(', '),
    device: device(request.headers.get('User-Agent') || ''),
  };
  // Save a backup copy in D1 first, so no message can be lost; then reply,
  // and let the Sheet and email (1–4 s at Google) finish in the background.
  // If the script fails the Google Form gets it; the row records which one did.
  const id = await backup(env, f, extra);
  waitUntil((async () => {
    const via = (await toSheet(env, f, extra)) ? 'sheet' : (await toForm(env, f)) ? 'form' : null;
    if (id != null && via) await env.DB.prepare("UPDATE messages SET delivered = ?, delivered_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = ?").bind(via, id).run().catch((e) => console.error('contact: backup update failed', e.message));
    if (!via) console.error('contact: not delivered', id != null ? `(saved as D1 messages #${id})` : JSON.stringify({ name: f.name, email: f.email, message: f.message }));
  })());
  if (id == null && !env.CONTACT_HOOK_URL && !env.CONTACT_FORM) return reply(502, 'The mail server is having a moment. Please try again later.');
  return reply(200);
}

// The D1 backup (binding DB, database danosaur-contact; schema in db/schema.sql).
// Returns the row id, or null if there's no database or the write failed.
async function backup(env, f, extra) {
  if (!env.DB) return null;
  try {
    const r = await env.DB.prepare('INSERT INTO messages (name, email, message, location, device) VALUES (?, ?, ?, ?, ?)')
      .bind(f.name, f.email, f.message, extra.location, extra.device).run();
    return r.meta.last_row_id;
  } catch (e) {
    console.error('contact: backup failed', e.message);
    return null;
  }
}

// Apps Script answers 200 even on errors (after a redirect), so check its JSON.
async function toSheet(env, f, extra) {
  if (!env.CONTACT_HOOK_URL || !env.CONTACT_HOOK_SECRET) return false;
  try {
    const r = await fetch(env.CONTACT_HOOK_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ secret: env.CONTACT_HOOK_SECRET, ...f, ...extra }),
      redirect: 'follow',
    });
    const j = await r.json();
    if (!j.ok) console.error('contact hook refused:', j.error);
    return !!j.ok;
  } catch (e) {
    console.error('contact hook failed:', e.message);
    return false;
  }
}

async function toForm(env, f) {
  if (!env.CONTACT_FORM) return false;
  const form = JSON.parse(env.CONTACT_FORM);
  const res = await fetch(`https://docs.google.com/forms/d/e/${form.id}/formResponse`, {
    method: 'POST',
    body: new URLSearchParams({ [form.name]: f.name, [form.email]: f.email, [form.message]: f.message }),
  }).catch(() => null);
  return !!res?.ok;
}

// "Chrome on macOS", from the User-Agent. Order matters: Edge and Opera say Chrome too.
function device(ua) {
  const browser = [[/Edg\//, 'Edge'], [/OPR\//, 'Opera'], [/Firefox\//, 'Firefox'], [/CriOS|Chrome\//, 'Chrome'], [/Safari\//, 'Safari']]
    .find(([re]) => re.test(ua))?.[1];
  const os = [[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Mac OS X|Macintosh/, 'macOS'], [/Windows/, 'Windows'], [/CrOS/, 'ChromeOS'], [/Linux/, 'Linux']]
    .find(([re]) => re.test(ua))?.[1];
  return [browser, os].filter(Boolean).join(' on ');
}

export const onRequest = () => new Response('Method not allowed', { status: 405, headers: { allow: 'POST' } });
