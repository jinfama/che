// CHE · responsabilidad histórica: el listado de todas las estimaciones posibles. Juan, CHE-36 B (3-dic-2026):
// «básicamente una estimación de la responsabilidad histórica de cada país con múltiples criterios, no solo con uno … que
// aparezcan como un listado de todas las estimaciones posibles». Lo comparten la página de análisis (vista «todas las
// estimaciones») y la ficha del país (versión compacta).
// Las estimaciones posibles salen solas de la tabla de métodos de la base (resp/metodos.json): cada medida (la familia y sus
// columnas de variante) cruzada con sus gases, los años de partida, total o por habitante y sus reglas de años sin cifra.
// Gases y años de partida comunes: los que usan al menos dos familias (un año propio de una familia no se lleva a las demás).
// Lo que la base no da sale en gris («la base aún no lo da») o, si la base lo marca «no aplica», con el motivo que da.
// La explicación de cada familia es del texto de la base: su línea pública (linea_es/linea_en) si la trae y, si no, la frase
// con que empiezan sus textos. El visor no estima: cifras, cuotas y rangos se leen tal cual; el puesto es el orden de las
// cifras de la base entre los países con cifra ese año.
import { t, fmt } from './comun.js';

// columnas de la tabla de métodos que describen el método y no son variantes: no separan medidas (las que anuncia la base
// para su diccionario de métodos: línea pública, fuente y «no aplica» con su motivo)
export const COL_DESCR = ['linea_es', 'linea_en', 'fuente', 'fuente_es', 'fuente_en', 'estado', 'no_aplica', 'no_aplica_es', 'no_aplica_en',
  'motivo_es', 'motivo_en', 'motivo_no_aplica_es', 'motivo_no_aplica_en', 'razon_es', 'razon_en', 'disponible', 'disponibilidad', 'aplica',
  'unidad_en', 'familia_linea_es', 'familia_linea_en', 'linea_familia_es', 'linea_familia_en'];
const NO_TXT = new Set(['no_aplica', 'no aplica', 'not_applicable', 'not applicable']);
const esNo = (v) => typeof v === 'string' && NO_TXT.has(v.trim().toLowerCase());
// una fila que la base marca «no aplica» (combinación sin sentido): no tiene cifras, solo motivo
export const noAplica = (m) => !!m && (m.no_aplica === true || m.aplica === false || esNo(m.aplica) || [m.estado, m.disponible, m.disponibilidad].some(esNo)
  || (typeof m.no_aplica === 'string' && !['', 'no', 'false', '0'].includes(m.no_aplica.trim().toLowerCase())));
const tCol = (m, k) => (m ? t(m[`${k}_es`], m[`${k}_en`]) || null : null);
const largo = (v) => (typeof v === 'string' && v.trim().length > 12 && !/^[a-z0-9_ ]+$/i.test(v.trim()) ? v.trim() : null);
export const motivoNoAplica = (m) => tCol(m, 'no_aplica') || tCol(m, 'motivo_no_aplica') || tCol(m, 'motivo') || tCol(m, 'razon') || largo(m.no_aplica) || tCol(m, 'linea');

export const gasDe = (fam, alc) => { const al = alc.startsWith(`${fam}_`) ? alc.slice(fam.length + 1) : alc; return al === 'gei_co2e' ? 'gei' : al; };
const esIdent = (v) => typeof v === 'string' && /^[a-z0-9_.-]{1,48}$/i.test(v);
// la medida de una fila: la familia y sus columnas de variante (como en análisis y en la ficha)
export const claveMedida = (m, colRegla) => [m.familia, ...Object.keys(m).filter((k) => !colRegla.has(k) && esIdent(m[k])).sort().map((k) => m[k])].join('.');

// nombres públicos: familias, medidas conocidas, gases, total o por habitante y reglas de años sin cifra (los de análisis)
const FAM = {
  acumulado: t('Emisiones acumuladas', 'Cumulative emissions'),
  calentamiento: t('Calentamiento atribuido', 'Attributed warming'),
  tecnologia: t('Ajustado a tecnología', 'Technology-adjusted'),
  parte_justa: t('Parte justa y exceso (reparto igual por habitante)', 'Fair share and excess (equal per-capita split)'),
  extraccion: t('De lo extraído', 'Extraction-based'),
};
const FAM_ORD = Object.keys(FAM);
// el reparto de Hickel (2020), cuando llegue, va con la parte justa sea cual sea su familia en la tabla
export const famDe = (m) => (/hickel|justa|fair/i.test(m.familia) ? 'parte_justa' : m.familia);
const MED = {
  acumulado: t('emisiones acumuladas', 'cumulative emissions'),
  calentamiento: t('calentamiento atribuido', 'attributed warming'),
  'tecnologia.central': t('intensidad media del periodo', 'average intensity of the period'),
  'tecnologia.anual': t('intensidad de cada año', 'intensity of each year'),
  'parte_justa.parte_justa.personas_anio': t('parte justa: por personas-año', 'fair share: by person-years'),
  'parte_justa.parte_justa.anual': t('parte justa: año a año', 'fair share: year by year'),
  'parte_justa.exceso.personas_anio': t('exceso sobre la parte justa: por personas-año', 'excess over the fair share: by person-years'),
  'parte_justa.exceso.anual': t('exceso sobre la parte justa: año a año', 'excess over the fair share: year by year'),
  extraccion: t('acumulado de lo extraído', 'cumulative extraction-based'),
};
export const GAS_L = { co2_fosil: t('CO2 fósil', 'fossil CO2'), co2_fosil_suelo: t('CO2 fósil y de usos del suelo', 'fossil and land-use CO2'), gei: t('todos los gases (CO2e)', 'all gases (CO2e)'), co2_extraccion: t('CO2 fósil extraído', 'extracted fossil CO2') };
const GAS_ORD = ['co2_fosil', 'co2_fosil_suelo', 'gei'];
export const HAB_L = { total: t('total', 'total'), hab: t('por habitante', 'per person') };
export const REGLA_L = { huecos_estimados: t('huecos estimados', 'estimated gaps'), cota_minima: t('cota mínima', 'lower bound'), desde_primera_cifra: t('desde la primera cifra', 'from the first figure') };
const ORD_HUE = ['huecos_estimados', 'cota_minima', 'desde_primera_cifra'];
const ordHue = (h) => { const i = ORD_HUE.indexOf(h); return i < 0 ? ORD_HUE.length : i; };
const PIEZA_REGLA = /^(total|por habitante|per inhabitant|per person|cota mínima|lower bound|huecos estimados|con huecos estimados|estimated gaps|with estimated gaps|desde la primera cifra|from (the )?first figure)$/i;
// la pieza de los gases y el año de partida con que empiezan las etiquetas de la base («CO2 fósil desde 1850»): ya van en sus columnas
const PIEZA_GAS = /^(CO2 fósil( y del suelo)?|todos los gases( \(CO2e\))?|fossil( and land(-use)?)? CO2( and land(-use)?( CO2)?)?|all gases( \(CO2e\))?)(\s+(desde|from|since)\s+\d{4})?$/i;
// medida nueva sin nombre en el visor: su criterio_es si lo trae o lo común de sus etiquetas, sin reglas, gases ni años
function nomDerivado(filas) {
  const piezas = (m) => { const p = (t(m.label_es, m.label_en) || m.metodo_id).split(' · ').map((s) => s.trim()); const sin = p.filter((s) => !PIEZA_GAS.test(s)); return sin.length ? sin : p; };
  const comunes = piezas(filas[0]).filter((s) => filas.every((m) => piezas(m).includes(s)) && !PIEZA_REGLA.test(s));
  const s = (comunes.length ? comunes : piezas(filas[0]).filter((x) => !PIEZA_REGLA.test(x)).slice(0, 1)).join(' · ');
  return s.replace(/\s+(desde|respecto a|from|against|since)\s+\d{4}\b/gi, '').trim() || filas[0].metodo_id;
}
const frases = (s) => (s || '').split(/(?<=\.)\s+(?=[A-ZÁÉÍÓÚÑ«¿"])/).map((x) => x.trim()).filter(Boolean);
export const textoDe = (m) => (m ? t(m.texto_es, m.texto_en) || '' : '');
// la línea pública de un método: la que da la base o, si no, la primera frase de su texto
export const lineaDe = (m) => tCol(m, 'linea') || frases(textoDe(m))[0] || '';
export const fuenteDe = (m) => tCol(m, 'fuente') || (typeof m?.fuente === 'string' ? m.fuente : null);
export const uL = (u, m) => (u ? t(u, m?.unidad_en || u.replace(/\s+por habitante$/, ' per person')) : '');

// todas las estimaciones posibles, por familia: { familias: [{ f, nom, linea, filas, subs }], filas }
// cada fila: { k, fam, famNom, mk, nom, gas, gasNom, ini, ref, hab, hue, m, mid, u, estado ('da' | 'falta' | 'no_aplica'),
// motivo, credito, sub }
export function armarListado(MET_TODO, colRegla) {
  const filasM = (MET_TODO || []).filter((m) => m && m.metodo_id && m.familia);
  const gas = (m) => gasDe(m.familia, m.alcance || '');
  const ini = (m) => String(m.inicio ?? '');
  const hab = (m) => (m.por_habitante === 'hab' ? 'hab' : 'total');
  const comunes = (f) => {
    const n = new Map();
    filasM.forEach((m) => { const k = f(m); if (!n.has(k)) n.set(k, new Set()); n.get(k).add(famDe(m)); });
    return new Set([...n].filter(([, s]) => s.size >= 2).map(([k]) => k));
  };
  const iniC = comunes(ini), gasC = comunes(gas);
  const meds = new Map();
  filasM.forEach((m) => { const mk = claveMedida(m, colRegla); if (!meds.has(mk)) meds.set(mk, { mk, fam: famDe(m), filas: [] }); meds.get(mk).filas.push(m); });
  const porFam = new Map();
  meds.forEach((me) => { if (!porFam.has(me.fam)) porFam.set(me.fam, []); porFam.get(me.fam).push(me); });
  const ordF = [...porFam.keys()].sort((a, b) => (FAM_ORD.includes(a) ? FAM_ORD.indexOf(a) : 99) - (FAM_ORD.includes(b) ? FAM_ORD.indexOf(b) : 99));
  const familias = [], todas = [];
  ordF.forEach((f) => {
    const mes = porFam.get(f), m0 = mes[0].filas[0];
    const nomF = FAM[f] || tCol(m0, 'familia') || (f.charAt(0).toUpperCase() + f.slice(1)).replace(/_/g, ' ');
    const filas = [];
    mes.forEach((me, im) => {
      const vivas = me.filas.filter((m) => !noAplica(m));
      const nom = MED[me.mk] || tCol(vivas[0] || me.filas[0], 'criterio') || nomDerivado(vivas.length ? vivas : me.filas);
      const gs0 = [...new Set(me.filas.map(gas))];
      const gases = gs0.some((g) => GAS_ORD.includes(g)) ? [...GAS_ORD.filter((g) => gs0.includes(g) || gasC.has(g)), ...gs0.filter((g) => !GAS_ORD.includes(g))] : gs0;
      // los años de partida comunes, solo en las medidas que ya usan alguno (un reparto con su propio año, como uno publicado
      // desde 1850, no se cruza con los demás años)
      const ini0 = [...new Set(me.filas.map(ini))];
      const inis = [...new Set([...ini0, ...(ini0.some((i) => iniC.has(i)) ? iniC : [])])].filter((s) => /^\d{4}$/.test(s)).sort();
      const hues = [...new Set(me.filas.map((m) => m.huecos ?? null))].sort((a, b) => ordHue(a) - ordHue(b));
      gases.forEach((g, ig) => ['total', 'hab'].forEach((h, ih) => inis.forEach((i, ii) => hues.forEach((hu, iu) => {
        const ms = me.filas.filter((m) => gas(m) === g && hab(m) === h && ini(m) === i && (m.huecos ?? null) === hu);
        const da = ms.filter((m) => !noAplica(m)), no = ms.filter(noAplica);
        const base = { fam: f, famNom: nomF, mk: me.mk, nom, gas: g, gasNom: GAS_L[g] || g.replace(/_/g, ' '), ini: i, hab: h, hue: hu, credito: /exceso|excess/i.test(me.mk), ord: [im, ig, ih, ii, iu] };
        // dos métodos en la misma casilla (variantes que la tabla no separa): una fila cada uno, con su etiqueta
        if (da.length) da.forEach((m, j) => filas.push({ ...base, k: m.metodo_id, m, mid: m.metodo_id, u: m.unidad || '', ref: m.referencia ?? null, estado: 'da', nom: da.length > 1 ? (t(m.label_es, m.label_en) || nom) : nom, ord: [...base.ord, j] }));
        else if (no.length) filas.push({ ...base, k: no[0].metodo_id, m: no[0], mid: null, u: no[0].unidad || '', ref: no[0].referencia ?? null, estado: 'no_aplica', motivo: motivoNoAplica(no[0]) });
        else filas.push({ ...base, k: `${me.mk}|${g}|${h}|${i}|${hu ?? ''}`, m: null, mid: null, u: '', ref: null, estado: 'falta' });
      }))));
    });
    // la línea de la familia: la que la base da para la familia; la línea común a todos sus métodos; o la frase que comparten
    // al empezar sus textos. Si no hay ninguna, cada grupo de métodos con la misma línea lleva la suya (como mucho ocho)
    const conTxt = filas.filter((r) => r.estado === 'da');
    let linea = tCol(filasM.find((m) => famDe(m) === f && tCol(m, 'familia_linea')), 'familia_linea') || tCol(filasM.find((m) => famDe(m) === f && tCol(m, 'linea_familia')), 'linea_familia');
    const lineas = [...new Set(conTxt.map((r) => lineaDe(r.m)).filter(Boolean))];
    if (!linea && lineas.length === 1) [linea] = lineas;
    if (!linea && conTxt.length) {
      const fs = conTxt.map((r) => frases(textoDe(r.m)).slice(0, 2));
      linea = fs[0].find((s) => fs.every((l) => l.includes(s))) || null;
    }
    const subs = !linea && lineas.length > 1 && lineas.length <= 8 ? lineas : [];
    if (subs.length) {
      const subDe = new Map(conTxt.map((r) => [r.k, subs.indexOf(lineaDe(r.m))]));
      const deVecina = (r, igualGas) => conTxt.find((q) => q.mk === r.mk && (!igualGas || q.gas === r.gas));
      filas.forEach((r) => { r.sub = subDe.has(r.k) ? subDe.get(r.k) : subDe.get((deVecina(r, true) || deVecina(r, false))?.k) ?? subs.length - 1; });
    }
    // orden: grupo de línea, primero lo que da la base, luego medida, gases, total o por habitante, año de partida y regla
    const cmp = (a, b) => (a.sub ?? 0) - (b.sub ?? 0) || (a.estado === 'da' ? 0 : 1) - (b.estado === 'da' ? 0 : 1) || a.ord.reduce((s, x, j) => s || x - (b.ord[j] ?? 0), 0);
    filas.sort(cmp);
    const F = { f, nom: nomF, linea, subs, filas };
    filas.forEach((r) => { r.F = F; });
    familias.push(F);
    todas.push(...filas);
  });
  return { familias, filas: todas };
}

// piezas de la descripción de una fila: gases · desde · total o por habitante · años sin cifra
export function piezasFila(r) {
  const desde = r.ref != null ? t(`desde ${r.ini}, respecto a ${+r.ref}`, `from ${r.ini}, against ${+r.ref}`) : t(`desde ${r.ini}`, `from ${r.ini}`);
  return [r.gasNom, desde, HAB_L[r.hab], r.hue ? REGLA_L[r.hue] || r.hue.replace(/_/g, ' ') : null].filter(Boolean);
}
export const FALTA_TXT = () => t('la base aún no lo da', 'not yet in the dataset');
export const estadoTxt = (r, estado = r.estado) => (estado === 'no_aplica' ? `${t('No aplica', 'Not applicable')}${r.motivo ? `: ${r.motivo}` : ''}` : FALTA_TXT());

// cifras: con dos cifras significativas lo muy pequeño (calentamiento de un país en kelvin), si no como en todo el visor
export function fmtL(v) {
  if (v == null || !Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  return a > 0 && a < 0.01 ? v.toLocaleString(t('es-ES', 'en-GB'), { maximumSignificantDigits: 2 }) : fmt(v);
}
const decC = (v) => { const a = Math.abs(v); return a >= 10 ? 1 : a >= 0.1 ? 2 : a >= 0.001 ? 3 : 4; };
// la cuota que da la base: la central y, si solo hay rango, el rango (en un crédito, con el signo del valor)
export function cuotaL(d) {
  if (!d) return '';
  if (d.cuota != null) return `${fmt(d.cuota, decC(d.cuota))} %`;
  if (d.cb != null && d.ca != null) { const lo = Math.min(d.cb, d.ca), hi = Math.max(d.cb, d.ca); return `${fmt(lo, decC(lo))}–${fmt(hi, decC(hi))} %`; }
  return '';
}
