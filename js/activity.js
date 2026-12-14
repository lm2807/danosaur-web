// Activity Monitor: Dan's own analytics, for his eyes only. It's a secret app: it shows up
// on the desktop only after "Log in as Dan" (js/os.js, Dan mode), and its numbers come from
// /admin/stats (functions/admin/stats.js), which Cloudflare Access keeps to Dan alone.
// Anyone reading this code can see the app exists, but not the numbers.
DanOS.register({
  id: 'activity', title: 'Activity Monitor', deskLabel: 'Activity Monitor', icon: 'activity', accent: 'var(--e)',
  secret: true, secretDesktop: 5,
  w: 660, h: 600, fx: 0.3, fy: 0.25, minW: 320,
  render(body) {
    const { h, store } = DanOS;
    body.classList.add('am');
    const RANGES = [[1, '24h'], [7, '7d'], [30, '30d'], [90, '90d']];
    let days = Number(store.get('danos.am.days')) || 7;
    if (!RANGES.some(([d]) => d === days)) days = 7;

    const tabs = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Time range' }, RANGES.map(([d, label]) =>
      h('button', { role: 'tab', onclick: () => { days = d; store.set('danos.am.days', String(d)); load(); } }, label)));
    const updated = h('span', { class: 'muted small' });
    const refresh = h('button', { class: 'btn small', title: 'Refresh', 'aria-label': 'Refresh', onclick: () => load() }, '↻');
    const main = h('div', { class: 'am-main' });
    body.append(h('div', { class: 'lb-bar am-bar' }, tabs, h('span', { class: 'am-right' }, updated, refresh)), main);

    const num = (n) => Number(n || 0).toLocaleString();
    const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
    let regions;
    try { regions = new Intl.DisplayNames(['en'], { type: 'region' }); } catch { regions = null; }
    const country = (code) => { try { return (code && regions?.of(code)) || code || 'Unknown'; } catch { return code; } };
    const REFERRERS = { 'com.linkedin.android': 'LinkedIn (Android app)', 'linkedin.com': 'LinkedIn', 'lnkd.in': 'LinkedIn', 'google.com': 'Google', 't.co': 'X / Twitter', 'l.facebook.com': 'Facebook', 'm.facebook.com': 'Facebook', 'facebook.com': 'Facebook', 'l.instagram.com': 'Instagram' };
    const referrer = (host) => { if (!host) return 'Direct or unknown'; const bare = host.replace(/^www\./, ''); return REFERRERS[bare] || bare; };
    const DEVICES = { mobile: 'Phone', desktop: 'Desktop', tablet: 'Tablet' };

    const section = (title, ...kids) => h('section', { class: 'am-sec' }, h('h3', {}, title), ...kids);
    const meter = (rows, max) => h('ul', { class: 'am-rows' }, rows.map(([label, n, extra]) =>
      h('li', {}, h('span', { class: 'am-label', title: label }, label),
        h('span', { class: 'am-meter' }, h('i', { style: `width:${max ? Math.max(2, (n / max) * 100) : 0}%` })),
        h('b', {}, num(n)), extra ? h('span', { class: 'muted am-extra' }, extra) : null)));
    const note = (text) => h('p', { class: 'muted am-note' }, text);

    // Visits per local day (or hour, for 24h), filled in so quiet days show as gaps.
    function chart(hours, since, until) {
      const byHour = days === 1;
      const key = (t) => {
        const d = new Date(t);
        return byHour ? `${d.toDateString()} ${d.getHours()}` : d.toDateString();
      };
      const buckets = new Map();
      const step = byHour ? 3600_000 : 86400_000;
      const start = new Date(since);
      if (!byHour) start.setHours(0, 0, 0, 0);
      for (let t = start.getTime(); t < until; t += step) buckets.set(key(t), { t, n: 0 });
      for (const r of hours) {
        const b = buckets.get(key(r.hour));
        if (b) b.n += r.visits;
      }
      const list = [...buckets.values()].slice(-(byHour ? 24 : days));
      const max = Math.max(1, ...list.map((b) => b.n));
      const label = (t) => (byHour
        ? new Date(t).toLocaleTimeString(undefined, { hour: 'numeric' })
        : new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }));
      return h('div', { class: 'am-chart' },
        h('div', { class: 'am-bars', role: 'img', 'aria-label': `Visits per ${byHour ? 'hour' : 'day'}` }, list.map((b) =>
          h('span', { title: `${label(b.t)}: ${num(b.n)} visit${b.n === 1 ? '' : 's'}` },
            h('i', { style: `height:${b.n ? Math.max(4, (b.n / max) * 100) : 0}%` })))),
        h('div', { class: 'am-axis muted' }, h('span', {}, label(list[0]?.t)), h('span', {}, `max ${num(max)}`), h('span', {}, label(list[list.length - 1]?.t))));
    }

    function render(d) {
      const v = d.visits, appsErr = d.apps?.error, apps = Array.isArray(d.apps) ? d.apps : [], m = d.messages || {};
      const opens = apps.reduce((n, a) => n + a.opens, 0);
      const tile = (n, label, sub) => h('div', { class: 'am-tile' }, h('b', {}, n), h('span', {}, label), sub ? h('small', {}, sub) : null);
      const msgSub = m.error ? '?' : m.undelivered ? `⚠ ${m.undelivered} undelivered` : 'all delivered ✓';
      main.replaceChildren(
        h('div', { class: 'am-tiles' },
          tile(v.error ? '?' : num(v.total), 'Visits'),
          tile(appsErr ? '?' : num(opens), 'App opens'),
          tile(v.error || !v.total ? '–' : (opens / v.total).toFixed(1), 'Apps per visit'),
          tile(m.error ? '?' : num(m.inRange), 'Messages', msgSub)),
        section(days === 1 ? 'Visits per hour' : 'Visits per day', v.error ? note(v.error) : chart(v.hours, Date.parse(d.since), Date.parse(d.until))),
        v.error ? '' : h('div', { class: 'am-cols' },
          section('Where from', meter(v.referrers.slice(0, 8).map((r) => [referrer(r.name), r.visits]), v.referrers[0]?.visits)),
          section('Where', meter(v.countries.slice(0, 8).map((r) => [country(r.name), r.visits]), v.countries[0]?.visits))),
        v.error ? '' : section('Devices', meter(v.devices.map((r) => [DEVICES[r.name] || r.name, r.visits, `${pct(r.visits, v.total)}%`]), v.devices[0]?.visits)),
        section('Apps opened', appsErr ? note(appsErr) : !apps.length ? note('No app opens yet.') :
          meter(apps.map((a) => [DanOS.apps[a.app]?.title || a.app, a.opens, `${pct(a.phone, a.opens)}% phone`]), apps[0].opens)),
        note('Each app counts once per visit; the Welcome note that opens by itself doesn’t count. Visits miss people whose ad blockers stop Cloudflare’s beacon. App opens are grouped by UTC day.'),
      );
    }

    let seq = 0;
    async function load() {
      const mine = ++seq;
      tabs.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-selected', String(RANGES[i][0] === days)));
      updated.textContent = 'Loading…';
      refresh.disabled = true;
      try {
        const res = await fetch(`/admin/stats?days=${days}`, { redirect: 'manual', cache: 'no-store' });
        if (mine !== seq) return;
        if (!res.ok) {
          // Access sends people without a session to its login page (an opaque redirect here).
          updated.textContent = '';
          main.replaceChildren(h('div', { class: 'am-locked' },
            h('p', {}, '🔒 Your Dan session has expired.'),
            h('button', { class: 'btn primary', onclick: () => { location.href = '/admin/login'; } }, 'Log in again')));
          return;
        }
        render(await res.json());
        updated.textContent = `Updated ${new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
      } catch (e) {
        if (mine !== seq) return;
        updated.textContent = '';
        main.replaceChildren(note(`Couldn’t load the numbers (${e.message}).`));
      } finally {
        if (mine === seq) refresh.disabled = false;
      }
    }
    load();
  },
});
