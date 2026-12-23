// Makes site/img/mirror.webp: node assets/render/still.cjs [pixels]   and site/img/share.jpg: node assets/render/still.cjs share
// (needs Playwright with Chromium, and Python with Pillow and numpy)
const { chromium } = require('playwright'), { serve, GL } = require('../../checks/serve.cjs'), path = require('path'), os = require('os'), root = path.join(__dirname, '../..'), share = process.argv[2] === 'share', px = +process.argv[2] || 1500, W = share ? 2400 : px, H = share ? 1260 : px, tmp = path.join(os.tmpdir(), 'cc-still.png');
(async () => {
  const s = await serve(root, 8899), b = await chromium.launch({ args: GL }), p = await b.newPage({ viewport: { width: W, height: H } });
  p.on('pageerror', e => console.log(e.message));
  await p.goto(`http://localhost:8899/assets/render/still.html?${share ? `w=${W}&h=${H}&r=${H * .415}` : 'px=' + px}`); await p.waitForFunction(() => document.title, null, { timeout: 60000 }); console.log(await p.title());
  await p.screenshot({ path: tmp }); await b.close(); s.close();
  // drawn twice as large and made smaller: smooth edges
  if (share) return console.log(String(require('child_process').execFileSync('python3', ['-c', `import os
from PIL import Image
Image.open('${tmp}').convert('L').convert('RGB').resize((1200, 630), Image.LANCZOS).save('${root}/site/img/share.jpg', quality=90, optimize=True, progressive=True); print(os.path.getsize('${root}/site/img/share.jpg'))`])));
  // its edge fades out, so that it melts into the painted wall
  console.log(String(require('child_process').execFileSync('python3', ['-c', `import numpy as np, os
from PIL import Image
im = np.asarray(Image.open('${tmp}').convert('L')).astype(float); n = len(im); y, x = np.mgrid[:n, :n]; d = np.hypot(x - n / 2 + .5, y - n / 2 + .5) / (n / 2)
t = np.clip((.985 - d) / (.985 - .64), 0, 1); a = t * t * (3 - 2 * t)
Image.fromarray(np.dstack([im, im, im, a * 255]).round().astype('uint8'), 'RGBA').save('${root}/site/img/mirror.webp', quality=86, alpha_quality=90, method=6); print(os.path.getsize('${root}/site/img/mirror.webp'))`])));
})();
