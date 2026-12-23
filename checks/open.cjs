// helper for page checks: open the site with the preview server stand-in (demo) unless told otherwise
const { chromium } = require('playwright'), { serve, GL, quick } = require('./serve.cjs');
const ROOT = require('path').join(__dirname, '../site');
exports.open = async ({ w = 390, h = 780, phone = w < 800, lang, calm, seen = true, demo = true, gl = true, port = 8110 + Math.floor(Math.random() * 800), scale = 1, hash = '', page: file = '', hook, init, pace } = {}) => {
  const s = await serve(ROOT, port, (q, a) => { if (hook && hook(q, a)) return true; if (q.url === '/js/app.js') { a.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }); a.end(require('fs').readFileSync(ROOT + '/js/app.js', 'utf8') + '\n;window.T = { app, book, get room() { return room; } };'); return true; } if (demo && q.url.startsWith('/js/config.js')) { a.writeHead(200, { 'content-type': 'text/javascript' }); a.end("export const CONFIG = { url: 'https://demo.invalid', key: '', demo: true };"); return true; } });
  const b = await chromium.launch({ args: gl ? GL : ['--disable-gpu', '--disable-3d-apis'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, isMobile: phone, hasTouch: phone, reducedMotion: calm ? 'reduce' : 'no-preference', locale: 'ar-IQ' });
  await c.addInitScript(([l, k]) => { try { if (l) localStorage.setItem('cc.lang', l); if (k && !sessionStorage.getItem('cc.seen')) sessionStorage.setItem('cc.seen', '1'); } catch (e) {} }, [lang, seen]);
  if (init) await c.addInitScript(init);
  if (pace) await c.addInitScript(quick, pace);
  const p = await c.newPage(), log = []; p.setDefaultTimeout(9000);
  p.on('pageerror', e => log.push('ERR ' + e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GL Driver|GPU stall|WebGL-/.test(m.text())) log.push(m.type() + ' ' + m.text()); }); p.on('requestfailed', r => log.push('FAILED ' + r.url()));
  p.on('response', r => { if (r.status() >= 400) log.push(r.status() + ' ' + r.url()); });
  await p.goto(`http://localhost:${port}/${file}${hash}`);
  return { p, b, s, log, base: `http://localhost:${port}/`, end: async () => { if (log.length) console.log([...new Set(log)].join('\n')); await b.close(); s.close(); } };
};
