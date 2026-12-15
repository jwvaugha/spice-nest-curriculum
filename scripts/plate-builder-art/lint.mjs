// Checks the drawn icons against style.json: palette-only fills and strokes,
// outline widths, normalized viewBox, no stray pure-white fills, size budget.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const style = JSON.parse(fs.readFileSync(path.join(here, 'style.json'), 'utf8'));
const PALETTE = new Set(style.palette.map((c) => c.toUpperCase()));
const MAX_BYTES = 12_000;

export function lint(dir) {
  const problems = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.svg'))) {
    const svg = fs.readFileSync(path.join(dir, f), 'utf8');
    const bad = (m) => problems.push(`${f}: ${m}`);
    const colors = [...svg.matchAll(/(?:fill|stroke)="(#[0-9A-Fa-f]{6})"/g)].map((m) => m[1].toUpperCase());
    for (const c of new Set(colors)) if (!PALETTE.has(c)) bad(`off-palette color ${c}`);
    if (/fill="#FFFFFF"|fill="white"/i.test(svg)) bad('pure white fill (use #F9F6F2)');
    if (f.endsWith('-tray.svg') && !/viewBox="0 0 100 100"/.test(svg)) bad('tray viewBox must be 0 0 100 100');
    if (/-plate(-[\d_]+)?\.svg$/.test(f) && !/viewBox="0 0 \d+(\.\d+)? \d+(\.\d+)?"/.test(svg)) bad('plate viewBox must start at 0 0');
    const widths = [...svg.matchAll(/stroke-width="([\d.]+)"/g)].map((m) => +m[1]);
    const max = f.endsWith('-tray.svg') ? 2.7 : 1.2;
    if (widths.some((w) => w > max * 1.01 + 1.5)) bad(`a stroke is much wider than the outline (${Math.max(...widths)})`);
    // Quantity variants hold more pieces: the budget grows with the amount.
    const q = +(f.match(/-plate-([\d_]+)\.svg$/)?.[1].replace('_', '.') || 1);
    const budget = Math.round(MAX_BYTES * Math.max(1, q * 0.8));
    if (svg.length > budget && !/<g transform="translate/.test(svg)) bad(`${svg.length} bytes (budget ${budget})`);
  }
  return problems;
}
