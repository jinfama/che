// CHE · series. Cada variable del proyecto en el tiempo (una línea por país, países apilados o componentes apilados, con
// o sin facetas por país), en mapa, bolas, ranking y tabla, y los grandes bloques de emisiones con casillas. Catálogo
// plegable a la izquierda, opciones por pasos a la derecha, gráfica del alto de la pantalla y mandos de tiempo debajo;
// debajo de todo, solo el botón a la metodología (Juan, 2-dic-2026: «abajo no poner fuente ni nada»).
// El visor no estima ni rellena: enseña las cifras del proyecto con su marca de estimado. Operaciones de presentación
// (en la cabecera del CSV y, cuando cambian lo que se ve, en una nota dentro de la gráfica): por habitante (cifra ÷
// población sellada del mismo año), índice (año base = 100), cuota (%, sin las capas negativas), altura de lo apilado y
// escala logarítmica. No se suman combustibles en energía ni gases de unidades distintas salvo con las series CO2e que
// publica la propia base.
import { arrancar, cargar, avisoProvisional, t, fmt, nombre, sinTildes, desRLE, tip, geoMundo, filas as filasFicha } from './comun.js';
import { prepararCodigos, procedenciaHTML, tamLetra, anchoTexto, ejeAnios } from './graficas.js';

arrancar('series.html');
const COD = await prepararCodigos();
const [indice, mundo] = await Promise.all([cargar('indice.json'), cargar('mundo.json')]);
const porIso = new Map(indice.map((p) => [p.iso3, p]));
await avisoProvisional(document.querySelector('.se-centro'));

// ───────── grandes bloques de emisiones (Juan y la base de emisiones, 2-dic-2026) ─────────
// Tabla única y editable. Cada bloque es una casilla; sus capas se apilan en este orden. Cada capa es una serie que ya
// publica la base, con la clase de cada cifra año a año (publicada, estimada por la base de origen o reestimada por
// CHE): co2_* de la ficha del país (data/che/paises/<ISO>.json; Mt CO2 = Mt CO2e), co2e_* de su ficha CO2e
// (data/che/paises/<ISO>.co2e.json; CH4 y N2O en Mt CO2e) y blq_* del panel país × año (data/che/panel/<id>.json).
// «agregada»: la serie única que la base publica para el bloque (producto bloques_gei_long). Cuando esos paneles estén en
// data/che/panel/, basta con poner USAR_AGREGADAS = true (o cambiar aquí las capas de cada bloque).
// def: false = sin marcar al abrir. La línea del total (BLOQUES_TOTAL) solo se dibuja con todos los bloques marcados.
const USAR_AGREGADAS = true;
const BLOQUES = [
  { k: 'carbon', es: 'carbón', en: 'coal', nota: ['CO2', 'CO2'], capas: [['co2_carbon', 'CO2 del carbón', 'CO2 from coal']] },
  { k: 'petroleo', es: 'petróleo', en: 'oil', nota: ['CO2', 'CO2'], capas: [['co2_petroleo', 'CO2 del petróleo', 'CO2 from oil']] },
  { k: 'gas', es: 'gas', en: 'gas', nota: ['CO2', 'CO2'], capas: [['co2_gas', 'CO2 del gas', 'CO2 from gas']] },
  { k: 'restofos', es: 'resto fósil', en: 'other fossil', nota: ['CO2 del cemento, las antorchas y otros fósiles', 'CO2 from cement, flaring and other fossil'], agregada: 'blq_co2_fosil_otros',
    capas: [['co2_cemento', 'cemento', 'cement'], ['co2_antorcha', 'antorchas', 'flaring'], ['co2_otros', 'otros fósiles', 'other fossil']] },
  { k: 'suelo', es: 'usos del suelo (CO2)', en: 'land use (CO2)', nota: ['CO2; negativo = sumidero', 'CO2; negative = sink'], capas: [['co2_suelo', 'CO2 de usos del suelo', 'land-use CO2']] },
  { k: 'agricultura', es: 'agricultura (CH4 y N2O)', en: 'agriculture (CH4 and N2O)', nota: ['metano y óxido nitroso del ganado y de otra agricultura, en CO2e', 'methane and nitrous oxide from livestock and other agriculture, as CO2e'], agregada: 'blq_agricultura',
    capas: [['co2e_agriculture_livestock', 'ganado', 'livestock'], ['co2e_agriculture_other', 'otra agricultura', 'other agriculture']] },
  { k: 'otrosgases', es: 'otros gases (CH4 y N2O)', en: 'other gases (CH4 and N2O)', nota: ['metano y óxido nitroso de energía, industria, residuos y otros, en CO2e', 'methane and nitrous oxide from energy, industry, waste and other, as CO2e'], agregada: 'blq_otros_gases',
    capas: [['co2e_energy', 'energía', 'energy'], ['co2e_ippu', 'industria', 'industry'], ['co2e_waste', 'residuos', 'waste'], ['co2e_other', 'otros', 'other']] },
];
const BLOQUES_TOTAL = 'co2e_total';
const capasDeBloque = (b) => (USAR_AGREGADAS && b.agregada ? [[b.agregada, b.es, b.en]] : b.capas);
const BQ_DEF = BLOQUES.filter((b) => b.def !== false).map((b) => b.k);
const CAPA_BQ = new Map(BLOQUES.flatMap((b) => capasDeBloque(b).map(([id, es, en]) => [id, { b, es, en }])));
// clase por año de los paneles blq_* (bandera de la base): 0 publicada, 1 reestimada por CHE, 2 mezcla con estimación
// de CHE, 3 modelo de la fuente
const ESTADO_BLQ = { 0: 'pub', 1: 'est', 2: 'mezcla', 3: 'pub_est' };

// ───────── catálogo: [id, corto es, corto en, largo es, largo en, unidad]; ['#', es, en] es un subtítulo ─────────
const COMB = [['carbon', 'carbón', 'coal'], ['petroleo', 'petróleo', 'oil'], ['gas', 'gas', 'gas']];
const FLU = [['prod', 'extracción', 'extraction'], ['imp', 'importación', 'imports'], ['exp', 'exportación', 'exports'], ['cons', 'consumo aparente', 'apparent consumption']];
const may = (s) => s[0].toUpperCase() + s.slice(1);
const SECT = [['ganado', 'ganado', 'livestock'], ['agri', 'otra agricultura', 'other agriculture'], ['energia', 'energía', 'energy'], ['ippu', 'industria', 'industry'], ['residuos', 'residuos', 'waste'], ['otros', 'otros', 'other']];
const gasSect = (g) => [[`${g}_total`, 'total (sin usos del suelo)', 'total (excl. land use)', `${g.toUpperCase()} total (sin usos del suelo)`, `Total ${g.toUpperCase()} (excl. land use)`, `Mt ${g.toUpperCase()}`],
  ...SECT.map(([s, es, en]) => [`${g}_${s}`, es, en, `${g.toUpperCase()}: ${es}`, `${g.toUpperCase()}: ${en}`, `Mt ${g.toUpperCase()}`])];
const CAT_DEF = [
  ['emi', 'emisiones', 'emissions', [
    ['bloques', 'Grandes bloques', 'Big blocks', [
      ['bloques', 'todos los gases, por bloques (elige cuáles)', 'all gases, by block (pick which)', 'Emisiones por grandes bloques (CO2e)', 'Emissions by big blocks (CO2e)', 'Mt CO2e']]],
    ['co2e', 'Todos los gases (CO2e)', 'All gases (CO2e)', [
      ['co2e_total', 'con usos del suelo', 'incl. land use', 'Gases de efecto invernadero (CO2e)', 'Greenhouse gases (CO2e)', 'Mt CO2e'],
      ['co2e_sin_suelo', 'sin usos del suelo', 'excl. land use', 'Gases de efecto invernadero sin usos del suelo (CO2e)', 'Greenhouse gases excl. land use (CO2e)', 'Mt CO2e']]],
    ['co2', 'CO2 por combustible y suelo', 'CO2 by fuel and land use', [
      ['co2_fosil', 'fósil total (con cemento y antorchas)', 'fossil total (incl. cement, flaring)', 'CO2 fósil, cemento y antorchas', 'Fossil, cement and flaring CO2', 'Mt CO2'],
      ['co2_carbon', 'carbón', 'coal', 'CO2 del carbón', 'CO2 from coal', 'Mt CO2'],
      ['co2_petroleo', 'petróleo', 'oil', 'CO2 del petróleo', 'CO2 from oil', 'Mt CO2'],
      ['co2_gas', 'gas', 'gas', 'CO2 del gas', 'CO2 from gas', 'Mt CO2'],
      ['co2_otros', 'otros fósiles', 'other fossil', 'CO2 de otros fósiles', 'CO2 from other fossil', 'Mt CO2'],
      ['co2_cemento', 'cemento', 'cement', 'CO2 del cemento', 'CO2 from cement', 'Mt CO2'],
      ['co2_antorcha', 'antorchas', 'flaring', 'CO2 de antorchas', 'CO2 from flaring', 'Mt CO2'],
      ['co2_suelo', 'usos del suelo', 'land use', 'CO2 de usos del suelo', 'CO2 from land use', 'Mt CO2']]],
    // detalle por gas y sector, plegado: la lista principal son las series agregadas de CHE (Juan, 2-dic-2026)
    ['detalle', 'Detalle: CH4 y N2O por sector', 'Detail: CH4 and N2O by sector', [
      ['#', 'CH4 (metano)', 'CH4 (methane)'], ...gasSect('ch4'), ['#', 'N2O (óxido nitroso)', 'N2O (nitrous oxide)'], ...gasSect('n2o')]]]],
  ['ene', 'energía fósil', 'fossil energy', [
    // total fósil que publica la propia base (carbón + petróleo + gas); su marca es «total parcial», no «estimado»
    ['ene_total', 'Total fósil (carbón + petróleo + gas)', 'Fossil total (coal + oil + gas)', FLU.map(([f, fe, fn]) => [`ene_total_${f}`, fe, fn, `Total fósil: ${fe}`, `Fossil total: ${fn}`, 'PJ'])],
    ...COMB.map(([c, ce, cn]) => [`ene_${c}`, may(ce), may(cn),
      FLU.map(([f, fe, fn]) => [`ene_${c}_${f}`, fe, fn, `${may(ce)}: ${fe}`, `${may(cn)}: ${fn}`, 'PJ'])])]],
  ['soc', 'PIB, población e IDH', 'GDP, population and HDI', [['soc', '', '', [
    ['pib_pc', 'PIB por habitante', 'GDP per capita', 'PIB por habitante', 'GDP per capita', 'int$ 2011'],
    ['pib_total', 'PIB total', 'Total GDP', 'PIB total', 'Total GDP', 'int$ 2011'],
    ['pob', 'Población', 'Population', 'Población', 'Population', t('personas', 'people')],
    ['idh', 'IDH reestimado', 'Re-estimated HDI', 'Índice de desarrollo humano reestimado', 'Re-estimated human development index', '0-1'],
    ['idha', 'IDH aumentado (Prados)', 'Augmented HDI (Prados)', 'IDH aumentado (Prados de la Escosura)', 'Augmented HDI (Prados de la Escosura)', '0-1'],
    ['idh_pnud', 'IDH del PNUD', 'UNDP HDI', 'IDH del PNUD', 'UNDP HDI', '0-1'],
    ['vida', 'Esperanza de vida', 'Life expectancy', 'Esperanza de vida al nacer', 'Life expectancy at birth', t('años', 'years')],
    ['escuela', 'Años de escolarización', 'Years of schooling', 'Años medios de escolarización', 'Mean years of schooling', t('años', 'years')]]]]],
];
const CAT = new Map();
CAT_DEF.forEach(([b, , , grupos]) => grupos.forEach(([g, , , vars]) => vars.forEach(([id, ce, cn, es, en, u]) => { if (id !== '#') CAT.set(id, { id, ce, cn, es, en, u, b, g }); })));
const etq = (id) => t(CAT.get(id).es, CAT.get(id).en);
const corto = (id) => t(CAT.get(id).ce, CAT.get(id).cn);
const esBloques = () => E.v === 'bloques';
const SUMABLE = (id) => ['emi', 'ene'].includes(CAT.get(id).b) || id === 'pib_total' || id === 'pob';
const PC_OK = (id) => ['emi', 'ene'].includes(CAT.get(id)?.b) || id === 'pib_total';
const esTotal = (id) => id.startsWith('ene_total_');
const MARCA_TOT = { corta: t('total parcial', 'partial total'), larga: t('total parcial: falta algún combustible', 'partial total: some fuel missing') };
const MARCA_EST = { corta: t('estimada', 'estimated'), larga: t('cifra estimada', 'estimated figure') };
const marca = (id) => (esTotal(id) ? MARCA_TOT : MARCA_EST);   // qué significa la marca de la variable elegida
const DASH_PARCIAL = '9 4';
const marcaLey = () => (esTotal(E.v) ? MARCA_TOT.larga : t('estimada', 'estimated'));
const colMarca = () => (esTotal(E.v) ? 'total_parcial' : 'estimado');
const marcaTip = (e) => (e ? `<span class="${esTotal(E.v) ? 't-parcial' : 't-est'}">${marca(E.v).larga}</span>` : `<span class="t-obs">${esTotal(E.v) ? t('total completo: los tres combustibles con cifra', 'complete total: all three fuels have a figure') : t('cifra no estimada', 'not estimated')}</span>`);
const MUNDO = Object.fromEntries(Object.entries({ co2_fosil: 'CO2|fossil_total', co2_suelo: 'CO2|lulucf', n2o_total: 'N2O|total_excl_lulucf' }).filter(([, k]) => mundo[k]?.v));

// componentes publicados por la base (misma unidad que la variable)
const CO2_PARTES = ['co2_carbon', 'co2_petroleo', 'co2_gas', 'co2_otros', 'co2_cemento', 'co2_antorcha'];
const CO2E_SECT = ['co2e_fossil_co2', 'co2e_energy', 'co2e_ippu', 'co2e_agriculture_livestock', 'co2e_agriculture_other', 'co2e_waste', 'co2e_other', 'co2e_lulucf'];
const CO2E_ETQ = { co2e_fossil_co2: ['CO2 fósil, cemento y antorchas', 'Fossil, cement and flaring CO2'], co2e_energy: ['CH4 y N2O de la energía', 'Energy CH4 and N2O'], co2e_ippu: ['CH4 y N2O de la industria', 'Industry CH4 and N2O'], co2e_agriculture_livestock: ['CH4 y N2O del ganado', 'Livestock CH4 and N2O'], co2e_agriculture_other: ['CH4 y N2O de otra agricultura', 'Other agriculture CH4 and N2O'], co2e_waste: ['CH4 y N2O de los residuos', 'Waste CH4 and N2O'], co2e_other: ['CH4 y N2O de otros', 'Other CH4 and N2O'], co2e_lulucf: ['CO2 de usos del suelo', 'Land-use CO2'] };
const capasBloques = () => BLOQUES.filter((b) => E.bq.includes(b.k)).flatMap((b) => capasDeBloque(b).map(([id]) => id));
const todosBloques = () => BLOQUES.every((b) => E.bq.includes(b.k));
function componentesDe(sid) {
  const c = CAT.get(sid);
  if (sid === 'bloques') return { tipo: 'bloques', clase: 'bloques', ids: capasBloques(), total: todosBloques() ? BLOQUES_TOTAL : null };
  if (sid.startsWith('co2e_')) return { tipo: 'co2e', clase: 'co2e', ids: sid === 'co2e_total' ? CO2E_SECT : CO2E_SECT.filter((k) => k !== 'co2e_lulucf'), total: sid };
  if (c.g === 'co2') {
    const suelo = E.suelo || sid === 'co2_suelo';
    return { tipo: 'panel', clase: 'co2', ids: suelo ? [...CO2_PARTES, 'co2_suelo'] : CO2_PARTES, total: suelo ? null : 'co2_fosil', suelo };
  }
  if (/^(ch4|n2o)_/.test(sid)) { const g = sid.slice(0, 3); return { tipo: 'panel', clase: 'gas', ids: SECT.map(([s]) => `${g}_${s}`), total: `${g}_total` }; }
  // energía: carbón, petróleo y gas del flujo; la línea del total es el total fósil que publica la base. El visor no
  // da su propia suma (sinSuma): enseña la de la base, parcial cuando falta algún combustible.
  if (c.b === 'ene') { const f = sid.split('_')[2]; return { tipo: 'panel', clase: 'ene', ids: COMB.map(([k]) => `ene_${k}_${f}`), total: `ene_total_${f}`, sinSuma: true, flujo: f }; }
  return null;
}
const COLOR = {
  co2_carbon: '#2a2a2a', co2_petroleo: '#ee5a24', co2_gas: '#4b92dc', co2_otros: '#7d7468', co2_cemento: '#9a948a', co2_antorcha: '#e3a92f', co2_suelo: '#6f8f3a',
  ch4_ganado: '#a0572f', ch4_agri: '#d0915c', ch4_energia: '#575d68', ch4_ippu: '#9aa0a8', ch4_residuos: '#8c7aa8', ch4_otros: '#b5aa98',
  n2o_ganado: '#7a5230', n2o_agri: '#9bb35a', n2o_energia: '#3f454f', n2o_ippu: '#9aa0a8', n2o_residuos: '#6d5c8a', n2o_otros: '#b5aa98',
  ene_carbon: '#2a2a2a', ene_petroleo: '#ee5a24', ene_gas: '#4b92dc',
  co2e_fossil_co2: '#15181e', co2e_energy: '#575d68', co2e_ippu: '#9aa0a8', co2e_agriculture_livestock: '#a0572f', co2e_agriculture_other: '#d0915c', co2e_waste: '#8c7aa8', co2e_other: '#b5aa98', co2e_lulucf: '#6f8f3a',
  blq_co2_fosil_otros: '#9a948a', blq_agricultura: '#a0572f', blq_otros_gases: '#9aa0a8',
};
const colorComp = (id) => COLOR[id] || COLOR[id.split('_').slice(0, 2).join('_')] || '#575d68';
function etqComp(id) {
  if (esBloques() && CAPA_BQ.has(id)) { const { b, es, en } = CAPA_BQ.get(id); return capasDeBloque(b).length > 1 ? `${t(b.es, b.en)} · ${t(es, en)}` : t(b.es, b.en); }
  if (CO2E_ETQ[id]) return t(...CO2E_ETQ[id]);
  if (id.startsWith('ene_')) { const k = COMB.find(([c]) => c === id.split('_')[1]); return t(k[1], k[2]); }
  return corto(id);
}

// ───────── estado (URL) ─────────
const LS = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento: no pasa nada */ } },
};
const VISTAS = [['tiempo', t('en el tiempo', 'over time')], ['mapa', t('mapa', 'map')], ['bolas', t('bolas', 'bubbles')], ['ranking', 'ranking'], ['tabla', t('tabla', 'table')]];
const APILAR = ['no', 'paises', 'componentes'];
const ESCALAS = ['lineal', 'log', 'indice', 'cuota'];
const Q = new URLSearchParams(location.search);
let vistaQ = Q.get('vista') || 'tiempo', agrQ = Q.get('agrupar');
if (vistaQ === 'lineas') { vistaQ = 'tiempo'; agrQ ||= 'lineas'; }           // enlaces viejos
if (vistaQ === 'areas') { vistaQ = 'tiempo'; agrQ ||= Q.get('area') === 'componentes' ? 'componentes' : 'paises'; }
// «apilar» (nada, países, componentes) y «facetas» (sí o no) desde el 2-dic; «agrupar» y «faceta» son de enlaces viejos
let apQ = Q.get('apilar'), facQ = Q.get('facetas');
if (!APILAR.includes(apQ)) {
  apQ = agrQ === 'paises' ? 'paises' : agrQ === 'componentes' || (agrQ === 'facetas' && Q.get('faceta') === 'componentes') ? 'componentes' : 'no';
  if (facQ == null) facQ = agrQ === 'facetas' ? '1' : '0';
}
const E = {
  v: CAT.has(Q.get('v')) ? Q.get('v') : 'co2_fosil',
  vista: VISTAS.some(([k]) => k === vistaQ) ? vistaQ : 'tiempo',
  p: (Q.get('p') ?? 'GBR,USA,DEU,CHN,IND').split(',').filter((i) => porIso.has(i) || i === 'MUNDO'),
  apilar: apQ,
  facetas: facQ === '1',
  ejes: Q.get('ejes') === 'comun' ? 'comun' : 'propio',
  escala: ESCALAS.includes(Q.get('escala')) ? Q.get('escala') : 'lineal',
  base: +Q.get('base') || null,
  desde: +Q.get('desde') || null,
  pc: Q.get('pc') === '1',
  suelo: Q.get('suelo') === '1',
  cpais: Q.get('cpais') || null,
  a: +Q.get('a') || null,
  bq: Q.get('bq') != null ? Q.get('bq').split(',').filter((k) => BLOQUES.some((b) => b.k === k)) : [...BQ_DEF],
};
E.p = [...new Set(E.p)];

// modo efectivo de la gráfica en el tiempo y opciones que admite (las que no, se guardan pero no se aplican)
function modo() {
  const comp = componentesDe(E.v);
  const ap = esBloques() ? 'componentes' : E.apilar;
  if (ap === 'componentes' && comp) return E.facetas ? 'facetas_comp' : 'componentes';
  if (ap === 'paises' && SUMABLE(E.v)) return 'paises';
  return E.facetas ? 'facetas_serie' : 'lineas';
}
const esPila = (m) => m === 'paises' || m === 'componentes' || m === 'facetas_comp';
const esFaceta = (m) => m === 'facetas_serie' || m === 'facetas_comp';
function escalasPosibles() {
  if (E.vista !== 'tiempo') return ['lineal'];
  if (esPila(modo())) return ['lineal', 'cuota'];
  return ['lineal', 'log', 'indice'];
}
const escala = () => (escalasPosibles().includes(E.escala) ? E.escala : 'lineal');
const pcPosible = () => PC_OK(E.v) && !(E.vista === 'tiempo' && modo() === 'paises') && escala() !== 'cuota';
const pc = () => E.pc && pcPosible();

function guardar() {
  // la URL guarda lo que se ve (opciones efectivas), no las que no se aplican a esta vista
  const q = { v: E.v, vista: E.vista, p: E.p.join(','), apilar: E.apilar, escala: escala(), a: E.a };
  if (E.facetas) { q.facetas = 1; q.ejes = E.ejes; }
  if (escala() === 'indice') q.base = E.base;
  if (E.desde && E.desde !== rangoV()[0]) q.desde = E.desde;
  if (pc()) q.pc = 1;
  if (E.suelo && componentesDe(E.v)?.clase === 'co2') q.suelo = 1;
  if (modo() === 'componentes' && E.cpais) q.cpais = E.cpais;
  if (esBloques()) q.bq = E.bq.join(',');
  history.replaceState(null, '', '?' + new URLSearchParams(q));
}

// ───────── datos ─────────
const P = {};
async function panel(sid) {
  if (!sid) return null;
  if (!(sid in P)) {
    P[sid] = cargar(`panel/${sid}.json`).then((p) => ({ p, idx: new Map(p.iso.map((i, k) => [i, k])), fl: p.f.map((r) => desRLE(r, p.y1 - p.y0 + 1)) })).catch(() => null);
  }
  P[sid] = await P[sid];
  return P[sid];
}
function crudo(sid, iso, y) {
  const q = P[sid]; if (!q || q instanceof Promise) return [null, 0];
  const k = q.idx.get(iso); if (k == null) return [null, 0];
  const j = y - q.p.y0; if (j < 0 || j >= q.p.v[k].length) return [null, 0];
  const f = q.fl[k][j];
  return [q.p.v[k][j], sid.startsWith('blq_') ? f : f === 1 ? 1 : 0];     // blq_*: la clase tal cual (0-3)
}
const factorPC = (sid) => (CAT.get(sid).b === 'soc' ? 1 : 1e6);   // Mt → t, PJ → GJ
function porHab(sid, iso, y, v) {
  if (v == null || !pc() || !PC_OK(sid)) return v;
  const [pb] = crudo('pob', iso, y);
  return pb ? (v * factorPC(sid)) / pb : null;
}
function valor(sid, iso, y) {
  const [v, e] = crudo(sid, iso, y);
  const w = porHab(sid, iso, y, v);
  return w == null ? [null, 0] : [w, e];
}
function unidad(sid) {
  const c = CAT.get(sid);
  if (!(pc() && PC_OK(sid))) return c.u;
  const hab = t('/hab', '/cap');
  return c.b === 'emi' ? c.u.replace(/^Mt /, 't ') + hab : c.b === 'ene' ? 'GJ' + hab : 'int$ 2011' + hab;
}
const rango = (sid) => { const q = P[sid]; return q && !(q instanceof Promise) ? [q.p.y0, Math.min(q.p.y1, 2024)] : [1750, 2024]; };
// los bloques no son un panel: su periodo es el del CO2 fósil (el más largo de sus capas)
const VR = () => (esBloques() ? 'co2_fosil' : E.v);
const rangoV = () => rango(VR());
function filasPanel(sid, iso, y0, y1) {
  if (iso === 'MUNDO') {
    const w = mundo[MUNDO[sid]];
    return d3.range(y0, y1 + 1).map((y) => { const j = y - (w?.y0 ?? 0); const v = w && !pc() ? w.v[j] ?? null : null; return { y, v, e: v == null ? 'sin' : 'mundo', faltan: w?.faltan?.[j] }; });
  }
  if (sid.startsWith('blq_')) {
    // series agregadas de los bloques: clase por año y % estimado por CHE (pe) que publica la base
    const q = P[sid], k = q && !(q instanceof Promise) ? q.idx.get(iso) : null;
    return d3.range(y0, y1 + 1).map((y) => { const [v, e] = valor(sid, iso, y); return { y, v, e: v == null ? 'sin' : ESTADO_BLQ[e] || 'pub', pe: k != null ? q.p.pe?.[k]?.[y - q.p.y0] : null, blq: true }; });
  }
  const tot = esTotal(sid);
  return d3.range(y0, y1 + 1).map((y) => { const [v, e] = valor(sid, iso, y); return { y, v, e: v == null ? 'sin' : e ? (tot ? 'parcial' : 'est') : 'fuente', tot }; });
}
// fichas por país: CO2e por sector (paises/<ISO>.co2e.json) y ficha completa con la clase de cada cifra (paises/<ISO>.json)
const FICHA = {}, FICHA_P = {};
const tieneCo2e = (iso) => ['co2e_total', 'co2e_sin_suelo'].some((s) => P[s] && !(P[s] instanceof Promise) && P[s].idx.has(iso));
async function fichaCo2e(iso) {
  if (!(iso in FICHA)) FICHA[iso] = tieneCo2e(iso) ? cargar(`paises/${iso}.co2e.json`).catch(() => null) : null;
  FICHA[iso] = await FICHA[iso];
  return FICHA[iso];
}
async function fichaPais(iso) {
  if (!(iso in FICHA_P)) FICHA_P[iso] = porIso.has(iso) ? cargar(`paises/${iso}.json`).catch(() => null) : null;
  FICHA_P[iso] = await FICHA_P[iso];
  return FICHA_P[iso];
}
const filasCo2e = (key, iso, y0, y1) => filasDeFicha(FICHA, key, iso, y0, y1);
// filas de una serie de ficha (Mt), con su clase por año; por habitante: Mt → t ÷ población del mismo año
function filasDeFicha(F, key, iso, y0, y1) {
  const s = F[iso]?.series?.[key];
  if (!s || F[iso] instanceof Promise) return null;
  const ex = new Map(filasFicha(s).map((f) => [f.y, f]));
  return d3.range(y0, y1 + 1).map((y) => {
    const f = ex.get(y);
    if (!f || f.v == null || f.e === 'sin') return { y, v: null, e: 'sin' };
    let v = f.v;
    if (pc()) { const [pb] = crudo('pob', iso, y); v = pb ? (v * 1e6) / pb : null; }
    return v == null ? { y, v: null, e: 'sin' } : { ...f, v, ficha: true };
  });
}
function capasComponentes(iso, y0, y1) {
  const c = componentesDe(E.v);
  // cada capa sale de su sitio: co2e_* de la ficha CO2e del país; en los bloques, co2_* de la ficha completa (con la
  // clase de cada cifra); el resto, del panel país × año
  const capas = c.ids.map((id) => ({ id, label: etqComp(id), color: colorComp(id), filas: filasCapa(id, iso, y0, y1) }));
  return capas.filter((k) => k.filas && k.filas.some((f) => f.v != null));
}
const deFichaPais = (id) => esBloques() && id.startsWith('co2_');
const filasCapa = (id, iso, y0, y1) => (id.startsWith('co2e_') ? filasCo2e(id, iso, y0, y1) : deFichaPais(id) ? filasDeFicha(FICHA_P, id, iso, y0, y1) : filasPanel(id, iso, y0, y1));
const totalPublicado = (iso, y0, y1) => {
  const c = componentesDe(E.v);
  if (!c.total) return null;
  const label = esBloques() ? t('total de todos los gases que publica la base', 'all-gas total published by the dataset') : t('total que publica la base', 'total published by the dataset');
  return { label, filas: filasPanel(c.total, iso, y0, y1) };
};

// procedencia de una cifra en la ficha emergente
function estadoHTML(f) {
  if (f.e === 'mundo') return `<span class="t-obs">${t('total del proyecto', 'project total')}</span>${f.faltan ? ` · ${t(`faltan ${f.faltan} países ese año`, `${f.faltan} countries missing that year`)}` : ''}`;
  if (f.ficha) return procedenciaHTML(f);
  if (f.blq) {
    const tx = { pub: t('publicada por la fuente', 'published by the source'), pub_est: t('tomada de una base que la estima con su modelo', 'taken from a dataset that estimates it with its model'), est: t('reestimada por CHE', 're-estimated by CHE'), mezcla: t(`parte reestimada por CHE${f.pe != null ? ` (${fmt(f.pe, 0)} %)` : ''}`, `partly re-estimated by CHE${f.pe != null ? ` (${fmt(f.pe, 0)} %)` : ''}`) }[f.e];
    return `<span class="${f.e === 'est' || f.e === 'mezcla' ? 't-est' : 't-obs'}">${tx || f.e}</span>`;
  }
  if (f.tot) return f.e === 'parcial' ? `<span class="t-parcial">${MARCA_TOT.larga}</span>` : `<span class="t-obs">${t('total completo: los tres combustibles con cifra', 'complete total: all three fuels have a figure')}</span>`;
  return f.e === 'est' ? `<span class="t-est">${t('cifra estimada', 'estimated figure')}</span>` : `<span class="t-obs">${t('cifra no estimada', 'not estimated')}</span>`;
}
const esEst = (f) => f.e === 'est' || f.e === 'mezcla';
// marca visible (discontinuo, rayado, hueco): estimado por CHE (en todo o, en los bloques agregados, en parte), o total
// fósil parcial (que no es una estimación)
const esMarca = (f) => f.e === 'est' || f.e === 'mezcla' || f.e === 'parcial';
// clase de la cifra en palabras (para el CSV)
const claseTxt = (f) => (f.ficha && COD.estados[f.e] ? t(COD.estados[f.e].es, COD.estados[f.e].en) : null);

// ───────── formato ─────────
function fmtEje(v, pct) {
  if (pct) return fmt(v, 0) + ' %';
  const a = Math.abs(v);
  if (a >= 1e9) return fmt(v / 1e9, 1) + t(' mil M', ' bn');
  if (a >= 1e6) return fmt(v / 1e6, 1) + ' M';
  return fmt(v);
}
const sq = (c, est) => `<i class="se-sq${est ? ' se-trama' : ''}" style="background-color:${c}"></i>`;
let FS = { eje: 12, ley: 13 };          // letra de las gráficas en px (de --fs-eje y --fs-ley; se mide en cada dibujo)
function recorta(txt, w, px, peso = 600) {
  if (anchoTexto(txt, px, 'txt', peso) <= w) return txt;
  let s = txt;
  while (s.length > 2 && anchoTexto(s + '…', px, 'txt', peso) > w) s = s.slice(0, -1);
  return s + '…';
}

// ───────── países ─────────
const PRE = [['G7', 'USA,JPN,DEU,GBR,FRA,ITA,CAN'], ['BRICS', 'BRA,RUS,IND,CHN,ZAF'], [t('pioneros', 'pioneers'), 'GBR,BEL,DEU,FRA,USA'], [t('América Latina', 'Latin America'), 'MEX,BRA,ARG,CHL,COL,PER'], [t('Europa del sur', 'Southern Europe'), 'ESP,PRT,ITA,GRC']];
const COLP = ['#ee5a24', '#2d6ab0', '#15181e', '#6f8f3a', '#e3a92f', '#a0572f', '#8c7aa8', '#4b92dc', '#c4421a', '#575d68', '#17345a', '#9bb35a'];
const colP = (iso) => (iso === 'MUNDO' ? '#8a8f98' : COLP[E.p.filter((i) => i !== 'MUNDO').indexOf(iso) % COLP.length]);
const nomP = (iso) => (iso === 'MUNDO' ? t('Mundo (total del proyecto)', 'World (project total)') : nombre(porIso.get(iso)));
const paisesSel = () => E.p.filter((i) => i !== 'MUNDO');
const paisesVar = () => E.p.filter((i) => i !== 'MUNDO' || (MUNDO[E.v] && !pc()));
// «10 mayores»: para los bloques, por el total de todos los gases de la base, en su último año con cifra
const sidTop = () => (esBloques() ? BLOQUES_TOTAL : E.v);
const anioTop = () => Math.min(E.a, rango(sidTop())[1]);

// ───────── catálogo plegable ─────────
const cat = document.getElementById('catalogo');
function pintarCatalogo() {
  const pl = LS.get('che-series-cat', {});
  const ancho = innerWidth >= 760;
  const cur = CAT.get(E.v);
  cat.innerHTML = `<p class="se-cat-tit">${t('variables', 'variables')}</p>` + CAT_DEF.map(([bk, bes, ben, grupos]) => {
    const abierto = bk in pl ? pl[bk] : ancho;     // en el móvil, plegados: la gráfica queda a la vista
    return `<section class="se-bloque se-b-${bk}" data-k="${bk}" data-abierto="${abierto ? 1 : 0}">
      <button type="button" class="se-bloque-cab" aria-expanded="${abierto}"><span>${t(bes, ben)}</span><small class="se-actual">${cur.b === bk ? corto(E.v) : ''}</small><i aria-hidden="true"></i></button>
      <div class="se-bloque-cuerpo">${grupos.map(([gk, ges, gen, vars]) => {
        // el detalle por gas y sector va plegado salvo que la variable elegida esté dentro
        const gab = ges ? (gk in pl && !(gk === 'detalle' && cur.g === gk) ? pl[gk] : (gk !== 'detalle' || cur.g === gk)) : true;
        return `<div class="se-grupo se-g-${gk}${ges ? '' : ' sin-cab'}" data-k="${gk}" data-abierto="${gab ? 1 : 0}">${ges ? `<button type="button" class="se-grupo-cab" aria-expanded="${gab}">${t(ges, gen)}<i aria-hidden="true"></i></button>` : ''}
          <div class="se-grupo-cuerpo">${vars.map(([id, ce, cn, , , u]) => (id === '#' ? `<p class="se-var-sub">${t(ce, cn)}</p>` : `<button type="button" class="se-var" data-v="${id}" aria-pressed="${id === E.v}" title="${t(CAT.get(id).es, CAT.get(id).en)}"><span>${t(ce, cn)}</span><small>${u}</small></button>`)).join('')}</div></div>`;
      }).join('')}</div></section>`;
  }).join('');
}
cat.addEventListener('click', async (e) => {
  const pleg = e.target.closest('.se-bloque-cab, .se-grupo-cab');
  if (pleg) {
    const caja = pleg.parentElement, ab = caja.dataset.abierto !== '1';
    caja.dataset.abierto = ab ? 1 : 0; pleg.setAttribute('aria-expanded', ab);
    const pl = LS.get('che-series-cat', {}); pl[caja.dataset.k] = ab; LS.set('che-series-cat', pl);
    return;
  }
  const b = e.target.closest('.se-var'); if (!b) return;
  const [ya, yb] = rangoV();
  if (E.desde === ya) E.desde = null;       // periodo y año por defecto: los de la nueva variable
  if (E.a === yb) E.a = null;
  E.v = b.dataset.v;
  // los bloques se apilan por país: con varios países, un panel por país
  if (esBloques()) { E.vista = 'tiempo'; if (paisesSel().length > 1) E.facetas = true; }
  cat.querySelectorAll('.se-var').forEach((x) => x.setAttribute('aria-pressed', x === b));
  cat.querySelectorAll('.se-actual').forEach((x) => { x.textContent = x.closest('.se-bloque').dataset.k === CAT.get(E.v).b ? corto(E.v) : ''; });
  await cambiarVariable();
});

// ───────── vistas ─────────
const vistas = document.getElementById('vistas');
function pintarVistas() {
  // los bloques solo se ven en el tiempo: el mapa, el ranking y la tabla necesitan una cifra por país
  const soloTiempo = esBloques();
  vistas.innerHTML = VISTAS.map(([k, l]) => `<button type="button" data-k="${k}" aria-pressed="${k === E.vista}" ${soloTiempo && k !== 'tiempo' ? `disabled title="${t('Los bloques se ven en el tiempo. Para el mapa, el ranking o la tabla, elige una variable del catálogo.', 'Blocks are shown over time. For map, ranking or table, pick a variable in the catalogue.')}"` : ''}>${l}</button>`).join('');
}
vistas.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; E.vista = b.dataset.k; pintarVistas(); todo(); });

// ───────── opciones detalladas (derecha), por pasos plegables ─────────
const opc = document.getElementById('opciones');
const PASOS_DEF = { paises: true, agrupar: true, escala: true, pc: true, datos: true };
function paso(k, n, titulo, resumen, cuerpo, apagado) {
  const pl = LS.get('che-series-pasos', PASOS_DEF);
  const ab = k in pl ? pl[k] : true;
  return `<section class="se-paso${apagado ? ' apagado' : ''}" data-k="${k}" data-abierto="${ab ? 1 : 0}">
    <button type="button" class="se-paso-cab" aria-expanded="${ab}"><span class="paso-n">${n}</span><b>${titulo}</b><small>${resumen}</small><i aria-hidden="true"></i></button>
    <div class="se-paso-cuerpo">${cuerpo}</div></section>`;
}
function textoComp() {
  const c = componentesDe(E.v);
  if (!c) return { titulo: t('apilar componentes', 'stack components'), corto: t('componentes', 'components'), desc: t('Esta variable no tiene componentes publicados por la base.', 'This variable has no components published by the dataset.') };
  if (c.clase === 'bloques') return { titulo: t('bloques apilados', 'stacked blocks'), corto: t('bloques', 'blocks'), desc: t('Los bloques marcados, uno sobre otro, en CO2e.', 'The ticked blocks, on top of each other, as CO2e.') };
  if (c.clase === 'co2') return { titulo: t('combustibles apilados', 'stacked fuels'), corto: t('combustibles', 'fuels'), desc: t('Carbón, petróleo, gas, otros fósiles, cemento y antorchas, uno sobre otro. La línea negra fina es el total que publica la base.', 'Coal, oil, gas, other fossil, cement and flaring, on top of each other. The thin black line is the total published by the dataset.') };
  if (c.clase === 'gas') return { titulo: t('sectores apilados', 'stacked sectors'), corto: t('sectores', 'sectors'), desc: t('Ganado, otra agricultura, energía, industria, residuos y otros, uno sobre otro. La línea negra fina es el total que publica la base.', 'Livestock, other agriculture, energy, industry, waste and other, on top of each other. The thin black line is the published total.') };
  if (c.clase === 'co2e') return { titulo: t('sectores apilados (CO2e)', 'stacked sectors (CO2e)'), corto: t('sectores', 'sectors'), desc: t('Los sectores en CO2e que publica la propia base, uno sobre otro. La línea negra fina es su total publicado.', 'The CO2e sectors published by the dataset itself, on top of each other. The thin black line is its published total.') };
  const fl = FLU.find(([f]) => f === c.flujo);
  return { titulo: t(`combustibles apilados (${fl[1]})`, `stacked fuels (${fl[2]})`), corto: t('combustibles', 'fuels'), desc: t('Carbón, petróleo y gas en el mismo flujo, uno sobre otro. La línea negra fina es el total fósil que publica la base (discontinua donde es parcial porque falta algún combustible).', 'Coal, oil and gas, same flow, on top of each other. The thin black line is the fossil total published by the dataset (dashed where it is partial because some fuel is missing).') };
}
const ETQ_MODO = () => {
  const tc = textoComp();
  return { lineas: t('una línea por país', 'one line per country'), paises: t('países apilados', 'countries stacked'), componentes: tc.titulo, facetas_serie: t('facetas por país', 'facets by country'), facetas_comp: `${tc.titulo} · ${t('facetas por país', 'facets by country')}` };
};
function pintarOpciones(focoBuscar) {
  const comp = componentesDe(E.v), m = modo(), esc = escala(), tiempo = E.vista === 'tiempo';
  const [y0, y1] = rangoV();
  const sel = paisesSel();
  // ① países: buscador con «vaciar» al lado, bien visible (Juan, 2-dic-2026)
  const p1 = `<div class="se-buscar"><div class="an-buscar buscador"><input id="pb" type="search" placeholder="${t('añadir país…', 'add country…')}" autocomplete="off" aria-label="${t('Buscar país', 'Search country')}"></div><button type="button" class="boton se-vaciar" data-pre="_" ${E.p.length ? '' : 'disabled'} title="${t('Quitar todos los países elegidos', 'Remove every selected country')}">× ${t('vaciar', 'clear')}</button></div><div class="an-sug" id="ps"></div>
    <div class="chips">${E.p.length ? E.p.map((i) => `<span class="chip${i === 'MUNDO' && !MUNDO[E.v] ? ' se-chip-off' : ''}"><i style="background:${colP(i)}"></i>${nomP(i)}<button type="button" data-q="${i}" aria-label="${t('quitar', 'remove')}">×</button></span>`).join('') : `<span class="se-ninguno">${t('Ningún país elegido. Añade alguno con el buscador o un grupo.', 'No country selected. Add some with the search box or a group.')}</span>`}</div>
    <div class="preajustes">${PRE.map(([k], n) => `<button type="button" data-pre="${n}">${k}</button>`).join('')}<button type="button" data-top="1">${t(`10 mayores en ${anioTop()}`, `top 10 in ${anioTop()}`)}</button>${MUNDO[E.v] ? `<button type="button" data-m="1" ${E.p.includes('MUNDO') ? 'disabled' : ''}>+ ${t('mundo', 'world')}</button>` : ''}</div>
    <p class="nota se-nota-paso">${tiempo ? (MUNDO[E.v] ? t('El mundo es el total que publica el proyecto; solo existe para el CO2 fósil, el CO2 de usos del suelo y el N2O total.', 'World is the total published by the project; it exists only for fossil CO2, land-use CO2 and total N2O.') : t('Esta variable no tiene total mundial publicado por el proyecto.', 'This variable has no world total published by the project.')) : t('En el mapa, las bolas, el ranking y la tabla salen todos los países; pulsa uno para añadirlo a la selección.', 'Map, bubbles, ranking and table show every country; click one to add it.')}</p>`;
  const r1 = E.p.length ? (E.p.length <= 3 ? E.p.map((i) => (i === 'MUNDO' ? t('mundo', 'world') : nombre(porIso.get(i)))).join(', ') : t(`${E.p.length} elegidos`, `${E.p.length} selected`)) : t('ninguno', 'none');
  // ② qué se apila y facetas: dos preguntas separadas, sin combinaciones contradictorias
  const tc = textoComp();
  let p2 = '';
  if (esBloques()) {
    p2 += `<p class="se-sub-paso">${t('bloques que se apilan', 'blocks stacked')}</p><div class="se-bloques">${BLOQUES.map((b) => `<label class="se-bq"><input type="checkbox" data-bq="${b.k}" ${E.bq.includes(b.k) ? 'checked' : ''}><span class="se-bq-sq">${capasDeBloque(b).map(([id]) => sq(colorComp(id))).join('')}</span><span class="se-bq-txt"><b>${t(b.es, b.en)}</b><small>${t(...b.nota)}</small></span></label>`).join('')}</div>
      <div class="se-bq-acc"><button type="button" data-bqtodo="1">${t('todos', 'all')}</button><button type="button" data-bqtodo="0">${t('ninguno', 'none')}</button></div>
      <p class="nota se-nota-paso">${todosBloques() ? t('Con todos los bloques, la línea negra fina es el total de todos los gases que publica la base.', 'With every block, the thin black line is the all-gas total published by the dataset.') : t('La línea del total de la base solo sale con todos los bloques marcados.', 'The dataset\'s total line only appears with every block ticked.')} ${t('Cada cifra dice en la ficha emergente de dónde sale: publicada, estimada por la base de origen o reestimada por CHE (rayado).', 'Each figure says in the tooltip where it comes from: published, estimated by the source dataset or re-estimated by CHE (hatched).')}</p>`;
  } else {
    const apEf = m === 'paises' ? 'paises' : (m === 'componentes' || m === 'facetas_comp') ? 'componentes' : 'no';
    const AP = [['no', t('nada', 'nothing'), true, ''], ['paises', t('países', 'countries'), SUMABLE(E.v), t('Solo para cifras que se suman entre países (totales), no para medias, índices ni cifras por habitante.', 'Only for figures that add up across countries (totals), not averages, indices or per capita figures.')], ['componentes', tc.corto, !!comp, t('Esta variable no tiene componentes publicados por la base.', 'This variable has no components published by the dataset.')]];
    const DESC = {
      no: esFaceta(m) ? t('Un panel por país con su línea.', 'One panel per country with its line.') : t('Una línea por país, todos en la misma gráfica.', 'One line per country, all on one chart.'),
      paises: t('Áreas una sobre otra: la altura es la suma de los países elegidos (sin el mundo).', 'Areas on top of each other: the height is the sum of the selected countries (world excluded).'),
      componentes: tc.desc + (m === 'facetas_comp' ? ' ' + t('Un panel apilado por cada país elegido.', 'One stacked panel per selected country.') : sel.length > 1 ? ' ' + t('Sin facetas se desglosa un solo país: elígelo abajo o marca las facetas.', 'Without facets a single country is broken down: pick it below or tick facets.') : ''),
    };
    p2 += `<div class="an-campo">${t('apilar', 'stack')}<div class="pastillas se-past se-apilar">${AP.map(([k, l, ok, porque]) => `<button type="button" data-ap="${k}" aria-pressed="${apEf === k}" ${ok ? '' : `disabled title="${porque}"`}>${l}</button>`).join('')}</div></div>
      <p class="nota se-nota-paso">${DESC[apEf]}</p>`;
  }
  const facOk = m !== 'paises';
  p2 += `<label class="an-fila se-fac${facOk ? '' : ' apagado'}"><input type="checkbox" id="o-fac" ${E.facetas && facOk ? 'checked' : ''} ${facOk ? '' : 'disabled'}><span><b>${t('facetas por país', 'facets by country')}</b><br>${facOk ? t('Un panel pequeño por país, todos a la vista.', 'One small panel per country, all on screen.') : t('No con países apilados: cada panel sería un solo país.', 'Not with stacked countries: each panel would hold a single country.')}</span></label>`;
  if (facOk && E.facetas) p2 += `<div class="an-campo">${t('eje vertical de los paneles', 'panel vertical axis')}<div class="pastillas se-past"><button type="button" data-ejes="comun" aria-pressed="${E.ejes === 'comun'}">${t('común', 'shared')}</button><button type="button" data-ejes="propio" aria-pressed="${E.ejes === 'propio'}">${t('propio de cada país', 'own per country')}</button></div></div>`;
  if (m === 'componentes') {
    p2 += sel.length > 1
      ? `<label class="an-campo">${t('país que se desglosa', 'country broken down')}<select id="o-cpais">${sel.map((i) => `<option value="${i}" ${i === E.cpais ? 'selected' : ''}>${nombre(porIso.get(i))}</option>`).join('')}</select></label>`
      : sel.length === 1 ? `<p class="nota se-nota-paso">${t('Se desglosa', 'Broken down')}: <b>${nombre(porIso.get(sel[0]))}</b></p>` : '';
  }
  if (comp?.clase === 'co2' && (m === 'componentes' || m === 'facetas_comp')) {
    p2 += `<label class="an-fila"><input type="checkbox" id="o-suelo" ${comp.suelo ? 'checked' : ''} ${E.v === 'co2_suelo' ? 'disabled' : ''}><span>${t('añadir el CO2 de usos del suelo como capa (sin él, la línea fina es el total fósil publicado)', 'add land-use CO2 as a layer (without it, the thin line is the published fossil total)')}</span></label>`;
  }
  if (!tiempo) p2 = `<p class="nota se-nota-paso">${t('Se aplica en la vista «en el tiempo». Elige una opción y la página pasa a esa vista.', 'Applies to the «over time» view. Pick an option and the page switches to it.')}</p>` + p2;
  const r2 = tiempo ? (esBloques() ? `${E.bq.length}/${BLOQUES.length} ${t('bloques', 'blocks')}${esFaceta(m) ? ' · ' + t('facetas', 'facets') : ''}` : ETQ_MODO()[m]) : t('no aplica', 'n/a');
  // ③ escala
  const posibles = escalasPosibles();
  const NOMBRE_ESC = { lineal: t('lineal', 'linear'), log: t('logarítmica', 'logarithmic'), indice: t('índice', 'index'), cuota: t('cuota %', 'share %') };
  const POR_QUE = { log: t('Solo con líneas (una por país o facetas de la variable).', 'Lines only.'), indice: t('Solo con líneas (una por país o facetas de la variable).', 'Lines only.'), cuota: t('Solo en vistas apiladas.', 'Stacked views only.') };
  let p3 = `<div class="pastillas se-past">${ESCALAS.map((k) => `<button type="button" data-esc="${k}" aria-pressed="${esc === k}" ${posibles.includes(k) ? '' : `disabled title="${POR_QUE[k] || ''}"`}>${NOMBRE_ESC[k]}</button>`).join('')}</div>`;
  const EXPLICA = {
    lineal: t('Cifras tal como las publica el proyecto.', 'Figures as published by the project.'),
    log: t('Cada marca del eje multiplica la anterior; ayuda a comparar ritmos de crecimiento. Los ceros y los negativos no se pueden dibujar y quedan como hueco.', 'Each axis step multiplies; useful to compare growth rates. Zeros and negatives cannot be drawn and are left as gaps.'),
    indice: t('Cada serie dividida por su propia cifra del año base y multiplicada por 100. Si un país no tiene cifra ese año, no se dibuja.', 'Each series divided by its own base-year figure, times 100. Countries without a figure that year are not drawn.'),
    cuota: t('Cada capa dividida por la suma de las capas positivas con cifra ese año, en %. Las cifras negativas (sumideros de usos del suelo) quedan fuera; una capa sin cifra no cuenta.', 'Each layer divided by the sum of positive layers with a figure that year, in %. Negative figures (land-use sinks) are left out; layers without a figure do not count.'),
  };
  p3 += `<p class="nota se-nota-paso">${tiempo ? EXPLICA[esc] : t('La escala se elige en la vista «en el tiempo». El mapa usa su propia escala de color.', 'Scale applies to the «over time» view. The map has its own colour scale.')}</p>`;
  if (tiempo && esc === 'indice') {
    const años = [...new Set([...d3.range(y0, y1 + 1).filter((y) => y % 5 === 0 || y === y0), E.base])].sort(d3.ascending);
    p3 += `<label class="an-campo">${t('año base (= 100)', 'base year (= 100)')}<select id="o-base">${años.map((y) => `<option ${y === E.base ? 'selected' : ''}>${y}</option>`).join('')}</select></label>`;
  }
  if (tiempo) {
    const marcas = [...new Set([y0, ...d3.range(Math.ceil(y0 / 25) * 25, y1 - 9, 25)])];
    p3 += `<label class="an-campo">${t('periodo: desde', 'period: from')}<select id="o-desde">${marcas.map((y) => `<option ${y === E.desde ? 'selected' : ''}>${y}</option>`).join('')}</select></label>`;
  }
  const r3 = tiempo ? `${NOMBRE_ESC[esc]}${esc === 'indice' ? ` ${E.base}` : ''} · ${t('desde', 'from')} ${E.desde}` : t('no aplica', 'n/a');
  // ④ por habitante
  const porQuePC = !PC_OK(E.v) ? t('Esta variable ya es una media, un índice o una población: no se divide.', 'This variable is already an average, an index or a population.')
    : modo() === 'paises' && tiempo ? t('No al apilar países: sumar cifras por habitante de países distintos no tiene sentido.', 'Not when stacking countries.')
      : escala() === 'cuota' ? t('No con cuotas: la cuota no depende de la población.', 'Not with shares.') : '';
  const p4 = `<label class="an-fila se-pc"><input type="checkbox" id="o-pc" ${E.pc && pcPosible() ? 'checked' : ''} ${pcPosible() ? '' : 'disabled'}> <b>${t('dividir por la población', 'divide by population')}</b></label>
    <p class="nota se-nota-paso">${porQuePC || t('Cifra del país ÷ población de la base sellada del proyecto, el mismo año. Sin población ese año, no hay cifra por habitante.', 'Country figure ÷ population from the project\'s sealed dataset, same year. No population that year, no per capita figure.')}${!porQuePC && E.p.includes('MUNDO') ? ' ' + t('El mundo no tiene población publicada por el proyecto y no se dibuja por habitante.', 'World has no project population and is not drawn per capita.') : ''}</p>`;
  // ⑤ datos
  const p5 = `<div class="se-botones"><button class="boton" type="button" id="o-csv">${t('descargar CSV', 'download CSV')}</button><button class="boton" type="button" id="o-enlace">${t('copiar enlace', 'copy link')}</button></div>
    <p class="nota se-nota-paso">${t('El CSV trae lo que se ve, con la fuente, la marca de estimado y las operaciones de presentación en la cabecera. El enlace guarda todas las opciones.', 'The CSV holds what is shown, with source, estimated flag and presentation operations in its header. The link keeps every option.')}</p>`;
  opc.innerHTML = `<p class="se-opc-tit">${t('opciones', 'options')}</p>`
    + paso('paises', 1, t('Países', 'Countries'), r1, p1)
    + paso('agrupar', 2, esBloques() ? t('Bloques y facetas', 'Blocks and facets') : t('Apilar y facetas', 'Stacking and facets'), r2, p2, !tiempo)
    + paso('escala', 3, t('Escala y periodo', 'Scale and period'), r3, p3, !tiempo)
    + paso('pc', 4, t('Por habitante', 'Per capita'), pc() ? t('sí', 'yes') : pcPosible() ? 'no' : t('no aplica', 'n/a'), p4, !pcPosible())
    + paso('datos', 5, t('Datos y enlace', 'Data and link'), 'CSV', p5);
  const pb = opc.querySelector('#pb'), ps = opc.querySelector('#ps');
  pb.addEventListener('input', () => {
    const q = sinTildes(pb.value.trim());
    ps.innerHTML = q ? indice.filter((p) => sinTildes(p.es).includes(q) || sinTildes(p.en).includes(q) || p.iso3.toLowerCase() === q).slice(0, 8).map((p) => `<button type="button" data-a="${p.iso3}">${nombre(p)}</button>`).join('') : '';
  });
  pb.addEventListener('keydown', (e) => { if (e.key === 'Enter') ps.querySelector('button')?.click(); });
  if (focoBuscar) pb.focus();
}
function abrirPaso(k) {
  const s = opc.querySelector(`.se-paso[data-k="${k}"]`);
  if (s && s.dataset.abierto !== '1') { s.dataset.abierto = 1; s.querySelector('.se-paso-cab').setAttribute('aria-expanded', true); }
}
// elegir países (en ① o desde el aviso de la gráfica vacía); devuelve si cambió algo
function elegirPaises(el) {
  if (el.dataset.pre === '_') { E.p = []; E.cpais = null; return true; }     // vaciar: todo, mundo incluido
  if (el.dataset.pre != null) { E.p = PRE[+el.dataset.pre][1].split(','); return true; }
  if (el.dataset.top != null) {
    const top = valoresAnio(sidTop(), anioTop()).sort((a, b) => b.v - a.v).slice(0, 10).map((x) => x.iso);
    if (top.length) { E.p = top; return true; }
  }
  return false;
}
opc.addEventListener('click', (e) => {
  const cab = e.target.closest('.se-paso-cab');
  if (cab) {
    const s = cab.parentElement, ab = s.dataset.abierto !== '1';
    s.dataset.abierto = ab ? 1 : 0; cab.setAttribute('aria-expanded', ab);
    const pl = LS.get('che-series-pasos', PASOS_DEF); pl[s.dataset.k] = ab; LS.set('che-series-pasos', pl);
    return;
  }
  const d = (sel) => { const x = e.target.closest(sel); return x && !x.disabled ? x : null; };
  let foco = false;
  if (d('[data-a]')) { E.p = [...new Set([...E.p, d('[data-a]').dataset.a])]; foco = true; }
  else if (d('[data-q]')) E.p = E.p.filter((i) => i !== d('[data-q]').dataset.q);
  else if (d('[data-pre]') || d('[data-top]')) { if (!elegirPaises(d('[data-pre]') || d('[data-top]'))) return; }
  else if (d('[data-m]')) E.p = [...new Set([...E.p, 'MUNDO'])];
  else if (d('[data-ap]')) {
    const ap = d('[data-ap]').dataset.ap;
    // al apilar componentes con varios países, facetas por país (Juan, 2-dic-2026: «que me deje facetas por país»)
    if (ap === 'componentes' && E.apilar !== 'componentes' && paisesSel().length > 1) E.facetas = true;
    E.apilar = ap; E.vista = 'tiempo';
  }
  else if (d('[data-bqtodo]')) { E.bq = d('[data-bqtodo]').dataset.bqtodo === '1' ? BLOQUES.map((b) => b.k) : []; E.vista = 'tiempo'; }
  else if (d('[data-esc]')) E.escala = d('[data-esc]').dataset.esc;
  else if (d('[data-ejes]')) { E.ejes = d('[data-ejes]').dataset.ejes; E.vista = 'tiempo'; }
  else if (d('#o-csv')) { descargarCSV(); return; }
  else if (d('#o-enlace')) { navigator.clipboard?.writeText(location.href).then(() => { d('#o-enlace').textContent = t('enlace copiado', 'link copied'); }).catch(() => {}); return; }
  else return;
  todo(foco);
});
opc.addEventListener('change', (e) => {
  const el = e.target;
  if (el.id === 'o-fac') { E.facetas = el.checked; E.vista = 'tiempo'; }
  else if (el.dataset.bq) { E.bq = BLOQUES.map((b) => b.k).filter((k) => (k === el.dataset.bq ? el.checked : E.bq.includes(k))); E.vista = 'tiempo'; }
  else if (el.id === 'o-cpais') E.cpais = el.value;
  else if (el.id === 'o-suelo') E.suelo = el.checked;
  else if (el.id === 'o-base') E.base = +el.value;
  else if (el.id === 'o-desde') E.desde = +el.value;
  else if (el.id === 'o-pc') E.pc = el.checked;
  else return;
  todo();
});
const anadir = (iso) => { if (!E.p.includes(iso)) { E.p.push(iso); todo(); } };

// ───────── mandos de tiempo (siempre debajo de la gráfica) ─────────
const regla = document.getElementById('regla'), play = document.getElementById('play'), anioTxt = document.getElementById('anio-txt'), rangoTxt = document.getElementById('rango-txt');
let timer = null;
function ponerRegla() {
  const [a, b] = rangoV();
  const min = E.vista === 'tiempo' ? Math.min(E.desde + 1, b) : a;
  regla.min = min; regla.max = b;
  E.a = Math.max(min, Math.min(E.a ?? b, b));
  regla.value = E.a; anioTxt.textContent = E.a;
  rangoTxt.textContent = E.vista === 'tiempo' ? t(`hasta ${E.a}`, `up to ${E.a}`) : `${min}–${b}`;
}
regla.addEventListener('input', () => { parar(false); E.a = +regla.value; anioTxt.textContent = E.a; ponerRegla(); dibujar(true); });
regla.addEventListener('change', () => guardar());
function correr() {
  if (E.a >= +regla.max) E.a = +regla.min;
  play.textContent = '❚❚'; play.setAttribute('aria-label', t('Parar', 'Pause'));
  timer = d3.interval(() => {
    E.a++; regla.value = E.a; anioTxt.textContent = E.a;
    if (E.vista === 'tiempo') rangoTxt.textContent = t(`hasta ${E.a}`, `up to ${E.a}`);
    dibujar(true);
    if (E.a >= +regla.max) parar();
  }, E.vista === 'tiempo' ? 60 : 160);
}
function parar(conGuardar = true) {
  if (timer) { timer.stop(); timer = null; if (conGuardar) { guardar(); pintarOpciones(); } }
  play.textContent = '▶'; play.setAttribute('aria-label', t('Reproducir', 'Play'));
}
play.addEventListener('click', () => (timer ? parar() : correr()));

// ───────── gráficas propias (líneas y pilas con estimado visible, log, índice, cuota, facetas) ─────────
const G = document.getElementById('grafico');
let CSV = [], NOTAS = [];
let ALTO = 400;
const vacio = (a, b, extra = '') => { G.style.height = ALTO + 'px'; G.innerHTML = `<div class="vacio-an se-vacio"><b>${a}</b><span>${b}</span>${extra}</div>`; };
// sin países: aviso claro con atajos para empezar (Juan, 2-dic-2026: «si borro … que se borre todo»)
const vacioPaises = () => vacio(t('Ningún país elegido', 'No country selected'), t('Añade países en ① con el buscador, o empieza con un grupo:', 'Add countries in ① with the search box, or start with a group:'),
  `<div class="se-vacio-bt">${PRE.map(([k], n) => `<button type="button" class="boton" data-pre="${n}">${k}</button>`).join('')}<button type="button" class="boton" data-top="1">${t(`10 mayores en ${anioTop()}`, `top 10 in ${anioTop()}`)}</button><button type="button" class="boton lleno" data-foco="1">${t('buscar un país', 'search a country')}</button></div>`);
G.addEventListener('click', (e) => {
  const b = e.target.closest('.se-vacio button'); if (!b) return;
  if (b.dataset.foco) { abrirPaso('paises'); opc.querySelector('#pb')?.focus(); return; }
  if (elegirPaises(b)) todo();
});
let trama = 0;
function defsTrama(svg) {
  const id = 'se-tr' + (++trama);
  svg.append('defs').append('pattern').attr('id', id).attr('width', 5).attr('height', 5).attr('patternUnits', 'userSpaceOnUse')
    .attr('patternTransform', 'rotate(45)').append('rect').attr('width', 1.7).attr('height', 5).attr('fill', '#fff').attr('opacity', 0.9);
  return id;
}
function ticksLog(y, n) {
  const tk = y.ticks();
  if (tk.length <= n + 2) return tk;
  const pot = tk.filter((v) => Math.abs(Math.log10(v) - Math.round(Math.log10(v))) < 1e-9);
  if (pot.length >= 2) return pot.length > n + 2 ? pot.filter((v, i) => i % Math.ceil(pot.length / n) === 0) : pot;
  return tk.filter((v, i) => i % Math.ceil(tk.length / n) === 0);
}
function marco(cont, W, H, o) {
  // escala y ejes; devuelve svg, x, y y márgenes. o: {x0, x1, dom, log, pct, compacto, unidad, mr}
  // Márgenes con el ancho real de las etiquetas (letra --fs-eje): ninguna se corta, sea cual sea la pantalla.
  const fe = FS.eje;
  const ny = Math.max(o.log ? 3 : 2, Math.min(8, Math.floor((H - fe * 3) / (fe * (o.compacto ? 2.9 : 4.2)))));
  let y;
  if (o.log) y = d3.scaleLog().domain(o.dom).nice();
  else if (o.pct) y = d3.scaleLinear().domain(o.dom);     // cuota: de 0 a 100 justos
  else {
    const [a, b] = o.dom;
    y = d3.scaleLinear().domain([a, b + (b - a || 1) * 0.04]).nice(ny);
    if (a < 0) y.domain([a - (y.domain()[1] - a) * 0.02, y.domain()[1]]);   // sin redondear hacia abajo: no gasta alto
  }
  const ty = o.log ? ticksLog(y, ny) : y.ticks(ny);
  const largo = d3.max(ty, (v) => anchoTexto(fmtEje(v, o.pct), fe)) || fe * 2;
  const wAnio = anchoTexto('0000', fe);
  const conUnidad = o.unidad && !o.compacto;
  const m = { t: Math.ceil(conUnidad ? fe * 1.25 + 8 : fe * 0.6 + 4), r: Math.ceil(Math.max(o.mr || 0, wAnio / 2 + 4)), b: Math.ceil(fe * 1.3 + 10), l: Math.ceil(Math.max(largo + 12, wAnio / 2 + 2)) };
  y.range([H - m.b, m.t]);
  const x = d3.scaleLinear().domain([o.x0, o.x1]).range([m.l, W - m.r]);
  const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('class', 'se-svg').attr('role', 'img');
  const iw = W - m.l - m.r;
  svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(ty).tickSize(-iw).tickFormat(''));
  ejeAnios(svg, x, H - m.b, fe);                       // primer y último año siempre rotulados
  svg.append('g').attr('class', 'eje').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(ty).tickFormat((v) => fmtEje(v, o.pct)).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
  if (!o.log && y.domain()[0] < 0) svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', '#15181e').attr('stroke-width', 1);
  if (conUnidad) svg.append('text').attr('class', 'rotulo se-unidad').attr('x', 0).attr('y', Math.ceil(fe)).text(o.unidad);
  return { svg, x, y, m };
}
function marcaAnio(svg, x, y, m, H, xa, x1, compacto) {
  if (xa >= x1) return;
  svg.append('line').attr('x1', x(xa)).attr('x2', x(xa)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#ee5a24').attr('stroke-width', 1.2).attr('stroke-dasharray', '3 3');
  if (!compacto) svg.append('text').attr('x', x(xa) + 6).attr('y', m.t + FS.ley * 1.8).attr('class', 'se-marca-anio').text(xa);
}
function tramos(filas, x0, xa, ok) {
  const out = []; let cur = null;
  filas.forEach((f) => {
    if (f.y < x0 || f.y > xa || f.v == null || !ok(f.v)) { cur = null; return; }
    const d = f.e === 'est' ? 'est' : f.e === 'parcial' ? 'parcial' : 'obs';
    if (!cur || cur.d !== d) { const prev = cur && cur.pts[cur.pts.length - 1]; cur = { d, pts: prev ? [prev] : [] }; out.push(cur); }
    cur.pts.push([f.y, f.v, f]);
  });
  return out;
}
function dominioLineas(series, x0, x1, log) {
  let lo = Infinity, hi = -Infinity;
  series.forEach((s) => s.filas.forEach((f) => { if (f.y < x0 || f.y > x1 || f.v == null || (log && f.v <= 0)) return; lo = Math.min(lo, f.v); hi = Math.max(hi, f.v); }));
  if (!isFinite(lo)) return null;
  if (log) return [lo, hi > lo ? hi : lo * 10];
  return [Math.min(0, lo), hi > 0 ? hi : lo < 0 ? 0 : 1];
}
function filaDe(s, y) { const f = s.filas[y - s.filas[0]?.y]; return f && f.y === y ? f : s.filas.find((q) => q.y === y); }
// nombre de cada serie al final de su línea, sin pisarse (letra --fs-ley)
function etiquetasFin(svg, series, x, y, m, H, x0, lim, ok, wMax) {
  const lh = FS.ley * 1.18;
  const pts = series.map((s) => {
    for (let yy = lim; yy >= x0; yy--) { const f = filaDe(s, yy); if (f && f.v != null && ok(f.v)) return { s, px: x(yy), py: y(f.v), fin: yy }; }
    return null;
  }).filter(Boolean).sort((a, b) => a.py - b.py);
  if (!pts.length || pts.length * lh > H - m.t - m.b) return;
  pts.forEach((p, i) => { p.ly = Math.max(p.py, i ? pts[i - 1].ly + lh : m.t + lh / 2); });
  for (let i = pts.length - 1; i >= 0; i--) { const tope = i === pts.length - 1 ? H - m.b - lh / 2 : pts[i + 1].ly - lh; if (pts[i].ly > tope) pts[i].ly = tope; }
  const xl = x(lim) + 7;
  pts.forEach((p) => {
    if (Math.abs(p.ly - p.py) > 2 && xl - p.px < 40) svg.append('path').attr('d', `M${p.px + 2},${p.py}L${xl - 2},${p.ly}`).attr('stroke', p.s.color).attr('stroke-width', 1).attr('fill', 'none');
    svg.append('text').attr('class', 'se-fin').attr('x', xl).attr('y', p.ly).attr('dy', '0.35em').attr('fill', p.s.color).text(recorta(p.s.label, wMax - 9, FS.ley));
  });
}
function grafLineas(cont, o) {
  const { W, H, series, x0, x1, xa, log, ref100, unidad, compacto } = o;
  const dom = o.dom || dominioLineas(series, x0, x1, log);
  if (!dom) { cont.insertAdjacentHTML('beforeend', `<p class="nota se-sin">${t('Sin cifras en este periodo.', 'No figures in this period.')}</p>`); return; }
  // nombres al final de las líneas: solo en la gráfica grande, con pocas series y sitio a la derecha
  const fin = o.fin && !compacto && W >= 560 && series.length <= 14;
  const wFin = fin ? Math.ceil(Math.min(W * 0.2, d3.max(series, (s) => anchoTexto(s.label, FS.ley, 'txt', 600)) + 16)) : 0;
  const { svg, x, y, m } = marco(cont, W, H, { x0, x1, dom, log, compacto, unidad, mr: wFin });
  if (ref100) svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(100)).attr('y2', y(100)).attr('stroke', '#15181e').attr('stroke-width', 1).attr('stroke-dasharray', '2 3');
  const ok = log ? (v) => v > 0 : () => true;
  const lin = d3.line().x((d) => x(d[0])).y((d) => y(d[1]));
  const lim = Math.min(xa, x1);
  series.forEach((s) => {
    const ancho = s.mundo ? 1.8 : compacto ? 1.9 : 2.4;
    tramos(s.filas, x0, lim, ok).forEach((tr) => {
      if (tr.pts.length === 1) {
        svg.append('circle').attr('cx', x(tr.pts[0][0])).attr('cy', y(tr.pts[0][1])).attr('r', 2.6).attr('fill', tr.d !== 'obs' ? '#fff' : s.color).attr('stroke', s.color).attr('stroke-width', 1.4);
        return;
      }
      svg.append('path').attr('d', lin(tr.pts)).attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', ancho)
        .attr('stroke-dasharray', tr.d === 'est' ? '6 3.5' : tr.d === 'parcial' ? DASH_PARCIAL : null).attr('stroke-linejoin', 'round');
    });
  });
  if (fin) etiquetasFin(svg, series, x, y, m, H, x0, lim, ok, wFin);
  marcaAnio(svg, x, y, m, H, xa, x1, compacto);
  // lectura
  const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#15181e').attr('stroke-width', 1).style('display', 'none');
  const pts = svg.append('g');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', Math.max(0, W - m.l - m.r)).attr('height', Math.max(0, H - m.t - m.b)).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const yr = Math.max(x0, Math.min(lim, Math.round(x.invert(d3.pointer(ev)[0]))));
      regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
      pts.selectAll('*').remove();
      const hay = series.map((s) => ({ s, f: filaDe(s, yr) })).filter((d) => d.f && d.f.v != null && ok(d.f.v)).sort((a, b) => b.f.v - a.f.v);
      let h = `<b>${yr}</b>`;
      hay.forEach(({ s, f }, k) => {
        pts.append('circle').attr('cx', x(yr)).attr('cy', y(f.v)).attr('r', 3.6).attr('fill', esMarca(f) ? '#fff' : s.color).attr('stroke', s.color).attr('stroke-width', 2);
        if (k >= 12) return;
        h += `<div class="t-proc">${sq(s.color)}${s.label}: <b class="se-num">${fmt(f.v)}</b> ${ref100 ? '' : unidad || ''}${f.crudo != null ? ` <span style="opacity:.75">(${t('cifra', 'figure')}: ${fmt(f.crudo)} ${o.unidadCruda || ''})</span>` : ''}<br>${estadoHTML(f)}</div>`;
      });
      if (hay.length > 12) h += `<div class="t-proc" style="opacity:.75">+ ${hay.length - 12} ${t('más', 'more')}</div>`;
      if (!hay.length) h += `<div class="t-proc">${t('Sin cifra ese año', 'No figure that year')}</div>`;
      tip(h, ev);
    })
    .on('mouseleave', () => { regla.style('display', 'none'); pts.selectAll('*').remove(); tip(null); });
}
function calcPila(capas, x0, x1, cuota, denom) {
  // denom: total publicado por la base (energía): la cuota se calcula sobre él, no sobre una suma del visor.
  // En cuota, las cifras negativas (sumideros de usos del suelo) quedan fuera: ni se dibujan ni cuentan en la suma
  // (Juan, 2-dic-2026: «si uso del suelo es negativo que no se ponga en la de porcentaje»).
  const años = d3.range(x0, x1 + 1);
  const res = capas.map(() => []), fuera = capas.map(() => new Map());
  let excl = 0;
  const info = años.map((y, j) => {
    const fs = capas.map((c) => { const f = filaDe(c, y); return f && f.v != null ? f : null; });
    const fd = denom && filaDe(denom, y);
    const pos = denom ? (fd && fd.v > 0 ? fd.v : 0) : d3.sum(fs, (f) => (f && f.v > 0 ? f.v : 0));
    let up = 0, dn = 0;
    fs.forEach((f, i) => {
      if (!f) { res[i].push(null); return; }
      if (cuota && f.v < 0) { res[i].push(null); fuera[i].set(j, f); excl++; return; }
      const w = cuota ? (pos > 0 ? (f.v / pos) * 100 : null) : f.v;
      if (w == null) { res[i].push(null); return; }
      if (w >= 0) { res[i].push([up, up + w, w, f]); up += w; } else { res[i].push([dn + w, dn, w, f]); dn += w; }
    });
    return { y, up, dn, con: fs.filter(Boolean).length, suma: d3.sum(fs, (f) => (f ? f.v : 0)) };
  });
  return { años, res, info, fuera, excl };
}
function dominioPila(pila, total, cuota) {
  if (cuota) return [0, 100];
  let lo = d3.min(pila.info, (d) => d.dn) ?? 0, hi = d3.max(pila.info, (d) => d.up) ?? 0;
  if (total) total.filas.forEach((f) => { if (f.v != null && f.y >= pila.años[0] && f.y <= pila.años[pila.años.length - 1]) { hi = Math.max(hi, f.v); lo = Math.min(lo, f.v); } });
  return hi > lo ? [Math.min(0, lo), hi] : null;
}
function grafPila(cont, o) {
  const { W, H, capas, x0, x1, xa, cuota, unidad, compacto, sinSuma, total } = o;
  const pila = o.pila || calcPila(capas, x0, x1, cuota);
  const dom = o.dom || dominioPila(pila, total, cuota);
  if (!dom) { cont.insertAdjacentHTML('beforeend', `<p class="nota se-sin">${t('Sin cifras en este periodo.', 'No figures in this period.')}</p>`); return; }
  const uEje = cuota ? (o.porPais ? t('% de la selección (países con cifra positiva)', '% of selection (countries with a positive figure)') : sinSuma ? t('% del total fósil que publica la base', '% of the fossil total published by the dataset') : t('% de la suma de las capas positivas', '% of the sum of positive layers')) : unidad;
  const { svg, x, y, m } = marco(cont, W, H, { x0, x1, dom, pct: cuota, compacto, unidad: uEje });
  const tr = defsTrama(svg);
  const lim = Math.min(xa, x1), n = lim - x0 + 1;
  const area = d3.area().x((d, j) => x(x0 + j)).y0((d) => y(d[0])).y1((d) => y(d[1]));
  pila.res.forEach((r, i) => {
    const vis = r.slice(0, n);
    svg.append('path').datum(vis).attr('fill', capas[i].color).attr('d', area.defined((d) => d != null)(vis));
    if (vis.some((d) => d && esMarca(d[3]))) svg.append('path').attr('fill', `url(#${tr})`).attr('d', area.defined((d) => d != null && esMarca(d[3]))(vis));
  });
  if (total && !cuota) {
    const tl = tramos(total.filas, x0, lim, () => true);
    const lin = d3.line().x((d) => x(d[0])).y((d) => y(d[1]));
    tl.forEach((s) => { if (s.pts.length > 1) svg.append('path').attr('d', lin(s.pts)).attr('fill', 'none').attr('stroke', '#15181e').attr('stroke-width', 1.3).attr('stroke-dasharray', s.d === 'est' ? '5 3' : s.d === 'parcial' ? DASH_PARCIAL : null); });
  }
  marcaAnio(svg, x, y, m, H, xa, x1, compacto);
  const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#15181e').style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', Math.max(0, W - m.l - m.r)).attr('height', Math.max(0, H - m.t - m.b)).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const yr = Math.max(x0, Math.min(lim, Math.round(x.invert(d3.pointer(ev)[0]))));
      regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
      const j = yr - x0, inf = pila.info[j];
      let h = `<b>${yr}</b>${o.titulo ? ` · ${o.titulo}` : ''}`;
      if (!sinSuma && inf.con) h += `<br>${cuota ? t(`${inf.con} de ${capas.length} con cifra`, `${inf.con} of ${capas.length} with a figure`) : `${t('altura de la pila (suma de las capas con cifra)', 'stack height (sum of layers with a figure)')}: <b class="se-num">${fmt(inf.suma)}</b> ${unidad || ''}`}`;
      if (total) { const f = filaDe(total, yr); if (f && f.v != null) h += `<br>${total.label}: <b class="se-num">${fmt(f.v)}</b> ${(cuota ? o.unidadCruda : unidad) || ''}${esMarca(f) ? ` <span class="${f.e === 'parcial' ? 't-parcial' : 't-est'}">(${f.e === 'parcial' ? MARCA_TOT.larga : t('estimado', 'estimated')})</span>` : ''}`; }
      capas.map((c, i) => ({ c, i, d: pila.res[i][j] })).reverse().forEach(({ c, i, d }) => {
        const neg = pila.fuera[i].get(j);
        if (neg) { h += `<div class="t-proc" style="opacity:.8">${sq(c.color)}${c.label}: ${fmt(neg.v)} ${o.unidadCruda || ''} · ${t('negativa (sumidero): fuera de la cuota', 'negative (sink): left out of the share')}</div>`; return; }
        if (!d) { h += `<div class="t-proc" style="opacity:.7">${sq(c.color)}${c.label}: ${t('sin cifra', 'no figure')}</div>`; return; }
        h += `<div class="t-proc">${sq(c.color, esMarca(d[3]))}${c.label}: <b class="se-num">${cuota ? fmt(d[2], 1) + ' %' : fmt(d[3].v)}</b> ${cuota ? `<span style="opacity:.75">(${fmt(d[3].v)} ${o.unidadCruda || ''})</span>` : unidad || ''}<br>${estadoHTML(d[3])}</div>`;
      });
      tip(h, ev);
    })
    .on('mouseleave', () => { regla.style('display', 'none'); tip(null); });
}
// leyenda dentro de la caja de la gráfica; lleva también las notas de lo que se ve (lo que antes iba en el pie)
function leyenda(items, extra = '') {
  const div = document.createElement('div');
  div.className = 'leyenda se-leyenda';
  div.innerHTML = items.map((it) => (it.grupo
    ? `<span class="se-ley-grupo"><em>${it.grupo}</em>${it.capas.map((k) => `<span>${sq(k.color)}${k.label}</span>`).join('')}</span>`
    : it.tipo === 'linea'
      ? `<span>${lineaLey(it.dash, 2.6, it.color)}${it.label}</span>`
      : `<span>${sq(it.color, it.trama)}${it.label}</span>`)).join('') + extra
    + NOTAS.map((n) => `<span class="se-ley-nota">${n}</span>`).join('');
  G.append(div);
  return div;
}
const lineaLey = (dash, w = 2.3, color = '#15181e') => `<svg class="se-ley-lin" viewBox="0 0 24 8" preserveAspectRatio="none" aria-hidden="true"><line x1="1" y1="4" x2="23" y2="4" stroke="${color}" stroke-width="${w}" stroke-dasharray="${dash || ''}"/></svg>`;
const LEY_EST_LIN = () => (esTotal(E.v)
  ? `<span class="se-ley-est">${lineaLey()}${t('total completo', 'complete total')}</span><span class="se-ley-est">${lineaLey(DASH_PARCIAL)}${MARCA_TOT.larga}</span>`
  : `<span class="se-ley-est">${lineaLey()}${t('no estimada', 'not estimated')}</span><span class="se-ley-est">${lineaLey('6 3.5')}${t('estimada', 'estimated')}</span>`);
// rayado: qué significa en esta pila (estimado, o total parcial si se apilan países del total fósil); línea: total publicado
const LEY_EST_PILA = (total, rayado = esBloques() ? t('rayado: reestimada por CHE', 'hatched: re-estimated by CHE') : t('rayado: estimada', 'hatched: estimated')) =>`<span class="se-ley-est">${sq('#575d68', true)}${rayado}</span>${total ? `<span class="se-ley-est">${lineaLey(null, 1.4)}${esBloques() ? t('total de todos los gases que publica la base', 'all-gas total published by the dataset') : t('total que publica la base', 'total published by the dataset')}</span>${componentesDe(E.v)?.clase === 'ene' ? `<span class="se-ley-est">${lineaLey(DASH_PARCIAL, 1.4)}${MARCA_TOT.larga}</span>` : ''}` : ''}`;
// capas de la leyenda en el orden de la pila; en los bloques, agrupadas por bloque
function itemsLeyenda(orden) {
  if (!esBloques()) return orden.map((k) => ({ color: k.color, label: k.label }));
  return BLOQUES.map((b) => {
    const cs = capasDeBloque(b).filter(([id]) => orden.some((k) => k.id === id));
    if (!cs.length) return null;
    return cs.length === 1 && capasDeBloque(b).length === 1 ?{ color: colorComp(cs[0][0]), label: t(b.es, b.en) } : { grupo: t(b.es, b.en), capas: cs.map(([id, es, en]) => ({ color: colorComp(id), label: t(es, en) })) };
  }).filter(Boolean);
}

function aIndice(series) {
  const sinBase = [];
  const out = series.map((s) => {
    const fb = filaDe(s, E.base);
    if (!fb || fb.v == null || fb.v <= 0) { sinBase.push(s.label); return null; }
    return { ...s, filas: s.filas.map((f) => ({ ...f, crudo: f.v, v: f.v == null ? null : (f.v / fb.v) * 100 })) };
  }).filter(Boolean);
  if (sinBase.length) NOTAS.push(t(`Sin cifra positiva en ${E.base}, no se puede indexar: ${sinBase.join(', ')}.`, `No positive figure in ${E.base}, cannot be indexed: ${sinBase.join(', ')}.`));
  return out;
}
const NOTA_NEG = (porPais) => (porPais
  ? t('En la cuota no entran los países con cifra negativa ese año (sumideros): el porcentaje es sobre los positivos dibujados.', 'Countries with a negative figure that year (sinks) are left out of the share: the percentage is over the positive ones drawn.')
  : t('En la cuota no entran las cifras negativas (sumideros de usos del suelo): el porcentaje es sobre las capas positivas dibujadas.', 'Negative figures (land-use sinks) are left out of the share: the percentage is over the positive layers drawn.'));
// rejilla de facetas que quepa en la pantalla: busca columnas y filas con paneles ni muy chatos ni muy estrechos
function rejillaFacetas(n, W, H, GAP, hMin, wMin) {
  let best = null;
  for (let c = 1; c <= n; c++) {
    const r = Math.ceil(n / c), w = (W - (c - 1) * GAP) / c, h = (H - (r - 1) * GAP) / r;
    if (w < wMin && c > 1) break;
    const score = Math.abs(Math.log(w / h / 1.7)) + (h < hMin ? 6 + (hMin - h) / 20 : 0) + (r * c - n) * 0.12;
    if (!best || score < best.score) best = { c, r, w, h, score };
  }
  best.h = Math.max(best.h, hMin);
  return best;
}

function vistaTiempo(alto) {
  const m = modo(), esc = escala(), [vy0, vy1] = rangoV();
  const x0 = E.desde, x1 = vy1, xa = Math.max(E.a, x0 + 1);
  const u = unidad(E.v), W = G.clientWidth;
  G.innerHTML = '';
  G.style.height = alto + 'px';
  if (!E.p.length) return vacioPaises();
  const csvFilas = (pais, comp, filas, extra = {}) => filas.filter((f) => f.v != null && f.y >= x0 && f.y <= Math.min(xa, x1)).map((f) => ({ pais, ...(comp ? { componente: comp } : {}), anio: f.y, valor: f.v, unidad: esc === 'indice' ? t(`índice ${E.base} = 100`, `index ${E.base} = 100`) : u, ...(f.crudo != null ? { cifra: f.crudo, unidad_cifra: u } : {}), ...(f.tot ? { total_parcial: f.e === 'parcial' ? t('sí', 'yes') : 'no' } : { estimado: esEst(f) ? t('sí', 'yes') : 'no' }), ...(claseTxt(f) ? { procedencia: claseTxt(f) } : {}), ...(f.blq ? { clase_bloque: f.e, pct_estimado_che: f.pe ?? null } : {}), ...extra }));
  if (m === 'lineas' || m === 'facetas_serie') {
    const isos = paisesVar();
    if (E.p.includes('MUNDO') && MUNDO[E.v] && pc()) NOTAS.push(t('El mundo no se dibuja por habitante: el proyecto no publica una población mundial.', 'World is not drawn per capita: the project publishes no world population.'));
    if (!isos.length) return vacio(t('El mundo no tiene cifra para esta variable', 'World has no figure for this variable'), t('El proyecto solo publica el total mundial del CO2 fósil, el CO2 de usos del suelo y el N2O total. Añade países en ①.', 'The project only publishes world totals for fossil CO2, land-use CO2 and total N2O. Add countries in ①.'));
    let series = isos.map((iso) => ({ id: iso, label: nomP(iso), color: colP(iso), mundo: iso === 'MUNDO', filas: filasPanel(E.v, iso, vy0, vy1) }));
    if (esc === 'indice') series = aIndice(series);
    const sinCifra = series.filter((s) => !s.filas.some((f) => f.v != null && f.y >= x0)).map((s) => s.label);
    if (sinCifra.length) NOTAS.push(t(`Sin cifras en el periodo: ${sinCifra.join(', ')}.`, `No figures in the period: ${sinCifra.join(', ')}.`));
    CSV = series.flatMap((s) => csvFilas(s.label, null, s.filas));
    if (!CSV.length) return vacio(t('Sin cifras para estos países', 'No figures for these countries'), t('Prueba otros países, otra variable u otro periodo.', 'Try other countries, another variable or period.'));
    const log = esc === 'log', ref100 = esc === 'indice', uEje = ref100 ? t(`índice (${E.base} = 100)`, `index (${E.base} = 100)`) : u;
    if (m === 'lineas') {
      const ley = leyenda(series.map((s) => ({ tipo: 'cuad', color: s.color, label: s.label })), LEY_EST_LIN());
      grafLineas(G, { W, H: alto - ley.offsetHeight - 6, series, x0, x1, xa, log, ref100, unidad: uEje, unidadCruda: u, fin: true });
      return;
    }
    // facetas de la variable
    const ley = leyenda([], `<span class="se-ley-u">${uEje}${E.ejes === 'comun' ? ' · ' + t('mismo eje en todos los paneles', 'same axis in every panel') : ' · ' + t('cada panel con su eje', 'each panel with its own axis')}</span>` + LEY_EST_LIN());
    const dom = E.ejes === 'comun' ? dominioLineas(series, x0, x1, log) : null;
    facetas(series.length, alto - ley.offsetHeight - 6, W, (k, cel, w, h) => {
      const s = series[k];
      cel.querySelector('h4').innerHTML = `${sq(s.color)}${s.label}`;
      grafLineas(cel.querySelector('.se-fac-g'), { W: w, H: h, series: [s], x0, x1, xa, log, ref100, unidad: uEje, unidadCruda: u, compacto: true, dom });
    });
    return;
  }
  if (m === 'paises') {
    const isos = paisesSel();
    if (E.p.includes('MUNDO')) NOTAS.push(t('El mundo no se apila con los países (se contaría dos veces).', 'World is not stacked with countries (double counting).'));
    if (!isos.length) return vacio(t('Con países apilados, el mundo no cuenta', 'With stacked countries, world does not count'), t('Añade países en ①.', 'Add countries in ①.'));
    const capas = isos.map((iso) => ({ id: iso, label: nomP(iso), color: colP(iso), filas: filasPanel(E.v, iso, vy0, vy1) }));
    const cuota = esc === 'cuota';
    const pila = calcPila(capas, x0, x1, cuota);
    if (cuota && pila.excl) NOTAS.push(NOTA_NEG(true));
    CSV = capas.flatMap((c, i) => csvFilas(c.label, null, c.filas, {}).map((r) => (cuota ? { ...r, cuota_pct: pila.res[i][r.anio - x0]?.[2] ?? null, ...(pila.fuera[i].has(r.anio - x0) ? { fuera_de_cuota: t('sí: negativa', 'yes: negative') } : {}) } : r)));
    if (!CSV.length) return vacio(t('Sin cifras para estos países', 'No figures for these countries'), '');
    const ley = leyenda(capas.map((c) => ({ color: c.color, label: c.label })), LEY_EST_PILA(false, esTotal(E.v) ? `${t('rayado', 'hatched')}: ${MARCA_TOT.larga}` : undefined));
    grafPila(G, { W, H: alto - ley.offsetHeight - 6, capas, pila, x0, x1, xa, cuota, unidad: u, unidadCruda: u, porPais: true });
    return;
  }
  // componentes apilados de un país, o un panel apilado por país (facetas)
  const c = componentesDe(E.v), cuota = esc === 'cuota';
  if (esBloques() && !c.ids.length) return vacio(t('Ningún bloque marcado', 'No block ticked'), t('Marca al menos un bloque en ②.', 'Tick at least one block in ②.'));
  const isos = m === 'componentes' ? (E.cpais ? [E.cpais] : []) : E.p;
  if (!isos.length) return vacio(t('El mundo no se publica por componentes', 'World is not published by component'), t('Añade países en ①.', 'Add countries in ①.'));
  const datos = isos.map((iso) => {
    if (iso === 'MUNDO') return { iso, label: nomP(iso), aviso: t('El total mundial del proyecto no se publica por componentes.', 'The project world total is not published by component.') };
    const capas = capasComponentes(iso, vy0, vy1);
    if (!capas.length) return { iso, label: nomP(iso), aviso: esBloques() ? t('Sin cifras de los bloques marcados.', 'No figures for the ticked blocks.') : c.tipo === 'co2e' && !tieneCo2e(iso) ? t('Sin desglose por sectores en CO2e para este país.', 'No CO2e sector breakdown for this country.') : t('Sin cifras de los componentes.', 'No component figures.') };
    const total = totalPublicado(iso, vy0, vy1);
    return { iso, label: nomP(iso), capas, total, pila: calcPila(capas, x0, x1, cuota, c.clase === 'ene' ? total : null) };
  });
  if (cuota && datos.some((d) => d.pila?.excl)) NOTAS.push(NOTA_NEG(false));
  const uBq = esBloques() ? ` · ${t('CO2: 1 t = 1 t CO2e', 'CO2: 1 t = 1 t CO2e')}` : '';
  const bloqueDe = (id) => (CAPA_BQ.has(id) ? t(CAPA_BQ.get(id).b.es, CAPA_BQ.get(id).b.en) : null);
  CSV = datos.filter((d) => d.capas).flatMap((d) => [...d.capas.flatMap((k, i) => csvFilas(d.label, k.label, k.filas, esBloques() ? { bloque: bloqueDe(k.id), serie_base: k.id } : {}).map((r) => (cuota ? { ...r, cuota_pct: d.pila.res[i][r.anio - x0]?.[2] ?? null, ...(d.pila.fuera[i].has(r.anio - x0) ? { fuera_de_cuota: t('sí: negativa', 'yes: negative') } : {}) } : r))), ...(d.total ? csvFilas(d.label, d.total.label, d.total.filas) : [])]);
  // leyenda común con todas las capas presentes, en el orden de la pila
  const vistos = new Map();
  datos.forEach((d) => d.capas?.forEach((k) => vistos.set(k.id, k)));
  const orden = c.ids.filter((id) => vistos.has(id)).map((id) => vistos.get(id));
  const conTotal = !cuota && datos.some((d) => d.total);
  if (m === 'componentes') {
    const d = datos[0];
    if (!d.capas) return vacio(d.label, d.aviso);
    const ley = leyenda(itemsLeyenda(orden), `<span class="se-ley-u">${d.label} · ${cuota ? t('% del país', '% of the country') : u}${uBq}</span>` + LEY_EST_PILA(conTotal));
    grafPila(G, { W, H: alto - ley.offsetHeight - 6, capas: d.capas, pila: d.pila, total: d.total, x0, x1, xa, cuota, unidad: u, unidadCruda: u, sinSuma: c.sinSuma, titulo: d.label });
    return;
  }
  const ley = leyenda(itemsLeyenda(orden), `<span class="se-ley-u">${cuota ? t('% de cada país', '% of each country') : u}${E.ejes === 'comun' ? ' · ' + t('mismo eje', 'same axis') : ' · ' + t('eje propio', 'own axis')}${uBq}</span>` + LEY_EST_PILA(conTotal));
  let dom = null;
  if (E.ejes === 'comun') {
    const doms = datos.filter((d) => d.pila).map((d) => dominioPila(d.pila, d.total, cuota)).filter(Boolean);
    if (doms.length) dom = [d3.min(doms, (q) => q[0]), d3.max(doms, (q) => q[1])];
  }
  facetas(datos.length, alto - ley.offsetHeight - 6, W, (k, cel, w, h) => {
    const d = datos[k];
    cel.querySelector('h4').innerHTML = d.iso === 'MUNDO' ? d.label : `${sq(colP(d.iso))}${d.label}`;
    if (!d.capas) { cel.querySelector('.se-fac-g').innerHTML = `<p class="nota se-sin">${d.aviso}</p>`; return; }
    grafPila(cel.querySelector('.se-fac-g'), { W: w, H: h, capas: d.capas, pila: d.pila, total: d.total, x0, x1, xa, cuota, unidad: u, unidadCruda: u, sinSuma: c.sinSuma, compacto: true, dom, titulo: d.label });
  });
}
function facetas(n, Hdisp, W, pintar) {
  const GAP = Math.round(Math.max(10, FS.eje * 0.7));
  const hMin = Math.round(FS.eje * 7 + 56), wMin = Math.round(FS.eje * 13 + 60);
  const g = rejillaFacetas(n, W, Hdisp, GAP, hMin, wMin);
  const caja = document.createElement('div');
  caja.className = 'se-facetas';
  caja.style.gridTemplateColumns = `repeat(${g.c}, minmax(0, 1fr))`;
  caja.style.gap = GAP + 'px';
  G.append(caja);
  if (g.r * (g.h + GAP) - GAP > Hdisp + 2) G.style.height = '';    // no caben ni con el mínimo: la página baja
  for (let k = 0; k < n; k++) {
    const cel = document.createElement('div');
    cel.className = 'se-faceta';
    cel.innerHTML = '<h4></h4><div class="se-fac-g"></div>';
    cel.style.height = Math.floor(g.h) + 'px';
    caja.append(cel);
    const cab = cel.querySelector('h4').offsetHeight;
    pintar(k, cel, Math.floor(cel.clientWidth - 8), Math.floor(g.h - cab - 6));
  }
}

// ───────── mapa, bolas, ranking y tabla ─────────
function valoresAnio(sid = E.v, y = E.a) {
  return indice.map((p) => { const [v, e] = valor(sid, p.iso3, y); return { p, iso: p.iso3, v, e }; }).filter((d) => d.v != null);
}
let GEO = null;
function vistaMapa(bolas, alto) {
  const { fc } = GEO;
  const datos = valoresAnio(), porI = new Map(datos.map((d) => [d.iso, d]));
  const u = unidad(E.v);
  CSV = datos.map((d) => ({ pais: d.p.es, iso3: d.iso, anio: E.a, valor: d.v, unidad: u, [colMarca()]: d.e ? t('sí', 'yes') : 'no' }));
  G.innerHTML = '';
  G.style.height = alto + 'px';
  const fl = FS.ley, W = Math.max(300, G.clientWidth), estrecho = W < 660 + fl * 20;
  const hLey = Math.ceil(estrecho ? fl * 5 : fl * 3);
  // en pantallas estrechas el mapa manda el ancho: la caja se ajusta a su alto y no deja hueco
  const H = estrecho ? Math.min(alto, Math.round((W - 4) / 2.05) + hLey + 30) : alto, Hm = H - hLey;
  G.style.height = H + 'px';
  const proj = d3.geoEqualEarth().fitExtent([[2, 2], [W - 2, Hm - 2]], { type: 'Sphere' }), path = d3.geoPath(proj);
  const svg = d3.select(G).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('class', 'se-svg');
  const tr = defsTrama(svg);
  svg.append('path').attr('d', path({ type: 'Sphere' })).attr('fill', '#d6e7f8').attr('stroke', '#15181e').attr('stroke-width', 1.5);
  const pos = datos.map((d) => d.v).filter((v) => v > 0).sort(d3.ascending);
  const hayNeg = datos.some((d) => d.v < 0);
  const extensiva = SUMABLE(E.v) && !pc();
  const interp = d3.interpolateRgb('#fbe6da', '#9e2f0e');
  const esc = extensiva && pos.length
    ? d3.scaleSequentialLog([Math.max(d3.quantile(pos, 0.03) || pos[0], 1e-9), d3.max(pos)], interp).clamp(true)
    : d3.scaleSequential(d3.extent(datos, (d) => d.v).map((v, i) => v ?? i), interp);
  const textoTip = (d, f) => `<b>${d ? nombre(d.p) : f?.properties?.name || ''}</b> · ${E.a}<br>${d ? `<b class="se-num">${fmt(d.v)}</b> ${u}<br>${marcaTip(d.e)}` : t('sin cifra', 'no figure')}`;
  svg.append('g').selectAll('path').data(GEO.fc.features).join('path').attr('class', 'mapa-pais').attr('d', path)
    .attr('fill', (f) => { if (bolas) return '#f3efe7'; const d = porI.get(f.iso3); if (!d) return '#ece8df'; return d.v > 0 || !extensiva ? esc(d.v) : '#8fb8e3'; })
    .on('mousemove', (ev, f) => tip(textoTip(porI.get(f.iso3), f), ev)).on('mouseleave', () => tip(null))
    .on('click', (ev, f) => f.iso3 && porIso.has(f.iso3) && anadir(f.iso3));
  const lg = svg.append('g').attr('transform', `translate(10,${Hm + 8})`);
  const cs = Math.round(fl * 1.15), ch = Math.round(fl * 0.85), fila = Math.round(fl * 1.35);   // cuadro de la leyenda y alto de fila
  const rot = (g, x, y, txt) => g.append('text').attr('class', 'rotulo se-rot').attr('x', x).attr('y', y).attr('dy', '0.8em').text(txt);
  if (!bolas) {
    svg.append('g').selectAll('path').data(fc.features.filter((f) => porI.get(f.iso3)?.e)).join('path').attr('d', path).attr('fill', `url(#${tr})`).attr('pointer-events', 'none');
    const gid = 'se-gr' + (++trama);
    const grad = svg.append('defs').append('linearGradient').attr('id', gid);
    d3.range(0, 1.01, 0.1).forEach((k) => grad.append('stop').attr('offset', k).attr('stop-color', interp(k)));
    const wg = Math.round(fl * 13);
    lg.append('rect').attr('width', wg).attr('height', ch).attr('fill', `url(#${gid})`).attr('stroke', '#15181e');
    const dom = esc.domain();
    const txt1 = `${fmtEje(dom[0])} – ${fmtEje(dom[dom.length - 1])} ${u}${extensiva ? ' · ' + t('color en escala logarítmica', 'log colour scale') : ''}`;
    rot(lg, 0, ch + 3, txt1);
    const x2 = Math.max(wg, anchoTexto(txt1, fl, 'txt', 500)) + fl * 2;
    const g2 = lg.append('g').attr('transform', estrecho ? `translate(0,${ch + 3 + fila})` : `translate(${Math.round(x2)},0)`);
    g2.append('rect').attr('width', cs).attr('height', ch).attr('fill', '#9e2f0e').attr('stroke', '#15181e');
    g2.append('rect').attr('width', cs).attr('height', ch).attr('fill', `url(#${tr})`);
    const t1 = `${t('rayado', 'hatched')}: ${marcaLey()}`;
    rot(g2, cs + 5, -fl * 0.12, t1);
    const x3 = cs + 5 + anchoTexto(t1, fl, 'txt', 500) + fl * 1.5;
    g2.append('rect').attr('x', x3).attr('width', cs).attr('height', ch).attr('fill', '#ece8df').attr('stroke', '#15181e');
    const t2 = t('sin cifra', 'no figure');
    rot(g2, x3 + cs + 5, -fl * 0.12, t2);
    if (hayNeg && extensiva) {
      const x4 = x3 + cs + 5 + anchoTexto(t2, fl, 'txt', 500) + fl * 1.5;
      g2.append('rect').attr('x', x4).attr('width', cs).attr('height', ch).attr('fill', '#8fb8e3').attr('stroke', '#15181e');
      rot(g2, x4 + cs + 5, -fl * 0.12, t('negativa (sumidero)', 'negative (sink)'));
    }
  } else {
    const cen = new Map(fc.features.filter((f) => f.iso3).map((f) => [f.iso3, proj(d3.geoCentroid(f))]));
    const r = d3.scaleSqrt().domain([0, d3.max(datos, (d) => Math.abs(d.v)) || 1]).range([0, Math.min(W, Hm * 1.9) / 22]);
    svg.append('g').selectAll('circle').data(datos.filter((d) => cen.get(d.iso)).sort((a, b) => Math.abs(b.v) - Math.abs(a.v))).join('circle').attr('class', 'bola')
      .attr('cx', (d) => cen.get(d.iso)[0]).attr('cy', (d) => cen.get(d.iso)[1]).attr('r', (d) => r(Math.abs(d.v)))
      .attr('fill', (d) => (d.e ? '#fff' : d.v < 0 ? '#4b92dc' : '#ee5a24')).attr('fill-opacity', (d) => (d.e ? 0.92 : 0.74))
      .attr('stroke', (d) => (d.v < 0 ? '#2d6ab0' : '#c4421a')).attr('stroke-width', (d) => (E.p.includes(d.iso) ? 2.6 : 1.2))
      .on('mousemove', (ev, d) => tip(textoTip(d), ev)).on('mouseleave', () => tip(null)).on('click', (ev, d) => anadir(d.iso));
    const l1 = `${t('Área de la bola proporcional a la cifra. Bola blanca', 'Bubble area proportional to the figure. White')}: ${marcaLey()}.`;
    const l2 = t('Azul: negativa (sumidero). Borde grueso: país elegido.', 'Blue: negative (sink). Thick border: selected country.');
    if (estrecho) { rot(lg, 0, 0, l1); rot(lg, 0, fila, l2); } else rot(lg, 0, 0, `${l1} ${l2}`);
  }
  // países elegidos, con borde
  svg.append('g').selectAll('path').data(fc.features.filter((f) => E.p.includes(f.iso3))).join('path').attr('d', path)
    .attr('fill', 'none').attr('stroke', '#15181e').attr('stroke-width', 1.6).attr('pointer-events', 'none');
  svg.append('text').attr('x', W - 12).attr('y', Hm - 8).attr('text-anchor', 'end').attr('class', 'se-anio-agua').style('font-size', estrecho ? `${Math.round(fl * 2.8)}px` : null).text(E.a);
}
function vistaRanking(alto) {
  const u = unidad(E.v), fl = FS.ley;
  const nMax = Math.max(8, Math.min(40, Math.floor((alto - fl * 3.5) / (fl * 1.55))));
  const todos = valoresAnio().sort((a, b) => b.v - a.v);
  const datos = todos.slice(0, nMax);
  CSV = todos.map((d, k) => ({ puesto: k + 1, pais: d.p.es, iso3: d.iso, anio: E.a, valor: d.v, unidad: u, [colMarca()]: d.e ? t('sí', 'yes') : 'no' }));
  if (!datos.length) return vacio(t('Sin cifras ese año', 'No figures that year'), t('Mueve el año.', 'Move the year.'));
  G.innerHTML = '';
  G.style.height = alto + 'px';
  const W = Math.max(300, G.clientWidth), H = alto;
  const lab = Math.ceil(Math.min(W * 0.34, d3.max(datos, (d, k) => anchoTexto(`${k + 1}. ${nombre(d.p)}`, fl, 'txt', 700)) + 14));
  const rDer = Math.ceil(d3.max(datos, (d) => anchoTexto(fmt(d.v), fl, 'txt', 500)) + 12);
  const m = { t: 4, r: rDer, b: Math.ceil(FS.eje * 1.3 + 10), l: lab };
  const svg = d3.select(G).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('class', 'se-svg');
  const tr = defsTrama(svg);
  const x = d3.scaleLinear().domain([Math.min(0, d3.min(datos, (d) => d.v)), d3.max(datos, (d) => d.v)]).nice().range([m.l, W - m.r]);
  const y = d3.scaleBand().domain(datos.map((d) => d.iso)).range([m.t, H - m.b - fl * 1.6]).padding(0.18);
  const nTk = Math.max(2, Math.floor((W - lab - m.r) / (FS.eje * 7)));
  svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(nTk).tickSize(-(H - m.t - m.b)).tickFormat(''));
  svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(nTk).tickFormat((v) => fmtEje(v)));
  datos.forEach((d, k) => {
    const yy = y(d.iso), h = y.bandwidth(), x0 = x(Math.min(0, d.v)), w = Math.abs(x(d.v) - x(0));
    const elegido = E.p.includes(d.iso);
    svg.append('rect').attr('x', x0).attr('y', yy).attr('width', w).attr('height', h).attr('fill', elegido ? '#15181e' : '#ee5a24');
    if (d.e) svg.append('rect').attr('x', x0).attr('y', yy).attr('width', w).attr('height', h).attr('fill', `url(#${tr})`);
    svg.append('text').attr('class', 'rk-nombre').attr('x', m.l - 8).attr('y', yy + h / 2).attr('dy', '0.35em').attr('text-anchor', 'end').style('font-weight', elegido ? 700 : 500).text(`${k + 1}. ${nombre(d.p)}`);
    svg.append('text').attr('class', 'rotulo se-rot').attr('x', x(Math.max(0, d.v)) + 5).attr('y', yy + h / 2).attr('dy', '0.35em').text(fmt(d.v));
    svg.append('rect').attr('x', 0).attr('y', yy).attr('width', W).attr('height', h).attr('fill', 'transparent').style('cursor', 'pointer')
      .on('mousemove', (ev) => tip(`<b>${nombre(d.p)}</b> · ${E.a}<br><b class="se-num">${fmt(d.v)}</b> ${u}<br>${marcaTip(d.e)}`, ev))
      .on('mouseleave', () => tip(null)).on('click', () => anadir(d.iso));
  });
  svg.append('text').attr('class', 'rotulo se-rot').attr('x', W - 6).attr('y', H - m.b - 6).attr('text-anchor', 'end').text(`${u} · ${E.a} · ${t('negro: elegido', 'black: selected')} · ${t('rayado', 'hatched')}: ${marcaLey()}`);
}
function vistaTabla(alto) {
  const [y0] = rangoV();
  const u = unidad(E.v);
  const años = [...new Set([...d3.range(Math.ceil(y0 / 25) * 25, E.a, 25), E.a])];
  const filasT = indice.map((p) => ({ p, c: años.map((y) => valor(E.v, p.iso3, y)), sel: E.p.includes(p.iso3) })).filter((r) => r.c.some(([v]) => v != null))
    .sort((a, b) => (b.sel - a.sel) || ((b.c[b.c.length - 1][0] ?? -Infinity) - (a.c[a.c.length - 1][0] ?? -Infinity)));
  CSV = filasT.flatMap((r) => años.map((y, k) => ({ pais: r.p.es, iso3: r.p.iso3, anio: y, valor: r.c[k][0], unidad: u, [colMarca()]: r.c[k][1] ? t('sí', 'yes') : 'no' })).filter((x) => x.valor != null));
  G.style.height = alto + 'px';
  G.innerHTML = `<div class="se-tabla-caja" style="height:${alto - 30}px"><table class="che se-tabla"><thead><tr><th>${t('País', 'Country')}</th>${años.map((y) => `<th class="n">${y}</th>`).join('')}</tr></thead><tbody>
    ${filasT.map((r) => `<tr class="${r.sel ? 'sel' : ''}"><td>${nombre(r.p)}</td>${r.c.map(([v, e]) => `<td class="n ${e ? (esTotal(E.v) ? 'parcial' : 'est') : ''}">${v != null ? fmt(v) : '—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="nota se-tabla-nota">${u}. ${t('Primero los países elegidos.', 'Selected countries first.')} ${esTotal(E.v) ? t('En cursiva azul subrayada: total parcial, falta algún combustible (no se completa con ceros).', 'Italic blue underlined: partial total, some fuel missing (never completed with zeros).') : t('En cursiva y naranja: cifra estimada.', 'Italic orange: estimated figure.')} ${t('Raya: sin cifra (no es un cero).', 'Dash: no figure (not a zero).')}</p>`;
  const caja = G.querySelector('.se-tabla-caja'), nota = G.querySelector('.se-tabla-nota');
  caja.style.height = Math.max(200, alto - nota.offsetHeight - 8) + 'px';   // la nota cabe siempre dentro de la gráfica
}

// ───────── cabecera, botón de metodología y dibujo ─────────
// La fuente y las operaciones ya no van al pie (Juan, 2-dic-2026): viajan en la cabecera del CSV.
const FUENTE = {
  emi: t('CHE, base de emisiones históricas por país, versión de trabajo sin sellar', 'CHE historical emissions by country, unsealed working version'),
  co2e: t('CHE, base de emisiones históricas por país, versión de trabajo sin sellar; el CO2e (potenciales de calentamiento a 100 años del IPCC, AR6) lo publica la propia base', 'CHE historical emissions by country, unsealed working version; CO2e (IPCC AR6 100-year warming potentials) is published by the dataset itself'),
  bloques: t('CHE, base de emisiones históricas por país, versión de trabajo sin sellar: CO2 por combustible y de usos del suelo (Mt CO2 = Mt CO2e) y CH4 y N2O en CO2e (potenciales de calentamiento a 100 años del IPCC, AR6) tal como los publica la propia base, que reúne cifras publicadas (Global Carbon Project, Jones et al. 2025, PRIMAP-hist v2.6.1) y reestimaciones de CHE; la columna «procedencia» o «estimado» dice la clase de cada cifra', 'CHE historical emissions by country, unsealed working version: CO2 by fuel and from land use (Mt CO2 = Mt CO2e) and CH4 and N2O as CO2e (IPCC AR6 100-year warming potentials) as published by the dataset itself, which brings together published figures (Global Carbon Project, Jones et al. 2025, PRIMAP-hist v2.6.1) and CHE re-estimates; the «procedencia» or «estimado» column gives the class of each figure'),
  ene: t('CHE, base histórica de energía fósil, versión sellada de uso interno, en petajulios de poder calorífico inferior', 'CHE historical fossil energy, internally sealed version, in petajoules (net calorific value)'),
  soc: t('PIB e índices de desarrollo humano: versiones de trabajo sin sellar; población: base sellada del proyecto', 'GDP and human development indices: unsealed working versions; population: the project\'s sealed dataset'),
};
const fuenteDe = (sid) => (sid === 'bloques' ? FUENTE.bloques : sid.startsWith('co2e_') ? FUENTE.co2e : FUENTE[CAT.get(sid).b]);
function cabecera() {
  const c = CAT.get(E.v);
  document.getElementById('se-bloque').textContent = { emi: t('emisiones', 'emissions'), ene: t('energía fósil', 'fossil energy'), soc: t('PIB, población e IDH', 'GDP, population and HDI') }[c.b];
  document.getElementById('se-titulo').innerHTML = `<b>${etq(E.v)}</b>${pc() ? ` ${t('por habitante', 'per capita')}` : ''}`;
  const m = modo(), esc = escala();
  const partes = [esc === 'indice' && E.vista === 'tiempo' ? t(`índice, ${E.base} = 100`, `index, ${E.base} = 100`) : esc === 'cuota' ? (m === 'paises' ? t('% de la selección', '% of selection') : t('% del total de cada país', '% of each country total')) : unidad(E.v)];
  if (E.vista === 'tiempo') {
    partes.push(ETQ_MODO()[m]);
    if (m === 'componentes' && E.cpais) partes.push(nombre(porIso.get(E.cpais)));
    if (esc === 'log') partes.push(t('escala logarítmica', 'log scale'));
    partes.push(`${E.desde}–${rangoV()[1]}`);
  } else partes.push(String(E.a));
  document.getElementById('se-sub').textContent = partes.join(' · ');
}
function operaciones() {
  const ops = [], m = modo(), esc = escala(), tiempo = E.vista === 'tiempo';
  if (pc()) ops.push(t('por habitante = cifra del país ÷ población de la base sellada del proyecto, el mismo año', 'per capita = country figure ÷ population from the project\'s sealed dataset, same year'));
  if (tiempo && esc === 'indice') ops.push(t(`índice = cifra ÷ cifra del propio país en ${E.base} × 100`, `index = figure ÷ the country's own ${E.base} figure × 100`));
  if (tiempo && esc === 'cuota') ops.push(m === 'paises' ? t('cuota = cifra del país ÷ suma de las cifras positivas de los países elegidos con cifra ese año × 100; los países con cifra negativa quedan fuera', 'share = country figure ÷ sum of positive figures of the selected countries with a figure that year × 100; countries with a negative figure are left out') : componentesDe(E.v)?.clase === 'ene' ? t('cuota = combustible ÷ total fósil que publica la base ese año × 100 (en un total parcial, sobre los combustibles que tienen cifra)', 'share = fuel ÷ fossil total published by the dataset that year × 100 (for a partial total, over the fuels with a figure)') : t('cuota = cifra de la capa ÷ suma de las capas positivas del país con cifra ese año × 100; las capas negativas (sumideros de usos del suelo) quedan fuera', 'share = layer figure ÷ sum of the country\'s positive layers with a figure that year × 100; negative layers (land-use sinks) are left out'));
  if (tiempo && esc === 'log') ops.push(t('escala logarítmica: ceros y negativos no se dibujan', 'log scale: zeros and negatives are not drawn'));
  if (tiempo && esPila(m) && esc !== 'cuota') {
    if (componentesDe(E.v)?.clase === 'ene' && m !== 'paises') ops.push(t('los combustibles se apilan; la línea negra fina es el total fósil que publica la base, no una suma del visor', 'fuels are stacked; the thin black line is the fossil total published by the dataset, not a sum made by the viewer'));
    else ops.push(t('la altura de la pila es la suma de lo apilado; si un país o componente no tiene cifra ese año, falta en la pila (no se rellena)', 'stack height is the sum of the stacked layers; a country or component without a figure that year is missing from the stack (not filled)'));
  }
  if (esBloques()) ops.push(t(`bloques apilados: ${BLOQUES.filter((b) => E.bq.includes(b.k)).map((b) => b.es).join(', ') || 'ninguno'}; cada capa es una serie de la base, sin sumar entre unidades distintas (el CO2 en Mt es igual en Mt CO2e); la línea del total es el total CO2e de la base y solo se dibuja con todos los bloques`, `stacked blocks: ${BLOQUES.filter((b) => E.bq.includes(b.k)).map((b) => b.en).join(', ') || 'none'}; each layer is a dataset series (CO2 in Mt equals Mt CO2e); the total line is the dataset's CO2e total and is only drawn with every block`));
  if (tiempo && E.p.includes('MUNDO') && MUNDO[E.v] && !pc() && (m === 'lineas' || m === 'facetas_serie')) ops.push(t('mundo = total que publica el proyecto, suma de los países con cifra (la ficha emergente dice cuántos faltan cada año)', 'world = total published by the project, sum of countries with a figure (the tooltip says how many are missing each year)'));
  return ops;
}
// parte de la metodología que explica la variable (metodologia.html?pais=ISO&parte=…)
function parteMetodo(sid) {
  const c = CAT.get(sid);
  if (c.b === 'ene' || sid === 'co2_fosil' || CO2_PARTES.includes(sid)) return 'energia';
  if (sid === 'co2_suelo' || /^(ch4|n2o)_(ganado|agri)$/.test(sid)) return 'afolu';
  if (sid.startsWith('pib_')) return 'pib';
  if (['idh', 'idha', 'idh_pnud', 'vida', 'escuela'].includes(sid)) return 'idh';
  return 'general';
}
function pie() {
  const iso = modo() === 'componentes' && E.cpais ? E.cpais : paisesSel()[0];
  const q = new URLSearchParams();
  if (iso) q.set('pais', iso);
  q.set('parte', parteMetodo(E.v));
  document.getElementById('pie').innerHTML = `<a class="boton se-btn-metodo" href="metodologia.html?${q}">${t('Metodología', 'Methodology')} →</a>`;
}
function altoGrafica() {
  if (innerWidth < 760) return Math.round(Math.max(320, Math.min(innerHeight * 0.66, 560)));
  const graf = document.querySelector('.se-graf');
  const top = graf.getBoundingClientRect().top + scrollY;
  const bajo = document.querySelector('.se-bajo').offsetHeight + 8 + 12;
  return Math.round(Math.max(330, innerHeight - top - bajo - 18));
}
const VISTA_FN = { tiempo: vistaTiempo, mapa: (a) => vistaMapa(false, a), bolas: (a) => vistaMapa(true, a), ranking: vistaRanking, tabla: vistaTabla };
async function prepararDatos() {
  const tareas = [panel(VR()), panel('pob')];
  const c = componentesDe(E.v), m = modo();
  if (esBloques()) tareas.push(panel(BLOQUES_TOTAL));          // «10 mayores» y línea del total
  if (E.vista === 'tiempo' && c && (m === 'componentes' || m === 'facetas_comp')) {
    const isos = (m === 'componentes' ? [E.cpais] : E.p).filter((i) => i && i !== 'MUNDO');
    tareas.push(...c.ids.filter((id) => !id.startsWith('co2e_') && !deFichaPais(id)).map(panel));
    if (c.total) tareas.push(panel(c.total));
    if (c.ids.some(deFichaPais)) tareas.push(...isos.map(fichaPais));
    if (c.ids.some((id) => id.startsWith('co2e_'))) {
      await Promise.all([panel('co2e_total'), panel('co2e_sin_suelo')]);
      tareas.push(...isos.map(fichaCo2e));
    }
  }
  if ((E.vista === 'mapa' || E.vista === 'bolas') && !GEO) tareas.push(geoMundo().then((g) => { GEO = g; }));
  await Promise.all(tareas);
}
let TURNO = 0;
async function dibujar(rapido) {
  const turno = ++TURNO;
  if (!rapido) await prepararDatos();
  if (turno !== TURNO) return;
  NOTAS = [];
  tip(null);
  FS = tamLetra();
  if (!rapido) { cabecera(); pie(); }
  ALTO = altoGrafica();
  VISTA_FN[E.vista](ALTO);
}
function normalizar() {
  const [y0, y1] = rangoV();
  if (!E.desde || E.desde < y0 || E.desde > y1 - 5) E.desde = y0;
  if (!E.base || E.base < y0 || E.base > y1) E.base = Math.max(y0, Math.min(1950, y1));
  if (!E.a || E.a > y1) E.a = y1;
  if (E.a < y0) E.a = y0;
  // el país que se desglosa siempre es uno de los elegidos; sin países, ninguno
  const sel = paisesSel();
  if (!E.cpais || !sel.includes(E.cpais)) E.cpais = sel[0] || null;
}
async function todo(foco) {
  parar(false);
  if (esBloques()) E.vista = 'tiempo';
  pintarVistas();
  await prepararDatos();
  normalizar();
  ponerRegla();
  guardar();
  pintarOpciones(foco);
  await dibujar();
}
async function cambiarVariable() { await panel(VR()); await todo(); }

function descargarCSV() {
  if (!CSV.length) return;
  const cols = [...new Set(CSV.flatMap((r) => Object.keys(r)))];
  const ops = operaciones();
  const cabCSV = [
    `# CHE data · ${etq(E.v)}${pc() ? ' ' + t('por habitante', 'per capita') : ''} · ${document.getElementById('se-sub').textContent}`,
    `# ${t('Fuente', 'Source')}: ${fuenteDe(E.v)}.`,
    `# ${t('Cifras provisionales, sin sello: no publicar ni redistribuir.', 'Provisional, unsealed figures: do not publish or redistribute.')}`,
    `# ${t('estimado = sí: cifra estimada. Un año sin fila es un año sin cifra, no un cero: el visor no rellena ni estima.', 'estimated = yes: estimated figure. A missing year is a year without a figure, not a zero: the viewer neither fills nor estimates.')}`,
    ...(cols.includes('total_parcial') ? [`# ${t('total_parcial = sí: falta algún combustible ese año; el total es el que publica la base y nunca se completa con ceros.', 'total_parcial = yes: some fuel missing that year; the total is the dataset\'s own and is never completed with zeros.')}`] : []),
    ...(ops.length ? [`# ${t('Operaciones de presentación', 'Presentation operations')}: ${ops.join('; ')}.`] : []),
    ...(NOTAS.length ? [`# ${t('Notas', 'Notes')}: ${NOTAS.join(' ')}`] : []),
    `# ${location.href}`,
  ];
  const txt = [...cabCSV, cols.join(','), ...CSV.map((r) => cols.map((c) => (typeof r[c] === 'number' ? +r[c].toPrecision(6) : r[c] == null ? '' : `"${String(r[c]).replace(/"/g, '""')}"`)).join(','))].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
  a.download = `che_${E.v}_${E.vista}${E.vista === 'tiempo' ? '_' + modo() : ''}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

let espera = null, anchoPrevio = innerWidth, altoPrevio = innerHeight;
addEventListener('resize', () => {
  clearTimeout(espera);
  espera = setTimeout(() => {
    if (Math.abs(innerWidth - anchoPrevio) < 8 && Math.abs(innerHeight - altoPrevio) < 8) return;
    anchoPrevio = innerWidth; altoPrevio = innerHeight;
    dibujar(true);
  }, 160);
});

pintarCatalogo();
pintarVistas();
await panel(VR());
await todo();
window.__che = { listo: true, E };
