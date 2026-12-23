// What a search engine finds in the published folder: the front page once, with its name, text, icon and facts, and nothing else. node checks/search.cjs <folder of the repository>
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), H = require('./serve.cjs'), out = path.resolve(process.argv[2] || '.'), read = f => fs.readFileSync(path.join(out, f), 'utf8'), D = read('CNAME').trim(), HOME = `https://${D}/`;
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2' };
const BOT = 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
let bad = 0; const want = (what, ok, got) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', what, ok ? '' : '-> ' + JSON.stringify(got)); };
const size = f => { const b = fs.readFileSync(path.join(out, f)); if (f.endsWith('.png')) return [b.readUInt32BE(16), b.readUInt32BE(20)]; for (let i = 2; i < b.length;) { const m = b[i + 1], n = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + n; } return [0, 0]; };
const htmls = (d = '') => fs.readdirSync(path.join(out, d), { withFileTypes: true }).flatMap(e => (/^(\.git|node_modules)$/.test(e.name) ? [] : e.isDirectory() ? htmls(d + e.name + '/') : e.name.endsWith('.html') ? [d + e.name] : []));

(async () => {
  // the files as they lie there
  const page = read('index.html'), all = (re, s = page) => [...s.matchAll(re)].map(m => m[1]), robots = read('robots.txt'), map = all(/<loc>([^<]+)<\/loc>/g, read('sitemap.xml'));
  want('the front page is open to search engines', !/noindex|nofollow|"none"/i.test(page), all(/(<meta name="(?:robots|googlebot)"[^>]*>)/g));
  want('it names one address, the domain', String(all(/<link rel="canonical" href="([^"]*)"/g)) === HOME, all(/<link rel="canonical" href="([^"]*)"/g));
  want('robots.txt closes nothing and shows the map', !/disallow:\s*\S/i.test(robots) && robots.includes(`Sitemap: ${HOME}sitemap.xml`), robots);
  want('the map holds the front page alone', map.length === 1 && map[0] === HOME, map);
  const other = htmls().filter(f => f !== 'index.html' && f !== 'assets/render/still.html'), open = other.filter(f => !/<meta name="robots" content="noindex/.test(read(f)));
  want(`the other pages stay out (${other.join(', ')})`, other.includes('admin/index.html') && !open.length, open);
  const title = all(/<title>([^<]*)</g), desc = all(/<meta name="description" content="([^"]*)"/g), icon = all(/<link rel="icon" href="([^"]+)" type="image\/png"/g), share = all(/<meta property="og:image" content="([^"]+)"/g);
  want('title and text fit in a result', title.length === 1 && title[0].length <= 60 && /CUP CUT/.test(title[0]) && desc.length === 1 && desc[0].length >= 50 && desc[0].length <= 160, [title, desc]);
  const s = icon.length === 1 ? size(icon[0]) : [0, 0], sh = share[0] && share[0].startsWith(HOME) ? size(share[0].slice(HOME.length)) : [0, 0];
  want('the icon is a square picture of 48 or more', s[0] === s[1] && s[0] >= 48, [icon, s]); want('the picture for a shared link is there', sh[0] === 1200 && sh[1] === 630, [share, sh]);

  // the page as the engine's browser builds it
  const { DEFAULTS } = await import(path.join(out, 'js/data.js')), b = await chromium.launch({ args: H.GL });
  const changed = JSON.parse(JSON.stringify(DEFAULTS)); Object.assign(changed.salon, { map: 'https://maps.app.goo.gl/abc123', address: { ar: 'شارع التجربة' }, instagram: 'cupcut.test' }); changed.hours.closed = [5]; changed.hours.close = 1500; changed.barbers[0].name = { ar: 'اسم جديد', ckb: 'ناوی نوێ', en: 'New Name' };
  const look = async (url, server) => { const c = await b.newContext({ viewport: { width: 412, height: 732 }, isMobile: true, hasTouch: true, userAgent: BOT, locale: 'en-US' }), p = await c.newPage(), log = [];
    p.on('pageerror', e => log.push(e.message)); p.on('console', m => /Content Security|Refused/i.test(m.text()) && log.push(m.text()));
    await c.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname.endsWith('supabase.co') && server) return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'application/json', body: u.pathname.endsWith('/cc_content') ? JSON.stringify([{ data: changed, updated_at: '2026-01-01T00:00:00Z' }]) : '[]' }); if (u.hostname !== D) return r.abort(); let f = path.join(out, decodeURIComponent(u.pathname)); if (f.endsWith(path.sep)) f = path.join(f, 'index.html'); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: TYPE[path.extname(f).slice(1)] || 'text/plain' }) : r.fulfill({ status: 404 }); });
    await p.goto(url); await p.waitForSelector('html.live, html.flat', { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(2500);
    const r = await p.evaluate(() => ({ title: document.title, robots: document.querySelectorAll('meta[name=robots]').length, canon: [...document.querySelectorAll('link[rel=canonical]')].map(e => e.href), text: document.body.innerText, alt: [...document.querySelectorAll('img[alt]')].map(e => e.alt).filter(Boolean), ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map(e => JSON.parse(e.textContent)) })); await c.close(); return { ...r, log }; };
  const [plain, fresh, en] = await Promise.all([look(HOME, false), look(HOME, true), look(HOME + '?lang=en', false)]); await b.close();
  const { speak } = await import(path.join(out, 'js/i18n.js')), ar = speak('ar'), names = DEFAULTS.barbers.map(x => ar.tx(x.name)), salon = r => r.ld.find(x => x['@type'] === 'HairSalon') || {}, site = r => r.ld.find(x => x['@type'] === 'WebSite') || {};
  want('no errors in the engine\'s browser', !plain.log.length && !fresh.log.length && !en.log.length, [plain.log, fresh.log, en.log]);
  want(`every barber is in the text, also when the server does not answer (${names.length})`, names.length === 5 && names.every(n => plain.text.includes(n)), names.filter(n => !plain.text.includes(n)));
  want('the prices are in the text', ['15', '10', '25', '300'].every(n => plain.text.includes(n)), plain.text.slice(0, 300)); want('the name is on the page', plain.alt.includes('CUP CUT'), plain.alt);
  want('scripts leave the address and the open door alone', [plain, fresh, en].every(r => !r.robots && String(r.canon) === HOME), [plain.canon, en.canon, plain.robots]);
  want('the site\'s name', [plain, fresh, en].every(r => site(r).name === 'CUP CUT' && site(r).url === HOME), plain.ld);
  const f = salon(plain), g = salon(fresh);
  want('the salon\'s facts', f.name === 'CUP CUT' && f.url === HOME && f.image === HOME + 'img/share.jpg' && f.telephone === '+964' + DEFAULTS.salon.phone.slice(1) && f.address.addressCountry === 'IQ' && !('streetAddress' in f.address) && !('sameAs' in f) && !('hasMap' in f) && f.openingHoursSpecification.dayOfWeek.length === 7, f);
  want('they follow the panel', g.url === HOME && g.address.streetAddress === 'شارع التجربة' && g.hasMap === changed.salon.map && String(g.sameAs) === 'https://instagram.com/cupcut.test' && g.openingHoursSpecification.dayOfWeek.length === 6 && !g.openingHoursSpecification.dayOfWeek.includes('Friday') && g.openingHoursSpecification.closes === '01:00' && fresh.text.includes('اسم جديد'), g);
  console.log(bad ? bad + ' wrong' : 'the front page can be found, the rest stays out'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
