// Preview copy only. A new version of the preview reloads the page: the place, the language, and an open window with what was typed in it come back.
import { app, book } from './app.js';

const hot = window.claude && window.claude.hot;

function back(d) {
  if (!d || !d.lang) return;
  const l = d.lang !== app.say.lang && document.querySelector(`[data-lang="${CSS.escape(d.lang)}"]`);
  if (l) l.click();
  setTimeout(() => {
    if (d.y) scrollTo({ top: d.y, behavior: 'instant' });
    if (d.draft) book.draft(d.draft);
  }, l ? 400 : 0);
}

if (hot) {
  if (hot.snapshot) hot.snapshot(() => ({ draft: book.draft(), y: Math.round(scrollY), lang: app.say.lang }));
  if (hot.ready) hot.ready(back); else back(hot.data);
}
