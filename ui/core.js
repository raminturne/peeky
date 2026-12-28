/* Peeky core helpers — pure logic shared by the UI and Node.js unit tests (OTP, Shamsi/Qamari calendars, reminders, durations, toolbar layout). */
((root) => {
'use strict';

// ------------------------------------------------------------ digits & text normalization
function faDigits(s) {
  return String(s || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[يی]/g, 'ی')
    .replace(/ك/g, 'ک');
}

// ------------------------------------------------------------ OTP / 2FA code extraction (English + Persian)
const OTP_KW = /\b(code|otp|pin|passcode|verif(?:y|ication)|confirm(?:ation)?|login|log\s*in|sign[\s-]*in|2fa|mfa|auth(?:enticat\w*)?|security|one[\s-]*time|token|passkey|telegram|whatsapp|google|microsoft|apple|steam|discord|github|instagram|bank)\b|کد|تایید|تأیید|ورود|رمز|پویا|یکبار|یک‌بار|احراز|اعتبارسنجی|فعالسازی|فعال‌سازی|پیامک|بانک/i;
const OTP_LABELED = /(?:(?:verification|login|sign[\s-]*in|security|confirm(?:ation)?|one[\s-]*time|auth|2fa)\s+)?(?:code|otp|pin|passcode|token)\s*(?:is|:|=|-|–|—)?\s*(?:G-)?(\d{3}[-\s]\d{3}|\d{4,8})(?!\d)/i;
const OTP_LABELED_FA = /(?:کد|رمز)(?:\s+(?:تایید|تأیید|ورود|پویا|یکبار\s*مصرف|یک‌بار\s*مصرف|احراز(?:\s*هویت)?|فعالسازی|فعال‌سازی|امنیتی|شما|موقت)){0,3}\s*(?:شما\s*)?(?:[:=؛\-–—]|است|می‌باشد|میباشد)?\s*(\d{3}[-\s]\d{3}|\d{4,8})(?!\d)/i;
const OTP_PREFIXED = /\bG-(\d{6})\b/;
const OTP_MONEY_UNIT = /^\s*(?:تومان|تومن|ریال|دلار|یورو|درهم|%|درصد|ساعت|دقیقه|ثانیه|متر|کیلومتر|گرم|کیلو|px|em|rem|ms|kb|mb|gb|tb|usd|eur|irr|toman)(?=$|[\s.,،؛!?])/i;

function extractOtp(title, body, app) {
  const full = faDigits([title || '', body || ''].filter(Boolean).join(' ')).replace(/\u200c/g, ' ').replace(/\s+/g, ' ').trim();
  if (!full || full.length > 600) return null;
  const hay = faDigits([app || '', full].join(' '));
  const clean = (raw) => raw.replace(/[-\s]/g, '');

  const valid = (raw, idx) => {
    const code = clean(raw);
    if (code.length < 4 || code.length > 8) return false;
    const before = full.slice(Math.max(0, idx - 6), idx);
    const after = full.slice(idx + raw.length, idx + raw.length + 18);
    // reject phone numbers, timestamps, dates, prices, IP/version fragments
    if (/[+\d:/.\$€£]$/.test(before)) return false;
    if (/^[:/]|^\.\d/.test(after) || OTP_MONEY_UNIT.test(after)) return false;
    if (/^09\d{2}/.test(code) && code.length >= 7) return false;
    // reject plain calendar years unless explicitly labeled right before
    const n = Number(code);
    if (code.length === 4 && ((n >= 1380 && n <= 1499) || (n >= 1990 && n <= 2099))) {
      if (!/(?:code|otp|pin|کد|رمز)\s*[:=\-]?\s*$/i.test(before)) return false;
    }
    return true;
  };

  for (const re of [OTP_PREFIXED, OTP_LABELED_FA, OTP_LABELED]) {
    const m = re.exec(full);
    if (m && valid(m[1], m.index + m[0].lastIndexOf(m[1]))) {
      return { code: clean(m[1]), raw: m[1] };
    }
  }
  if (!OTP_KW.test(hay)) return null;

  // fallback when notification clearly mentions OTP/code/verification: look for standalone 4-8 digit token (or NNN-NNN)
  const re = /(?:^|[^\d])(\d{3}[-\s]\d{3}|\d{4,8})(?=$|[^\d])/g;
  let m, best = null;
  while ((m = re.exec(full))) {
    const raw = m[1], idx = m.index + m[0].indexOf(raw);
    if (!valid(raw, idx)) continue;
    const code = clean(raw);
    // prefer 6-digit codes, then 5, 4, 7-8
    const score = code.length === 6 ? 4 : code.length === 5 ? 3 : code.length === 4 ? 2 : 1;
    if (!best || score > best.score) best = { code, raw, score };
  }
  return best ? { code: best.code, raw: best.raw } : null;
}

// ------------------------------------------------------------ Calendars: Gregorian, Shamsi (Jalali), Qamari (Hijri Umm al-Qura)
const SHAMSI_FA = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
const SHAMSI_EN = ['Farvardin', 'Ordibehesht', 'Khordad', 'Tir', 'Mordad', 'Shahrivar', 'Mehr', 'Aban', 'Azar', 'Dey', 'Bahman', 'Esfand'];
const QAMARI_FA = ['محرم', 'صفر', 'ربیع‌الاول', 'ربیع‌الثانی', 'جمادی‌الاول', 'جمادی‌الثانی', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذیقعده', 'ذیحجه'];
const QAMARI_EN = ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Awwal', 'Jumada al-Thani', 'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'Dhul Qadah', 'Dhul Hijjah'];
const GREG_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function jalaliToGregorian(jy, jm, jd) {
  jy += 1595;
  let days = -355668 + 365 * jy + Math.floor(jy / 33) * 8 + Math.floor(((jy % 33) + 3) / 4) + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  let gy = 400 * Math.floor(days / 146097); days %= 146097;
  if (days > 36524) { gy += 100 * Math.floor(--days / 36524); days %= 36524; if (days >= 365) days++; }
  gy += 4 * Math.floor(days / 1461); days %= 1461;
  if (days > 365) { gy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
  let gd = days + 1, gm = 1;
  const len = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  for (; gm <= 12 && gd > len[gm]; gm++) gd -= len[gm];
  return [gy, gm, gd];
}

function gregorianToJalali(gy, gm, gd) {
  const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  let gy2 = gm > 2 ? gy + 1 : gy;
  let days = 355666 + 365 * gy + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) + gd + gdm[gm - 1];
  let jy = -1595 + 33 * Math.floor(days / 12053); days %= 12053;
  jy += 4 * Math.floor(days / 1461); days %= 1461;
  if (days > 365) { jy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
  const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return [jy, jm, jd];
}

function jalaliMonthLen(jy, jm) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  // check if Esfand 30 round-trips to the same Jalali year
  const [gy, gm, gd] = jalaliToGregorian(jy, 12, 30);
  const [ry, rm, rd] = gregorianToJalali(gy, gm, gd);
  return ry === jy && rm === 12 && rd === 30 ? 30 : 29;
}

// Qamari (Hijri Umm al-Qura) backed by Chromium/Node ICU with tabular Islamic math for fast initial estimate
let hijriFmt = null;
try {
  hijriFmt = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' });
} catch { hijriFmt = null; }

function jdToGregorian(jd) {
  let l = jd + 68569;
  const n = Math.floor(4 * l / 146097);
  l -= Math.floor((146097 * n + 3) / 4);
  const i = Math.floor(4000 * (l + 1) / 1461001);
  l -= Math.floor(1461 * i / 4) - 31;
  const j = Math.floor(80 * l / 2447);
  const d = l - Math.floor(2447 * j / 80);
  l = Math.floor(j / 11);
  const m = j + 2 - 12 * l;
  const y = 100 * (n - 49) + i + l;
  return [y, m, d];
}
function gregorianToJd(y, m, d) {
  return Math.floor((1461 * (y + 4800 + Math.floor((m - 14) / 12))) / 4)
    + Math.floor((367 * (m - 2 - 12 * Math.floor((m - 14) / 12))) / 12)
    - Math.floor((3 * Math.floor((y + 4900 + Math.floor((m - 14) / 12)) / 100)) / 4)
    + d - 32075;
}
function hijriTabularToJd(hy, hm, hd) {
  return hd + Math.ceil(29.5 * (hm - 1)) + (hy - 1) * 354 + Math.floor((3 + 11 * hy) / 30) + 1948439;
}
function jdToHijriTabular(jd) {
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const hm = Math.floor((24 * l) / 709);
  const hd = l - Math.floor((709 * hm) / 24);
  const hy = 30 * n + j - 30;
  return [hy, hm, hd];
}

function gregorianToHijri(gy, gm, gd) {
  if (hijriFmt) {
    const dt = new Date(Date.UTC(gy, gm - 1, gd, 12, 0, 0));
    const p = Object.fromEntries(hijriFmt.formatToParts(dt).map((x) => [x.type, x.value]));
    const hy = parseInt(p.year, 10), hm = parseInt(p.month, 10), hd = parseInt(p.day, 10);
    if (hy && hm && hd) return [hy, hm, hd];
  }
  return jdToHijriTabular(gregorianToJd(gy, gm, gd));
}

function hijriToGregorian(hy, hm, hd) {
  let jd = hijriTabularToJd(hy, hm, hd);
  if (!hijriFmt) return jdToGregorian(jd);
  const targetKey = hy * 10000 + hm * 100 + hd;
  // Refine tabular estimate against ICU Umm al-Qura calendar (usually converges in 1-2 steps)
  for (let iter = 0; iter < 12; iter++) {
    const [gy, gm, gd] = jdToGregorian(jd);
    const [cy, cm, cd] = gregorianToHijri(gy, gm, gd);
    const curKey = cy * 10000 + cm * 100 + cd;
    if (curKey === targetKey) return [gy, gm, gd];
    const diff = hijriTabularToJd(hy, hm, hd) - hijriTabularToJd(cy, cm, cd);
    if (curKey < targetKey) jd += Math.max(1, diff);
    else jd += Math.min(-1, diff);
  }
  return jdToGregorian(jd);
}

function hijriMonthLen(hy, hm) {
  const [gy, gm, gd] = hijriToGregorian(hy, hm, 30);
  const [ry, rm, rd] = gregorianToHijri(gy, gm, gd);
  return ry === hy && rm === hm && rd === 30 ? 30 : 29;
}

function gregMonthLen(gy, gm) {
  return new Date(gy, gm, 0).getDate();
}

function monthLen(cal, y, m) {
  if (cal === 'shamsi') return jalaliMonthLen(y, m);
  if (cal === 'qamari') return hijriMonthLen(y, m);
  return gregMonthLen(y, m);
}

function calToDate(cal, y, m, d, hh, mm) {
  let gy, gm, gd;
  if (cal === 'shamsi') [gy, gm, gd] = jalaliToGregorian(y, m, d);
  else if (cal === 'qamari') [gy, gm, gd] = hijriToGregorian(y, m, d);
  else [gy, gm, gd] = [y, m, d];
  return new Date(gy, gm - 1, gd, hh || 0, mm || 0, 0, 0);
}

function dateToCal(date, cal) {
  const gy = date.getFullYear(), gm = date.getMonth() + 1, gd = date.getDate();
  if (cal === 'shamsi') return gregorianToJalali(gy, gm, gd);
  if (cal === 'qamari') return gregorianToHijri(gy, gm, gd);
  return [gy, gm, gd];
}

// ------------------------------------------------------------ Natural-language reminder parser (Shamsi, Qamari, Gregorian, relative)
const SHAMSI_MONTH_MAP = [
  [/^(?:فروردین|farvardin)$/i, 1], [/^(?:اردیبهشت|ordibehesht)$/i, 2], [/^(?:خرداد|khordad)$/i, 3],
  [/^(?:تیر|tir)$/i, 4], [/^(?:مرداد|امرداد|mordad)$/i, 5], [/^(?:شهریور|shahrivar)$/i, 6],
  [/^(?:مهر|mehr)$/i, 7], [/^(?:آبان|ابان|aban)$/i, 8], [/^(?:آذر|اذر|azar)$/i, 9],
  [/^(?:دی|dey)$/i, 10], [/^(?:بهمن|bahman)$/i, 11], [/^(?:اسفند|esfand)$/i, 12],
];
const QAMARI_MONTH_MAP = [
  [/^(?:محرم|muharram|moharram)$/i, 1],
  [/^(?:صفر|safar)$/i, 2],
  [/^(?:ربیع[\s‌]*الاول|ربیع[\s‌]*اول|rabi[\s-]*(?:al[\s-]*)?(?:awwal|1))$/i, 3],
  [/^(?:ربیع[\s‌]*الثانی|ربیع[\s‌]*دوم|rabi[\s-]*(?:al[\s-]*)?(?:thani|2))$/i, 4],
  [/^(?:جمادی[\s‌]*الاول|جمادی[\s‌]*الاولی|جمادی[\s‌]*اول|jumada[\s-]*(?:al[\s-]*)?(?:awwal|ula|1))$/i, 5],
  [/^(?:جمادی[\s‌]*الثانی|جمادی[\s‌]*الثانیه|جمادی[\s‌]*دوم|jumada[\s-]*(?:al[\s-]*)?(?:thani|2))$/i, 6],
  [/^(?:رجب|rajab)$/i, 7],
  [/^(?:شعبان|shaban|sha'?ban)$/i, 8],
  [/^(?:رمضان|ramadan|ramazan)$/i, 9],
  [/^(?:شوال|shawwal|shavval)$/i, 10],
  [/^(?:ذی[\s‌]*قعده|ذی[\s‌]*القعده|ذوالقعده|dhul?[\s-]*qadah)$/i, 11],
  [/^(?:ذی[\s‌]*حجه|ذی[\s‌]*الحجه|ذوالحجه|dhul?[\s-]*hijjah)$/i, 12],
];
const GREG_MONTH_MAP = [
  [/^jan(?:uary)?$/i, 1], [/^feb(?:ruary)?$/i, 2], [/^mar(?:ch)?$/i, 3], [/^apr(?:il)?$/i, 4],
  [/^may$/i, 5], [/^jun(?:e)?$/i, 6], [/^jul(?:y)?$/i, 7], [/^aug(?:ust)?$/i, 8],
  [/^sep(?:t|tember)?$/i, 9], [/^oct(?:ober)?$/i, 10], [/^nov(?:ember)?$/i, 11], [/^dec(?:ember)?$/i, 12],
];

const SHAMSI_NAMES_RE = '(?:فروردین|اردیبهشت|خرداد|تیر|مرداد|امرداد|شهریور|مهر|آبان|ابان|آذر|اذر|دی|بهمن|اسفند|farvardin|ordibehesht|khordad|tir|mordad|shahrivar|mehr|aban|azar|dey|bahman|esfand)';
const QAMARI_NAMES_RE = '(?:محرم|صفر|ربیع[\\s‌]*(?:الاول|الثانی|اول|دوم)|جمادی[\\s‌]*(?:الاول|الاولی|الثانی|الثانیه|اول|دوم)|رجب|شعبان|رمضان|شوال|ذی[\\s‌]*(?:قعده|القعده|حجه|الحجه)|ذوال(?:قعده|حجه)|muharram|moharram|safar|rabi[\\s-]*(?:al[\\s-]*)?(?:awwal|thani|1|2)|jumada[\\s-]*(?:al[\\s-]*)?(?:awwal|ula|thani|1|2)|rajab|sha\'?ban|ramadan|ramazan|shawwal|shavval|dhul?[\\s-]*(?:qadah|hijjah))';
const GREG_NAMES_RE = '(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)';

function lookupMonth(map, name) {
  const n = name.trim();
  for (const [re, num] of map) if (re.test(n)) return num;
  return 0;
}

function parseTimePart(text) {
  // Returns { h, m, start, end } or null
  let m = /(?:^|\s)(?:at|ساعت)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm|صبح|ظهر|عصر|بعدازظهر|بعد\s*از\s*ظهر|شب)?(?=\s|$)/i.exec(text);
  if (!m) m = /(?:^|\s)(\d{1,2}):(\d{2})\s*(am|pm|صبح|ظهر|عصر|بعدازظهر|شب)?(?=\s|$)/i.exec(text);
  if (!m) return null;
  let h = Number(m[1]), min = Number(m[2] || 0);
  const ap = (m[3] || '').toLowerCase().replace(/\s+/g, '');
  if ((ap === 'pm' || ap === 'عصر' || ap === 'بعدازظهر' || ap === 'شب') && h < 12) h += 12;
  if ((ap === 'am' || ap === 'صبح' || ap === 'شب') && h === 12) h = 0;
  if (h > 23 || min > 59) return null;
  return { h, m: min, start: m.index, end: m.index + m[0].length };
}

function cutSpan(s, a, b) {
  return (s.slice(0, a) + ' ' + s.slice(b)).replace(/\s+/g, ' ').trim();
}

function parseReminder(raw, nowDate, opts) {
  const now = nowDate instanceof Date ? nowDate : new Date();
  const nowMs = now.getTime();
  const allowPast = !!(opts && opts.allowPast);
  const text = faDigits(raw);

  // 1. Relative English: "in 20m", "after 2h", "in 3d"
  let m = /(?:^|\s)(?:in|after)\s+(\d+(?:\.\d+)?)\s*(s|secs?|seconds?|m|mins?|minutes?|h|hrs?|hours?|d|days?)(?=\s|$)/i.exec(text);
  if (m) {
    const u = m[2][0].toLowerCase();
    const k = u === 's' ? 1000 : u === 'm' ? 60000 : u === 'h' ? 3600000 : 86400000;
    const rem = cutSpan(text, m.index, m.index + m[0].length);
    return { text: rem || raw.trim(), hasText: !!rem, at: nowMs + Math.round(parseFloat(m[1]) * k), cal: null };
  }
  // 2. Relative Persian: "۱۰ دقیقه دیگه", "۲ ساعت بعد", "۳ روز دیگه"
  m = /(\d+(?:\.\d+)?)\s*(ثانیه|دقیقه|ساعت|روز)\s*(?:دیگه|دیگر|بعد)/.exec(text);
  if (m) {
    const k = m[2] === 'ثانیه' ? 1000 : m[2] === 'دقیقه' ? 60000 : m[2] === 'ساعت' ? 3600000 : 86400000;
    const rem = cutSpan(text, m.index, m.index + m[0].length);
    return { text: rem || raw.trim(), hasText: !!rem, at: nowMs + Math.round(parseFloat(m[1]) * k), cal: null };
  }

  // 3. Explicit date (Shamsi / Qamari / Gregorian) + optional time
  let work = text;
  let dateSpec = null; // { cal, y, m, d }

  // 3a. Named Shamsi month: "20 دی 1405" or "20 دی"
  const reShNamed = new RegExp(`(?:^|\\s)(\\d{1,2})\\s+(${SHAMSI_NAMES_RE})(?:\\s+(\\d{4}))?(?=\\s|$)`, 'i');
  m = reShNamed.exec(work);
  if (m) {
    const d = Number(m[1]), mo = lookupMonth(SHAMSI_MONTH_MAP, m[2]), y = m[3] ? Number(m[3]) : 0;
    if (mo >= 1 && d >= 1 && d <= 31) {
      dateSpec = { cal: 'shamsi', y, m: mo, d };
      work = cutSpan(work, m.index, m.index + m[0].length);
    }
  }
  // 3b. Named Qamari month: "15 رمضان 1448" or "27 رجب"
  if (!dateSpec) {
    const reQmNamed = new RegExp(`(?:^|\\s)(\\d{1,2})\\s+(${QAMARI_NAMES_RE})(?:\\s+(\\d{4}))?(?=\\s|$)`, 'i');
    m = reQmNamed.exec(work);
    if (m) {
      const d = Number(m[1]), mo = lookupMonth(QAMARI_MONTH_MAP, m[2]), y = m[3] ? Number(m[3]) : 0;
      if (mo >= 1 && d >= 1 && d <= 30) {
        dateSpec = { cal: 'qamari', y, m: mo, d };
        work = cutSpan(work, m.index, m.index + m[0].length);
      }
    }
  }
  // 3c. Named Gregorian month: "25 Dec 2026" or "Dec 25"
  if (!dateSpec) {
    const reGr1 = new RegExp(`(?:^|\\s)(\\d{1,2})\\s+(${GREG_NAMES_RE})(?:\\s+(\\d{4}))?(?=\\s|$)`, 'i');
    const reGr2 = new RegExp(`(?:^|\\s)(${GREG_NAMES_RE})\\s+(\\d{1,2})(?:,?\\s+(\\d{4}))?(?=\\s|$)`, 'i');
    m = reGr1.exec(work);
    if (m) {
      const d = Number(m[1]), mo = lookupMonth(GREG_MONTH_MAP, m[2]), y = m[3] ? Number(m[3]) : 0;
      if (mo >= 1 && d >= 1 && d <= 31) { dateSpec = { cal: 'gregorian', y, m: mo, d }; work = cutSpan(work, m.index, m.index + m[0].length); }
    } else if ((m = reGr2.exec(work))) {
      const mo = lookupMonth(GREG_MONTH_MAP, m[1]), d = Number(m[2]), y = m[3] ? Number(m[3]) : 0;
      if (mo >= 1 && d >= 1 && d <= 31) { dateSpec = { cal: 'gregorian', y, m: mo, d }; work = cutSpan(work, m.index, m.index + m[0].length); }
    }
  }
  // 3d. Numeric YYYY/MM/DD (auto-distinguishes Shamsi 1300-1435, Qamari 1436-1599 or marked قمری/hijri, Gregorian 1900-2100)
  if (!dateSpec) {
    m = /(?:^|\s)(?:(قمری|شمسی|میلادی|hijri|qamari|shamsi)\s+)?(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})(?:\s+(قمری|شمسی|میلادی|hijri|qamari|shamsi))?(?=\s|$)/i.exec(work);
    if (m) {
      const tag = (m[1] || m[5] || '').toLowerCase();
      const y = Number(m[2]), mo = Number(m[3]), d = Number(m[4]);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        let cal = null;
        if (tag === 'قمری' || tag === 'hijri' || tag === 'qamari') cal = 'qamari';
        else if (tag === 'شمسی' || tag === 'shamsi') cal = 'shamsi';
        else if (tag === 'میلادی') cal = 'gregorian';
        else if (y >= 1900 && y <= 2100) cal = 'gregorian';
        else if (y >= 1436 && y <= 1599) cal = 'qamari';
        else if (y >= 1300 && y <= 1435) cal = 'shamsi';
        if (cal) {
          dateSpec = { cal, y, m: mo, d };
          work = cutSpan(work, m.index, m.index + m[0].length);
        }
      }
    }
  }
  // 3e. Relative day keywords: پس فردا / فردا / امروز / tomorrow / today
  let dayOffset = null;
  if (!dateSpec) {
    m = /(?:^|\s)(پس[\s‌]*فردا|day\s+after\s+tomorrow|فردا|tomorrow|امروز|today)(?=\s|$)/i.exec(work);
    if (m) {
      const k = m[1].toLowerCase().replace(/[\s‌]+/g, '');
      dayOffset = k === 'پسفردا' || k === 'dayaftertomorrow' ? 2 : k === 'فردا' || k === 'tomorrow' ? 1 : 0;
      work = cutSpan(work, m.index, m.index + m[0].length);
    }
  }

  const tm = parseTimePart(work);
  if (tm) work = cutSpan(work, tm.start, tm.end);

  if (dateSpec) {
    const hh = tm ? tm.h : 9, mm = tm ? tm.m : 0;
    let y = dateSpec.y;
    if (!y) {
      const [cy] = dateToCal(now, dateSpec.cal);
      y = cy;
      const cand = calToDate(dateSpec.cal, y, dateSpec.m, Math.min(dateSpec.d, monthLen(dateSpec.cal, y, dateSpec.m)), hh, mm);
      if (cand.getTime() <= nowMs) y = cy + 1;
    }
    const maxD = monthLen(dateSpec.cal, y, dateSpec.m);
    if (dateSpec.d > maxD) return { text: raw.trim(), hasText: true, at: 0, cal: null };
    const dt = calToDate(dateSpec.cal, y, dateSpec.m, dateSpec.d, hh, mm);
    if (!allowPast && dt.getTime() <= nowMs) return { text: raw.trim(), hasText: true, at: 0, cal: null };
    return { text: work || raw.trim(), hasText: !!work, at: dt.getTime(), cal: dateSpec.cal };
  }

  if (dayOffset !== null || tm) {
    const dt = new Date(nowMs);
    const hh = tm ? tm.h : 9, mm = tm ? tm.m : 0;
    dt.setHours(hh, mm, 0, 0);
    if (dayOffset !== null) {
      dt.setDate(dt.getDate() + dayOffset);
      if (dayOffset === 0 && dt.getTime() <= nowMs) dt.setDate(dt.getDate() + 1);
    } else if (dt.getTime() <= nowMs) {
      dt.setDate(dt.getDate() + 1);
    }
    return { text: work || raw.trim(), hasText: !!work, at: dt.getTime(), cal: null };
  }

  return { text: raw.trim(), hasText: true, at: 0, cal: null };
}

// ------------------------------------------------------------ Duration parser (Shutdown timer & quick timer)
function parseDurationSeconds(raw, nowDate) {
  const s = faDigits(raw).trim();
  if (!s) return 0;
  // Clock target: "at 23:30", "ساعت 23:30", or plain "23:30"
  const cm = /^(?:(?:at|ساعت)\s+)?(\d{1,2}):(\d{2})\s*(am|pm|صبح|شب)?$/i.exec(s);
  if (cm) {
    let h = Number(cm[1]), mi = Number(cm[2]);
    const ap = (cm[3] || '').toLowerCase();
    if ((ap === 'pm' || ap === 'شب') && h < 12) h += 12;
    if ((ap === 'am' || ap === 'صبح') && h === 12) h = 0;
    if (h <= 23 && mi <= 59) {
      const now = nowDate instanceof Date ? nowDate : new Date();
      const target = new Date(now.getTime());
      target.setHours(h, mi, 0, 0);
      if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
      return Math.max(10, Math.round((target.getTime() - now.getTime()) / 1000));
    }
  }
  // Persian compound: "1 ساعت و نیم", "2 ساعت و 30 دقیقه"
  let total = 0, matched = false;
  if (/ساعت\s*و\s*نیم/.test(s)) {
    const hm = /(\d+)?\s*ساعت\s*و\s*نیم/.exec(s);
    total += ((hm && hm[1] ? Number(hm[1]) : 1) + 0.5) * 3600;
    matched = true;
  } else {
    const re = /(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|ساعت|m|min|mins|minute|minutes|دقیقه|s|sec|secs|seconds|ثانیه)/gi;
    let m;
    while ((m = re.exec(s))) {
      matched = true;
      const v = parseFloat(m[1]), u = m[2].toLowerCase();
      if (u.startsWith('h') || u === 'ساعت') total += v * 3600;
      else if (u.startsWith('m') || u === 'دقیقه') total += v * 60;
      else total += v;
    }
  }
  if (!matched && /^\d+(?:\.\d+)?$/.test(s)) {
    // bare number means minutes
    total = parseFloat(s) * 60;
  }
  return Math.round(total);
}

// ------------------------------------------------------------ Customizable Toolbar (drag-drop order, branches, hidden)
const TOOLS = [
  { id: 'cmd', icon: 'cmd', label: 'Command', title: 'Command bar (Ctrl+Alt+Space)' },
  { id: 'screenshot', icon: 'shot', label: 'Screenshot', title: 'Screenshot' },
  { id: 'rec', icon: 'rec', label: 'Record', title: 'Record the screen' },
  { id: 'pin', icon: 'pinshot', label: 'Pin screen', title: 'Pin screenshot on top (Ctrl+Alt+P)' },
  { id: 'ocr', icon: 'scan', label: 'Text grab', title: 'Grab text from screen (Ctrl+Alt+T)' },
  { id: 'qr', icon: 'qr', label: 'QR scan', title: 'Scan QR code from screen (Ctrl+Alt+Q)' },
  { id: 'clips', icon: 'clipboard', label: 'Clipboard', title: 'Clipboard history' },
  { id: 'notes', icon: 'jot', label: 'Notes', title: 'Quick notes & reminders (Ctrl+Alt+N)' },
  { id: 'mon', icon: 'pulse', label: 'Monitor', title: 'Processor, memory and network' },
  { id: 'beam', icon: 'phone', label: 'Phone', title: 'Send to phone / get from phone' },
  { id: 'vault', icon: 'key', label: 'Passwords', title: 'Passwords' },
  { id: 'timer', icon: 'timer', label: 'Timer', title: 'Timer' },
  { id: 'power', icon: 'power', label: 'Shutdown', title: 'Shutdown / sleep timer' },
  { id: 'inbox', icon: 'bell', label: 'Alerts', title: 'Notifications' },
  { id: 'settings', icon: 'gear', label: 'Settings', title: 'Settings' },
];
const TOOL_MAP = Object.fromEntries(TOOLS.map((t) => [t.id, t]));

const DEFAULT_TOOLBAR = {
  bar: [
    'cmd',
    { id: 'capture', name: 'Capture', items: ['screenshot', 'pin', 'ocr', 'qr'] },
    'rec',
    'clips', 'notes', 'mon', 'beam', 'vault', 'timer', 'power', 'inbox', 'settings',
  ],
  hidden: [],
};

function cloneToolbar(tb) {
  return {
    bar: tb.bar.map((x) => (typeof x === 'string' ? x : { id: x.id, name: x.name, items: [...x.items] })),
    hidden: [...tb.hidden],
  };
}

function normalizeToolbar(raw) {
  if (!raw || !Array.isArray(raw.bar)) return cloneToolbar(DEFAULT_TOOLBAR);
  const seen = new Set();
  const bar = [], hidden = [];
  const usedGroups = new Set();
  for (const entry of raw.bar) {
    if (typeof entry === 'string') {
      if (TOOL_MAP[entry] && !seen.has(entry)) { seen.add(entry); bar.push(entry); }
    } else if (entry && typeof entry === 'object' && entry.id && !usedGroups.has(entry.id)) {
      usedGroups.add(entry.id);
      const items = [];
      for (const id of Array.isArray(entry.items) ? entry.items : []) {
        if (TOOL_MAP[id] && !seen.has(id)) { seen.add(id); items.push(id); }
      }
      bar.push({ id: String(entry.id), name: String(entry.name || 'Branch').trim().slice(0, 24) || 'Branch', items });
    }
  }
  for (const id of Array.isArray(raw.hidden) ? raw.hidden : []) {
    if (TOOL_MAP[id] && !seen.has(id)) { seen.add(id); hidden.push(id); }
  }
  // Ensure any newly introduced tools appear on the bar instead of disappearing
  for (const t of TOOLS) {
    if (!seen.has(t.id)) { seen.add(t.id); bar.push(t.id); }
  }
  return { bar, hidden };
}

/**
 * Pure drag-and-drop mutation: moves a tool (kind:'tool') or branch (kind:'branch') to target zone/index.
 * target = { zone: 'bar' | 'hidden' | 'group:<gid>', index: number }
 */
function moveToolbarItem(layout, drag, target) {
  const next = cloneToolbar(layout);
  if (!drag || !target) return next;
  if (drag.kind === 'branch') {
    if (target.zone !== 'bar') return next; // branches live on the main bar
    const from = next.bar.findIndex((x) => typeof x === 'object' && x.id === drag.id);
    if (from < 0) return next;
    const [branch] = next.bar.splice(from, 1);
    let idx = Math.max(0, Math.min(target.index, next.bar.length));
    if (from < target.index) idx = Math.max(0, Math.min(target.index - 1, next.bar.length));
    next.bar.splice(idx, 0, branch);
    return next;
  }
  // drag.kind === 'tool'
  if (!TOOL_MAP[drag.id]) return next;
  // Find & remove from current location
  let removedFromSame = -1;
  const bi = next.bar.indexOf(drag.id);
  if (bi >= 0) {
    next.bar.splice(bi, 1);
    if (target.zone === 'bar') removedFromSame = bi;
  }
  const hi = next.hidden.indexOf(drag.id);
  if (hi >= 0) {
    next.hidden.splice(hi, 1);
    if (target.zone === 'hidden') removedFromSame = hi;
  }
  for (const x of next.bar) {
    if (typeof x === 'object') {
      const gi = x.items.indexOf(drag.id);
      if (gi >= 0) {
        x.items.splice(gi, 1);
        if (target.zone === 'group:' + x.id) removedFromSame = gi;
      }
    }
  }
  // Insert at destination
  let dest = null;
  if (target.zone === 'bar') dest = next.bar;
  else if (target.zone === 'hidden') dest = next.hidden;
  else if (target.zone.startsWith('group:')) {
    const gid = target.zone.slice(6);
    const g = next.bar.find((x) => typeof x === 'object' && x.id === gid);
    if (g) dest = g.items;
  }
  if (!dest) dest = next.bar;
  let idx = Number.isFinite(target.index) ? target.index : dest.length;
  if (removedFromSame >= 0 && removedFromSame < idx) idx--;
  idx = Math.max(0, Math.min(idx, dest.length));
  dest.splice(idx, 0, drag.id);
  return next;
}

function removeToolEverywhere(next, toolId) {
  let barIdx = -1;
  const bi = next.bar.indexOf(toolId);
  if (bi >= 0) { next.bar.splice(bi, 1); barIdx = bi; }
  const hi = next.hidden.indexOf(toolId);
  if (hi >= 0) next.hidden.splice(hi, 1);
  for (const x of next.bar) {
    if (typeof x === 'object') {
      const gi = x.items.indexOf(toolId);
      if (gi >= 0) x.items.splice(gi, 1);
    }
  }
  return barIdx;
}

function nextBranchMeta(layout, gid, name) {
  const existing = new Set(layout.bar.filter((x) => typeof x === 'object').map((x) => x.id));
  let id = gid || ('g' + (Date.now() % 100000));
  while (existing.has(id)) id += 'x';
  const count = existing.size + 1;
  return { id, name: (name || '').trim() || ('Branch ' + count) };
}

/**
 * Dropping one tool onto another tool on the main bar merges both into a new branch in-place.
 */
function mergeToolsIntoBranch(layout, srcToolId, targetToolId, gid, name) {
  if (!TOOL_MAP[srcToolId] || !TOOL_MAP[targetToolId] || srcToolId === targetToolId) return cloneToolbar(layout);
  const next = cloneToolbar(layout);
  removeToolEverywhere(next, srcToolId);
  const ti = next.bar.indexOf(targetToolId);
  if (ti < 0) return next;
  const meta = nextBranchMeta(next, gid, name);
  next.bar.splice(ti, 1, { id: meta.id, name: meta.name, items: [targetToolId, srcToolId] });
  return next;
}

/**
 * Wraps a tool into a brand-new branch placed at its old position (or near the start of the bar).
 */
function createBranchWithTool(layout, toolId, gid, name) {
  if (!TOOL_MAP[toolId]) return cloneToolbar(layout);
  const next = cloneToolbar(layout);
  const oldIdx = removeToolEverywhere(next, toolId);
  const meta = nextBranchMeta(next, gid, name);
  const idx = oldIdx >= 0 ? Math.min(oldIdx, next.bar.length) : Math.min(2, next.bar.length);
  next.bar.splice(idx, 0, { id: meta.id, name: meta.name, items: [toolId] });
  return next;
}

/**
 * Shifts a bar item (tool or branch) left (-1) or right (+1) along the main pill bar.
 */
function shiftToolbarEntry(layout, kind, id, delta) {
  const next = cloneToolbar(layout);
  const from = next.bar.findIndex((x) => (kind === 'branch' ? (typeof x === 'object' && x.id === id) : x === id));
  if (from < 0) return next;
  const to = Math.max(0, Math.min(next.bar.length - 1, from + delta));
  if (to === from) return next;
  const [entry] = next.bar.splice(from, 1);
  next.bar.splice(to, 0, entry);
  return next;
}

function deleteBranch(layout, gid) {
  const next = cloneToolbar(layout);
  const pos = next.bar.findIndex((x) => typeof x === 'object' && x.id === gid);
  if (pos < 0) return next;
  const [removed] = next.bar.splice(pos, 1);
  next.bar.splice(pos, 0, ...(removed.items || []));
  return next;
}

function renameBranch(layout, gid, name) {
  const next = cloneToolbar(layout);
  const g = next.bar.find((x) => typeof x === 'object' && x.id === gid);
  if (g) g.name = (name || '').trim().slice(0, 24) || g.name;
  return next;
}

const api = {
  faDigits, extractOtp,
  SHAMSI_FA, SHAMSI_EN, QAMARI_FA, QAMARI_EN, GREG_EN,
  jalaliToGregorian, gregorianToJalali, jalaliMonthLen,
  gregorianToHijri, hijriToGregorian, hijriMonthLen, gregMonthLen,
  monthLen, calToDate, dateToCal, parseReminder, parseDurationSeconds,
  TOOLS, TOOL_MAP, DEFAULT_TOOLBAR, cloneToolbar, normalizeToolbar, moveToolbarItem,
  mergeToolsIntoBranch, createBranchWithTool, shiftToolbarEntry, deleteBranch, renameBranch,
};

if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.peekyCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
