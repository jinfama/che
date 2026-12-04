// CHE · escenarios: el antiguo «What if? / ¿Y si…?» de Growth & Earth llevado al análisis de CHE (CHE-20; Juan, 2-dic-2026:
// «y luego en análisis sección que había de escenarios…»; 3-dic-2026: «en análisis no está lo de What if? … y ahí poner la
// cita de The history of a +3 °C…»).
// Aritmética pura, sin DOM ni d3, adaptada de js/whatif/whatif-model.js (especificación citada en su cabecera:
// GROWTH_AND_EARTH_WHATIF_SPEC.md v0.3): identidad de Kaya E = P · y · I, proyección a tasa constante, resolvedor inverso
// por bisección (mismos corchetes y regla de parada) y termómetro TCRE. Se copia y no se importa porque la copia pública
// solo lleva js/che/ (build/che/preparar_publicacion.py).
// Lo que no es cuenta de la web es una constante publicada, con su cita exacta en la página: los presupuestos de carbono
// restantes y el calentamiento de 2024 de Forster et al. (2025), la TCRE del IPCC AR6 y las cifras de Infante-Amate,
// Travieso y Aguilera (2025). Nada sin fuente: las cifras históricas vienen de las bases del proyecto (data/che) y la
// población proyectada, de la base de población (data/che/escenarios.json); el visor no proyecta población.
import { t } from './comun.js';

// ───────── constantes publicadas (con su localizador) ─────────
// Forster et al. (2025), ESSD 17, 2641–2680, tabla 8 (p. 2663): «Estimated remaining carbon budgets from the beginning of
// 2025 (Gt CO2)», por probabilidad de no pasar de esa temperatura. Leída en la biblioteca (wrk_ddfa10c4f3d72899, PDF p. 23).
export const RCB = {
  '1.5': { 50: 130, 67: 80, 83: 30 },
  '1.7': { 50: 490, 67: 390, 83: 290 },
  '2.0': { 50: 1050, 67: 870, 83: 690 },
};
export const RCB_DESDE = 2025;
export const METAS = ['1.5', '1.7', '2.0'];
export const PROBS = ['50', '67', '83'];
export const presupuesto = (meta, prob) => RCB[meta]?.[prob] ?? null;
// IPCC AR6 GT I, SPM D.1.1: cada 1000 Gt de CO2 acumulado causa probablemente de 0,27 a 0,63 °C, con 0,45 °C de mejor
// estimación (es la misma TCRE con la que la base de emisiones atribuye el calentamiento del CO2 a cada país).
export const TCRE = { c: 0.45, lo: 0.27, hi: 0.63 };
// Forster et al. (2025), p. 2659: «The single-year average human-induced warming is assessed to be 1.36 [1.1 to 1.7] °C in
// 2024 relative to 1850–1900».
export const T2024 = { c: 1.36, lo: 1.1, hi: 1.7 };
// IPCC (2022), AR6 GT III, SPM, tabla SPM.2 (pp. 22–23 del PDF de la biblioteca, wrk_1e40e78a59db0b42): por categoría de
// trayectorias, emisiones de todos los gases en 2050 (mediana [p5–p95], Gt CO2e al año) y calentamiento en 2100 (mediana
// [p5–p95], °C, 50 % de probabilidad). Las categorías emparejan emisiones de 2050 con temperaturas de 2100, no de 2050.
export const AR6 = {
  c3: { e: 20, elo: 13, ehi: 26, t: 1.6, tlo: 1.5, thi: 1.8, lim: '2', prob: '>67' },
  c4: { e: 28, elo: 19, ehi: 35, t: 1.8, tlo: 1.5, thi: 2.0, lim: '2', prob: '>50' },
  c6: { e: 52, elo: 45, ehi: 57, t: 2.7, tlo: 2.4, thi: 2.9, lim: '3', prob: '>50' },
};
export const AR6_ANIO = 2050;
// Infante-Amate, Travieso y Aguilera (2025), GEC 92, 103009. Lo que imprime el artículo: sección 2.3 (p. 3), «approximately
// 20 GtCO2-eq for C3 and 35 GtCO2-eq for C4», que asocia a ~2 °C y ~3 °C; resumen, mejor ritmo mundial en 30 años de la
// intensidad de carbono del PIB (–2,25 % al año); sección 3.4 (pp. 7–8): caída anual media de 1820 a 2018 (–0,9 %), la que
// haría falta con el PIB de la OCDE (+2,6 % al año) y 2 °C (–5,7 %), la reciente (–2,2 %), la intensidad de hoy (0,5 kg
// CO2e por dólar) y las de 2050 que imprime (0,009 y 0,02); sección 4.2 (p. 9): «temperatures would exceed the 3° threshold
// by 2050».
// Comprobado aquí contra la tabla SPM.2 del IPCC: 35 Gt es el percentil 95 de C4, una categoría de 2 °C (>50 %); la de
// 3 °C (>50 %) es C6, 52 [45–57] Gt en 2050 y 2,7 °C en 2100; las temperaturas de las categorías son de 2100. Con el método
// de la sección 3.4, 0,5 kg × (1 − 0,057)^31 ≈ 0,08 y 0,5 × (1 − 0,022)^31 ≈ 0,25. La web usa la tabla del IPCC.
export const GEC = { c3: 20, c4: 35, anio: 2050, mejor30: -2.25, media1820: -0.9, requerida: -5.7, reciente: -2.2, pibOcde: 2.6,
  kgHoy: 0.5, kgReq: 0.009, kgRec: 0.02, desde: 2019 };

// ───────── citas ─────────
const enl = (doi) => `<a href="https://doi.org/${doi}" target="_blank" rel="noopener">doi:${doi}</a>`;
export const DOI_GEC = '10.1016/j.gloenvcha.2025.103009';
// autores en el orden de Crossref y del PDF (biblioteca, wrk_0b12dadb71472214)
export const CITA_GEC = () => `<b>Infante-Amate, Travieso ${t('y', 'and')} Aguilera (2025)</b>, ${t('«', '“')}The history of a +3 °C future: Global and regional drivers of greenhouse gas emissions (1820–2050)${t('»', '”')}, <i>Global Environmental Change</i> 92, 103009 (${enl(DOI_GEC)})`;
export const CITA_FORSTER = () => `Forster ${t('y otros', 'et al.')} (2025), ${t('«', '“')}Indicators of Global Climate Change 2024${t('»', '”')}, <i>Earth System Science Data</i> 17, 2641–2680 (${enl('10.5194/essd-17-2641-2025')})`;
export const CITA_IPCC = () => `IPCC (2021), ${t('«', '“')}Summary for Policymakers${t('»', '”')}, ${t('en', 'in')} <i>Climate Change 2021: The Physical Science Basis</i>, ${t('Grupo de Trabajo I', 'Working Group I')} (${enl('10.1017/9781009157896.001')})`;
export const CITA_IPCC3 = () => `IPCC (2022), ${t('«', '“')}Summary for Policymakers${t('»', '”')}, ${t('en', 'in')} <i>Climate Change 2022: Mitigation of Climate Change</i>, ${t('Grupo de Trabajo III', 'Working Group III')} (${enl('10.1017/9781009157926.001')})`;

// ───────── aritmética ─────────
// proyección a tasa constante desde el año de partida yb (último con cifra): E_y = E_b · (P_y / P_b) · ((1+g)(1+r))^(y−yb).
// popRel(y) da P_y / P_b; null corta la proyección (sin población ese año).
export function proyectar({ Eb, yb, popRel, g, r, hasta }) {
  const out = [], f = (1 + g) * (1 + r);
  for (let y = yb + 1; y <= hasta; y++) {
    const p = popRel(y); if (p == null) break;
    out.push({ y, v: Eb * p * f ** (y - yb), p });
  }
  return out;
}
// palanca de población: la senda de la base (la proyección de la ONU, o fija) movida un d al año, relativa al año de partida:
// P_y / P_b = (base_y / base_b) · (1 + d)^(y−yb). Con d = 0 queda la senda de la base tal cual.
export const poblacionRel = (base, yb, d) => (y) => { const b0 = base(yb), b = base(y); return b0 > 0 && b > 0 ? (b / b0) * (1 + d) ** (y - yb) : null; };
// lo emitido de `desde` a `hasta` (Gt; la serie va en Mt)
export function acumuladoGt(tray, desde = RCB_DESDE, hasta = Infinity) {
  let s = 0; for (const d of tray) if (d.y >= desde && d.y <= hasta) s += d.v; return s / 1000;
}
// primer año en que lo acumulado desde `desde` llega al presupuesto; null si no llega dentro de la trayectoria
export function anioAgota(tray, gt, desde = RCB_DESDE) {
  let s = 0; for (const d of tray) { if (d.y < desde) continue; s += d.v / 1000; if (s >= gt) return d.y; } return null;
}
// termómetro TCRE: calentamiento que añade un CO2 acumulado (Gt)
export const calentamiento = (gt) => ({ c: TCRE.c * gt / 1000, lo: TCRE.lo * gt / 1000, hi: TCRE.hi * gt / 1000 });
// bisección de js/whatif/whatif-model.js (corchetes y parada de su especificación, § 3.4)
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
// la tasa (r de intensidad o g de crecimiento) con la que lo emitido de 2025 a `hasta` es justo `gt`; null si ni con el
// extremo del corchete se llega
export function resolver(cual, o, gt) {
  const fn = (x) => acumuladoGt(proyectar({ ...o, [cual]: x }), RCB_DESDE, o.hasta);
  const [a, b] = cual === 'r' ? SOLVER.R : SOLVER.G;
  return biseccion(fn, gt, a, b);
}
// la tasa con la que las emisiones de un año llegan justo a un nivel (Mt): ((1+g)(1+r))^n = nivel / (E_b · P_y/P_b)
export function resolverNivel(cual, o, anio, nivel) {
  const p = o.popRel(anio), n = anio - o.yb; if (p == null || !(n > 0) || !(o.Eb > 0)) return null;
  const f = (nivel / (o.Eb * p)) ** (1 / n);
  return cual === 'r' ? f / (1 + o.g) - 1 : f / (1 + o.r) - 1;
}
// tasa media anual compuesta entre dos cifras positivas
export const tasaMedia = (a, b, n) => (a > 0 && b > 0 && n > 0 ? (b / a) ** (1 / n) - 1 : null);
// el tramo de n años con la caída más rápida (tasa media más baja) entre y0 e y1; f(y) da la cifra o null
export function mejorTramo(f, y0, y1, n) {
  let mejor = null;
  for (let a = y0; a + n <= y1; a++) {
    const r = tasaMedia(f(a), f(a + n), n);
    if (r != null && (!mejor || r < mejor.r)) mejor = { r, a, b: a + n };
  }
  return mejor;
}
