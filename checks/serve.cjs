// tiny static server + helpers for screenshots
const http = require('http'), fs = require('fs'), path = require('path');
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', json: 'application/json', txt: 'text/plain', webmanifest: 'application/manifest+json' };
exports.serve = (root, port, hook) => new Promise(ok => { const s = http.createServer((q, a) => { if (hook && hook(q, a)) return; let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { if (e) { a.writeHead(404); a.end('no'); return; } a.writeHead(200, { 'content-type': types[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); a.end(b); }); }).listen(port, () => ok(s)); });
// This machine draws 3D in software, and the site gives 3D up on a device that slow. To see the full opening here, pretend every picture took `ms`.
exports.quick = ms => { const raf = window.requestAnimationFrame.bind(window); let t = performance.now(), real = 0; performance.now = () => t; window.requestAnimationFrame = f => raf(now => { if (now !== real) { real = now; t += ms; } f(t); }); };
exports.GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
// pictures and test files go here, never into the project
exports.TMP = path.join(require('os').tmpdir(), 'cupcut-checks'); fs.mkdirSync(exports.TMP, { recursive: true });
// test photos: one tall like a phone's, three wide
exports.photos = () => require('child_process').execFileSync('python3', ['-c', `from PIL import Image, ImageDraw
im = Image.new('RGB', (3000, 4000), (90, 90, 90)); ImageDraw.Draw(im).ellipse((900, 700, 2100, 1900), fill=(230, 230, 230)); im.save('${exports.TMP}/tall.jpg', quality=92)
for i, c in enumerate([60, 140, 210]): Image.new('RGB', (2400, 1600), (c, c, c)).save('${exports.TMP}/g%d.jpg' % i, quality=90)`]);
