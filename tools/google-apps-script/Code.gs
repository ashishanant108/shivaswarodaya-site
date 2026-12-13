/**
 * Shiva Swarodaya · student register, course emails and attendance
 * ----------------------------------------------------------------
 * Lives inside the Google Sheet "Shiva Swarodaya · Students" (Extensions → Apps Script),
 * owned by the swarodayashiva@gmail.com account. The website's forms send here.
 *
 * Tabs (created automatically when first needed):
 *   Meet your Swara    one row per student of the free course (Day 0 … Day 7 columns = lesson opened)
 *   Lessons            the 8 lessons: subject, a short message and the YouTube link for each day (edit freely)
 *   Foundation course  registrations for the paid foundation course (payment and attendance columns)
 *   Practice sessions  enrolment requests for the weekly practice sessions, with the eligibility check
 *   Book codes         optional: one code per printed copy of Swara Vigyaan, for automatic eligibility
 *   Attendance         a log line every time a student opens a lesson page from an email
 *   Messages           contact-form messages
 *   Unsubscribed       email and date only, for everyone who opted out (kept so they are never emailed again)
 *
 * How Meet your Swara runs:
 *   registration → Day 0 email straight away → sendDailyLessons() each morning sends Day 1 … Day 7.
 *   Each email links to the private lesson page on the website with the student's code (?t=…);
 *   when the page opens it tells this script, which ticks that day in the student's row.
 *
 * Script properties (Project Settings → Script properties):
 *   SENDER_EMAIL   the address emails come from. Now: swarodayashiva@gmail.com. Later: e.g. namaste@shivaswarodaya.com
 *   SENDER_NAME    e.g. "Ma Shakti Devpriya · Shiva Swarodaya"
 *   SEND_VIA       "gmail" (default; up to about 100 emails a day) or "brevo" (300 a day free; needs BREVO_API_KEY
 *                  and SENDER_EMAIL verified in Brevo; use this once the domain address exists)
 *   BREVO_API_KEY  only when SEND_VIA is "brevo"
 *   SITE_URL       the website address, e.g. https://shivaswarodaya.com (lesson pages live at SITE_URL/learn/)
 *   NOTIFY_EMAIL   where notifications go (new messages, enrolments to check), e.g. swarodayashiva@gmail.com
 *
 * Run once from the editor after pasting: setup()  (creates the tabs and schedules the daily jobs).
 */

const TZ = 'Asia/Kolkata';
const CONSENT_VERSION = '2026-11-23';
const KEEP = { unsubscribedDays: 30, registrationYears: 5, messageYears: 3 };   // Privacy policy, section 7
const DAYS = 8;                                                                // Day 0 … Day 7

const H = {
  mys: ['Registered (IST)', 'Name', 'Email', 'City', 'WhatsApp', 'Consent', 'Consent version', 'Code',
        'Status', 'Status updated', 'Last day sent', 'Day 0', 'Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7',
        'Last sent on (IST)', 'Reminder sent for day'],
  lessons: ['Day', 'Subject', 'Message', 'YouTube link', 'Practice'],
  foundation: ['Registered (IST)', 'Name', 'Email', 'City', 'WhatsApp', 'Consent', 'Consent version', 'Code',
               'Status', 'Status updated', 'Payment', 'Amount (₹)', 'Payment reference', 'Batch', 'Session 1', 'Session 2', 'Completed'],
  practice: ['Requested (IST)', 'Name', 'Email', 'City', 'WhatsApp', 'Consent', 'Consent version', 'Code',
             'Status', 'Status updated', 'Eligible through', 'Book code / order no.', 'Eligibility', 'Batch',
             'Member from', 'Paid until', 'Months attended'],
  codes: ['Code', 'Used by', 'Used on (IST)'],
  attendance: ['Time (IST)', 'Email', 'Programme', 'Session'],
  messages: ['Received (IST)', 'Name', 'Email', 'Topic', 'Message', 'Replied'],
  unsub: ['Email', 'Unsubscribed on (IST)'],
  calendar: ['Date', 'Time', 'Title', 'Type', 'Mode', 'Link', 'Notes', 'Show'],
};
const TAB = { mys: 'Meet your Swara', lessons: 'Lessons', foundation: 'Foundation course', practice: 'Practice sessions',
              codes: 'Book codes', attendance: 'Attendance', messages: 'Messages', unsub: 'Unsubscribed',
              calendar: 'Calendar' };
const COL = { email: 3, code: 8, status: 9, statusAt: 10, lastSent: 11, day0: 12, sentOn: 20, reminded: 21 };   // shared by the student tabs (sentOn, reminded: Meet your Swara only)
const REMIND_AFTER_DAYS = 2;                                                    // unopened lesson: one reminder after this many mornings

// ---------------------------------------------------------------- web entry points
function doPost(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.website) return json_({ ok: true });                                   // honeypot filled in: a bot
    if (p.form === 'contact') return contact_(p);
    if (p.form === 'foundation') return enrol_('foundation', p);
    if (p.form === 'practice') return enrol_('practice', p);
    return enrol_('mys', p);
  } catch (err) { console.error(err); logError_('Form (' + (p.form || 'register') + '): ' + err); return json_({ ok: false }); }
}

/** GET ?lesson=3&t=CODE  → lesson details for the website's lesson page, and ticks attendance.
 *  GET ?unsub=CODE         → unsubscribes and shows a short confirmation page. */
function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.unsub) return unsubscribePage_(p.unsub);
    if (p.lesson !== undefined) return json_(lesson_(Number(p.lesson), p.t || ''));
    if (p.calendar !== undefined) return json_(calendar_());
  } catch (err) { console.error(err); logError_('Website request: ' + err); }
  return json_({ ok: false });
}

// ---------------------------------------------------------------- public calendar
// The "Calendar" tab feeds the Calendar page and the Home page. Only these eight columns
// leave the Sheet; nothing from the student tabs. Never put a paid Zoom link in "Link":
// members get those by email. Cached for 5 minutes.
function calendar_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('calendar'); if (hit) return JSON.parse(hit);
  const sh = sheet_(TAB.calendar, H.calendar);
  const last = sh.getLastRow();
  const vals = last < 2 ? [] : sh.getRange(2, 1, last - 1, H.calendar.length).getValues();
  const txt = (v, f) => v instanceof Date ? Utilities.formatDate(v, TZ, f) : String(v == null ? '' : v).trim();
  const rows = vals
    .map((r) => ({ date: txt(r[0], 'yyyy-MM-dd'), time: txt(r[1], 'h:mm a') + (r[1] instanceof Date ? ' IST' : ''),
                   title: txt(r[2]), type: txt(r[3]), mode: txt(r[4]), link: txt(r[5]), notes: txt(r[6]), show: txt(r[7]) }))
    .filter((r) => r.title && !/^no$/i.test(r.show));
  const out = { ok: true, rows: rows };
  cache.put('calendar', JSON.stringify(out), 300);
  return out;
}

// ---------------------------------------------------------------- registrations
function enrol_(kind, p) {
  const email = clean_(p.email).toLowerCase();
  const name = clean_(p.name || p.firstname);
  if (!isEmail_(email) || !name || p.consent !== 'yes') return json_({ ok: false });
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  let row, code, sh, isNew;
  try {
    sh = sheet_(TAB[kind], H[kind]);
    const existing = findRow_(sh, COL.email, email);
    row = existing || sh.getLastRow() + 1; isNew = !existing;
    const prev = existing ? sh.getRange(row, 1, 1, H[kind].length).getValues()[0] : [];
    const keep = (v, i) => v || prev[i] || '';                                    // repeat sign-up keeps earlier details
    code = prev[COL.code - 1] || newCode_();
    const status = kind === 'mys' ? 'Active' : (kind === 'foundation' ? 'Registered' : 'Requested');
    const base = [now_(), name, email, keep(clean_(p.city), 3), keep(clean_(p.whatsapp), 4), 'Yes', CONSENT_VERSION, code, status, now_()];
    if (kind === 'mys') {
      sh.getRange(row, 1, 1, base.length + 1).setValues([base.concat(['-'])]);
      if (!isNew) sh.getRange(row, COL.day0, 1, DAYS + 2).clearContent();         // a fresh start
    } else if (kind === 'foundation') {
      sh.getRange(row, 1, 1, base.length + 2).setValues([base.concat([prev[10] === 'Paid' ? 'Paid' : 'Pending', 1500])]);
    } else {
      const elig = eligibility_(email, clean_(p.basis), clean_(p.bookref));
      sh.getRange(row, 1, 1, base.length + 3).setValues([base.concat([clean_(p.basis), clean_(p.bookref), elig])]);
    }
    const un = sheet_(TAB.unsub, H.unsub); const u = findRow_(un, 1, email); if (u) un.deleteRow(u);   // fresh consent
  } finally { lock.releaseLock(); }

  if (kind === 'mys') {
    if (sendLesson_(sh, row, 0)) { sh.getRange(row, COL.lastSent).setValue(0); sh.getRange(row, COL.sentOn).setValue(now_()); }
  } else {
    const r = sh.getRange(row, 1, 1, H[kind].length).getValues()[0];
    sendAck_(kind, r);
  }
  return json_({ ok: true });
}

/** Practice sessions: who is eligible. */
function eligibility_(email, basis, ref) {
  const f = sheet_(TAB.foundation, H.foundation); const fr = findRow_(f, COL.email, email);
  if (fr) {
    const v = f.getRange(fr, 1, 1, H.foundation.length).getValues()[0];
    if (v[16] === 'Yes') return 'Eligible: completed the foundation course';
    if (v[10] === 'Paid') return 'To check: foundation course paid, not yet marked completed';
  }
  if (ref) {
    const c = sheet_(TAB.codes, H.codes); const cr = findRow_(c, 1, ref.toLowerCase());
    if (cr) {
      const used = c.getRange(cr, 2).getValue();
      if (!used || String(used).toLowerCase() === email) { c.getRange(cr, 2, 1, 2).setValues([[email, now_()]]); return 'Eligible: book code'; }
      return 'To check: book code already used by another email';
    }
    return 'To check: book order number or code ' + ref;
  }
  return basis ? 'To check: no foundation record and no book code' : 'To check';
}

function contact_(p) {
  const email = clean_(p.email);
  if (!isEmail_(email) || !clean_(p.message)) return json_({ ok: false });
  sheet_(TAB.messages, H.messages).appendRow([now_(), clean_(p.name), email, clean_(p.topic), clean_(p.message, 5000), '']);
  notify_('Website message: ' + clean_(p.topic), clean_(p.name) + ' <' + email + '> wrote:\n\n' + clean_(p.message, 5000) + '\n\n(Saved in the Messages tab.)', email);
  return json_({ ok: true });
}

// ---------------------------------------------------------------- lessons and attendance
function lesson_(day, code) {
  const L = lessons_()[day];
  if (!L) return { ok: false };
  let name = '';
  if (code) {
    const sh = sheet_(TAB.mys, H.mys); const row = findRow_(sh, COL.code, String(code).toLowerCase());
    if (row) {
      const v = sh.getRange(row, 1, 1, H.mys.length).getValues()[0];
      name = String(v[1]).split(' ')[0];
      const cell = sh.getRange(row, COL.day0 + day);
      if (!cell.getValue()) cell.setValue(now_());                                // first opening of that day
      sheet_(TAB.attendance, H.attendance).appendRow([now_(), v[2], 'Meet your Swara', 'Day ' + day]);
    }
  }
  return { ok: true, day, subject: L.subject, message: L.message, video: L.video, practice: L.practice, name };
}

function lessons_() {
  const sh = sheet_(TAB.lessons, H.lessons);
  const out = {};
  sh.getDataRange().getValues().slice(1).forEach((r) => {
    if (r[0] === '' || r[0] === null) return;
    out[Number(r[0])] = { subject: String(r[1]), message: String(r[2]), video: String(r[3]), practice: String(r[4]) };
  });
  return out;
}

/**
 * Runs every morning. A student gets the next lesson only after opening the previous one
 * (the lesson page records the opening). If a lesson stays unopened for REMIND_AFTER_DAYS
 * mornings, one reminder with the same link is sent; after that the course simply waits.
 * Never more than one email per student per morning.
 */
function sendDailyLessons() {
  const sh = sheet_(TAB.mys, H.mys);
  const rows = sh.getDataRange().getValues();
  const today = dayNo_(Date.now());
  let sent = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r[COL.status - 1] !== 'Active') continue;
    const lastRaw = r[COL.lastSent - 1];
    const last = lastRaw === '-' || lastRaw === '' ? -1 : Number(lastRaw);
    const sentOn = parse_(r[COL.sentOn - 1]);
    const sentDay = sentOn ? dayNo_(sentOn) : (last <= 0 ? dayNo_(parse_(r[0])) : today - 1);   // older rows without the date
    if (sentDay >= today) continue;                                               // nothing twice in a day
    let ok;
    if (last < 0) {                                                               // Day 0 never went out: send it now
      ok = sendLesson_(sh, i + 1, 0);
      if (ok) sh.getRange(i + 1, COL.lastSent).setValue(0);
    } else if (String(r[COL.day0 - 1 + last] || '').trim()) {                     // previous lesson opened: next one
      const next = last + 1;
      if (next > DAYS - 1) continue;
      ok = sendLesson_(sh, i + 1, next);
      if (ok) {
        sh.getRange(i + 1, COL.lastSent).setValue(next);
        if (next === DAYS - 1) sh.getRange(i + 1, COL.status, 1, 2).setValues([['Completed', now_()]]);
      }
    } else if (today - sentDay >= REMIND_AFTER_DAYS && String(r[COL.reminded - 1]) !== String(last)) {
      ok = sendLesson_(sh, i + 1, last, true);                                    // one gentle reminder
      if (ok) sh.getRange(i + 1, COL.reminded).setValue(last);
      if (ok) { if (++sent >= dailyLimit_()) { logError_('Daily email limit reached (' + sent + ' sent); the remaining lessons go out tomorrow.'); break; } }
      continue;                                                                   // a reminder does not reset the waiting date
    } else continue;                                                              // waiting for the student
    if (ok) sh.getRange(i + 1, COL.sentOn).setValue(now_());
    if (ok && ++sent >= dailyLimit_()) { logError_('Daily email limit reached (' + sent + ' sent); the remaining lessons go out tomorrow.'); break; }   // stay inside the sending quota
  }
}

function sendLesson_(sh, row, day, reminder) {
  const v = sh.getRange(row, 1, 1, H.mys.length).getValues()[0];
  const L0 = lessons_()[day]; if (!L0) return false;
  const L = reminder
    ? { subject: 'Reminder: ' + L0.subject, message: 'Your Day ' + day + ' lesson is still waiting for you. There is no hurry: open it whenever you can give it ten quiet minutes, and the next day will follow the morning after.\n\n' + L0.message }
    : L0;
  const first = String(v[1]).split(' ')[0];
  const link = site_() + '/learn/?d=' + day + '&t=' + v[COL.code - 1];
  const unsub = ScriptApp.getService().getUrl() + '?unsub=' + v[COL.code - 1];
  const label = day === 0 ? 'Begin here' : 'Open Day ' + day;
  const html = emailHtml_(first, L.message, label, link, unsub);
  const text = 'Namaste ' + first + ',\n\n' + L.message + '\n\n' + label + ': ' + link + '\n\nWith blessings,\nMa Shakti Devpriya · Shiva Swarodaya\n\nUnsubscribe: ' + unsub;
  return send_(v[2], first, L.subject, html, text);
}

function sendAck_(kind, r) {
  const first = String(r[1]).split(' ')[0];
  const unsub = ScriptApp.getService().getUrl() + '?unsub=' + r[COL.code - 1];
  let subject, msg;
  if (kind === 'foundation') {
    subject = 'Foundation course: we have your registration';
    msg = 'Thank you for registering for the Swara Yoga foundation course (two sessions of two hours, ₹1,500). We will write to you with the payment link and the session dates.';
  } else {
    const elig = String(r[12]);
    subject = 'Practice sessions: we have your request';
    msg = elig.indexOf('Eligible') === 0
      ? 'Thank you for your request to join the weekly practice sessions. You are eligible, and we will write to you with the batch dates and the payment link.'
      : 'Thank you for your request to join the weekly practice sessions. We will check your eligibility (the foundation course or the Swara Vigyaan book) and write to you within a few days.';
    if (elig.indexOf('To check') === 0) notify_('Practice sessions: eligibility to check', r[1] + ' <' + r[2] + '>: ' + elig);
  }
  send_(r[2], first, subject, emailHtml_(first, msg, '', '', unsub), 'Namaste ' + first + ',\n\n' + msg + '\n\nWith blessings,\nShiva Swarodaya\n\nUnsubscribe: ' + unsub);
}

function emailHtml_(first, message, label, link, unsub) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const para = esc(message).split(/\n\s*\n/).map((x) => '<p style="margin:0 0 16px">' + x.replace(/\n/g, '<br>') + '</p>').join('');
  const btn = link ? '<p style="margin:24px 0"><a href="' + link + '" style="background:#5C0F14;color:#F6F0E4;padding:12px 24px;border-radius:999px;text-decoration:none;font-family:Arial,sans-serif">' + esc(label) + '</a></p>' : '';
  return '<div style="max-width:560px;margin:0 auto;font:16px/1.6 Georgia,serif;color:#2B1D1A">' +
    '<p style="margin:0 0 16px">Namaste ' + esc(first) + ',</p>' + para + btn +
    '<p style="margin:24px 0 0">With blessings,<br>Ma Shakti Devpriya · Shiva Swarodaya</p>' +
    '<p style="margin:32px 0 0;font:12px/1.5 Arial,sans-serif;color:#6A5A52">You are receiving this because you registered on shivaswarodaya.com. <a href="' + unsub + '" style="color:#6A5A52">Unsubscribe</a></p></div>';
}

// ---------------------------------------------------------------- sending
function send_(to, name, subject, html, text) {
  const P = PropertiesService.getScriptProperties();
  const via = (P.getProperty('SEND_VIA') || 'gmail').toLowerCase();
  const from = P.getProperty('SENDER_EMAIL') || Session.getEffectiveUser().getEmail();
  const fromName = P.getProperty('SENDER_NAME') || 'Shiva Swarodaya';
  try {
    if (via === 'brevo') {
      const res = UrlFetchApp.fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { 'api-key': P.getProperty('BREVO_API_KEY'), accept: 'application/json' },
        payload: JSON.stringify({ sender: { email: from, name: fromName }, to: [{ email: to, name }], subject, htmlContent: html, textContent: text }),
      });
      if (res.getResponseCode() >= 300) { console.error('Brevo ' + res.getResponseCode() + ': ' + res.getContentText()); logError_('Brevo refused an email to ' + to + ' (' + res.getResponseCode() + ')'); return false; }
      return true;
    }
    const opts = { htmlBody: html, name: fromName };
    if (from.toLowerCase() !== Session.getEffectiveUser().getEmail().toLowerCase()) opts.from = from;   // a Gmail "Send mail as" address
    GmailApp.sendEmail(to, subject, text, opts);
    return true;
  } catch (err) { console.error(err); logError_('Email to ' + to + ' not sent: ' + err); return false; }
}
function dailyLimit_() {
  const via = (PropertiesService.getScriptProperties().getProperty('SEND_VIA') || 'gmail').toLowerCase();
  return via === 'brevo' ? 280 : 90;
}
function notify_(subject, body, replyTo) {
  const to = PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL');
  if (to) MailApp.sendEmail({ to, subject, body, replyTo: replyTo || undefined });
}

// ---------------------------------------------------------------- error log (read and cleared by the digest)
function logError_(m) {
  try {
    const P = PropertiesService.getScriptProperties();
    const list = JSON.parse(P.getProperty('ERRORS') || '[]');
    list.push({ t: now_(), m: String(m).slice(0, 300) });
    P.setProperty('ERRORS', JSON.stringify(list.slice(-30)));
  } catch (e) { console.error(e); }
}

// ---------------------------------------------------------------- daily digest
// Runs every morning (8 am IST). Emails NOTIFY_EMAIL only when something needs action,
// something new came in, or something went wrong; the subject says which. On quiet days
// nothing is sent, except a short "all quiet" note on Mondays so silence is never a mystery.
// Set the script property DIGEST = off to stop it.
function dailyDigest() {
  const P = PropertiesService.getScriptProperties();
  const to = P.getProperty('NOTIFY_EMAIL');
  if (!to || String(P.getProperty('DIGEST') || '').toLowerCase() === 'off') return;
  const since = Date.now() - 864e5;
  const esc = (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rowsOf = (k) => { const sh = sheet_(TAB[k], H[k]); return sh.getLastRow() < 2 ? [] : sh.getDataRange().getValues().slice(1); };
  const isNew = (v) => parse_(v) >= since;
  const day = (v) => v instanceof Date ? Utilities.formatDate(v, TZ, 'd MMM') : String(v).slice(0, 10);

  const mys = rowsOf('mys'), fnd = rowsOf('foundation'), prc = rowsOf('practice');
  const msg = rowsOf('messages'), uns = rowsOf('unsub'), les = rowsOf('lessons'), cal = rowsOf('calendar');

  // what is new
  const fresh = [
    ['Meet your Swara registrations', mys.filter((r) => isNew(r[0])).length],
    ['Foundation course registrations', fnd.filter((r) => isNew(r[0])).length],
    ['Practice sessions requests', prc.filter((r) => isNew(r[0])).length],
    ['Messages', msg.filter((r) => isNew(r[0])).length],
    ['Unsubscribes', uns.filter((r) => isNew(r[1])).length],
  ];
  const active = mys.filter((r) => r[COL.status - 1] === 'Active');
  const onDay = [0, 1, 2, 3, 4, 5, 6, 7].map((d) => active.filter((r) => String(r[COL.lastSent - 1]) === String(d)).length);
  const waiting = active.filter((r) => { const l = Number(r[COL.lastSent - 1]); return r[COL.lastSent - 1] !== '-' && r[COL.lastSent - 1] !== '' && !String(r[COL.day0 - 1 + l] || '').trim(); }).length;

  // what needs action
  const todo = [];
  prc.filter((r) => String(r[12]).indexOf('To check') === 0)
    .forEach((r) => todo.push('Practice sessions: check eligibility of ' + esc(r[1]) + ' (' + esc(r[2]) + ')' + (r[11] ? ', book code / order: ' + esc(r[11]) : '')));
  fnd.filter((r) => r[COL.status - 1] === 'Registered' && /^(pending)?$/i.test(String(r[10] || '').trim()))
    .forEach((r) => todo.push('Foundation course: send the payment link to ' + esc(r[1]) + ' (' + esc(r[2]) + '), registered ' + esc(day(r[0]))));
  msg.filter((r) => !String(r[5] || '').trim())
    .forEach((r) => todo.push('Reply to ' + esc(r[1]) + ' (' + esc(r[2]) + ') about "' + esc(r[3]) + '", received ' + esc(day(r[0])) + '. Write Yes in Replied when done.'));
  const setup = [];                                                               // reminders, not actions
  const lessonRows = les.filter((r) => r[0] !== '' && r[0] !== null);
  const noVideo = lessonRows.filter((r) => !String(r[3] || '').trim()).map((r) => r[0]);
  const placeholder = lessonRows.filter((r) => /\[.*\]/.test(String(r[2]) + String(r[4]))).map((r) => r[0]);
  if (noVideo.length) setup.push('Lessons tab: no video link yet for Day ' + noVideo.join(', '));
  if (placeholder.length) setup.push('Lessons tab: placeholder text still in Day ' + placeholder.join(', '));
  const shown = cal.filter((r) => r[2] && !/^no$/i.test(String(r[7]).trim()));
  if (!shown.length) setup.push('Calendar tab: no rows are shown on the site yet');

  const errors = JSON.parse(P.getProperty('ERRORS') || '[]');
  const newCount = fresh.reduce((n, f) => n + f[1], 0);
  const monday = Utilities.formatDate(new Date(), TZ, 'u') === '1';
  if (!errors.length && !todo.length && !newCount && !monday) return;          // quiet day: no email

  let quota = '';
  try { quota = MailApp.getRemainingDailyQuota(); } catch (e) { /* not available */ }

  const li = (a) => a.map((x) => '<li style="margin:0 0 6px">' + x + '</li>').join('');
  const html = '<div style="max-width:620px;font:15px/1.55 Arial,sans-serif;color:#2B1D1A">' +
    '<h2 style="font:20px Georgia,serif;margin:0 0 12px">Shiva Swarodaya · daily digest</h2>' +
    (errors.length ? '<h3 style="margin:18px 0 6px;color:#9B1C1C">Errors (' + errors.length + ')</h3><ul style="padding-left:20px;margin:0">' +
      li(errors.map((e) => esc(e.t) + ': ' + esc(e.m))) + '</ul>' : '') +
    '<h3 style="margin:18px 0 6px">Action needed (' + todo.length + ')</h3>' +
    (todo.length ? '<ol style="padding-left:20px;margin:0">' + li(todo) + '</ol>' : '<p style="margin:0">No action needed.</p>') +
    '<h3 style="margin:18px 0 6px">Last 24 hours</h3><ul style="padding-left:20px;margin:0">' + li(fresh.map((f) => f[0] + ': <b>' + f[1] + '</b>')) + '</ul>' +
    '<h3 style="margin:18px 0 6px">Meet your Swara</h3><p style="margin:0">' + active.length + ' students active. By last lesson sent: ' +
      onDay.map((n, d) => 'Day ' + d + ' ' + n).join(' · ') + '. ' + waiting + ' have not yet opened their latest lesson (the next one waits until they do).</p>' +
    (setup.length ? '<h3 style="margin:18px 0 6px">Setup reminders</h3><ul style="padding-left:20px;margin:0">' + li(setup.map(esc)) + '</ul>' : '') +
    '<h3 style="margin:18px 0 6px">Email</h3><p style="margin:0">Sending through ' + esc((P.getProperty('SEND_VIA') || 'gmail')) +
      (quota !== '' ? '. Emails left today: ' + quota : '') + '. Calendar rows on the site: ' + shown.length + '.</p>' +
    '<p style="margin:24px 0 0;font-size:12px;color:#6A5A52">Sent by the student register script every morning. To stop it, set the script property DIGEST to off.</p></div>';
  const date = Utilities.formatDate(new Date(), TZ, 'd MMM');
  const parts = [];
  if (errors.length) parts.push('ERROR: ' + errors.length + (errors.length > 1 ? ' problems' : ' problem'));
  parts.push(todo.length ? 'Action needed: ' + todo.length : 'No action needed');
  if (newCount) parts.push(newCount + ' new');
  else if (!errors.length && !todo.length) parts.push('all quiet this week');
  const subject = parts.join(' · ') + ' · Shiva Swarodaya · ' + date;
  MailApp.sendEmail({ to, subject, htmlBody: html,
    body: subject + '\n\n' + errors.map((e) => 'Error ' + e.t + ': ' + e.m).concat(todo).join('\n').replace(/<[^>]+>/g, '') });
  if (errors.length) P.deleteProperty('ERRORS');
}

// ---------------------------------------------------------------- unsubscribe
function unsubscribePage_(code) {
  code = String(code).toLowerCase();
  let found = '';
  ['mys', 'foundation', 'practice'].forEach((k) => {                              // whose code is it?
    const sh = sheet_(TAB[k], H[k]); const row = findRow_(sh, COL.code, code);
    if (row && !found) found = String(sh.getRange(row, COL.email).getValue()).toLowerCase();
  });
  if (found) {
    ['mys', 'foundation', 'practice'].forEach((k) => {                            // stop every email to that address
      const sh = sheet_(TAB[k], H[k]); const row = findRow_(sh, COL.email, found);
      if (row) sh.getRange(row, COL.status, 1, 2).setValues([['Unsubscribed', now_()]]);
    });
    const un = sheet_(TAB.unsub, H.unsub); const u = findRow_(un, 1, found);
    if (u) un.getRange(u, 2).setValue(now_()); else un.appendRow([found, now_()]);
  }
  return HtmlService.createHtmlOutput('<div style="font:18px/1.6 Georgia,serif;max-width:520px;margin:60px auto;color:#2B1D1A;padding:0 20px">' +
    (found ? '<p>You have been unsubscribed. You will not receive further emails from Shiva Swarodaya.</p>' : '<p>This link is no longer active.</p>') +
    '<p><a href="' + site_() + '" target="_top">Return to the website</a></p></div>').setTitle('Shiva Swarodaya');
}

// ---------------------------------------------------------------- retention (Privacy policy, section 7)
function dailyCleanup() {
  const now = Date.now(), day = 864e5;
  const removed = {};
  ['mys', 'foundation', 'practice'].forEach((k) => {
    const sh = sheet_(TAB[k], H[k]); const rows = sh.getDataRange().getValues();
    for (let i = rows.length - 1; i >= 1; i--) {
      const status = String(rows[i][COL.status - 1]);
      const statusAt = parse_(rows[i][COL.statusAt - 1]) || parse_(rows[i][0]);
      const last = Math.max(parse_(rows[i][0]) || 0, statusAt || 0);
      const goneUnsub = status === 'Unsubscribed' && statusAt && now - statusAt > KEEP.unsubscribedDays * day;
      const tooOld = last && now - last > KEEP.registrationYears * 365.25 * day;
      if (goneUnsub || tooOld) { removed[String(rows[i][COL.email - 1]).toLowerCase()] = true; sh.deleteRow(i + 1); }
    }
  });
  // attendance lines go with the registration (unless the person is still on another course)
  const still = {};
  ['mys', 'foundation', 'practice'].forEach((k) => sheet_(TAB[k], H[k]).getDataRange().getValues().slice(1).forEach((r) => { still[String(r[COL.email - 1]).toLowerCase()] = true; }));
  const att = sheet_(TAB.attendance, H.attendance); const a = att.getDataRange().getValues();
  for (let i = a.length - 1; i >= 1; i--) { const e = String(a[i][1]).toLowerCase(); if (removed[e] && !still[e]) att.deleteRow(i + 1); }
  trimByDate_(TAB.attendance, H.attendance, KEEP.registrationYears * 365.25 * day);
  trimByDate_(TAB.messages, H.messages, KEEP.messageYears * 365.25 * day);
}
function trimByDate_(tab, headers, maxAge) {
  const sh = sheet_(tab, headers); const rows = sh.getDataRange().getValues(); const now = Date.now();
  for (let i = rows.length - 1; i >= 1; i--) { const at = parse_(rows[i][0]); if (at && now - at > maxAge) sh.deleteRow(i + 1); }
}

// ---------------------------------------------------------------- one-time setup
/** Run once by hand: creates the tabs, fills the Lessons template and schedules the daily jobs. */
function setup() {
  Object.keys(TAB).forEach((k) => {                                               // create tabs; add any new header columns
    const sh = sheet_(TAB[k], H[k]);
    const have = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].filter(String).length;
    if (have < H[k].length) sh.getRange(1, have + 1, 1, H[k].length - have).setValues([H[k].slice(have)]).setFontWeight('bold');
  });
  const les = sheet_(TAB.lessons, H.lessons);
  if (les.getLastRow() < 2) {
    const rows = [[0, 'Meet your Swara · Day 0: welcome', 'Welcome to Meet your Swara. Over the next seven days you will learn to observe your own breath in the way the Shiva Swarodaya describes. Begin with this short introduction.', '', 'Watch the introduction and keep your notebook or tracker ready.']];
    for (let d = 1; d < DAYS; d++) rows.push([d, 'Meet your Swara · Day ' + d, '[Message for Day ' + d + ']', '', '[Practice for Day ' + d + ']']);
    les.getRange(2, 1, rows.length, 5).setValues(rows);
  }
  const cal = sheet_(TAB.calendar, H.calendar);
  if (cal.getLastRow() < 2) {
    cal.getRange(2, 1, 2, 8).setValues([
      ['', 'Every Sunday, 7 pm IST', 'Weekly practice session, batch 1', 'Practice session', 'Online', '', 'For enrolled members; the Zoom link is sent by email', 'No'],
      ['', 'Every Wednesday, 7 am IST', 'Weekly practice session, batch 2', 'Practice session', 'Online', '', 'For enrolled members; the Zoom link is sent by email', 'No']]);
  }
  ScriptApp.getProjectTriggers().forEach((t) => { if (['dailyCleanup', 'sendDailyLessons', 'dailyDigest'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('sendDailyLessons').timeBased().everyDays(1).atHour(6).inTimezone(TZ).create();
  ScriptApp.newTrigger('dailyCleanup').timeBased().everyDays(1).atHour(3).inTimezone(TZ).create();
  ScriptApp.newTrigger('dailyDigest').timeBased().everyDays(1).atHour(8).inTimezone(TZ).create();
}

// ---------------------------------------------------------------- helpers
function sheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(headers); sh.setFrozenRows(1); sh.getRange(1, 1, 1, headers.length).setFontWeight('bold'); }
  return sh;
}
function findRow_(sh, col, value) {
  const last = sh.getLastRow(); if (last < 2) return 0;
  const vals = sh.getRange(2, col, last - 1, 1).getValues();
  for (let i = 0; i < vals.length; i++) if (String(vals[i][0]).toLowerCase() === value) return i + 2;
  return 0;
}
function newCode_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 12).toLowerCase(); }
function isEmail_(e) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e); }
function site_() { return (PropertiesService.getScriptProperties().getProperty('SITE_URL') || 'https://shivaswarodaya.com').replace(/\/$/, ''); }
function clean_(v, max) {
  let s = String(v == null ? '' : v).trim().slice(0, max || 200);
  if (/^[=+\-@]/.test(s)) s = "'" + s;                                           // stops text being read as a formula
  return s;
}
function dayNo_(ms) { return Math.floor((ms + 5.5 * 36e5) / 864e5); }             // calendar day in India
function parse_(v) {
  if (v instanceof Date) return v.getTime();
  const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - 5.5 * 36e5 : 0;   // stored in IST
}
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
