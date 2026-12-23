// Time in Baghdad, opening hours, free slots, phones and money. No page code here: the admin panel and the tests use it too.

/* ---------- time: Iraq is UTC+3 all year ---------- */
export const DAY = 864e5;
export function now() {
  const d = new Date(Date.now() + 3 * 36e5);
  return { key: d.toISOString().slice(0, 10), dow: d.getUTCDay(), mins: d.getUTCHours() * 60 + d.getUTCMinutes(), sec: d.getUTCSeconds() };
}
export const shift = (key, n) => new Date(Date.parse(key) + n * DAY).toISOString().slice(0, 10);
export const dowOf = key => new Date(Date.parse(key)).getUTCDay();
export const dayMonth = key => +key.slice(8) + '/' + +key.slice(5, 7);

/* ---------- opening hours ---------- */
/** { open, day, until | next } for this moment. After midnight a late shop still belongs to yesterday. */
export function openState(hours, at = now()) {
  const isOpen = (key, m) => !hours.closed.includes(dowOf(key)) && m >= hours.open && m < hours.close;
  if (isOpen(at.key, at.mins)) return { open: true, until: hours.close };
  if (hours.close > 1440 && isOpen(shift(at.key, -1), at.mins + 1440)) return { open: true, until: hours.close };
  for (let i = 0; i < 8; i++) {
    const key = shift(at.key, i);
    if (hours.closed.includes(dowOf(key)) || (i === 0 && at.mins >= hours.open)) continue;
    return { open: false, next: key, inDays: i };
  }
  return { open: false, next: null };
}
/** The next seven days a visitor can book. */
export function days(hours, at = now()) {
  const late = hours.close > 1440 && at.mins + 1440 < hours.close ? -1 : 0, out = [];
  for (let i = late; i < 7; i++) { const key = shift(at.key, i), dow = dowOf(key); if (!hours.closed.includes(dow)) out.push({ key, dow, i }); }
  return out;
}
export function slots(hours) {
  const out = [];
  for (let m = hours.open; m + hours.step <= hours.close; m += hours.step) out.push(m);
  return out;
}
export const isPast = (key, m, at = now()) => (Date.parse(key) - Date.parse(at.key)) / DAY * 1440 + m <= at.mins;

/* ---------- barbers ---------- */
export const priceOf = (b, service) => { const o = (b.offers || []).find(x => x.s === service); return o ? o.p : null; };
/** The picture that stands for a barber until there is a photo: a tool of the trade, always the same one for the same barber. */
const TOOLS = ['shears', 'razor', 'trimmer', 'brush'];
export function tool(c, b) {
  const skin = x => priceOf(x, 'skin') != null && priceOf(x, 'cut') == null;
  if (skin(b)) return 'img/tin.webp';
  const list = c.barbers.filter(x => !skin(x)), i = list.findIndex(x => x.id === b.id);
  return `img/${TOOLS[(i < 0 ? list.length : i) % TOOLS.length]}.webp`;
}
/** The picture of a service. The two the salon has were made for it, what it adds itself gets one of the others. */
export const toolFor = (id, i = 0) => `img/${{ cut: 'clippers', skin: 'bottle' }[id] || ['razor', 'brush', 'shears', 'trimmer'][i % 4]}.webp`;
/** Skin care is not done by "the barber": there the line says "with" somebody. */
export const withKey = service => (service === 'skin' ? 'row.with' : 'row.barber');
export const activeBarbers = c => c.barbers.filter(b => b.on !== false);
export const activeServices = c => c.services.filter(s => s.on !== false && activeBarbers(c).some(b => priceOf(b, s.id) != null));
export const pausedOn = (b, key) => {
  const p = b.pause;
  if (!p) return false;
  return p.t === 'manual' || (p.t === 'dates' && key >= p.from && key <= p.to) || (p.t === 'weekly' && (p.days || []).includes(dowOf(key)));
};
export const works = (b, key, m, step) => b.on !== false && !pausedOn(b, key) && m >= (b.from ?? 0) && m + step <= (b.to ?? 1e5);
/** "First free barber" is a barber at the usual (lowest) price, so the price shown is the price paid. */
export function anyPool(c, service) {
  const list = activeBarbers(c).filter(b => priceOf(b, service) != null), low = Math.min(...list.map(b => priceOf(b, service)));
  return list.filter(b => priceOf(b, service) === low);
}
/** past | off | taken | free. taken: rows { day, at, mins, barber } from the server. */
export function slotState(c, who, service, key, m, taken, at = now()) {
  const step = c.hours.step;
  if (isPast(key, m, at)) return 'past';
  const busy = id => taken.some(x => x.barber === id && x.day === key && x.at < m + step && m < x.at + x.mins);
  if (who === 'any') {
    const on = anyPool(c, service).filter(b => works(b, key, m, step));
    return !on.length ? 'off' : on.some(b => !busy(b.id)) ? 'free' : 'taken';
  }
  const b = c.barbers.find(x => x.id === who);
  if (!b || !works(b, key, m, step)) return 'off';
  return busy(who) ? 'taken' : 'free';
}

/** Does a booking still hold its hour? New ones hold it for 15 minutes unless WhatsApp was opened. Same rule as cc_private.holds. */
export const holds = r => !['cancelled', 'noshow'].includes(r.status) && (r.wa || r.status !== 'new' || Date.now() - Date.parse(r.created_at) < 9e5);

/* ---------- text helpers ---------- */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DIGITS = { '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9, '۰': 0, '۱': 1, '۲': 2, '۳': 3, '۴': 4, '۵': 5, '۶': 6, '۷': 7, '۸': 8, '۹': 9 };
export const latin = s => String(s ?? '').replace(/[٠-٩۰-۹]/g, d => DIGITS[d]);
/** 07xxxxxxxxx, or '' when it is not an Iraqi mobile number. Accepts +964, spaces and Arabic digits. */
export function phone(v) {
  let d = latin(v).replace(/\D/g, '').replace(/^00/, '').replace(/^964/, '');
  if (d && d[0] !== '0') d = '0' + d;
  return /^07\d{9}$/.test(d) ? d : '';
}
export const showPhone = p => String(p || '').replace(/^(\d{4})(\d{3})(\d{4})$/, '$1 $2 $3');
export const waLink = (p, text) => 'https://wa.me/964' + String(p).replace(/^0/, '') + (text ? '?text=' + encodeURIComponent(text) : '');
export function code() {
  const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint8Array(6));
  return 'CC-' + Array.from(b, x => a[x % a.length]).join('');
}
export const clampTo = (v, m) => Math.max(-m, Math.min(m, v));
export const safeUrl = u => (/^https:\/\/[^\s"'<>]+$/i.test(u || '') ? u : '');
/** A picture address: ours, the server's, or one kept inside the page (previews). */
export const safePic = u => safeUrl(u) || (/^(img\/[\w./-]+|data:image\/(webp|jpeg|png);base64,[\w+/=]+)$/.test(u || '') ? u : '');
