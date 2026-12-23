// sessions, two devices at once, lost connection, password, against the real API server
const { boot, want } = require('./server.cjs');
(async () => { const R = await boot('admin3', 8740); const { S, json, sql, refresh } = R, data = () => JSON.parse(sql('select data from cc_content where id=1'));
  const text = (p, s) => p.$eval(s, e => e.textContent.trim().replace(/\s+/g, ' ')).catch(() => '(' + s + ' missing)'), toasts = p => p.$$eval('#toasts > div', a => a.map(e => e.textContent.trim()).join(' / ')), cls = p => p.evaluate(() => document.body.className);
  const login = async (p, pw = 'right-pass-1') => { await p.fill('#gMail', 'boss@test.local'); await p.fill('#gPass', pw); await p.click('#gGo'); await p.waitForSelector('#panel:not([hidden])'); };
  try {
    const p = await R.page({ file: 'admin.html' }); await login(p);
    const p2 = await R.page({ file: 'admin.html', ctx: p.ctx }); await p2.waitForSelector('#panel:not([hidden])'); want('a second tab is already signed in', await cls(p2) === 'in');
    const o = await R.page({ file: 'admin.html', w: 1280, h: 800 }); await login(o); want('another device can be signed in too', await cls(o) === 'in');
    // two devices change the site
    for (const x of [p, o]) { await x.click('[data-tab=site]'); await x.click('[data-sub=hours]'); await x.waitForSelector('#hours'); }
    await p.click('[data-off="1"]'); await p.click('#hours .b.silver'); await p.waitForTimeout(600); await o.click('[data-off="2"]'); await o.click('#hours .b.silver'); await o.waitForTimeout(700);
    want('the second save does not wipe the first', data().hours.closed.join() === '1' && (await toasts(o)).includes('من جهاز ثاني'), data().hours.closed.join() + ' ' + await toasts(o)); await o.waitForTimeout(100); want('and it now shows the newest', (await o.$$eval('#hours [data-off][aria-pressed=true]', a => a.map(e => e.dataset.off).join())) === '1', await o.$$eval('#hours [data-off][aria-pressed=true]', a => a.map(e => e.dataset.off).join()));
    // token ran out
    const old = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('cc.session')); s.u = Date.now() - 1000; s.a = s.a.slice(0, -4) + 'AAAA'; localStorage.setItem('cc.session', JSON.stringify(s)); return s.r; });
    await p.reload(); await p.waitForSelector('#panel:not([hidden])'); want('an old session renews itself', S.renews === 1 && !refresh.has(old) && await cls(p) === 'in', S.renews); await p2.waitForTimeout(100); await p2.click('#again'); await p2.waitForTimeout(500); want('the other tab uses the renewed one', S.renews === 1 && await cls(p2) === 'in', S.renews);
    // server refuses a token that looks valid here
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('cc.session')); s.a = s.a.slice(0, -4) + 'BBBB'; localStorage.setItem('cc.session', JSON.stringify(s)); }); await p.reload(); await p.waitForSelector('#panel:not([hidden])'); want('a refused token is renewed once and the page goes on', S.renews === 2 && await cls(p) === 'in', S.renews);
    // offline while working
    await p.click('.tools [data-add]'); await p.waitForTimeout(300); await p.click('[data-h]:not([disabled])'); await p.fill('#aName', 'حيدر'); S.down = true; await p.click('#sheet footer .b'); await p.waitForTimeout(700); want('no connection: says so and keeps what was typed', (await toasts(p)).includes('ما اكو اتصال') && (await p.$eval('#aName', e => e.value)) === 'حيدر' && !!(await p.$('#sheet[open]')), await toasts(p)); await p.click('#sheet [data-close]'); await p.click('#ask [data-y]'); await p.waitForTimeout(200); await p.click('#again'); await p.waitForTimeout(500); want('the top bar shows it', (await text(p, '#live')) === 'ما اكو اتصال');
    await p.reload(); await p.waitForSelector('body.stuck'); want('opening without a connection offers to try again', (await text(p, '#hold')).includes('جرّب مرة ثانية') && !!(await p.evaluate(() => localStorage.getItem('cc.session')))); S.down = false; await p.click('#hold button'); await p.waitForSelector('#panel:not([hidden])'); want('and works again after', await cls(p) === 'in');
    // password
    await p.click('[data-tab=site]'); await p.click('[data-sub=salon]'); await p.click('[data-edit=account]'); await p.fill('#nPass', 'short'); await p.click('#sheet footer .b'); want('a short password is refused', (await text(p, '#sheet .err')).includes('8')); await p.fill('#nPass', 'right-pass-1'); await p.fill('#nPass2', 'right-pass-2'); await p.click('#sheet footer .b'); want('two different words are refused', (await text(p, '#sheet .err')).includes('مو نفسهن')); await p.fill('#nPass2', 'right-pass-1'); await p.click('#sheet footer .b'); await p.waitForTimeout(400); want('the same old password is explained', (await text(p, '#sheet .err')).includes('القديمة')); await p.fill('#nPass', 'new-pass-22'); await p.fill('#nPass2', 'new-pass-22'); await p.click('#sheet footer .b'); await p.waitForTimeout(500); want('password changed', R.users['boss@test.local'].pass === 'new-pass-22' && (await toasts(p)).includes('تغيّرت كلمة المرور'));
    // out
    await p.click('#out'); await p.waitForSelector('#ask[open]'); await p.click('#ask [data-n]'); want('sign out asks first', await cls(p) === 'in'); await p.click('#out'); await p.click('#ask [data-y]'); await p.waitForTimeout(400); want('sign out clears everything', await cls(p) === 'out' && !(await p.evaluate(() => localStorage.getItem('cc.session'))) && (await p.$eval('#list', e => e.innerHTML)) === '' && !(await p.isVisible('#panel'))); await p2.waitForTimeout(200); want('and the other tab goes out with it', await cls(p2) === 'out');
    await login(p, 'new-pass-22'); want('the new password works', await cls(p) === 'in');
    // the session was ended on the server
    refresh.clear(); await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('cc.session')); s.u = Date.now() - 1000; localStorage.setItem('cc.session', JSON.stringify(s)); }); await p.reload(); await p.waitForSelector('#gate:not([hidden])'); want('an ended session asks to sign in again', (await text(p, '#gErr')).includes('انتهت الجلسة'), await text(p, '#gErr'));
    // permission removed while inside
    await login(p, 'new-pass-22'); sql('delete from cc_admins'); await p.reload(); await p.waitForSelector('#gate:not([hidden])'); want('an account that lost its permission is out', (await text(p, '#gErr')).includes('ما عنده صلاحية'));
    await o.click('[data-off="4"]'); await o.click('#hours .b.silver'); await o.waitForTimeout(600); want('and cannot save from another device', data().hours.closed.join() === '1');
    want('no errors in the page', !R.log.length, R.log.join(' | '));
  } catch (e) { console.log('FAIL stopped: ' + e.message.slice(0, 700)); }
  await R.end(); process.exit(); })();
