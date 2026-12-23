// Talks to the server (Supabase REST, no library). In demo mode everything is answered by demo.js and nothing leaves the page.
import { CONFIG } from './config.js';
import { DEFAULTS } from './data.js';

const KEEP = 'cc.content';
const demo = CONFIG.demo ? import('./demo.js') : null;

/** One request. Throws { message, status, server } when the server refuses, a plain error when it cannot be reached. */
export async function call(path, { method = 'GET', body, token, headers = {}, wait = 9000, raw } = {}) {
  if (demo) return (await demo).answer(path, { method, body, token });
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), wait);
  try {
    const h = { apikey: CONFIG.key, ...headers };
    if (token) h.Authorization = 'Bearer ' + token;
    if (!raw && body !== undefined) h['Content-Type'] = 'application/json';
    const a = await fetch(CONFIG.url + path, { method, headers: h, body: body === undefined ? undefined : raw ? body : JSON.stringify(body), signal: stop.signal, cache: 'no-store' });
    const text = await a.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { /* not JSON */ }
    if (!a.ok) throw Object.assign(new Error((data && (data.message || data.msg || data.error_description || data.error)) || 'http ' + a.status), { status: a.status, server: a.status < 500 });
    return data;
  } finally { clearTimeout(timer); }
}

/** Server content on top of the defaults, so a missing part never breaks the page. */
export function whole(data) {
  const d = JSON.parse(JSON.stringify(DEFAULTS)); // structuredClone is missing on phones before iOS 15.4
  if (!data || typeof data !== 'object' || !Array.isArray(data.barbers) || !data.barbers.length) return d;
  for (const k of ['salon', 'hours', 'course']) d[k] = { ...d[k], ...(data[k] || {}) };
  for (const k of ['services', 'barbers', 'gallery']) if (Array.isArray(data[k])) d[k] = data[k];
  d.hours.closed = d.hours.closed || [];
  return d;
}

/** What the last visit saw: shown at once, before the server answers. */
export function remembered() {
  if (demo) return whole(null);
  try { return whole(JSON.parse(localStorage.getItem(KEEP))); } catch (e) { return whole(null); }
}
export async function content() {
  const r = await call('/rest/v1/cc_content?id=eq.1&select=data,updated_at');
  if (!r || !r[0]) return null;
  try { if (!demo) localStorage.setItem(KEEP, JSON.stringify(r[0].data)); } catch (e) { /* private mode */ }
  return whole(r[0].data);
}
/** Hours already held this week: [{ day, at, mins, barber }] */
export const week = () => call('/rest/v1/rpc/cc_week', { method: 'POST', body: {} });
export const book = p => call('/rest/v1/rpc/cc_book', { method: 'POST', body: { p }, wait: 12000 });
/** WhatsApp was opened: keep the hour. Must survive leaving the page, so it is sent with keepalive. */
export function markWa(id) {
  if (demo) return call('/rest/v1/rpc/cc_mark_wa', { method: 'POST', body: { p_id: id } });
  return fetch(CONFIG.url + '/rest/v1/rpc/cc_mark_wa', { method: 'POST', keepalive: true, headers: { apikey: CONFIG.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: id }) }).catch(() => {});
}
/** Left without sending the message: the hour is free again at once. */
export const leave = id => call('/rest/v1/rpc/cc_leave', { method: 'POST', body: { p_id: id } });
