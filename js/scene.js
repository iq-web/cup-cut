// The salon behind the whole page. It opens once: the ring of the mirror lights up, the C snips, the logo rises out of the glass, and the mirror glides to its place.
// All of it is one calm movement: the mirror is a full circle from the first moment to the last, and nothing in it turns, tips or bounces.
// After that it is alive: the mirror leans with the finger, the mouse or the way the phone is held, and a tap runs through the wall.
// Scrolling never draws anything: the picture of the first screen lies on the page and is carried off by the browser itself, and behind it stands
// a second canvas with the bare wall, painted once. Waves only run while the page rests; the first bit of scrolling ends them.
import { room, GLASS, WAVES } from './3d/room.js';
import LOGO from './3d/logo.js';

export const SITE = 2.05, DUR = 3.3; // when the words start to arrive, and when the opening is over (seconds)
const SKIP = 2, STEPS = [1, .78, .6, .46], FRAME = 1.06, DEEP = -1.1; // STEPS: pixels while moving, for slower devices. FRAME: the steel frame is that much wider than the ring. DEEP: a letter that is still under the glass
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), seg = (t, a, b) => clamp((t - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;
const io = t => (t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2), glideIn = t => t * t * t * (t * (6 * t - 15) + 10), out = t => 1 - (1 - t) ** 3, { sin, PI, abs, min, max, exp, sqrt } = Math;

/**
 * canvas: lies on the page behind the first screen. wall: fixed behind everything. slot: the round place of the mirror on the first screen. say: the words there (the light stays quiet behind them).
 * play: start with the opening. on.site(): the words may arrive. on.done(): the opening is over. on.lost(): no 3D here, or too slow for it.
 */
export function scene({ canvas, wall, slot, say, play, on }) {
  const V = room(canvas, LOGO), L = V.letters.map(h => ({ h, rx: 0, ry: 0, vx: 0, vy: 0 })), fine = !matchMedia('(pointer: coarse)').matches;
  let W = 0, H = 0, vh = 0, full = 1, level = 0, t = play ? 0 : DUR + 1, said = 0, last = 0, raf = 0, dead = false, held = false, paused = false;
  let home = null, was = null, glide = 1, bite = 9, avg = .016, slow = 0, drawn = 0, soft = false, idle = 0, clock = 0;
  let front = false, rolled = -1e9, waiting = 0, painted = ''; // front: the canvas stands in the window for a moment, to show waves further down the page
  const M = { x: 0, y: 0, vx: 0, vy: 0 }, aim = { x: 0, y: 0 }, drag = { on: false, x: 0, y: 0, px: 0, py: 0 }, light = { x: 0, y: 0, tx: 0, ty: 0, p: 0, to: 0 };
  let waves = [];
  const s = { far: 27, sweep: -20, shift: [.32, -.42, .5], letters: L.map(l => ({ x: l.h.x, y: l.h.y, z: .15, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1, jaw: 0, stroke: 1, show: true })) };

  /* ---------- sizes ---------- */
  const sure = e => { const b = e.getBoundingClientRect(); return b.width > 0 && b; };
  function fit() {
    const b = sure(slot);
    if (!b) return;
    // the picture reaches well below the mirror, however low the screen is, and fades into the wall there
    const foot = b.top + scrollY + b.height, css = document.documentElement.style;
    css.setProperty('--tall', Math.round(foot + b.height * .3) + 'px'); css.setProperty('--cut', Math.round(foot + b.height * .05) + 'px');
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const same = w === W && h === H, n = { x: b.left + b.width / 2, y: b.top + scrollY + b.height / 2, r: b.width / 2 / FRAME };
    W = w; H = h; vh = min(innerHeight, h);
    full = min(devicePixelRatio || 1, 3, sqrt((fine ? 5.2e6 : 2.4e6) / (w * h)));
    if (!same || !home) glide = 1;
    home = n;
    if (t >= DUR && !paused) paint();
    wake();
  }
  /** The words changed (another language): the mirror glides to its new place. */
  function move() {
    const b = sure(slot);
    if (dead || !home || !b) return;
    const now = at(1); was = { x: now.x, y: now.y, r: now.r };
    fit();
    if (abs(was.x - home.x) + abs(was.y - home.y) + abs(was.r - home.r) > 4) glide = 0;
    wake();
  }
  /** Where the mirror is on the page: from the middle (go 0) to its place (go 1). */
  function at(go) {
    const e = glide < 1 ? glideIn(glide) : 1, h = home, w = glide < 1 ? was : home;
    const b = { x: mix(w.x, h.x, e), y: mix(w.y, h.y, e), r: mix(w.r, h.r, e) };
    return go >= 1 ? b : { x: mix(W / 2, b.x, go), y: mix(vh * .47, b.y, go), r: mix(min(W * .42, vh * .4), b.r, go) };
  }

  /* ---------- one moment ---------- */
  function step(dt) {
    const go = glideIn(seg(t, SKIP, 3.05)), live = seg(t, 2.7, DUR), P = at(go), calm = 1 - seg(idle, 14, 20);
    clock += dt * calm; idle += dt;
    // the mirror hangs on a spring: it leans to the pointer and swings back
    const tx = drag.on ? drag.x : aim.x * .20, ty = drag.on ? drag.y : aim.y * .13;
    M.vx += ((tx - M.x) * 70 - M.vx * 9) * dt; M.vy += ((ty - M.y) * 70 - M.vy * 9) * dt; M.x += M.vx * dt; M.y += M.vy * dt;
    const swing = abs(M.vx) + abs(M.vy) + abs(tx - M.x) + abs(ty - M.y) > .0015;
    const yaw = -(M.x + sin(clock * .55) * .05) * live, pitch = (M.y + sin(clock * .42 + 1) * .03) * live;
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
    s.near = !front; s.moved = true;
    s.turn = [mix(-1.5, 0, io(seg(t, .7, 2.6))) + yaw * -1.6, pitch * 1.2]; s.touch = [light.x, light.y, light.p * live];
    const b = say && sure(say); s.veil = b ? [b.left + b.width / 2, b.top + scrollY + b.height / 2 + (1 - go) * H, b.width / 2, b.height / 2] : [-999, -999, 1, 1];
    s.halos = []; const wide = W > 900, q = .565; s.lamps = [[wide ? W * .02 : -40, vh * (.74 + .2 * q), wide ? 5 : 4, wide ? .42 : .34], [wide ? W * .98 : W + 40, vh * (.70 - .22 * q), wide ? 5 : 4, wide ? .42 : .34]];
    s.waves = waves.map(w => [w.x, w.y, w.age, w.p]);
    return t < DUR || glide < 1 || moving || bite < .9 || swing && s.near || lamps || waves.length > 0;
  }
  /** The bare wall, once: it stands still behind the page. */
  function paint() {
    const key = [W, H, home.x, home.r, full].map(v => v.toFixed(2)).join();
    if (!wall || key === painted) return;
    painted = key; step(0);
    V.draw({ ...s, dpr: full, w: W, h: H, mirror: at(1), yaw: 0, pitch: 0, far: 27, near: false, arc: 0, power: 0, halos: [], waves: [], touch: [0, 0, 0], veil: [-999, -999, 1, 1] });
    wall.width = canvas.width; wall.height = canvas.height; wall.getContext('2d', { alpha: false }).drawImage(canvas, 0, 0);
    step(0); draw(full);
  }
  const far = () => scrollY > home.y + home.r * 1.25; // the mirror is out of sight
  function stand(v) { if (front === v) return; front = v; canvas.classList.toggle('front', v); step(0); draw(full); }
  const rolling = () => performance.now() - rolled < 160;
  const draw = ratio => { s.dpr = ratio; V.draw(s); soft = ratio < full - .01; drawn = performance.now(); };

  /* ---------- the clock ---------- */
  function advance(until) {
    let moving = false;
    do { const d = clamp(until - t, 0, 1 / 60); t += d; moving = step(d); } while (t < until - 1e-6);
    while (said < 2 && t >= [SITE, DUR][said]) [on.site, on.done][said++]();
    return moving;
  }
  function wake() { if (!raf && !waiting && !dead && !held) { raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0;
    if (dead || held || !home) return;
    if (paused || document.hidden) { last = 0; return; }
    if (t >= DUR && rolling()) { last = 0; waiting = setTimeout(() => { waiting = 0; wake(); }, 170); return; }
    if (t >= DUR && far() && !front) { last = 0; return; } // nothing of it is in sight
    const first = !last, raw = first ? .016 : (now - last) / 1000; last = now;
    const dt = min(raw, slow > .3 ? .2 : .05), moving = advance(t + dt);
    if (moving) {
      draw(max(.7, full * STEPS[level]));
      if (!first && measure(raw)) return;
      return wake();
    }
    // nothing moves: a sharp picture, then either a quiet sway or rest
    if (front) { stand(false); last = 0; return; }
    if (soft) { draw(full); last = 0; }
    if (level === 0 && idle < (fine ? 20 : 7)) { if (now - drawn > 30) draw(full); wake(); } else last = 0;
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
    dead = true; cancelAnimationFrame(raf); clearTimeout(waiting); ro.disconnect(); removeEventListener('deviceorientation', tilt);
    const x = V.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
    on.lost();
  }

  /* ---------- fingers ---------- */
  function ripple(x, y, p = 1) { if (dead || rolling() || document.documentElement.classList.contains('calm')) return; stand(far()); waves.unshift({ x, y: front ? y : y + scrollY, p, age: 0 }); waves.length = min(waves.length, WAVES); idle = 0; wake(); }
  /** A press on the mirror: the letter under the finger tips over, and the C bites. */
  function poke(x, y) {
    const P = at(1), k = 5.75 / P.r, X = (x - P.x) * k, Y = (P.y - y - scrollY) * k;
    if (X * X + Y * Y > 40) return;
    let i = 0, d = 1e9; L.forEach((l, n) => { const q = (l.h.x - X) ** 2 + (l.h.y - Y) ** 2; if (q < d) { d = q; i = n; } });
    if (d < 5) { L[i].vy += clamp((X - L[i].h.x) * 5, -6, 6) || 3; L[i].vx -= clamp((Y - L[i].h.y) * 4, -4, 4); if (i % 3 === 0) bite = 0; }
    M.vx += X * .16; M.vy -= Y * .12;
  }
  const still = () => t >= DUR && !paused;
  let press = null; // a finger that is down; only when it leaves again without having moved or scrolled was it a tap
  addEventListener('pointerdown', e => {
    if (dead || !still()) return;
    const on = e.target.closest && e.target.closest('#slot');
    press = rolling() ? null : { x: e.clientX, y: e.clientY, at: performance.now(), top: scrollY, on, p: e.target.closest && e.target.closest('button, a') ? .8 : .4 };
    if (on && press) { drag.on = true; drag.px = e.clientX; drag.py = e.clientY; drag.x = M.x; drag.y = M.y; drag.sx = M.x; }
  }, { passive: true });
  addEventListener('pointermove', e => {
    if (dead) return;
    if (!fine && !drag.on) return;
    light.tx = e.clientX; light.ty = e.clientY + scrollY; idle = 0;
    if (fine) { aim.x = clamp(e.clientX / W * 2 - 1, -1, 1); aim.y = clamp(e.clientY / vh * 2 - 1, -1, 1); light.to = .26; }
    if (drag.on) { drag.x = clamp(drag.sx + (e.clientX - drag.px) * .006, -.8, .8); drag.y = clamp((e.clientY - drag.py) * .004, -.3, .3); }
    wake();
  }, { passive: true });
  const lift = e => {
    const q = press; press = null;
    if (q && e.type === 'pointerup' && still() && !rolling() && scrollY === q.top && abs(e.clientX - q.x) + abs(e.clientY - q.y) < 12 && performance.now() - q.at < 600) { ripple(q.x, q.y, q.p); if (q.on) poke(q.x, q.y); }
    drag.on = false; if (!fine || e.type === 'blur') light.to = 0; wake(); };
  ['pointerup', 'pointercancel', 'blur'].forEach(k => addEventListener(k, lift));
  document.addEventListener('pointerleave', () => { aim.x = aim.y = 0; light.to = 0; wake(); });
  // where the browser gives it without a question, the mirror follows the way the phone is held; whatever way that is for a while becomes the middle
  let rest = null;
  function tilt(e) {
    if (e.gamma == null || paused || rolling() || !home || far()) return;
    if (!rest) rest = { g: e.gamma, b: e.beta };
    rest.g += (e.gamma - rest.g) * .01; rest.b += (e.beta - rest.b) * .01;
    const x = clamp((e.gamma - rest.g) / 22, -1, 1), y = clamp((e.beta - rest.b) / 22, -1, 1);
    if (abs(x - aim.x) + abs(y - aim.y) < .03) return;
    aim.x = x; aim.y = y; idle = min(idle, 6); wake();
  }
  if (!fine && window.DeviceOrientationEvent && !DeviceOrientationEvent.requestPermission) addEventListener('deviceorientation', tilt);

  addEventListener('scroll', () => {
    rolled = performance.now(); press = null; drag.on = false;
    if (dead || t < DUR || !home) return;
    idle = min(idle, 4);
    if (waves.length || front) { waves = []; light.to = light.p = 0; if (front) stand(false); else { step(0); draw(full); } } // once, then nothing until the page rests
    wake();
  }, { passive: true });
  document.addEventListener('visibilitychange', () => { last = 0; if (!document.hidden) wake(); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); });
  const ro = new ResizeObserver(fit); [canvas, slot, say].forEach(e => e && ro.observe(e));
  fit();
  if (!home) throw new Error('no place for the mirror');
  if (!play) { advance(t + 1e-3); }
  if (!paused) paint();
  step(0); draw(play ? max(.7, full) : full);
  wake();

  return {
    move, ripple, snip() { bite = 0; idle = 0; wake(); },
    skip() { if (t < SKIP) { advance(SKIP); wake(); } },
    pause(v) { if (v && !paused && !dead) { waves = []; if (front) stand(false); else { step(0); draw(full); } } paused = v; if (!v) { last = 0; wake(); } },
    get time() { return t; }, get level() { return level; }, get moving() { return !!raf; },
    /** for the checks: stop the clock and draw one exact moment */
    at(until, ratio = full) { held = true; if (until < t) { t = 0; waves = []; clock = 0; } advance(until); step(0); draw(ratio); },
    run() { held = false; last = 0; wake(); }
  };
}
