// Writes seed.sql from site/js/data.js, so the server starts with exactly what the page shows.
import { writeFileSync } from 'node:fs';
import { DEFAULTS } from '../site/js/data.js';
writeFileSync(new URL('./seed.sql', import.meta.url), `insert into public.cc_content (id, data) values (1, $cc$${JSON.stringify(DEFAULTS)}$cc$::jsonb);\n`);
