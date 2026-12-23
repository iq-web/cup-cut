// Cuts the letters of the logo out of thick steel: a flat face, a polished bevel along every edge and straight sides.
// The file made by assets/mesh/logo.py holds only the outlines; points and triangles are worked out here.
import Delaunator from './delaunator.js';
import { BEVEL } from './logo.js';

const S = 1 / 100;                        // drawing px -> scene units
const HIGH = 9, DEEP = 26, SOFT = .7;     // px: how far the bevel rises, how far the sides go down, how round the edge between bevel and face is
export const FACE = HIGH * S;             // height of the flat face over the middle of a letter

// base64 -> zigzag varints -> running sums, one block of n numbers per column, in tenths
function columns(shape, count) {
  const bytes = Uint8Array.from(atob(shape.p), c => c.charCodeAt(0)), out = [];
  let at = 0;
  for (let c = 0; c < count; c++) {
    const col = new Float32Array(shape.n);
    let sum = 0;
    for (let i = 0; i < shape.n; i++) {
      let v = 0, shift = 0, b;
      do { b = bytes[at++]; v |= (b & 127) << shift; shift += 7; } while (b & 128);
      sum += v & 1 ? -(v + 1) / 2 : v / 2;
      col[i] = sum / 10;
    }
    out.push(col);
  }
  return out;
}

// Fills the space inside the rings of points; a triangle belongs to it when its middle is inside an odd number of rings.
function fill(x, y, rings) {
  const n = x.length, pts = new Float64Array(n * 2), out = [];
  for (let i = 0; i < n; i++) { pts[i * 2] = x[i]; pts[i * 2 + 1] = y[i]; }
  const t = new Delaunator(pts).triangles;
  const inside = (px, py) => {
    let odd = false, from = 0;
    for (const len of rings) {
      for (let i = from, j = from + len - 1; i < from + len; j = i++) if ((y[i] > py) !== (y[j] > py) && px < (x[j] - x[i]) * (py - y[i]) / (y[j] - y[i]) + x[i]) odd = !odd;
      from += len;
    }
    return odd;
  };
  for (let k = 0; k < t.length; k += 3) {
    const a = t[k], b = t[k + 1], c = t[k + 2], area = (x[b] - x[a]) * (y[c] - y[a]) - (x[c] - x[a]) * (y[b] - y[a]);
    if (Math.abs(area) < 1e-3 || !inside((x[a] + x[b] + x[c]) / 3, (y[a] + y[b] + y[c]) / 3)) continue;
    if (area > 0) out.push(a, b, c); else out.push(a, c, b);
  }
  return out;
}

/**
 * One letter, or one jaw of the C. ox, oy move it, in scene units.
 * Seven numbers a point: x y z, normal x y z, and k: -1 sides and bevel, -2 the flat face, or for its white strokes: number + how far along the stroke (0..1).
 */
export function solid(shape, ox = 0, oy = 0) {
  const [x, y, turn, room] = columns(shape, 4), n = shape.n, v = [], idx = [], q = Math.hypot(HIGH, BEVEL);
  const put = (i, d, z, a, c, k) => { const w = turn[i] * Math.PI / 180, u = Math.cos(w), s = Math.sin(w); v.push((x[i] + u * d) * S + ox, (y[i] + s * d) * S + oy, z * S, -u * a, -s * a, c, k); };
  const full = i => room[i] > BEVEL - .3;     // where a pointed end leaves no room, the two bevels meet in a ridge and there is no face
  // rings of points, from the back edge over the front edge up to the face
  const rings = [i => put(i, 0, -DEEP, 1, 0, -1), i => put(i, 0, 0, 1, 0, -1), i => put(i, 0, 0, HIGH / q, BEVEL / q, -1),
    i => { const d = full(i) ? room[i] - SOFT : room[i]; put(i, d, HIGH * d / BEVEL, HIGH / q, BEVEL / q, -1); },
    i => (full(i) ? put(i, room[i] + SOFT, HIGH, 0, 1, -2) : put(i, room[i], HIGH * room[i] / BEVEL, HIGH / q, BEVEL / q, -1))];
  rings.forEach(one => { for (let i = 0; i < n; i++) one(i); });
  let from = 0;
  for (const len of shape.r) {
    for (const r of [0, 2, 3]) for (let i = from, j = from + len - 1; i < from + len; j = i++) {
      const a = r * n + j, b = r * n + i, c = a + n, d = b + n;
      // the way round follows from where the steel lies
      const left = (x[i] - x[j]) * Math.sin(turn[i] * Math.PI / 180) - (y[i] - y[j]) * Math.cos(turn[i] * Math.PI / 180) > 0;
      if (left) idx.push(a, b, d, a, d, c); else idx.push(b, a, c, b, c, d);
    }
    from += len;
  }
  const top = 4 * n, px = new Float32Array(n), py = new Float32Array(n);
  for (let i = 0; i < n; i++) { px[i] = (v[(top + i) * 7] - ox) / S; py[i] = (v[(top + i) * 7 + 1] - oy) / S; }
  idx.push(...fill(px, py, shape.r).map(i => i + top));
  shape.h.forEach((h, s) => {
    const [hx, hy] = columns(h, 2), at = v.length / 7, x0 = Math.min(...hx), y0 = Math.min(...hy), w = Math.max(...hx) - x0, t = Math.max(...hy) - y0;
    for (let k = 0; k < h.n; k++) v.push(hx[k] * S + ox, hy[k] * S + oy, FACE + .006, 0, 0, 1, s + .999 * Math.min(1, Math.max(0, w > t ? (hx[k] - x0) / w : (hy[k] - y0) / t)));
    idx.push(...fill(hx, hy, [h.n]).map(i => i + at));
  });
  return { v, idx };
}

/* ---------- the logo: two lines, like the round badge ---------- */
export const LOGO_W = 7.82, LOGO_H = 6.82;
const LINE = [490.5, 1317.5], PITCH = 1.86, LETTERS = [[0, 1], [2], [3], [4, 5], [6], [7]]; // the C is made of two jaws

/** All letters in one list. Each letter: its middle, half its size, and its parts (where they start in the index list, how many). */
export function logo(data) {
  const v = [], idx = [], letters = LETTERS.map(ids => {
    const at = i => (i < 4 ? [-LINE[0] * S, PITCH] : [-LINE[1] * S, -PITCH]);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    ids.forEach(i => {
      const [x, y] = columns(data[i], 2), [ox, oy] = at(i);
      x.forEach((q, k) => { x0 = Math.min(x0, q * S + ox); x1 = Math.max(x1, q * S + ox); y0 = Math.min(y0, y[k] * S + oy); y1 = Math.max(y1, y[k] * S + oy); });
    });
    const x = (x0 + x1) / 2, y = (y0 + y1) / 2;
    const parts = ids.map(i => {
      const [ox, oy] = at(i), m = solid(data[i], ox - x, oy - y), base = v.length / 7, from = idx.length;
      for (const q of m.v) v.push(q);
      for (const q of m.idx) idx.push(q + base);
      return { from, count: m.idx.length, strokes: data[i].h.length };
    });
    return { x, y, w: (x1 - x0) / 2, h: (y1 - y0) / 2, parts };
  });
  return { v: new Float32Array(v), idx: new Uint16Array(idx), letters };
}
