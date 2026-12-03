// Cloudflare Pages Function: the Mail app's contact form.
// 1. Checks the visitor passed Cloudflare Turnstile (the CAPTCHA).
// 2. Forwards the message to Dan's Google Form, which logs it and emails Dan.
// The form's ID and field names live in the CONTACT_FORM secret, not in this
// public repo, so bots can't skip the CAPTCHA by posting to the form directly.
//
// Secrets (wrangler pages secret put … --project-name danosaur):
//   TURNSTILE_SECRET  the widget's secret key
//   CONTACT_FORM      {"id":"1FAIpQ…","name":"entry.…","email":"entry.…","message":"entry.…"}

const LIMITS = { name: 100, email: 200, subject: 150, message: 5000 };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const reply = (status, error) => Response.json(error ? { ok: false, error } : { ok: true }, { status });

export async function onRequestPost({ request, env }) {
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

  const form = JSON.parse(env.CONTACT_FORM);
  const message = f.subject ? `Subject: ${f.subject}\n\n${f.message}` : f.message;
  const res = await fetch(`https://docs.google.com/forms/d/e/${form.id}/formResponse`, {
    method: 'POST',
    body: new URLSearchParams({ [form.name]: f.name, [form.email]: f.email, [form.message]: message }),
  }).catch(() => null);
  if (!res?.ok) return reply(502, 'The mail server is having a moment. Please try again later.');
  return reply(200);
}

export const onRequest = () => new Response('Method not allowed', { status: 405, headers: { allow: 'POST' } });
