// The one-time link that makes the salon's admin account, with the real server function on this machine. Node 22.18 or newer. node checks/server-first-admin.cjs
const { boot, want } = require('./server.cjs'), crypto = require('crypto'), path = require('path');
(async () => { const port = 8760, R = await boot('first', port), { S, sql, users } = R; process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  try {
    globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: `https://localhost:${port}`, SUPABASE_SERVICE_ROLE_KEY: S.service, SUPABASE_ANON_KEY: 'x' })[k] }, serve: f => { S.fn = f; } };
    await import(path.join(__dirname, '../db/functions/cc-first-admin/index.ts'));
    const link = (more = "interval '1 day'") => { const t = crypto.randomBytes(24).toString('hex'); sql(`insert into cc_private.invites values (encode(sha256(convert_to('${t}', 'UTF8')), 'hex'), now() + ${more})`); return t; }, admins = () => +sql('select count(*) from public.cc_admins');
    sql('delete from public.cc_admins'); const T = link(), P = 'my-own-pass-77', p = await R.page({ file: 'admin.html#new=' + 'x'.repeat(48) });
    const go = async (mail, pass) => { await p.fill('#gMail', mail); await p.fill('#gPass', pass); await p.click('#gGo'); await p.waitForFunction(() => !document.querySelector('#gGo').classList.contains('busy'), null, { timeout: 15000 }); return p.textContent('#gErr'); }, use = async t => { await p.goto('about:blank'); await p.goto(`https://localhost:${port}/admin.html#new=${t}`); await p.waitForSelector('#gate:not([hidden])'); }, inside = () => p.$eval('#panel', e => !e.hidden);
    await p.waitForSelector('#gate:not([hidden])'); want('an invented link makes nothing', (await go('a@b.co', P)).includes('مستعمل') && admins() === 0 && !users['a@b.co']);
    await use(link("interval '-1 minute'")); want('nor does one whose time is over', (await go('a@b.co', P)).includes('خلص') && !users['a@b.co']);
    await use(T); await p.waitForTimeout(300); await p.screenshot({ path: require('./serve.cjs').TMP + '/first-admin.png' }); want('the form says what it does', (await p.textContent('#gTitle')) === 'سوّي حساب المدير' && (await p.textContent('#gSub')).includes('8 حروف') && (await p.getAttribute('#gPass', 'type')) === 'text');
    want('a short password is refused', (await go('boss2@test.local', '123')).includes('8 حروف')); want('a wrong email too', (await go('abc', P)).includes('الإيميل'));
    want('an email that already has an account needs its own password', (await go('other@test.local', P)).includes('حساب من قبل') && admins() === 0);
    want('email and password, and one is in the panel', (await go('Boss2@test.local', P)) === '' && await inside() && admins() === 1); want('the secret is gone from the address', !p.url().includes('new='));
    await p.click('#out'); await p.click('#ask [data-y]'); await p.waitForSelector('#gate:not([hidden])'); want('later the usual sign-in', (await p.textContent('#gTitle')) === 'لوحة الإدارة' && (await p.getAttribute('#gPass', 'type')) === 'password' && !(await p.textContent('#gSub')).includes('8 حروف')); await go('boss2@test.local', P); want('and it works', await inside()); await p.click('#out'); await p.click('#ask [data-y]');
    await use(T); want('the link works once', (await go('thief@test.local', P)).includes('مستعمل') && !users['thief@test.local'] && admins() === 1);
    await use(link()); want('an account from another site of the same owner is taken with its own password', (await go('other@test.local', 'other-pass-1')) === '' && await inside() && admins() === 2);
    const t2 = link(), two = await Promise.all(['x1@test.local', 'x2@test.local'].map(email => S.fn(new Request('https://x', { method: 'POST', body: JSON.stringify({ token: t2, email, password: P }) })).then(r => r.status))); want('two at the same moment: one gets it, and the other leaves no account behind', two.sort().join() === '200,400' && admins() === 3 && ['x1@test.local', 'x2@test.local'].filter(e => users[e]).length === 1, two.join());
    want('no errors in the page', !R.log.length, R.log.join(' | '));
  } catch (e) { console.log('FAIL stopped: ' + e.message.slice(0, 500)); }
  await R.end(); process.exit(); })();
