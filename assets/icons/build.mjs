// Collects the small icons of the site and the panel into site/js/icons.js: thin lines, one weight, nothing filled in.
// npm i @phosphor-icons/core (MIT), then: node assets/icons/build.mjs <folder of that package>
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const from = process.argv[2], out = join(dirname(fileURLToPath(import.meta.url)), '../../site/js/icons.js');
// our name: name in the set, or [weight, name] where a small sign needs a stronger line
const SET = {
  tel: 'phone', pin: 'map-pin', man: 'user', team: 'users-three', ok: ['bold', 'check'], x: 'x', back: ['bold', 'caret-left'], down: ['bold', 'caret-down'],
  cut: 'scissors', skin: 'drop', day: 'calendar-blank', time: 'clock', more: 'calendar-plus', cap: 'graduation-cap', cert: 'certificate', gift: 'calendar-plus', note: 'note-pencil', tag: 'tag', send: ['fill', 'paper-plane-tilt'], warn: 'warning-circle',
  press: 'hand-tap', money: 'money-wavy', wait: 'hourglass-medium',
  camera: 'camera', photo: 'image', trash: 'trash', plus: 'plus', minus: 'minus', edit: 'pencil-simple', again: 'arrows-clockwise', find: 'magnifying-glass', tune: 'sliders-horizontal', shop: 'storefront', list: 'list-bullets', table: 'table', out: 'sign-out', drag: 'arrows-out-cardinal',
  eye: ['bold', 'eye'], hide: ['bold', 'eye-slash'],
  instagram: 'instagram-logo', tiktok: 'tiktok-logo', facebook: 'facebook-logo', snapchat: 'snapchat-logo'
};
const read = (w, name) => {
  const svg = readFileSync(join(from, 'assets', w, w === 'regular' ? `${name}.svg` : `${name}-${w}.svg`), 'utf8'), d = [...svg.matchAll(/<path d="([^"]+)"/g)].map(m => m[1]);
  if (d.length !== 1 || !svg.includes('viewBox="0 0 256 256"')) throw new Error('unexpected drawing: ' + name);
  return d[0];
};
// WhatsApp's sign as everybody knows it: a ring with its tail, and the full handset in it
const smaller = (d, k) => d.replace(/([MLlAaZz])([^MLlAaZz]*)/g, (_, c, rest) => {
  const n = (rest.match(/-?\d*\.?\d+/g) || []).map(Number), P = v => +(128 + (v - 128) * k).toFixed(2), R = v => +(v * k).toFixed(2);
  if (c === 'M' || c === 'L') return c + n.map(P).join(' ');
  if (c === 'l') return c + n.map(R).join(' ');
  if (c === 'A' || c === 'a') { const o = []; for (let i = 0; i < n.length; i += 7) o.push(R(n[i]), R(n[i + 1]), n[i + 2], n[i + 3], n[i + 4], ...(c === 'A' ? [P(n[i + 5]), P(n[i + 6])] : [R(n[i + 5]), R(n[i + 6])])); return c + o.join(' '); }
  return c;
});
const bubble = 'M232 128A104 104 0 0 1 79.12 219.82L45.07 231.17A16 16 0 0 1 24.83 210.93L36.18 176.88A104 104 0 1 1 232 128Z';
const handset = 'M192,152a8,8,0,0,0-4.42-7.16l-32-16a8,8,0,0,0-8,.5l-14.69,9.8a40.55,40.55,0,0,1-16-16l9.8-14.69a8,8,0,0,0,.5-8l-16-32A8,8,0,0,0,104,64a40,40,0,0,0-40,40,88.1,88.1,0,0,0,88,88A40,40,0,0,0,192,152Z';
const rows = [['wa', bubble + smaller(bubble, .845) + handset], ...Object.entries(SET).map(([id, v]) => [id, Array.isArray(v) ? read(...v) : read('regular', v)])].map(([id, d]) => `  ${id}: '${d}'`);
writeFileSync(out, `// Small icons, from Phosphor Icons (MIT, see licenses.txt). Made by assets/icons/build.mjs.
const D = {
${rows.join(',\n')}
};
/** An icon as text for the page. It takes the colour and size its place gives it. */
export const icon = (id, cls = '') => \`<svg class="i \${cls}" viewBox="0 0 256 256" aria-hidden="true"><path fill-rule="evenodd" d="\${D[id]}"/></svg>\`;
/** Fills <i data-i="name"></i> in the page's own markup. */
export const icons = (root = document) => root.querySelectorAll('i[data-i]').forEach(e => { e.outerHTML = icon(e.dataset.i, e.className); });
`);
console.log(rows.length, 'icons');
