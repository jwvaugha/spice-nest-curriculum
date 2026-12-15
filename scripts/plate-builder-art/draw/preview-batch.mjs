// Draws one batch into a scratch folder and lints it, without touching out/
// or the app. Lets several batches be worked on at once.
// node draw/preview-batch.mjs ./batch3-vegetables.mjs /abs/out/dir
import fs from 'fs';
import path from 'path';
import { pathToFileURL, fileURLToPath } from 'url';
import { VISUAL_FOODS } from '../foods.mjs';
import { lint } from '../lint.mjs';
import { amountsFor, qSuffix, viewBoxOf } from '../amounts.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const [file, out] = process.argv.slice(2);
const mod = await import(pathToFileURL(path.resolve(here, file)).href);
const batch = Object.values(mod).find((v) => typeof v === 'object');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const byVisual = Object.fromEntries(VISUAL_FOODS.map((v) => [v.visual, v]));
const rows = [];
for (const [visual, art] of Object.entries(batch)) {
  const v = byVisual[visual];
  if (!v) throw new Error(`${visual} isn't in foods.mjs`);
  fs.writeFileSync(path.join(out, `${visual}-tray.svg`), art.tray());
  if (v.plate[0] !== 'caddy') {
    const [w, d] = v.footprint[v.ids[0]];
    const qs = art.quantities ? amountsFor(visual) : [1];
    for (const q of qs) fs.writeFileSync(path.join(out, `${visual}-plate-${qSuffix(q)}.svg`), art.plate(w * 10, d * 10, q));
    rows.push({ visual, qs });
  }
}
// sheet.html: each visual's amounts in a row at game scale (a 260 px plate =
// 250 mm) on a plate-sized dashed circle, so size and piece scale can be judged.
const PX = 260 / 250;
fs.writeFileSync(path.join(out, 'sheet.html'), `<!doctype html><body style="margin:16px;font:12px system-ui;background:#fff">${rows.map(({ visual, qs }) => `<h3 style="margin:12px 0 4px">${visual}</h3><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${qs.map((q) => { const f = `${visual}-plate-${qSuffix(q)}.svg`; const [vw, vh] = viewBoxOf(fs.readFileSync(path.join(out, f), 'utf8')); return `<figure style="margin:0;text-align:center"><div style="width:${Math.round(250 * PX)}px;height:${Math.round(250 * PX)}px;border:1px dashed #ccc;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#F9F6F2"><img src="${f}" style="width:${(vw * PX).toFixed(1)}px;height:${(vh * PX).toFixed(1)}px"></div><figcaption>${q}</figcaption></figure>`; }).join('')}</div>`).join('')}</body>`);
const p = lint(out);
console.log(`${Object.keys(batch).length} drawn → ${out}; lint: ${p.length ? '\n' + p.join('\n') : 'clean'}`);
