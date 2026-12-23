// The "photos" tab of the admin panel: every barber's card as it stands on the site, and the photos of the work.
// A new photo is put into the card itself: it follows the finger, two fingers or the slider make it larger, and what is seen is what the site shows.
import * as L from './lib.js';
import { icon } from './icons.js';
import { CONFIG } from './config.js';

const { esc } = L, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)').matches;

/* ================= pictures: read, cut, sent ================= */
const NOT = 'هذا الملف مو صورة، أو نوعه ما ينفتح هنا. جرّب صورة ثانية.';
const canvas = (w, h) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); g.imageSmoothingQuality = 'high'; g.fillStyle = '#D9D9D9'; g.fillRect(0, 0, c.width, c.height); return [c, g]; };
const as = (c, type, q) => new Promise(ok => c.toBlob(ok, type, q));
async function packed(c) { // WebP where the browser can write it, JPEG elsewhere
  const b = await as(c, 'image/webp', .88);
  return b && b.type === 'image/webp' ? b : as(c, 'image/jpeg', .9);
}
/** The chosen file as a picture, already the right way up. */
async function read(file) {
  const u = URL.createObjectURL(file), img = new Image();
  img.src = u;
  try { await img.decode(); if (!img.naturalWidth) throw new Error('empty'); } catch (e) { throw Object.assign(new Error('not a picture'), { mine: NOT }); } finally { setTimeout(() => URL.revokeObjectURL(u), 1e4); }
  return img;
}
/** A part of a picture at w × h. Made smaller in steps of a half, so nothing gets jagged. An iPhone draws nothing at all on a canvas over 16.7 million dots, and its own photos can have 48. */
function part(img, x, y, sw, sh, w, h) {
  let k = 1;
  while (sw / (w * k) > 2 && w * h * k * k * 4 < 16e6) k *= 2;
  let [c, g] = canvas(w * k, h * k);
  g.drawImage(img, x, y, sw, sh, 0, 0, c.width, c.height);
  for (; k > 1; k /= 2) { const [d, e] = canvas(w * k / 2, h * k / 2); e.drawImage(c, 0, 0, d.width, d.height); c = d; }
  return c;
}
/** A whole photo, its long side at most `side`. */
export async function smaller(file, side) {
  const img = await read(file), w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, side / Math.max(w, h));
  return packed(part(img, 0, 0, w, h, w * k, h * k));
}

export function photos({ S, $, $$, set, save, sheet, shut, work, ask, toast, api, tx, cash, fail, layer, carry }) {
  const HOME = CONFIG.url + '/storage/v1/object/public/cc-photos/';
  async function upload(blob) {
    if (CONFIG.demo) return new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
    const name = crypto.randomUUID() + (blob.type === 'image/webp' ? '.webp' : '.jpg');
    await api('/storage/v1/object/cc-photos/' + name, { method: 'POST', body: blob, raw: true, headers: { 'Content-Type': blob.type, 'cache-control': 'max-age=31536000' }, wait: 6e4 });
    return HOME + name;
  }
  let leave = () => {}; // closes the card when the session ends
  const drop = u => { if (u && u.startsWith(HOME)) api('/storage/v1/object/cc-photos/' + u.slice(HOME.length), { method: 'DELETE' }).catch(() => { /* an unused photo stays behind, nothing breaks */ }); };

  /* ================= the card with the photo in it ================= */
  const OUT = 960, FEW = 620; // what is kept is 960 × 1200; under 620 real dots across it would look unclear
  const says = b => (b.offers || []).map(o => { const s = S.c.services.find(x => x.id === o.s); return s && s.on !== false ? `${esc(tx(s.name))} <em>${esc(cash(o.p).replace(' د.ع', ''))}</em>` : ''; }).filter(Boolean).join('<br>');
  /**
   * Opens the card of `b`. file: a photo just chosen; shown: the photo it has now.
   * keep(blob) puts the new photo in place, gone() takes the present one away; both answer true when the window may close.
   * soon: nothing is saved yet, that happens with the form this window was opened from.
   */
  function fit({ b, file, shown, soon, keep, gone }) {
    const d = $('#fit'), name = esc(tx(b.name)) || 'الحلاق';
    d.innerHTML = `<header><div><h2 id="fitTitle" tabindex="-1">صورة ${name}</h2><p>هيج تطلع بالموقع</p></div><button type="button" class="key tap" data-x aria-label="إغلاق">${icon('x')}</button></header>
      <div class="desk" tabindex="0" aria-label="الصورة داخل الكارت. حرّكها بالأسهم.">
        <div class="frame"><div class="ghost"></div><div class="slab"></div>
          <div class="plate"><div class="pic"></div><span class="shine"></span><span class="n"><b>${name}</b><small>${says(b)}</small><span class="b silver small">احجز</span></span></div></div>
        <div class="coin" aria-hidden="true"><span></span></div>
      </div>
      <div class="size" hidden><button type="button" class="key tap" data-z="-1" aria-label="صغّرها">${icon('minus')}</button><input type="range" min="0" max="100" value="0" step="any" aria-label="حجم الصورة"><button type="button" class="key tap" data-z="1" aria-label="كبّرها">${icon('plus')}</button></div>
      <p class="tip" role="status"></p><p class="err" role="alert"></p>
      <footer></footer><input type="file" accept="image/*" hidden>`;
    const q = s => $(s, d), desk = q('.desk'), frame = q('.frame'), size = q('.size'), bar = q('.size input'), pick = q('input[type=file]'), foot = q('footer'), tip = q('.tip'), err = q('.err');
    let img = null, url = '', nw = 1, z = 1, x = 0, y = 0, bw = 1, bh = 1, R = null, busy = false, shut1 = null;

    /* ---- sizes. One unit = the width of what is kept, which is 1 wide and 1.25 high ---- */
    const MAX = 4, hold = (v, len, n) => Math.min(0, Math.max(n - len, v)); // the photo always covers the card
    const measure = () => { const w = frame.offsetWidth, h = frame.offsetHeight, c = q('.coin').offsetWidth, k = q('.coin').offsetHeight; R = { w, u: w * 1.12, x: -.06 * w, y: -.22 * (1.4 * w - h), c, cy: -.22 * (1.25 * c - k) }; }; // where .photo stands in the card (base.css)
    const soft = (v, len, n) => { const k = hold(v, len, n); return k + (v - k) * .32; }; // pulled over the edge it gives way a little, and springs back
    const paint = rest => {
      if (!img) return;
      const X = soft(x, bw * z, 1), Y = soft(y, bh * z, 1.25), at = (e, u, ox, oy) => { e.style.width = (z * bw * u).toFixed(2) + 'px'; e.style.transform = `translate(${(ox + X * u).toFixed(2)}px, ${(oy + Y * u).toFixed(2)}px)`; };
      d.classList.toggle('rest', !!rest);
      $$('.ghost img, .pic img', d).forEach(e => at(e, R.u, R.x, R.y));
      at(q('.coin img'), R.c, 0, R.cy); // the small one of the booking window
      bar.value = Math.log(z) / Math.log(MAX) * 100; bar.style.setProperty('--at', bar.value + '%');
      const dots = nw / (bw * z);
      tip.textContent = dots >= FEW ? `حرّكها ${coarse ? 'بإصبعك' : 'بالماوس'}، وكبّرها من الخط.` : z > 1.15 && nw / bw >= FEW ? 'هيج تطلع مو صافية. صغّرها شوية.' : 'هاي الصورة صغيرة وما تطلع صافية. الأحسن صورة أوضح.';
      tip.classList.toggle('warn', dots < FEW);
    };
    const settle = () => { x = hold(x, bw * z, 1); y = hold(y, bh * z, 1.25); paint(true); };
    /** Larger or smaller around a point of the card (in units), so that the thing under the finger stays there. */
    const zoom = (to, px = .5, py = .5) => { const n = Math.min(MAX, Math.max(1, to)); x = px - (px - x) * n / z; y = py - (py - y) * n / z; z = n; };
    const spot = (cx, cy) => { const f = frame.getBoundingClientRect(), k = f.width / R.w; return [((cx - f.left) / k - R.x) / R.u, ((cy - f.top) / k - R.y) / R.u]; };

    /* ---- what the window offers now: nothing yet, the present photo, or a new one being placed ---- */
    const buttons = () => {
      foot.innerHTML = img ? `<button type="button" class="b silver tap" data-keep>${icon('ok')}${soon ? 'تمام' : 'احفظ الصورة'}</button><button type="button" class="b dark tap" data-pick>صورة ثانية</button>`
        : shown ? `<button type="button" class="b silver tap" data-pick>${icon('camera')}غيّر الصورة</button><button type="button" class="b dark tap" data-gone>${icon('trash')}شيلها</button>`
          : `<button type="button" class="b silver tap" data-pick>${icon('camera')}اختار صورة</button>`;
      size.hidden = !img; tip.hidden = !img; d.classList.toggle('placing', !!img);
    };
    const face = () => {
      const one = u => `<img src="${esc(u)}" alt="" draggable="false">`;
      if (img) { q('.pic').innerHTML = one(url); q('.ghost').innerHTML = one(url); q('.coin span').innerHTML = one(url); }
      else { q('.pic').innerHTML = shown ? `<img class="photo" src="${esc(shown)}" alt="" draggable="false">` : `<img class="tool" src="${L.tool(S.c, b)}" alt="" draggable="false">`; q('.ghost').innerHTML = ''; q('.coin span').innerHTML = shown ? `<img class="still" src="${esc(shown)}" alt="" draggable="false">` : ''; }
      q('.coin').hidden = !img && !shown;
    };
    const turn = async change => { // the card turns round, and the new photo is on it
      if (calm || !frame.animate) return change();
      await frame.animate([{ transform: 'perspective(900px) rotateY(0)' }, { transform: 'perspective(900px) rotateY(90deg) scale(.96)' }], { duration: 190, easing: 'ease-in' }).finished.catch(() => {});
      change();
      frame.animate([{ transform: 'perspective(900px) rotateY(-90deg) scale(.96)' }, { transform: 'perspective(900px) rotateY(0)' }], { duration: 620, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    };
    async function place(f) {
      if (!f || busy) return;
      err.textContent = ''; busy = true; d.classList.add('load');
      try {
        const got = await read(f), w = got.naturalWidth, h = got.naturalHeight, k = Math.min(1, 1800 / Math.max(w, h));
        const small = URL.createObjectURL(await as(part(got, 0, 0, w, h, w * k, h * k), 'image/jpeg', .92)); // light enough to move without a stutter; the original is cut at the end
        const pre = new Image(); pre.src = small; await pre.decode().catch(() => {});
        if (!d.open) return URL.revokeObjectURL(small);
        await turn(() => {
          if (url) URL.revokeObjectURL(url);
          img = got; url = small; nw = w;
          const a = w / h; if (a >= .8) { bh = 1.25; bw = 1.25 * a; } else { bw = 1; bh = 1 / a; }
          z = 1; x = (1 - bw) / 2; y = (1.25 - bh) * .3; // faces sit in the upper part of a tall photo
          face(); buttons(); measure(); paint();
        });
      } catch (e) { err.textContent = e.mine || 'ما كدرنا نفتح هاي الصورة. جرّب صورة ثانية.'; } finally { busy = false; d.classList.remove('load'); }
    }
    const cut = () => { const dots = nw / (bw * z), w = Math.round(Math.min(OUT, Math.max(dots, 480))); return packed(part(img, -x * dots, -y * dots, dots, 1.25 * dots, w, Math.round(w * 1.25))); };

    /* ---- fingers, mouse, keys ---- */
    const P = new Map(); let last = null, tapAt = 0, far = 0;
    const now = () => { const a = [...P.values()], m = [a.reduce((n, p) => n + p[0], 0) / a.length, a.reduce((n, p) => n + p[1], 0) / a.length]; return { n: a.length, m, far: a.length > 1 ? Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) : 0 }; };
    const lean = (cx, cy) => { if (calm) return; const f = desk.getBoundingClientRect(); frame.style.setProperty('--tx', (((cx - f.left) / f.width) * 14 - 7).toFixed(2)); frame.style.setProperty('--ty', (((cy - f.top) / f.height) * 12 - 6).toFixed(2)); };
    const flat = () => { frame.style.removeProperty('--tx'); frame.style.removeProperty('--ty'); };
    desk.onpointerdown = e => {
      if (busy || e.button) return;
      try { desk.setPointerCapture(e.pointerId); } catch (er) { /* a pointer that is already gone */ }
      if (!P.size) far = 0;
      P.set(e.pointerId, [e.clientX, e.clientY]); last = now(); d.classList.add('held'); lean(e.clientX, e.clientY);
    };
    desk.onpointermove = e => {
      if (!P.has(e.pointerId)) return;
      P.set(e.pointerId, [e.clientX, e.clientY]); const n = now(); lean(...n.m);
      if (last && last.n === n.n) far += Math.hypot(n.m[0] - last.m[0], n.m[1] - last.m[1]) + Math.abs(n.far - last.far);
      if (img && last && last.n === n.n) {
        x += (n.m[0] - last.m[0]) / R.u; y += (n.m[1] - last.m[1]) / R.u;
        if (n.far && last.far) zoom(z * n.far / last.far, ...spot(...n.m));
        paint();
      }
      last = n;
    };
    const up = e => {
      if (!P.delete(e.pointerId)) return;
      if (P.size) { last = now(); return; }
      d.classList.remove('held'); flat(); last = null;
      if (!img) return;
      if (e.type === 'pointerup' && far < 9) { if (e.timeStamp - tapAt < 340) { tapAt = 0; zoom(z > 1.6 ? 1 : 2.2, ...spot(e.clientX, e.clientY)); } else tapAt = e.timeStamp; } // two quick taps
      settle();
    };
    desk.onpointerup = desk.onpointercancel = up;
    desk.addEventListener('wheel', e => { if (!img) return; e.preventDefault(); zoom(z * Math.exp(-e.deltaY * .0016), ...spot(e.clientX, e.clientY)); x = hold(x, bw * z, 1); y = hold(y, bh * z, 1.25); paint(); }, { passive: false });
    desk.onkeydown = e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k || !img) return; e.preventDefault(); x += k[0] * .03; y += k[1] * .03; settle(); };
    bar.oninput = () => { zoom(MAX ** (bar.value / 100), .5, .42); x = hold(x, bw * z, 1); y = hold(y, bh * z, 1.25); paint(); };
    pick.onchange = () => { const f = pick.files[0]; pick.value = ''; place(f); };
    d.ondragover = d.ondrop = e => { e.preventDefault(); if (e.type === 'drop') place(e.dataTransfer.files[0]); }; // the window is used again and again, so not addEventListener

    d.onclick = async e => {
      const t = e.target.closest('button'), D = t ? t.dataset : {};
      const r = d.getBoundingClientRect(), beside = e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
      if (beside || 'x' in D) return busy || close();
      if (busy) return;
      if (D.z) { zoom(z * 1.25 ** +D.z, .5, .42); settle(); }
      else if ('pick' in D) pick.click();
      else if ('keep' in D) { busy = true; await work(t, async () => { if (await keep(await cut())) close(); }, soon ? 'لحظة…' : 'نرفع الصورة…'); busy = false; }
      else if ('gone' in D && (soon || await ask(`تشيل صورة ${tx(b.name)} من الموقع؟`, 'شيلها', 'خليها'))) { busy = true; await work(t, async () => { if (await gone()) close(); }, 'لحظة…'); busy = false; }
    };
    d.oncancel = e => { e.preventDefault(); if (!busy) close(); };
    const again = () => { if (d.open) { measure(); paint(); } };
    function close(viaBack) {
      if (!d.open) return;
      removeEventListener('resize', again); shut1(viaBack); home();
      d.close(); d.innerHTML = ''; d.className = '';
      if (url) URL.revokeObjectURL(url);
    }
    face(); buttons();
    d.showModal(); const home = carry(d); // short messages must show above this window
    leave = () => close(true);
    shut1 = layer(() => { if (busy) return false; close(true); return true; });
    addEventListener('resize', again); measure();
    $('#fitTitle').focus({ preventScroll: true });
    if (file) place(file);
  }

  /* ================= the tab ================= */
  /** Puts a photo on a barber of the content and tells the server. The order of the list does not matter, so it can be tried again on newer content. */
  const put = async (id, url, said) => { let was = ''; const ok = await save(c => { const b = c.barbers.find(y => y.id === id); if (b) { was = b.photo; b.photo = url; } }, said, true); if (ok) { if (was && was !== url) drop(was); } else if (url) drop(url); return ok; };
  function openCard(id, file) {
    const b = S.c.barbers.find(x => x.id === id);
    if (!b) return;
    const flip = () => { const e = $(`[data-face="${CSS.escape(id)}"]`); if (e && !calm) { e.classList.remove('fresh'); void e.offsetWidth; e.classList.add('fresh'); } };
    fit({ b, file, shown: L.safePic(b.photo),
      keep: async blob => { const ok = await put(id, await upload(blob), `انحفظت صورة ${tx(b.name)} وصارت بالموقع`); setTimeout(flip, 60); return ok; },
      gone: async () => { const ok = await put(id, '', 'انشالت الصورة'); setTimeout(flip, 60); return ok; }
    });
  }
  const card = b => {
    const u = L.safePic(b.photo), name = esc(tx(b.name));
    return `<li><button type="button" class="face tap ${u ? '' : 'bare'}" data-face="${esc(b.id)}" aria-label="${u ? 'غيّر صورة' : 'ضيف صورة'} ${name}"><span class="plate">${u ? `<img class="photo" src="${esc(u)}" alt="" draggable="false">` : `<img class="tool" src="${L.tool(S.c, b)}" alt="" draggable="false">`}<span class="shine"></span><span class="n"><b>${name}</b><span class="b ${u ? 'dark' : 'silver'} small">${icon('camera')}${u ? 'غيّرها' : 'ضيف صورة'}</span></span></span></button></li>`;
  };
  function draw() {
    const team = S.c.barbers, have = team.filter(b => L.safePic(b.photo)).length, all = have === team.length, g = S.c.gallery;
    set('#pics', `<div class="wall"><div class="head"><h1>صور الحلاقين</h1><span class="tag ${all ? 'full' : ''}">${all ? icon('ok') + 'كاملة' : `${have} من ${team.length}`}</span></div>
        <p class="note">اضغط على الحلاق واختار صورته.</p>
        <ul class="faces">${team.map(card).join('')}</ul></div>
      <h2>صور من شغلكم</h2><p class="note">${g.length ? 'تطلع بالموقع بقسم «من شغلنا». اضغط على الصورة حتى ترتبها أو تحذفها.' : 'أول ما تضيف صورة، يطلع قسم «من شغلنا» بالموقع.'}</p>
      <ul class="shots"><li><button type="button" class="more tap" data-more>${icon('photo')}<b>ضيف صور</b></button></li>${g.map((u, i) => `<li><button type="button" class="tap" data-shot="${i}" aria-label="صورة ${i + 1}"><img src="${esc(L.safePic(u))}" alt="" loading="lazy" draggable="false"></button></li>`).join('')}</ul>`);
  }

  /* ---------- photos of the work ---------- */
  async function addShots(files) {
    const list = [...files].slice(0, 12), b = $('[data-more]');
    if (!list.length || b.classList.contains('busy')) return;
    if (S.c.gallery.length + list.length > 40) return toast('أكثر شي 40 صورة. احذف القديمات أول.', null, true);
    b.classList.add('busy'); $('b', b).textContent = 'نرفع الصور…';
    const urls = []; let bad = null;
    for (const f of list) try { urls.push(await upload(await smaller(f, 1600))); } catch (x) { bad = x; if (!x.mine) break; }
    try {
      if (urls.length) await save(c => { c.gallery = [...urls, ...c.gallery]; }, urls.length > 1 ? 'انضافن الصور' : 'انضافت الصورة', true);
      if (bad && urls.length) toast(`انرفعن ${urls.length} من ${list.length}. البقية جرّبهن مرة ثانية.`, null, true); else if (bad && bad.mine) toast(bad.mine, null, true); else if (bad) throw bad;
    } catch (x) { fail(x); }
    const n = $('[data-more]'); n.classList.remove('busy'); $('b', n).textContent = 'ضيف صور';
  }
  function openShot(i) {
    const u = S.c.gallery[i]; if (!u) return;
    sheet({
      title: 'صورة من شغلكم', body: `<img class="big" src="${esc(L.safePic(u))}" alt="">`,
      foot: `${i ? '<button type="button" class="b silver tap" data-first>خليها أول</button>' : ''}<button type="button" class="b dark tap" data-rm>${icon('trash')}احذفها</button>`,
      on: {
        async click(e) {
          const x = e.target.closest('button'), D = x ? x.dataset : {};
          if ('first' in D) await work(x, async () => { if (await save(c => { c.gallery = [u, ...c.gallery.filter(y => y !== u)]; }, 'صارت أول صورة', true)) shut(true); });
          else if ('rm' in D && await ask('تحذف هاي الصورة من الموقع؟', 'احذفها', 'خليها')) await work(x, async () => { if (await save(c => { c.gallery = c.gallery.filter(y => y !== u); }, 'انحذفت الصورة', true)) { drop(u); shut(true); } });
        }
      }
    });
  }

  /* ---------- presses, and files dropped from a computer's folder ---------- */
  const one = $('#onePhoto'), many = $('#manyPhotos'); let who = '';
  one.onchange = () => { const f = one.files[0]; one.value = ''; if (f) openCard(who, f); };
  many.onchange = () => { const f = [...many.files]; many.value = ''; addShots(f); };
  const root = $('#pics');
  root.addEventListener('click', e => {
    const t = e.target.closest('button'), D = t ? t.dataset : {};
    if (D.face) { const b = S.c.barbers.find(x => x.id === D.face); if (!b) return; if (L.safePic(b.photo)) openCard(b.id); else { who = b.id; one.click(); } }
    else if ('more' in D) many.click();
    else if (D.shot) openShot(+D.shot);
  });
  const over = e => e.target.closest && e.target.closest('[data-face], .shots');
  ['dragover', 'dragleave', 'drop'].forEach(k => root.addEventListener(k, e => {
    const t = over(e); $$('.over', root).forEach(x => x !== t && x.classList.remove('over'));
    if (!t) return;
    e.preventDefault(); t.classList.toggle('over', k === 'dragover');
    if (k === 'drop' && e.dataTransfer.files.length) { if (t.dataset.face) openCard(t.dataset.face, e.dataTransfer.files[0]); else addShots(e.dataTransfer.files); }
  }));
  return { draw, fit, upload, drop, close: () => leave() };
}
