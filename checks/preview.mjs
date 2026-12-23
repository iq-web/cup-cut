// Builds the two private preview copies: node checks/preview.mjs <empty folder>
//   <folder>/site   the website        <folder>/admin   the admin panel
// Same files as site/, in demo mode: nothing is sent anywhere, bookings live in the browser tab.
import { cpSync, mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), SITE = join(HERE, '../site'), out = process.argv[2];
if (!out || (existsSync(out) && readdirSync(out).length)) throw new Error('give an empty folder');

const read = f => readFileSync(join(SITE, f), 'utf8');
const write = (f, text) => { const p = join(out, f); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); };
const copy = (to, files) => files.forEach(f => { const p = join(out, to, f); mkdirSync(dirname(p), { recursive: true }); cpSync(join(SITE, f), p, { recursive: true }); });
const once = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('expected once: ' + a.slice(0, 60)); return s.replace(a, () => b); };
const describe = (html, text) => { if (text.length > 600) throw new Error('text too long'); return once(html, '</title>', `</title>\n<meta name="claude:search" content="${text}">`); };
const withPreview = (html, entry) => once(html, `<script type="module" src="js/${entry}.js"></script>`, `<script type="module" src="js/${entry}.js"></script>\n<script type="module" src="js/preview.js"></script>`);

/** A page without its own content policy: the preview host brings one. */
const open = f => once(read(f), read(f).split('\n').find(l => l.includes('Content-Security-Policy')) + '\n', '');

const demo = `// Preview copy: nothing leaves the page, bookings live in this browser tab.
export const CONFIG = { url: '', key: '', demo: true };
`;

copy('site', ['css/base.css', 'css/site.css', 'css/book.css', 'fonts', 'img', 'licenses.txt', 'js/3d', ...['app', 'booking', 'data', 'demo', 'i18n', 'icons', 'lib', 'logo-svg', 'scene', 'store', 'touch'].map(f => `js/${f}.js`)]);
write('site/js/config.js', demo);
write('site/js/preview.js', readFileSync(join(HERE, 'preview-site.js'), 'utf8'));
write('site/index.html', withPreview(describe(open('index.html'),
  'Preview of the CUP CUT barber salon website (موقع صالون حلاقة) in Arabic, Kurdish and English, made for a phone. It opens on a round mirror that lights up, with the 3D logo in dark steel. Visitors choose a service, a barber or the first one free, a day and an hour, leave a name and number and confirm by WhatsApp: the site says at every step that nothing is booked without it. They can also sign up for the barber course. In this preview bookings are only a trial. Dark steel and glass, black, white and grey.'), 'app'));

copy('admin', ['css/base.css', 'css/admin.css', 'fonts', ...['icon.svg', 'icon-180.png', 'logo.svg', 'mirror.webp', 'shears.webp', 'razor.webp', 'trimmer.webp', 'brush.webp', 'tin.webp'].map(f => 'img/' + f), 'licenses.txt', ...['admin', 'admin-edit', 'data', 'demo', 'i18n', 'icons', 'lib', 'photos', 'store', 'touch'].map(f => `js/${f}.js`)]);
write('admin/js/config.js', demo);
write('admin/js/preview.js', readFileSync(join(HERE, 'preview-admin.js'), 'utf8'));
write('admin/index.html', withPreview(describe(open('admin.html'),
  'Preview of the CUP CUT salon admin panel (لوحة إدارة وحجوزات صالون) in Arabic, with sample customers. The owner sees the week, four numbers and the bookings of the day as a list or as a table of barbers and hours, confirms, moves or adds bookings, answers course requests, uploads a photo for each barber into the very card the website shows, and edits barbers, prices, hours and salon details. Changes stay in the browser tab. Black, white and grey, made for a phone.'), 'admin'));

console.log('built', out);
