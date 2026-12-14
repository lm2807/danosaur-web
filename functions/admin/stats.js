// Numbers for the Activity Monitor app (js/activity.js). Only Dan gets here (_middleware.js).
// GET /admin/stats?days=1|7|30|90
//
//   visits    Cloudflare Web Analytics: page loads per hour, referrers, countries, devices
//   apps      app opens per app (D1 app_opens, from functions/api/hit.js), grouped by UTC day
//   messages  contact-form messages (D1 messages): how many, and any that didn't get delivered
//
// Secrets (wrangler pages secret put … --project-name danosaur):
//   CF_ANALYTICS_TOKEN  an API token with Account → Account Analytics → Read
//   CF_ACCOUNT_ID       the Cloudflare account ID
//   CF_WA_SITE_TAG      the Web Analytics site tag for www.danosaur.com
// Binding: DB, the D1 database danosaur-contact.

const RANGES = new Set([1, 7, 30, 90]);
const HOUR = 3600_000;
// The analytics API samples ranges longer than about 8 days (1 in 10), which erases a small
// site's numbers, but answers exactly for shorter ones. So it's asked a week at a time.
const CHUNK = 7 * 24 * HOUR;

async function visits(env, since, until) {
  if (!env.CF_ANALYTICS_TOKEN || !env.CF_ACCOUNT_ID || !env.CF_WA_SITE_TAG) return { error: 'Visits need the CF_ANALYTICS_TOKEN, CF_ACCOUNT_ID and CF_WA_SITE_TAG secrets.' };
  const windows = [];
  for (let s = since; s < until; s += CHUNK) windows.push([s, Math.min(s + CHUNK, until)]);
  const group = (alias, dims, limit) =>
    `${alias}: rumPageloadEventsAdaptiveGroups(limit: ${limit}, filter: $f) { sum { visits } dimensions { ${dims} } }`;
  const query = `query($a: String!, $f: AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject!) {
    viewer { accounts(filter: { accountTag: $a }) {
      ${group('hours', 'datetimeHour', 200)}
      ${group('referrers', 'refererHost', 100)}
      ${group('countries', 'countryName', 100)}
      ${group('devices', 'deviceType', 10)}
    } } }`;
  const parts = await Promise.all(windows.map(async ([s, e]) => {
    const res = await fetch('https://api.cloudflare.com/client/v4/graphql', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.CF_ANALYTICS_TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({ query, variables: {
        a: env.CF_ACCOUNT_ID,
        f: { siteTag: env.CF_WA_SITE_TAG, datetime_geq: new Date(s).toISOString(), datetime_lt: new Date(e).toISOString() },
      } }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok || d.errors?.length) throw new Error(d.errors?.[0]?.message || `analytics API ${res.status}`);
    return d.data.viewer.accounts[0];
  }));
  // Add up the weekly answers.
  const tally = (key, dim) => {
    const m = new Map();
    for (const p of parts) for (const r of p[key]) m.set(r.dimensions[dim], (m.get(r.dimensions[dim]) || 0) + r.sum.visits);
    return [...m].map(([name, n]) => ({ name, visits: n })).sort((a, b) => b.visits - a.visits);
  };
  const hours = tally('hours', 'datetimeHour').sort((a, b) => a.name.localeCompare(b.name)).map((r) => ({ hour: r.name, visits: r.visits }));
  return {
    total: hours.reduce((n, r) => n + r.visits, 0),
    hours,
    referrers: tally('referrers', 'refererHost'),
    countries: tally('countries', 'countryName'),
    devices: tally('devices', 'deviceType'),
  };
}

async function apps(env, since) {
  const day = new Date(since).toISOString().slice(0, 10);
  const { results } = await env.DB.prepare(
    `SELECT app, SUM(opens) AS opens,
            SUM(CASE WHEN mobile = 1 THEN opens ELSE 0 END) AS phone,
            SUM(CASE WHEN via = 'link' THEN opens ELSE 0 END) AS link
     FROM app_opens WHERE day >= ? GROUP BY app ORDER BY opens DESC`,
  ).bind(day).all();
  return results;
}

async function messages(env, since) {
  const iso = new Date(since).toISOString().slice(0, 19) + 'Z';
  const row = await env.DB.prepare(
    `SELECT SUM(received_at >= ?) AS inRange,
            SUM(delivered IS NULL) AS undelivered,
            MAX(received_at) AS last
     FROM messages`,
  ).bind(iso).first();
  return { inRange: row?.inRange || 0, undelivered: row?.undelivered || 0, last: row?.last || null };
}

// Each part fails on its own, so a missing token still shows the app opens.
const settle = (p) => p.then((data) => data, (e) => ({ error: e.message }));

export async function onRequestGet({ request, env }) {
  const asked = Number(new URL(request.url).searchParams.get('days'));
  const days = RANGES.has(asked) ? asked : 7;
  const until = Math.floor(Date.now() / HOUR) * HOUR + HOUR; // through the end of this hour
  const since = until - days * 24 * HOUR;
  const [v, a, m] = await Promise.all([
    settle(visits(env, since, until)),
    env.DB ? settle(apps(env, since)) : { error: 'No DB binding.' },
    env.DB ? settle(messages(env, since)) : { error: 'No DB binding.' },
  ]);
  return Response.json({ days, since: new Date(since).toISOString(), until: new Date(until).toISOString(), visits: v, apps: a, messages: m });
}
