// The whole thing on this machine: real Postgres with our schema, the real PostgREST (what Supabase runs), and small stand-ins for sign-in and photo storage.
const https = require('https'), http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn, spawnSync, execFileSync } = require('child_process');
const { chromium } = require('playwright'), { GL } = require('./serve.cjs');
const SITE = require('path').join(__dirname, '../site'), DIR = require('./serve.cjs').TMP, SECRET = 'local-test-only-' + crypto.randomBytes(24).toString('hex');
const psql = (db, args, input) => { const r = spawnSync('runuser', ['-u', 'postgres', '--', 'psql', '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', db, ...args], { input, encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); return r.stdout.trim(); };
const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const role = r => { const h = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ role: r, exp: Math.floor(Date.now() / 1000) + 3600 }); return h + '.' + crypto.createHmac('sha256', SECRET).update(h).digest('base64url'); };
const jwt = (sub, secs) => { const h = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + secs }); return h + '.' + crypto.createHmac('sha256', SECRET).update(h).digest('base64url'); };
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2', jpg: 'image/jpeg' };
exports.boot = async (name, port) => {
  const db = 'cc_' + name, pport = port + 1, pw = 'localtest';
  const fresh = () => { psql('postgres', ['-c', `drop database if exists ${db} with (force)`]); psql('postgres', ['-c', `create database ${db}`]); psql(db, [], fs.readFileSync(__dirname + '/server-stub.sql', 'utf8') + fs.readFileSync(__dirname + '/../db/schema.sql', 'utf8') + fs.readFileSync(__dirname + '/../db/seed.sql', 'utf8') + `
    create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims', true)::json ->> 'sub', '')::uuid $$;
    do $$ begin create role cc_api login noinherit password '${pw}'; exception when duplicate_object then alter role cc_api password '${pw}'; end $$;
    grant anon, authenticated, service_role to cc_api;
    insert into auth.users values ('11111111-1111-1111-1111-111111111111','boss@test.local'), ('22222222-2222-2222-2222-222222222222','other@test.local');
    insert into public.cc_admins (user_id) values ('11111111-1111-1111-1111-111111111111');`); };
  // two checks starting together touch the same database role: the second one simply tries again
  for (let i = 0; ; i++) { try { fresh(); break; } catch (e) { if (i > 5 || !/concurrently updated|unique constraint/.test(e.message)) throw e; } }
  const conf = `${DIR}/${db}.conf`; fs.writeFileSync(conf, `db-uri = "postgres://cc_api:${pw}@127.0.0.1:5432/${db}"\ndb-schemas = "public"\ndb-anon-role = "anon"\njwt-secret = "${SECRET}"\nserver-host = "127.0.0.1"\nserver-port = ${pport}\ndb-pool = 6\nlog-level = "error"\n`);
  const api = spawn(process.env.POSTGREST || 'postgrest', [conf], { stdio: ['ignore', 'ignore', 'pipe'] }); let elog = ''; api.stderr.on('data', d => { elog += d; });
  for (let i = 0; i < 60; i++) { if (await new Promise(ok => http.get({ host: '127.0.0.1', port: pport, path: '/' }, r => { r.resume(); ok(r.statusCode < 500); }).on('error', () => ok(false)))) break; await new Promise(ok => setTimeout(ok, 150)); }
  const users = { 'boss@test.local': { id: '11111111-1111-1111-1111-111111111111', pass: 'right-pass-1' }, 'other@test.local': { id: '22222222-2222-2222-2222-222222222222', pass: 'other-pass-1' } }, refresh = new Map(), files = new Map(), S = { service: role('service_role'), life: 3600, down: false, calls: [], renews: 0 };
  const key = DIR + '/key.pem', crt = DIR + '/crt.pem'; if (!fs.existsSync(key)) execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', crt, '-days', '3', '-subj', '/CN=localhost'], { stdio: 'ignore' });
  const give = (a, code, body, type = 'application/json') => { a.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); a.end(body == null ? '' : Buffer.isBuffer(body) || typeof body === 'string' ? body : JSON.stringify(body)); };
  const sub = q => { try { const t = q.headers.authorization.slice(7).split('.'); const good = crypto.createHmac('sha256', SECRET).update(t[0] + '.' + t[1]).digest('base64url') === t[2], c = JSON.parse(Buffer.from(t[1], 'base64url')); return good && c.exp > Date.now() / 1000 ? c.sub : null; } catch (e) { return null; } };
  const session = u => { const r = crypto.randomBytes(12).toString('hex'), [email, x] = Object.entries(users).find(([, v]) => v.id === u); refresh.set(r, u); return { access_token: jwt(u, S.life), token_type: 'bearer', expires_in: S.life, refresh_token: r, user: { id: u, email } }; };
  const srv = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(crt) }, (q, a) => { const parts = []; q.on('data', d => parts.push(d)); q.on('end', () => {
    const body = Buffer.concat(parts), url = new URL(q.url, 'https://x'), p = url.pathname;
    if (/^\/(rest|auth|storage)\//.test(p)) { S.calls.push(q.method + ' ' + q.url); if (S.down) return q.socket.destroy(); if (!q.headers.apikey && !p.includes('/object/public/')) return give(a, 401, { message: 'No API key found in request' }); }
    if (p.startsWith('/rest/v1/')) { const h = { ...q.headers, host: '127.0.0.1' }; delete h.apikey; const r = http.request({ host: '127.0.0.1', port: pport, method: q.method, path: q.url.slice(8), headers: h }, x => { a.writeHead(x.statusCode, x.headers); x.pipe(a); }); r.on('error', () => give(a, 502, { message: 'down' })); r.end(body); return; }
    if (p === '/auth/v1/token') { const j = JSON.parse(body || '{}'); if (url.searchParams.get('grant_type') === 'password') { const u = users[String(j.email).toLowerCase()]; return u && u.pass === j.password ? give(a, 200, session(u.id)) : give(a, 400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }); } const u = refresh.get(j.refresh_token); if (!u) return give(a, 400, { code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token: Refresh Token Not Found' }); refresh.delete(j.refresh_token); S.renews++; return give(a, 200, session(u)); }
    // the server function that makes the first admin, the same file as on Supabase, started by the check that needs it
    if (p.startsWith('/functions/v1/')) { if (!S.fn) return give(a, 404, { message: 'no function' }); const h = { ...q.headers }; delete h.host; return S.fn(new Request('https://x' + q.url, { method: q.method, headers: h, body: q.method === 'POST' ? body : undefined })).then(async x => give(a, x.status, await x.text())); }
    if (p.startsWith('/auth/v1/admin/users')) { if (q.headers.authorization !== 'Bearer ' + S.service) return give(a, 401, { msg: 'not allowed' }); if (q.method === 'DELETE') { const id = p.split('/').pop(); for (const e in users) if (users[e].id === id) delete users[e]; psql(db, ['-c', `delete from auth.users where id = '${id.replace(/[^a-f0-9-]/g, '')}'`]); return give(a, 200, {}); } const j = JSON.parse(body); if (users[j.email]) return give(a, 422, { error_code: 'email_exists', msg: 'exists' }); const id = crypto.randomUUID(); users[j.email] = { id, pass: j.password }; psql(db, ['-c', `insert into auth.users values ('${id}', '${j.email.replace(/'/g, '')}')`]); return give(a, 200, { id, email: j.email }); }
    if (p === '/auth/v1/logout') return give(a, 204);
    if (p === '/auth/v1/user' && q.method === 'PUT') { const id = sub(q), u = Object.values(users).find(x => x.id === id); if (!u) return give(a, 401, { msg: 'invalid JWT' }); const { password } = JSON.parse(body); if (password === u.pass) return give(a, 422, { code: 422, error_code: 'same_password', msg: 'New password should be different from the old password.' }); u.pass = password; return give(a, 200, { id }); }
    const m = p.match(/^\/storage\/v1\/object\/(public\/)?cc-photos\/([\w.-]+)$/);
    if (m && m[1]) { const f = files.get(m[2]); return f ? give(a, 200, f.body, f.type) : give(a, 404, { message: 'Object not found' }); }
    if (m) { if (sub(q) !== users['boss@test.local'].id) return give(a, 400, { statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' }); if (q.method === 'POST') { if (!/^image\/(jpeg|png|webp)$/.test(q.headers['content-type'])) return give(a, 400, { message: 'mime type not supported' }); if (body.length > 3145728) return give(a, 400, { message: 'too large' }); files.set(m[2], { body, type: q.headers['content-type'], cc: q.headers['cache-control'] }); return give(a, 200, { Key: 'cc-photos/' + m[2] }); } if (q.method === 'DELETE') { files.delete(m[2]); return give(a, 200, { message: 'Successfully deleted' }); } }
    if (p === '/js/config.js') return give(a, 200, `export const CONFIG = { url: 'https://localhost:${port}', key: 'sb_publishable_local', demo: false };`, 'text/javascript');
    const f = path.join(SITE, p === '/' ? 'index.html' : decodeURIComponent(p)); if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return give(a, 404, 'no', 'text/plain');
    give(a, 200, fs.readFileSync(f), TYPES[f.split('.').pop()] || 'application/octet-stream');
  }); });
  await new Promise(ok => srv.listen(port, ok));
  const browser = await chromium.launch({ args: GL }), log = [];
  const page = async ({ w = 390, h = 780, file = '', calm = true, ctx, lang } = {}) => {
    const c = ctx || await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 800, hasTouch: w < 800, reducedMotion: calm ? 'reduce' : 'no-preference', ignoreHTTPSErrors: true, locale: 'ar-IQ' });
    if (!ctx) { await c.route(/^https:\/\/(?!localhost)/, r => { S.calls.push('LEAVES ' + r.request().url()); r.fulfill({ status: 200, contentType: 'text/html', body: '<title>outside</title>' }); }); if (lang) await c.addInitScript(l => { try { localStorage.setItem('cc.lang', l); } catch (e) {} }, lang); }
    const p = await c.newPage(); p.on('pageerror', e => log.push('ERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|WebGL|GPU/.test(m.text())) log.push('console ' + m.text()); });
    await p.goto(`https://localhost:${port}/${file}`); p.ctx = c; return p; };
  return { S, users, refresh, files, log, page, sql: q => psql(db, ['-c', q]), json: q => JSON.parse(psql(db, ['-c', `select coalesce(json_agg(t), '[]') from (${q}) t`])), end: async () => { await browser.close(); srv.close(); api.kill(); if (elog.trim()) console.log('postgrest said:', elog.slice(0, 600)); } };
};
/** The booking window of the site, step by step (site/js/booking.js). */
const FREE = '#book [data-at]:not([disabled])', on = (p, v) => p.waitForFunction(v => document.querySelector(`#book .step.s-${v}:not(.gone)`), v, { timeout: 15000 });
const W = exports.walk = {
  FREE, on,
  /** From a barber's card on the page to the hours. A card at the side comes to the middle first. */
  async toHours(p, who, svc) { await p.evaluate(w => document.querySelector(`.barber[data-book=${w}]`).scrollIntoView({ inline: 'center', block: 'center', behavior: 'instant' }), who); await p.waitForTimeout(200); await p.click(`.barber[data-book=${who}]`); await on(p, 'svc'); await p.click(svc ? `#book [data-svc="${svc}"]` : '#book [data-svc]'); await on(p, 'time'); await p.waitForFunction(() => !document.querySelector('#book .hours .wait'), null, { timeout: 15000 }); },
  async next(p, v) { await p.click('#bkGo'); if (v) await on(p, v); },
  /** Name and number, the last look, and the button that books; what comes next is WhatsApp. */
  async send(p, name, phone, note) { await on(p, 'info'); if (name) { await p.fill('#bkName', name); await p.fill('#bkPhone', phone); } if (note) await p.fill('#bkNote', note); await W.next(p, 'rev'); await p.click('#bkGo'); }
};
exports.want = (n, ok, more = '') => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  ' + String(more).slice(0, 400))); };
