// How everything answers a finger or the mouse: buttons and cards give way a little under the press and come back; cards of the page glide up as they come into sight.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const clamp = (v, m) => Math.max(-m, Math.min(m, v));

/** Tips `e` towards the point (x, y). deep: how far, in degrees at its edge. */
function tip(e, x, y, deep, size) {
  const b = e.getBoundingClientRect();
  if (!b.width) return;
  const lean = deep * Math.min(1, 150 / Math.max(b.width, b.height) + .25); // a large card moves less than a small button
  e.style.setProperty('--tx', (clamp((x - b.left) / b.width * 2 - 1, 1) * lean).toFixed(2));
  e.style.setProperty('--ty', (clamp((y - b.top) / b.height * 2 - 1, 1) * lean).toFixed(2));
  e.style.setProperty('--ts', size);
}
const free = e => { e.classList.remove('down'); ['--tx', '--ty', '--ts'].forEach(k => e.style.removeProperty(k)); };

export function touch() {
  if (calm) return;
  let held = null, over = null, soon = 0;
  const tap = t => { const e = t && t.closest && t.closest('.tap'); return e && !e.disabled ? e : null; };
  addEventListener('pointerdown', e => { const b = tap(e.target); if (!b) return; const { clientX: x, clientY: y } = e, go = () => { held = b; b.classList.add('down'); tip(b, x, y, 6, .982); }; clearTimeout(soon); if (e.pointerType === 'touch') soon = setTimeout(go, 90); else go(); }, { passive: true }); // a finger that only scrolls presses nothing
  addEventListener('scroll', () => clearTimeout(soon), { passive: true, capture: true });
  ['pointerup', 'pointercancel', 'blur', 'dragend'].forEach(k => addEventListener(k, () => { clearTimeout(soon); if (held) { free(held); held = null; } }));
  if (!fine) return;
  // with a mouse things already lean a little before they are pressed
  addEventListener('pointermove', e => {
    if (held || e.pointerType === 'touch') return;
    const b = tap(e.target);
    if (over && over !== b) free(over);
    over = b;
    if (b) tip(b, e.clientX, e.clientY, 4, 1.006);
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (over) { free(over); over = null; } });
}

/** Things marked [data-rise] glide up into place when they come into sight. Nothing is hidden before, it only stands lower and darker. */
export function rise(root = document) {
  if (calm || !window.IntersectionObserver) return;
  const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { o.unobserve(e.target); e.target.classList.add('up'); e.target.addEventListener('transitionend', () => e.target.classList.remove('low', 'up'), { once: true }); } }), { rootMargin: '0px 0px -7% 0px' });
  root.querySelectorAll('[data-rise]').forEach(e => { const b = e.getBoundingClientRect(); if (b.top > innerHeight * .93) { e.classList.add('low'); o.observe(e); } });
}

/** A browser may scroll to something that is still turning into place and leave its frame out of line for good.
    `frames` never scroll at all, `rows` only up and down. (Newer browsers cannot scroll the frames anyway: overflow: clip.) */
export const still = (frames, rows) => document.addEventListener('scroll', e => {
  const x = e.target;
  if (!x.matches || !x.matches(frames + ', ' + rows)) return;
  if (x.scrollLeft) x.scrollLeft = 0;
  if (x.scrollTop && x.matches(frames)) x.scrollTop = 0;
}, true);

/** The further a list in a window is scrolled, the softer its upper edge: what goes up fades away under the head instead of being cut with a line. */
export const soft = rows => document.addEventListener('scroll', e => {
  const s = e.target, f = s.matches?.(rows) ? Math.round(Math.min(26, Math.max(0, s.scrollTop))) + 'px' : '';
  if (!f || s.style.getPropertyValue('--fade') === f) return;
  s.style.setProperty('--fade', f); s.classList.toggle('under', f !== '0px');
}, { capture: true, passive: true });
