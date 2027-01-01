import { t } from './comun.js';

export const RCB = {
  '1.5': { 50: 130, 67: 80, 83: 30 },
  '1.7': { 50: 490, 67: 390, 83: 290 },
  '2.0': { 50: 1050, 67: 870, 83: 690 },
};
export const RCB_DESDE = 2025;
export const METAS = ['1.5', '1.7', '2.0'];
export const PROBS = ['50', '67', '83'];
export const presupuesto = (meta, prob) => RCB[meta]?.[prob] ?? null;
export const TCRE = { c: 0.45, lo: 0.27, hi: 0.63 };
export const T2024 = { c: 1.36, lo: 1.1, hi: 1.7 };
export const AR6 = {
  c3: { e: 20, elo: 13, ehi: 26, t: 1.6, tlo: 1.5, thi: 1.8, lim: '2', prob: '>67' },
  c4: { e: 28, elo: 19, ehi: 35, t: 1.8, tlo: 1.5, thi: 2.0, lim: '2', prob: '>50' },
  c6: { e: 52, elo: 45, ehi: 57, t: 2.7, tlo: 2.4, thi: 2.9, lim: '3', prob: '>50' },
};
export const AR6_ANIO = 2050;
export const GEC = { c3: 20, c4: 35, anio: 2050, mejor30: -2.25, media1820: -0.9, requerida: -5.7, reciente: -2.2, pibOcde: 2.6,
  kgHoy: 0.5, kgReq: 0.009, kgRec: 0.02, desde: 2019 };

const enl = (doi) => `<a href="https://doi.org/${doi}" target="_blank" rel="noopener">doi:${doi}</a>`;
export const DOI_GEC = '10.1016/j.gloenvcha.2025.103009';
export const CITA_GEC = () => `<b>Infante-Amate, Travieso ${t('y', 'and')} Aguilera (2025)</b>, ${t('«', '“')}The history of a +3 °C future: Global and regional drivers of greenhouse gas emissions (1820–2050)${t('»', '”')}, <i>Global Environmental Change</i> 92, 103009 (${enl(DOI_GEC)})`;
export const CITA_FORSTER = () => `Forster ${t('y otros', 'et al.')} (2025), ${t('«', '“')}Indicators of Global Climate Change 2024${t('»', '”')}, <i>Earth System Science Data</i> 17, 2641–2680 (${enl('10.5194/essd-17-2641-2025')})`;
export const CITA_IPCC = () => `IPCC (2021), ${t('«', '“')}Summary for Policymakers${t('»', '”')}, ${t('en', 'in')} <i>Climate Change 2021: The Physical Science Basis</i>, ${t('Grupo de Trabajo I', 'Working Group I')} (${enl('10.1017/9781009157896.001')})`;
export const CITA_IPCC3 = () => `IPCC (2022), ${t('«', '“')}Summary for Policymakers${t('»', '”')}, ${t('en', 'in')} <i>Climate Change 2022: Mitigation of Climate Change</i>, ${t('Grupo de Trabajo III', 'Working Group III')} (${enl('10.1017/9781009157926.001')})`;

export function proyectar({ Eb, yb, popRel, g, r, hasta }) {
  const out = [], f = (1 + g) * (1 + r);
  for (let y = yb + 1; y <= hasta; y++) {
    const p = popRel(y); if (p == null) break;
    out.push({ y, v: Eb * p * f ** (y - yb), p });
  }
  return out;
}
export const poblacionRel = (base, yb, d) => (y) => { const b0 = base(yb), b = base(y); return b0 > 0 && b > 0 ? (b / b0) * (1 + d) ** (y - yb) : null; };
export function acumuladoGt(tray, desde = RCB_DESDE, hasta = Infinity) {
  let s = 0; for (const d of tray) if (d.y >= desde && d.y <= hasta) s += d.v; return s / 1000;
}
export function anioAgota(tray, gt, desde = RCB_DESDE) {
  let s = 0; for (const d of tray) { if (d.y < desde) continue; s += d.v / 1000; if (s >= gt) return d.y; } return null;
}
export const calentamiento = (gt) => ({ c: TCRE.c * gt / 1000, lo: TCRE.lo * gt / 1000, hi: TCRE.hi * gt / 1000 });
export const SOLVER = { R: [-0.6, 0.2], G: [-0.3, 0.2], TOL: 1e-7, ITERS: 200 };
export function biseccion(fn, objetivo, lo, hi, tol = SOLVER.TOL, iters = SOLVER.ITERS) {
  let flo = fn(lo) - objetivo; const fhi = fn(hi) - objetivo;
  if (flo * fhi > 0) return null;
  for (let k = 0; k < iters; k++) {
    const mid = 0.5 * (lo + hi), fm = fn(mid) - objetivo;
    if (Math.abs(fm) < tol || hi - lo < tol) return mid;
    if (flo * fm < 0) hi = mid; else { lo = mid; flo = fm; }
  }
  return 0.5 * (lo + hi);
}
export function resolver(cual, o, gt) {
  const fn = (x) => acumuladoGt(proyectar({ ...o, [cual]: x }), RCB_DESDE, o.hasta);
  const [a, b] = cual === 'r' ? SOLVER.R : SOLVER.G;
  return biseccion(fn, gt, a, b);
}
export function resolverNivel(cual, o, anio, nivel) {
  const p = o.popRel(anio), n = anio - o.yb; if (p == null || !(n > 0) || !(o.Eb > 0)) return null;
  const f = (nivel / (o.Eb * p)) ** (1 / n);
  return cual === 'r' ? f / (1 + o.g) - 1 : f / (1 + o.r) - 1;
}
export const tasaMedia = (a, b, n) => (a > 0 && b > 0 && n > 0 ? (b / a) ** (1 / n) - 1 : null);
export function mejorTramo(f, y0, y1, n) {
  let mejor = null;
  for (let a = y0; a + n <= y1; a++) {
    const r = tasaMedia(f(a), f(a + n), n);
    if (r != null && (!mejor || r < mejor.r)) mejor = { r, a, b: a + n };
  }
  return mejor;
}
