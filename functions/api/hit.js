// Cloudflare Pages Function: counts app opens (js/os.js sends one beacon the
// first time each app opens in a visit). It stores only daily totals in D1
// (table app_opens, db/schema.sql): no cookies, IPs or anything about the visitor.
// See the numbers with scripts/stats.sh.

const APPS = new Set(['about', 'blaster', 'card', 'finder', 'mail', 'music', 'photos', 'readme', 'resume', 'telescope', 'terminal', 'trash', 'values', 'weather']);
const VIA = new Set(['click', 'link']);
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview/i;

export async function onRequestPost({ request, env }) {
  const done = new Response(null, { status: 204 });
  if (!env.DB || BOT.test(request.headers.get('User-Agent') || '')) return done;
  // Only the site itself (browsers always send Origin on a POST).
  const origin = request.headers.get('Origin') || '';
  if (!/^https:\/\/(www\.)?danosaur\.com$|^https:\/\/([a-z0-9-]+\.)?danosaur\.pages\.dev$/.test(origin)) return done;
  let b;
  try { b = await request.json(); } catch { return done; }
  if (!APPS.has(b.app) || !VIA.has(b.via)) return done;
  await env.DB.prepare(
    `INSERT INTO app_opens (day, app, via, mobile, opens) VALUES (date('now'), ?, ?, ?, 1)
     ON CONFLICT (day, app, via, mobile) DO UPDATE SET opens = opens + 1`,
  ).bind(b.app, b.via, b.mobile ? 1 : 0).run().catch((e) => console.error('hit:', e.message));
  return done;
}

export const onRequest = () => new Response('Method not allowed', { status: 405, headers: { allow: 'POST' } });
