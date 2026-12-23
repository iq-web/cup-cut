// Preview copy only. A new version of the preview reloads the page: the open window and what was typed in it come back.
const hot = window.claude && window.claude.hot, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const wait = ms => new Promise(ok => setTimeout(ok, ms));
const dash = k => k.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
const byData = e => Object.entries(e.dataset).map(([k, v]) => `[data-${dash(k)}="${CSS.escape(v)}"]`).join('');
const named = e => (e.id ? '#' + CSS.escape(e.id) : byData(e));
const pressed = b => b.getAttribute('aria-pressed') === 'true', value = e => (e.type === 'checkbox' ? e.checked : e.value);

let opener = [];
document.addEventListener('click', e => {
  const b = e.target.closest('main [data-id], main [data-edit], main [data-add], #sheet [data-move]');
  if (b) opener = b.closest('#sheet') ? [...opener, '#sheet [data-move]'] : ['main ' + byData(b)];
}, true);

// typed is what stands in the open window, or in the card with the hours, which has none
const box = () => ($('#sheet[open]') ? '#sheet ' : '#hours ');
const keep = () => ({
  tab: $('#tabs [aria-current]').dataset.tab,
  sub: ($('#subs [aria-pressed=true]') || { dataset: {} }).dataset.sub || '',
  day: ($('#week [aria-pressed=true]') || { dataset: {} }).dataset.day || '',
  open: $('#sheet[open]') ? opener : [],
  press: $$(box() + '[aria-pressed]').map(b => [named(b), pressed(b)]),
  typed: $$(box() + ':is(input:not([type=file]):not([type=password]), select, textarea)').map(e => [named(e), value(e)])
});

async function back(d) {
  if (!d || !d.tab) return;
  for (let i = 0; i < 50 && $('#panel').hidden; i++) await wait(100);
  const press = async s => { const b = $(s); if (b) { b.click(); await wait(30); } };
  await press(`#tabs [data-tab="${CSS.escape(d.tab)}"]`);
  if (d.tab === 'site' && d.sub) await press(`#subs [data-sub="${CSS.escape(d.sub)}"]`);
  if (['list', 'table'].includes(d.tab) && d.day) await press(`#week [data-day="${CSS.escape(d.day)}"]`);
  for (const s of d.open) { const b = $(s); if (!b) return; b.click(); await wait(300); }
  if (!d.press.length && !d.typed.length) return;
  // press what was pressed first, then release what was not (days off, for example)
  for (const want of [true, false]) for (const [s, on] of d.press) {
    const b = on === want && s && $(box() + s);
    if (b && pressed(b) !== want) { b.click(); await wait(10); }
  }
  for (const [s, v] of d.typed) {
    const e = s && $(box() + s);
    if (!e || value(e) === v) continue;
    if (e.type === 'checkbox') e.click(); else { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }
  }
}

if (hot) {
  if (hot.snapshot) hot.snapshot(keep);
  if (hot.ready) hot.ready(back); else back(hot.data);
}
