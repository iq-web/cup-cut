// A stand-in for the server, used only in previews (config demo: true). Bookings stay in this browser tab's memory.
import { DEFAULTS } from './data.js';
import * as L from './lib.js';

const err = (message, status = 400) => { throw Object.assign(new Error(message), { status, server: true }); };
const wait = ms => new Promise(ok => setTimeout(ok, ms));
const KEY = 'cc.demo';
let db;
try { db = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { /* no storage */ }
if (!db) {
  db = { content: structuredClone(DEFAULTS), at: new Date().toISOString(), rows: [] };
  // sample customers, so the days look like real days
  const names = ['مصطفى', 'حسين علي', 'كرار', 'يوسف', 'عباس محمد', 'سيف', 'محمد جاسم', 'زيد', 'عمر', 'حيدر', 'أمير', 'علي كاظم'];
  const t = L.now(), pick = [[0, 0, 17], [0, 1, 18], [0, 0, 20], [0, 3, 20], [0, 2, 21], [0, 4, 19], [1, 0, 16], [1, 1, 17], [1, 2, 17], [1, 3, 17], [1, 4, 18], [2, 0, 19], [2, 2, 20], [3, 1, 15]];
  pick.forEach(([d, b, h], i) => {
    const bar = db.content.barbers[b], day = L.shift(t.key, d), past = L.isPast(day, h * 60, t);
    db.rows.push({ id: 'CC-DEMO' + 'ABCDEFGHJKMNPQ'[i], type: 'booking', created_at: new Date(Date.now() - (i + 2) * 36e5).toISOString(), name: names[i % names.length], phone: '0770000' + String(1000 + i * 37), service: bar.offers[0].s, barber: bar.id, day, at: h * 60, mins: 60, total: bar.offers[0].p, status: past ? 'done' : i % 3 ? 'confirmed' : 'new', wa: true, note: i === 2 ? 'تدريج خفيف من الجوانب' : null, lang: 'ar' });
  });
  db.rows.push({ id: 'CC-DEMOX', type: 'course', created_at: new Date(Date.now() - 9e6).toISOString(), name: 'سجاد كريم', phone: '07700002222', total: 300000, status: 'new', wa: true, note: null, lang: 'ar' });
}
const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* no storage */ } };
const held = () => db.rows.filter(r => r.type === 'booking' && L.holds(r));

function book(p, admin) {
  const old = db.rows.find(r => r.id === p.id), c = db.content;
  if (old) return { id: old.id, barber: old.barber, total: old.total, again: true };
  if (!p.name || p.name.trim().length < 2) err('bad_name');
  if (!admin && !L.phone(p.phone)) err('bad_phone');
  const row = { id: p.id, type: p.type || 'booking', created_at: new Date().toISOString(), name: p.name.trim(), phone: p.phone || null, note: p.note || null, lang: p.lang || 'ar', status: admin ? 'confirmed' : 'new', wa: !!admin };
  if (row.type === 'course') { row.total = c.course.price; db.rows.unshift(row); save(); return { id: row.id, total: row.total }; }
  if ((c.hours.closed || []).includes(L.dowOf(p.day))) err('closed_day');
  const taken = held(), st = c.hours.step;
  let who = p.barber;
  if (who === 'any') {
    const free = L.anyPool(c, p.service).filter(b => L.slotState(c, b.id, p.service, p.day, p.at, taken) === 'free');
    if (!free.length) err('slot_taken');
    const load = id => taken.filter(r => r.barber === id && r.day === p.day).length;
    who = free.sort((a, b) => load(a.id) - load(b.id))[0].id;
  }
  const s = L.slotState(c, who, p.service, p.day, p.at, taken);
  if (s === 'taken') err('slot_taken');
  if (s === 'off') err('barber_off');
  if (s === 'past' && !(admin && L.isPast(p.day, p.at + st - 1) === false)) err('past');
  const b = c.barbers.find(x => x.id === who);
  Object.assign(row, { service: p.service, barber: who, day: p.day, at: p.at, mins: st, total: L.priceOf(b, p.service) });
  db.rows.unshift(row); save();
  return { id: row.id, barber: who, total: row.total };
}

/** The few filters the admin panel uses. */
function find(q) {
  const test = (r, k, v) => { const [, op, x] = v.match(/^(\w+)\.(.*)$/) || []; const y = r[k]; return op === 'eq' ? String(y) === x : op === 'gte' ? y >= x : op === 'lte' ? y <= x : op === 'ilike' ? String(y || '').toLowerCase().includes(x.replace(/[*"]/g, '').toLowerCase()) : true; };
  const any = (q.get('or') || '').replace(/^\(|\)$/g, '').split(',').filter(Boolean).map(x => x.match(/^(\w+)\.(.*)$/));
  const out = db.rows.filter(r => [...q].every(([k, v]) => ['select', 'or', 'order', 'limit'].includes(k) || test(r, k, v)) && (!any.length || any.some(m => test(r, m[1], m[2]))));
  if ((q.get('order') || '').startsWith('day')) out.sort((a, b) => (a.day + String(a.at).padStart(4, '0')).localeCompare(b.day + String(b.at).padStart(4, '0')));
  return structuredClone(out.slice(0, +q.get('limit') || 1000));
}

export async function answer(path, { method, body, token }) {
  await wait(path.includes('cc_book') ? 500 : 120);
  const id = decodeURIComponent((path.match(/[?&]id=eq\.([^&]+)/) || [])[1] || '');
  if (path.includes('/rpc/cc_week')) return held().map(({ day, at, mins, barber }) => ({ day, at, mins, barber }));
  if (path.includes('/rpc/cc_book')) return book(body.p, !!token);
  if (path.includes('/rpc/cc_mark_wa')) { const r = db.rows.find(x => x.id === body.p_id); if (r) r.wa = true; save(); return !!r; }
  if (path.includes('/rpc/cc_leave')) { const r = db.rows.find(x => x.id === body.p_id && x.status === 'new'); if (r) r.status = 'cancelled'; save(); return !!r; }
  if (path.includes('/rpc/cc_am_admin')) return true;
  if (path.includes('/auth/v1/token')) return { access_token: 'demo', refresh_token: 'demo', expires_in: 3600, user: { email: 'demo' } };
  if (path.includes('/auth/v1/')) return {};
  if (path.includes('/cc_content')) {
    if (method === 'PATCH') { db.content = body.data; db.at = new Date().toISOString(); save(); }
    return [{ data: structuredClone(db.content), updated_at: db.at }];
  }
  if (path.includes('/cc_bookings')) {
    if (method === 'GET') return find(new URLSearchParams(path.split('?')[1]));
    const r = db.rows.find(x => x.id === id);
    if (method === 'DELETE') { db.rows = db.rows.filter(x => x.id !== id); save(); return null; }
    if (r && body.status && !['cancelled', 'noshow'].includes(body.status) && r.type === 'booking' && held().some(x => x.id !== id && x.barber === r.barber && x.day === r.day && x.at === r.at)) err('slot_taken');
    if (r) Object.assign(r, body);
    save();
    return r ? [r] : [];
  }
  if (path.includes('/storage/')) return {};
  return err('demo: ' + path, 404);
}
