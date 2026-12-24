/**
 * Document detection for the camera scanner (pure functions, no DOM, so they are unit-testable).
 *
 * The detector does NOT just look for "something in the frame". It finds the four straight borders of a rectangle near the guide frame
 * (allowing a few degrees of tilt), then checks that the rectangle:
 *   - has the proportions of the expected document (ID-1 card 85.6x54 mm, or passport data page 125x88 mm),
 *   - is the right size (fills the guide), is centred and level,
 *   - has real content inside (text/photo), is neither dark nor glared.
 * Only then does it report GEOMETRY_OK. Focus is measured separately on a higher-resolution crop (see `sharpness`).
 */
export interface Frame { data: Uint8ClampedArray; width: number; height: number }
export interface DocSpec { id: 'ID1' | 'ID3'; label: string; ratio: number; sides: 1 | 2 }
export const DOC_SPECS: Record<'ID1' | 'ID3', DocSpec> = {
  ID1: { id: 'ID1', label: 'ID card', ratio: 85.6 / 53.98, sides: 2 },
  ID3: { id: 'ID3', label: 'passport photo page', ratio: 125 / 88, sides: 1 },
};
export const specFor = (documentType?: string): DocSpec => (documentType === 'PASSPORT' ? DOC_SPECS.ID3 : DOC_SPECS.ID1);

export interface Pt { x: number; y: number }
export type DetectCode = 'NO_DOC' | 'NOT_MATCHING' | 'TOO_FAR' | 'TOO_CLOSE' | 'OFF_CENTRE' | 'TILTED' | 'DARK' | 'GLARE' | 'GEOMETRY_OK';
export interface Detection {
  code: DetectCode; rect: { x: number; y: number; w: number; h: number } | null; quad: Pt[] | null;
  tiltDeg: number; dx: number; dy: number; fill: number; aspect: number;
}
export interface Rect { x: number; y: number; w: number; h: number }

/** The on-screen guide: as large as fits (86% of the width, 80% of the height) with the document's proportions, centred. */
export function guideRect(W: number, H: number, ratio: number): Rect {
  const w = Math.min(W * 0.86, H * 0.8 * ratio); const h = w / ratio; return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}

const SLOPES = [-0.07, -0.05, -0.035, -0.02, -0.01, 0, 0.01, 0.02, 0.035, 0.05, 0.07];
interface Line { pos: number; slope: number; score: number }
export const TOLERANCE = { aspect: 0.08, fillMin: 0.88, fillMax: 1.12, centre: 0.035, tiltDeg: 3.5, minLine: 0.55 };

function gray(f: Frame) {
  const n = f.width * f.height; const g = new Float32Array(n);
  for (let i = 0; i < n; i++) g[i] = 0.299 * f.data[i * 4] + 0.587 * f.data[i * 4 + 1] + 0.114 * f.data[i * 4 + 2];
  const o = new Float32Array(g); const W = f.width, H = f.height; // copy first so the 1px frame border keeps real values (no fake edge at the image boundary)
  // 3x3 box blur: suppresses sensor noise before edge detection
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; o[i] = (g[i - W - 1] + g[i - W] + g[i - W + 1] + g[i - 1] + g[i] + g[i + 1] + g[i + W - 1] + g[i + W] + g[i + W + 1]) / 9; }
  return o;
}

export function detectDocument(f: Frame, spec: DocSpec): Detection {
  const W = f.width, H = f.height; const g = gray(f); const none = (code: DetectCode = 'NO_DOC'): Detection => ({ code, rect: null, quad: null, tiltDeg: 0, dx: 0, dy: 0, fill: 0, aspect: 0 });
  const gx = new Float32Array(W * H), gy = new Float32Array(W * H);
  let sum = 0, sum2 = 0, cnt = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    const sx = -g[i - W - 1] - 2 * g[i - 1] - g[i + W - 1] + g[i - W + 1] + 2 * g[i + 1] + g[i + W + 1];
    const sy = -g[i - W - 1] - 2 * g[i - W] - g[i - W + 1] + g[i + W - 1] + 2 * g[i + W] + g[i + W + 1];
    gx[i] = sx; gy[i] = sy; const m = Math.abs(sx) + Math.abs(sy); sum += m; sum2 += m * m; cnt++;
  }
  const mean = sum / cnt, sd = Math.sqrt(Math.max(0, sum2 / cnt - mean * mean)); const T = Math.max(40, mean + 1.2 * sd);
  const eH = (x: number, y: number) => y > 0 && y < H - 1 && x >= 0 && x < W && (Math.abs(gy[y * W + x]) > T || Math.abs(gy[(y - 1) * W + x]) > T || Math.abs(gy[(y + 1) * W + x]) > T); // horizontal borders
  const eV = (x: number, y: number) => x > 0 && x < W - 1 && y >= 0 && y < H && (Math.abs(gx[y * W + x]) > T || Math.abs(gx[y * W + x - 1]) > T || Math.abs(gx[y * W + x + 1]) > T); // vertical borders

  const G = guideRect(W, H, spec.ratio); const xc = G.x + G.w / 2, yc = G.y + G.h / 2;
  const x0 = Math.round(G.x + 0.15 * G.w), x1 = Math.round(G.x + 0.85 * G.w), y0 = Math.round(G.y + 0.15 * G.h), y1 = Math.round(G.y + 0.85 * G.h);

  /** Best straight edge: the outermost line whose continuity is strong and close to the strongest one found in the search band. */
  const pick = (horizontal: boolean, centre: number, band: number, outerIsLow: boolean): Line | null => {
    const lim = horizontal ? H : W; const lo = Math.max(3, Math.round(centre - band)), hi = Math.min(lim - 4, Math.round(centre + band)); const a = horizontal ? x0 : y0, b = horizontal ? x1 : y1; const span = b - a + 1;
    const cands: Line[] = []; let best = 0;
    for (let p = lo; p <= hi; p++) {
      let bs = 0, bsl = 0;
      for (const s of SLOPES) {
        let c = 0;
        for (let t = a; t <= b; t++) { if (horizontal) { if (eH(t, Math.round(p + s * (t - xc)))) c++; } else if (eV(Math.round(p + s * (t - yc)), t)) c++; }
        const sc = c / span; if (sc > bs) { bs = sc; bsl = s; }
      }
      cands.push({ pos: p, slope: bsl, score: bs }); if (bs > best) best = bs;
    }
    if (best < TOLERANCE.minLine) return null;
    const ok = cands.filter((c) => c.score >= Math.max(TOLERANCE.minLine, 0.8 * best));
    return outerIsLow ? ok[0] : ok[ok.length - 1];
  };
  const bandY = 0.3 * G.h, bandX = 0.3 * G.w;
  const top = pick(true, G.y, bandY, true), bottom = pick(true, G.y + G.h, bandY, false), left = pick(false, G.x, bandX, true), right = pick(false, G.x + G.w, bandX, false);
  if (!top || !bottom || !left || !right) return none();

  const yt = top.pos, yb = bottom.pos, xl = left.pos, xr = right.pos; const w = xr - xl, h = yb - yt;
  if (w < 20 || h < 12 || h <= 0) return none();
  const tiltH = Math.atan((top.slope + bottom.slope) / 2), tiltV = -Math.atan((left.slope + right.slope) / 2); const tiltDeg = ((tiltH + tiltV) / 2) * (180 / Math.PI);
  if (Math.abs(tiltH - tiltV) * (180 / Math.PI) > 4) return none(); // the four borders do not agree: not a rectangle
  const aspect = w / h, fill = w / G.w; const cx = (xl + xr) / 2, cy = (yt + yb) / 2; const dx = (cx - W / 2) / W, dy = (cy - H / 2) / H;
  const quad: Pt[] = [{ x: xl + left.slope * (yt - yc), y: yt + top.slope * (xl - xc) }, { x: xr + right.slope * (yt - yc), y: yt + top.slope * (xr - xc) }, { x: xr + right.slope * (yb - yc), y: yb + bottom.slope * (xr - xc) }, { x: xl + left.slope * (yb - yc), y: yb + bottom.slope * (xl - xc) }];
  const base = { rect: { x: xl, y: yt, w, h }, quad, tiltDeg, dx, dy, fill, aspect };
  if (Math.abs(aspect / spec.ratio - 1) > TOLERANCE.aspect) return { code: 'NOT_MATCHING', ...base };
  if (fill < TOLERANCE.fillMin) return { code: 'TOO_FAR', ...base };
  if (fill > TOLERANCE.fillMax) return { code: 'TOO_CLOSE', ...base };
  if (Math.abs(dx) > TOLERANCE.centre || Math.abs(dy) > TOLERANCE.centre) return { code: 'OFF_CENTRE', ...base };
  if (Math.abs(tiltDeg) > TOLERANCE.tiltDeg) return { code: 'TILTED', ...base };

  // interior: real content, not too dark, no glare
  const ix0 = Math.round(xl + 0.06 * w), ix1 = Math.round(xr - 0.06 * w), iy0 = Math.round(yt + 0.06 * h), iy1 = Math.round(yb - 0.06 * h);
  let n = 0, edges = 0, bright = 0, total = 0;
  for (let y = Math.max(1, iy0); y < Math.min(H - 1, iy1); y++) for (let x = Math.max(1, ix0); x < Math.min(W - 1, ix1); x++) {
    const i = y * W + x; n++; total += g[i]; if (g[i] >= 248) bright++; if (Math.abs(gx[i]) + Math.abs(gy[i]) > T) edges++;
  }
  if (!n) return none();
  if (total / n < 55) return { code: 'DARK', ...base };
  if (bright / n > 0.035) return { code: 'GLARE', ...base };
  if (edges / n < 0.012) return { code: 'NO_DOC', ...base }; // empty rectangle (blank surface, screen, folder)
  return { code: 'GEOMETRY_OK', ...base };
}

/** Focus measure: variance of the Laplacian (higher = sharper). Run on a crop of the document ~640px wide. */
export function sharpness(f: Frame): number {
  const W = f.width, H = f.height; const g = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = 0.299 * f.data[i * 4] + 0.587 * f.data[i * 4 + 1] + 0.114 * f.data[i * 4 + 2];
  let m = 0, m2 = 0, n = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; const l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - W] - g[i + W]; m += l; m2 += l * l; n++; }
  return n ? m2 / n - (m / n) ** 2 : 0;
}
export const MIN_SHARPNESS = 90;

export const MESSAGES: Record<DetectCode, (label: string, d?: Detection) => string> = {
  NO_DOC: (l) => `Place your ${l} inside the frame, held flat and landscape`,
  NOT_MATCHING: (l) => `That doesn't look like a ${l}. Use the original document`,
  TOO_FAR: () => 'Move closer',
  TOO_CLOSE: () => 'Move back a little',
  OFF_CENTRE: (_l, d) => `Centre the document${d ? (Math.abs(d.dx) > Math.abs(d.dy) ? (d.dx > 0 ? ' — move it left' : ' — move it right') : d.dy > 0 ? ' — move it up' : ' — move it down') : ''}`,
  TILTED: () => 'Straighten the document',
  DARK: () => 'Too dark — move to a brighter spot or turn on the light',
  GLARE: () => 'Reflection detected — tilt the document slightly',
  GEOMETRY_OK: () => 'Hold still…',
};