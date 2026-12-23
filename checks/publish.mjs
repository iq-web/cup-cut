// Writes the real site into the folder GitHub Pages serves: node checks/publish.mjs <folder of the repository>
//   <folder>/        the website        <folder>/admin/   the admin panel
// Same files as site/, connected to the server. The link's own address goes into the head: the domain in <folder>/CNAME, where GitHub Pages reads it, or the GitHub address without that file.
// Search engines find the domain's front page and nothing else: every other copy says noindex, the panel too.
import { cpSync, readFileSync, writeFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SITE = join(dirname(fileURLToPath(import.meta.url)), '../site'), out = process.argv[2];
if (!out || !existsSync(join(out, '.nojekyll'))) throw new Error('give the folder of the repository');
const own = join(out, 'CNAME'), DOMAIN = existsSync(own) ? readFileSync(own, 'utf8').trim() : '', LINK = DOMAIN ? `https://${DOMAIN}/` : 'https://iq-web.github.io/cup-cut/';
// GitHub answers on http too, and the old link leads there: the domain's pages move to https before they show.
// A new certificate reaches the servers of some countries later than others: https is tried on a picture first, and where it does not answer the page stays, so no visitor is thrown onto the browser's warning.
// The panel does not ask: a password is never typed on a page that came without https.
const HTTP = `if(location.protocol=='http:'&&location.hostname=='${DOMAIN}')`, STRICT = `${HTTP}location.replace('https'+location.href.slice(4))`;
const JUMP = `${HTTP}(function(r){var i=new Image,t,stay=function(){clearTimeout(t);i.onload=i.onerror=null;r.style.visibility=''};r.style.visibility='hidden';t=setTimeout(stay,2500);i.onerror=stay;i.onload=function(){stay();location.replace('https'+location.href.slice(4))};i.src='${LINK}img/icon-180.png?'+Date.now()})(document.documentElement)`;
const secure = (html, jump) => { if (!DOMAIN) return html; const done = html.replace(/(<meta http-equiv="Content-Security-Policy"[^>]*script-src 'self')([^>]*>)/, (m, a, b) => `${a} 'sha256-${createHash('sha256').update(jump).digest('base64')}'${b}\n<script>${jump}</script>`).replace("img-src 'self'", `img-src 'self' ${LINK.slice(0, -1)}`); if (done === html) throw new Error('no content policy in the head'); return done; };
const read = f => readFileSync(join(SITE, f), 'utf8');
const ONLY_PANEL = ['admin', 'admin-edit', 'photos'].map(f => `js/${f}.js`).concat('css/admin.css'), PANEL = ['css/base.css', 'css/admin.css', 'fonts', 'licenses.txt', ...['icon.svg', 'icon-180.png', 'logo.svg', 'mirror.webp', 'shears.webp', 'razor.webp', 'trimmer.webp', 'brush.webp', 'tin.webp'].map(f => 'img/' + f), ...['admin', 'admin-edit', 'config', 'data', 'demo', 'i18n', 'icons', 'lib', 'photos', 'store', 'touch'].map(f => `js/${f}.js`)];

for (const f of readdirSync(SITE)) if (!f.endsWith('.html')) cpSync(join(SITE, f), join(out, f), { recursive: true, filter: s => !ONLY_PANEL.some(x => s.endsWith('/' + x)) });
for (const f of PANEL) cpSync(join(SITE, f), join(out, 'admin', f), { recursive: true });
for (const f of ['js/preview.js', 'admin/js/preview.js']) rmSync(join(out, f), { force: true }); // belonged to the trial copy
const once = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('expected once: ' + a); return s.replace(a, () => b); };
let page = once(secure(read('index.html'), JUMP), '</title>', `</title>\n<meta property="og:image" content="${LINK}img/share.jpg">\n<meta property="og:url" content="${LINK}">`);
if (DOMAIN) {
  page = once(page, '<meta name="robots" content="noindex">', `<link rel="canonical" href="${LINK}">`);
  page = once(page, '"name":"CUP CUT",', `"name":"CUP CUT","url":"${LINK}","image":"${LINK}img/share.jpg","logo":"${LINK}img/icon-192.png",`);
  page = once(page, '</head>', `<script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'CUP CUT', alternateName: DOMAIN, url: LINK, inLanguage: ['ar', 'ckb', 'en'] })}\n</script>\n</head>`);
  writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${LINK}sitemap.xml\n`);
  writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${LINK}</loc></url>\n</urlset>\n`);
} else for (const f of ['robots.txt', 'sitemap.xml']) rmSync(join(out, f), { force: true });
writeFileSync(join(out, 'index.html'), page);
writeFileSync(join(out, 'admin/index.html'), secure(read('admin.html'), STRICT).replace('href="index.html"', 'href="../index.html"'));
console.log('written', out, 'for', LINK);
