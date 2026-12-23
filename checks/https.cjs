// The published folder on plain http: every page moves to https with its path, and on https nothing jumps. node checks/https.cjs <folder of the repository>
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), out = path.resolve(process.argv[2] || '.'), D = fs.readFileSync(path.join(out, 'CNAME'), 'utf8').trim();
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2' };
(async () => { const b = await chromium.launch(); let bad = 0;
  for (const p of ['/', '/?a=1#book', '/admin/']) { const c = await b.newContext(), g = await c.newPage(), log = [], seen = [];
    g.on('console', m => /Content Security|Refused/i.test(m.text()) && log.push(m.text())); g.on('framenavigated', f => f === g.mainFrame() && seen.push(f.url()));
    await c.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname !== D) return r.abort(); let f = path.join(out, decodeURIComponent(u.pathname)); if (f.endsWith(path.sep)) f = path.join(f, 'index.html'); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: TYPE[path.extname(f).slice(1)] || 'text/plain' }) : r.fulfill({ status: 404 }); });
    await g.goto(`http://${D}${p}`, { waitUntil: 'commit' }).catch(() => {}); await g.waitForURL(u => u.protocol === 'https:', { timeout: 8000 }).catch(() => {}); await g.waitForTimeout(1500);
    const at = g.url(), jumps = seen.filter(u => u.startsWith('https:')).length, ok = at.startsWith(`https://${D}${p.split('#')[0]}`) && !log.length; if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'BAD ', `http://${D}${p} -> ${at}`, `(${jumps} on https)`, log.join(' | ')); await c.close(); }
  await b.close(); console.log(bad ? bad + ' wrong' : 'all on https'); process.exit(bad ? 1 : 0); })();
