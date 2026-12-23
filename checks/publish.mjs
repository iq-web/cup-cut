// Writes the real site into the folder GitHub Pages serves: node checks/publish.mjs <folder of the repository>
//   <folder>/        the website        <folder>/admin/   the admin panel
// Same files as site/, connected to the server. The link's own address goes into the head, and search engines stay out until the salon has a domain.
import { cpSync, readFileSync, writeFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = join(dirname(fileURLToPath(import.meta.url)), '../site'), out = process.argv[2], LINK = 'https://iq-web.github.io/cup-cut/';
if (!out || !existsSync(join(out, '.nojekyll'))) throw new Error('give the folder of the repository');
const read = f => readFileSync(join(SITE, f), 'utf8');
const ONLY_PANEL = ['admin', 'admin-edit', 'photos'].map(f => `js/${f}.js`).concat('css/admin.css'), PANEL = ['css/base.css', 'css/admin.css', 'fonts', 'licenses.txt', ...['icon.svg', 'icon-180.png', 'logo.svg', 'mirror.webp', 'shears.webp', 'razor.webp', 'trimmer.webp', 'brush.webp', 'tin.webp'].map(f => 'img/' + f), ...['admin', 'admin-edit', 'config', 'data', 'demo', 'i18n', 'icons', 'lib', 'photos', 'store', 'touch'].map(f => `js/${f}.js`)];

for (const f of readdirSync(SITE)) if (!f.endsWith('.html')) cpSync(join(SITE, f), join(out, f), { recursive: true, filter: s => !ONLY_PANEL.some(x => s.endsWith('/' + x)) });
for (const f of PANEL) cpSync(join(SITE, f), join(out, 'admin', f), { recursive: true });
for (const f of ['js/preview.js', 'admin/js/preview.js']) rmSync(join(out, f), { force: true }); // belonged to the trial copy
writeFileSync(join(out, 'index.html'), read('index.html').replace('</title>', `</title>\n<meta property="og:image" content="${LINK}img/share.jpg">\n<meta property="og:url" content="${LINK}">\n<meta name="robots" content="noindex">`));
writeFileSync(join(out, 'admin/index.html'), read('admin.html').replace('href="index.html"', 'href="../"'));
console.log('written', out);
