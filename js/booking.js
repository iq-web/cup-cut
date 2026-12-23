// The booking window. Service -> barber -> day and time -> name and number -> review -> WhatsApp, like the salon owner's other site.
// Nothing counts before it went out by WhatsApp, and the window says so at every step: the steps lead to WhatsApp's sign, the review explains
// it, whoever leaves early is asked, and whoever comes back from WhatsApp is asked whether the message was sent. Only then it says "booked".
// Pressed from a barber's card the barber is set; pressed from a service the service is set; a service that one barber does alone asks for no barber.
// The course sign-up uses the same window: name and number -> WhatsApp.
// A step is drawn once; after that only the states of its buttons change, so a press is never lost to a redraw.
import * as L from './lib.js';
import * as store from './store.js';
import { speak } from './i18n.js';
import { CONFIG } from './config.js';
import { LOGO } from './logo-svg.js';
import { icon } from './icons.js';

const { esc } = L, EASE = 'cubic-bezier(.22,1,.36,1)', calm = matchMedia('(prefers-reduced-motion: reduce)').matches, ar = speak('ar'), AUTO = 280, WAIT = 'cc.wait'; // AUTO: ms between choosing and moving on
const mark = `<svg class="logo" viewBox="90 -165 1610 330" role="img" aria-label="CUP CUT"><path d="${LOGO.up1}"/><path d="${LOGO.low1}"/><path d="${LOGO.up2}"/><path d="${LOGO.low2}"/><path fill-rule="evenodd" d="${LOGO.rest}"/></svg>`;
/** A small picture of the barber, or of the tool that stands in for it. */
const face = (c, b) => { const u = b && L.safePic(b.photo); return `<span class="av ${u ? 'photo' : ''}">${b ? `<img src="${esc(u || L.tool(c, b))}" alt="" draggable="false">` : icon('team')}</span>`; };

/* ---------- who the visitor is, remembered on this phone only ---------- */
export const me = {
  get() { try { return JSON.parse(localStorage.getItem('cc.me')) || {}; } catch (e) { return {}; } },
  set(v) { try { if (!CONFIG.demo) localStorage.setItem('cc.me', JSON.stringify(v)); } catch (e) { /* private mode */ } }
};

/* ---------- the message the barber gets, always in Arabic ---------- */
export function message(c, r) {
  const b = c.barbers.find(x => x.id === r.barber), s = c.services.find(x => x.id === r.service) || {}, row = (k, v) => v && `• ${k}: ${v}`;
  return (r.type === 'course'
    ? [`مرحبًا CUP CUT، أريد أسجّل بدورة الحلاقة${r.id ? '، رقم الطلب ' + r.id : ''}:`, '', row('الاسم', r.name), row('الموبايل', r.phone), '', 'السعر: ' + ar.money(c.course.price).full]
    : [`مرحبًا CUP CUT، أريد أثبّت حجزي${r.id ? ' رقم ' + r.id : ''}:`, '', row('الخدمة', ar.tx(s.name)), row(ar.t(L.withKey(r.service)), b ? ar.tx(b.name) : 'أول حلاق فارغ'), row('اليوم', ar.dayName(r.day) + ' ' + ar.date(r.day)), row('الوقت', ar.hour(r.at).full), row('الاسم', r.name), row('الموبايل', r.phone), row('ملاحظة', r.note), '', 'السعر: ' + ar.money(r.total).full]
  ).filter(x => x === '' || x).join('\n');
}

/** Saves a request and says what happened: { ok, id, barber, total, offline } or { bad: 'slot_taken' } */
export async function save(p) {
  for (let i = 0; i < 2; i++) {
    const id = L.code();
    try { return { ok: true, ...(await store.book({ ...p, id })) }; } catch (e) {
      if (e.server && e.message === 'code_used') continue;
      if (e.server && e.status < 500 && !['too_busy'].includes(e.message) && /^[a-z_]+$/.test(e.message)) return { bad: e.message };
      return { ok: true, offline: true, id: '' };
    }
  }
  return { ok: true, offline: true, id: '' };
}

/** Arabic digits typed in a phone field become 0-9 at once, so the number reads in the right order. */
function digits(e) { if (e.type !== 'tel' || L.latin(e.value) === e.value) return; const at = e.selectionStart; e.value = L.latin(e.value); try { e.setSelectionRange(at, at); } catch (x) { /* some browsers refuse on tel */ } }

export function booking(app) {
  const d = document.getElementById('book'), q = s => d.querySelector(s), qa = s => [...d.querySelectorAll(s)];
  // the phone's back button walks back through the steps. Not inside a frame: there it would move the page around us.
  const trail = !CONFIG.demo && window.top === window;
  let S = null, kept = null, origin = null, pushed = false, timer = 0, auto = 0, soonAsk = 0, drawn = 0, busy = false, taken = { rows: [], at: 0, ask: null };
  const t = (k, v) => app.say.t(k, v), tx = v => app.say.tx(v);
  const barber = id => app.c.barbers.find(b => b.id === id), service = id => app.c.services.find(s => s.id === id), away = b => !!(b && b.pause && b.pause.t === 'manual');
  /** Who does this service. */
  const able = s => L.activeBarbers(app.c).filter(b => L.priceOf(b, s) != null), here = b => !!b && b.on !== false && !away(b);
  const alone = s => able(s).length === 1;
  const steps = () => (S.kind === 'course' ? ['join'] : ['svc', ...(S.fix || (S.s && alone(S.s)) ? [] : ['bar']), 'time', 'info', 'rev']);
  const ENDS = ['wa', 'ask', 'done']; // after the last step: open WhatsApp, "did you send it?", booked

  /* ---------- hours that are already booked ---------- */
  function week(force) {
    if (taken.ask) return force ? taken.ask.then(() => week(true)) : taken.ask; // one that is already on its way may be too old
    if (!force && taken.at && Date.now() - taken.at < 2e4) return Promise.resolve();
    return taken.ask = store.week().then(r => { taken.rows = r || []; }, () => { /* the server checks again when the booking is sent */ }).then(() => { taken.at = Date.now(); taken.ask = null; paint(); });
  }
  /** past | off | taken | free. A time that starts within ten minutes is already too late. */
  const state = (day, m) => { const n = L.now(); return L.slotState(app.c, S.who, S.s, day, m, taken.rows, { ...n, mins: n.mins + 10 }); };
  const free = day => L.slots(app.c.hours).some(m => state(day, m) === 'free');
  /** The next seven days; today only while a time is left in it. */
  const days = () => L.days(app.c.hours).filter(x => L.slots(app.c.hours).some(m => state(x.key, m) !== 'past'));

  /* ---------- pieces ---------- */
  const short = p => { const m = app.say.money(p); return m.n + ' ' + m.u; };
  const cost = () => { if (S.res && S.res.total) return S.res.total; if (S.kind === 'course') return app.c.course.price; if (!S.s) return null; const b = barber(S.who || S.fix), p = b && L.priceOf(b, S.s); return p != null ? p : L.priceOf(L.anyPool(app.c, S.s)[0] || {}, S.s); };
  const who = id => esc(barber(id) ? tx(barber(id).name) : t('bk.any')), what = () => esc(tx((service(S.s) || {}).name));
  const inDays = key => Math.round((Date.parse(key) - Date.parse(L.now().key)) / L.DAY), dayText = key => { const i = inDays(key), n = app.say.dayName(key); return (i === 0 || i === 1 ? app.say.day(key, i) + (app.say.lang === 'en' ? ', ' : '، ') : '') + n + ' ' + app.say.date(key); };
  const opt = (data, pic, name, sub, price, more = '') => `<li><button type="button" class="pick tap" ${data} ${more}>${pic}<span class="n"><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${price ? `<em>${esc(price)}</em>` : ''}<span class="dot">${icon('ok')}</span></button></li>`;
  const field = (id, name, label, more) => `<div><label for="${id}"><span>${label}</span><input id="${id}" name="${name}" ${more} aria-describedby="${id}E"></label><p class="err" id="${id}E" role="alert"></p></div>`;
  const fields = () => field('bkName', 'name', t('bk.name'), `autocomplete="name" maxlength="60" enterkeyhint="next" value="${esc(S.name)}"`) + field('bkPhone', 'phone', t('bk.phone'), `type="tel" inputmode="tel" autocomplete="tel" maxlength="20" dir="ltr" placeholder="07XX XXX XXXX" enterkeyhint="${S.kind === 'course' ? 'send' : 'next'}" value="${esc(S.phone)}"`);
  const rows = (r, cls = '') => `<dl class="${cls}">${r.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

  /* ---------- the steps ---------- */
  const TITLE = { svc: 'bk.svc', bar: 'bk.who', time: 'bk.when', info: 'bk.info', rev: 'bk.rev' };
  const VIEW = {
    svc: () => {
      const b = barber(S.fix), list = L.activeServices(app.c).filter(s => !b || L.priceOf(b, s.id) != null);
      return (b ? `<div class="fix">${face(app.c, b)}<b>${t('bk.fix', { n: esc(tx(b.name)) })}</b><button type="button" class="link" data-act="free">${t('bk.change')}</button></div>` : '')
        + `<ul class="picks">${list.map((s, i) => {
          const w = able(s.id), low = Math.min(...w.map(x => L.priceOf(x, s.id))), dear = w.some(x => L.priceOf(x, s.id) > low);
          return opt(`data-svc="${esc(s.id)}"`, `<span class="av"><img src="${L.toolFor(s.id, i)}" alt="" draggable="false"></span>`, tx(s.name), b ? '' : w.length > 1 ? t('svc.many', { n: w.length }) : t('svc.with', { n: tx(w[0].name) }), b ? short(L.priceOf(b, s.id)) : dear ? t('from', { p: short(low) }) : short(low));
        }).join('')}</ul>`;
    },
    bar: () => {
      const pool = L.anyPool(app.c, S.s).filter(here);
      return `<ul class="picks">${pool.length > 1 ? opt('data-who="any"', face(), t('bk.any'), t('bk.any.sub'), short(L.priceOf(pool[0], S.s))) : ''}${able(S.s).map(b => opt(`data-who="${esc(b.id)}"`, face(app.c, b), tx(b.name), away(b) ? t('team.off') : '', short(L.priceOf(b, S.s)), away(b) ? 'disabled' : '')).join('')}</ul>`;
    },
    time: () => `<div class="part"><h3>${icon('day')}<span>${t('bk.day')}</span></h3><div class="days" role="group" aria-label="${t('bk.day')}">${days().map(x => `<button type="button" class="pick tap" data-day="${x.key}"><small>${esc(x.i === 0 ? t('bk.today') : x.i === 1 ? t('bk.tomorrow') : app.say.date(x.key))}</small><b>${esc(app.say.dayName(x.key))}</b></button>`).join('')}</div></div>
      <div class="part"><h3>${icon('time')}<span>${t('bk.hour')}</span></h3><p class="say" id="bkSay" role="status"></p>
      <div class="hours" role="group" aria-label="${t('bk.hour')}">${L.slots(app.c.hours).map(m => { const h = app.say.slot(m); return `<button type="button" class="pick tap" data-at="${m}" aria-label="${esc(`${h.n} ${h.p} (${app.say.hour(m).full})`)}"><b>${h.n}</b> <small>${h.p}</small></button>`; }).join('')}</div></div>`,
    info: () => `<form id="bkForm" novalidate>${fields()}<label for="bkNote"><span>${t('bk.note')}</span><textarea id="bkNote" name="note" maxlength="300" rows="2" placeholder="${esc(t('bk.note.' + (['cut', 'skin'].includes(S.s) ? S.s : 'any')))}">${esc(S.note)}</textarea></label></form>`,
    rev: () => `<div class="must"><p>${icon('wa')}<b>${t('bk.wa.t')}</b></p>
        <ol>${[['press', 1], ['wa', 2], ['send', 3]].map(([i, n]) => `<li><span><b>${n}</b>${icon(i, i)}</span>${t('bk.wa.' + n)}</li>`).join('')}</ol><p>${icon('warn')}<span>${t('bk.wa.4')}</span></p></div>`
      + rows([[t('row.service'), what()], [t(L.withKey(S.s)), who(S.who)], [t('row.day'), esc(dayText(S.day))], [t('row.time'), esc(app.say.hour(S.at).full)], [t('row.name'), esc(S.name.trim())], [t('row.phone'), `<bdi dir="ltr">${esc(L.showPhone(L.phone(S.phone)))}</bdi>`], ...(S.note.trim() ? [[t('row.note'), esc(S.note.trim())]] : []), [t('row.price'), esc(app.say.money(cost()).full)], [t('bk.state'), `<span class="mk">${icon('wait')}${t('bk.not')}</span>`]], 'two'),
    join: () => `<p class="lead">${t('crs.info')}</p><div id="cert" class="tilt"><div class="paper">${mark}<p class="word">${t('cert.word')}</p><p class="who1" id="certName"></p><p>${t('cert.end')}</p></div></div><form id="bkForm" novalidate>${fields()}</form>`,
    // saved, and WhatsApp opens: the one thing left to do there is shown as it looks there
    wa: () => { const course = S.kind === 'course'; return `<div class="end">${sign('wa', true)}<p class="chip">${t('bk.left')}</p><h2 id="bkTitle" tabindex="-1">${t('bk.done')}</h2><p>${t(course ? (S.res.offline ? 'crs.off.sub' : 'crs.done.sub') : S.res.offline ? 'bk.off.sub' : 'bk.done.sub')}</p>
        <a class="typed" ${link()} tabindex="-1" aria-hidden="true"><span dir="rtl">${esc(message(app.c, { ...S.sent, id: '' }).split('\n')[0].replace(/:$/, ''))}</span><i>${icon('send', 'send')}</i></a>
        <a class="b silver tap big" id="bkWa" ${link()}>${icon('wa')}<span>${t('bk.open.wa')}</span></a>${CONFIG.demo ? `<p class="note">${t('demo.wa')}</p>` : ''}</div>`; },
    ask: () => `<div class="end">${sign('send')}<h2 id="bkTitle" tabindex="-1">${t('bk.ask')}</h2><p>${t(S.kind === 'course' ? 'crs.ask.sub' : 'bk.ask.sub')}</p>
        <button type="button" class="b silver tap big" id="bkYes" data-act="sent">${icon('ok')}<span>${t('bk.ask.y')}</span></button><a class="b dark tap" id="bkWa" ${link()}>${icon('wa')}<span>${t('bk.ask.n')}</span></a></div>`,
    done: () => {
      const c = S.kind === 'course', off = !c && S.res.offline, r = [], day = c ? '' : dayText(S.day), hour = c ? '' : app.say.hour(S.at).full;
      if (S.res.id) r.push([t(c ? 'crs.code' : 'bk.code'), `<bdi dir="ltr">${esc(S.res.id)}</bdi>`]);
      if (c) r.push([t('row.name'), esc(S.name.trim())]); else r.push([t('row.service'), what()], [t(L.withKey(S.s)), who(S.res.barber || S.who)], [t('row.time'), `${esc(day)}<br>${esc(hour)}`]);
      r.push([t('row.price'), esc(app.say.money(cost()).full)]); if (!c && !off) r.push([t('bk.state'), `<span class="mk">${icon('ok')}${t('bk.yes')}</span>`]);
      return `<div class="end"><span class="tick">${icon('ok')}</span><h2 id="bkTitle" tabindex="-1">${t(off ? 'bk.fin.off' : c ? 'crs.fin' : 'bk.fin')}</h2><p>${c ? t('crs.fin.sub') : off ? t('bk.fin.osub') : t('bk.fin.sub', { d: esc(day), t: esc(hour) })}</p>
        <div class="ticket tilt"><div class="stub">${mark}</div>${rows(r)}<span class="gleam"></span></div>
        ${CONFIG.demo ? `<p class="note">${t('demo')}</p>` : ''}<button type="button" class="b silver tap" id="bkOk" data-act="close">${t('bk.ok')}</button></div>`;
    }
  };
  const link = () => `href="${esc(S.url)}" target="_blank" rel="noopener" data-act="wa"`, sign = (i, live) => `<span class="sign ${live ? 'live' : ''}">${icon(i, i)}</span>`;

  /** The frame of the window: drawn once, then only its words change. */
  function frame() {
    d.innerHTML = `<div class="dim"></div><div class="sheet"><i class="grab"></i>
      <header><div><p id="bkStep"></p><h2 id="bkHead" tabindex="-1"></h2></div><button type="button" class="key tap" data-act="close" aria-label="${t('bk.close')}">${icon('x')}</button></header>
      <div class="bars" aria-hidden="true"></div><p class="goal" id="bkGoal"></p><p class="flash" id="bkFlash" role="alert" hidden></p><div class="stage"></div>
      <footer><p class="hint" id="bkHint" aria-live="polite"></p><button type="button" class="key tap" data-act="back" aria-label="${t('bk.back')}">${icon('back', 'way flip')}</button><p class="total"><small>${t('bk.total')}</small><b id="bkSum" aria-live="polite"></b></p><button type="button" class="b tap" data-act="next" id="bkGo">${icon('wa')}<span></span></button></footer><div class="leave" hidden></div></div>`;
  }
  function flash(text) { S.flash = text || ''; const f = q('#bkFlash'); f.hidden = !text; f.textContent = text || ''; if (text && !calm) f.animate([{ transform: 'translateY(-10px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: EASE }); }
  /** Is the step answered? Until then its button stays dark. */
  const ready = () => ({ svc: !!S.s, bar: !!S.who, time: !!S.day && S.at != null }[S.view] ?? true);
  function words() {
    const list = steps(), n = list.indexOf(S.view), end = ENDS.includes(S.view), course = S.kind === 'course', p = cost(), sheet = q('.sheet');
    sheet.classList.toggle('over', end); sheet.classList.toggle('fin', S.view === 'done'); d.setAttribute('aria-labelledby', end ? 'bkTitle' : 'bkHead');
    if (end) return;
    q('#bkStep').textContent = course ? '' : t('bk.step', { n: n + 1, m: list.length });
    q('#bkHead').textContent = course ? tx(app.c.course.title) : t(TITLE[S.view]);
    const bars = q('.bars'); if (bars.children.length !== list.length + 1) bars.innerHTML = list.map(() => '<i></i>').join('') + `<b>${icon('wa')}</b>`;
    [...bars.children].forEach((b, i) => b.classList.toggle('on', i < list.length ? i <= n : S.view === 'rev')); bars.hidden = course;
    const goal = q('#bkGoal'); goal.hidden = S.view === 'rev'; goal.innerHTML = course ? `${icon('wa')}<span>${t('crs.must')}</span>` : t('bk.last'); goal.classList.toggle('solo', course);
    q('[data-act=back]').classList.toggle('gone', n < 1);
    // the barbers do not all cost the same: until one is chosen the price is "from"
    const all = !course && S.s && !S.who ? able(S.s).filter(here).map(b => L.priceOf(b, S.s)) : [], low = Math.min(...all);
    q('#bkSum').textContent = Math.max(...all) > low ? t('from', { p: short(low) }) : p == null ? '—' : app.say.money(p).full;
    const go = q('#bkGo'), last = S.view === 'rev' || course; go.classList.toggle('last', last); go.classList.toggle('silver', ready()); go.classList.toggle('dark', !ready()); go.lastElementChild.textContent = t(last ? (course ? 'crs.send' : 'bk.send') : 'bk.next');
    q('footer .total').hidden = S.view === 'rev';
    // the line above the button: what is chosen, and at the end that the button must be pressed
    const h = q('#bkHint'), text = S.view === 'rev' ? t('bk.press') : S.view === 'time' && ready() ? t('bk.mine', { d: dayText(S.day), t: app.say.hour(S.at).full }) : ''; h.classList.toggle('press', S.view === 'rev'); h.hidden = !['time', 'rev'].includes(S.view);
    if (h.textContent !== text) h.innerHTML = text && (S.view === 'rev' ? `<span>${esc(text)}</span>` + icon('down') : icon('ok') + `<span>${esc(text)}</span>`);
  }
  /** way: 1 forward, -1 back, 0 the same step again. The new step slides in a little from its side, that is all. */
  function draw(way = 0, note = '') {
    const stage = q('.stage'), first = !stage.firstChild, p = document.createElement('div'), x = way * (app.say.dir === 'rtl' ? -1 : 1);
    p.className = 'step s-' + S.view; p.innerHTML = `<div class="in3">${VIEW[S.view]()}</div>`;
    stage.textContent = ''; stage.append(p); drawn = way ? performance.now() : 0;
    if (way && !first && !calm) p.animate([{ transform: `translateX(${28 * x}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 440, easing: EASE });
    flash(note); words(); paint(); paper();
    if (S.view === 'time') { const e = q('[data-day][aria-pressed=true]'), r = q('.days'); if (e) r.scrollLeft += e.getBoundingClientRect().left + e.offsetWidth / 2 - r.getBoundingClientRect().left - r.offsetWidth / 2; }
    (q('#bkTitle') || q('#bkHead')).focus({ preventScroll: true });
  }
  function go(view, note) {
    clearTimeout(auto); read();
    const list = steps(), a = list.indexOf(S.view), b = list.indexOf(view);
    S.view = view;
    draw(ENDS.includes(view) || b > a ? 1 : -1, note);
    if (view === 'time') week();
  }

  /** What is chosen, free or gone. Only what changed is touched. */
  function paint() {
    if (!S) return;
    const put = (e, text) => { if (e && e.textContent !== text) e.textContent = text; }, on = (e, v) => { if (e.getAttribute('aria-pressed') !== String(v)) e.setAttribute('aria-pressed', v); }, live = q('.step');
    if (!live) return;
    live.querySelectorAll('[data-svc]').forEach(e => on(e, e.dataset.svc === S.s));
    live.querySelectorAll('[data-who]').forEach(e => on(e, e.dataset.who === S.who));
    if (S.view !== 'time') return;
    const wait = !taken.at, list = days(), b = barber(S.who), h = app.c.hours, off = b && S.day && L.pausedOn(b, S.day);
    if (!wait && S.at != null && state(S.day, S.at) !== 'free') { flash(t(state(S.day, S.at) === 'taken' ? 'err.slot_taken' : 'err.past')); S.at = null; }
    if (!list.some(x => x.key === S.day) || (!wait && !S.mine && !free(S.day))) S.day = ((wait ? null : list.find(x => free(x.key))) || list[0] || { key: null }).key;
    live.querySelectorAll('[data-day]').forEach(e => { e.hidden = !list.some(x => x.key === e.dataset.day); on(e, e.dataset.day === S.day); });
    let left = 0;
    live.querySelectorAll('[data-at]').forEach(e => {
      const m = +e.dataset.at, s = S.day ? state(S.day, m) : 'off';
      e.disabled = s !== 'free'; e.classList.toggle('taken', s === 'taken'); e.classList.toggle('wait', wait); on(e, m === S.at); e.title = s === 'taken' ? t('bk.taken') : '';
      if (s === 'free') left++;
    });
    const own = b && (b.from != null || b.to != null);
    live.classList.toggle('shut', !left && !wait);
    put(live.querySelector('#bkSay'), wait ? t('bk.wait') : S.day && b && L.pausedOn(b, S.day) ? t('bk.away', { n: tx(b.name) }) : !left ? t('bk.none') : own ? t('bk.own', { n: tx(b.name), a: app.say.hour(b.from ?? h.open).full, b: app.say.hour(b.to ?? h.close).full }) : t(h.step === 60 ? 'bk.each.h' : 'bk.each', { m: h.step }));
    words();
  }
  /** The certificate shows the name while it is typed. */
  function paper() { const e = q('#certName'); if (!e) return; const v = q('#bkName').value.trim(); e.textContent = v || t('cert.name'); e.classList.toggle('empty', !v); }
  const read = () => { const f = q('.step #bkForm'); if (!f || !S) return; const e = f.elements; S.name = e.name.value; S.phone = e.phone.value; if (e.note) S.note = e.note.value; };
  const wrong = (id, text) => { const e = q('.step #' + id); if (!e) return; e.closest('label').classList.toggle('bad', !!text); e.setAttribute('aria-invalid', !!text); q('#' + id + 'E').textContent = text; };

  /* ---------- on to the next step ---------- */
  /** Name and number are right? Marks what is not. */
  function filled() {
    read();
    const name = S.name.trim().replace(/\s+/g, ' ').length > 1, phone = !!L.phone(S.phone);
    wrong('bkName', name ? '' : t('err.name')); wrong('bkPhone', phone ? '' : t('err.phone'));
    if (!name || !phone) q(name ? '#bkPhone' : '#bkName').focus();
    return name && phone;
  }
  function missing(text, e) {
    flash(text);
    if (e && !calm) e.animate([0, 9, -7, 5, -3, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 420 });
  }
  function next() {
    if (busy || !S) return;
    clearTimeout(auto);
    const v = S.view, list = steps(), after = list[list.indexOf(v) + 1];
    if (v === 'svc' && !S.s) return missing(t('err.svc'), q('.picks'));
    if (v === 'bar' && !S.who) return missing(t('err.who'), q('.picks'));
    if (v === 'time' && !taken.at) return missing(t('bk.wait2'));
    if (v === 'time' && (!S.day || S.at == null)) return missing(t('err.when'), q('.hours'));
    if (v === 'info' && !filled()) return;
    if (v === 'join') { if (filled()) send(); return; }
    if (v === 'rev') return send();
    go(after);
  }
  const soon = () => { clearTimeout(auto); auto = setTimeout(() => { if (S) next(); }, calm ? 0 : AUTO); };
  /** The service is known: a lone or fixed barber comes with it; one who does not do it is let go. */
  function serve(id) {
    S.s = id;
    if (S.fix) S.who = S.fix; else if (alone(id)) S.who = able(id)[0].id; else if (S.who && S.who !== 'any' && L.priceOf(barber(S.who) || {}, id) == null) S.who = null;
    if (S.who === 'any' && alone(id)) S.who = able(id)[0].id;
    S.mine = false;
  }

  /* ---------- sending ---------- */
  async function send() {
    if (busy) return;
    const course = S.kind === 'course', name = S.name.trim().replace(/\s+/g, ' '), phone = L.phone(S.phone), btn = q('#bkGo'), lang = app.say.lang;
    busy = true; btn.classList.add('busy'); btn.lastElementChild.textContent = t('bk.sending'); flash('');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); // the keyboard goes down
    me.set({ name, phone });
    const p = course ? { type: 'course', name, phone, lang } : { type: 'booking', name, phone, note: S.note.trim(), lang, service: S.s, barber: S.who, day: S.day, at: S.at };
    let r, again = false;
    try {
      r = await save(p);
      again = !course && ['slot_taken', 'barber_off', 'past', 'closed_day', 'bad_time', 'bad_service'].includes(r.bad);
      if (again) await Promise.all([week(true), r.bad !== 'slot_taken' && app.refresh()]); // what changed since the visitor chose
    } finally { busy = false; }
    if (!S) return;
    btn.classList.remove('busy');
    if (again) {
      S.at = null;
      if (able(S.s).some(b => (S.who === 'any' || b.id === S.who) && here(b))) go('time', t('err.' + ({ bad_time: 'past', bad_service: 'other' }[r.bad] || r.bad)));
      else { S.who = S.fix = null; go(steps().includes('bar') && service(S.s) && !alone(S.s) ? 'bar' : 'svc', t('err.barber_away')); }
      return;
    }
    if (r.bad) {
      const field = { bad_name: ['bkName', 'err.name'], bad_phone: ['bkPhone', 'err.phone'] }[r.bad];
      if (field) { if (!course) go('info'); wrong(field[0], t(field[1])); q('#' + field[0]).focus(); words(); return; }
      words(); missing(t({ too_many: course ? 'err.course' : 'err.too_many', course_off: 'err.course_off' }[r.bad] || 'err.other'));
      return;
    }
    S.res = course ? r : { ...r, total: r.total || cost() };
    const to = course ? app.c.course.phone : (barber(r.barber || S.who) || {}).phone;
    S.sent = { ...p, ...r, barber: r.barber || S.who, total: S.res.total };
    S.url = L.waLink(to || app.c.salon.phone, message(app.c, S.sent));
    if (!course) taken.at = 0;
    kept = null;
    go('wa');
    if (CONFIG.demo) return;
    // WhatsApp opens by itself; the button in the window stays for phones that refuse
    const url = S.url, hand = matchMedia('(pointer: coarse)').matches;
    opened();
    setTimeout(() => { if (hand) location.href = url; else window.open(url, '_blank', 'noopener'); }, 140);
  }

  /* ---------- there and back again ---------- */
  /** WhatsApp is on its way: from now on the hour is kept, and whoever comes back is asked whether the message was sent. */
  function opened() { if (S.res.id) store.markWa(S.res.id); S.tried = true; park(S); }
  const asked = () => { if (S && S.view === 'wa' && S.tried && !document.hidden) { if (S.leaving) leave(false); go('ask'); } };
  document.addEventListener('visibilitychange', asked);
  addEventListener('pageshow', e => { if (e.persisted) asked(); });
  /** A phone may throw the page away while WhatsApp is in front. So it is noted for an hour, in this tab only, and asked when the page is back. */
  function park(v) { if (CONFIG.demo) return; try { if (v) sessionStorage.setItem(WAIT, JSON.stringify({ ...v, until: Date.now() + 36e5 })); else sessionStorage.removeItem(WAIT); } catch (e) { /* private mode */ } }
  function resume() {
    let v = null;
    try { v = JSON.parse(sessionStorage.getItem(WAIT)); } catch (e) { /* private mode */ }
    if (S || CONFIG.demo || !v || !(v.until > Date.now()) || !v.url || !v.res) return;
    S = { ...v, view: 'ask', flash: '', leaving: false };
    show();
  }
  /** Chosen but not in WhatsApp yet: whoever leaves now is told that nothing is booked. */
  function leave(on) {
    const e = q('.leave'), course = S.kind === 'course';
    S.leaving = on; e.hidden = !on; ['header', '.stage', 'footer'].forEach(k => { q(k).inert = on; });
    if (!on) { e.textContent = ''; return; }
    e.innerHTML = `<div role="alertdialog" aria-modal="true" aria-labelledby="lvT" aria-describedby="lvS">${sign('wa')}<h2 id="lvT">${t(course ? 'crs.must' : 'bk.leave')}</h2><p id="lvS">${t(course ? 'crs.ask.sub' : 'bk.leave.sub')}</p>
      ${S.view === 'wa' ? `<a class="b silver tap big" ${link()}>${icon('wa')}<span>${t('bk.open.wa')}</span></a>` : `<button type="button" class="b silver tap big" data-act="send">${icon('wa')}<span>${t('bk.send')}</span></button>`}<button type="button" class="b dark tap" data-act="out">${t(course ? 'crs.leave' : 'bk.leave.y')}</button></div>`;
    if (!calm) { e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 }); e.firstElementChild.animate([{ transform: 'translateY(44px)' }, { transform: 'none' }], { duration: 420, easing: EASE }); }
    e.querySelector('.b').focus({ preventScroll: true });
  }
  const RISK = ['rev', 'wa'];
  /** The visitor wants out of the window. */
  function quit() { if (!S || busy) return; if (RISK.includes(S.view)) leave(true); else close(); }
  /** Out without a booking: what was already saved lets go of its hour. */
  function out() { const id = S.view === 'wa' && S.res.id; close(); if (id) store.leave(id).catch(() => { /* the hour is free again after a while */ }).then(() => week(true)); }

  /* ---------- presses ---------- */
  d.addEventListener('click', e => {
    if (!S) return;
    if (e.target.matches('.leave')) return leave(false);
    if (e.target.matches('#book, .dim')) { if (!['info', 'join', 'ask'].includes(S.view)) quit(); return; } // beside the window; not once something is typed or asked
    const b = e.target.closest('button, a'), D = b && b.dataset;
    if (!b || busy) return;
    if (drawn && !calm && e.detail && b.closest('.step') && performance.now() - drawn < 260) return e.preventDefault(); // the second tap of a double tap was meant for the step before
    if (D.act === 'wa') { opened(); if (S.leaving) leave(false); clearTimeout(soonAsk); soonAsk = setTimeout(asked, 1600); return; } // some browsers open it beside the page: then nobody "comes back"
    if (S.flash && !D.act) flash('');
    if (D.svc) { serve(D.svc); paint(); words(); soon(); }
    else if (D.who) { S.who = D.who; S.mine = false; paint(); words(); soon(); }
    else if (D.day) { S.day = D.day; S.mine = true; if (S.at != null && state(S.day, S.at) !== 'free') S.at = null; paint(); if (!calm) q('.hours').animate([{ opacity: .2 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' }); }
    else if (D.at) { S.at = +D.at; paint(); }
    else if (D.act === 'free') { S.fix = S.who = null; draw(); }
    else if (D.act === 'next') next();
    else if (D.act === 'back') back();
    else if (D.act === 'sent') { if (S.res.id) store.markWa(S.res.id); park(null); go('done'); } // said once more, in case the network was away the first time
    else if (D.act === 'send') { leave(false); send(); }
    else if (D.act === 'out') out();
    else if (D.act === 'close') quit();
  });
  d.addEventListener('submit', e => { e.preventDefault(); next(); });
  d.addEventListener('input', e => { digits(e.target); if (e.target.closest('.bad')) wrong(e.target.id, ''); paper(); });
  d.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('#bkName, #bkPhone')) { e.preventDefault(); if (e.target.id === 'bkName') q('#bkPhone').focus(); else next(); return; }
    const b = e.target.closest('[data-at], [data-day]'), way = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!b || !way) return;
    e.preventDefault();
    const all = qa(b.dataset.at ? '[data-at]:not([disabled])' : '[data-day]:not([hidden])'), n = all[(all.indexOf(b) + (/Down|Up/.test(e.key) || app.say.dir === 'ltr' ? way : -way) + all.length) % all.length];
    if (n) n.focus();
  });
  /** One step back; from the first step, and from the end, out of the window. Says whether the window is still open. */
  function back() { const list = steps(), i = list.indexOf(S.view); if (S.leaving) leave(false); else if (i > 0) go(list[i - 1]); else quit(); return !!S; }
  addEventListener('keydown', e => { if (S && e.key === 'Escape') { e.preventDefault(); if (S.leaving) leave(false); else quit(); } });
  // Android gives its back button to an open window as "cancel". A second press in a row it does not even ask about:
  // the window is simply shut, so it is opened again one step earlier, or everything is put away.
  d.addEventListener('cancel', e => { e.preventDefault(); if (S && !busy) back(); });
  d.addEventListener('close', () => { if (S && !d.open && (busy || back())) { d.showModal(); (q('#bkTitle') || q('#bkHead')).focus({ preventScroll: true }); } });

  /* ---------- the keyboard of the phone: the window ends above it, so the button stays in sight ---------- */
  const vv = window.visualViewport;
  function keys() {
    if (!S || !vv) return;
    const a = document.activeElement, typing = !!a && d.contains(a) && /INPUT|TEXTAREA/.test(a.tagName), up = typing && vv.scale < 1.05 && document.documentElement.clientHeight - vv.height > 110;
    d.style.setProperty('--tall', Math.round(vv.height) + 'px'); d.style.setProperty('--top', Math.round(vv.offsetTop) + 'px');
    if (d.classList.contains('keys') !== up) d.classList.toggle('keys', up);
    if (up) (a.closest('label') || a).scrollIntoView({ block: 'nearest' });
  }
  if (vv) { vv.addEventListener('resize', keys); vv.addEventListener('scroll', keys); d.addEventListener('focusout', () => setTimeout(keys, 60)); }

  /* ---------- the phone's back button ---------- */
  const push = () => { if (!trail) return; try { history.pushState({ cc: 1 }, ''); pushed = true; } catch (e) { pushed = false; } };
  addEventListener('popstate', () => { if (!S || !pushed) return; pushed = false; if (busy || back()) push(); });

  /* ---------- pulled down with a finger, the window closes ---------- */
  let pull = null;
  d.addEventListener('touchstart', e => {
    if (!S || busy || S.leaving || e.touches.length > 1 || innerWidth >= 700 || e.target.closest('.days, input, textarea, .tilt')) { pull = null; return; }
    const body = q('.step'); pull = { y: e.touches[0].clientY, x: e.touches[0].clientX, at: performance.now(), dy: 0, top: !!e.target.closest('.grab, header'), body };
  }, { passive: true });
  d.addEventListener('touchmove', e => {
    if (!pull) return;
    const dy = e.touches[0].clientY - pull.y, dx = Math.abs(e.touches[0].clientX - pull.x);
    if (!pull.on) { if (dy < 8 && dy > -8 && dx < 8) return; if (dy < 8 || dx > dy || !(pull.top || pull.body.scrollTop <= 0)) { pull = null; return; } pull.on = true; pull.y += 8; }
    if (e.cancelable) e.preventDefault();
    pull.dy = Math.max(0, dy - 8); q('.sheet').style.transform = `translateY(${pull.dy}px)`; q('.dim').style.opacity = Math.max(.1, 1 - pull.dy / innerHeight);
  }, { passive: false });
  ['touchend', 'touchcancel'].forEach(k => d.addEventListener(k, () => {
    if (!pull || !pull.on) { pull = null; return; }
    const s = q('.sheet'), dim = q('.dim'), v = pull.dy / Math.max(1, performance.now() - pull.at), out = k === 'touchend' && (pull.dy > 130 || (v > .55 && pull.dy > 40)), from = [s.style.transform, dim.style.opacity];
    pull = null; s.style.transform = dim.style.opacity = '';
    if (out && !RISK.includes(S.view)) return close(from);
    if (!calm) s.animate([{ transform: from[0] }, { transform: 'none' }], { duration: 380, easing: EASE });
    if (out) leave(true);
  }));
  // the card and the certificate follow the finger
  d.addEventListener('pointermove', e => { const c = !calm && e.target.closest('.tilt'); if (!c) return; const b = c.getBoundingClientRect(); c.style.setProperty('--tx', ((e.clientX - b.left) / b.width * 2 - 1) * 7); c.style.setProperty('--ty', ((e.clientY - b.top) / b.height * 2 - 1) * 6); }, { passive: true });
  ['pointerout', 'pointerup', 'pointercancel'].forEach(k => d.addEventListener(k, e => { const c = e.target.closest && e.target.closest('.tilt'); if (c && (k !== 'pointerout' || !c.contains(e.relatedTarget))) { c.style.removeProperty('--tx'); c.style.removeProperty('--ty'); } }));

  /* ---------- in and out: the window comes up from the bottom in one movement, and goes down the same way ---------- */
  function slide(opening, from = ['none', 1]) {
    const here = { transform: from[0], opacity: 1 }, gone = innerWidth >= 700 ? { transform: 'translateY(40px)', opacity: 0 } : { transform: 'translateY(103%)', opacity: 1 };
    const o = opening ? { duration: 600, easing: EASE } : { duration: 320, easing: 'cubic-bezier(.45,0,.75,.5)', fill: 'forwards' };
    q('.dim').animate(opening ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: from[1] || 1 }, { opacity: 0 }], { ...o, easing: 'ease-out' });
    return q('.sheet').animate(opening ? [gone, here] : [here, gone], o);
  }
  function show(from) {
    origin = from || null;
    frame(); app.hold(true);
    d.classList.remove('shut', 'keys');
    if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
    draw(1);
    if (!calm) slide(true);
    push();
  }
  /** who: this barber is set. s: this service is set, so the barber (or, if one does it alone, the time) comes first. */
  function open({ who: id, s, from } = {}) {
    if (S) return;
    const b = id && barber(id), m = me.get(), old = kept && kept.kind === 'booking' ? kept : {};
    S = { kind: 'booking', view: 'svc', s: null, who: null, fix: null, day: old.day || null, at: old.at ?? null, mine: !!old.day, name: old.name || m.name || '', phone: old.phone || (m.phone ? L.showPhone(m.phone) : ''), note: old.note || '', res: null, url: '', flash: '' };
    if (here(b)) { S.fix = S.who = id; if (old.s && L.priceOf(b, old.s) != null) S.s = old.s; }
    else if (s && service(s) && able(s).length) { S.who = old.who || null; serve(s); S.view = steps()[1]; }
    else if (old.s && service(old.s) && able(old.s).length) { S.who = old.who || null; serve(old.s); S.mine = !!old.day; }
    if (S.who && S.who !== 'any' && !here(barber(S.who))) S.who = null;
    show(from); week();
    timer = setInterval(() => { if (S && S.view === 'time' && !document.hidden) week(); }, 3e4);
  }
  function join({ from } = {}) {
    if (S) return;
    const m = me.get();
    S = { kind: 'course', view: 'join', name: m.name || '', phone: m.phone ? L.showPhone(m.phone) : '', note: '', res: null, url: '', flash: '' };
    show(from);
  }
  /** pulled: the window was pulled down with a finger and goes on from there. */
  function close(pulled) {
    if (!S || busy) return;
    clearTimeout(auto); clearTimeout(soonAsk); read(); park(null);
    kept = ['ask', 'done'].includes(S.view) ? null : S.kind === 'booking' ? { ...S } : kept; // closed half way: the choices are still there next time
    S = null; clearInterval(timer);
    if (pushed) { pushed = false; history.back(); }
    if (document.activeElement && d.contains(document.activeElement)) document.activeElement.blur();
    app.hold(false);
    // the window may be opened again before it has finished closing
    const end = () => { if (S) return; if (d.close && d.open) d.close(); d.removeAttribute('open'); d.innerHTML = ''; d.classList.remove('shut', 'keys'); if (origin && origin.isConnected) origin.focus({ preventScroll: true }); };
    if (calm || !d.open) return end();
    d.classList.add('shut');
    slide(false, pulled).onfinish = end;
  }

  // a finger that is down keeps its button: new content waits until it is lifted
  let down = false, wait = false, lift = 0;
  d.addEventListener('pointerdown', () => { clearTimeout(lift); down = true; });
  ['pointerup', 'pointercancel'].forEach(k => addEventListener(k, () => { if (!down) return; clearTimeout(lift); lift = setTimeout(() => { down = false; if (wait) { wait = false; redraw(); } }, 60); }));
  /** The salon changed something in the panel. Someone who is typing is left alone; the server checks the booking anyway. */
  function redraw() {
    if (!S || !['svc', 'bar', 'time'].includes(S.view)) return;
    if (down) { wait = true; return; }
    let note = S.flash;
    if (S.fix && !here(barber(S.fix))) { S.fix = S.who = null; note = t('err.barber_away'); S.view = 'svc'; }
    if (S.s && (!service(S.s) || service(S.s).on === false || !able(S.s).length)) { S.s = null; S.view = 'svc'; }
    if (S.who && S.who !== 'any' && (!here(barber(S.who)) || (S.s && L.priceOf(barber(S.who), S.s) == null))) { S.who = S.fix = null; note = t('err.barber_away'); if (S.view === 'time') S.view = S.s && !alone(S.s) ? 'bar' : 'svc'; }
    if (S.s) { const mine = S.mine; serve(S.s); S.mine = mine; }
    if (!steps().includes(S.view)) S.view = 'svc';
    draw(0, note);
  }
  return {
    open, join, close, week, redraw, resume,
    /** What is chosen and typed so far, or puts it back (a preview reloads when it gets a new version). */
    draft(v) { if (v) { if (v.kind === 'course') join(); else open(); if (S) { Object.assign(S, v, { flash: '', leaving: false }); draw(); } return null; } read(); return S && S.view !== 'done' ? { ...S } : null; },
    get isOpen() { return !!S; }
  };
}
