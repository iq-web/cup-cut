// CUP CUT admin panel: sign in, the day's bookings, the course requests. What the site shows is edited in admin-edit.js.
import * as L from './lib.js';
import { speak } from './i18n.js';
import { call, whole } from './store.js';
import { CONFIG } from './config.js';
import { icon, icons } from './icons.js';
import { touch, still, soft } from './touch.js';
import { photos } from './photos.js';
import { editors } from './admin-edit.js';

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], { esc } = L;
const ar = speak('ar'), cash = p => ar.money(p).full, tx = v => ar.tx(v);
const STATES = { new: 'جديد', confirmed: 'مؤكَّد', done: 'خلص', noshow: 'ما إجه', cancelled: 'ملغي' };
const STEPS = { new: 'جديد', confirmed: 'مسجَّل', done: 'كمّل الدورة', cancelled: 'ملغي' };
/** Arabic counting: حجز واحد، حجزين، 3 حجوزات، 12 حجز */
const count = (n, one, two, few, many = one) => (n === 1 ? one : n === 2 ? two : n < 11 ? `${n} ${few}` : `${n} ${many}`);

/** Everything on the screen comes from here. rows: every booking we have seen, by code. mode: the day as a list or as a table, whichever was used last. */
const S = { tab: 'list', mode: 'list', sub: 'team', day: '', from: '', rows: new Map(), course: [], c: whole(null), at: '', q: '', found: null, known: null, live: 0 };

/* ================= who is signed in ================= */
const KEY = 'cc.session', OUT = 'انتهت الجلسة، سجّل دخول مرة ثانية.';
const stored = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
let ses = CONFIG.demo ? { a: 'demo', r: 'demo', u: Infinity, e: '' } : stored(), renewing = null;
function keep(r) {
  ses = { a: r.access_token, r: r.refresh_token, u: Date.now() + ((r.expires_in || 3600) - 90) * 1000, e: (r.user && r.user.email) || (ses && ses.e) || '' };
  try { localStorage.setItem(KEY, JSON.stringify(ses)); } catch (e) { /* private mode: stays signed in until the tab closes */ }
}
function forget() { ses = null; try { localStorage.removeItem(KEY); } catch (e) { /* nothing kept */ } }
const renew = () => renewing || (renewing = (async () => {
  const other = stored();
  if (other && other.a !== ses.a && other.u > Date.now()) { ses = other; return; } // another tab renewed it already
  keep(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: ses.r } }));
})().finally(() => { renewing = null; }));

/** A request as the signed-in admin. Renews the session once when it has run out. */
async function api(path, o = {}) {
  if (!ses) throw new Error('signed out');
  const again = async () => { try { await renew(); } catch (e) { if (e.server) gate(OUT); throw e; } };
  if (Date.now() > ses.u) await again();
  try { return await call(path, { ...o, token: ses.a }); } catch (e) {
    if (e.status !== 401) throw e;
    await again();
    return call(path, { ...o, token: ses.a });
  }
}
addEventListener('storage', e => { if (e.key !== KEY || CONFIG.demo) return; const was = ses; ses = stored(); if (was && !ses) gate(); });

/** The one-time link that makes the admin's account: panel address + #new=<token> */
const invite = () => (CONFIG.demo ? '' : (location.hash.match(/^#new=([\w-]{40,64})$/) || [])[1] || '');
/** The same form signs in or makes the account. While making it the password can be read, so a slip of the finger is seen. */
const shown = on => { $('#gPass').type = on ? 'text' : 'password'; $('#gEye').setAttribute('aria-pressed', String(on)); };
$('#gEye').addEventListener('click', () => shown($('#gPass').type === 'password'));
function guise() {
  const n = !!invite();
  $('#gTitle').textContent = n ? 'سوّي حساب المدير' : 'لوحة الإدارة'; $('#gSub').textContent = n ? 'اكتب إيميلك وكلمة مرور من عندك، 8 حروف أو أكثر، واحفظها.' : 'حجوزات الصالون وطلبات الدورة';
  $('#gPass').autocomplete = n ? 'new-password' : 'current-password'; shown(n);
  $('#gGo span').textContent = n ? 'سوّي الحساب وادخل' : 'دخول';
}
/** What is wrong, under the fields; the form shakes its head once. */
const wrong = text => { $('#gErr').textContent = text; if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('#sign').animate([0, 9, -7, 5, -3, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 420 }); };
addEventListener('hashchange', () => { if (!ses) guise(); });
const WHY = { bad_link: 'هذا الرابط مستعمل أو خلص وقته. إذا عندك حساب، افتح اللوحة وادخل بي.', bad_email: 'الإيميل مو مكتوب صح.', short_password: 'كلمة المرور لازم 8 حروف أو أكثر.', weak_password: 'الكلمة سهلة. اختار كلمة أقوى.', email_used: 'هذا الإيميل عنده حساب من قبل. اكتب كلمة مروره نفسها، أو استعمل إيميل ثاني.' };
function gate(msg) {
  forget(); clearInterval(clock);
  S.rows.clear(); S.course = []; S.known = null; S.found = null;
  pics.close(); shut(true);
  ['#list', '#clist', '#sum', '#week', '#parts', '#pics'].forEach(s => { $(s).innerHTML = ''; }); drawn = {};
  $('#panel').hidden = true; $('#hold').hidden = true; $('#gate').hidden = false;
  document.body.className = 'out'; document.title = 'لوحة CUP CUT';
  $('#gErr').textContent = msg || '';
  $('#gPass').value = ''; guise();
}
$('#sign').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target.elements, btn = $('#gGo'), email = f.email.value.trim(), password = f.password.value;
  if (btn.classList.contains('busy')) return;
  if (!email || !password) { wrong('اكتب الإيميل وكلمة المرور.'); (email ? f.password : f.email).focus(); return; }
  const link = invite();
  if (link && password.length < 8) { wrong(WHY.short_password); f.password.focus(); return; }
  btn.classList.add('busy'); btn.firstElementChild.textContent = 'لحظة…'; $('#gErr').textContent = '';
  if (link) {
    try {
      await call('/functions/v1/cc-first-admin', { method: 'POST', body: { token: link, email, password }, wait: 25000 });
      history.replaceState(null, '', location.pathname + location.search); shown(false); // the link has done its work
    } catch (x) { wrong(WHY[x.message] || 'ما كدرنا نسوي الحساب. تأكد من الإنترنت وجرّب مرة ثانية.'); btn.classList.remove('busy'); guise(); return; }
  }
  try { keep(await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } })); await enter(); }
  catch (x) { wrong(x.server ? (x.status === 429 ? 'محاولات كثيرة. انتظر دقيقة وجرّب.' : 'الإيميل أو كلمة المرور غلط.') : 'ما كدرنا نتصل. تأكد من الإنترنت وجرّب مرة ثانية.'); }
  btn.classList.remove('busy'); guise();
});
async function leave() {
  const a = ses && ses.a;
  gate();
  if (a) call('/auth/v1/logout?scope=local', { method: 'POST', token: a }).catch(() => {});
}

let clock = 0;
async function enter() {
  if (await api('/rest/v1/rpc/cc_am_admin', { method: 'POST', body: {} }) !== true) { gate('هذا الحساب ما عنده صلاحية على لوحة CUP CUT.'); return; }
  S.day = S.from = today();
  await load();
  S.day = S.from = today();
  $('#gate').hidden = true; $('#hold').hidden = true; $('#panel').hidden = false; $('#demo').hidden = !CONFIG.demo;
  document.body.className = 'in';
  draw();
  clearInterval(clock); clock = setInterval(() => { if (!document.hidden) load().then(draw, () => {}); }, 3e4);
}

/* ================= data ================= */
/** After midnight a shop that is still open belongs to yesterday. */
function today() { const n = L.now(), h = S.c.hours; return h.close > 1440 && n.mins + 1440 < h.close ? L.shift(n.key, -1) : n.key; }
const far = key => Math.round((Date.parse(key) - Date.parse(today())) / L.DAY);
const dayWord = key => { const i = far(key); return i === -1 ? 'البارحة' : i === 0 || i === 1 ? ar.day(key, i) : ar.dayName(key); };
const when = r => `${dayWord(r.day)} ${ar.date(r.day)}، ${ar.hour(r.at).full}`;
const barber = id => S.c.barbers.find(b => b.id === id), service = id => S.c.services.find(s => s.id === id);
const barberName = id => (barber(id) ? tx(barber(id).name) : 'حلاق محذوف'), serviceName = id => (service(id) ? tx(service(id).name) : 'خدمة محذوفة');
const onDay = key => [...S.rows.values()].filter(r => r.day === key).sort((a, b) => a.at - b.at || a.barber.localeCompare(b.barber));

async function load() {
  const t = today(), spans = [[L.shift(t, -1), L.shift(t, 6)]];
  if (S.from && (S.from < spans[0][0] || S.from > t)) spans.push([S.from, L.shift(S.from, 6)]);
  let got;
  try {
    got = await Promise.all([
      api('/rest/v1/cc_content?id=eq.1&select=data,updated_at'),
      api('/rest/v1/cc_bookings?select=*&type=eq.course&order=created_at.desc&limit=400'),
      ...spans.map(([a, b]) => api(`/rest/v1/cc_bookings?select=*&type=eq.booking&day=gte.${a}&day=lte.${b}&order=day.asc,at.asc&limit=1000`))
    ]);
  } catch (e) { S.live = -1; state(); throw e; }
  const [content, course, ...weeks] = got;
  if (content && content[0]) { S.c = whole(content[0].data); S.at = content[0].updated_at; }
  // a row that vanished on the server vanishes here too
  spans.forEach(([a, b]) => { for (const [id, r] of S.rows) if (r.day >= a && r.day <= b) S.rows.delete(id); });
  weeks.flat().forEach(r => S.rows.set(r.id, r));
  S.course = course || [];
  const all = [...weeks[0], ...S.course], fresh = S.known ? all.filter(r => !S.known.has(r.id) && r.status === 'new') : [];
  S.known = new Set([...(S.known || []), ...all.map(r => r.id)]);
  if (fresh.length === 1) { const r = fresh[0]; toast(r.type === 'course' ? `طلب دورة جديد: ${r.name}` : `حجز جديد: ${r.name}، ${when(r)}`, ['شوفه', () => show(r)]); }
  else if (fresh.length > 1) toast(`حجوزات جديدة: ${fresh.length}`);
  S.live = Date.now(); state();
}
const state = () => { const e = $('#live'), off = S.live < 0; e.className = off ? 'off' : ''; e.textContent = off ? 'ما اكو اتصال' : ''; };
/** The line under the title: which day it is, and the time. */
function stamp() { const n = L.now(); $('#date').textContent = `${ar.dayName(n.key)} ${ar.date(n.key)} · ${ar.clock(n.mins)} ${ar.slot(n.mins).p}`; }
setInterval(stamp, 5000);

/** Changes what the site shows. Refuses when another device saved first; `again`: the change is safe to repeat on the newer content. */
async function save(change, said = 'انحفظ وصار بالموقع', again) {
  const next = structuredClone(S.c);
  change(next);
  const r = await api(`/rest/v1/cc_content?id=eq.1&updated_at=eq.${encodeURIComponent(S.at)}`, { method: 'PATCH', body: { data: next }, headers: { Prefer: 'return=representation' } });
  if (!r || !r.length) { await load(); if (again) return save(change, said); draw(); toast('انعدّل الموقع من جهاز ثاني. جبنا آخر نسخة، عيد تعديلك.', null, true); return false; }
  S.c = whole(r[0].data); S.at = r[0].updated_at;
  draw(); toast(said);
  return true;
}

/* ================= small windows ================= */
let sh = null;
const box = $('#toasts');
/** Short messages move into the window on top, because a modal window hides everything outside it. Returns the way back. */
const carry = d => { const at = box.parentNode; d.append(box); return () => (at.isConnected ? at : document.body).append(box); };
/* The phone's back button closes the window on top. close() answers false when the window stays (something typed would be lost). */
const layers = []; let ours = 0; // ours: steps back that we make ourselves
function layer(close) {
  const me = { close, push() { try { history.pushState({ cc: 1 }, ''); me.pushed = true; } catch (e) { me.pushed = false; /* no history in a frame */ } } };
  me.push(); layers.push(me);
  return viaBack => { const i = layers.indexOf(me); if (i < 0) return; layers.splice(i, 1); if (me.pushed && !viaBack) { ours++; history.back(); } };
}
addEventListener('popstate', () => { if (ours) { ours--; return; } const top = layers[layers.length - 1]; if (top && top.close() === false) top.push(); });
/** One window for details and editors. on: { click, submit, input, change }. guard: ask before losing what was typed. */
function sheet({ title, sub = '', body, foot = '', on = {}, guard = false }) {
  const d = $('#sheet'), again = !!sh;
  sh = { on, guard, dirty: false, gone: again ? sh.gone : null };
  document.body.append(box);
  d.innerHTML = `<form novalidate><header><div><h2 id="shTitle" tabindex="-1">${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div><button type="button" class="key tap" data-close aria-label="إغلاق">${icon('x')}</button></header><div class="body">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</form>`;
  if (!again) { d.showModal(); sh.gone = layer(() => shut(false, true)); }
  d.append(box);
  $('#shTitle').focus({ preventScroll: true });
  return d;
}
function shut(now, viaBack) {
  const d = $('#sheet');
  if (!sh) return true;
  if (!now && sh.guard && sh.dirty) { ask('التعديل ما انحفظ. تطلع بدون حفظ؟', 'اطلع بدون حفظ', 'ارجع للتعديل').then(y => { if (y) shut(true); }); return false; }
  const { gone } = sh;
  sh = null;
  document.body.append(box);
  d.close(); d.innerHTML = '';
  gone(viaBack);
  return true;
}
$('#sheet').addEventListener('cancel', e => { e.preventDefault(); shut(); });
$('#sheet').addEventListener('click', e => { if (!sh) return; if (e.target === e.currentTarget || e.target.closest('[data-close]')) return shut(); if (sh.on.click) sh.on.click(e); });
$('#sheet').addEventListener('dirty', () => { if (sh) sh.dirty = true; });
$('#sheet').addEventListener('submit', e => { e.preventDefault(); if (sh && sh.on.submit) sh.on.submit(e); });
$('#sheet').addEventListener('input', e => { if (!sh) return; if (e.target.type === 'tel' && L.latin(e.target.value) !== e.target.value) e.target.value = L.latin(e.target.value); if (!e.target.closest('[data-quiet]')) sh.dirty = true; oops(''); if (sh.on.input) sh.on.input(e); });
/** Says what is missing, in the open window or in the card on the page, and goes to the field. */
const oops = (m, sel) => { const at = $($('#sheet').open ? '#sheet' : 'main'), e = $('.err', at); if (e) e.textContent = m; const f = m && sel && $(sel, at); if (f) { f.focus(); f.scrollIntoView({ block: 'center' }); } };
/** Shows the button working, reports a failure, closes when it worked. */
async function work(btn, job, word = 'لحظة…') {
  if (btn.classList.contains('busy')) return;
  const was = btn.innerHTML;
  btn.classList.add('busy'); btn.textContent = word;
  try { return await job(); } catch (e) { fail(e); if (e.message === 'slot_taken') load().then(draw, () => {}); } finally { if (btn.isConnected) { btn.classList.remove('busy'); btn.innerHTML = was; } }
}
function fail(e) { const m = e && e.server ? ({ slot_taken: 'هذا الوقت صار محجوز لغيره.' }[e.message] || 'ما انحفظ. جرّب مرة ثانية.') : 'ما اكو اتصال. تأكد من الإنترنت وجرّب مرة ثانية.'; if (ses) toast(m, null, true); }

/** Our own yes / no question. */
function ask(text, yes, no = 'لا') {
  const d = $('#ask');
  d.innerHTML = `<p id="askText">${esc(text)}</p><div><button type="button" class="b silver tap" data-y>${esc(yes)}</button><button type="button" class="b dark tap" data-n>${esc(no)}</button></div>`;
  d.showModal(); const home = carry(d); $('[data-n]', d).focus();
  return new Promise(ok => {
    const end = v => { d.removeEventListener('click', click); d.removeEventListener('cancel', esc2); home(); d.close(); ok(v); };
    const click = e => { if (e.target.closest('[data-y]')) end(true); else if (e.target === d || e.target.closest('[data-n]')) end(false); }, esc2 = e => { e.preventDefault(); end(false); };
    d.addEventListener('click', click); d.addEventListener('cancel', esc2);
  });
}

/** Short messages. The box sits inside whichever window is open, because a modal window hides everything outside it. */
function toast(text, act, bad) {
  const e = document.createElement('div');
  e.className = bad ? 'bad' : '';
  e.innerHTML = `<span>${esc(text)}</span>${act ? (typeof act[1] === 'string' ? `<a href="${esc(act[1])}" target="_blank" rel="noopener">${esc(act[0])}</a>` : `<button type="button">${esc(act[0])}</button>`) : ''}`;
  while (box.children.length > 2) box.firstChild.remove();
  box.append(e);
  const go = () => { e.classList.add('bye'); setTimeout(() => e.remove(), 250); }, t = setTimeout(go, act ? 9000 : 4500);
  const b = $('button, a', e); if (b) b.onclick = () => { clearTimeout(t); go(); if (typeof act[1] === 'function') act[1](); };
}

/* ================= the day ================= */
const inDay = () => S.tab === 'list' || S.tab === 'table';
function draw() {
  const at = inDay() ? 'day' : S.tab;
  $$('main > section').forEach(s => { s.hidden = s.id !== 't-' + at; });
  $('#t-day').className = S.tab;
  $$('#tabs [data-tab]').forEach(b => { if (b.dataset.tab === S.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const t = today(), wait = [...S.rows.values()].filter(r => r.status === 'new' && r.day >= t && L.holds(r)).length, want = S.course.filter(r => r.status === 'new').length;
  [['#nDay', wait], ['#nCourse', want]].forEach(([s, n]) => { $(s).hidden = !n; $(s).textContent = n; });
  document.title = (wait + want ? `(${wait + want}) ` : '') + 'لوحة CUP CUT';
  stamp();
  if (inDay()) { week(); sums(); list(); } else if (S.tab === 'course') courses(); else if (S.tab === 'pics') pics.draw(); else edit.draw();
}
/** Writes a part of the page only when it changed, so a quiet refresh never moves anything. */
let drawn = {};
const set = (sel, html, again) => { if (again || drawn[sel] !== html) { $(sel).innerHTML = html; drawn[sel] = html; } };

/** The seven days: how many come, bright when somebody waits for an answer. */
function week() {
  const t = today(), closed = S.c.hours.closed;
  const days = Array.from({ length: 7 }, (_, i) => L.shift(S.from, i)).map(k => {
    const n = onDay(k).filter(L.holds), hot = n.some(r => r.status === 'new') && k >= t, off = closed.includes(L.dowOf(k)), i = far(k);
    return `<li><button type="button" class="tap ${off ? 'shut' : ''}" data-day="${k}" aria-pressed="${k === S.day}"><small>${Math.abs(i) < 2 ? dayWord(k) : `<bdi>${ar.date(k)}</bdi>`}</small><b>${ar.dayName(k)}</b><span class="${hot ? 'hot' : ''}">${n.length || (off ? 'عطلة' : 0)}</span></button></li>`;
  }).join('');
  const strip = $('#week .days'), at = strip ? strip.scrollLeft : 0;
  set('#week', `<button type="button" class="key tap" data-wk="-7" aria-label="الأسبوع السابق">${icon('back', 'turned')}</button><ul class="days">${days}</ul><button type="button" class="key tap" data-wk="7" aria-label="الأسبوع الجاي">${icon('back')}</button>${S.from !== t ? '<button type="button" class="b dark small tap" data-day0>ارجع لليوم</button>' : ''}`);
  if ($('#week .days') !== strip) $('#week .days').scrollLeft = at;
}

/** past | off | taken | free, for the panel: the running hour can still be written down */
const cell = (b, day, m, held) => { const st = S.c.hours.step; if (S.c.hours.closed.includes(L.dowOf(day)) || far(day) > 6) return 'off'; if (L.isPast(day, m + st - 1)) return 'past'; if (!L.works(b, day, m, st)) return 'off'; return held.some(r => r.barber === b.id && r.at < m + st && m < r.at + r.mins) ? 'taken' : 'free'; };

/** Four numbers about the chosen day. */
function sums() {
  const rows = onDay(S.day), held = rows.filter(L.holds), hrs = L.slots(S.c.hours), past = S.day < today();
  const free = past ? 0 : L.activeBarbers(S.c).reduce((n, b) => n + hrs.filter(m => cell(b, S.day, m, held) === 'free').length, 0);
  const money = held.reduce((n, r) => n + r.total, 0), wait = held.filter(r => r.status === 'new').length, m = ar.money(money);
  const one = (pic, name, n, hot) => `<div class="${hot ? 'hot' : ''}"><dt>${icon(pic)}<span>${name}</span></dt><dd>${n}</dd></div>`;
  set('#sum', one('day', 'حجوزات ' + (far(S.day) === 0 ? 'اليوم' : dayWord(S.day)), held.length) + one('wait', 'تنتظر تأكيد', wait, wait)
    + one('money', past ? 'المجموع' : 'الدخل المتوقع', money ? m.n + ' ' + m.u : 0) + (past ? one('x', 'ما إجوا', rows.filter(r => r.status === 'noshow').length) : one('time', 'مواعيد فارغة', free)));
}

const stale = r => r.status === 'new' && !L.holds(r);
const tag = (word, look) => `<span class="tag t-${look}">${word}</span>`, thousand = p => { const m = ar.money(p); return m.n + ' ' + m.u; };
/** One line of a list: the hour, who, what and with whom, how much. The whole line is one button. */
const line = (r, top, under, names, about) => { const s = stale(r) ? 'stale' : r.status; return `<li><button type="button" class="bk tap s-${s}" data-id="${esc(r.id)}"><span class="bulb"><b>${top}</b><small>${under}</small></span><span class="n"><span><b>${esc(r.name)}</b>${tag(s === 'stale' ? 'ما كمّل' : names[s], s)}</span><small>${about}</small>${r.note ? `<small class="says">${esc(r.note)}</small>` : ''}</span><em>${thousand(r.total)}</em></button></li>`; };
const card = (r, dated) => line(r, ar.clock(r.at), ar.hour(r.at).p, STATES, `${dated ? esc(dayWord(r.day)) + ' ' + ar.date(r.day) + ' · ' : ''}${esc(serviceName(r.service))} · ${esc(barberName(r.barber))}`);
const rowsOf = a => `<ul class="bks">${a.map(r => (r.type === 'course' ? courseCard(r) : card(r, !!S.q))).join('')}</ul>`;
function list() {
  if (S.q) return set('#list', !S.found ? '<p class="empty">نبحث…</p>' : S.found.length ? rowsOf(S.found) : '<p class="empty"><b>ما لكينا شي</b>جرّب جزء من الاسم، أو آخر أرقام الموبايل.</p>');
  if (S.tab === 'table') return set('#list', table());
  const rows = onDay(S.day), gone = r => ['cancelled', 'noshow'].includes(r.status), good = rows.filter(r => !stale(r) && !gone(r)), out = rows.filter(gone), lost = rows.filter(stale);
  set('#list', (good.length ? rowsOf(good) : `<p class="empty"><b>${S.c.hours.closed.includes(L.dowOf(S.day)) ? 'هذا اليوم عطلة' : 'ما اكو حجوزات بهذا اليوم'}</b>${S.day >= today() ? 'الحجوزات الجديدة تطلع هنا وحدها.' : ''}</p>`)
    + (out.length ? `<h2>ملغي وما إجه</h2>${rowsOf(out)}` : '')
    + (lost.length ? `<h2>ما كمّلوا بالواتساب</h2><p class="note">ما فتحوا الواتساب، فموعدهم انفتح لغيرهم.</p>${rowsOf(lost)}` : ''));
}

// the photo, or the tool that stands on the site until there is one
const portrait = (u, b) => `<span class="mini ${u ? '' : 'none'}"><img src="${esc(u || L.tool(S.c, b))}" alt="" draggable="false"></span>`, face = b => portrait(L.safePic(b.photo), b);
function table() {
  const held = onDay(S.day).filter(L.holds), hrs = L.slots(S.c.hours), bs = S.c.barbers.filter(b => b.on !== false || held.some(r => r.barber === b.id));
  const gone = [...new Set(held.map(r => r.barber))].filter(id => !barber(id)).map(id => ({ id, name: 'حلاق محذوف', on: false, offers: [] })), cols = [...bs, ...gone], n = L.now(), isToday = S.day === today(), mins = n.mins + (S.day < n.key ? 1440 : 0);
  const slot = r => hrs.filter(m => m <= r.at).pop() ?? hrs[0];
  const head = cols.map(b => { const mine = held.filter(r => r.barber === b.id), sum = mine.reduce((a, r) => a + r.total, 0); return `<th scope="col">${face(b)}<b>${esc(tx(b.name))}</b><small>${mine.length ? `${mine.length} · ${cash(sum).replace(' د.ع', '')}` : 'ما عنده حجز'}</small></th>`; }).join('');
  const body = hrs.map(m => `<tr class="${isToday && mins >= m && mins < m + S.c.hours.step ? 'here' : ''}"><th scope="row"><b>${ar.hour(m).n}</b><small>${ar.hour(m).p}</small></th>${cols.map(b => {
    const here = held.filter(r => r.barber === b.id && slot(r) === m);
    if (here.length) return `<td>${here.map(r => `<button type="button" class="open s-${r.status}" data-id="${esc(r.id)}"><b>${esc(r.name)}</b><small>${r.at !== m ? ar.hour(r.at).n + ' · ' : ''}${STATES[r.status]}</small></button>`).join('')}</td>`;
    const c = cell(b, S.day, m, held);
    return c === 'free' ? `<td><button type="button" class="plus" data-add data-who="${esc(b.id)}" data-at="${m}" aria-label="ضيف حجز عند ${esc(tx(b.name))} الساعة ${ar.hour(m).full}">${icon('plus')}</button></td>` : `<td class="${c}"><i></i></td>`;
  }).join('')}</tr>`).join('');
  return `<div class="wide ${cols.length > 5 ? '' : 'fits'}" tabindex="0" role="region" aria-label="جدول ${dayWord(S.day)}"><table><thead><tr><th scope="col"><span class="off">الساعة</span></th>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

/* ================= course requests ================= */
const ago = iso => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 6e4)), d = new Date(Date.parse(iso) + 3 * 36e5); return m < 1 ? 'هسه' : m < 60 ? 'قبل ' + count(m, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة') : m < 1440 ? 'قبل ' + count(Math.round(m / 60), 'ساعة', 'ساعتين', 'ساعات', 'ساعة') : ar.date(d.toISOString().slice(0, 10)); };
const courseCard = r => { const d = new Date(Date.parse(r.created_at) + 3 * 36e5), m = d.getUTCHours() * 60 + d.getUTCMinutes(); return line(r, ar.date(d.toISOString().slice(0, 10)), `${ar.clock(m)} ${ar.slot(m).p}`, STEPS, `طلب دورة، <bdi dir="ltr">${esc(L.showPhone(r.phone))}</bdi>`); };
function courses() {
  const open = S.course.filter(r => r.status === 'new'), rest = S.course.filter(r => r.status !== 'new');
  set('#clist', (S.course.length ? '' : '<p class="empty"><b>ما اكو طلبات بعد</b>أي واحد يسجّل بالدورة من الموقع يطلع اسمه ورقمه هنا.</p>')
    + (open.length ? `<h2>تنتظر اتصال</h2>${rowsOf(open)}` : '') + (rest.length ? `<h2>البقية</h2>${rowsOf(rest)}` : '')
    + `<h2>الدورة بالموقع</h2><ul class="bks">${edit.course()}</ul>`);
}

/* ================= one booking ================= */
/** Ready texts for the customer, in the language they booked in: one for every state of a booking (new, confirmed, done, noshow, cancelled) and of a course request (c_…). */
const SAY = {
  ar: { new: 'مرحبًا {n}، وصلنا حجزك بصالون CUP CUT.\n{d}، الساعة {h}\n{w}: {b}\nالسعر: {p}', confirmed: 'مرحبًا {n}، موعدك بصالون CUP CUT تأكّد.\n{d}، الساعة {h}\n{w}: {b}\nالسعر: {p}', done: 'مرحبًا {n}، شكرًا على زيارتك لصالون CUP CUT.', noshow: 'مرحبًا {n}، انتظرناك {d} الساعة {h} وما إجيت. تكدر تختار وقت ثاني من الموقع.', cancelled: 'مرحبًا {n}، نعتذر منك، ما نكدر نستقبلك {d} الساعة {h}. تكدر تختار وقت ثاني من الموقع.',
    c_new: 'مرحبًا {n}، وصلنا طلبك لدورة الحلاقة بصالون CUP CUT.', c_confirmed: 'مرحبًا {n}، انسجّل اسمك بدورة الحلاقة بصالون CUP CUT.', c_done: 'مبروك {n}، كمّلت دورة الحلاقة بصالون CUP CUT.', c_cancelled: 'مرحبًا {n}، ويّاك صالون CUP CUT بخصوص دورة الحلاقة.' },
  ckb: { new: 'سڵاو {n}، نۆرەکەت لە سالۆنی CUP CUT پێمان گەیشت.\n{d}، کاتژمێر {h}\n{w}: {b}\nنرخ: {p}', confirmed: 'سڵاو {n}، نۆرەکەت لە سالۆنی CUP CUT پشتڕاست کرایەوە.\n{d}، کاتژمێر {h}\n{w}: {b}\nنرخ: {p}', done: 'سڵاو {n}، سوپاس بۆ سەردانت لە سالۆنی CUP CUT.', noshow: 'سڵاو {n}، {d} کاتژمێر {h} چاوەڕێت بووین و نەهاتیت. دەتوانیت کاتێکی تر لە ماڵپەڕەکە هەڵبژێریت.', cancelled: 'سڵاو {n}، داوای لێبوردن دەکەین، ناتوانین {d} کاتژمێر {h} پێشوازیت لێ بکەین. دەتوانیت کاتێکی تر لە ماڵپەڕەکە هەڵبژێریت.',
    c_new: 'سڵاو {n}، داواکارییەکەت بۆ خولی سەرتاشی لە سالۆنی CUP CUT گەیشت.', c_confirmed: 'سڵاو {n}، ناوت لە خولی سەرتاشی سالۆنی CUP CUT تۆمار کرا.', c_done: 'پیرۆزە {n}، خولی سەرتاشیت لە سالۆنی CUP CUT تەواو کرد.', c_cancelled: 'سڵاو {n}، سالۆنی CUP CUT لەبارەی خولی سەرتاشییەوە پەیوەندیت پێوە دەکات.' },
  en: { new: 'Hi {n}, we got your booking at CUP CUT.\n{d}, {h}\n{w}: {b}\nPrice: {p}', confirmed: 'Hi {n}, your visit to CUP CUT is confirmed.\n{d}, {h}\n{w}: {b}\nPrice: {p}', done: 'Hi {n}, thank you for visiting CUP CUT.', noshow: 'Hi {n}, we waited for you on {d} at {h}. You can pick another time on our site.', cancelled: 'Hi {n}, we are sorry, we cannot take your visit on {d} at {h}. You can pick another time on our site.',
    c_new: 'Hi {n}, we got your request for the barber course at CUP CUT.', c_confirmed: 'Hi {n}, you are signed up for the barber course at CUP CUT.', c_done: 'Congratulations {n}, you completed the barber course at CUP CUT.', c_cancelled: 'Hi {n}, this is CUP CUT about the barber course.' }
};
function toCustomer(r) {
  if (!r.phone) return '';
  const l = SAY[r.lang] ? r.lang : 'ar', k = speak(l), b = barber(r.barber);
  const v = r.type === 'course' ? { n: r.name } : { n: r.name, d: k.dayName(r.day) + ' ' + k.date(r.day), h: k.hour(r.at).full, w: k.t(L.withKey(r.service)), b: b ? k.tx(b.name) : '', p: k.money(r.total).full };
  return L.waLink(r.phone, SAY[l][(r.type === 'course' ? 'c_' : '') + r.status].replace(/\{(\w)\}/g, (m, x) => v[x] ?? ''));
}
const rowOf = id => S.rows.get(id) || S.course.find(r => r.id === id) || (S.found || []).find(r => r.id === id);
function replace(r) { if (r.type === 'course') S.course = S.course.map(x => (x.id === r.id ? r : x)); else S.rows.set(r.id, r); if (S.found) S.found = S.found.map(x => (x.id === r.id ? r : x)); }

async function patch(r, body) {
  const got = await api(`/rest/v1/cc_bookings?id=eq.${encodeURIComponent(r.id)}`, { method: 'PATCH', body, headers: { Prefer: 'return=representation' } });
  if (!got || !got.length) { await load(); draw(); toast('هذا الحجز انحذف من جهاز ثاني.', null, true); return null; }
  replace(got[0]); draw();
  return got[0];
}
function openRow(id) {
  const r = rowOf(id); if (!r) return;
  const now = () => rowOf(id) || r, isC = r.type === 'course', names = isC ? STEPS : STATES, p = []; // now(): as it stands at the moment; deleted on another device: as it was
  if (r.status === 'new') p.push(['الواتساب', r.wa ? 'فتحه، شوف رسالته' : stale(r) ? (isC ? 'ما كمّل' : 'ما كمّل، وموعده انفتح لغيره') : 'بعده ما فتحه']);
  p.push(['الموبايل', r.phone ? `<bdi dir="ltr">${esc(L.showPhone(r.phone))}</bdi>` : 'ما مكتوب']);
  if (!isC) p.push(['الخدمة', esc(serviceName(r.service))], [ar.t(L.withKey(r.service)), esc(barberName(r.barber))], ['الموعد', when(r)]);
  p.push(['السعر', cash(r.total)], [isC ? 'وقت الطلب' : 'وقت الحجز', ago(r.created_at)]);
  if (r.lang !== 'ar') p.push(['لغته', { ckb: 'كوردي', en: 'إنكليزي' }[r.lang]]);
  const future = !isC && !L.isPast(r.day, r.at + r.mins - 1) && ['new', 'confirmed'].includes(r.status); // also while its hour is running: somebody is late
  sheet({
    title: esc(r.name), sub: `<bdi dir="ltr">${esc(r.id)}</bdi>`,
    body: `${r.status === 'new' ? `<button type="button" class="b silver tap yes" data-yes>${icon('ok')}${isC ? 'سجّله بالدورة' : 'أكّد الحجز'}</button>` : ''}
      <dl class="slip">${p.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <div class="f"><span>الحالة</span><div class="seg" role="group" aria-label="الحالة">${Object.entries(names).map(([k, v]) => `<button type="button" data-st="${k}" aria-pressed="${k === r.status}">${v}</button>`).join('')}</div></div>
      <label for="eNote" id="eBox" ${r.note ? '' : 'hidden'}><span>ملاحظة</span><textarea id="eNote" maxlength="300" rows="2" placeholder="${isC ? 'مثلًا: يبدي بأول الشهر' : 'مثلًا: يتأخر عشر دقايق'}">${esc(r.note || '')}</textarea></label>
      <p class="err" role="alert"></p>
      <button type="button" class="b silver tap" data-save hidden>${icon('ok')}احفظ الملاحظة</button>
      <div class="row2">${future ? `<button type="button" class="b dark tap" data-move>${icon('day')}غيّر الموعد</button>` : ''}${r.note ? '' : `<button type="button" class="b dark tap" data-note>${icon('note')}ملاحظة</button>`}<button type="button" class="b dark tap" data-del>${icon('trash')}احذف</button></div>`,
    foot: r.phone ? `<a class="b silver tap" href="${esc(toCustomer(r))}" target="_blank" rel="noopener">${icon('wa')}واتساب</a><a class="b dark tap" href="tel:+964${esc(r.phone.slice(1))}">${icon('tel')}اتصال</a>` : '',
    on: {
      input: () => { $('#sheet [data-save]').hidden = $('#eNote').value.trim() === (now().note || ''); },
      async click(e) {
        const st = e.target.closest('[data-st]'), yes = e.target.closest('[data-yes]'), cur = now();
        // the big button confirms, closes the window and offers the message to the customer
        if (yes) await work(yes, async () => { const n = await patch(cur, { status: 'confirmed' }); shut(true); if (n) toast(isC ? `انسجل ${n.name} بالدورة` : `تأكّد حجز ${n.name}`, n.phone ? ['بلّغه بالواتساب', toCustomer(n)] : null); });
        else if (st && st.dataset.st !== cur.status) {
          await work(st, async () => { const n = await patch(cur, { status: st.dataset.st }); if (!n) return shut(true); $$('#sheet [data-st]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.st === n.status))); const a = $('#sheet footer a'), y = $('#sheet [data-yes]'); if (a) a.href = toCustomer(n); if (y) y.hidden = n.status !== 'new'; toast('انحفظ: ' + names[n.status]); }, names[st.dataset.st]);
        } else if (e.target.closest('[data-save]')) { const b = e.target.closest('[data-save]'); if (await work(b, () => patch(cur, { note: $('#eNote').value.trim() || null }))) { b.hidden = true; toast('انحفظت الملاحظة'); } }
        else if (e.target.closest('[data-note]')) { e.target.closest('[data-note]').hidden = true; $('#eBox').hidden = false; $('#eNote').focus(); }
        else if (e.target.closest('[data-move]')) add({ from: cur });
        else if (e.target.closest('[data-del]')) {
          if (!await ask(`تحذف ${isC ? 'طلب' : 'حجز'} ${r.name} نهائيًا؟ ما يرجع وره الحذف.`, 'احذفه', 'خليه')) return;
          await work(e.target.closest('[data-del]'), async () => { await api(`/rest/v1/cc_bookings?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' }); S.rows.delete(id); S.course = S.course.filter(x => x.id !== id); if (S.found) S.found = S.found.filter(x => x.id !== id); shut(true); draw(); toast('انحذف'); });
        }
      }
    }
  });
}

/* ================= a booking taken by phone, or moved to another hour ================= */
const REFUSED = { slot_taken: 'هاي الساعة انحجزت قبل شوية. اختار ساعة ثانية.', past: 'هاي الساعة فاتت.', barber_off: 'الحلاق ما موجود بهذا الوقت.', closed_day: 'هذا اليوم عطلة.', bad_name: 'اكتب اسم الزبون.', bad_phone: 'الرقم مو صحيح. اكتبه مثل 07701234567 أو خليه فارغ.', bad_time: 'هاي الساعة خارج الدوام.', bad_service: 'هاي الخدمة ما متوفرة عند هذا الحلاق.' };
function add({ who, at, from } = {}) {
  const t = today(), team = L.activeBarbers(S.c).filter(b => (b.offers || []).some(o => { const s = service(o.s); return s && s.on !== false; }));
  if (!team.length) return toast('ما اكو حلاق ظاهر بالموقع. ضيف حلاق أول.', null, true);
  const A = { who: who || (from && team.some(b => b.id === from.barber) ? from.barber : team[0].id), s: from ? from.service : null, day: from ? from.day : S.day >= t && far(S.day) < 7 ? S.day : t, at: at != null ? +at : null };
  const offers = () => barber(A.who).offers.filter(o => { const s = service(o.s); return s && s.on !== false; });
  const part = () => {
    if (!offers().some(o => o.s === A.s)) A.s = offers()[0].s;
    const held = onDay(A.day).filter(L.holds), b = barber(A.who), hrs = L.slots(S.c.hours).map(m => [m, cell(b, A.day, m, held)]);
    if (A.at != null && !hrs.some(([m, c]) => m === A.at && c === 'free')) A.at = null;
    return `<div class="f"><span>الحلاق</span><div class="chips">${team.map(x => `<button type="button" data-w="${esc(x.id)}" aria-pressed="${x.id === A.who}">${esc(tx(x.name))}</button>`).join('')}</div></div>
      ${offers().length > 1 ? `<div class="f"><span>الخدمة</span><div class="chips">${offers().map(o => `<button type="button" data-s="${esc(o.s)}" aria-pressed="${o.s === A.s}">${esc(serviceName(o.s))} · ${cash(o.p).replace(' د.ع', '')}</button>`).join('')}</div></div>` : ''}
      <div class="f"><span>اليوم</span><div class="chips">${Array.from({ length: 7 }, (_, i) => L.shift(t, i)).map(k => `<button type="button" data-d="${k}" aria-pressed="${k === A.day}" ${S.c.hours.closed.includes(L.dowOf(k)) ? 'disabled' : ''}>${dayWord(k)} <bdi>${ar.date(k)}</bdi></button>`).join('')}</div></div>
      <div class="f"><span>الساعة</span><div class="chips hrs">${hrs.some(([, c]) => c === 'free') ? hrs.map(([m, c]) => `<button type="button" data-h="${m}" aria-pressed="${m === A.at}" ${c === 'free' ? '' : 'disabled'}>${ar.hour(m).full}</button>`).join('') : `<p class="note">${L.pausedOn(b, A.day) ? 'الحلاق ما موجود بهذا اليوم.' : 'ما بقت ساعات فارغة بهذا اليوم.'}</p>`}</div></div>`;
  };
  sheet({
    title: from ? 'غيّر الموعد' : 'ضيف حجز', guard: !from,
    body: `<div id="aPick" data-quiet>${part()}</div>
      ${from ? `<p class="note">${esc(from.name)}: موعده هسه ${when(from)} ويا ${esc(barberName(from.barber))}.</p>` : `<label for="aName"><span>اسم الزبون</span><input id="aName" maxlength="60" autocomplete="off"></label>
      <label for="aPhone"><span>الموبايل (إذا موجود)</span><input id="aPhone" type="tel" inputmode="tel" dir="ltr" maxlength="20" autocomplete="off" placeholder="07"></label>
      <label for="aNote"><span>ملاحظة (اختياري)</span><input id="aNote" maxlength="300" autocomplete="off"></label>`}
      <p class="err" role="alert"></p>`,
    foot: `<button type="submit" class="b silver tap">${from ? 'انقله لهذا الموعد' : 'احفظ الحجز'}</button>`,
    on: {
      click(e) {
        const b = e.target.closest('.chips button'); if (!b) return;
        const D = b.dataset;
        if (D.w) A.who = D.w; if (D.s) A.s = D.s; if (D.d) A.day = D.d; if (D.h) A.at = +D.h;
        const sel = Object.keys(D).map(k => `[data-${k}="${CSS.escape(D[k])}"]`)[0];
        $('#aPick').innerHTML = part(); oops('');
        const f = $('#aPick ' + sel); if (f) f.focus({ preventScroll: true });
      },
      async submit(e) {
        const name = from ? from.name : $('#aName').value.trim().replace(/\s+/g, ' '), raw = from ? from.phone || '' : $('#aPhone').value.trim(), phone = raw ? L.phone(raw) : '';
        if (A.at == null) return oops('اختار الساعة.');
        if (name.length < 2) return oops(REFUSED.bad_name, '#aName');
        if (raw && !phone) return oops(REFUSED.bad_phone, '#aPhone');
        await work(e.submitter || $('#sheet footer .b'), async () => {
          const p = { id: L.code(), type: 'booking', name, phone: phone || null, note: from ? from.note : $('#aNote').value.trim(), lang: from ? from.lang : 'ar', service: A.s, barber: A.who, day: A.day, at: A.at };
          try { await api('/rest/v1/rpc/cc_book', { method: 'POST', body: { p }, wait: 12000 }); } catch (x) {
            if (!x.server || !REFUSED[x.message]) throw x;
            await load(); $('#aPick').innerHTML = part(); oops(REFUSED[x.message]); return;
          }
          let left = '';
          if (from) try { await api(`/rest/v1/cc_bookings?id=eq.${encodeURIComponent(from.id)}`, { method: 'PATCH', body: { status: 'cancelled' } }); } catch (x) { left = ' بس الموعد القديم بعده موجود، ألغيه بنفسك.'; }
          S.known && S.known.add(p.id);
          await load(); shut(true); goDay(A.day);
          const n = rowOf(p.id);
          toast((from ? `انتقل موعد ${name}.` : `انحفظ حجز ${name}`) + left, n && n.phone ? ['بلّغه بالواتساب', toCustomer(n)] : null);
        });
      }
    }
  });
  // someone may have booked since the last look: the hours are read again as the form opens
  const seen = $('#aPick');
  load().then(() => { draw(); if (seen.isConnected) { const at = seen.contains(document.activeElement) && document.activeElement.dataset.h; seen.innerHTML = part(); const f = at && $(`[data-h="${at}"]`, seen); if (f) f.focus({ preventScroll: true }); } }, () => {});
}

/* ================= moving around ================= */
/** Hours that were changed and not saved are not lost by a wrong tap. */
const free = async () => !edit.dirty() || (await ask('التعديل ما انحفظ. تطلع بدون حفظ؟', 'اطلع بدون حفظ', 'ارجع للتعديل') ? (edit.reset(), true) : false);
async function tab(name) {
  if (name !== S.tab && !await free()) return;
  S.tab = name; S.q = ''; S.found = null; $('#find').value = '';
  if (inDay()) { S.mode = name; try { localStorage.setItem('cc.mode', name); } catch (x) { /* not kept */ } }
  draw(); scrollTo(0, 0);
}
function goDay(key) {
  S.tab = S.mode; S.day = key; S.q = ''; S.found = null; $('#find').value = '';
  const old = S.from;
  if (key < S.from || key > L.shift(S.from, 6)) S.from = key >= today() && far(key) < 7 ? today() : key;
  draw();
  if (S.from !== old) load().then(draw, fail);
}
/** From a message on the screen to the booking itself. What was typed and not saved is asked about first. */
async function show(r) {
  if ($('#fit').open) return toast('خلّص الصورة أول، وبعدها شوف الحجز.');
  if (sh && sh.guard && sh.dirty && !await ask('التعديل ما انحفظ. تطلع بدون حفظ؟', 'اطلع بدون حفظ', 'ارجع للتعديل')) return;
  if (!await free()) return;
  if (r.type === 'course') await tab('course'); else goDay(r.day);
  openRow(r.id);
}
$('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) tab(b.dataset.tab); });
$('#again').addEventListener('click', async e => { const b = e.currentTarget; if (b.classList.contains('spin')) return; b.classList.add('spin'); try { await load(); draw(); } catch (x) { fail(x); } b.classList.remove('spin'); });
$('#out').addEventListener('click', async () => { if (CONFIG.demo) return toast('بالنسخة الحقيقية هذا الزر يطلّعك من اللوحة.'); if (await ask('تطلع من اللوحة على هذا الجهاز؟', 'اطلع', 'ابقى')) leave(); });
$('main').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const D = b.dataset;
  if (D.id) openRow(D.id);
  else if (D.day) { S.day = D.day; draw(); }
  else if (D.wk) { S.from = L.shift(S.from, +D.wk); S.day = S.from <= today() && L.shift(S.from, 6) >= today() ? today() : S.from; draw(); load().then(draw, fail); }
  else if ('day0' in D) goDay(today());
  else if ('add' in D) add({ who: D.who, at: D.at });
  else if (D.sub) { if (D.sub !== S.sub && await free()) { S.sub = D.sub; draw(); } }
  else edit.click(b);
});
let typing = 0;
$('#find').addEventListener('input', () => {
  clearTimeout(typing);
  // letters and digits only: the words go into the server's filter
  const q = L.latin($('#find').value).replace(/[^\p{L}\p{M}\d\s-]/gu, '').trim().slice(0, 40);
  if (q.length < 2) { S.q = ''; S.found = null; return draw(); }
  if (q === S.q) return;
  S.q = q; S.found = null; draw();
  typing = setTimeout(async () => {
    const num = q.replace(/[\s-]/g, ''), ors = [`name.ilike."*${q}*"`, `id.ilike."*${q.replace(/\s/g, '')}*"`];
    if (/^\d+$/.test(num)) ors.push(`phone.ilike."*${num.replace(/^964/, '')}*"`);
    try { const got = await api(`/rest/v1/cc_bookings?select=*&or=${encodeURIComponent('(' + ors.join(',') + ')')}&order=created_at.desc&limit=60`); if (S.q === q) { S.found = got || []; draw(); } } catch (x) { if (S.q === q) { S.found = []; draw(); fail(x); } }
  }, 350);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && ses && !$('#panel').hidden) load().then(draw, () => {}); });

/* ================= start ================= */
const parts = { S, $, $$, set, save, sheet, shut, oops, work, ask, toast, api, fail, today, tx, cash, tag, thousand, face, portrait, count, layer, carry, me: { get mail() { return ses ? ses.e : ''; } } };
const pics = photos(parts), edit = editors({ ...parts, pics });
icons(); touch(); still('#sheet, #fit, .desk', '#sheet .body'); soft('#sheet .body');
try { S.mode = localStorage.getItem('cc.mode') === 'table' ? 'table' : 'list'; } catch (e) { /* default */ }
S.tab = S.mode;
(async () => {
  // inside somebody else's page the panel shows nothing, so nobody can be tricked into pressing its buttons
  if (window.top !== window && !CONFIG.demo) { ses = null; $('#hold').hidden = false; document.body.className = 'wait stuck'; $('#hold').innerHTML = '<b>افتح اللوحة من رابطها مباشرة</b>'; return; }
  if (!ses) return gate();
  try { await enter(); } catch (e) {
    if (!ses) return;
    $('#hold').hidden = false; document.body.className = 'wait stuck';
    $('#hold').innerHTML = '<b>ما كدرنا نوصل للسيرفر</b>تأكد من الإنترنت وجرّب مرة ثانية.<button type="button" class="b silver tap">جرّب مرة ثانية</button>';
    $('#hold button').onclick = () => location.reload();
  }
})();
