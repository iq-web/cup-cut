// The salon behind the whole page. It opens once: the ring of the mirror lights up, the C snips, the logo rises out of the glass, and the mirror glides to its place.
// All of it is one calm movement: the mirror is a full circle from the first moment to the last, and nothing in it turns, tips or bounces.
// After that it is alive: the mirror leans with the finger, the mouse or the way the phone is held, every press runs through the wall,
// and the cards of the page glow on it. It draws only when something moves, and always ends on a perfectly sharp picture.
import { room, GLASS, HALOS, WAVES } from './3d/room.js';
import LOGO from './3d/logo.js';

export const SITE = 2.05, DUR = 3.3; // when the words start to arrive, and when the opening is over (seconds)
const SKIP = 2, STEPS = [1, .78, .6, .46], FRAME = 1.06, DEEP = -1.1; // STEPS: pixels while moving, for slower devices. FRAME: the steel frame is that much wider than the ring. DEEP: a letter that is still under the glass
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), seg = (t, a, b) => clamp((t - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;
const io = t => (t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2), glideIn = t => t * t * t * (t * (6 * t - 15) + 10), out = t => 1 - (1 - t) ** 3, { sin, PI, abs, min, max, exp, sqrt } = Math;

/**
 * canvas: fixed behind the page. slot: the round place of the mirror on the first screen. say: the words there (the light stays quiet behind them).
 * play: start with the opening. on.site(): the words may arrive. on.done(): the opening is over. on.lost(): no 3D here, or too slow for it.
 */
export function scene({ canvas, slot, say, play, on }) {
  const V = room(canvas, LOGO), L = V.letters.map(h => ({ h, rx: 0, ry: 0, vx: 0, vy: 0 })), fine = !matchMedia('(pointer: coarse)').matches;
  let W = 0, H = 0, vh = 0, full = 1, level = 0, t = play ? 0 : DUR + 1, said = 0, last = 0, raf = 0, dead = false, held = false, paused = false;
  let home = null, was = null, glide = 1, bite = 9, avg = .016, slow = 0, drawn = 0, stirred = 0, seenY = -1, soft = false, idle = 0, clock = 0;
  const M = { x: 0, y: 0, vx: 0, vy: 0 }, aim = { x: 0, y: 0 }, drag = { on: false, x: 0, y: 0, px: 0, py: 0 }, light = { x: 0, y: 0, tx: 0, ty: 0, p: 0, to: 0 };
  let waves = [], halos = [];
  const s = { far: 27, sweep: -20, shift: [.32, -.42, .5], letters: L.map(l => ({ x: l.h.x, y: l.h.y, z: .15, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1, jaw: 0, stroke: 1, show: true })) };

  /* ---------- sizes ---------- */
  const sure = e => { const b = e.getBoundingClientRect(); return b.width > 0 && b; };
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight, b = sure(slot);
    if (!w || !h || !b) return;
    const same = w === W && h === H, n = { x: b.left + b.width / 2, y: b.top + scrollY + b.height / 2, r: b.width / 2 / FRAME };
    W = w; H = h; vh = min(innerHeight, h);
    full = min(devicePixelRatio || 1, 3, sqrt((fine ? 5.2e6 : 3.5e6) / (w * h)));
    if (!same || !home) glide = 1;
    home = n;
    wake();
  }
  /** The words changed (another language): the mirror glides to its new place. */
  function move() {
    const b = sure(slot);
    if (dead || !home || !b) return;
    const now = at(1); was = { x: now.x, y: now.y + scrollY, r: now.r };
    fit();
    if (abs(was.x - home.x) + abs(was.y - home.y) + abs(was.r - home.r) > 4) glide = 0;
    find();
  }
  /** Where the mirror is on the screen: from the middle (go 0) to its place on the page (go 1). */
  function at(go) {
    const e = glide < 1 ? glideIn(glide) : 1, h = home, w = glide < 1 ? was : home, gone = clamp(scrollY / (home.y + home.r));
    const b = { x: mix(w.x, h.x, e), y: mix(w.y, h.y, e) - scrollY, r: mix(w.r, h.r, e) * (1 - .10 * gone) };
    return go >= 1 ? b : { x: mix(W / 2, b.x, go), y: mix(vh * .47, b.y, go), r: mix(min(W * .42, vh * .4), b.r, go) };
  }

  /* ---------- cards that glow on the wall ---------- */
  const near = new Set(), curve = new WeakMap();
  const eyes = new IntersectionObserver(es => { es.forEach(e => (e.isIntersecting ? near.add(e.target) : near.delete(e.target))); wake(); }, { rootMargin: '80px' });
  function find() { eyes.disconnect(); near.clear(); document.querySelectorAll('[data-halo]').forEach(e => { curve.set(e, parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0); eyes.observe(e); }); }
  function glow() {
    halos = [...near].map(e => { const b = e.getBoundingClientRect(), k = parseFloat(e.style.getPropertyValue('--glow') || 1); return { a: [b.left + b.width / 2, b.top + b.height / 2, b.width / 2, b.height / 2, min(curve.get(e) || 0, b.width / 2, b.height / 2), e.dataset.halo * k], d: abs(b.top + b.height / 2 - vh / 2) + abs(b.left + b.width / 2 - W / 2) * .5 }; })
      .filter(x => x.a[2] > 0 && x.a[5] > .01).sort((a, b) => a.d - b.d).slice(0, HALOS).map(x => x.a);
  }

  /* ---------- one moment ---------- */
  function step(dt) {
    const go = glideIn(seg(t, SKIP, 3.05)), live = seg(t, 2.7, DUR), y = scrollY, P = at(go), gone = clamp(y / (home.y + home.r)), calm = 1 - seg(idle, 14, 20);
    clock += dt * calm; idle += dt;
    // the mirror hangs on a spring: it leans to the pointer and swings back
    const tx = drag.on ? drag.x : aim.x * .20, ty = drag.on ? drag.y : aim.y * .13;
    M.vx += ((tx - M.x) * 70 - M.vx * 9) * dt; M.vy += ((ty - M.y) * 70 - M.vy * 9) * dt; M.x += M.vx * dt; M.y += M.vy * dt;
    const swing = abs(M.vx) + abs(M.vy) + abs(tx - M.x) + abs(ty - M.y) > .0015, still = 1 - .75 * gone;
    const yaw = -(M.x + sin(clock * .55) * .05) * live * still, pitch = (M.y + sin(clock * .42 + 1) * .03) * live * still - .15 * sin(PI * gone);
    // the light under the finger
    const k = 1 - exp(-dt * 9); light.x += (light.tx - light.x) * k; light.y += (light.ty - light.y) * k; light.p += (light.to - light.p) * (1 - exp(-dt * 5));
    const lamps = abs(light.tx - light.x) + abs(light.ty - light.y) > .6 || abs(light.to - light.p) > .004;
    waves.forEach(w => { w.age += dt; }); waves = waves.filter(w => w.age < 2.6);
    if (glide < 1) glide = min(1, glide + dt / 1.05);
    bite += dt;

    // the C comes first, large: it rises out of the glass, opens and snips; then it draws back to its place while the others rise in theirs, one after another
    const up = out(seg(t, .55, 1.15)), home1 = io(seg(t, 1.24, 1.94)), open = sin(seg(t, .88, 1.28) * PI) * .42;
    const again = sin(clamp(bite / .34) * PI) + .8 * sin(clamp((bite - .4) / .3) * PI);
    let moving = false;
    L.forEach((l, i) => {
      const o = s.letters[i], col = i % 3, c = col === 0;
      l.vx += (-75 * l.rx - 6 * l.vx) * dt; l.vy += (-75 * l.ry - 6 * l.vy) * dt; l.rx += l.vx * dt; l.ry += l.vy * dt;
      if (abs(l.rx) + abs(l.ry) + (abs(l.vx) + abs(l.vy)) * .1 > .0012) moving = true;
      o.x = l.h.x; o.y = l.h.y; o.z = .15; o.rx = l.rx; o.ry = l.ry; o.sx = o.sy = o.sz = 1; o.show = true; o.under = t < DUR ? GLASS : -99; o.shade = 1; o.jaw = c ? again : 0; o.stroke = io(seg(t, 2.3 + i * .06, 2.95 + i * .06));
      if (t < DUR) {
        if (i === 0) {
          o.sx = o.sy = o.sz = mix(1.5, 1, home1); o.x = mix(0, l.h.x, home1); o.y = mix(0, l.h.y, home1); o.z = mix(DEEP * 1.5, .15, up); o.shade = up; o.jaw -= open; o.show = t > .55;
        } else {
          const a = 1.66 + col * .09 + (i > 2 ? .07 : 0), e = out(seg(t, a, a + .75));
          o.z = mix(DEEP, .15, e); o.shade = e; o.show = t > a;
        }
      }
    });

    s.w = W; s.h = H; s.mirror = P; s.yaw = yaw; s.pitch = pitch; s.far = mix(19, 27, io(seg(t, 0, 2.6)));
    s.arc = io(seg(t, .05, .85)) * 1.06; s.lit = out(seg(t, .58, 1.1)); s.power = 1; s.sweep = mix(-10, 12, io(seg(t, .7, 1.85))) + (t > DUR ? 40 : 0);
    s.near = P.y + P.r * 1.4 > 0 && P.y - P.r * 1.4 < H; s.moved = true;
    s.turn = [mix(-1.5, 0, io(seg(t, .7, 2.6))) + yaw * -1.6, pitch * 1.2]; s.touch = [light.x, light.y, light.p * live];
    const b = say && sure(say); s.veil = b ? [b.left + b.width / 2, b.top + b.height / 2 + (1 - go) * H, b.width / 2, b.height / 2] : [-999, -999, 1, 1];
    glow(); s.halos = halos.map(a => [...a.slice(0, 5), a[5] * go]);
    const wide = W > 900, q = sin(y * .0023 + .6); s.lamps = [[wide ? W * .02 : -40, vh * (.74 + .2 * q), wide ? 5 : 4, wide ? .42 : .34], [wide ? W * .98 : W + 40, vh * (.70 - .22 * q), wide ? 5 : 4, wide ? .42 : .34]];
    s.waves = waves.map(w => [w.x, w.y, w.age, w.p]);
    return t < DUR || glide < 1 || moving || bite < .9 || swing && s.near || lamps || waves.length > 0;
  }
  const draw = ratio => { s.dpr = ratio; V.draw(s); soft = ratio < full - .01; drawn = performance.now(); };

  /* ---------- the clock ---------- */
  function advance(until) {
    let moving = false;
    do { const d = clamp(until - t, 0, 1 / 60); t += d; moving = step(d); } while (t < until - 1e-6);
    while (said < 2 && t >= [SITE, DUR][said]) [on.site, on.done][said++]();
    return moving;
  }
  function wake() { if (!raf && !dead && !held) { raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0;
    if (dead || held || !home) return;
    if (paused || document.hidden) { last = 0; return; }
    const first = !last, raw = first ? .016 : (now - last) / 1000, y = scrollY, scrolled = y !== seenY; last = now;
    const dt = min(raw, slow > .3 ? .2 : .05), moving = advance(t + dt) || scrolled || now - stirred < 90;
    seenY = y;
    if (moving) {
      draw(max(.7, full * STEPS[level]));
      if (!first && measure(raw)) return;
      return wake();
    }
    // nothing moves: a sharp picture, then either a quiet sway or rest
    if (soft) { draw(full); last = 0; }
    if (level === 0 && s.near && idle < 20) { if (now - drawn > 30) draw(full); wake(); } else last = 0;
  }
  /** A slow device gets fewer pixels while things move; one that cannot follow at all gets the still picture. */
  function measure(raw) {
    avg += (min(raw, .3) - avg) * .12; slow = raw > .1 ? slow + raw : max(0, slow - raw * 2);
    if (avg > .025 && level < STEPS.length - 1) { level++; avg = .016; slow = 0; }
    else if (slow > 1.6 && level === STEPS.length - 1) { stop(); return true; }
    return false;
  }
  function stop() {
    if (dead) return;
    dead = true; cancelAnimationFrame(raf); ro.disconnect(); eyes.disconnect(); removeEventListener('deviceorientation', tilt);
    const x = V.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
    on.lost();
  }

  /* ---------- fingers ---------- */
  function ripple(x, y, p = 1) { if (dead) return; waves.unshift({ x, y, p, age: 0 }); waves.length = min(waves.length, WAVES); idle = 0; wake(); }
  /** A press on the mirror: the letter under the finger tips over, and the C bites. */
  function poke(x, y) {
    const P = at(1), k = 5.75 / P.r, X = (x - P.x) * k, Y = (P.y - y) * k;
    if (X * X + Y * Y > 40) return;
    let i = 0, d = 1e9; L.forEach((l, n) => { const q = (l.h.x - X) ** 2 + (l.h.y - Y) ** 2; if (q < d) { d = q; i = n; } });
    if (d < 5) { L[i].vy += clamp((X - L[i].h.x) * 5, -6, 6) || 3; L[i].vx -= clamp((Y - L[i].h.y) * 4, -4, 4); if (i % 3 === 0) bite = 0; }
    M.vx += X * .16; M.vy -= Y * .12;
  }
  const still = () => t >= DUR && !paused;
  addEventListener('pointerdown', e => {
    if (dead || !still()) return;
    light.tx = e.clientX; light.ty = e.clientY; light.to = .30; if (light.p < .02) { light.x = light.tx; light.y = light.ty; }
    const on = e.target.closest && e.target.closest('#slot');
    ripple(e.clientX, e.clientY, e.target.closest && e.target.closest('button, a') ? 1 : .6);
    if (on) { drag.on = true; drag.px = e.clientX; drag.py = e.clientY; drag.x = M.x; drag.y = M.y; drag.sx = M.x; poke(e.clientX, e.clientY); }
  }, { passive: true });
  addEventListener('pointermove', e => {
    if (dead) return;
    light.tx = e.clientX; light.ty = e.clientY; idle = 0;
    if (fine) { aim.x = clamp(e.clientX / W * 2 - 1, -1, 1); aim.y = clamp(e.clientY / vh * 2 - 1, -1, 1); light.to = .26; }
    if (drag.on) { drag.x = clamp(drag.sx + (e.clientX - drag.px) * .006, -.8, .8); drag.y = clamp((e.clientY - drag.py) * .004, -.3, .3); }
    wake();
  }, { passive: true });
  const lift = e => { drag.on = false; if (!fine || e.type === 'blur') light.to = 0; wake(); };
  ['pointerup', 'pointercancel', 'blur'].forEach(k => addEventListener(k, lift));
  document.addEventListener('pointerleave', () => { aim.x = aim.y = 0; light.to = 0; wake(); });
  // where the browser gives it without a question, the mirror follows the way the phone is held; whatever way that is for a while becomes the middle
  let rest = null;
  function tilt(e) {
    if (e.gamma == null) return;
    if (!rest) rest = { g: e.gamma, b: e.beta };
    rest.g += (e.gamma - rest.g) * .01; rest.b += (e.beta - rest.b) * .01;
    const x = clamp((e.gamma - rest.g) / 22, -1, 1), y = clamp((e.beta - rest.b) / 22, -1, 1);
    if (abs(x - aim.x) + abs(y - aim.y) < .012) return;
    aim.x = x; aim.y = y; idle = min(idle, 6); wake();
  }
  if (!fine && window.DeviceOrientationEvent && !DeviceOrientationEvent.requestPermission) addEventListener('deviceorientation', tilt);

  addEventListener('scroll', () => { idle = 0; wake(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { last = 0; if (!document.hidden) { seenY = -1; wake(); } });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); });
  const ro = new ResizeObserver(fit); [canvas, slot, say].forEach(e => e && ro.observe(e));
  fit(); find();
  if (!home) throw new Error('no place for the mirror');
  if (!play) { advance(t + 1e-3); }
  step(0); draw(play ? max(.7, full) : full);
  wake();

  return {
    move, find, ripple, snip() { bite = 0; idle = 0; wake(); },
    skip() { if (t < SKIP) { advance(SKIP); wake(); } },
    /** Something of the page moves by itself (the row of barbers, the window): follow it for a moment. */
    stir() { stirred = performance.now(); idle = 0; wake(); },
    pause(v) { if (v && !paused && !dead) { waves = []; step(0); draw(full); } paused = v; if (!v) { seenY = -1; last = 0; wake(); } },
    get time() { return t; }, get level() { return level; }, get moving() { return !!raf; },
    /** for the checks: stop the clock and draw one exact moment */
    at(until, ratio = full) { held = true; if (until < t) { t = 0; waves = []; clock = 0; } advance(until); step(0); draw(ratio); },
    run() { held = false; last = 0; wake(); }
  };
}
