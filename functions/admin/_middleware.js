// Guards everything under /admin: only Dan, logged in through Cloudflare Access.
//
// Cloudflare Access (Zero Trust → Access → Applications) protects www.danosaur.com/admin*
// and lets only Dan's email in. Access adds a signed token (Cf-Access-Jwt-Assertion) to every
// request it lets through; checking it here also covers danosaur.pages.dev and any other
// hostname that Access doesn't sit in front of.
//
// Secrets (wrangler pages secret put … --project-name danosaur):
//   ACCESS_TEAM_DOMAIN  the Zero Trust team domain, e.g. something.cloudflareaccess.com
//   ACCESS_AUD          the Access application's AUD tag
// Local testing: ADMIN_DEV=1 in .dev.vars skips the check, on localhost only.

let certs = { url: '', at: 0, keys: [] };

const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const json = (s) => JSON.parse(new TextDecoder().decode(b64(s)));

async function signingKeys(team) {
  const url = `https://${team}/cdn-cgi/access/certs`;
  if (certs.url !== url || Date.now() - certs.at > 3600_000) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`certs ${res.status}`);
    certs = { url, at: Date.now(), keys: (await res.json()).keys || [] };
  }
  return certs.keys;
}

async function isDan(request, env) {
  const host = new URL(request.url).hostname;
  if (env.ADMIN_DEV === '1' && (host === 'localhost' || host === '127.0.0.1')) return true;
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return false;
  try {
    const [h, p, sig] = token.split('.');
    const header = json(h), claims = json(p);
    if (claims.iss !== `https://${env.ACCESS_TEAM_DOMAIN}`) return false;
    if (![].concat(claims.aud).includes(env.ACCESS_AUD)) return false;
    if (!claims.exp || claims.exp * 1000 < Date.now()) return false;
    const jwk = (await signingKeys(env.ACCESS_TEAM_DOMAIN)).find((k) => k.kid === header.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64(sig), new TextEncoder().encode(`${h}.${p}`));
  } catch (e) {
    console.error('admin auth:', e.message);
    return false;
  }
}

export async function onRequest({ request, env, next }) {
  if (!(await isDan(request, env))) {
    return new Response('guest is not in the sudoers file. This incident will be reported. 🦖\n', {
      status: 403, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
  const res = await next();
  const out = new Response(res.body, res);
  out.headers.set('cache-control', 'no-store, private');
  return out;
}
