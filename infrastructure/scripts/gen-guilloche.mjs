#!/usr/bin/env node
/**
 * Generates the engraved "guilloché" rosette used as the brand's security-pattern motif (hero backgrounds, auth panel, footer).
 * Output: apps/web/public/brand/guilloche.svg  (alpha-only artwork; the site tints it with CSS mask-image).
 * Re-run after changing the parameters:  node infrastructure/scripts/gen-guilloche.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, '../../apps/web/public/brand/guilloche.svg');
const C = 500; // centre of a 1000 x 1000 canvas
const f = (n) => (Math.round(n * 10) / 10).toString();

/** One wavy ring: r(t) = base + amp * sin(waves * t + phase). */
function ring(base, amp, waves, phase, points) {
  // Relative line segments with 1-decimal rounding keep the file small; the rounding error is tracked so it never accumulates.
  let d = ''; let px = 0, py = 0;
  for (let i = 0; i < points; i++) {
    const t = (i / points) * Math.PI * 2;
    const r = base + amp * Math.sin(waves * t + phase);
    const x = C + r * Math.cos(t), y = C + r * Math.sin(t);
    if (i === 0) { px = Math.round(x * 10) / 10; py = Math.round(y * 10) / 10; d += 'M' + f(px) + ' ' + f(py) + 'l'; continue; }
    const nx = Math.round(x * 10) / 10, ny = Math.round(y * 10) / 10;
    const dx = Math.round((nx - px) * 10) / 10, dy = Math.round((ny - py) * 10) / 10;
    const a = f(dx), b = f(dy);
    d += a + (b.startsWith('-') ? '' : ' ') + b + ' ';
    px = nx; py = ny;
  }
  return d.trimEnd() + 'z';
}

const paths = [];
// Main field: two counter-phased families of rings cross to form the woven lattice typical of banknote engraving.
const N = 18;
for (let i = 0; i < N; i++) {
  const k = i / (N - 1);
  const base = 160 + k * 310;
  const amp = 9 + 17 * k;
  paths.push(ring(base, amp, 30, i * 0.3, 420));
  paths.push(ring(base, amp, 30, -i * 0.3 + Math.PI / 30, 420));
}
// Inner rosette.
for (let i = 0; i < 10; i++) paths.push(ring(30 + i * 10, 5 + i * 0.8, 12, i * 0.5, 160));
// Quiet outer guard rings.
for (const r of [486, 492, 497]) paths.push(ring(r, 0, 1, 0, 180));
// Fine radial sunburst between the inner rosette and the main field.
let rays = '';
for (let i = 0; i < 90; i++) { const a = (i / 90) * Math.PI * 2; rays += `M${f(C + 136 * Math.cos(a))} ${f(C + 136 * Math.sin(a))}l${f(10 * Math.cos(a))} ${f(10 * Math.sin(a))}`; }
paths.push(rays);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" fill="none" stroke="#fff" stroke-width="0.7" stroke-linejoin="round" stroke-linecap="round"><path d="${paths.join('')}"/></svg>\n`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, svg);
console.log(`wrote ${out} (${(svg.length / 1024).toFixed(0)} KB)`);
