// The "site" tab of the admin panel in four parts: barbers, services, hours, salon. The course is edited in its own tab, photos are in photos.js.
// Every form works on a copy and saves the whole content at once (admin.js checks that nobody saved in between).
import * as L from './lib.js';
import { speak } from './i18n.js';
import { CONFIG } from './config.js';
import { icon } from './icons.js';

const { esc } = L, ar = speak('ar'), DAYS = ar.t('days');
const newId = p => p + Date.now().toString(36);
/** What people type for a price: 15000, 15,000, ١٥ or 15 (thousand). */
export const amount = v => { const n = +L.latin(v).replace(/\D/g, ''); return n > 0 && n < 1000 ? n * 1000 : n; };
const clean = v => String(v || '').trim().replace(/\s+/g, ' ');
const link = v => { const s = clean(v); return !s ? '' : L.safeUrl(/^https?:\/\//i.test(s) ? s.replace(/^http:/i, 'https:') : 'https://' + s); };

/* ---------- pieces of a form ---------- */
const field = (id, label, value, { type = 'text', dir, max = 60, ph = '', hint = '', mode } = {}) => `<label for="${id}"><span>${label}</span><input id="${id}" type="${type}" value="${esc(value ?? '')}" maxlength="${max}" autocomplete="off" ${dir ? `dir="${dir}"` : ''} ${mode ? `inputmode="${mode}"` : ''} placeholder="${esc(ph)}">${hint ? `<small>${hint}</small>` : ''}</label>`;
/** One text in three languages; the translations fold away. */
const tri = (id, label, v, { max = 60, long } = {}) => {
  const o = v && typeof v === 'object' ? v : { ar: v || '' }, box = (l, dir, name) => (long ? `<textarea id="${id}-${l}" rows="2" maxlength="${max}" dir="${dir}" lang="${l}" ${name ? `aria-label="${label}، ${name}"` : ''}>${esc(o[l] || '')}</textarea>` : `<input id="${id}-${l}" value="${esc(o[l] || '')}" maxlength="${max}" dir="${dir}" lang="${l}" autocomplete="off" ${name ? `aria-label="${label}، ${name}"` : ''}>`);
  return `<div class="tri"><label for="${id}-ar"><span>${label}</span>${box('ar', 'rtl')}</label><details><summary>الترجمة</summary><label for="${id}-ckb"><span>كوردي</span>${box('ckb', 'rtl', 'كوردي')}</label><label for="${id}-en"><span>إنكليزي</span>${box('en', 'ltr', 'إنكليزي')}</label><small>إذا تتركها فارغة يطلع النص العربي.</small></details></div>`;
};
const readTri = (id, $) => { const o = {}; for (const l of ['ar', 'ckb', 'en']) { const v = clean($('#' + id + '-' + l).value); if (v || l === 'ar') o[l] = v; } return o; };
const toggle = (id, label, on) => `<label class="flip" for="${id}"><span>${label}</span><input type="checkbox" role="switch" id="${id}" ${on ? 'checked' : ''}></label>`;
const seg = (name, items, now) => `<div class="seg wrap" role="group">${items.map(([k, v]) => `<button type="button" data-${name}="${k}" aria-pressed="${String(k) === String(now)}">${v}</button>`).join('')}</div>`;
const press = ($$, name, now) => $$(`:is(#sheet, main) [data-${name}]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset[name] === String(now))));
/** Who does what for how much: a tick and a price on each line. */
const prices = list => `<div class="prices">${list.map(x => `<div><label class="tick" for="o-${esc(x.id)}"><input type="checkbox" id="o-${esc(x.id)}" data-o="${esc(x.id)}" ${x.p ? 'checked' : ''}><span>${esc(x.label)}</span></label><input data-p="${esc(x.id)}" inputmode="numeric" maxlength="12" value="${x.p ? x.p.toLocaleString('en-US') : ''}" placeholder="السعر" aria-label="سعر ${esc(x.label)} بالدينار" dir="ltr"></div>`).join('')}</div><small class="hintp"></small>`;
const readPrices = $$ => $$('#sheet [data-o]').map(b => ({ id: b.dataset.o, on: b.checked, p: amount(document.querySelector(`#sheet [data-p="${CSS.escape(b.dataset.o)}"]`).value) }));

/** The hours a shop can open or close at. Past midnight belongs to the same night. */
const times = (from, to) => Array.from({ length: (to - from) / 30 + 1 }, (_, i) => from + i * 30);
const timeName = m => ar.hour(m).full + (m > 1440 ? ' (بعد نص الليل)' : '');
const pick = (id, label, list, now) => `<label for="${id}"><span>${label}</span><select id="${id}">${list.map(m => `<option value="${m}" ${m === now ? 'selected' : ''}>${timeName(m)}</option>`).join('')}</select></label>`;

export function editors({ S, $, $$, set, save, sheet, shut, oops, work, ask, toast, api, today, tx, cash, tag, thousand, face, portrait, count, pics, me }) {
  const { upload, drop } = pics;
  const upcoming = test => [...S.rows.values()].filter(r => r.day >= today() && L.holds(r) && ['new', 'confirmed'].includes(r.status) && test(r)).length;
  const books = n => count(n, 'حجز واحد', 'حجزين', 'حجوزات', 'حجز');
  /* ---------- the four parts: one line for each thing, a press opens it ---------- */
  const status = b => { const p = b.pause; return b.on === false ? ['مخفي', 1] : !p ? ['يشتغل'] : p.t === 'manual' ? ['موقوف', 1] : L.pausedOn(b, today()) ? ['موقوف اليوم', 1] : p.t === 'dates' && p.to < today() ? ['يشتغل'] : ['توقيف مجدول', 1]; };
  const pill = ([word, off]) => tag(word, off ? 'cancelled' : 'confirmed');
  const line = (key, art, name, sub, mark = '', off) => `<li><button type="button" class="bk tap ${off ? 'off' : ''}" data-edit="${esc(key)}">${art}<span class="n"><span><b>${name}</b>${mark}</span><small>${sub}</small></span>${icon('edit')}</button></li>`;
  const sign = id => `<span class="bulb">${icon(id)}</span>`, more = (key, text) => `<button type="button" class="b dark more tap" data-edit="${key}">${icon('plus')}${text}</button>`, missing = tag('ناقص', 'new');
  const course = () => { const k = S.c.course, off = k.on === false; return line('course', sign('cap'), esc(tx(k.title)), `${cash(k.price)}، ${ar.months(k.months)}`, pill([off ? 'مخفية' : 'ظاهرة', off]), off); };
  const PARTS = {
    team: c => `<ul class="bks">${c.barbers.map(b => { const st = status(b); return line('barber:' + b.id, face(b), esc(tx(b.name)), esc((b.offers || []).map(o => { const s = c.services.find(x => x.id === o.s); return s && `${tx(s.name)} ${thousand(o.p)}`; }).filter(Boolean).join('، ') || 'بدون خدمة'), pill(st), st[1]); }).join('')}</ul>${more('barber:', 'ضيف حلاق')}<p class="note">الموقوف يبقى اسمه بالموقع وما ينحجز. المخفي ما يطلع بالموقع.</p>`,
    svc: c => `<ul class="bks">${c.services.map(s => { const w = c.barbers.filter(b => b.on !== false && L.priceOf(b, s.id) != null).map(b => tx(b.name)), off = s.on === false || !w.length; return line('service:' + s.id, sign({ cut: 'cut', skin: 'skin' }[s.id] || 'tag'), esc(tx(s.name)), esc(w.join('، ') || 'محد يسويها، فما تطلع بالموقع'), pill([off ? 'مخفية' : 'ظاهرة', off]), off); }).join('')}</ul>${more('service:', 'ضيف خدمة')}`,
    hours: hoursCard,
    salon: c => { const s = c.salon, acc = [['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['facebook', 'Facebook'], ['snapchat', 'Snapchat']].filter(([k]) => s[k]).map(x => x[1]); return `<ul class="bks">${line('salon:phone', sign('tel'), 'رقم الصالون', `<bdi dir="ltr">${esc(L.showPhone(s.phone))}</bdi>`)}${line('salon:map', sign('pin'), 'مكان الصالون', esc(tx(s.address)) || (s.map ? 'رابط الخريطة موجود' : 'ضيف رابط الخريطة'), s.map ? '' : missing)}${line('salon:social', sign('instagram'), 'حسابات السوشيال', acc.join('، ') || 'ما مضافة')}${line('account', sign('man'), 'كلمة المرور', me.mail ? `<bdi dir="ltr">${esc(me.mail)}</bdi>` : 'غيّر كلمة المرور')}</ul>`; }
  };
  function draw() {
    $$('#subs [data-sub]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sub === S.sub)));
    set('#parts', PARTS[S.sub](S.c), anew); anew = false;
    if (S.sub === 'hours') tally();
  }

  /* ---------- barber ---------- */
  function barberForm(id) {
    const old = S.c.barbers.find(b => b.id === id), b = old ? structuredClone(old) : { id: newId('b'), name: { ar: '' }, phone: '', on: true, photo: '', offers: [], pause: null };
    const p = b.pause || {}, P = { t: p.t || 'none', from: p.from || today(), to: p.to || today(), days: [...(p.days || [])] }, h = S.c.hours, at = S.c.barbers.indexOf(old);
    let blob = null, shown = b.photo;
    const look = () => (blob ? URL.createObjectURL(blob) : L.safePic(shown));
    const pic = () => `${portrait(look(), b)}<div><button type="button" class="b dark small tap" data-photo>${icon('camera')}${shown || blob ? 'غيّر الصورة' : 'ضيف صورة'}</button></div>`;
    const pause = () => (P.t === 'dates' ? `<div class="pair"><label for="pFrom"><span>من يوم</span><input type="date" id="pFrom" value="${P.from}" min="${P.from < today() ? P.from : today()}"></label><label for="pTo"><span>لحد يوم</span><input type="date" id="pTo" value="${P.to}" min="${today()}"></label></div>`
      : P.t === 'weekly' ? `<small>اختار الأيام اللي ما يداوم بيها كل أسبوع.</small><div class="chips week">${DAYS.map((d, i) => `<button type="button" data-pd="${i}" aria-pressed="${P.days.includes(i)}">${d}</button>`).join('')}</div>`
        : P.t === 'manual' ? '<small>يبقى اسمه بالموقع ومكتوب «ما متوفر حاليًا»، وما ينحجز عنده لحد ما ترجعه.</small>' : '');
    const own = b.from != null || b.to != null, opts = times(h.open, h.close);
    sheet({
      title: old ? esc(tx(b.name)) : 'حلاق جديد', guard: true,
      body: `<div class="pic" id="fPic">${pic()}</div>
        ${tri('fName', 'الاسم', b.name)}
        ${field('fPhone', 'رقم الواتساب', L.showPhone(b.phone), { type: 'tel', dir: 'ltr', mode: 'tel', max: 20, ph: '07', hint: 'حجوزاته توصل على هذا الرقم. إذا تتركه فارغ توصل على رقم الصالون.' })}
        <div class="f"><span>شنو يسوي وبيش</span>${prices(S.c.services.map(s => ({ id: s.id, label: tx(s.name), p: L.priceOf(b, s.id) })))}</div>
        <div class="f"><span>حالته</span>${seg('pt', [['none', 'يشتغل'], ['manual', 'موقوف'], ['dates', 'إجازة'], ['weekly', 'أيام ثابتة']], P.t)}<div id="fPause">${pause()}</div></div>
        ${toggle('fOwn', 'دوامه يختلف عن دوام الصالون', own)}
        <div class="pair" id="fOwnBox" ${own ? '' : 'hidden'}>${pick('fFrom', 'يبدي', opts.slice(0, -1), Math.max(h.open, b.from ?? h.open))}${pick('fTo', 'يخلص', opts.slice(1), Math.min(h.close, b.to ?? h.close))}</div>
        ${toggle('fOn', 'ظاهر بالموقع', b.on !== false)}
        <p class="err" role="alert"></p>
        ${old ? `<div class="row2">${at > 0 ? '<button type="button" class="b dark tap" data-mv="-1">قدّمه</button>' : ''}${at < S.c.barbers.length - 1 ? '<button type="button" class="b dark tap" data-mv="1">أخّره</button>' : ''}${S.c.barbers.length > 1 ? '<button type="button" class="b dark tap" data-del>' + icon('trash') + 'احذفه</button>' : ''}</div>` : ''}`,
      foot: '<button type="submit" class="b silver tap">احفظ</button>',
      on: {
        input(e) {
          if (e.target.id === 'fOwn') $('#fOwnBox').hidden = !e.target.checked;
          else if (e.target.id === 'pFrom') { P.from = e.target.value; if (P.to < P.from) $('#pTo').value = P.to = P.from; } else if (e.target.id === 'pTo') P.to = e.target.value;
          else priceHint(e);
        },
        async click(e) {
          const x = e.target.closest('button'); if (!x) return;
          const D = x.dataset;
          if ('photo' in D) {
            // the same card as in the photo tab, with the name and prices typed so far; it is sent when this form is saved
            const say = () => { $('#fPic').innerHTML = pic(); $('#sheet').dispatchEvent(new CustomEvent('dirty')); return true; };
            pics.fit({ b: { ...b, name: readTri('fName', $), offers: readPrices($$).filter(o => o.on && o.p).map(o => ({ s: o.id, p: o.p })) }, shown: look(), soon: true, keep: x => { blob = x; return say(); }, gone: () => { blob = null; shown = ''; return say(); } });
            return;
          }
          else if (D.pt) { P.t = D.pt; press($$, 'pt', P.t); $('#fPause').innerHTML = pause(); }
          else if (D.pd) { const i = +D.pd, n = P.days.indexOf(i); if (n < 0) P.days.push(i); else P.days.splice(n, 1); x.setAttribute('aria-pressed', String(n < 0)); }
          else if (D.mv) await work(x, async () => { if (await save(c => { const [m] = c.barbers.splice(at, 1); c.barbers.splice(at + +D.mv, 0, m); }, 'تغيّر الترتيب')) shut(true); });
          else if ('del' in D) {
            const n = upcoming(r => r.barber === id);
            if (!await ask(`تحذف ${tx(b.name)} من الموقع؟${n ? ` عنده ${books(n)} بالأيام الجاية، تبقى باللوحة حتى تتصل بأصحابها.` : ''}`, 'احذفه', 'خليه')) return;
            await work(x, async () => { if (await save(c => { c.barbers = c.barbers.filter(y => y.id !== id); }, 'انحذف الحلاق')) { drop(b.photo); shut(true); } });
          } else return;
          if (!D.mv && !('del' in D)) e.currentTarget.dispatchEvent(new CustomEvent('dirty'));
        },
        async submit(e) {
          const name = readTri('fName', $), raw = clean($('#fPhone').value), phone = L.phone(raw), offers = readPrices($$).filter(o => o.on).map(o => ({ s: o.id, p: o.p }));
          if (name.ar.length < 2) return oops('اكتب اسم الحلاق.', '#fName-ar');
          if (raw && !phone) return oops('الرقم مو صحيح. اكتبه مثل 07701234567.', '#fPhone');
          if (!offers.length) return oops('اختار خدمة وحدة على الأقل.');
          if (offers.some(o => o.p < 250 || o.p > 1e7)) return oops('اكتب السعر بالدينار، مثل 15000.', '[data-o]:checked');
          if (P.t === 'dates' && (!P.from || !P.to || P.to < P.from)) return oops('يوم النهاية لازم يكون بعد يوم البداية.', '#pTo');
          if (P.t === 'dates' && P.to < today()) return oops('هاي الأيام فاتت. اختار أيام جاية.', '#pTo');
          if (P.t === 'weekly' && !P.days.length) return oops('اختار يوم واحد على الأقل.');
          if (P.t === 'weekly' && P.days.length === 7) return oops('إذا كل الأيام، اختار «موقوف».');
          const diff = $('#fOwn').checked, from = +$('#fFrom').value, to = +$('#fTo').value;
          if (diff && to - from < h.step) return oops('نهاية دوامه لازم تكون بعد البداية.', '#fTo');
          await work(e.submitter || $('#sheet footer .b'), async () => {
            const n = { ...b, name, phone, offers, on: $('#fOn').checked, pause: P.t === 'none' ? null : P.t === 'manual' ? { t: 'manual' } : P.t === 'dates' ? { t: 'dates', from: P.from, to: P.to } : { t: 'weekly', days: P.days.sort() } };
            delete n.from; delete n.to;
            if (diff && from > h.open) n.from = from;
            if (diff && to < h.close) n.to = to;
            n.photo = blob ? await upload(blob) : shown;
            if (!await save(c => { const i = c.barbers.findIndex(y => y.id === b.id); if (i < 0) c.barbers.push(n); else c.barbers[i] = n; })) { if (blob) drop(n.photo); return shut(true); }
            if (b.photo && b.photo !== n.photo) drop(b.photo);
            shut(true);
            const hit = upcoming(r => r.barber === b.id && !L.works(n, r.day, r.at, r.mins));
            if (hit) toast(`اكو ${books(hit)} عند ${tx(n.name)} بوقت توقيفه. لازم تتصل بأصحابها.`, null, true);
          }, blob ? 'نرفع الصورة…' : 'نحفظ…');
        }
      }
    });
  }
  const priceHint = e => {
    const id = e.target.dataset.p, e2 = $('#sheet .hintp');
    if (!id || !e2) return;
    const n = amount(e.target.value), box = $(`#sheet [data-o="${CSS.escape(id)}"]`);
    if (n) box.checked = true;
    e2.textContent = n ? 'يعني ' + cash(n) : '';
  };

  /* ---------- service ---------- */
  function serviceForm(id) {
    const old = S.c.services.find(s => s.id === id), s = old ? structuredClone(old) : { id: newId('s'), name: { ar: '' }, on: true };
    sheet({
      title: old ? esc(tx(s.name)) : 'خدمة جديدة', guard: true,
      body: `${tri('fName', 'اسم الخدمة', s.name)}<div class="f"><span>منو يسويها وبيش</span>${prices(S.c.barbers.map(b => ({ id: b.id, label: tx(b.name), p: L.priceOf(b, s.id) })))}</div>${toggle('fOn', 'ظاهرة بالموقع', s.on !== false)}<p class="err" role="alert"></p>${old && S.c.services.length > 1 ? '<div class="row2"><button type="button" class="b dark tap" data-del>' + icon('trash') + 'احذفها</button></div>' : ''}`,
      foot: '<button type="submit" class="b silver tap">احفظ</button>',
      on: {
        input: priceHint,
        async click(e) {
          const x = e.target.closest('[data-del]'); if (!x) return;
          const n = upcoming(r => r.service === id);
          if (!await ask(`تحذف خدمة ${tx(s.name)} من الموقع؟${n ? ` عليها ${books(n)} بالأيام الجاية، تبقى باللوحة.` : ''}`, 'احذفها', 'خليها')) return;
          await work(x, async () => { if (await save(c => { c.services = c.services.filter(y => y.id !== id); c.barbers.forEach(b => { b.offers = (b.offers || []).filter(o => o.s !== id); }); }, 'انحذفت الخدمة')) shut(true); });
        },
        async submit(e) {
          const name = readTri('fName', $), list = readPrices($$);
          if (name.ar.length < 2) return oops('اكتب اسم الخدمة.', '#fName-ar');
          if (list.some(o => o.on && (o.p < 250 || o.p > 1e7))) return oops('اكتب السعر بالدينار، مثل 15000.');
          if (!list.some(o => o.on)) return oops('اختار حلاق واحد على الأقل يسويها، حتى تطلع بالموقع.');
          await work(e.submitter || $('#sheet footer .b'), async () => {
            await save(c => {
              const n = { ...s, name, on: $('#fOn').checked }, i = c.services.findIndex(y => y.id === s.id);
              if (i < 0) c.services.push(n); else c.services[i] = n;
              list.forEach(o => { const b = c.barbers.find(y => y.id === o.id); if (!b) return; const k = (b.offers || []).findIndex(y => y.s === s.id); if (!o.on) b.offers = (b.offers || []).filter(y => y.s !== s.id); else if (k < 0) b.offers = [...(b.offers || []), { s: s.id, p: o.p }]; else b.offers[k] = { s: s.id, p: o.p }; });
            });
            shut(true);
          }, 'نحفظ…');
        }
      }
    });
  }

  /* ---------- hours: the card itself, no window. H: what was changed here and is not saved yet ---------- */
  let H = null, anew = false;
  const reset = () => { H = null; anew = true; };
  function hoursCard(c) {
    const h = c.hours, was = JSON.stringify(h);
    if (!H || H.was !== was) H = { ...structuredClone(h), was, dirty: false };
    return `<form id="hours" class="card" novalidate><div class="pair">${pick('hOpen', 'نفتح الساعة', times(300, 1410), h.open)}${pick('hClose', 'نسد الساعة', times(600, 1800), h.close)}</div>
      <div class="f"><span>أيام العطلة</span><div class="chips week">${DAYS.map((d, i) => `<button type="button" data-off="${i}" aria-pressed="${h.closed.includes(i)}">${d}</button>`).join('')}</div></div>
      <div class="f"><span>مدة كل موعد</span>${seg('step', [[30, 'نص ساعة'], [45, '45 دقيقة'], [60, 'ساعة']], h.step)}<small id="hSay"></small></div>
      <p class="err" role="alert"></p><button type="submit" class="b silver tap">احفظ</button></form>`;
  }
  const tally = () => { const o = +$('#hOpen').value, c = +$('#hClose').value, n = Math.floor((c - o) / H.step); $('#hSay').textContent = c > o ? `يعني ${count(n, 'موعد واحد', 'موعدين', 'مواعيد', 'موعد')} باليوم لكل حلاق.` : ''; };
  async function saveHours(btn) {
    const h = { open: +$('#hOpen').value, close: +$('#hClose').value, step: H.step, closed: [...H.closed].sort() };
    if (h.close - h.open < h.step) return oops('وقت السد لازم يكون بعد وقت الفتح.', '#hClose');
    if (h.close - h.open > 1440) return oops('الدوام ما يصير أكثر من 24 ساعة.', '#hClose');
    if (h.closed.length === 7) return oops('ما يصير كل الأيام عطلة.');
    oops('');
    await work(btn, async () => {
      const ok = await save(c => {
        c.hours = { ...c.hours, ...h };
        // a barber's own hours must stay inside the shop's
        c.barbers.forEach(b => { if (b.from != null && (b.from <= h.open || b.from >= h.close)) delete b.from; if (b.to != null && (b.to >= h.close || b.to <= h.open)) delete b.to; });
      });
      reset(); draw();
      const hit = ok && upcoming(r => h.closed.includes(L.dowOf(r.day)) || r.at < h.open || r.at + r.mins > h.close);
      if (hit) toast(`اكو ${books(hit)} خارج الدوام الجديد. لازم تتصل بأصحابها.`, null, true);
    }, 'نحفظ…');
  }
  $('#parts').addEventListener('input', () => { if (H) { H.dirty = true; tally(); } });
  $('#parts').addEventListener('submit', e => { e.preventDefault(); saveHours(e.submitter || $('#hours .b')); });
  function hoursPress(b) {
    const D = b.dataset;
    if (D.step) { H.step = +D.step; press($$, 'step', H.step); } else { const i = +D.off, n = H.closed.indexOf(i); if (n < 0) H.closed.push(i); else H.closed.splice(n, 1); b.setAttribute('aria-pressed', String(n < 0)); }
    H.dirty = true; tally();
  }

  /* ---------- course ---------- */
  function courseForm() {
    const k = structuredClone(S.c.course);
    sheet({
      title: 'الدورة', guard: true,
      body: `${toggle('kOn', 'ظاهرة بالموقع', k.on !== false)}<div class="pair">${field('kPrice', 'السعر بالدينار', k.price.toLocaleString('en-US'), { dir: 'ltr', mode: 'numeric', max: 12 })}<label for="kMonths"><span>المدة</span><select id="kMonths">${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}" ${n === k.months ? 'selected' : ''}>${['شهر', 'شهرين'][n - 1] || n + ' أشهر'}</option>`).join('')}</select></label></div>
        ${tri('kTitle', 'العنوان', k.title)}${tri('kText', 'الوصف', k.text, { max: 240, long: true })}${tri('kHours', 'الساعات', k.hours)}${tri('kCert', 'الشهادة', k.cert, { max: 90 })}${tri('kBonus', 'الشهر المجاني (إذا تتركه فارغ ما يطلع)', k.bonus, { max: 160, long: true })}
        ${field('kPhone', 'رقم الواتساب للدورة', L.showPhone(k.phone), { type: 'tel', dir: 'ltr', mode: 'tel', max: 20, ph: '07', hint: 'إذا تتركه فارغ توصل الطلبات على رقم الصالون.' })}<p class="err" role="alert"></p>`,
      foot: '<button type="submit" class="b silver tap">احفظ</button>',
      on: {
        async submit(e) {
          const raw = clean($('#kPhone').value), n = { ...k, on: $('#kOn').checked, price: amount($('#kPrice').value), months: +$('#kMonths').value, title: readTri('kTitle', $), text: readTri('kText', $), hours: readTri('kHours', $), cert: readTri('kCert', $), bonus: readTri('kBonus', $), phone: L.phone(raw) };
          if (!n.title.ar) return oops('اكتب عنوان الدورة.', '#kTitle-ar');
          if (n.price < 1000 || n.price > 1e7) return oops('اكتب السعر بالدينار، مثل 300000.', '#kPrice');
          if (raw && !n.phone) return oops('الرقم مو صحيح. اكتبه مثل 07701234567.', '#kPhone');
          await work(e.submitter || $('#sheet footer .b'), async () => { await save(c => { c.course = n; }); shut(true); }, 'نحفظ…');
        }
      }
    });
  }

  /* ---------- salon: its number, its place, its accounts; each in its own small window ---------- */
  function salonForm(what) {
    const s = S.c.salon, social = (id, label, v) => field(id, label, v, { dir: 'ltr', max: 200, ph: 'cupcut' });
    const W = {
      phone: ['رقم الصالون', () => field('sPhone', 'الرقم', L.showPhone(s.phone), { type: 'tel', dir: 'ltr', mode: 'tel', max: 20, ph: '07', hint: 'زر الاتصال وزر الواتساب بالموقع على هذا الرقم.' }), () => {
        const phone = L.phone($('#sPhone').value);
        return phone ? { phone } : oops('الرقم مو صحيح. اكتبه مثل 07701234567.', '#sPhone');
      }],
      map: ['مكان الصالون', () => field('sMap', 'رابط Google Maps', s.map, { type: 'url', dir: 'ltr', max: 500, ph: 'https://maps.app.goo.gl/…', hint: 'افتح مكان الصالون بخرائط كوكل، اضغط مشاركة، وانسخ الرابط هنا.' }) + tri('sWhere', 'العنوان (اختياري)', s.address, { max: 120 }), () => {
        const raw = clean($('#sMap').value), map = link(raw);
        return raw && !/^https:\/\/[^/]*(google\.|goo\.gl)/i.test(map) ? oops('هذا مو رابط Google Maps. انسخه من زر المشاركة بالخرائط.', '#sMap') : { map, address: readTri('sWhere', $) };
      }],
      social: ['حسابات السوشيال', () => `<div class="pair">${social('sInsta', 'Instagram', s.instagram)}${social('sTik', 'TikTok', s.tiktok)}${social('sFace', 'Facebook', s.facebook)}${social('sSnap', 'Snapchat', s.snapchat)}</div><small>اكتب اسم الحساب أو رابطه. الفارغ ما يطلع بالموقع.</small>`, () => {
        const acc = {};
        for (const [key, id, name] of [['instagram', 'sInsta', 'Instagram'], ['tiktok', 'sTik', 'TikTok'], ['facebook', 'sFace', 'Facebook'], ['snapchat', 'sSnap', 'Snapchat']]) {
          const v = clean($('#' + id).value), ok = !v || /^@?[\w.-]{2,60}$/.test(v) || link(v);
          if (!ok) return oops(`حساب ${name} مو مكتوب صح.`, '#' + id);
          acc[key] = /^@?[\w.-]{2,60}$/.test(v) && !/\.(com|net)$/i.test(v) ? v.replace(/^@/, '') : v ? link(v) : '';
        }
        return acc;
      }]
    }[what];
    sheet({
      title: W[0], guard: true, body: W[1]() + '<p class="err" role="alert"></p>', foot: '<button type="submit" class="b silver tap">احفظ</button>',
      on: { async submit(e) { const n = W[2](); if (n) await work(e.submitter || $('#sheet footer .b'), async () => { await save(c => { c.salon = { ...c.salon, ...n }; }); shut(true); }, 'نحفظ…'); } }
    });
  }

  /* ---------- account ---------- */
  function accountForm() {
    sheet({
      title: 'كلمة المرور', sub: me.mail ? `<bdi dir="ltr">${esc(me.mail)}</bdi>` : '',
      body: `${CONFIG.demo ? '<p class="note">بالنسخة الحقيقية تكدر تغيّر كلمة المرور من هنا.</p>' : `<label for="nPass"><span>كلمة مرور جديدة</span><input id="nPass" type="password" autocomplete="new-password" dir="ltr" maxlength="72"><small>8 حروف أو أكثر.</small></label><label for="nPass2"><span>عيد كتابتها</span><input id="nPass2" type="password" autocomplete="new-password" dir="ltr" maxlength="72"></label>`}<p class="err" role="alert"></p>`,
      foot: CONFIG.demo ? '' : '<button type="submit" class="b silver tap">غيّر كلمة المرور</button>',
      on: {
        async submit(e) {
          const a = $('#nPass').value, b = $('#nPass2').value;
          if (a.length < 8) return oops('كلمة المرور لازم 8 حروف أو أكثر.', '#nPass');
          if (a !== b) return oops('الكلمتين مو نفسهن.', '#nPass2');
          await work(e.submitter || $('#sheet footer .b'), async () => {
            try { await api('/auth/v1/user', { method: 'PUT', body: { password: a } }); } catch (x) {
              if (!x.server) throw x;
              return oops(/different|same/i.test(x.message) ? 'هاي نفس الكلمة القديمة. اختار غيرها.' : /weak|leaked|characters/i.test(x.message) ? 'الكلمة سهلة. اختار كلمة أقوى.' : 'ما تغيّرت كلمة المرور. سجّل خروج ودخول، وجرّب مرة ثانية.');
            }
            shut(true); toast('تغيّرت كلمة المرور');
          });
        }
      }
    });
  }

  const open = { barber: barberForm, service: serviceForm, course: courseForm, salon: salonForm, account: accountForm };
  return { draw, course, reset, dirty: () => !!(H && H.dirty), click(b) { const D = b.dataset; if (D.edit) { const [kind, id] = D.edit.split(/:(.*)/); open[kind](id); } else if (D.step || D.off) hoursPress(b); } };
}
