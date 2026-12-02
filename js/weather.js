// Weather: a menu-bar widget plus a Weather window. The location is guessed
// from the visitor's IP address (or is a place they picked), and forecasts
// come from Open-Meteo. No API keys needed.
window.Weather = (() => {
  const { h, store, register, open } = DanOS;
  const LOC_KEY = 'danos.wx.loc', UNIT_KEY = 'danos.wx.units';
  const REFRESH_MS = 15 * 60 * 1000;
  const sess = {
    get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  };

  // WMO weather codes → label + icon kind
  const CODES = {
    0: ['Clear', 'sun'], 1: ['Mostly clear', 'sun'], 2: ['Partly cloudy', 'partly'], 3: ['Overcast', 'cloud'],
    45: ['Fog', 'fog'], 48: ['Freezing fog', 'fog'],
    51: ['Light drizzle', 'drizzle'], 53: ['Drizzle', 'drizzle'], 55: ['Heavy drizzle', 'drizzle'],
    56: ['Freezing drizzle', 'drizzle'], 57: ['Freezing drizzle', 'drizzle'],
    61: ['Light rain', 'rain'], 63: ['Rain', 'rain'], 65: ['Heavy rain', 'rain'],
    66: ['Freezing rain', 'rain'], 67: ['Freezing rain', 'rain'],
    71: ['Light snow', 'snow'], 73: ['Snow', 'snow'], 75: ['Heavy snow', 'snow'], 77: ['Snow grains', 'snow'],
    80: ['Light showers', 'rain'], 81: ['Showers', 'rain'], 82: ['Heavy showers', 'rain'],
    85: ['Snow showers', 'snow'], 86: ['Heavy snow showers', 'snow'],
    95: ['Thunderstorm', 'storm'], 96: ['Thunderstorm with hail', 'storm'], 99: ['Thunderstorm with hail', 'storm'],
  };
  const describe = (code, isDay = 1) => {
    const [label, kind] = CODES[code] || ['Unknown', 'cloud'];
    let icon = 'wx_' + kind;
    if (!isDay && kind === 'sun') icon = 'wx_moon';
    if (!isDay && kind === 'partly') icon = 'wx_partlyn';
    return { label, icon };
  };

  const state = { loc: null, ipCountry: null, data: null, error: null, loading: false };
  const listeners = new Set();
  const emit = () => listeners.forEach((f) => f());

  const getJSON = async (url, ms = 8000) => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(url, { signal: ctl.signal });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } finally { clearTimeout(t); }
  };

  // ---------- Location ----------
  // 1. /api/geo: a Cloudflare Pages Function (functions/api/geo.js) that reads
  //    Cloudflare's own IP geolocation. 2–3. Public IP lookups as fallbacks.
  const IP_SOURCES = ['/api/geo', 'https://get.geojs.io/v1/ip/geo.json', 'https://ipapi.co/json/'];
  async function ipLocation() {
    const cached = sess.get('danos.wx.ip');
    if (cached) return cached;
    for (const url of IP_SOURCES) {
      try {
        const j = await getJSON(url, 5000);
        const lat = parseFloat(j.latitude), lon = parseFloat(j.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
        const loc = { name: j.city || 'Your area', region: j.region || '', country: j.country_code || j.country || '', lat, lon, source: 'ip' };
        sess.set('danos.wx.ip', loc);
        return loc;
      } catch { /* try the next one */ }
    }
    return null;
  }
  const savedLoc = () => { try { return JSON.parse(store.get(LOC_KEY)); } catch { return null; } };

  function units() {
    const u = store.get(UNIT_KEY);
    if (u === 'F' || u === 'C') return u;
    const country = state.ipCountry || (navigator.language || '').split('-')[1] || '';
    return ['US', 'LR', 'MM', 'PR', 'GU'].includes(country.toUpperCase()) ? 'F' : 'C';
  }

  // ---------- Forecast ----------
  async function forecast(loc, u) {
    const key = `danos.wx.fc:${loc.lat.toFixed(2)},${loc.lon.toFixed(2)},${u}`;
    const cached = sess.get(key);
    if (cached && Date.now() - cached.at < REFRESH_MS) return cached.data;
    const q = new URLSearchParams({
      latitude: loc.lat, longitude: loc.lon, timezone: 'auto', forecast_days: 6,
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,is_day',
      hourly: 'temperature_2m,weather_code,is_day,precipitation_probability',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max',
      temperature_unit: u === 'F' ? 'fahrenheit' : 'celsius',
      wind_speed_unit: u === 'F' ? 'mph' : 'kmh',
    });
    const data = await getJSON('https://api.open-meteo.com/v1/forecast?' + q);
    sess.set(key, { at: Date.now(), data });
    return data;
  }

  async function refresh() {
    state.loading = true;
    state.error = null;
    emit();
    try {
      const ip = await ipLocation();
      state.ipCountry = ip?.country || null;
      state.loc = savedLoc() || ip;
      if (!state.loc) throw new Error('Couldn’t work out where you are.');
      state.data = await forecast(state.loc, units());
    } catch (e) {
      state.error = e.message === 'The user aborted a request.' ? 'The weather service timed out.' : (e.message || 'Weather unavailable.');
    }
    state.loading = false;
    emit();
  }

  function setLocation(loc) {
    if (loc) store.set(LOC_KEY, JSON.stringify(loc));
    else { try { localStorage.removeItem(LOC_KEY); } catch { /* ignore */ } }
    refresh();
  }
  function setUnits(u) { store.set(UNIT_KEY, u); refresh(); }

  // ---------- Formatting ----------
  const deg = (t) => `${Math.round(t)}°`;
  const clock = (iso) => { // "2026-12-02T16:28" in the location's own time zone
    const [hh, mm] = iso.slice(11, 16).split(':').map(Number);
    return `${hh % 12 || 12}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`;
  };
  const hourLabel = (iso) => { const hh = +iso.slice(11, 13); return `${hh % 12 || 12}${hh < 12 ? 'a' : 'p'}`; };
  const dayLabel = (ymd, i) => {
    if (i === 0) return 'Today';
    const [y, m, d] = ymd.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short' });
  };
  const compass = (d) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(d / 45) % 8];
  const place = (l) => [l.name, l.region && l.region !== l.name ? l.region : l.country].filter(Boolean).join(', ');

  // ---------- Menu-bar widget ----------
  function mount(slot) {
    if (!slot) return;
    const btn = h('button', { class: 'status-wx', title: 'Weather', 'aria-label': 'Weather', hidden: true, onclick: () => open('weather') });
    slot.replaceWith(btn);
    const draw = () => {
      const c = state.data?.current;
      if (!c) { btn.hidden = true; return; }
      const { label, icon } = describe(c.weather_code, c.is_day);
      btn.hidden = false;
      btn.replaceChildren(Sprites.img(icon, 2, ''), h('span', {}, deg(c.temperature_2m)));
      const text = `${place(state.loc)}: ${label}, ${deg(c.temperature_2m)}${units()}`;
      btn.title = text + '. Click for details.';
      btn.setAttribute('aria-label', 'Weather. ' + text);
    };
    listeners.add(draw);
    refresh();
    setInterval(refresh, REFRESH_MS);
  }

  // ---------- Weather window ----------
  register({
    id: 'weather', title: 'Weather', icon: 'wx_partly', accent: 'var(--b)',
    w: 520, h: 620, fx: 0.9, fy: 0.08, minW: 320,
    render(body, w) {
      body.classList.add('pad', 'wx-app');
      const results = h('div', { class: 'wx-results' });
      const input = h('input', { type: 'search', placeholder: 'City or town…', 'aria-label': 'Search for a city' });
      const search = async (e) => {
        e.preventDefault();
        const q = input.value.trim();
        if (!q) return;
        results.replaceChildren(h('p', { class: 'muted small' }, 'Searching…'));
        try {
          const j = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name: q, count: 6, language: 'en', format: 'json' })}`);
          const list = j.results || [];
          results.replaceChildren(...(list.length ? list.map((r) => h('button', {
            class: 'wx-result',
            onclick: () => {
              results.replaceChildren();
              input.value = '';
              setLocation({ name: r.name, region: r.admin1 || '', country: r.country_code || '', lat: r.latitude, lon: r.longitude, source: 'manual' });
            },
          }, h('b', {}, r.name), ' ', h('span', { class: 'muted' }, [r.admin1, r.country].filter(Boolean).join(', '))))
            : [h('p', { class: 'muted small' }, `No places found for “${q}”.`)]));
        } catch {
          results.replaceChildren(h('p', { class: 'muted small' }, 'Search isn’t working right now. Try again in a bit.'));
        }
      };
      const view = h('div', { 'aria-live': 'polite' });
      const unitBtns = ['F', 'C'].map((u) => h('button', { class: 'btn small', 'data-u': u, onclick: () => setUnits(u) }, '°' + u));
      const useIp = h('button', { class: 'linklike', onclick: () => setLocation(null) }, 'Use my location');
      body.append(
        view,
        h('form', { class: 'wx-search', onsubmit: search },
          h('label', { class: 'wx-h' }, 'Change location'),
          h('div', { class: 'wx-row' }, input, h('button', { class: 'btn small', type: 'submit' }, 'Search'))),
        results,
        h('div', { class: 'wx-foot' },
          h('span', { class: 'wx-units' }, ...unitBtns), useIp),
        h('p', { class: 'muted small wx-credit' },
          'Forecast by ', h('a', { href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener' }, 'Open-Meteo'),
          '. Your location is a rough guess from your IP address and is never stored on a server.'),
      );

      const draw = () => {
        const u = units();
        unitBtns.forEach((b) => b.classList.toggle('primary', b.dataset.u === u));
        useIp.hidden = !(state.loc?.source === 'manual');
        const d = state.data;
        if (!d) {
          view.replaceChildren(h('p', { class: 'muted' }, state.error || 'Checking the sky…'));
          return;
        }
        const c = d.current, dl = d.daily;
        const now = describe(c.weather_code, c.is_day);
        const start = Math.max(0, d.hourly.time.findIndex((t) => t >= c.time.slice(0, 13)));
        const hours = [];
        for (let i = start; i < start + 24 && i < d.hourly.time.length; i += 3) hours.push(i);
        const speed = u === 'F' ? 'mph' : 'km/h';
        view.replaceChildren(
          h('div', { class: 'wx-now' },
            Sprites.img(now.icon, 7, now.label),
            h('div', {},
              h('div', { class: 'wx-place' }, place(state.loc), state.loc.source === 'ip' ? h('span', { class: 'wx-tag' }, 'from your IP') : null),
              h('div', { class: 'wx-temp' }, deg(c.temperature_2m) + u, h('span', {}, now.label)),
              h('div', { class: 'muted' }, `H ${deg(dl.temperature_2m_max[0])}  L ${deg(dl.temperature_2m_min[0])}`))),
          h('dl', { class: 'specs wx-specs' },
            h('dt', {}, 'Feels like'), h('dd', {}, deg(c.apparent_temperature)),
            h('dt', {}, 'Humidity'), h('dd', {}, `${c.relative_humidity_2m}%`),
            h('dt', {}, 'Wind'), h('dd', {}, `${Math.round(c.wind_speed_10m)} ${speed} ${compass(c.wind_direction_10m)}`),
            h('dt', {}, 'Rain chance'), h('dd', {}, `${dl.precipitation_probability_max?.[0] ?? 0}%`),
            h('dt', {}, 'Sunrise'), h('dd', {}, clock(dl.sunrise[0])),
            h('dt', {}, 'Sunset'), h('dd', {}, clock(dl.sunset[0]))),
          h('div', { class: 'wx-h' }, 'Next 24 hours'),
          h('div', { class: 'wx-hours' }, hours.map((i) => {
            const x = describe(d.hourly.weather_code[i], d.hourly.is_day[i]);
            return h('div', { class: 'wx-hour', title: x.label },
              h('span', { class: 'muted small' }, i === start ? 'Now' : hourLabel(d.hourly.time[i])),
              Sprites.img(x.icon, 2, x.label), h('b', {}, deg(d.hourly.temperature_2m[i])));
          })),
          h('div', { class: 'wx-h' }, 'This week'),
          h('div', { class: 'wx-days' }, dl.time.map((t, i) => {
            const x = describe(dl.weather_code[i]);
            const pop = dl.precipitation_probability_max?.[i];
            return h('div', { class: 'wx-day' },
              h('b', {}, dayLabel(t, i)), Sprites.img(x.icon, 2, ''),
              h('span', { class: 'wx-day-label' }, x.label),
              h('span', { class: 'wx-pop' }, pop >= 20 ? `${pop}%` : ''),
              h('span', { class: 'wx-range' }, h('span', { class: 'muted' }, deg(dl.temperature_2m_min[i])), ' / ', deg(dl.temperature_2m_max[i])));
          })),
          ...(state.error ? [h('p', { class: 'muted small' }, state.error)] : []),
        );
      };
      listeners.add(draw);
      w.cleanup.push(() => listeners.delete(draw));
      draw();
    },
  });

  return { mount, refresh, state };
})();
