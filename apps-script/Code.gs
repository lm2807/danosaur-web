/** @OnlyCurrentDoc */ // limits Sheets access to this one spreadsheet

// DanOSaur Mail hook: a Google Apps Script web app, bound to Dan's "DanOSaur
// Mail" Google Sheet. The site's /api/contact Pages Function posts each
// message here (after its Turnstile check); this logs it as a row in the
// Sheet and emails Dan a DanOSaur-styled copy whose Reply goes to the sender.
//
// Setup: Sheet → Extensions → Apps Script → paste this file, set SECRET to the
// shared secret (the Pages secret CONTACT_HOOK_SECRET holds the same value),
// Deploy → New deployment → Web app, Execute as: Me, Who has access: Anyone.
// The deployment URL goes in the Pages secret CONTACT_HOOK_URL.

const SECRET = 'PASTE-THE-SHARED-SECRET-HERE';
const TO = 'lm2807@gmail.com';
const SITE = 'https://www.danosaur.com';
const SHEET = 'Messages';
const COLUMNS = ['Received', 'Name', 'Email', 'Message', 'Location', 'Device'];

function doPost(e) {
  let m;
  try { m = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, error: 'bad request' }); }
  if (!SECRET || SECRET.startsWith('PASTE') || m.secret !== SECRET) return json_({ ok: false, error: 'forbidden' });
  const str = (v, max) => String(v == null ? '' : v).slice(0, max);
  m = {
    name: str(m.name, 100), email: str(m.email, 200), message: str(m.message, 5000),
    location: str(m.location, 120), device: str(m.device, 80),
  };

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const when = new Date();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  let row;
  try {
    const sheet = sheet_(ss);
    // A leading = + - @ would make Sheets treat the text as a formula.
    const cell = (v) => (/^[=+\-@\t\r]/.test(v) ? "'" + v : v);
    // Fill columns by their header, so columns can be reordered or deleted in the Sheet.
    const values = { Received: when, Name: cell(m.name), Email: cell(m.email), Message: cell(m.message), Location: cell(m.location), Device: cell(m.device) };
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    sheet.appendRow(headers.map((h) => (h in values ? values[h] : '')));
    row = sheet.getLastRow();
  } finally {
    lock.releaseLock();
  }

  const mail = buildEmail({
    ...m,
    when: Utilities.formatDate(when, ss.getSpreadsheetTimeZone(), "EEE, MMM d · h:mm a z"),
    number: row - 1,
    logUrl: ss.getUrl() + '#gid=' + sheet_(ss).getSheetId() + '&range=A' + row,
  });
  MailApp.sendEmail({ to: TO, replyTo: m.email, name: 'DanOSaur Mail', subject: mail.subject, htmlBody: mail.html, body: mail.text });
  return json_({ ok: true });
}

// Run once from the editor (▶ Run) to check the email looks right.
function sendTestEmail() {
  const mail = buildEmail({
    name: 'Test Dino', email: TO,
    message: 'Hi Dan!\n\nThis is a test from the Apps Script editor.\n\nRawr,\nTest Dino',
    location: 'Portland, Oregon, US', device: 'Chrome on macOS', when: 'Just now', number: 0, logUrl: SITE,
  });
  MailApp.sendEmail({ to: TO, name: 'DanOSaur Mail', subject: mail.subject, htmlBody: mail.html, body: mail.text });
}

function sheet_(ss) {
  let s = ss.getSheetByName(SHEET);
  if (!s) {
    s = ss.insertSheet(SHEET, 0);
    s.appendRow(COLUMNS);
    s.setFrozenRows(1);
    s.getRange(1, 1, 1, COLUMNS.length).setFontWeight('bold').setBackground('#1a1c2c').setFontColor('#f4f4f4');
    s.getRange('A:A').setNumberFormat('yyyy-mm-dd h:mm am/pm');
    const msg = COLUMNS.indexOf('Message') + 1;
    s.setColumnWidth(msg, 420);
    s.getRange(1, msg, s.getMaxRows(), 1).setWrap(true);
  }
  return s;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- The email ----------
// Table layout with inline styles, because that's what email clients render.
// The header and title bar are images so the pixel font survives Gmail, which
// ignores web fonts; Apple Mail also gets the site's fonts for the text.
function buildEmail(m) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const K = '#1a1c2c', W = '#f4f4f4', G = '#566c86', g = '#94b0c2', B = '#3b5dc9';
  const PX = "'Silkscreen','Courier New',monospace";
  const UI = "'Ark Pixel',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
  const first = m.name.split(/\s+/)[0] || 'them';
  const reSubject = 'Re: Your message on danosaur.com';

  const row = (label, value) => value ? `
        <tr>
          <td valign="top" style="padding:5px 12px 5px 0;width:84px;font-family:${PX};font-size:11px;letter-spacing:1px;color:${G};text-transform:uppercase;white-space:nowrap">${label}</td>
          <td valign="top" style="padding:4px 0;font-family:${UI};font-size:16px;line-height:1.4;color:${K};word-break:break-word;overflow-wrap:anywhere">${value}</td>
        </tr>` : '';
  const button = (href, text, primary) => `
          <td style="padding:0 12px 0 0">
            <a href="${esc(href)}" style="display:inline-block;padding:8px 16px;border:2px solid ${K};background:${primary ? B : W};color:${primary ? W : K};font-family:${UI};font-size:15px;font-weight:600;text-decoration:none;box-shadow:2px 2px 0 ${K}">${text}</a>
          </td>`;

  const html = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<link href="https://fonts.googleapis.com/css2?family=Silkscreen&display=swap" rel="stylesheet">
<style>@font-face{font-family:'Ark Pixel';src:url(${SITE}/fonts/ark-pixel-12px-v2026.11.10.woff2) format('woff2')}</style>
</head>
<body style="margin:0;padding:0;background:${K}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${K}">
  <tr><td align="center" style="padding:24px 12px 32px">
    <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;table-layout:fixed">
      <tr><td><img src="${SITE}/assets/email/header.png" width="560" alt="DanOSaur Mail: you've got a message" style="display:block;width:100%;max-width:560px;height:auto;border:0;color:${W};font-family:${PX}"></td></tr>
      <tr><td style="height:14px;line-height:14px;font-size:0">&nbsp;</td></tr>
      <tr><td><img src="${SITE}/assets/email/titlebar.png" width="560" alt="New message" style="display:block;width:100%;max-width:560px;height:auto;border:0"></td></tr>
      <tr><td style="background:${W};border:2px solid ${K};border-top:0;padding:18px 22px 22px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          ${row('From', `<b>${esc(m.name)}</b> &lt;<a href="mailto:${esc(m.email)}" style="color:${B}">${esc(m.email)}</a>&gt;`)}
          ${row('When', esc(m.when))}
          ${row('Where', esc(m.location))}
          ${row('Device', esc(m.device))}
        </table>
        <div style="border-top:2px dotted ${g};margin:14px 0 16px;font-size:0;line-height:0">&nbsp;</div>
        <div style="font-family:${UI};font-size:17px;line-height:1.55;color:${K};word-break:break-word;overflow-wrap:anywhere">${esc(m.message).replace(/\r?\n/g, '<br>')}</div>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px"><tr>
          ${button(`mailto:${m.email}?subject=${encodeURIComponent(reSubject)}`, `↩ Reply to ${esc(first)}`, true)}
          ${button(m.logUrl, '▦ Open the log', false)}
        </tr></table>
      </td></tr>
      <tr><td style="padding:14px 2px 0;font-family:${PX};font-size:10px;letter-spacing:1px;line-height:1.6;color:${G};text-transform:uppercase">
        ${m.number ? `Message #${m.number} · ` : ''}Sent from the contact form at <a href="${SITE}" style="color:${g}">www.danosaur.com</a>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;

  const text = [
    `New message from ${m.name} <${m.email}>`,
    `When: ${m.when}`,
    m.location ? `Where: ${m.location}` : null,
    m.device ? `Device: ${m.device}` : null,
    '', m.message, '',
    `Log: ${m.logUrl}`,
  ].filter((l) => l != null).join('\n');

  return { subject: `New DanOSaur Mail from ${m.name}`, html, text };
}
