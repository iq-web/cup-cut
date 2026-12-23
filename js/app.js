// The page: puts the salon's content on it in three languages, runs the row of barbers, the bar under the thumb, the clock, and the 3D salon behind everything.
import { speak, LANGS } from './i18n.js';
import * as L from './lib.js';
import * as store from './store.js';
import { CONFIG } from './config.js';
import { LOGO } from './logo-svg.js';
import { icon, icons } from './icons.js';
import { touch, rise, still, soft } from './touch.js';
import { booking } from './booking.js';

const root = document.documentElement, $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], { esc } = L;
const calm = root.classList.contains('calm'), wide = matchMedia('(min-width: 1000px)');
const row = $('#cards');
let room = null;

const app = {
  c: store.remembered(), say: speak(root.lang),
  async refresh() { try { const n = await store.content(); if (n && JSON.stringify(n) !== JSON.stringify(app.c)) { app.c = n; render(); book.redraw(); } } catch (e) { /* the page keeps what it has */ } },
  /** The window covers the page: the page steps back and stands still behind it. */
  hold(on) {
    // the scroll bar goes away: its width stays free, on the side it was (browsers do not agree on that side in Arabic)
    const w = innerWidth - root.clientWidth, left = root.getBoundingClientRect().left > 0;
    root.style.paddingLeft = on && w > 0 && left ? w + 'px' : ''; root.style.paddingRight = on && w > 0 && !left ? w + 'px' : '';
    if (on) $('#page').style.transformOrigin = `50% ${Math.round(scrollY + innerHeight / 2)}px`;
    root.classList.toggle('locked', on);
    clearTimeout(app.later);
    if (!room) return;
    // the salon rests while it is covered
    if (!on) room.pause(false);
    if (on) app.later = setTimeout(() => { if (room) room.pause(true); }, innerWidth < 700 ? 700 : 1900); // beside the window of a computer the wall is still in sight
  },
  ripple(x, y, p) { if (room) room.ripple(x, y, p); }
};
const book = booking(app);

/* ---------- depth: the pictures pass a little slower than the page ---------- */
const deep = new Set(), eyes = calm ? null : new IntersectionObserver(es => { es.forEach(e => (e.isIntersecting ? deep.add(e.target) : deep.delete(e.target))); drift(); }, { rootMargin: '80px 0px' });
let drifting = 0;
function depths() { if (!eyes) return; eyes.disconnect(); deep.clear(); $$('[data-deep]').forEach(e => eyes.observe(e)); }
function drift() { if (!drifting && deep.size) drifting = requestAnimationFrame(() => { drifting = 0; deep.forEach(e => { const b = e.getBoundingClientRect(); e.style.setProperty('--p', Math.max(-1, Math.min(1, (b.top + b.height / 2) / innerHeight * 2 - 1)).toFixed(3)); }); }); }
if (eyes && matchMedia('(pointer: fine)').matches) addEventListener('scroll', drift, { passive: true });

/* ---------- content ---------- */
const offers = b => (b.offers || []).map(o => ({ s: app.c.services.find(x => x.id === o.s), p: o.p })).filter(o => o.s && o.s.on !== false);
/** The barber's photo, or the tool that stands in for it. */
export const portrait = b => { const u = L.safePic(b.photo); return u ? `<img class="photo" src="${esc(u)}" alt="" loading="lazy" draggable="false">` : `<img class="tool" src="${L.tool(app.c, b)}" alt="" width="900" height="1200" loading="lazy" draggable="false">`; };

function render() {
  const { c, say } = app, { t, tx } = say, h = c.hours, team = L.activeBarbers(c).filter(b => offers(b).length), away = b => !!(b.pause && b.pause.t === 'manual'), and = say.lang === 'en' ? ', ' : '، ';
  const short = p => { const m = say.money(p); return m.n + ' ' + m.u; };
  document.title = t('doc.title');
  $('meta[name=description]').content = t('doc.desc');
  $$('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  $$('[data-aria]').forEach(e => e.setAttribute('aria-label', t(e.dataset.aria)));
  $$('#tongue [data-lang]').forEach(e => { e.textContent = LANGS[e.dataset.lang].name; e.setAttribute('aria-pressed', e.dataset.lang === say.lang); });
  pill();
  $$('[data-on=course]').forEach(e => { e.hidden = c.course.on === false; });

  // services: a press starts the booking with this one chosen
  const list = L.activeServices(c);
  $('#services').hidden = !list.length;
  $('#sList').innerHTML = list.map((s, i) => {
    const who = team.filter(b => L.priceOf(b, s.id) != null), ps = who.map(b => L.priceOf(b, s.id)), low = Math.min(...ps), price = Math.max(...ps) > low ? t('from', { p: short(low) }) : short(low);
    return `<li data-rise><button type="button" class="svc tap" data-book data-svc="${esc(s.id)}"><span class="n"><b>${esc(tx(s.name))}</b><small>${esc(who.length > 1 ? t('svc.many', { n: who.length }) : t('svc.with', { n: tx(who[0].name) }))}</small><em>${esc(price)}${icon('back', 'way')}</em></span><span class="pic" data-deep><img src="${L.toolFor(s.id, i)}" alt="" width="900" height="1200" loading="lazy" draggable="false"></span></button></li>`;
  }).join('');

  // barbers: the whole card is one button
  $('#cards').innerHTML = team.map(b => {
    const off = away(b), of = offers(b), name = tx(b.name);
    return `<li><button type="button" class="barber tap" data-book="${esc(b.id)}" ${off ? 'disabled' : ''}><span class="plate">${portrait(b)}<span class="shine"></span><span class="n"><b>${esc(name)}</b>${off ? `<small>${esc(t('team.off'))}</small>` : of.map(o => `<small><span>${esc(tx(o.s.name))}</span><em>${esc(short(o.p))}</em></small>`).join('') + `<span class="b silver">${esc(t('book.short'))}</span>`}</span></span></button></li>`;
  }).join('');
  $('#dots').innerHTML = team.map(() => '<i></i>').join('');
  // a tablet or a phone held sideways shows three cards at once: there the row starts in its middle, so no side stands empty
  if (!wide.matches && innerWidth >= 640 && !row.dataset.set) { const li = row.children[team.length >> 1], a = row.getBoundingClientRect(), b = li && li.getBoundingClientRect(); if (b && b.width) { row.dataset.set = 1; row.scrollLeft += b.left + b.width / 2 - a.left - a.width / 2; } }
  $('#cards').style.setProperty('--n', team.length);

  // course
  const k = c.course, big = say.money(k.price).long;
  $('#cTitle').textContent = tx(k.title); $('#cText').textContent = tx(k.text);
  $('#cPrice').textContent = big.n; $('#cUnit').textContent = big.u;
  $('#cFacts').innerHTML = [['day', say.months(k.months)], ['time', tx(k.hours)], ['cert', tx(k.cert)], ['more', tx(k.bonus)]].filter(x => x[1]).map(([i, x]) => `<li>${icon(i)}<span>${esc(x)}</span></li>`).join('');

  // photos of the work
  const shots = (c.gallery || []).map(L.safePic).filter(Boolean);
  $('#gallery').hidden = !shots.length;
  $('#shots').innerHTML = shots.map(u => `<li><img src="${esc(u)}" alt="" loading="lazy" draggable="false"></li>`).join('');

  // hours, how to reach the salon and each barber
  const main = c.salon.phone, map = L.safeUrl(c.salon.map), off = (h.closed || []).map(i => t('days')[i]);
  $('#vHours').textContent = t('visit.hours', { a: say.hour(h.open).full, b: say.hour(h.close).full });
  $('#vOff').hidden = !off.length; $('#vOff').textContent = off.length ? t('visit.off', { d: off.join(and) }) : '';
  $('#vWhere').hidden = !tx(c.salon.address); $('#vWhere').textContent = tx(c.salon.address);
  $('#vLinks').innerHTML = `<a class="b ink tap" href="tel:+964${esc(main.slice(1))}">${icon('tel')}${t('visit.call')}</a><a class="b ink tap" href="${esc(L.waLink(main))}" target="_blank" rel="noopener">${icon('wa')}${t('visit.wa')}</a>${map ? `<a class="b white tap" href="${esc(map)}" target="_blank" rel="noopener">${icon('pin')}${t('visit.map')}</a>` : ''}`;
  $('#fTeam').innerHTML = team.filter(b => b.phone).map(b => `<li><a class="tap" href="tel:+964${esc(b.phone.slice(1))}"><b>${esc(tx(b.name))}</b><bdi dir="ltr">${esc(L.showPhone(b.phone))}</bdi>${icon('tel')}</a><a class="key tap" href="${esc(L.waLink(b.phone))}" target="_blank" rel="noopener" aria-label="${esc(t('visit.wa') + and + tx(b.name))}">${icon('wa')}</a></li>`).join('');
  tick(true);

  // footer
  const social = { instagram: ['Instagram', 'https://instagram.com/'], tiktok: ['TikTok', 'https://www.tiktok.com/@'], facebook: ['Facebook', 'https://facebook.com/'], snapchat: ['Snapchat', 'https://www.snapchat.com/add/'] };
  const links = Object.entries(social).map(([key, [n, base]]) => { const v = String(c.salon[key] || '').trim(); return v && [key, n, L.safeUrl(v) || (/^@?[\w.-]+$/.test(v) ? base + v.replace(/^@/, '') : '')]; }).filter(x => x && x[2]);
  facts(main, h, team, links.map(x => x[2]));
  $('#fSocial').hidden = !links.length;
  $('#fSocial').innerHTML = links.map(([key, n, u]) => `<li><a class="key tap" href="${esc(u)}" target="_blank" rel="noopener" aria-label="${n}">${icon(key)}</a></li>`).join('');
  $('#demo').hidden = !CONFIG.demo;
  turn(); rise($('#page')); depths();
}

/** What search engines read about the salon, kept in step with the panel. What the page brought along stays (its own address, from checks/publish.mjs). */
function facts(tel, h, team, links) {
  const prices = team.flatMap(b => offers(b).map(o => o.p)), n = v => v.toLocaleString('en-US'), at = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), names = speak('en').t('days');
  $('#facts').textContent = JSON.stringify({ ...JSON.parse($('#facts').textContent), telephone: '+964' + tel.slice(1), priceRange: prices.length ? `${n(Math.min(...prices))} - ${n(Math.max(...prices))} IQD` : undefined, currenciesAccepted: 'IQD', hasMap: L.safeUrl(app.c.salon.map) || undefined, sameAs: links.length ? links : undefined, address: { '@type': 'PostalAddress', addressCountry: 'IQ', streetAddress: app.say.tx(app.c.salon.address) || undefined },
    openingHoursSpecification: { '@type': 'OpeningHoursSpecification', dayOfWeek: names.filter((_, i) => !(h.closed || []).includes(i)), opens: at(h.open), closes: h.close === 1440 ? '23:59' : at(h.close) } });
}

/* ---------- the row of barbers: cards turn in 3D as they pass ---------- */
let turning = 0;
function turn() {
  turning = 0;
  const r = row.getBoundingClientRect(), mid = r.left + r.width / 2, dots = $('#dots').children;
  let best = 0, near = 9;
  [...row.children].forEach((li, i) => {
    const b = li.getBoundingClientRect(), q = b.width ? (b.left + b.width / 2 - mid) / b.width : 0, k = Math.abs(q) < .015 ? 0 : q, a = Math.abs(k);
    li.style.setProperty('--k', Math.max(-2.5, Math.min(2.5, k)).toFixed(3)); li.style.setProperty('--a', Math.min(2.5, a).toFixed(3)); li.style.zIndex = 9 - Math.round(a * 2);
    if (a < near) { near = a; best = i; }
  });
  [...dots].forEach((d, i) => d.classList.toggle('on', i === best));
}
const later = () => { if (!turning) turning = requestAnimationFrame(turn); };
row.addEventListener('scroll', later, { passive: true });
addEventListener('resize', later);

/* ---------- language ---------- */
/** The bright pill lies under the language that is on, and slides over to the next one. */
function pill() { const e = $('#tongue [aria-pressed=true]'), p = $('#pill'); if (!e) return; p.style.width = e.offsetWidth + 'px'; p.style.transform = `translateX(${e.offsetLeft}px)`; }
addEventListener('resize', pill); if (document.fonts) document.fonts.ready.then(pill);
function speakIn(lang) {
  if (lang === app.say.lang || !LANGS[lang]) return;
  try { localStorage.setItem('cc.lang', lang); } catch (e) { /* private mode */ }
  const swap = () => {
    app.say = speak(lang); root.lang = lang; root.dir = app.say.dir;
    render();
    if (room) room.move();
    if (root.classList.contains('flat')) place();
    root.classList.remove('swap');
  };
  if (calm) return swap();
  root.classList.add('swap');
  setTimeout(swap, 170);
}

/* ---------- the clock: hands, open or closed ---------- */
const clock = $('#clock');
let lastMin = -1;
function tick(force) {
  const n = L.now(), m = n.mins + n.sec / 60, hand = (s, v) => $(s, clock).style.setProperty('--r', v + 'deg');
  hand('.h', m / 2); hand('.m', m * 6); hand('.s', n.sec * 6);
  if (!force && n.mins === lastMin) return;
  lastMin = n.mins;
  const { t, hour } = app.say, h = app.c.hours, s = L.openState(h, n), open = hour(h.open).full, close = hour(h.close).full;
  const day = s.next ? (s.inDays < 2 ? app.say.day(s.next, s.inDays).toLowerCase() : app.say.dayName(s.next)) : '';
  clock.classList.toggle('shut', !s.open); $('#hState').classList.toggle('on', s.open);
  clock.setAttribute('aria-label', t('visit.clock', { t: app.say.clock(n.mins) }));
  $('#vState').textContent = t(s.open ? 'visit.open' : 'visit.shut');
  $('#vNext').textContent = s.open ? t('visit.until', { t: close }) : s.next ? t('visit.from', { d: day, t: open }) : '';
  $('#hState b').textContent = $('#vState').textContent; $('#hState span').textContent = s.open ? t('hero.until', { t: close }) : s.next ? t('hero.from', { d: day, t: open }) : '';
}
setInterval(tick, 1000);

/* ---------- presses ---------- */
document.addEventListener('click', e => {
  const l = e.target.closest('[data-lang]'), b = e.target.closest('[data-book], [data-join]'), a = e.target.closest('a[href^="#"]');
  if (l) return speakIn(l.dataset.lang);
  if (a) return to(a, e);
  if (!b) return;
  // on a phone a press on a card at the side first brings it to the middle
  const li = b.closest('#cards li');
  if (li && !wide.matches && +li.style.getPropertyValue('--a') > .6 && e.detail) return li.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
  if ('join' in b.dataset) book.join({ from: b }); else book.open({ who: b.dataset.book, s: b.dataset.svc, from: b });
});
row.addEventListener('focusin', e => { const li = e.target.closest('li'); if (li && !wide.matches && e.target.matches(':focus-visible')) li.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }); });
// a long press on a link or a picture opens no menu and drags nothing: only fields react to it
document.addEventListener('contextmenu', e => { if (matchMedia('(pointer: coarse)').matches && !e.target.closest('input, textarea')) e.preventDefault(); });

/* ---------- the bar under the thumb: where one is on the page, and one press to every part of it ---------- */
const asked = { id: '', until: 0 }; let mark = () => {}; // the part that was asked for in the bar: it stays marked there until the visitor goes on by himself
/** Goes to a part of the page without filling the phone's back button with places. */
function to(a, e) {
  const part = document.getElementById(a.hash.slice(1));
  if (!part) return;
  e.preventDefault(); part.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  part.tabIndex = -1; part.focus({ preventScroll: true });
  asked.id = part.id; asked.until = performance.now() + 1500; mark();
}
{
  const ways = $$('#dock a, #bar nav a'), mid = new Set();
  let end = false;
  const fresh = () => { if (performance.now() > asked.until) asked.id = ''; mark(); };
  mark = () => { const now = asked.id || (end ? 'visit' : [...mid].pop()); ways.forEach(a => { if (a.hash.slice(1) === now) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); };
  const o = new IntersectionObserver(es => { es.forEach(e => (e.isIntersecting ? mid.add(e.target.id) : mid.delete(e.target.id))); fresh(); }, { rootMargin: '-46% 0px -53% 0px' });
  new IntersectionObserver(es => { end = es.at(-1).isIntersecting && es.at(-1).intersectionRatio > .96; fresh(); }, { threshold: [0, .97] }).observe($('footer')); // the last part never reaches the middle of a tall screen
  ['services', 'team', 'course', 'visit'].forEach(id => o.observe(document.getElementById(id)));
  // on a phone the closed bar with the small logo comes when the large sign has left the screen, on a computer the bar closes as soon as the sign reaches it
  let top = null;
  const watch = () => { if (top) top.disconnect(); top = new IntersectionObserver(es => root.classList.toggle('past', wide.matches ? es.at(-1).intersectionRatio < .98 : !es.at(-1).isIntersecting), { rootMargin: '-64px 0px 0px 0px', threshold: wide.matches ? .98 : 0 }); top.observe($('#slot')); };
  watch(); if (wide.addEventListener) wide.addEventListener('change', watch); // a tablet that is turned
  $('#bar').addEventListener('focusin', e => { if (!wide.matches && !root.classList.contains('past') && scrollY && e.target.matches(':focus-visible')) scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); });
}

/* ---------- the logo at the end of the page, where the C still bites ---------- */
$('#big .logo').innerHTML = `<path class="j up" d="${LOGO.up1}"/><path class="j low" d="${LOGO.low1}"/><path class="j up" d="${LOGO.up2}"/><path class="j low" d="${LOGO.low2}"/><path fill-rule="evenodd" d="${LOGO.rest}"/>`;
{
  const big = $('#big'); let busy = false;
  const bite = async () => { if (busy || calm) return; busy = true; for (const ms of [170, 130, 170, 60]) { big.classList.toggle('snip'); await new Promise(ok => setTimeout(ok, ms)); } busy = false; };
  big.addEventListener('click', bite); big.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') bite(); });
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); setTimeout(bite, 350); } }, { threshold: .8 }).observe(big);
}

/* ---------- start ---------- */
icons(); touch(); still('#book, .sheet, .stage', '.step'); soft('.step');
render();
app.refresh();
// a page left open since yesterday reads the prices and hours again as soon as it is looked at
let read = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - read > 3e5) { read = Date.now(); app.refresh(); } });
book.week(); // booked hours are known before anybody asks for them
book.resume(); // back from WhatsApp on a phone that had thrown the page away
if (location.hash.length > 1) { const e = document.getElementById(location.hash.slice(1)); if (e) requestAnimationFrame(() => e.scrollIntoView({ behavior: 'auto' })); }

const over = () => { clearTimeout(window.ccLate); root.classList.remove('opening', 'go'); try { sessionStorage.setItem('cc.seen', '1'); } catch (e) { /* private mode */ } };
/** The rods of the painted wall line up with the ones in the still picture. */
function place() { const b = $('#slot').getBoundingClientRect(); root.style.setProperty('--mx', b.left + b.width / 2 + 'px'); }
// no 3D here, or too slow for it: the same page with a sharp still picture
const flat = () => { const cut = root.classList.contains('opening') && !root.classList.contains('go'); over(); root.classList.remove('live'); if (cut) root.classList.add('settle'); root.classList.add('flat'); room = null; place(); addEventListener('resize', place); };
(async () => {
  const net = navigator.connection || {};
  if (calm || net.saveData || /(^|-)2g$/.test(net.effectiveType || '')) return flat();
  try {
    const { scene } = await import('./scene.js');
    await (document.fonts ? Promise.race([Promise.all([document.fonts.load('700 28px Messiri', 'قصّتك'), document.fonts.load('400 15px Messiri', 'اختار')]), new Promise(ok => setTimeout(ok, 600))]) : 0);
    const play = root.classList.contains('opening') && window.ccLate !== 0 && scrollY < 4;
    clearTimeout(window.ccLate);
    if (!play) over();
    room = scene({ canvas: $('#room'), wall: $('#wall'), slot: $('#slot'), say: $('#say'), play, on: { site: () => root.classList.add('go'), done: () => setTimeout(over, play ? 700 : 0), lost: flat } });
    root.classList.add('live');
    if (play) ['wheel', 'touchmove', 'keydown'].forEach(k => addEventListener(k, skip, { passive: true }));
  } catch (e) { console.warn('no 3D:', e.message); flat(); }
})();
function skip(e) {
  if (e && e.type === 'keydown' && !['Escape', ' ', 'Enter', 'ArrowDown', 'PageDown', 'End'].includes(e.key)) return;
  if (room) room.skip();
  ['wheel', 'touchmove', 'keydown'].forEach(k => removeEventListener(k, skip));
}
$('#skip').onclick = () => skip();

export { app, book }; // for the preview copy and the checks
