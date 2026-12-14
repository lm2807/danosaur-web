# DanOSaur

A pixel-art "desktop OS" redesign of danosaur.com. Plain HTML/CSS/JS with no build step.

## Run it

```sh
cd ~/git/danosaur && python3 -m http.server 8765
open http://127.0.0.1:8765
```

Serve it over HTTP rather than opening `index.html` as a file. Over `file://` the pixel portrait stays smooth instead of posterized.

Useful URLs:
- `?boot=0` skips the boot and login sequence.
- `#resume`, `#photos`, `#telescope`, `#music`, `#mail`, `#terminal`, `#values`, `#weather` and `#blaster` open straight into one app. These work as shareable deep links.

## Layout

| File | What it holds |
|---|---|
| `js/content.js` | **All of Dan's words**: bio, jobs, values, photo list, dad jokes |
| `js/sprites.js` | Pixel art as character grids. Outlines are added automatically |
| `js/os.js` | Window manager, menu bar, dock, boot/login, wallpaper |
| `js/apps.js` | About, Résumé, Values, Lightbox, Telescope, Tapedeck, Mail, Terminal, Trash, Welcome note, DanOSaur HD |
| `js/activity.js` | Activity Monitor, a secret app: it appears only after "Log in as Dan" (hold ⌘⇧ on the login screen and click, or long-press the name on a phone), which goes through Cloudflare Access. Shows visits, referrers, countries, devices, app opens and contact-form health from `/admin/stats` |
| `js/music.js` | Boot chime, and the Tapedeck player for 30-second iTunes previews (bands are in `content.js`) |
| `js/blaster.js` | Ticket Blaster: side-scrolling shooter against IT issues |
| `js/vendor/qrcode.js` | QR code generator for the dan.vcf business card (Kazuhiko Arase, MIT) |
| `js/screensaver.js` | Screensaver after two idle minutes (desktop), also in the DanOSaur menu |
| `js/extinction.js` | Konami code (or `extinct` in the Terminal): dino stampede, asteroid, GAME OVER, restart |
| `js/weather.js` | Menu-bar weather widget and Weather window (Open-Meteo, no API key) |
| `functions/api/geo.js` | Cloudflare Pages Function: visitor location from Cloudflare's IP geolocation. Locally it 404s and the widget falls back to geojs.io, then ipapi.co |
| `functions/api/contact.js` | Pages Function behind the Mail app: checks Cloudflare Turnstile, then hands the message to the Apps Script below (falling back to Dan's Google Form). Secrets: `TURNSTILE_SECRET`, `CONTACT_HOOK_URL`, `CONTACT_HOOK_SECRET`, `CONTACT_FORM`. For local testing put Turnstile's test secret and the others in a gitignored `.dev.vars` and run `npx wrangler pages dev .` |
| `functions/api/hit.js` | Pages Function that counts app opens: the first time each app opens in a visit, the site sends one beacon, and this adds 1 to that day's total in D1 (`app_opens`). No cookies or visitor data. `scripts/stats.sh [days]` prints the totals; overall visits are in Cloudflare Web Analytics (dashboard → Workers & Pages → danosaur → Metrics) |
| `functions/admin/` | Dan-only endpoints behind Cloudflare Access (an Access application on `www.danosaur.com/admin` that allows only Dan's email). `_middleware.js` also verifies Access's signed token, so other hostnames like `danosaur.pages.dev` get a 403. `login.js` returns to the desktop after the Access login, `whoami.js` is the "is this Dan?" check, `stats.js` feeds Activity Monitor. Secrets: `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `CF_ANALYTICS_TOKEN` (Account Analytics: Read), `CF_ACCOUNT_ID`, `CF_WA_SITE_TAG`. Locally, `ADMIN_DEV=1` in `.dev.vars` skips the check on localhost |
| `db/schema.sql` | D1 database `danosaur-contact` (binding `DB` on the Pages project): a backup copy of every contact message, saved before the site says "sent", with `delivered` = sheet / form / empty. Find undelivered ones with `npx wrangler d1 execute danosaur-contact --remote --command "SELECT * FROM messages WHERE delivered IS NULL"` |
| `apps-script/Code.gs` | Google Apps Script web app bound to the "DanOSaur Mail" Sheet: logs each message as a row and emails Dan a DanOSaur-styled copy (Reply goes to the sender). Its `SECRET` matches `CONTACT_HOOK_SECRET`; the copy in the repo has a placeholder |
| `fonts/` | Ark Pixel, the body font (by TakWolf, [SIL Open Font License](fonts/ark-pixel-OFL.txt)), trimmed to Latin and the site's symbols with `pyftsubset`. Titles use Silkscreen and the Terminal uses VT323 (both SIL OFL, trimmed and self-hosted the same way, so nothing loads from Google) |
| `_headers` | Cloudflare Pages headers: fonts may be loaded from other origins (the contact email) and cached for a year, so a new font version needs a new file name |
| `assets/email/` | Header and title-bar images for that email (pixel fonts as images, since Gmail ignores web fonts) |
| `_redirects` | Cloudflare Pages redirects: the old Google Sites paths (/work, /photo, /contact) open the matching app |
| `.github/workflows/deploy.yml` | Deploys to Cloudflare Pages on every push to `main` (runs `scripts/deploy.sh`), so editing a file on GitHub.com is enough to update the site |
| `scripts/deploy.sh` | Deploys the committed files (HEAD) to Cloudflare Pages, project `danosaur` on the lm2807 account. `--preview` deploys a preview branch |
| `assets/` | Photos (`photos/`: 2048px full size, `md/` 1280px, `thumbs/` 480px, metadata stripped), portrait, the contact email's images, and `og.png` (the 1200×627 link-preview image: a screenshot of the empty desktop) |

## Easter eggs

Spoilers: the moon on the wallpaper is tonight's real phase (preview others with `?moon=0`–`1`) and opens the Telescope; the White Stag hops when clicked and wears a red nose all December; the Terminal has hidden commands (`sudo`, `man dan`, `coffee`, `hire dan`, `extinct`…); and ↑↑↓↓←→←→BA ends the world.

## TODO

- [x] Fastly dates: March 2021 – February 2022 (confirmed by Dan, 2026-12-03).
- [x] Full-resolution photos (35, from Dan's originals, 2026-12-03).
- [x] Tapedeck plays 30-second iTunes previews of Dan's favorite bands. Apple's rules: stream from Apple only (no downloading or re-hosting), credit “courtesy of iTunes”, and link each track to its store page.
- [x] Contact form: the Mail app sends through `functions/api/contact.js` (Turnstile, then the Apps Script: a Sheet row plus a styled email; the Google Form is the fallback). The form's address is no longer on the site, but it was public before, so a fresh copy of the form would shut out bots that already know it.
- [x] Hosting: Cloudflare Pages project `danosaur` (lm2807 account), live at www.danosaur.com since 2026-12-03. DNS moved from Hover to Cloudflare; danosaur.com redirects to www (a Redirect Rule in the dashboard).

## License

The code is [MIT](LICENSE). The writing, photos and artwork about Dan (including the mascot) aren't covered by it. The fonts in `fonts/` are under the SIL Open Font License 1.1: Ark Pixel © TakWolf ([license](fonts/ark-pixel-OFL.txt)), Silkscreen © The Silkscreen Project Authors ([license](fonts/silkscreen-OFL.txt)), VT323 © The VT323 Project Authors ([license](fonts/vt323-OFL.txt)).
