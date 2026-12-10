// Copy and subject collision check.
// Each section that has a subject image declares its box in frame percent: data-obj="x0,y0,x1,y1".
// The script reads that box against the section's .frame (or [data-frame]) and measures the overlap
// with the section's copy block (.copy or [data-copy]) at several viewport sizes.
// usage: node <skill-dir>/scripts/overlap.mjs <url> [--sizes=1280x720,1366x768,1440x900,1920x1080,2000x815] [--wait=900]
import { chromium } from 'playwright';

const url = process.argv[2];
if (!url) { console.error('usage: node overlap.mjs <url> [--sizes=WxH,...] [--wait=ms]'); process.exit(2); }
const arg = name => process.argv.find(a => a.startsWith(`--${name}=`))?.split('=')[1];
const sizes = (arg('sizes') || '1280x720,1366x768,1440x900,1920x1080,2000x815').split(',').map(s => s.split('x').map(Number));
const wait = Number(arg('wait') || 900);

const browser = await chromium.launch();
let fail = 0;
for (const [w, h] of sizes) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto(url, { waitUntil: 'networkidle' });
  const ids = await page.$$eval('[data-obj]', els => els.map((e, i) => e.id || (e.id = `obj-${i}`)));
  for (const id of ids) {
    await page.evaluate(id => document.getElementById(id).scrollIntoView({ behavior: 'instant' }), id);
    await page.waitForTimeout(wait);
    const area = await page.evaluate(id => {
      const el = document.getElementById(id);
      const frame = el.querySelector('[data-frame], .frame');
      const copy = el.querySelector('[data-copy], .copy');
      if (!frame || !copy) return -1;
      const fr = frame.getBoundingClientRect();
      const [x0, y0, x1, y1] = el.dataset.obj.split(',').map(Number);
      const o = { l: fr.left + fr.width * x0 / 100, r: fr.left + fr.width * x1 / 100, t: fr.top + fr.height * y0 / 100, b: fr.top + fr.height * y1 / 100 };
      const c = copy.getBoundingClientRect();
      const ox = Math.max(0, Math.min(c.right, o.r) - Math.max(c.left, o.l));
      const oy = Math.max(0, Math.min(c.bottom, o.b) - Math.max(c.top, o.t));
      return Math.round(ox * oy);
    }, id);
    if (area === -1) console.log(`${w}x${h} #${id}: no frame or copy element found, skipped`);
    else if (area > 0) { fail++; console.log(`${w}x${h} #${id}: overlap ${area}px²`); }
  }
  await page.close();
}
await browser.close();
console.log(fail ? `${fail} overlap(s)` : 'no overlaps');
process.exit(fail ? 1 : 0);
