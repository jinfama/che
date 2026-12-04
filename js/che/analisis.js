// CHE · análisis. Columna de análisis | columna de variables | gráfica con los mandos de tiempo debajo (Juan, 2-dic).
// El visor no estima: lee data/che/panel y data/che/resp tal como los deja la base. Operaciones de presentación, todas
// declaradas al lector en la nota de método de cada análisis: por habitante (÷ población de la base del mismo año),
// cociente de dos series de la base del mismo país y año, cuotas, tasas de crecimiento entre dos años con cifra,
// descomposición LMDI, medianas y coeficientes de correlación. Nunca se interpola, rellena, imputa ni extrapola: un año
// sin cifra se queda sin cifra. Juan, 2-dic-2026: «mejor que salga siempre todo, y que haya opción de elegir señalar
// estimado» → todo se dibuja igual; la casilla «señalar lo estimado» (apagada al abrir) devuelve el hueco, los trazos
// blancos y el rayado. Un total de energía parcial (ene_total_*, bandera 1: algún combustible aún no tiene cifra en la
// base, ni un cero) es una cota mínima: se dibuja punteado y marcado como cota en cocientes y puntos (dividir por él da
// una cota máxima), y queda fuera de medianas, tasas y correlaciones. En las descomposiciones (Kaya, desacoplamiento)
// una cota deformaría el reparto: esos años quedan fuera y el texto lo dice (unidad de datos, 2-dic-2026, hasta que la
// base ponga el cero por regla antes del año de introducción, prevista para su v2.3).
// Juan, 2-dic-2026: «la sección de extraer o quemar quítala»; los textos largos de la columna de opciones, a ventanas
// flotantes («no metas este rollo aquí, mejor en ventana flotante»).
// Juan, 2-dic-2026: «en el tiempo ya está en series» → intensidades; «comparar países … piensa mejor un nombre» →
// relaciones con correlación; desacoplamiento con energía, IDH y mapa por cuadrantes; Kaya con identidad a elegir;
// responsabilidad con mapa y ranking; letra que crece con la pantalla y ejes con el primer y el último año.
// Juan, 2-dic-2026: «y la de recesiones del paper de green growth» → recesiones: la figura 4 de Infante-Amate, Travieso y
// Aguilera (2025, Nat. Commun. 16, 3766) rehecha con las series de CHE (caídas de emisiones con el PIB cayendo o creciendo).
// Juan, 2-dic-2026: «en el paper de World Development hay una figura que combina emisiones con IDH a modo de safe operating
// space … ver qué países han estado ahí o no» → espacio seguro y justo: la figura 8 de Infante-Amate, Travieso y Aguilera
// (2024, World Dev. 184, 106754) con las series de CHE, sus umbrales fijos tal cual y qué países estuvieron dentro y cuándo.
import { arrancar, cargar, avisoProvisional, t, fmt, nombre, sinTildes, desRLE, tip, geoMundo } from './comun.js';
import { COL_DESCR, noAplica, armarListado, piezasFila, estadoTxt, fmtL, cuotaL, uL, HAB_L, REGLA_L, textoDe, lineaDe, fuenteDe } from './resp_listado.js';
// Juan, 3-dic-2026: «en análisis no está lo de What if? … y ahí poner la cita de The history of a +3 °C» → escenarios (CHE-20)
import { RCB_DESDE, METAS, PROBS, RCB, presupuesto, TCRE, T2024, GEC, AR6, AR6_ANIO, CITA_GEC, CITA_FORSTER, CITA_IPCC, CITA_IPCC3, proyectar, acumuladoGt, anioAgota, calentamiento, resolver, resolverNivel, tasaMedia, mejorTramo, poblacionRel, SOLVER } from './escenarios.js';

arrancar('analisis.html');
const indice = await cargar('indice.json');
const porIso = new Map(indice.map((p) => [p.iso3, p]));
await avisoProvisional(document.querySelector('.an-lienzo'));
try { await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]); } catch { /* sin API de fuentes */ }

// ───────── letra: tamaños reales de --fs-eje / --fs-ley y ancho de los textos ─────────
const sonda = document.createElement('span');
sonda.setAttribute('aria-hidden', 'true');
sonda.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;pointer-events:none';
document.body.append(sonda);
let F = { fe: 12, fl: 13 };
function medirLetra() {
  sonda.style.fontSize = 'var(--fs-eje)'; const fe = parseFloat(getComputedStyle(sonda).fontSize) || 12;
  sonda.style.fontSize = 'var(--fs-ley)'; const fl = parseFloat(getComputedStyle(sonda).fontSize) || 13;
  F = { fe, fl };
}
medirLetra();
const FAM = { mono: '"IBM Plex Mono", ui-monospace, Consolas, monospace', txt: '"IBM Plex Sans", system-ui, "Segoe UI", sans-serif', slab: 'Rokkitt, Rockwell, Georgia, serif' };
const ctxTxt = document.createElement('canvas').getContext('2d');
function anchoTxt(s, px, fam = 'mono', peso = 400) {
  ctxTxt.font = `${peso} ${px}px ${FAM[fam]}`;
  const w = ctxTxt.measureText(String(s)).width;
  return fam === 'mono' ? Math.max(w, String(s).length * px * 0.6) : w;
}
function recorta(s, px, max, fam = 'txt', peso = 500) {
  if (anchoTxt(s, px, fam, peso) <= max) return s;
  let r = s; while (r.length > 3 && anchoTxt(`${r}…`, px, fam, peso) > max) r = r.slice(0, -1);
  return `${r}…`;
}

// ───────── datos ─────────
const EST = 1, PARC = 2, MAL = 4, COTA = 8, COTAX = 16, COT = COTA | COTAX, NUL = [null, 0], SINP = [null, PARC], SINM = [null, MAL];
// sin cifra: con la marca PARC si falta porque el total de energía es una cota (solo en las descomposiciones), MAL si el
// consumo no sirve de denominador (para contarlo y decir por qué), sin marca si no hay cifra
const nada = (e) => (e & PARC ? SINP : e & MAL ? SINM : NUL);
// cota: COTA = cota mínima (un total de energía al que le falta algún combustible); COTAX = cota máxima (una cifra
// dividida por ese total). inv() cambia una por otra cuando la energía va en el denominador
const inv = (e) => (e & ~COT) | (e & COTA ? COTAX : 0) | (e & COTAX ? COTA : 0);
// en las descomposiciones una cota deformaría el resultado: ese año sale sin cifra, con la marca PARC para contarlo
const sinCota = (r) => (r[0] != null && r[1] & COT ? SINP : r);
const P = {};
async function panel(sid) {
  if (!(sid in P)) {
    const p = await cargar(`panel/${sid}.json`).catch(() => null);
    P[sid] = p ? { p, idx: new Map(p.iso.map((i, k) => [i, k])), fl: p.f.map((r) => desRLE(r, p.y1 - p.y0 + 1)), parcial: sid.startsWith('ene_total_') } : null;
  }
  return P[sid];
}
const cargarPaneles = (sids) => Promise.all([...new Set(sids)].map(panel));
// [valor, banderas]: bandera 1 de la base = estimado; en los totales de energía, bandera 1 = total parcial, que es una
// cota mínima (sale [v, COTA]: se dibuja marcado; las descomposiciones lo quitan con sinCota)
function val(sid, iso, y) {
  const q = P[sid]; if (!q) return NUL;
  const k = q.idx.get(iso); if (k == null) return NUL;
  const j = y - q.p.y0; if (j < 0 || j >= q.p.v[k].length) return NUL;
  const v = q.p.v[k][j]; if (v == null) return NUL;
  if (q.fl[k][j] === 1) return q.parcial ? [v, COTA] : [v, EST];
  return [v, 0];
}
// primer año en que el total de energía de un país tiene cifra de los tres combustibles (antes, cota mínima)
function primerCompleto(sid, iso) {
  const q = P[sid], k = q?.idx.get(iso); if (k == null) return null;
  const v = q.p.v[k], f = q.fl[k];
  for (let j = 0; j < v.length; j++) if (v[j] != null && f[j] !== 1) return q.p.y0 + j;
  return null;
}
// tramos de años con cota de una serie [{y, v, e}], en texto: «1850–1912, 2024»
function tramosCota(f) {
  const out = [];
  f.forEach((d) => { if (d.v == null || !(d.e & COT)) return; const u = out[out.length - 1]; if (u && u[1] === d.y - 1) u[1] = d.y; else out.push([d.y, d.y]); });
  return out.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(', ');
}
// la cifra tal cual, sin mirar banderas (solo para la comprobación de abajo)
function crudo(sid, iso, y) { const q = P[sid], k = q?.idx.get(iso); if (k == null) return null; const j = y - q.p.y0; return j >= 0 && j < q.p.v[k].length ? q.p.v[k][j] : null; }
// consumo mal condicionado (diagnóstico de extremos de la capataz, 2-dic-2026, Arabia Saudí 1952: 0,75 PJ que son la
// resta de dos cifras de unos 1.700): si el consumo aparente de energía fósil es negativo o menor del 2 % de la
// producción de ese país y año, no sirve de denominador y el cociente por energía no se calcula. Con la producción
// parcial también vale: la producción de verdad es igual o mayor
const consFragil = (i, y, b) => { if (!(b > 0)) return true; const p = crudo('ene_total_prod', i, y); return p != null && b < 0.02 * p; };
const serie = (sid) => (i, y) => val(sid, i, y);

// series de la base que se pueden elegir (rótulo, unidad, tipo)
const BASE = {
  co2_fosil: [t('CO2 fósil', 'Fossil CO2'), 'Mt CO2', 'co2'],
  co2_carbon: [t('CO2 del carbón', 'CO2 from coal'), 'Mt CO2', 'co2'],
  co2_petroleo: [t('CO2 del petróleo', 'CO2 from oil'), 'Mt CO2', 'co2'],
  co2_gas: [t('CO2 del gas', 'CO2 from gas'), 'Mt CO2', 'co2'],
  co2_cemento: [t('CO2 del cemento', 'CO2 from cement'), 'Mt CO2', 'co2'],
  co2_suelo: [t('CO2 de usos del suelo', 'Land-use CO2'), 'Mt CO2', 'co2'],
  co2e_total: [t('GEI con usos del suelo (CO2e)', 'GHG with land use (CO2e)'), 'Mt CO2e', 'gei'],
  co2e_sin_suelo: [t('GEI sin usos del suelo (CO2e)', 'GHG without land use (CO2e)'), 'Mt CO2e', 'gei'],
  ene_total_cons: [t('Energía fósil consumida', 'Fossil energy consumed'), 'PJ', 'ene'],
  ene_total_prod: [t('Energía fósil extraída', 'Fossil energy extracted'), 'PJ', 'ene'],
  ene_carbon_cons: [t('Consumo de carbón', 'Coal consumption'), 'PJ', 'ene'],
  ene_petroleo_cons: [t('Consumo de petróleo', 'Oil consumption'), 'PJ', 'ene'],
  ene_gas_cons: [t('Consumo de gas', 'Gas consumption'), 'PJ', 'ene'],
  ene_carbon_prod: [t('Extracción de carbón', 'Coal extraction'), 'PJ', 'ene'],
  ene_petroleo_prod: [t('Extracción de petróleo', 'Oil extraction'), 'PJ', 'ene'],
  ene_gas_prod: [t('Extracción de gas', 'Gas extraction'), 'PJ', 'ene'],
  pib_total: [t('PIB total', 'Total GDP'), 'int$ 2011', 'pib'],
  pib_pc: [t('PIB por habitante', 'GDP per person'), 'int$ 2011', 'pib'],
  pob: [t('Población', 'Population'), t('personas', 'people'), 'pob'],
  idh: [t('IDH (CHE)', 'HDI (CHE)'), '0–1', 'idx'],
  idh_pnud: [t('IDH del PNUD (desde 1990)', 'UNDP HDI (from 1990)'), '0–1', 'idx'],
  vida: [t('Esperanza de vida', 'Life expectancy'), t('años', 'years'), 'idx'],
  escuela: [t('Años de escolarización', 'Years of schooling'), t('años', 'years'), 'idx'],
};
// CO2 de los combustibles, sin antorchas ni cemento (coordinación, 2-dic-2026): la base lo entregará como
// panel/co2_combustion.json (carbón + petróleo + gas + otros fósiles, Mt CO2). El visor nunca suma combustibles.
// Cuando el fichero exista, CO2_COMB = 'co2_combustion' lo pone de numerador por defecto del cociente por energía y
// lo ofrece por habitante; mientras tanto (null) se usa el CO2 fósil con una nota sobre las antorchas. Va en una
// constante porque preguntar por un fichero que aún no existe deja un error 404 en la consola en cada carga.
const CO2_COMB = 'co2_combustion';
if (CO2_COMB) BASE[CO2_COMB] = [t('CO2 de los combustibles, sin antorchas ni cemento', 'CO2 from fuels, without flaring or cement'), 'Mt CO2', 'co2'];
const CO2_ENE = CO2_COMB || 'co2_fosil';
// notas de una línea (coordinación, 2-dic-2026, sobre el diagnóstico de extremos de la capataz)
const NOTA_ANTORCHA = t('El CO2 fósil incluye las antorchas y el cemento, que no están en la energía consumida: en los países con mucha antorcha (Brunéi, Emiratos, Nigeria, Congo, Gabón, Catar) el cociente sale muy alto.', 'Fossil CO2 includes flaring and cement, which are not in energy consumed: in countries with much flaring (Brunei, Emirates, Nigeria, Congo, Gabon, Qatar) the ratio is very high.');
const NOTA_SGP = t('Singapur: su consumo de petróleo incluye la materia prima de la petroquímica (uso no energético), que no se quema; sus cocientes con la energía salen deformados.', 'Singapore: its oil consumption includes petrochemical feedstock (non-energy use), which is not burnt; its ratios to energy are distorted.');
const NOTA_SUELO = t('GEI sin usos del suelo por defecto: el flujo neto del suelo oscila mucho de un año a otro (Níger 1980, Lituania 2000).', 'GHG without land use by default: the net land flux swings a lot from year to year (Niger 1980, Lithuania 2000).');
const NOTA_2024 = t('2024 está incompleto en la base (faltan cifras de algunos combustibles): donde falta alguno, la energía de ese año es una cota mínima. ', '2024 is incomplete in the dataset (some fuels lack figures): where one is missing, that year\'s energy is a lower bound. ');
const NOTA_2024F = t('2024 está incompleto en la base (faltan cifras de algunos combustibles): donde falta alguno, la energía de ese año es solo una cota mínima y no se descompone. ', '2024 is incomplete in the dataset (some fuels lack figures): where one is missing, that year\'s energy is only a lower bound and is not decomposed. ');
// cota: textos de una línea (leyenda, ficha emergente) y el de la ventana de cada análisis
const COTA_TXT = {
  min: t('cota mínima: algún combustible aún no tiene cifra en la base', 'lower bound: some fuel has no figure yet in the dataset'),
  max: t('cota máxima: dividido por una energía a la que le falta algún combustible', 'upper bound: divided by an energy total that lacks some fuel'),
};
const COTA_LARGO = t('Si algún combustible aún no tiene cifra en la base para un país y año (ni siquiera un cero: el gas en España antes de 1913, el petróleo antes de 1879, el gas en India antes de 1957), el total de energía fósil es la suma de los que sí la tienen: una <b>cota mínima</b>, porque la energía de verdad es igual o mayor. Se dibuja punteada y se marca; dividida por ella, una cifra es una <b>cota máxima</b>. La base pondrá el cero por regla antes del año de introducción de cada combustible.',
  'If some fuel has no figure yet in the dataset for a country and year (not even a zero: gas in Spain before 1913, oil before 1879, gas in India before 1957), the fossil energy total is the sum of those that do: a <b>lower bound</b>, since true energy is equal or higher. It is drawn dotted and flagged; a figure divided by it is an <b>upper bound</b>. The dataset will set a zero by rule before each fuel\'s year of introduction.');
const esGEI = (sid) => sid === 'co2e_total' || sid === 'co2e_sin_suelo';
const nota1 = (txt) => `<span class="nota aviso-parc">${txt}</span>`;
const DEN = {
  nada: t('nada (la serie tal cual)', 'nothing (the series as it is)'),
  pob: t('población', 'population'),
  pib: t('PIB', 'GDP'),
  ene_total_cons: t('energía fósil consumida', 'fossil energy consumed'),
  ene_carbon_cons: t('consumo de carbón', 'coal consumption'),
  ene_petroleo_cons: t('consumo de petróleo', 'oil consumption'),
  ene_gas_cons: t('consumo de gas', 'gas consumption'),
  idh: t('población × IDH', 'population × HDI'),
  vida: t('población × esperanza de vida', 'population × life expectancy'),
};
// cociente de dos series de la base del mismo país y año. Por unidad de PIB = cifra por habitante ÷ PIB por habitante
// (las dos con la población de la base del mismo año): así la intensidad es la misma que usa la descomposición de Kaya.
function cociente(n, d) {
  const [nes, u0, k] = BASE[n], gas = k === 'gei' ? 'CO2e' : 'CO2', fn = serie(n);
  const pc = k === 'ene' ? 'GJ' : `t ${gas}`;
  const porHab = (i, y) => { const [a, ea] = fn(i, y); if (a == null) return nada(ea); const [p, ep] = val('pob', i, y); return p > 0 ? [a * 1e6 / p, ea | ep] : nada(ep); };
  const entre = (sid, mult) => (i, y) => { const [a, ea] = porHab(i, y); if (a == null) return nada(ea); const [b, eb] = val(sid, i, y); return b > 0 ? [a / b * mult, ea | eb] : nada(eb); };
  const r = { n, d, invalido: n === d };
  if (d === 'nada') return { ...r, es: nes, u: u0, need: [n], f: fn, op: '' };
  if (d === 'pob') return { ...r, es: `${nes} ${t('por habitante', 'per person')}`, u: `${pc} ${t('por hab.', 'per person')}`, need: [n, 'pob'], f: porHab, op: t('÷ población del mismo año', '÷ population of the same year') };
  if (d === 'pib') return { ...r, es: `${nes} ${t('por unidad de PIB', 'per unit of GDP')}`, u: `${k === 'ene' ? 'MJ' : `kg ${gas}`} ${t('por int$ 2011', 'per int$ 2011')}`, need: [n, 'pob', 'pib_pc'], f: entre('pib_pc', 1e3), op: t('por habitante ÷ PIB por habitante', 'per person ÷ GDP per person') };
  if (d === 'idh') return { ...r, es: `${nes} ${t('por habitante y unidad de IDH', 'per person per unit of HDI')}`, u: `${pc} ${t('por hab. ÷ IDH', 'per person ÷ HDI')}`, need: [n, 'pob', 'idh'], f: entre('idh', 1), op: t('por habitante ÷ IDH (CHE)', 'per person ÷ HDI (CHE)') };
  if (d === 'vida') return { ...r, es: `${nes} ${t('por habitante y año de esperanza de vida', 'per person per year of life expectancy')}`, u: `${k === 'ene' ? 'MJ' : `kg ${gas}`} ${t('por hab. y año de vida', 'per person per year of life')}`, need: [n, 'pob', 'vida'], f: entre('vida', 1e3), op: t('por habitante ÷ esperanza de vida', 'per person ÷ life expectancy') };
  // energía en el denominador: Mt / PJ = 1000 t/TJ; con el consumo total, sin cociente si el consumo es frágil
  const fd = serie(d), mult = k === 'ene' ? 1 : 1e3, tot = d === 'ene_total_cons';
  return { ...r, es: k === 'ene' ? `${nes} ÷ ${DEN[d]}` : `${nes} ${t('por unidad de', 'per unit of')} ${DEN[d]}`, u: k === 'ene' ? t('cociente', 'ratio') : `t ${gas} ${t('por TJ', 'per TJ')}`, need: tot ? [n, d, 'ene_total_prod'] : [n, d],
    f: (i, y) => { const [a, ea] = fn(i, y); if (a == null) return nada(ea); const [b, eb] = fd(i, y); if (b == null) return nada(eb); if (tot && consFragil(i, y, b)) return SINM; return b > 0 ? [a / b * mult, ea | inv(eb)] : NUL; }, op: `÷ ${DEN[d]} ${t('del mismo año', 'of the same year')}` };
}
// intensidades (Juan, 2-dic-2026: «mejor poner relaciones de emisiones, energía, y que se elija abajo lo predispuesto»):
// paso 1, qué se relaciona; paso 2, por qué; debajo, los cocientes de siempre como atajos
// GEI sin usos del suelo por defecto; con ellos, a elegir (el flujo neto del suelo oscila mucho)
const I_NUM = [
  [t('Emisiones', 'Emissions'), [['co2_fosil', t('CO2 fósil', 'fossil CO2')], ...(CO2_COMB ? [[CO2_COMB, t('CO2 de los combustibles', 'CO2 from fuels')]] : []), ['co2e_sin_suelo', t('GEI', 'GHG')], ['co2e_total', t('GEI con usos del suelo', 'GHG with land use')]]],
  [t('Energía fósil', 'Fossil energy'), [['ene_total_cons', t('consumida', 'consumed')], ['ene_total_prod', t('extraída', 'extracted')]]],
];
const I_NUMS = I_NUM.flatMap(([, ops]) => ops.map(([k]) => k));
const I_DEN = [['pob', t('habitante', 'person')], ['pib', t('PIB', 'GDP')], ['ene_total_cons', t('energía', 'energy')], ['idh', t('IDH', 'HDI')]];
const esEne = (sid) => BASE[sid]?.[2] === 'ene';
const ATAJOS = [
  ['co2_fosil', 'pob', t('CO2 por habitante', 'CO2 per person')],
  ['co2_fosil', 'pib', t('intensidad de carbono de la economía', 'carbon intensity of the economy')],
  ['ene_total_cons', 'pib', t('intensidad energética', 'energy intensity')],
  [CO2_ENE, 'ene_total_cons', t('carbono de la energía', 'carbon intensity of energy')],
  ['ene_total_cons', 'pob', t('energía por habitante', 'energy per person')],
  ['co2e_sin_suelo', 'pob', t('GEI por habitante', 'GHG per person')],
  ['co2_fosil', 'idh', t('carbono del bienestar', 'carbon intensity of wellbeing')],
];
// enlaces viejos con otros numeradores o denominadores: al más cercano de los que quedan
const NUM_VIEJO = { co2_suelo: 'co2e_total', ene_carbon_cons: 'ene_total_cons', ene_petroleo_cons: 'ene_total_cons', ene_gas_cons: 'ene_total_cons', ene_carbon_prod: 'ene_total_prod', ene_petroleo_prod: 'ene_total_prod', ene_gas_prod: 'ene_total_prod' };
const DEN_VIEJO = { nada: 'pob', vida: 'idh', ene_carbon_cons: 'ene_total_cons', ene_petroleo_cons: 'ene_total_cons', ene_gas_cons: 'ene_total_cons' };

// variables de los ejes en «relaciones»
const VARS = {};
const vBase = (k, sid, g, div = 1, u) => {
  VARS[k] = { es: BASE[sid][0], u: u || BASE[sid][1], need: [sid], g, f: div === 1 ? serie(sid) : (i, y) => { const [v, e] = val(sid, i, y); return v == null ? nada(e) : [v / div, e]; } };
};
const vCoc = (k, n, d, g) => { const C = cociente(n, d); VARS[k] = { es: C.es, u: C.u, need: C.need, g, f: C.f }; };
vBase('pib_pc', 'pib_pc', 'eco'); vBase('pib_total', 'pib_total', 'eco', 1e9, t('mil M int$ 2011', 'bn int$ 2011')); vBase('pob', 'pob', 'eco', 1e6, t('millones', 'million'));
vBase('idh', 'idh', 'eco'); vBase('idh_pnud', 'idh_pnud', 'eco'); vBase('vida', 'vida', 'eco'); vBase('escuela', 'escuela', 'eco');
// GEI: sin usos del suelo por defecto («gei», «gei_pc»); con ellos, aparte
vBase('co2_fosil', 'co2_fosil', 'emi'); vCoc('co2_fosil_pc', 'co2_fosil', 'pob', 'emi'); if (CO2_COMB) vCoc('co2_comb_pc', CO2_COMB, 'pob', 'emi');
vBase('gei', 'co2e_sin_suelo', 'emi'); vCoc('gei_pc', 'co2e_sin_suelo', 'pob', 'emi'); vBase('gei_suelo', 'co2e_total', 'emi'); vCoc('gei_suelo_pc', 'co2e_total', 'pob', 'emi'); vBase('co2_suelo', 'co2_suelo', 'emi');
vBase('ene', 'ene_total_cons', 'ene'); vCoc('ene_pc', 'ene_total_cons', 'pob', 'ene'); vCoc('ene_prod_pc', 'ene_total_prod', 'pob', 'ene');
[['carbon'], ['petroleo'], ['gas']].forEach(([c]) => { vCoc(`cons_${c}_pc`, `ene_${c}_cons`, 'pob', 'ene'); vCoc(`prod_${c}_pc`, `ene_${c}_prod`, 'pob', 'ene'); });
vCoc('intensidad', 'co2_fosil', 'pib', 'int'); vCoc('ene_pib', 'ene_total_cons', 'pib', 'int'); vCoc('co2_ene', CO2_ENE, 'ene_total_cons', 'int'); vCoc('gei_pib', 'co2e_sin_suelo', 'pib', 'int'); vCoc('co2_idh', 'co2_fosil', 'idh', 'int');
const GRUPOS = [['eco', t('Economía, población y bienestar', 'Economy, population and wellbeing')], ['emi', t('Emisiones', 'Emissions')], ['ene', t('Energía fósil', 'Fossil energy')], ['int', t('Intensidades', 'Intensities')]];
const vl = (k) => VARS[k].es;
const selVars = (id, sel) => `<select class="eje-sel" id="${id}">${GRUPOS.map(([g, l]) => `<optgroup label="${l}">${Object.keys(VARS).filter((k) => VARS[k].g === g).map((k) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${vl(k)}</option>`).join('')}</optgroup>`).join('')}</select>`;

// desacoplamiento: actividad o bienestar frente a presión
const ACT = {
  pib_total: { es: t('PIB total', 'total GDP'), art: t('el PIB', 'GDP') },
  pib_pc: { es: t('PIB por habitante', 'GDP per person'), art: t('el PIB por habitante', 'GDP per person') },
  idh: { es: t('IDH (CHE)', 'HDI (CHE)'), art: t('el IDH', 'HDI') },
  idh_pnud: { es: t('IDH del PNUD', 'UNDP HDI'), art: t('el IDH del PNUD', 'UNDP HDI') },
};
const PRES = {
  co2_fosil: { es: t('CO2 fósil', 'fossil CO2'), art: t('el CO2 fósil', 'fossil CO2') },
  co2e_sin_suelo: { es: t('GEI sin usos del suelo (CO2e)', 'GHG without land use (CO2e)'), art: t('los GEI', 'GHG') },
  co2e_total: { es: t('GEI con usos del suelo (CO2e)', 'GHG with land use (CO2e)'), art: t('los GEI con usos del suelo', 'GHG with land use') },
  ene_total_cons: { es: t('energía fósil consumida', 'fossil energy consumed'), art: t('la energía fósil consumida', 'fossil energy use') },
  ene_total_prod: { es: t('energía fósil extraída', 'fossil energy extracted'), art: t('la energía fósil extraída', 'fossil energy extraction') },
};
const CLASES = {
  abs: { col: '#2d6ab0', zona: '#d6e7f8', es: t('Desacoplamiento absoluto', 'Absolute decoupling'), exp: t('la actividad crece y la presión baja', 'activity grows and pressure falls') },
  rel: { col: '#8fbbe8', zona: '#edf4fb', es: t('Desacoplamiento relativo', 'Relative decoupling'), exp: t('las dos crecen, la presión más despacio', 'both grow, pressure more slowly') },
  aco: { col: '#ee5a24', zona: '#fdece4', es: t('Acoplamiento', 'Coupling'), exp: t('la presión crece al ritmo de la actividad o más deprisa', 'pressure grows as fast as activity or faster') },
  rbaj: { col: '#e3a92f', zona: '#fbf3df', es: t('Retroceso con menos presión', 'Decline, less pressure'), exp: t('la actividad cae y la presión también', 'activity falls and so does pressure') },
  rsub: { col: '#7a2a10', zona: '#f3e5de', es: t('Retroceso con más presión', 'Decline, more pressure'), exp: t('la actividad cae y la presión sube', 'activity falls while pressure rises') },
};
const clase = (ga, gp) => (ga > 0 ? (gp < 0 ? 'abs' : gp < ga ? 'rel' : 'aco') : gp < 0 ? 'rbaj' : 'rsub');
const listaClases = () => `<ul class="clases">${Object.values(CLASES).map((c) => `<li><i style="background:${c.col}"></i><span><b>${c.es}</b>: ${c.exp}.</span></li>`).join('')}</ul>`;
const SIN = '#e4e0d6';

// Kaya: identidades (el producto de los factores es exactamente el total)
const q2 = (a, b, mult = 1) => (i, y) => { const [x, ex] = val(a, i, y), [p, ep] = val(b, i, y); return x != null && p > 0 ? [x / p * mult, ex | ep] : nada(ex | ep); };
const q3 = (a, b, c) => (i, y) => { const [x, ex] = val(a, i, y), [p, ep] = val(b, i, y), [g, eg] = val(c, i, y); return x != null && p > 0 && g > 0 ? [x / p / g, ex | ep | eg] : nada(ex | ep | eg); };
const FAC = {
  pob: { es: t('población', 'population'), c: 'P', col: '#4b92dc', f: serie('pob') },
  renta: { es: t('PIB por habitante', 'GDP per person'), c: 'PIB/P', col: '#ee5a24', f: serie('pib_pc') },
  idh: { es: t('IDH (CHE)', 'HDI (CHE)'), c: t('IDH', 'HDI'), col: '#8c7aa8', f: serie('idh') },
  ei: { es: t('energía por unidad de PIB', 'energy per unit of GDP'), c: 'E/PIB', col: '#6f8f3a', f: q3('ene_total_cons', 'pob', 'pib_pc') },
  // CO2/E: sin factor si el consumo es frágil (negativo o menor del 2 % de la producción), como en intensidades
  ci: { es: t('CO2 por unidad de energía', 'CO2 per unit of energy'), c: 'CO2/E', col: '#e3a92f', f: (i, y) => { const [x, ex] = val('co2_fosil', i, y), [b, eb] = val('ene_total_cons', i, y); if (x == null || b == null) return nada(ex | eb); return consFragil(i, y, b) ? SINM : [x / b, ex | inv(eb)]; } },
  cg: { es: t('CO2 por unidad de PIB', 'CO2 per unit of GDP'), c: 'CO2/PIB', col: '#6f8f3a', f: q3('co2_fosil', 'pob', 'pib_pc') },
  cb: { es: t('CO2 por habitante y unidad de IDH', 'CO2 per person per unit of HDI'), c: t('CO2/(P·IDH)', 'CO2/(P·HDI)'), col: '#6f8f3a', f: q3('co2_fosil', 'pob', 'idh') },
};
// Kaya: un factor con la energía como cota (algún combustible aún sin cifra en la base) repartiría mal el cambio entre
// factores; ese año queda fuera (marca PARC, que se cuenta y se dice)
Object.values(FAC).forEach((F0) => { const f = F0.f; F0.f = (i, y) => sinCota(f(i, y)); });
const IDENT = {
  kaya4: { tot: 'co2_fosil', u: 'Mt CO2', fac: ['pob', 'renta', 'ei', 'ci'], need: ['co2_fosil', 'ene_total_cons', 'ene_total_prod', 'pob', 'pib_pc'], formula: t('CO2 = P × PIB/P × E/PIB × CO2/E', 'CO2 = P × GDP/P × E/GDP × CO2/E'), nom: t('clásica de Kaya', 'classic Kaya'), art: t('el CO2 fósil', 'fossil CO2') },
  kaya3: { tot: 'co2_fosil', u: 'Mt CO2', fac: ['pob', 'renta', 'cg'], need: ['co2_fosil', 'pob', 'pib_pc'], formula: t('CO2 = P × PIB/P × CO2/PIB', 'CO2 = P × GDP/P × CO2/GDP'), nom: t('sin energía (más años y países)', 'without energy (more years and countries)'), art: t('el CO2 fósil', 'fossil CO2') },
  energia: { tot: 'ene_total_cons', u: 'PJ', fac: ['pob', 'renta', 'ei'], need: ['ene_total_cons', 'pob', 'pib_pc'], formula: t('E = P × PIB/P × E/PIB', 'E = P × GDP/P × E/GDP'), nom: t('de la energía fósil', 'of fossil energy'), art: t('la energía fósil consumida', 'fossil energy use') },
  bienestar: { tot: 'co2_fosil', u: 'Mt CO2', fac: ['pob', 'idh', 'cb'], need: ['co2_fosil', 'pob', 'idh'], formula: t('CO2 = P × IDH × CO2/(P·IDH)', 'CO2 = P × HDI × CO2/(P·HDI)'), nom: t('con bienestar (IDH en lugar de renta)', 'with wellbeing (HDI instead of income)'), art: t('el CO2 fósil', 'fossil CO2') },
};
for (const I of Object.values(IDENT)) I.facNom = I.fac.map((k) => FAC[k].es);
const REGS = [...new Set(indice.map((p) => p.regm).filter(Boolean))].sort();
const PAL = ['#15181e', '#4b92dc', '#ee5a24', '#e3a92f', '#6f8f3a', '#a0572f', '#8c7aa8', '#2d6ab0', '#9a948a'];
const colReg = (r) => PAL[REGS.indexOf(r) % PAL.length] || '#9a948a';
const PAL_SEQ = ['#fde3d6', '#f8b796', '#f28a5c', '#ee5a24', '#c4421a', '#7f2a0f'];

// recesiones (figura 4 del artículo de green growth): emisiones y PIB que se pueden elegir, colores y crisis
const REC_EMI = {
  // cifras publicadas en el artículo (1820–2022, PIB total, todos los países): parte de la caída en recesión, parte de
  // esa caída en las cinco crisis y parte de los casos de caída que fueron en recesión
  co2_fosil: { corto: t('CO2 fósil', 'fossil CO2'), nom: t('las emisiones de CO2 fósil', 'fossil CO2 emissions'), u: 'Mt CO2', ref: 60, refC: 67, refN: 28 },
  co2e_total: { corto: t('todos los gases (CO2e)', 'all gases (CO2e)'), nom: t('las emisiones de todos los gases', 'emissions of all gases'), u: 'Mt CO2e', ref: 40, refC: null, refN: null },
};
const REC_PIB = {
  pib_total: { corto: t('PIB total', 'total GDP'), art: t('el PIB total', 'total GDP'), cae: t('en recesión: cae el PIB total', 'in recession: total GDP falls'), sube: t('creciendo: sube el PIB total', 'with growth: total GDP rises') },
  pib_pc: { corto: t('PIB por habitante', 'GDP per person'), art: t('el PIB por habitante', 'GDP per person'), cae: t('en recesión: cae el PIB por habitante', 'in recession: GDP per person falls'), sube: t('creciendo: sube el PIB por habitante', 'with growth: GDP per person rises') },
};
const REC_COL = { rec: '#15181e', cre: CLASES.abs.col };
// las cinco crisis mundiales con las ventanas de años del código publicado del artículo (Zenodo 13944279, figures.R,
// «Patterns_Recessions»); cada caída cuenta en el segundo año (la de 1929 a 1930, en 1930)
const CRISIS = [
  { k: 'guerras', es: t('guerras mundiales', 'world wars'), col: '#ee5a24', tramos: [[1914, 1921, t('I GM', 'WWI')], [1939, 1949, t('II GM', 'WWII')]] },
  { k: 'c1929', es: t('crisis de 1929', '1929 crisis'), col: '#e3a92f', tramos: [[1929, 1935, '1929']] },
  { k: 'petroleo', es: t('crisis del petróleo', 'oil crises'), col: '#6f8f3a', tramos: [[1973, 1975, t('petróleo', 'oil')], [1980, 1983, '']] },
  { k: 'c2008', es: t('crisis de 2008', '2008 crisis'), col: '#8c7aa8', tramos: [[2008, 2015, '2008']] },
  { k: 'covid', es: 'covid', col: '#a0572f', tramos: [[2020, 2021, 'covid']] },
];
const OTRAS = { k: 'otras', es: t('otras recesiones', 'other recessions'), col: REC_COL.rec, tramos: [] };
const crisisDe = (y) => CRISIS.find((c) => c.tramos.some(([a, b]) => y >= a && y <= b)) || OTRAS;

// espacio seguro y justo (figura 8 del artículo de World Development): umbrales fijos tal como los imprime el artículo
// (p. 5; figura 8, p. 10). Bienestar: IDH aumentado sin renta de Prados > 0,69 (media de los países occidentales desde
// 2000). Emisiones de todos los gases con usos del suelo: 3,5 t CO2e por habitante y año (el presupuesto de 1,5 °C con un
// 50 % de probabilidad de 1850 a 2050 entre la población de esos años) y 0,4 t (lo que queda de hoy a 2050). El visor no
// los recalcula (codigos.json > calculos_del_visor): compara con ellos y cuenta países.
const SOS = { lim: { hist: 3.5, hoy: 0.4 } };
// La franja año a año (Juan, CHE-58 A, 3-dic-2026): lo que queda del presupuesto cada año repartido entre quienes viven de
// ese año a 2050. La publica la base de emisiones (franja_espacio_long, reparto principal) y el visor la copia tal cual
// (data/che/franja_espacio.json): CO2 total y CO2e, bordes de 1,5 °C con 67 % y con 50 % y la línea de 2 °C con 67 %.
const BANDA_DIN = await cargar('franja_espacio.json').catch(() => null);
// cifras de la nota tal como las calcula la base (diccionario de la franja, clase «cifra»); el visor no las escribe a mano
const CIF_FR = (id, d = 1) => { const v = BANDA_DIN?.dicc?.cifra?.[id]?.v; return v == null ? '—' : fmt(v, d); };
const ES_A0 = 1870, ES_A1 = 2023;
const ES_EMI = {
  // el límite del artículo se rotula en CO2e, pero sale con la historia de CO2: con las series de CHE, 3,8 t con CO2 y 4,9 t
  // con CO2e (la unidad de datos, 3-dic-2026, CHE-58); por eso la franja fija va con el CO2 total y no con todos los gases.
  // La franja año a año tiene cesta propia en las dos medidas (din): el CO2 total y el CO2e; agr: la media mundial por
  // habitante de los agregados de la base que se dibuja con ella
  co2: { sid: 'blq_co2_total', corto: t('CO2 total (fósil, cemento y usos del suelo), con el que sale el límite del artículo', 'total CO2 (fossil, cement and land use), the basis of the paper\'s limit'), eje: t('CO2 total', 'Total CO2'), u: 't CO2', franja: true, din: 'co2_total', agr: 'co2_fosil_suelo' },
  gei: { sid: 'co2e_total', corto: t('todos los gases con usos del suelo (CO2e)', 'all gases with land use (CO2e)'), eje: t('Todos los gases con usos del suelo', 'All gases with land use'), u: 't CO2e', franja: false, din: 'co2e', agr: 'gei_co2e' },
  fosil: { sid: 'co2_fosil', corto: t('CO2 fósil', 'fossil CO2'), eje: t('CO2 fósil', 'Fossil CO2'), u: 't CO2', franja: false, din: null },
};
// límites que valen con cada medida: los fijos del artículo solo con el CO2 total; el de año a año, con la cesta de la base
const limOk = (M) => [...(M.franja ? ['hist', 'hoy'] : []), ...(M.din && BANDA_DIN?.cestas?.[M.din] ? ['din'] : [])];
// el límite que manda: el elegido si vale con esta medida; si solo vale uno (todos los gases: año a año), ese
const limK = () => { const ok = limOk(ES_EMI[E.eem]); return ok.includes(E.elim) ? E.elim : ok.length === 1 ? ok[0] : null; };
// un borde de la franja año a año (t por habitante), copiado de la base; null si ese año no tiene cifra
function bordeDin(borde, y, cesta = ES_EMI[E.eem].din) {
  const b = BANDA_DIN?.cestas?.[cesta]?.bordes?.[borde], j = y - (BANDA_DIN?.y0 ?? 0);
  return b && j >= 0 && j < b.v.length ? b.v[j] : null;
}
const UMB_IDH = (await cargar('codigos.json').catch(() => ({}))).umbral_bienestar || null;
const ES_BIEN = {
  idha_sr: { sid: 'idha_sr', corto: t('IDH aumentado sin renta (Prados), como el artículo', 'augmented HDI without income (Prados), as in the paper'), eje: t('IDH aumentado sin renta (Prados)', 'Augmented HDI without income (Prados)'), umbral: 0.69 },
  // umbral del IDH (CHE): el que da la base del IDH con la regla del artículo (codigos.json > umbral_bienestar)
  idh: { sid: 'idh', corto: t('IDH (CHE)', 'HDI (CHE)'), eje: t('IDH (CHE)', 'HDI (CHE)'), umbral: UMB_IDH?.idh ?? null },
};
const ES_LIM = { hist: t('3,5 t: de 1850 a 2050', '3.5 t: 1850 to 2050'), hoy: t('0,4 t: de hoy a 2050', '0.4 t: today to 2050'), din: BANDA_DIN ? t('año a año: lo que queda cada año hasta 2050', 'year by year: what remains each year to 2050') : t('año a año (en preparación)', 'year by year (in preparation)') };
const ZONAS = {
  dentro: { col: '#2f8a4e', es: t('Dentro de la franja', 'Inside the band') },
  justo: { col: '#ee5a24', es: t('Bienestar alto, emisiones por encima', 'High wellbeing, emissions above') },
  seguro: { col: '#4b92dc', es: t('Emisiones dentro, bienestar bajo', 'Emissions within, low wellbeing') },
  fuera: { col: '#8a8f98', es: t('Bienestar bajo, emisiones por encima', 'Low wellbeing, emissions above') },
  arriba: { col: '#8c7aa8', es: t('Bienestar por encima del umbral', 'Wellbeing above the threshold') },
  abajo: { col: '#d3ccbf', es: t('Bienestar por debajo del umbral', 'Wellbeing below the threshold') },
  bajo: { col: '#4b92dc', es: t('Emisiones dentro del límite', 'Emissions within the limit') },
  alto: { col: '#ee5a24', es: t('Emisiones por encima del límite', 'Emissions above the limit') },
};
// dentro: bienestar por encima del umbral (el artículo: «AHDI>0.69») y emisiones iguales o menores que el límite, el mismo año
const zonaDe = (x, v, h, L) => (h != null && L != null ? (v > h ? (x <= L ? 'dentro' : 'justo') : (x <= L ? 'seguro' : 'fuera')) : h != null ? (v > h ? 'arriba' : 'abajo') : L != null ? (x <= L ? 'bajo' : 'alto') : null);
const zonasDe = (h, L) => (h != null && L != null ? ['dentro', 'seguro', 'justo', 'fuera'] : h != null ? ['arriba', 'abajo'] : L != null ? ['bajo', 'alto'] : []);
// cita del artículo de World Development, con el estilo de la de recesiones (Juan, 2-dic-2026, por el coordinador: citarlo
// en intensidades, relaciones y espacio seguro y justo)
const CITA_WD = `<b>Infante-Amate, Travieso ${t('y', 'and')} Aguilera (2024)</b>, ${t('«', '“')}Unsustainable prosperity? Decoupling wellbeing, economic growth, and greenhouse gas emissions over the past 150 years${t('»', '”')}, <i>World Development</i> 184, 106754 (<a href="https://doi.org/10.1016/j.worlddev.2024.106754" target="_blank" rel="noopener">doi:10.1016/j.worlddev.2024.106754</a>)`;
// desacoplamiento: el artículo publicado de crecimiento verde (Juan, 2-dic-2026: «en desacoplamiento no quiero la de Green
// Divergence, me refería a la de Green Growth, el que ya he publicado»); referencia de la biblioteca (wrk_0d2d24b36e5efad3, Crossref)
const CITA_GG = `<b>Infante-Amate, Travieso ${t('y', 'and')} Aguilera (2025)</b>, ${t('«', '“')}Green growth in the mirror of history${t('»', '”')}, <i>Nature Communications</i> (<a href="https://doi.org/10.1038/s41467-025-58777-4" target="_blank" rel="noopener">doi:10.1038/s41467-025-58777-4</a>)`;
const citaWD = (antes, despues = '', mas = '') => `<p class="cita-fig">${antes} ${CITA_WD}${despues ? `, ${despues}` : ''}. ${mas}</p>`;

// ───────── estado (URL) ─────────
// «extraer o quemar» se quitó (Juan, 2-dic-2026): ?am=extraer abre «relaciones»
const MODOS_K = ['relaciones', 'intensidades', 'desacople', 'espacio', 'recesiones', 'factores', 'escenarios', 'responsabilidad'];
const Q = new URLSearchParams(location.search);
const qb = (k, def) => (Q.has(k) ? Q.get(k) !== '0' : def);
const qs = (k, ok, def) => (ok.includes(Q.get(k)) ? Q.get(k) : def);
const amQ = Q.get('am') || 'relaciones';
const deTiempo = amQ === 'tiempo';
let am0 = { dispersion: 'relaciones', tiempo: 'intensidades' }[amQ] || amQ;
if (!MODOS_K.includes(am0)) am0 = 'relaciones';
// enlaces viejos de «en el tiempo» (?am=tiempo&v=…): la variable pasa a numerador ÷ denominador
const V_VIEJA = { co2_fosil_pc: ['co2_fosil', 'pob'], co2_fosil: ['co2_fosil', 'nada'], intensidad: ['co2_fosil', 'pib'], gei_pc: ['co2e_sin_suelo', 'pob'], gei: ['co2e_sin_suelo', 'nada'], co2_suelo: ['co2_suelo', 'nada'] };
['carbon', 'petroleo', 'gas'].forEach((c) => { V_VIEJA[`cons_${c}_pc`] = [`ene_${c}_cons`, 'pob']; V_VIEJA[`prod_${c}_pc`] = [`ene_${c}_prod`, 'pob']; });
const vv = deTiempo ? V_VIEJA[Q.get('v')] : null;
const act0 = qs('act', Object.keys(ACT), 'pib_total');
// numerador y denominador de intensidades: los de la URL, los de un enlace viejo llevados al más cercano, o CO2 por hab.
const num0 = (() => { const q = Q.get('num') || (vv && vv[0]); if (I_NUMS.includes(q)) return q; return NUM_VIEJO[q] || 'co2_fosil'; })();
const den0 = (() => { const q = Q.get('den') || (vv && vv[1]); const d = I_DEN.some(([k]) => k === q) ? q : DEN_VIEJO[q] || 'pob'; return esEne(num0) && esEne(d) ? 'pob' : d; })();
const E = {
  am: am0, est: qb('est', false),
  x: VARS[Q.get('x')] ? Q.get('x') : 'pib_pc', y: VARS[Q.get('y')] ? Q.get('y') : 'co2_fosil_pc', lx: qb('lx', true), ly: qb('ly', true), a: +(Q.get('a') || 2019),
  num: num0, den: den0, lt: qb('lt', false), fac: qb('fac', false), med: qb('med', false),
  // recesiones abre con el tramo del artículo (1820–2022); los demás análisis, con 1850–2019
  a0: +(Q.get('a0') || (am0 === 'recesiones' ? 1820 : 1850)), a1: +(Q.get('a1') || (am0 === 'recesiones' ? 2022 : 2019)),
  remi: qs('remi', Object.keys(REC_EMI), 'co2_fosil'), rpib: qs('rpib', Object.keys(REC_PIB), 'pib_total'), rpa: qs('rpa', ['todos', 'elegidos'], 'todos'),
  act: act0, pre: qs('pre', Object.keys(PRES), Q.get('v') === 'gei' ? 'co2e_sin_suelo' : 'co2_fosil'), dpc: qb('dpc', act0 !== 'pib_total'), dvis: qs('dvis', ['cuad', 'mapa'], 'cuad'),
  ebi: qs('ebi', Object.keys(ES_BIEN), 'idha_sr'), eem: qs('eem', Object.keys(ES_EMI), 'co2'), elim: qs('elim', BANDA_DIN ? ['hist', 'hoy', 'din'] : ['hist', 'hoy'], 'hist'), elog: qb('elog', true),
  kid: qs('kid', Object.keys(IDENT), 'kaya4'), vis: qs('vis', ['barras', 'cascada', 'indices'], 'barras'), per: qs('per', ['decadas', 'anios', 'tramo'], 'decadas'),
  rvis: qs('rvis', ['mapa', 'reglas', 'todos', 'listado'], 'mapa'), rmap: qs('rmap', ['circulos', 'cuota'], 'circulos'), rtod: qs('rtod', ['pct', 'cant'], 'pct'), pc: qb('pc', false),
  // la medida y los gases de responsabilidad se fijan al leer la tabla de métodos, más abajo (E.rmed, E.gas; E.cri sale de ellos);
  // la medida va en «rmed» (antes «med», que es también la mediana de intensidades: se pisaban)
  rmed: null, gas: null, ini: qs('ini', ['1750', '1851'], '1851'), hue: qs('hue', ['las_dos', 'huecos_estimados', 'cota_minima', 'desde_primera_cifra'], 'las_dos'),
  p: (Q.get('p') ?? 'GBR,USA,DEU,CHN,IND,ESP').split(',').filter((i) => porIso.has(i)),
  // escenarios: ámbito (mundo o un país elegido), emisiones, palancas en % al año (sin tocar: las de la última década),
  // población, horizonte, probabilidad de los presupuestos y meta del cálculo inverso
  eamb: Q.get('eamb') || 'WLD', emet: qs('emet', ['co2', 'co2_fosil', 'gei'], 'co2'),
  eg: Q.has('eg') && Number.isFinite(+Q.get('eg')) ? +Q.get('eg') : null, er: Q.has('er') && Number.isFinite(+Q.get('er')) ? +Q.get('er') : null,
  // población: senda de la base (ONU o fija) y su palanca (cambio anual sobre ella, en %); horizonte: cualquier año 2030–2100
  epo: qs('epo', ['onu', 'fija'], 'onu'), ep: Q.has('ep') && Number.isFinite(+Q.get('ep')) ? Math.max(-1.5, Math.min(1.5, +Q.get('ep'))) : 0,
  ehz: (() => { const h = Math.round(+Q.get('ehz')); return h >= 2030 && h <= 2100 ? h : 2050; })(), epr: qs('epr', PROBS, '50'), eob: qs('eob', [...METAS, ...Object.keys(AR6)], '2.0'),
};
E.a0 = Math.max(1750, Math.min(2019, E.a0)); E.a1 = Math.max(E.a0 + 5, Math.min(2024, E.a1));
const CLAVES = {
  relaciones: ['x', 'y', 'lx', 'ly', 'a'], intensidades: ['num', 'den', 'lt', 'fac', 'med', 'a0', 'a1'], desacople: ['act', 'pre', 'dpc', 'dvis', 'a0', 'a1'], espacio: ['ebi', 'eem', 'elim', 'elog', 'a'], recesiones: ['remi', 'rpib', 'rpa', 'a0', 'a1'],
  factores: ['kid', 'vis', 'per', 'a0', 'a1'], escenarios: ['eamb', 'emet', 'eg', 'er', 'epo', 'ep', 'ehz', 'epr', 'eob'],
  responsabilidad: ['rvis', 'rmap', 'rtod', 'rmed', 'gas', 'ini', 'hue', 'pc', 'a'],
};
function guardar() {
  const q = new URLSearchParams({ am: E.am });
  CLAVES[E.am].forEach((k) => { if (E[k] != null) q.set(k, typeof E[k] === 'boolean' ? (E[k] ? 1 : 0) : E[k]); });
  if (E.est) q.set('est', 1);
  q.set('p', E.p.join(','));
  history.replaceState(null, '', `?${q}`);
}

// ───────── columna de análisis ─────────
const ICON = {
  relaciones: '<svg viewBox="0 0 60 30"><g fill="none" stroke="#15181e" stroke-width="2"><circle cx="10" cy="23" r="3"/><circle cx="25" cy="16" r="4"/><circle cx="46" cy="7" r="5"/></g><line x1="4" y1="28" x2="56" y2="3" stroke="#15181e" stroke-width="1.2" stroke-dasharray="3 3"/></svg>',
  intensidades: '<svg viewBox="0 0 60 30"><g fill="none" stroke="#15181e" stroke-width="2.4"><polyline points="2,6 18,9 32,16 46,20 58,24"/><polyline points="2,16 18,12 32,14 46,10 58,8"/></g></svg>',
  desacople: '<svg viewBox="0 0 60 30"><g stroke="#15181e" stroke-width="2"><line x1="30" y1="2" x2="30" y2="28"/><line x1="4" y1="15" x2="56" y2="15"/></g><circle class="rel" cx="44" cy="22" r="4" fill="#15181e"/></svg>',
  espacio: '<svg viewBox="0 0 60 30"><rect x="3" y="3" width="21" height="11" fill="none" stroke="#15181e" stroke-width="2"/><g class="rel" fill="#15181e"><circle cx="31" cy="24" r="3"/><circle cx="43" cy="15" r="3.5"/><circle cx="53" cy="7" r="4"/></g></svg>',
  recesiones: '<svg viewBox="0 0 60 30"><line x1="2" y1="5" x2="58" y2="5" stroke="#15181e" stroke-width="1.4"/><g stroke="#15181e" stroke-width="5"><line x1="9" y1="5" x2="9" y2="10"/><line x1="19" y1="5" x2="19" y2="25"/><line x1="29" y1="5" x2="29" y2="9"/><line x1="39" y1="5" x2="39" y2="13"/><line x1="49" y1="5" x2="49" y2="28"/></g></svg>',
  factores: '<svg viewBox="0 0 60 30"><g stroke="#15181e" stroke-width="2" fill="none"><rect x="6" y="8" width="12" height="12"/><rect x="24" y="3" width="12" height="17"/><rect x="42" y="16" width="12" height="10"/></g></svg>',
  escenarios: '<svg viewBox="0 0 60 30"><polyline points="2,27 12,24 22,18 31,13" fill="none" stroke="#15181e" stroke-width="2.4"/><g fill="none" stroke="#15181e" stroke-width="1.6" stroke-dasharray="3 2.4"><polyline points="31,13 58,3"/><polyline points="31,13 58,13"/><polyline points="31,13 58,26"/></g></svg>',
  responsabilidad: '<svg viewBox="0 0 60 30"><g stroke="#15181e" stroke-width="6"><line x1="2" y1="6" x2="56" y2="6"/><line x1="2" y1="16" x2="38" y2="16"/><line x1="2" y1="26" x2="20" y2="26"/></g></svg>',
};
// Juan, 2-dic-2026: «falta lo de las crisis, no?» → recesiones lleva las crisis en el nombre
const MODOS = [
  ['relaciones', t('Relaciones', 'Relationships'), t('dos variables frente a frente, con su correlación', 'two variables against each other, with their correlation')],
  ['intensidades', t('Intensidades', 'Intensities'), t('emisiones o energía por habitante, por PIB, por energía', 'emissions or energy per person, per GDP, per energy')],
  ['desacople', t('Desacoplamiento', 'Decoupling'), t('actividad frente a presión, en cuadrantes y en mapa', 'activity against pressure, quadrants and map')],
  ['espacio', t('Espacio seguro y justo', 'Safe and just space'), t('IDH y emisiones por habitante: quién estuvo dentro de la franja y cuándo', 'HDI and emissions per person: who was inside the band, and when')],
  ['recesiones', t('Recesiones y crisis', 'Recessions and crises'), t('cuánto cayeron las emisiones en recesión y en las grandes crisis', 'how much emissions fell in recessions and in the great crises')],
  ['factores', t('Factores (Kaya)', 'Drivers (Kaya)'), t('qué movió las emisiones o la energía', 'what drove emissions or energy')],
  ['escenarios', t('Escenarios (¿y si…?)', 'Scenarios (what if?)'), t('crecimiento, tecnología y población hasta 2050 o 2100, frente a los presupuestos de carbono', 'growth, technology and population to 2050 or 2100, against carbon budgets')],
  ['responsabilidad', t('Responsabilidad histórica', 'Historical responsibility'), t('criterio a elegir; mapa, ranking y todos los criterios', 'chosen criterion; map, ranking and all criteria')],
];
const modos = document.getElementById('modos');
modos.innerHTML = MODOS.map(([k, l, s]) => `<button type="button" data-m="${k}" aria-pressed="${k === E.am}">${ICON[k]}<span>${l}</span><small>${s}</small></button>`).join('');
modos.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; E.am = b.dataset.m;
  // al entrar en recesiones con el tramo de partida sin tocar, el del artículo
  if (E.am === 'recesiones' && E.a0 === 1850 && E.a1 === 2019) { E.a0 = 1820; E.a1 = 2022; }
  modos.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); centrarModo(); montar(); });
// móvil (2-dic-2026): los análisis son una fila de fichas que se desliza de lado; la elegida, a la vista
const ESTRECHA = window.matchMedia('(max-width: 760px)');
function centrarModo() {
  if (!ESTRECHA.matches) return;
  const b = modos.querySelector('[aria-pressed="true"]');
  if (b) modos.scrollTo({ left: b.offsetLeft - (modos.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
}
centrarModo();
// tacto: el primer toque en un país de la gráfica enseña su cifra; el segundo lo añade o lo quita de la selección
let tactilAn = false, ultToque = { iso: null, t: 0 };
window.addEventListener('pointerdown', (e) => { tactilAn = e.pointerType !== 'mouse'; }, true);

// ───────── columna de opciones ─────────
const opc = document.getElementById('opc');
// móvil: la columna de opciones se pliega tras un botón «Opciones» entre los análisis y la gráfica (css/analisis.css)
const opcBoton = document.createElement('button');
opcBoton.type = 'button'; opcBoton.className = 'an-opc-boton';
opcBoton.setAttribute('aria-controls', 'opc'); opcBoton.setAttribute('aria-expanded', 'false');
opc.before(opcBoton);
opcBoton.addEventListener('click', () => {
  const ab = !opc.classList.contains('abierta');
  opc.classList.toggle('abierta', ab); opcBoton.setAttribute('aria-expanded', String(ab));
  if (!ab) opcBoton.scrollIntoView({ block: 'nearest' });
});
const PRE = { G7: 'USA,JPN,DEU,GBR,FRA,ITA,CAN', BRICS: 'BRA,RUS,IND,CHN,ZAF', [t('Pioneros', 'Pioneers')]: 'GBR,BEL,DEU,FRA,USA', [t('América Latina', 'Latin America')]: 'MEX,BRA,ARG,CHL,COL,PER', [t('Petroleros', 'Oil states')]: 'SAU,IRN,IRQ,KWT,VEN,NGA' };
const SERIE_COL = ['#ee5a24', '#2d6ab0', '#15181e', '#6f8f3a', '#e3a92f', '#a0572f', '#8c7aa8', '#4b92dc'];
const colorPais = (iso) => SERIE_COL[Math.max(0, E.p.indexOf(iso)) % SERIE_COL.length];
// las filas que la base marca «no aplica» no son métodos con cifras: solo salen, en gris y con su motivo, en el listado
const MET_TODO = await cargar('resp/metodos.json');
const MET = MET_TODO.filter((m) => !noAplica(m));
const MET_ID = new Map(MET.map((m) => [m.metodo_id, m]));
// ───────── criterios de responsabilidad, leídos de la tabla de métodos de la base ─────────
// Juan, 2-dic-2026: «en responsabilidad histórica mostrar múltiples métodos … y que haya opción de mostrar en cada país
// todas las cantidades emitidas y en porcentajes por criterio o con todos los criterios». Dos mandos (coordinador, segunda
// vuelta): «qué se mide» (la medida: la familia de la tabla y sus columnas de variante, como variante, magnitud o reparto) y
// «qué gases» (el alcance). Un criterio es una medida con unos gases; sus filas solo varían en las reglas: desde (inicio),
// años sin cifra (huecos) y total o por habitante. Las medidas que conoce el visor llevan nombres cortos escritos aquí; una
// familia o variante nueva entra sola, con familia_es/criterio_es si los trae o, si no, con lo común de sus label_es.
const COL_REGLA = new Set(['metodo_id', 'label_es', 'label_en', 'texto_es', 'texto_en', 'unidad', 'inicio', 'alcance', 'por_habitante', 'huecos', 'familia', 'referencia', 'familia_es', 'familia_en', 'criterio_es', 'criterio_en', ...COL_DESCR]);
// todas las estimaciones posibles (vista «todas las estimaciones»), de la tabla entera de la base
const LISTADO = armarListado(MET_TODO, COL_REGLA);
const esIdent = (v) => typeof v === 'string' && /^[a-z0-9_.-]{1,48}$/i.test(v);
const GAS_NOM = { co2_fosil: t('CO2 fósil', 'fossil CO2'), co2_fosil_suelo: t('CO2 fósil y de usos del suelo', 'fossil and land-use CO2'), gei: t('todos los gases', 'all gases') };
const GAS_ORD = ['co2_fosil', 'co2_fosil_suelo', 'gei'];
const GRUPO_NOM = { emitido: t('Lo emitido', 'Emitted'), tecnologia: t('Ajustado a tecnología', 'Technology-adjusted'), exceso: t('Exceso sobre la parte justa', 'Excess over the fair share'), parte_justa: t('Parte justa (lo que le tocaría)', 'Fair share (what would correspond)'), otras: t('Otras cuentas', 'Other accounts') };
const GRUPO_ORD = ['emitido', 'tecnologia', 'exceso', 'parte_justa', 'otras'];
// medidas conocidas: grupo, ficha corta, rótulo de leyenda y color (lo negativo del exceso, el crédito, en azul). La parte
// justa en sí va solo en la tabla de cantidades y en la ficha del país: su cuota es casi la de población
const MED_NOM = {
  acumulado: { g: 'emitido', corto: t('emisiones acumuladas', 'cumulative emissions'), ley: t('emisiones acumuladas', 'cumulative emissions'), col: '#15181e' },
  calentamiento: { g: 'emitido', corto: t('calentamiento atribuido', 'attributed warming'), ley: t('calentamiento atribuido', 'attributed warming'), col: '#ee5a24' },
  'tecnologia.central': { g: 'tecnologia', corto: t('intensidad media del periodo', 'average intensity of the period'), ley: t('tecnología: media del periodo', 'technology: period average'), col: '#4f6f26' },
  'tecnologia.anual': { g: 'tecnologia', corto: t('intensidad de cada año', 'intensity of each year'), ley: t('tecnología: de cada año', 'technology: each year'), col: '#9bbb59' },
  'parte_justa.exceso.personas_anio': { g: 'exceso', corto: t('por personas-año', 'by person-years'), ley: t('exceso: por personas-año', 'excess: by person-years'), col: '#a0572f', neg: '#2d6ab0' },
  'parte_justa.exceso.anual': { g: 'exceso', corto: t('año a año', 'year by year'), ley: t('exceso: año a año', 'excess: year by year'), col: '#d4936a', neg: '#8fbbe8' },
  'parte_justa.parte_justa.personas_anio': { g: 'parte_justa', corto: t('por personas-año', 'by person-years'), ley: t('parte justa: por personas-año', 'fair share: by person-years'), col: '#7d776d', tabla: true },
  'parte_justa.parte_justa.anual': { g: 'parte_justa', corto: t('año a año', 'year by year'), ley: t('parte justa: año a año', 'fair share: year by year'), col: '#b3ada2', tabla: true },
  extraccion: { g: 'otras', corto: t('de lo extraído', 'extraction-based'), ley: t('lo extraído (CO2 fósil)', 'extraction (fossil CO2)'), col: '#e3a92f' },
};
const SIMB_FAM = { acumulado: d3.symbolCircle, calentamiento: d3.symbolDiamond, tecnologia: d3.symbolSquare, parte_justa: d3.symbolTriangle, extraccion: d3.symbolCross };
const SIMB_MAS = [d3.symbolStar, d3.symbolWye, d3.symbolCircle, d3.symbolDiamond, d3.symbolSquare];
const COL_MAS = ['#2d6ab0', '#8c7aa8', '#c4421a', '#17345a', '#9a948a', '#e3a92f'];
// pedidos a la base y sin filas: salen apagados en «qué se mide»; desaparecen solos cuando llega una familia que casa
const EN_PREP = [
  { re: /tecno/i, nom: t('ajustado a tecnología', 'technology-adjusted') },
  { re: /justa|fair/i, nom: t('parte justa y su exceso', 'fair share and its excess') },
  { re: /extrac/i, nom: t('de lo extraído', 'extraction-based') },
  { re: /consum/i, nom: t('de consumo', 'consumption-based'), txt: t('atribuye las emisiones a quien consume los bienes, no a quien los produce.', 'assigns emissions to whoever consumes the goods, not to whoever produces them.'), luego: true },
];
const mayus = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const minus = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const tCol = (m, k) => t(m[`${k}_es`], m[`${k}_en`]) || null;
// lo común de las etiquetas de unas filas, sin las piezas de las reglas, los gases ni los años
const PIEZA_REGLA = /^(total|por habitante|per inhabitant|per person|cota mínima|lower bound|huecos estimados|con huecos estimados|estimated gaps|with estimated gaps|desde la primera cifra|from (the )?first figure)$/i;
function nomDerivado(filas) {
  const piezas = (m) => (t(m.label_es, m.label_en) || m.metodo_id).split(' · ').map((s) => s.trim());
  const comunes = piezas(filas[0]).filter((s) => filas.every((m) => piezas(m).includes(s)) && !PIEZA_REGLA.test(s));
  const s = (comunes.length ? comunes : piezas(filas[0]).filter((x) => !PIEZA_REGLA.test(x)).slice(0, 1)).join(' · ');
  return s.replace(/\s+(desde|respecto a|from|against|since)\s+\d{4}\b/gi, '').trim() || filas[0].metodo_id;
}
const gasDe = (fam, alc) => { const al = alc.startsWith(`${fam}_`) ? alc.slice(fam.length + 1) : alc; return al === 'gei_co2e' ? 'gei' : al; };
const CRIT = new Map(), MEDS = new Map();
MET.forEach((m) => {
  if (!m.metodo_id || !m.familia) return;
  const extra = Object.keys(m).filter((k) => !COL_REGLA.has(k) && esIdent(m[k])).sort().map((k) => m[k]);
  const mk = [m.familia, ...extra].join('.'), gas = gasDe(m.familia, m.alcance || ''), k = `${mk}|${gas}`;
  if (!MEDS.has(mk)) MEDS.set(mk, { k: mk, fam: m.familia, crits: new Map() });
  if (!CRIT.has(k)) { const c = { k, fam: m.familia, alc: m.alcance || '', gas, m: MEDS.get(mk), filas: [] }; CRIT.set(k, c); MEDS.get(mk).crits.set(gas, c); }
  CRIT.get(k).filas.push(m);
});
const GRUPOS_R = new Map();
{
  let nCol = 0, nSim = 0;
  MEDS.forEach((me) => {
    const d = MED_NOM[me.k], filas = [...me.crits.values()].flatMap((c) => c.filas), m0 = filas[0], prep = EN_PREP.find((p) => p.re.test(me.fam));
    me.g = d ? d.g : `f:${me.fam}`;
    if (!GRUPOS_R.has(me.g)) GRUPOS_R.set(me.g, d ? GRUPO_NOM[d.g] : tCol(m0, 'familia') || (prep && mayus(prep.nom)) || mayus(me.fam.replace(/_/g, ' ')));
    me.corto = tCol(m0, 'criterio') || d?.corto || nomDerivado(filas);
    me.nom = d && ['emitido', 'otras'].includes(d.g) ? d.corto : `${minus(GRUPOS_R.get(me.g))}: ${me.corto}`;
    me.ley = d?.ley || me.corto;
    me.col = d?.col || COL_MAS[nCol++ % COL_MAS.length];
    me.neg = d?.neg || '#2d6ab0';
    me.simb = SIMB_FAM[me.fam] || SIMB_MAS[nSim++ % SIMB_MAS.length];
    me.credito = /exceso|excess/i.test(me.k);
    me.tabla = !!d?.tabla;
    me.gases = GAS_ORD.filter((g) => me.crits.has(g));
  });
}
// orden: el de los grupos de arriba y, dentro, el de la tabla; las familias nuevas, al final
const ordGrupo = (g) => { const i = GRUPO_ORD.indexOf(g); return i < 0 ? GRUPO_ORD.length + [...GRUPOS_R.keys()].indexOf(g) : i; };
const MED_ORD = [...MEDS.values()].map((me, i) => [me, i]).sort((a, b) => ordGrupo(a[0].g) - ordGrupo(b[0].g) || a[1] - b[1]).map(([me]) => me);
CRIT.forEach((c) => {
  c.col = c.m.col; c.simb = c.m.simb; c.credito = c.m.credito; c.corto = c.m.corto;
  c.nom = GAS_NOM[c.gas] && c.m.gases.length > 1 ? `${c.m.nom} · ${GAS_NOM[c.gas]}` : c.m.nom;
});
const PREP = EN_PREP.filter((p) => !MED_ORD.some((me) => p.re.test(me.fam)));
const INICIOS = [...new Set(MET.map((m) => String(m.inicio)).filter((s) => /^\d{4}$/.test(s)))].sort();
if (!INICIOS.includes(E.ini)) E.ini = INICIOS.includes('1851') ? '1851' : INICIOS[0];
// medida y gases de la URL; los enlaces de antes (?cri=familia.alcance y ?mide=…&alc=…) llevan a lo mismo
{
  const viejo = Q.get('cri') ? Q.get('cri').split('.') : Q.get('mide') || Q.get('alc') ? [Q.get('mide') || 'acumulado', (Q.get('mide') === 'calentamiento' ? 'calentamiento_' : '') + (Q.get('alc') || 'co2_fosil')] : null;
  const fV = viejo?.[0], gV = viejo ? gasDe(fV, viejo.slice(1).join('.')) : null;
  E.rmed = [Q.get('rmed'), am0 === 'responsabilidad' ? Q.get('med') : null, fV].find((k) => MEDS.has(k)) || MED_ORD[0]?.k || null;
  E.gas = [Q.get('gas'), gV].find((g) => GAS_ORD.includes(g)) || 'co2_fosil';
}
// el criterio de ahora: la medida con los gases elegidos o, si no los tiene (lo extraído), el suyo
const criDe = (mk, gas) => { const me = MEDS.get(mk); if (!me) return null; return (me.crits.get(gas) || me.crits.get(me.gases[0]) || [...me.crits.values()][0])?.k ?? null; };
Object.defineProperty(E, 'cri', { get: () => criDe(E.rmed, E.gas), enumerable: false });
const ORD_HUE = ['huecos_estimados', 'cota_minima', 'desde_primera_cifra'];
const habDe = (m) => (m.por_habitante === 'hab' ? 'hab' : 'total');
// el método de un criterio con las reglas elegidas; si el criterio no tiene una regla, la más cercana (cota mínima, luego
// la primera de la tabla). Sin variante por habitante, nada: no se sustituye por el total.
function metodoDe(k, hue, pc = E.pc) {
  const c = CRIT.get(k); if (!c) return null;
  const pool = c.filas.filter((m) => habDe(m) === (pc ? 'hab' : 'total'));
  if (!pool.length) return null;
  const nota = (m) => ((m.huecos ?? null) === hue ? 4 : 0) + (String(m.inicio) === E.ini ? 2 : 0) + (m.huecos === 'cota_minima' ? 1 : 0);
  return pool.reduce((a, m) => (nota(m) > nota(a) ? m : a)).metodo_id;
}
const idMetodo = (hue) => metodoDe(E.cri, hue);
// reglas de años sin cifra que tiene el criterio (con el total o por habitante de ahora)
function huecosDe(k = E.cri) {
  const c = CRIT.get(k); if (!c) return [];
  const s = new Set(c.filas.filter((m) => habDe(m) === (E.pc ? 'hab' : 'total')).map((m) => m.huecos).filter(Boolean));
  return [...ORD_HUE.filter((h) => s.has(h)), ...[...s].filter((h) => !ORD_HUE.includes(h))];
}
const HUECOS = [
  ['las_dos', t('las dos, una al lado de la otra', 'both, side by side')],
  ['huecos_estimados', t('huecos estimados', 'estimated gaps')],
  ['cota_minima', t('cota mínima', 'lower bound')],
  ['desde_primera_cifra', t('desde la primera cifra', 'from the first figure')],
];
const grupo = (id, ops, sel, clave = id) => `<div class="pastillas" id="${id}" data-g="${clave}">${ops.map(([k, l, off]) => `<button type="button" data-k="${k}" aria-pressed="${sel === k}" ${off ? 'disabled' : ''}>${l}</button>`).join('')}</div>`;
const casilla = (id, on, txt) => `<label class="an-fila"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}> ${txt}</label>`;
// botón «?» (junto al título de un paso) y botón de texto que abren la ventana flotante con la explicación larga
const btnInfo = (k, txt) => `<button type="button" class="an-info" data-info="${k}" aria-haspopup="dialog" title="${t('¿Qué mide?', 'What does it measure?')}" aria-label="${t('¿Qué mide?', 'What does it measure?')} ${txt}">?</button>`;
const btnTxt = (k, txt) => `<button type="button" class="an-info-txt" data-info="${k}" aria-haspopup="dialog">${txt}</button>`;
const casEst = () => `<div class="an-con-info">${casilla('est', E.est, t('señalar lo estimado', 'mark estimated figures'))}${btnInfo('est', t('lo estimado', 'estimated figures'))}</div>`;
// reglas de los años sin cifra que se enseñan con los ajustes de ahora
// «las dos» solo en «comparar reglas»; un criterio con una sola regla (el calentamiento: cota mínima) usa esa
function reglasResp() {
  const ok = huecosDe();
  if (ok.length <= 1) return ok.length ? ok : [null];
  if (E.hue === 'las_dos' && E.rvis === 'reglas') { const d = ['huecos_estimados', 'cota_minima'].filter((h) => ok.includes(h)); return d.length ? d : [ok[0]]; }
  return ok.includes(E.hue) ? [E.hue] : [ok[0]];
}

// ───────── ventana flotante (Juan, 2-dic-2026: «no metas este rollo aquí, mejor en ventana flotante») ─────────
// <dialog> nativo: se cierra con Escape, con la × o pulsando fuera; el foco entra en la ventana y vuelve al botón
const dlg = document.createElement('dialog');
dlg.className = 'an-ventana';
dlg.setAttribute('aria-labelledby', 'an-ventana-t');
document.body.append(dlg);
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
let nVent = 0;
function ventana(titulo, html, foco) {
  dlg.innerHTML = `<header class="an-ventana-cab"><h2 id="an-ventana-t">${titulo}</h2><button type="button" class="an-ventana-x" aria-label="${t('Cerrar', 'Close')}">×</button></header><div class="an-ventana-cuerpo">${html}</div>`;
  dlg.querySelector('.an-ventana-x').addEventListener('click', () => dlg.close());
  tip(null);
  if (!dlg.open) dlg.showModal(); else dlg.querySelector('.an-ventana-x').focus();
  const f = foco && dlg.querySelector(`[data-sec="${foco}"]`);
  if (f) f.scrollIntoView({ block: 'nearest' }); else dlg.querySelector('.an-ventana-cuerpo').scrollTop = 0;
  return (dlg.dataset.n = ++nVent);
}
// el texto de un método de la tabla de la base, partido en sus piezas: las frases de cada pieza empiezan siempre igual
const CORTES_ES = [['desde', /^(Cuenta desde \d{4}|Se mide respecto a)/], ['hue', /^(Cota mínima:|Con huecos estimados:|Desde la primera cifra:)/], ['hab', /^(Se da el total del país|Por habitante:)/]];
const CORTES_EN = [['desde', /^(It counts from \d{4}|It is measured against)/], ['hue', /^(Lower bound:|With estimated gaps:|From first figure:)/], ['hab', /^(The country total is given|Per inhabitant:)/]];
function piezasMetodo(m) {
  const txt = t(m.texto_es, m.texto_en) || '', cortes = t(CORTES_ES, CORTES_EN);
  const frases = txt.split(/(?<=\.)\s+(?=[A-ZÁÉÍÓÚÑ])/);
  const out = { gas: [], desde: [], hue: [], hab: [], valora: [] };
  let sec = 'gas', resto = 0;
  frases.forEach((f) => {
    const c = cortes.find(([, re]) => re.test(f));
    if (c) { sec = c[0]; resto = c[0] === 'hab' ? (/^(Por habitante|Per inhabitant)/.test(f) ? 2 : 1) : 0; }
    else if (sec === 'hab' && resto <= 0) sec = 'valora';
    out[sec].push(f);
    if (sec === 'hab') resto--;
  });
  if (['desde', 'hue', 'hab'].every((k) => out[k].length)) return out;
  // textos de las familias nuevas: enteros en «qué mide», salvo la ventaja y la pega, que van a «a quién favorece»
  const vp = /^(Ventaja|Pega|Advantage|Drawback):/;
  return { gas: frases.filter((f) => !vp.test(f)), desde: [], hue: [], hab: [], valora: frases.filter((f) => vp.test(f)) };
}
const NOM_REGLA = { huecos_estimados: t('Huecos estimados', 'Estimated gaps'), cota_minima: t('Cota mínima', 'Lower bound'), desde_primera_cifra: t('Desde la primera cifra', 'From the first figure') };
function infoResp(foco) {
  const vis = reglasResp(), m = MET_ID.get(idMetodo(vis[0]));
  const sec = (k, h, cuerpo) => (cuerpo ? `<section class="v-sec${foco === k ? ' foco' : ''}" data-sec="${k}"><h3>${h}</h3>${cuerpo}</section>` : '');
  const par = (l) => (l.length ? `<p>${l.join(' ')}</p>` : '');
  // los criterios pedidos a la base que aún no tienen filas, y el que vive en otro módulo
  const otros = sec('otros', t('Otros criterios', 'Other criteria'), PREP.map((p) => `<p><b>${mayus(p.nom)}</b>: ${p.txt ? `${p.txt} ` : ''}<span class="nota">${p.luego ? t('Más adelante.', 'Later on.') : t('En preparación en la base de emisiones.', 'In preparation in the emissions dataset.')}</span></p>`).join('')
    + `<p><b>${t('Por persona (desigualdad)', 'Per person (inequality)')}</b>: ${t('es del módulo de desigualdad; se enlazará.', 'belongs to the inequality module; it will be linked.')}</p>`);
  if (!m) return ventana(t('Responsabilidad histórica', 'Historical responsibility'), `<p>${E.pc && CRIT.has(E.cri) ? t('Este criterio no se da por habitante.', 'This criterion is not given per person.') : t('Ese método no está en la tabla de la base.', 'That method is not in the dataset table.')}</p>${otros}`, foco);
  const P0 = piezasMetodo(m);
  // los años sin cifra: todas las reglas que tiene el criterio con los ajustes de ahora, marcada la que se ve
  const reglas = huecosDe().map((r) => {
    const mr = MET_ID.get(idMetodo(r)); if (!mr || mr.huecos !== r) return '';
    const crudo = piezasMetodo(mr).hue.join(' ');
    const nom = NOM_REGLA[r] || (crudo.match(/^([^:]{3,40}):/) || [])[1] || '';
    const txt = crudo.replace(/^[^:]{3,40}:\s*(.)/, (_, c) => c.toUpperCase());
    return `<p class="v-regla${vis.includes(r) ? ' activa' : ''}"><b>${nom}</b>${vis.includes(r) ? ` <span class="v-tag">${t('la que ves', 'shown')}</span>` : ''}<br>${txt}</p>`;
  }).join('');
  const html = `<p class="v-lema">${vis.map((r) => `<b>${etqMet(idMetodo(r))}</b>`).join(` ${t('y', 'and')} `)}</p>`
    + sec('mide', t('Qué mide y qué gases cuenta', 'What it measures and which gases'), par(P0.gas))
    + sec('ini', t('Desde cuándo', 'Since when'), par(P0.desde))
    + sec('hue', t('Años sin cifra', 'Years without a figure'), P0.hue.length ? `${reglas}<p class="nota">${t('Qué regla usar para los años sin cifra está por decidir: mientras, se enseñan las reglas sin elegir por ninguna. Hay una cuarta, la estricta, que no se enseña porque deja sin cifra a casi todos los países.', 'Which rule to use for years without a figure is still to be decided: meanwhile, the rules are shown without choosing. A fourth, strict rule is not shown because it leaves almost every country without a figure.')}</p>` : '')
    + sec('hab', t('Total o por habitante', 'Total or per person'), par(P0.hab))
    + sec('valora', t('Ventaja y pega', 'Advantage and drawback'), par(P0.valora))
    + otros;
  return ventana(t('¿Qué mide este método?', 'What does this method measure?'), html, foco);
}
const INFO = {
  est: () => ventana(t('Lo estimado', 'Estimated figures'), `<p>${t('Cada cifra de la base es de fuente o estimada (por CHE o por la base de la que se toma). Al abrir, todo se dibuja igual.', 'Every figure in the dataset is either sourced or estimated (by CHE or by the source dataset). By default, everything is drawn the same way.')}</p>`
    + `<p>${t('Con <b>señalar lo estimado</b>, lo que tiene alguna cifra estimada se ve distinto: puntos huecos, trazos blancos en las líneas y rayado en las barras y en los mapas. El PIB total y el IDH (CHE) la base los marca enteros como estimados, así que con ellos todo sale señalado.', 'With <b>mark estimated figures</b>, anything with an estimated figure looks different: hollow points, white dashes on lines and hatching on bars and maps. The dataset flags total GDP and the HDI (CHE) as estimates throughout, so with them everything is marked.')}</p>`
    + `<p>${t('El CSV dice siempre qué cifra es estimada. Los años sin cifra siguen sin cifra: el visor no rellena ni interpola.', 'The CSV always says which figure is estimated. Years without a figure stay without one: the viewer never fills or interpolates.')}</p>`),
  'int:por': () => ventana(t('Cómo se calcula cada cociente', 'How each ratio is computed'), `<p>${t('Cada cifra es el cociente de dos series de la base del mismo país y año:', 'Each figure is the ratio of two dataset series for the same country and year:')}</p><ul>`
    + `<li><b>${t('Por habitante', 'Per person')}</b>: ${t('la serie ÷ la población de la base de ese año.', 'the series ÷ the dataset population of that year.')}</li>`
    + `<li><b>${t('Por unidad de PIB', 'Per unit of GDP')}</b>: ${t('la cifra por habitante ÷ el PIB por habitante, la misma intensidad que usa la descomposición de Kaya.', 'the per-person figure ÷ GDP per person, the same intensity used by the Kaya decomposition.')}</li>`
    + `<li><b>${t('Por unidad de energía', 'Per unit of energy')}</b>: ${t('las emisiones ÷ la energía fósil consumida (t por TJ). Solo para emisiones.', 'emissions ÷ fossil energy consumed (t per TJ). Emissions only.')}</li>`
    + `<li><b>${t('Por IDH', 'Per HDI')}</b>: ${t('la cifra por habitante ÷ el IDH (CHE).', 'the per-person figure ÷ the HDI (CHE).')}</li></ul>`
    + `<p>${t('Si falta una de las dos cifras, ese año queda sin cociente: el visor no rellena ni interpola. La energía es solo la fósil (carbón, petróleo y gas, consumo aparente o extracción): no incluye leña, hidráulica, nuclear ni renovables.', 'If either figure is missing, that year has no ratio: the viewer never fills or interpolates. Energy is fossil only (coal, oil and gas, apparent consumption or extraction): no fuelwood, hydro, nuclear or renewables.')}</p>`
    + `<p>${COTA_LARGO} ${t('Una cota no entra en la mediana ni en la tasa anual.', 'A bound does not enter the median or the annual rate.')}</p>`
    + `<p>${t('El cociente por energía tampoco se calcula cuando el consumo aparente es negativo o menor del 2 % de la producción del país ese año: entonces el consumo es la resta de dos cifras grandes (producción menos exportación) y cualquier error pequeño en ellas lo cambia por completo (Arabia Saudí 1952: 0,75 PJ de una producción de 1.705).', 'The ratio to energy is not computed either when apparent consumption is negative or below 2 % of the country\'s production that year: consumption is then the difference of two large figures (production minus exports) and any small error in them changes it completely (Saudi Arabia 1952: 0.75 PJ out of a production of 1,705).')} ${NOTA_2024}</p>`
    + `<p>${NOTA_SUELO} ${t('Con usos del suelo, a elegir.', 'With land use, on request.')}</p>`
    + `<p>${t('Los atajos de debajo son los cocientes de siempre: la intensidad de carbono de la economía es CO2 ÷ PIB; la intensidad energética, energía ÷ PIB; el carbono de la energía, CO2 ÷ energía; el carbono del bienestar, CO2 por habitante ÷ IDH.', 'The shortcuts below are the usual ratios: the carbon intensity of the economy is CO2 ÷ GDP; energy intensity, energy ÷ GDP; the carbon intensity of energy, CO2 ÷ energy; the carbon intensity of wellbeing, CO2 per person ÷ HDI.')}</p>`),
  'des:clases': () => ventana(t('Cómo se clasifica cada país', 'How each country is classified'), `<p>${t('Para cada país, la tasa media anual compuesta de la actividad y la de la presión entre los dos años que eliges debajo de la gráfica, solo con cifra (positiva) de las dos variables en los dos años; lo que pasa entre medias no cuenta. Cada país cae en una de cinco clases:', 'For each country, the compound average annual rate of activity and of pressure between the two years chosen below the chart, only with (positive) figures for both variables in both years; what happens in between is ignored. Each country falls in one of five classes:')}</p>${listaClases()}`
    + `<p>${t('<b>Por habitante</b> divide la presión por la población de cada año: tiene sentido cuando la actividad también es por habitante (PIB por habitante o IDH).','<b>Per person</b> divides pressure by each year\'s population: it makes sense when activity is per person too (GDP per person or HDI).')}</p>`
    + `<p>${t('Con la energía de presión: si en uno de los dos años algún combustible aún no tiene cifra en la base, el total de energía es solo una cota mínima y su tasa de crecimiento no vale (saltaría cuando el combustible entra en la base). Ese país queda fuera y se dice debajo de la gráfica.', 'With energy as pressure: if in either year some fuel has no figure yet in the dataset, the energy total is only a lower bound and its growth rate is meaningless (it would jump when the fuel enters the dataset). That country is left out, and this is stated below the chart.')}</p>`),
  'rec:rec': () => ventana(t('Qué es un año de recesión', 'What a recession year is'), `<p>${t('Un año es de recesión en un país si su PIB es menor que el del año anterior. El artículo usa el PIB total.', 'A year is a recession year in a country if its GDP is below the previous year\'s. The paper uses total GDP.')}</p>`
    + `<p>${t('Con el PIB por habitante, también cuenta como recesión un año en que la población crece más deprisa que el PIB.', 'With GDP per person, a year in which population grows faster than GDP also counts as a recession.')}</p>`),
  'rec:fig': () => ventana(t('Cómo se hace la figura', 'How the figure is made'), `<p>${t('Como en la figura 4 del artículo: para cada país y año, el PIB y las emisiones se comparan con los del año anterior, solo si hay cifra en los dos años. Cada barra suma lo que bajaron las emisiones en los países ese año, separando los que estaban en recesión de los que crecían (desacoplamiento absoluto).', 'As in Fig. 4 of the paper: for each country and year, GDP and emissions are compared with the previous year\'s, only when both years have figures. Each bar adds up how much emissions fell in each country that year, separating countries in recession from growing ones (absolute decoupling).')}</p>`
    + `<p>${t('A la derecha, el reparto de toda la caída del tramo y, de la caída en recesión, la parte de cada una de las cinco grandes crisis: las dos guerras mundiales, 1929, las crisis del petróleo, 2008 y la covid.', 'On the right, the split of the whole fall in the span and, of the fall in recession, the part of each of the five great crises: the two world wars, 1929, the oil crises, 2008 and covid.')}</p>`
    + `<p>${t('<b>Todos los que tienen cifra</b> suma todos los países con las cuatro cifras; <b>solo los elegidos</b>, los de la lista de países.', '<b>All with figures</b> adds up every country with all four figures; <b>only the chosen ones</b>, those in the country list.')}</p>`
    + `<p>${t('<b>Todos los gases</b> incluye aquí el flujo neto de usos del suelo, como el artículo, aunque oscila mucho de un año a otro; en los demás análisis los GEI van sin él por defecto.', '<b>All gases</b> here includes the net land-use flux, as in the paper, although it swings a lot from year to year; in the other analyses GHG go without it by default.')}</p>`),
  'rec:nov': () => novedades(),
  'fac:ident': () => ventana(t('Las identidades', 'The identities'), `<p>${t('Cada identidad escribe el total como el producto de unos factores; el producto es exactamente el total.', 'Each identity writes the total as a product of factors; the product is exactly the total.')}</p><ul>${Object.values(IDENT).map((I) => `<li><b class="v-mono">${I.formula}</b>: ${I.nom}.</li>`).join('')}</ul>`
    + `<p>${t('E es la energía fósil consumida (carbón, petróleo y gas, consumo aparente). Si en un extremo del periodo algún combustible aún no tiene cifra en la base, la energía es solo una cota mínima y repartiría mal el cambio entre E/PIB y CO2/E: ese periodo no se descompone, y debajo de la gráfica se dice desde qué año tiene cada país los tres combustibles (España, 1913; India, 1957). Con varios países, una faceta por país.', 'E is fossil energy consumed (coal, oil and gas, apparent consumption). If at either end of the period some fuel has no figure yet in the dataset, energy is only a lower bound and would misallocate the change between E/GDP and CO2/E: that period is not decomposed, and the note below the chart says from which year each country has all three fuels (Spain, 1913; India, 1957). Several countries: one facet each.')}</p>`),
};
INFO['esp:franja'] = () => infoEspacio();
INFO['esc:cuenta'] = () => infoEscMet();
INFO['esc:met'] = () => infoEscMet();
INFO['esc:pres'] = () => infoEscPres();
INFO['esc:pob'] = () => infoEscPob();
INFO['esc:nov'] = () => novedadesEsc();
// los «?» de responsabilidad abren la misma ventana, cada uno en su parte del texto
const FOCO_RESP = { cri: 'mide', gas: 'mide', ini: 'ini', hue: 'hue', hab: 'hab', met: null, otros: 'otros' };
for (const [k, f] of Object.entries(FOCO_RESP)) INFO[`resp:${k}`] = () => infoResp(f);
function abrirInfo(k) { if (INFO[k]) INFO[k](); }

function montarOpciones() {
  // el foco del teclado sigue en el mismo mando después de redibujar la columna
  const ae = document.activeElement, fq = ae && opc.contains(ae) ? (ae.dataset.k ? `#${ae.parentElement.id} [data-k="${ae.dataset.k}"]` : ae.id ? `#${ae.id}` : ae.dataset.i ? `.atajos [data-i="${ae.dataset.i}"]` : null) : null;
  let n = 0, h = '';
  const paso = (txt, info) => `<h3><span class="paso-n">${++n}</span><span>${txt}</span>${info ? btnInfo(info, txt) : ''}</h3>`;
  if (E.am === 'relaciones') {
    h += paso(t('Ejes', 'Axes')) + `<p class="nota">${t('Las dos variables se eligen en los ejes de la gráfica; cada punto es un país.', 'Both variables are chosen on the chart axes; each point is a country.')}</p>`;
    h += paso(t('Presentación', 'Display')) + casEst();
  }
  if (E.am === 'intensidades') {
    const C = cociente(E.num, E.den);
    h += paso(t('Qué se relaciona', 'What to relate')) + I_NUM.map(([g, ops], i) => `<div class="an-sub"><span>${g}</span>${grupo(`num${i}`, ops, E.num, 'num')}</div>`).join('')
      + (esGEI(E.num) ? `<p class="nota">${NOTA_SUELO}</p>` : '');
    h += paso(t('Por', 'Per'), 'int:por') + grupo('den', I_DEN.map(([k, l]) => [k, l, k === 'ene_total_cons' && esEne(E.num)]), E.den)
      + `<p class="nota formula">${C.es} → <b>${C.u}</b></p>`
      + `<div class="atajos"><span>${t('Atajos', 'Shortcuts')}</span>${ATAJOS.map(([a, b, l], i) => `<button type="button" data-i="${i}" aria-pressed="${E.num === a && E.den === b}">${l}</button>`).join('')}</div>`;
    h += paso(t('Presentación', 'Display')) + casilla('lt', E.lt, t('escala logarítmica', 'log scale')) + casilla('fac', E.fac, t('una gráfica por país (misma escala)', 'one chart per country (same scale)')) + casilla('med', E.med, t('mediana de todos los países con cifra', 'median of all countries with a figure')) + casEst();
  }
  if (E.am === 'desacople') {
    h += paso(t('Actividad o bienestar', 'Activity or wellbeing')) + grupo('act', Object.entries(ACT).map(([k, a]) => [k, a.es]), E.act);
    h += paso(t('Presión', 'Pressure')) + `<label class="an-campo"><select id="spre">${Object.entries(PRES).map(([k, a]) => `<option value="${k}" ${k === E.pre ? 'selected' : ''}>${a.es}</option>`).join('')}</select></label>`
      + casilla('dpc', E.dpc, t('por habitante', 'per person')) + (esGEI(E.pre) ? `<p class="nota">${NOTA_SUELO}</p>` : '');
    h += paso(t('Vista', 'View'), 'des:clases') + grupo('dvis', [['cuad', t('cuadrantes', 'quadrants')], ['mapa', t('mapa', 'map')]], E.dvis)
      + `<p class="nota">${t('Cinco clases según las tasas anuales.', 'Five classes by annual rates.')} ${btnTxt('des:clases', t('¿Cómo se clasifica?', 'How is it classified?'))}</p>` + casEst();
  }
  if (E.am === 'recesiones') {
    h += paso(t('Emisiones', 'Emissions')) + grupo('remi', Object.entries(REC_EMI).map(([k, r]) => [k, r.corto]), E.remi);
    h += paso(t('Recesión', 'Recession'), 'rec:rec') + grupo('rpib', Object.entries(REC_PIB).map(([k, r]) => [k, r.corto]), E.rpib);
    h += paso(t('Qué países se suman', 'Which countries are added up'), 'rec:fig') + grupo('rpa', [['todos', t('todos los que tienen cifra', 'all with figures')], ['elegidos', t('solo los elegidos', 'only the chosen ones')]], E.rpa);
    h += paso(t('Presentación', 'Display')) + casEst();
  }
  if (E.am === 'espacio') {
    const B = ES_BIEN[E.ebi], M = ES_EMI[E.eem];
    h += paso(t('Bienestar', 'Wellbeing'), 'esp:franja') + grupo('ebi', Object.entries(ES_BIEN).map(([k, b]) => [k, b.corto]), E.ebi)
      + (B.umbral == null ? `<p class="nota">${t('El artículo no da en el texto el umbral de bienestar de este índice: se ve el límite de emisiones; el umbral está pedido a la base del IDH.', 'The paper does not state the wellbeing threshold for this index: the emissions limit is shown; the threshold has been requested from the HDI dataset.')}</p>`
        : E.ebi === 'idh' && UMB_IDH ? `<p class="nota">${t(`Umbral del IDH (CHE): ${fmt(B.umbral, 3)}, con la regla del artículo: ${UMB_IDH.es}. Lo da la base del IDH; con la misma regla, el índice del artículo da ${fmt(UMB_IDH.control_idha_sr, 3)} (el artículo: 0,69).`, `HDI (CHE) threshold: ${fmt(B.umbral, 3)}, with the paper's rule: ${UMB_IDH.en}. Given by the HDI dataset; with the same rule, the paper's index gives ${fmt(UMB_IDH.control_idha_sr, 3)} (the paper: 0.69).`)}</p>` : '');
    const okL = limOk(M), kL = limK();
    h += paso(t('Emisiones por habitante', 'Emissions per person')) + grupo('eem', Object.entries(ES_EMI).map(([k, m]) => [k, m.corto]), E.eem)
      + (!M.franja && okL.length ? `<p class="nota">${t(`El límite fijo del artículo sale con el CO2 (con las series de CHE: ${CIF_FR('repro_3_5_co2_total_gcb2023')} t con CO2 y ${CIF_FR('repro_3_5_co2e_gcb2023')} t con todos los gases), así que con esta medida no vale. Vale la franja año a año con todos los gases (CO2e), que la base de emisiones calcula con su propio presupuesto.`, `The paper's fixed limit is computed with CO2 (with CHE's series: ${CIF_FR('repro_3_5_co2_total_gcb2023')} t with CO2 and ${CIF_FR('repro_3_5_co2e_gcb2023')} t with all gases), so it does not apply to this measure. The year-by-year band with all gases (CO2e), which the emissions dataset computes with its own budget, does.`)}</p>`
        : !okL.length ? `<p class="nota">${t('Con el CO2 fósil solo no hay límite de emisiones: la franja es para el CO2 total o para todos los gases. Se ve solo el umbral de bienestar.', 'With fossil CO2 alone there is no emissions limit: the band is for total CO2 or for all gases. Only the wellbeing threshold is shown.')}</p>` : '');
    h += paso(t('Límite de emisiones', 'Emissions limit'), 'esp:franja') + grupo('elim', Object.entries(ES_LIM).map(([k, l]) => [k, l, !okL.includes(k)]), kL || '')
      + `<p class="nota">${kL === 'din' ? t('Año a año, la franja de cada año va del borde de 1,5 °C con un 67 % de probabilidad al de 1,5 °C con un 50 %; dentro cuenta contra el borde de 50 %. La línea de 2 °C va aparte.', 'Year by year, each year\'s band runs from the 1.5 °C edge with 67 % probability to the 1.5 °C edge with 50 %; inside is counted against the 50 % edge. The 2 °C line is shown separately.')
        : t('El límite elegido decide qué cuenta como dentro; en la gráfica se ven los dos, como en el artículo.', 'The chosen limit decides what counts as inside; the chart shows both, as in the paper.')} ${btnTxt('esp:franja', t('¿Cómo se fija la franja?', 'How is the band set?'))}</p>`;
    h += paso(t('Presentación', 'Display')) + casilla('elog', E.elog, t('emisiones en escala logarítmica', 'emissions on a log scale')) + casEst();
  }
  if (E.am === 'factores') {
    h += paso(t('Identidad', 'Identity'), 'fac:ident') + `<div class="presets" id="kid">${Object.entries(IDENT).map(([k, I]) => `<button type="button" data-k="${k}" aria-pressed="${E.kid === k}"><b>${I.formula}</b><small>${I.nom}</small></button>`).join('')}</div>`;
    h += paso(t('Visualización', 'Chart')) + grupo('vis', [['barras', t('barras apiladas', 'stacked bars')], ['cascada', t('cascada', 'waterfall')], ['indices', t('índices', 'indices')]], E.vis) + casEst();
    h += paso(t('Periodo', 'Period')) + grupo('per', [['decadas', t('décadas', 'decades')], ['anios', t('años', 'years')], ['tramo', t('tramo entero', 'whole span')]], E.per);
  }
  if (E.am === 'escenarios') h += opcEsc(paso);
  if (E.am === 'responsabilidad') {
    const mapaV = E.rvis === 'mapa', todosV = E.rvis === 'todos', listaV = E.rvis === 'listado', c = CRIT.get(E.cri);
    const regs = reglasResp(), vis = regs.map(idMetodo).filter((mid) => MET_ID.has(mid)), m0 = MET_ID.get(vis[0]);
    const okH = huecosDe(), okI = c ? [...new Set(c.filas.map((m) => String(m.inicio)))] : [];
    const dosH = ['huecos_estimados', 'cota_minima'].every((r) => okH.includes(r));
    h += paso(t('Vista', 'View')) + grupo('rvis', [['mapa', t('mapa y ranking', 'map and ranking')], ['reglas', t('comparar reglas', 'compare rules')], ['todos', t('todos los criterios', 'all criteria')], ['listado', t('todas las estimaciones', 'every estimate')]], E.rvis);
    // todas las estimaciones: el listado ya lleva todos los criterios, gases, años de partida y reglas; solo se eligen países
    if (listaV) h += `<p class="nota">${t('Una fila por cada estimación posible: cada criterio de la base con sus gases, su año de partida, total o por habitante y su regla para los años sin cifra. Las que la base aún no da salen en gris. Pulsa el nombre de una estimación para leer qué mide.', 'One row per possible estimate: each dataset criterion with its gases, its starting year, total or per person, and its rule for years without a figure. Those the dataset does not give yet are greyed out. Click an estimate\'s name to read what it measures.')}</p>`;
    if (!listaV) {
      // en este método la base da la cuota solo como rango (todos los gases): el mapa no colorea la cuota, va en círculos
      const qd = R[vis[0]], soloRango = !!(qd && !qd.p.c && qd.p.cb), sinCuotaMapa = E.pc || soloRango;
      if (mapaV) h += grupo('rmap', [['circulos', t('círculos: total', 'circles: total'), sinCuotaMapa], ['cuota', t('colores: cuota', 'colours: share'), sinCuotaMapa]], sinCuotaMapa ? '' : E.rmap)
        + (E.pc ? `<p class="nota">${t('Por habitante, el mapa colorea esa cifra.', 'Per person, the map colours that figure.')}</p>` : soloRango ? `<p class="nota">${t('Con todos los gases la base da la cuota como un rango: el mapa va en círculos.', 'With all gases the dataset gives the share as a range: the map uses circles.')}</p>` : '');
      if (todosV) h += grupo('rtod', [['pct', t('porcentajes', 'percentages'), E.pc], ['cant', t('cantidades', 'amounts')]], E.pc ? 'cant' : E.rtod) + (E.pc ? `<p class="nota">${t('Por habitante no hay cuota: se ven las cifras.', 'Per person there is no share: figures are shown.')}</p>` : '');
      // qué se mide: una fila de fichas cortas por grupo, con su rótulo; los pedidos que aún no están, apagados al final
      const me = MEDS.get(E.rmed), grs = [...new Set(MED_ORD.map((x) => x.g))];
      if (PREP.length && !grs.includes('otras')) grs.push('otras');
      const notaPrep = PREP.length ? `<p class="nota">${PREP.filter((q) => !q.luego).map((q) => q.nom).concat([]).join(', ')}${PREP.some((q) => !q.luego) ? `: ${t('en preparación en la base de emisiones', 'in preparation in the emissions dataset')}` : ''}${PREP.some((q) => q.luego) ? `${PREP.some((q) => !q.luego) ? '; ' : ''}${PREP.filter((q) => q.luego).map((q) => q.nom).join(', ')}: ${t('más adelante', 'later on')}` : ''}. ${btnTxt('resp:otros', t('¿Qué es?', 'What is it?'))}</p>` : '';
      h += paso(t('Qué se mide', 'What is measured'), 'resp:cri') + grs.map((g, gi) => {
        const ops = MED_ORD.filter((x) => x.g === g).map((x) => [x.k, x.corto]).concat(g === 'otras' ? PREP.map((q, j) => [`prep${j}`, q.nom, true]) : []);
        return `<div class="an-sub${g === 'otras' ? ' r-prep' : ''}"><span>${GRUPOS_R.get(g) || GRUPO_NOM.otras}</span>${grupo(`med${gi}`, ops, E.rmed, 'rmed')}${g === 'otras' ? notaPrep : ''}</div>`;
      }).join('')
        + (todosV ? `<p class="nota">${t('Se ven todas las medidas a la vez con los gases elegidos; la elegida ordena los países y sale destacada.', 'All measures are shown at once with the chosen gases; the chosen one sorts the countries and is highlighted.')}</p>` : '');
      // qué gases: en «todos los criterios» elige los gases de todas las medidas; si no, solo los que tiene la medida
      const okG = todosV ? GAS_ORD.filter((g) => MED_ORD.some((x) => x.gases.includes(g))) : me ? me.gases : [];
      const notaGas = me?.fam === 'extraccion' || (todosV && MED_ORD.some((x) => x.fam === 'extraccion')) ? t('Lo extraído solo existe para el CO2 de los combustibles fósiles extraídos.', 'Extraction-based only exists for the CO2 of extracted fossil fuels.') : t('Esta medida no se da por gases.', 'This measure is not split by gases.');
      h += paso(t('Qué gases', 'Which gases'), 'resp:gas') + grupo('gas', GAS_ORD.map((g) => [g, GAS_NOM[g], !okG.includes(g)]), okG.includes(E.gas) ? E.gas : '')
        + (!okG.length || todosV && MED_ORD.some((x) => !x.gases.length) ? `<p class="nota">${notaGas}${!okG.length ? ` ${t('Con esta medida no se eligen los gases.', 'With this measure gases are not chosen.')}` : ''}</p>` : !okG.includes(E.gas) ? `<p class="nota">${t('Esta medida no se da con esos gases; se ve con', 'This measure is not given for those gases; shown with')} ${GAS_NOM[okG[0]]}.</p>` : '');
      h += paso(t('Desde', 'Since'), 'resp:ini') + grupo('ini', INICIOS.map((y) => [y, y, okI.length < 2 || !okI.includes(y)]), okI.length > 1 && okI.includes(E.ini) ? E.ini : '')
        + (m0?.referencia != null ? `<p class="nota">${t(`Se mide respecto a ${+m0.referencia}.`, `Measured against ${+m0.referencia}.`)}</p>` : okI.length === 1 ? `<p class="nota">${t(`Cuenta desde ${okI[0]}.`, `Counts from ${okI[0]}.`)}</p>` : '')
        + (todosV && okI.length > 1 ? `<p class="nota">${t('Los criterios que no tienen ese año de partida usan el suyo.', 'Criteria without that starting year use their own.')}</p>` : '');
      h += paso(t('Años sin cifra', 'Years without a figure'), 'resp:hue') + grupo('hue', HUECOS.map(([k, l]) => [k, l, k === 'las_dos' ? !(dosH && E.rvis === 'reglas') : !okH.includes(k)]), regs.length === 2 ? 'las_dos' : regs[0] || '')
        + (E.rvis !== 'reglas' && E.hue === 'las_dos' && dosH ? `<p class="nota">${mapaV ? t('El mapa enseña una regla; las dos, en «comparar reglas».', 'The map shows one rule; both, in «compare rules».') : t('Esta vista enseña una regla; las dos, en «comparar reglas».', 'This view shows one rule; both, in «compare rules».')}</p>` : '');
      h += paso(t('Total o por habitante', 'Total or per person'), 'resp:hab') + casilla('pc', E.pc, t('por habitante', 'per person'))
        + (vis.length ? `<div class="metodo activo">${vis.map((mid) => `<b>${etqMet(mid)}</b>`).join('')}${btnTxt('resp:met', t('¿Qué mide?', 'What does it measure?'))}</div>` : c ? `<p class="nota">${t('Este criterio no se da por habitante.', 'This criterion is not given per person.')}</p>` : '');
    }
  }
  h += paso(t('Países', 'Countries'))
    + `<div class="an-buscar"><input id="pb" type="search" placeholder="${t('añadir país…', 'add country…')}" autocomplete="off" aria-label="${t('añadir país', 'add country')}"></div><div class="an-sug" id="ps"></div>`
    + `<div class="chips">${E.p.map((i) => `<span class="chip"><i style="background:${colorPais(i)}"></i>${nombre(porIso.get(i))}<button data-q="${i}" aria-label="${t('quitar', 'remove')} ${nombre(porIso.get(i))}">×</button></span>`).join('')}</div>`
    + `<div class="preajustes">${Object.keys(PRE).map((k) => `<button type="button" data-p="${k}">${k}</button>`).join('')}<button type="button" data-p="_">${t('vaciar', 'clear')}</button></div>`
    + (E.am === 'escenarios' ? `<p class="nota">${t('Cada país elegido sale en «Ámbito» para ver su escenario.', 'Each chosen country appears under «Scope» to see its scenario.')}</p>`
      : E.am === 'responsabilidad' && E.rvis === 'listado' ? `<p class="nota">${t('Cada país elegido es una columna del listado. Pulsa su nombre en la cabecera para ordenar las estimaciones por su puesto; otra vez, por su cuota; otra más, vuelve el orden por familias.', 'Each chosen country is a column of the list. Click its name in the header to sort the estimates by its rank; again, by its share; once more, back to the order by family.')}</p>`
      : E.am === 'responsabilidad' && E.rvis === 'todos' ? `<p class="nota">${window.matchMedia('(pointer: coarse)').matches
      ? t('Toca un país para abrir su ficha con todos los criterios. Sin países elegidos, salen los diez primeros con el criterio elegido.', 'Tap a country to open its card with every criterion. With no countries chosen, the top ten by the chosen criterion are shown.')
      : t('Pasa el ratón por un país para ver su ficha con todos los criterios; púlsalo para abrirla. Sin países elegidos, salen los diez primeros con el criterio elegido.', 'Hover over a country to see its card with every criterion; click to open it. With no countries chosen, the top ten by the chosen criterion are shown.')}</p>`
      : ['desacople', 'responsabilidad', 'relaciones', 'espacio'].includes(E.am) ? `<p class="nota">${window.matchMedia('(pointer: coarse)').matches
      ? t('Toca un país en la gráfica o en el mapa para ver su cifra; tócalo otra vez para seguirlo en todos los análisis.', 'Tap a country on the chart or map to see its figure; tap it again to follow it in every analysis.')
      : t('Pulsa un país en la gráfica o en el mapa para seguirlo en todos los análisis.', 'Click a country on the chart or map to follow it in every analysis.')}</p>` : '');
  opc.innerHTML = h;
  opcBoton.innerHTML = `<span>${t('Opciones', 'Options')}</span><small>${t('variables y países', 'variables and countries')} · ${E.p.length}</small><i aria-hidden="true"></i>`;
  opc.querySelectorAll('.pastillas button, #kid button').forEach((b) => b.addEventListener('click', () => {
    const g = b.parentElement.dataset.g || b.parentElement.id; E[g] = b.dataset.k;
    if (g === 'act') E.dpc = E.act !== 'pib_total';
    // escenarios: los atajos de la población y del horizonte ponen su palanca en un número
    if (g === 'ep' || g === 'ehz') E[g] = +E[g];
    if (g === 'num' && esEne(E.num) && esEne(E.den)) E.den = 'pob';
    // por energía, el CO2 de los combustibles (sin antorchas ni cemento) es el numerador por defecto cuando existe
    if (g === 'den' && E.den === 'ene_total_cons' && CO2_COMB && E.num === 'co2_fosil') E.num = CO2_COMB;
    montarOpciones(); montarMandos(); dibujar();
  }));
  opc.querySelectorAll('.atajos button').forEach((b) => b.addEventListener('click', () => { const [a, d] = ATAJOS[+b.dataset.i]; E.num = a; E.den = d; montarOpciones(); dibujar(); }));
  // escenarios: una tasa de referencia pone la palanca en su valor (en % al año, con dos decimales)
  opc.querySelectorAll('.sc-pre button').forEach((b) => b.addEventListener('click', () => { E[b.parentElement.dataset.g] = +b.dataset.v; montarOpciones(); montarMandos(); dibujar(); }));
  opc.querySelectorAll('[data-info]').forEach((b) => b.addEventListener('click', () => abrirInfo(b.dataset.info)));
  opc.querySelector('#spre')?.addEventListener('change', (e) => { E.pre = e.target.value; dibujar(); });
  ['lt', 'fac', 'med', 'dpc', 'est', 'elog'].forEach((k) => opc.querySelector(`#${k}`)?.addEventListener('change', (e) => { E[k] = e.target.checked; dibujar(); }));
  opc.querySelector('#pc')?.addEventListener('change', (e) => { E.pc = e.target.checked; montarOpciones(); dibujar(); });
  const pb = opc.querySelector('#pb'), ps = opc.querySelector('#ps');
  pb.addEventListener('input', () => { const q = sinTildes(pb.value.trim()); ps.innerHTML = q ? indice.filter((p) => sinTildes(p.es).includes(q) || sinTildes(p.en).includes(q)).slice(0, 7).map((p) => `<button data-a="${p.iso3}">${nombre(p)}</button>`).join('') : ''; });
  pb.addEventListener('keydown', (e) => { if (e.key === 'Enter') ps.querySelector('button')?.click(); });
  opc.onclick = (e) => {
    const a = e.target.closest('[data-a]'), q = e.target.closest('[data-q]'), pr = e.target.closest('[data-p]');
    if (a) E.p = [...new Set([...E.p, a.dataset.a])]; else if (q) E.p = E.p.filter((i) => i !== q.dataset.q);
    else if (pr) E.p = pr.dataset.p === '_' ? [] : PRE[pr.dataset.p].split(','); else return;
    montarOpciones(); dibujar();
  };
  if (fq) opc.querySelector(fq)?.focus();
}
// pulsar un país en una gráfica o un mapa: entra o sale de la selección común a todos los análisis
function alternar(iso) {
  if (tactilAn && !(ultToque.iso === iso && performance.now() - ultToque.t < 8000)) { ultToque = { iso, t: performance.now() }; return; }
  ultToque = { iso: null, t: 0 };
  E.p = E.p.includes(iso) ? E.p.filter((i) => i !== iso) : [...E.p, iso]; tip(null); montarOpciones(); dibujar(); }

// ───────── mandos de tiempo, siempre debajo de la gráfica ─────────
const mandos = document.getElementById('mandos');
let timer = null;
let _ancho = window.innerWidth, _alto = window.innerHeight;
// en el teléfono, la barra de direcciones cambia el alto al desplazar: solo un cambio de ancho (girar) redibuja
window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - _ancho) > 30 || (!ESTRECHA.matches && Math.abs(window.innerHeight - _alto) > 30)) { _ancho = window.innerWidth; _alto = window.innerHeight; medirLetra(); dibujar(true); } });
const UN_ANIO = ['relaciones', 'responsabilidad', 'espacio'];
function montarMandos() {
  parar();
  // escenarios (Juan, 3-dic-2026: «que se pueda mover como con palanca las variables»): las cuatro palancas, a la vista
  // encima de la gráfica, y la gráfica responde al arrastrar. La barra de mandos sube encima de la gráfica en este análisis
  // y vuelve debajo en los demás; los botones de la columna de opciones quedan como atajos.
  if (E.am === 'escenarios') {
    if (GRAF.previousElementSibling !== mandos) GRAF.before(mandos);
    mandos.classList.add('sc-arriba');
    const v = palancasEsc(), cur = { eg: +(v.g * 100).toFixed(2), er: +(v.r * 100).toFixed(2), ep: E.ep || 0, ehz: +E.ehz };
    mandos.innerHTML = `<div class="sc-palancas">${PALANCAS_ESC.map(([k, l, mn, mx, st]) => `<label class="sc-pal"><span class="sc-pal-t">${l}</span><output id="${k}v">${valPalEsc(k, cur[k])}</output>`
      + `<input type="range" id="${k}" min="${mn}" max="${mx}" step="${st}" value="${cur[k]}"><small id="${k}a">${ayudaPalEsc(k, cur[k])}</small></label>`).join('')}</div>`;
    mandos.querySelectorAll('input[type=range]').forEach((r) => r.addEventListener('input', () => {
      E[r.id] = +r.value;
      mandos.querySelector(`#${r.id}v`).textContent = valPalEsc(r.id, E[r.id]);
      mandos.querySelector(`#${r.id}a`).textContent = ayudaPalEsc(r.id, E[r.id]);
      opc.querySelectorAll(`.sc-pre[data-g="${r.id}"] button`).forEach((b) => b.setAttribute('aria-pressed', String(Math.abs(+b.dataset.v - E[r.id]) < 0.005)));
      opc.querySelectorAll(`.pastillas[data-g="${r.id}"] button`).forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.k === E[r.id])));
      dibujar(true);
    }));
    return;
  }
  if (GRAF.nextElementSibling !== mandos) GRAF.after(mandos);
  mandos.classList.remove('sc-arriba');
  if (UN_ANIO.includes(E.am)) {
    // espacio seguro y justo: desde el primer año del IDH (1870)
    const min = E.am === 'responsabilidad' ? 1851 : E.am === 'espacio' ? ES_A0 : 1800;
    E.a = Math.max(min, Math.min(2023, E.a));
    mandos.innerHTML = `<button class="boton" id="play" type="button" aria-label="${t('Reproducir', 'Play')}">▶</button><span class="anio-grande" id="ya">${E.a}</span><input type="range" id="ra" min="${min}" max="2023" value="${E.a}" aria-label="${t('Año', 'Year')}">`;
  } else {
    mandos.innerHTML = `<button class="boton" id="play" type="button" aria-label="${t('Reproducir', 'Play')}">▶</button><span class="anio-grande" id="ya">${E.a0}–${E.a1}</span>
      <div class="rango"><input type="range" id="ra0" min="1750" max="2019" value="${E.a0}" aria-label="${t('Desde', 'From')}"><input type="range" id="ra1" min="1760" max="2024" value="${E.a1}" aria-label="${t('Hasta', 'To')}"></div>`;
  }
  mandos.querySelectorAll('input[type=range]').forEach((r) => r.addEventListener('input', () => {
    parar();
    if (r.id === 'ra') E.a = +r.value;
    if (r.id === 'ra0') E.a0 = Math.min(+r.value, E.a1 - 5);
    if (r.id === 'ra1') E.a1 = Math.max(+r.value, E.a0 + 5);
    mandos.querySelector('#ya').textContent = r.id === 'ra' ? E.a : `${E.a0}–${E.a1}`;
    dibujar(true);
  }));
  mandos.querySelector('#play').addEventListener('click', () => (timer ? parar() : correr()));
}
function correr() {
  const ra = mandos.querySelector('#ra'), ra1 = mandos.querySelector('#ra1');
  mandos.querySelector('#play').textContent = '❚❚';
  if (ra) { if (E.a >= 2023) E.a = +ra.min; } else if (E.a1 >= 2024) E.a1 = E.a0 + 10;
  timer = d3.interval(() => {
    if (ra) { E.a++; ra.value = E.a; mandos.querySelector('#ya').textContent = E.a; if (E.a >= 2023) parar(); }
    else { E.a1++; ra1.value = E.a1; mandos.querySelector('#ya').textContent = `${E.a0}–${E.a1}`; if (E.a1 >= 2024) parar(); }
    dibujar(true);
  }, ra ? 140 : 90);
}
function parar() { if (timer) { timer.stop(); timer = null; } const b = mandos.querySelector('#play'); if (b) b.textContent = '▶'; }

// ───────── utilidades de dibujo ─────────
const G = document.getElementById('grafico');
const GRAF = G.parentElement;
let CSV = [];
const vacio = (a, b) => { G.innerHTML = `<div class="vacio-an"><b>${a}</b>${b}</div>`; };
// la gráfica y sus mandos caben en la pantalla sin mover la página: el alto sale del sitio que queda
function ajustarAlto() {
  // móvil: la gráfica no cabe con los mandos en la pantalla (va debajo de los análisis y las opciones). La caja crece con
  // sus selectores y su leyenda, y el dibujo tiene un alto fijo según la pantalla (--alto-plot, css/analisis.css), más
  // alto en responsabilidad (mapa y ranking uno encima del otro) y en recesiones (barras y reparto, también apilados)
  if (ESTRECHA.matches) {
    const variasFacetas = E.p.length > 2 && (E.am === 'factores' || (E.am === 'intensidades' && E.fac));
    const k = E.am === 'responsabilidad' && E.rvis === 'mapa' ? 0.8 : variasFacetas ? 0.72 : E.am === 'recesiones' || E.am === 'escenarios' ? 0.64 : 0.5;
    GRAF.style.height = 'auto';
    GRAF.style.setProperty('--alto-plot', `${Math.round(Math.max(300, Math.min(620, _alto * k)))}px`);
    return;
  }
  const top = GRAF.getBoundingClientRect().top + window.scrollY;
  // los mandos cuentan si van debajo de la gráfica (en escenarios van encima y ya están en «top»)
  const mh = mandos.offsetHeight && GRAF.nextElementSibling === mandos ? mandos.offsetHeight + 10 : 0;
  GRAF.style.height = `${Math.max(340, Math.floor(window.innerHeight - top - mh - 10))}px`;
}
function titulo(html) { document.getElementById('pregunta').innerHTML = html; ajustarAlto(); }
function armar(arriba = '', abajo = '') {
  G.innerHTML = `${arriba ? `<div class="g-arriba">${arriba}</div>` : ''}<div class="g-plot"></div>${abajo ? `<div class="g-abajo">${abajo}</div>` : ''}`;
  return G.querySelector('.g-plot');
}
function svgEn(cont) {
  const W = Math.max(240, Math.floor(cont.clientWidth)), H = Math.max(140, Math.floor(cont.clientHeight));
  const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H);
  return { svg, W, H };
}
let nTrama = 0;
function tramas(svg, suave = false) {
  const id = ++nTrama, defs = svg.append('defs');
  defs.append('pattern').attr('id', `est${id}`).attr('width', 6).attr('height', 6).attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', 'rotate(45)')
    .append('rect').attr('width', suave ? 1.4 : 1.7).attr('height', 6).attr('fill', '#fff').attr('opacity', suave ? 0.6 : 0.8);
  return { est: `url(#est${id})` };
}
// marcas de un eje numérico: cuántas caben según la letra; en logaritmos, 1-2-5, solo potencias o una de cada varias
function marcas(sc, log, largo, horiz) {
  if (!log) {
    const n = Math.max(2, Math.min(10, Math.floor(largo / (horiz ? F.fe * 7 : F.fe * 2.8))));
    return { vals: sc.ticks(n), f: (v) => fmt(v) };
  }
  const [lo, hi] = d3.extent(sc.domain());
  const dec = Math.max(0.3, Math.log10(hi / lo)), porDec = largo / dec;
  const need = horiz ? anchoTxt(fmt(hi), F.fe) + F.fe * 1.2 : F.fe * 1.6;
  const mults = porDec > need * 3.4 ? [1, 2, 5] : [1];
  const pasoE = porDec > need ? 1 : Math.ceil(need / porDec);
  const vals = [];
  for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) {
    if (pasoE > 1 && ((e % pasoE) + pasoE) % pasoE) continue;
    mults.forEach((mm) => { const v = +(mm * 10 ** e).toPrecision(6); if (v >= lo * 0.9999 && v <= hi * 1.0001) vals.push(v); });
  }
  return { vals: vals.length ? vals : [lo, hi], f: (v) => fmt(v) };
}
const margenIzq = (my) => Math.ceil(d3.max(my.vals, (v) => anchoTxt(my.f(v), F.fe)) || 16) + 12;
// margen derecho para que la última cifra del eje horizontal no se corte
const margenDer = (x, m) => Math.max(m, Math.ceil(anchoTxt(fmt(d3.max(x.domain())), F.fe) / 2) + 4);
// rótulos de países junto a sus puntos sin pisarse ni salirse: a la derecha, a la izquierda, arriba o abajo
function etiquetar(svg, items, W, H) {
  const hh = F.fe * 1.2, puestas = [];
  const caja = ([x, y, a], w) => ({ x0: a === 'start' ? x : x - w, x1: a === 'start' ? x + w : x, y0: y - hh / 2, y1: y + hh / 2 });
  const choca = (b) => b.x0 < 1 || b.x1 > W - 1 || b.y0 < 0 || b.y1 > H || puestas.some((q) => b.x0 < q.x1 && b.x1 > q.x0 && b.y0 < q.y1 && b.y1 > q.y0);
  items.forEach((it) => {
    const w = anchoTxt(it.txt, F.fe, 'txt', 600) + 2, r = it.r || 0;
    const cands = [[it.x + r + 3, it.y, 'start'], [it.x - r - 3, it.y, 'end'], [it.x + r * 0.6 + 2, it.y - r - hh * 0.55, 'start'], [it.x + r * 0.6 + 2, it.y + r + hh * 0.55, 'start'], [it.x - r * 0.6 - 2, it.y - r - hh * 0.55, 'end'], [it.x - r * 0.6 - 2, it.y + r + hh * 0.55, 'end']];
    let c = cands.find((q) => !choca(caja(q, w)));
    if (!c) {
      const base = caja(cands[0], w).x1 > W - 1 ? cands[1] : cands[0];
      for (const k of [1, -1, 2, -2, 3, -3, 4, -4]) { const q = [base[0], it.y + k * hh, base[2]]; if (!choca(caja(q, w))) { c = q; break; } }
      c ||= base;
    }
    puestas.push(caja(c, w));
    svg.append('text').attr('class', 'etq-pais').attr('x', c[0]).attr('y', c[1]).attr('dy', '0.35em').attr('text-anchor', c[2]).text(it.txt);
  });
}
// eje de años: siempre el primero y el último; fuera las marcas intermedias que los pisarían
function ejeAnios(svg, x, yPx, a0, a1) {
  const lw = anchoTxt('0000', F.fe) + F.fe;
  const largo = Math.abs(x(a1) - x(a0));
  const n = Math.floor(largo / (lw * 1.9));
  const lejos = lw * 1.25;
  const mid = n >= 2 ? d3.ticks(a0, a1, Math.min(n, 12)).filter((v) => Number.isInteger(v) && v > a0 && v < a1 && x(v) - x(a0) >= lejos && x(a1) - x(v) >= lejos) : [];
  return svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${yPx})`)
    .call(d3.axisBottom(x).tickValues(a1 > a0 ? [a0, ...mid, a1] : [a0]).tickFormat(d3.format('d')).tickSizeOuter(0));
}
function rejillaY(svg, y, my, m, W) {
  svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(my.vals).tickSize(-(W - m.l - m.r)).tickFormat(''));
  svg.append('g').attr('class', 'eje').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(my.vals).tickFormat(my.f).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
}
function leer(html, honradez) { document.getElementById('leer').innerHTML = html; document.getElementById('honradez').innerHTML = `<b>${t('Para leerlo bien', 'Read it right')}.</b> ${honradez}`; }
// lo estimado: al abrir se dibuja igual que lo demás; con «señalar lo estimado», hueco, trazos blancos o rayado
const SIN_SENAL = t('Lo estimado se dibuja como lo demás; «señalar lo estimado» lo distingue y el CSV lo dice siempre. ', 'Estimated figures are drawn like the rest; «mark estimated figures» sets them apart and the CSV always flags them. ');
const hueco = () => (E.est ? t('Punto hueco: al menos una de las cifras es estimada (por CHE o por la base de la que se toma). ', 'Hollow point: at least one figure is estimated (by CHE or by the source dataset). ') : SIN_SENAL);
const marcaTxt = (e) => (e & EST ? ` <span class="t-est">${t('con cifra estimada', 'with an estimated figure')}</span>` : '')
  + (e & COTA ? ` <span class="t-parcial">${COTA_TXT.min}</span>` : '') + (e & COTAX ? ` <span class="t-parcial">${COTA_TXT.max}</span>` : '');
// cifra con su signo de cota delante (≥ cota mínima, ≤ cota máxima), para tablas y lecturas
const fmtCota = (v, e, d) => (v == null ? fmt(v) : `${e & COTA ? '≥ ' : e & COTAX ? '≤ ' : ''}${fmt(v, d)}`);
const cotaCSV = (e) => (e & COTA ? t('mínima', 'lower') : e & COTAX ? t('máxima', 'upper') : '');
// una línea corta con lo que queda sin cifra y por qué: energía que solo es una cota (en las descomposiciones), o consumo
// que no sirve de denominador
function lineaSin(nP, nM, que) {
  const n = nP + nM; if (!n) return '';
  const rP = t('la energía es solo una cota mínima (algún combustible aún no tiene cifra en la base)', 'energy is only a lower bound (some fuel has no figure yet in the dataset)');
  const rM = t('consumo aparente negativo o menor del 2 % de la producción', 'apparent consumption negative or below 2 % of production');
  return nota1(`${fmt(n)} ${que}: ${nP && nM ? `${fmt(nP)} ${t('por', 'from')} ${rP}; ${fmt(nM)} ${t('por', 'from')} ${rM}` : nP ? rP : rM}`);
}
// cuenta las cifras sin valor por cada razón: [parciales, consumo frágil]
const cuentaSin = (lista) => [lista.filter((e) => e & PARC).length, lista.filter((e) => !(e & PARC) && e & MAL).length];
const pct = (v) => `${v > 0 ? '+' : ''}${fmt(v, 2)} %`;
const fmtC = (v) => (Math.abs(v) >= 1e9 ? `${fmt(v / 1e9)} ${t('mil M', 'bn')}` : Math.abs(v) >= 1e6 ? `${fmt(v / 1e6)} M` : fmt(v));
// correlación: Pearson y Spearman (rangos medios en los empates)
function pearson(a, b) {
  const ma = d3.mean(a), mb = d3.mean(b); let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < a.length; i++) { const da = a[i] - ma, db = b[i] - mb; sab += da * db; saa += da * da; sbb += db * db; }
  return saa && sbb ? sab / Math.sqrt(saa * sbb) : null;
}
function rangos(v) {
  const o = v.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]), r = new Array(v.length);
  for (let k = 0; k < o.length;) { let j = k; while (j + 1 < o.length && o[j + 1][0] === o[k][0]) j++; for (let q = k; q <= j; q++) r[o[q][1]] = (k + j) / 2; k = j + 1; }
  return r;
}
const spearman = (a, b) => pearson(rangos(a), rangos(b));
// tramos de línea que tocan un año con la bandera pedida
function tramosCon(f, vis, bit) {
  const out = []; let cur = null;
  for (let i = 0; i < f.length - 1; i++) {
    const a = f[i], b = f[i + 1];
    if (vis(a) && vis(b) && ((a.e | b.e) & bit)) { if (!cur) { cur = [a]; out.push(cur); } cur.push(b); } else cur = null;
  }
  return out;
}
function facetas(plot, titulos, aspecto = 1.7) {
  const n = titulos.length, W = plot.clientWidth, H = plot.clientHeight;
  let cols = 1, mejor = 0;
  for (let c = 1; c <= n; c++) { const s = Math.min(W / c / aspecto, H / Math.ceil(n / c)); if (s > mejor + 0.5) { mejor = s; cols = c; } }
  plot.innerHTML = `<div class="facetas" style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${Math.ceil(n / cols)},minmax(0,1fr))">${titulos.map((h) => `<div class="faceta"><h4>${h}</h4><div class="lienzo"></div></div>`).join('')}</div>`;
  return [...plot.querySelectorAll('.faceta .lienzo')];
}
const muestra = (extra, col = '#15181e', dash = '') => `<svg class="mues" viewBox="0 0 28 10" aria-hidden="true"><line x1="0" y1="5" x2="28" y2="5" stroke="${col}" stroke-width="3" ${dash ? `stroke-dasharray="${dash}"` : ''}/>${extra}</svg>`;
const M_EST = '<line x1="0" y1="5" x2="28" y2="5" stroke="#fff" stroke-width="1.6" stroke-dasharray="4 4"/>';
// punteado de las cotas (algún combustible aún sin cifra en la base), en proporción al grosor de la línea
const DASH_COTA = (w) => `${(w * 0.35).toFixed(1)} ${(w * 1.5).toFixed(1)}`;
// punto con cota (relaciones): relleno claro y borde punteado
const PUNTO_COTA = '<svg class="mues" viewBox="0 0 14 14" style="width:14px" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="#8a8f98" fill-opacity=".3" stroke="#15181e" stroke-width="1.5" stroke-dasharray="2 1.6"/></svg>';
// cota: bits de cota presentes en unas series [{f: [{v, e}]}]
const cotasDe = (series) => series.reduce((s, q) => s | q.f.reduce((a, d) => a | (d.v != null ? d.e & COT : 0), 0), 0);
function leyendaLineas({ ref, cota = 0 }) {
  const h = (E.est ? `<span>${muestra('')}${t('cifras de fuente', 'source figures')}</span><span>${muestra(M_EST)}${t('con alguna cifra estimada', 'with an estimated figure')}</span>` : '')
    + (cota & COTA ? `<span>${muestra('', '#15181e', DASH_COTA(3))}${COTA_TXT.min}</span>` : '')
    + (cota & COTAX ? `<span>${muestra('', '#15181e', DASH_COTA(3))}${COTA_TXT.max}</span>` : '')
    + (ref ? `<span>${muestra('', '#8a8f98', '6 4')}${t('mediana de los países con cifra', 'median of countries with a figure')}</span>` : '');
  return h ? `<div class="leyenda">${h}</div>` : '';
}

// gráfica de líneas en el tiempo: rótulos al final de cada línea; trazos blancos en lo estimado si se pide señalarlo
function graficoLineas(cont, o) {
  const { svg, W, H } = svgEn(cont);
  const vis = (d) => d != null && d.v != null && Number.isFinite(d.v) && (!o.log || d.v > 0);
  const dentro = (d) => d.y >= o.a0 && d.y <= o.a1;
  const todas = [...o.series, ...(o.ref ? [o.ref] : [])];
  const todos = todas.flatMap((s) => s.f).filter((d) => vis(d) && dentro(d));
  if (!todos.length) { svg.append('text').attr('x', W / 2).attr('y', H / 2).attr('text-anchor', 'middle').attr('class', 'rotulo-slab').text(t('Sin cifras en este tramo', 'No figures in this span')); return null; }
  const lw = Math.max(2.2, F.fe / 5);
  const ult = (f) => { for (let i = f.length - 1; i >= 0; i--) if (vis(f[i]) && dentro(f[i])) return f[i]; return null; };
  const m = { t: Math.round(F.fe * (o.unidad ? 2 : 0.9)), b: Math.round(F.fe * 2.3), r: Math.ceil(anchoTxt('0000', F.fe) / 2 + 6), l: 40 };
  const etq = [];
  if (o.finales) {
    todas.forEach((s) => { const u = ult(s.f); if (u) etq.push({ s, u, txt: `${s.nom} ${fmtCota(u.v, u.e)}`, col: s.col || '#8a8f98' }); });
    if (etq.length) m.r = Math.min(Math.round(W * 0.34), Math.ceil(d3.max(etq, (e) => anchoTxt(e.txt, F.fl, 'slab', 700))) + Math.round(F.fe * 1.8));
    // pantalla estrecha: si un rótulo no cabe, se recorta el nombre y se conserva la cifra
    const cabe = m.r - Math.round(F.fe * 1.2);
    etq.forEach((e) => { if (anchoTxt(e.txt, F.fl, 'slab', 700) > cabe) { const v = ` ${fmtCota(e.u.v, e.u.e)}`; e.txt = recorta(e.s.nom, F.fl, Math.max(24, cabe - anchoTxt(v, F.fl, 'slab', 700)), 'slab', 700) + v; } });
  }
  const ext = o.dominio || d3.extent(todos, (d) => d.v);
  const y = o.log ? d3.scaleLog().domain([ext[0], ext[1] > ext[0] ? ext[1] : ext[0] * 10]) : d3.scaleLinear().domain([Math.min(0, ext[0]), ext[1] > 0 ? ext[1] * 1.04 : 1]);
  y.range([H - m.b, m.t]).nice();
  const my = marcas(y, o.log, H - m.t - m.b, false);
  m.l = Math.max(margenIzq(my), Math.ceil(anchoTxt('0000', F.fe) / 2) + 6);
  const x = d3.scaleLinear([o.a0, o.a1], [m.l, W - m.r]);
  rejillaY(svg, y, my, m, W);
  ejeAnios(svg, x, H - m.b, o.a0, o.a1);
  if (o.unidad) svg.append('text').attr('class', 'rotulo').attr('x', m.l + 4).attr('y', m.t - Math.round(F.fe * 0.6)).text(o.unidad);
  // la línea firme solo donde la cifra no es una cota; los tramos que tocan una cota, punteados del mismo color
  const firme = (d) => vis(d) && !(d.e & COT);
  const linea = d3.line().defined(firme).x((d) => x(d.y)).y((d) => y(d.v));
  const tramo = d3.line().x((d) => x(d.y)).y((d) => y(d.v));
  const dibuja = (s, col, ancho, dash) => {
    const f = s.f.filter(dentro);
    svg.append('path').datum(f).attr('d', linea).attr('fill', 'none').attr('stroke', col).attr('stroke-width', ancho).attr('stroke-linejoin', 'round').attr('stroke-dasharray', dash || null);
    tramosCon(f, vis, COT).forEach((tr) => svg.append('path').attr('d', tramo(tr)).attr('fill', 'none').attr('stroke', col).attr('stroke-width', ancho).attr('stroke-linecap', 'round').attr('stroke-dasharray', DASH_COTA(ancho)));
    f.forEach((d, i) => { if (vis(d) && !vis(f[i - 1]) && !vis(f[i + 1])) svg.append('circle').attr('cx', x(d.y)).attr('cy', y(d.v)).attr('r', ancho * 1.3).attr('fill', (d.e & EST && E.est) || d.e & COT ? '#fff' : col).attr('stroke', col).attr('stroke-width', ancho * 0.7); });
    if (E.est) tramosCon(f, vis, EST).forEach((tr) => svg.append('path').attr('d', tramo(tr)).attr('fill', 'none').attr('stroke', '#fff').attr('stroke-width', ancho * 0.5).attr('stroke-dasharray', `${ancho * 1.7} ${ancho * 1.7}`));
  };
  if (o.ref) dibuja(o.ref, '#8a8f98', lw * 0.85, `${lw * 2.6} ${lw * 1.8}`);
  o.series.forEach((s) => dibuja(s, s.col, lw));
  if (etq.length) {
    const gap = F.fl * 1.12, fondo = H - m.b, techo = m.t;
    etq.forEach((e) => { e.y0 = y(e.u.v); e.yy = e.y0; });
    etq.sort((a, b) => a.yy - b.yy);
    for (let i = 1; i < etq.length; i++) if (etq[i].yy - etq[i - 1].yy < gap) etq[i].yy = etq[i - 1].yy + gap;
    if (etq[etq.length - 1].yy > fondo) { etq[etq.length - 1].yy = fondo; for (let i = etq.length - 2; i >= 0; i--) if (etq[i + 1].yy - etq[i].yy < gap) etq[i].yy = etq[i + 1].yy - gap; }
    if (etq[0].yy < techo) { etq[0].yy = techo; for (let i = 1; i < etq.length; i++) if (etq[i].yy - etq[i - 1].yy < gap) etq[i].yy = etq[i - 1].yy + gap; }
    const xl = W - m.r + F.fe * 1.1;
    etq.forEach((e) => {
      svg.append('path').attr('d', `M${x(e.u.y) + lw},${e.y0}L${xl - 4},${e.yy}`).attr('fill', 'none').attr('stroke', e.col).attr('stroke-width', 1);
      svg.append('text').attr('class', 'etq-fin').attr('x', xl).attr('y', e.yy).attr('dy', '0.35em').attr('fill', e.col).text(e.txt);
    });
  }
  const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#15181e').style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', Math.max(1, W - m.l - m.r)).attr('height', Math.max(1, H - m.t - m.b)).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const yr = Math.max(o.a0, Math.min(o.a1, Math.round(x.invert(d3.pointer(ev)[0]))));
      regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
      const filas = todas.map((s) => ({ s, d: s.f.find((q) => q.y === yr) })).filter((r) => vis(r.d)).sort((a, b) => b.d.v - a.d.v);
      tip(`<b>${yr}</b>${filas.map((r) => `<div class="t-proc"><i class="t-cuad" style="background:${r.s.col || '#8a8f98'}"></i>${r.s.nom}: <span class="t-num">${fmt(r.d.v)}</span> ${o.unidad || ''}${r.d.n ? ` (${r.d.n} ${t('países', 'countries')})` : ''}${marcaTxt(r.d.e)}</div>`).join('') || `<div class="t-proc">${t('Sin cifra ese año', 'No figure that year')}</div>`}`, ev);
    })
    .on('mouseleave', () => { regla.style('display', 'none'); tip(null); });
  return { x, y, m, W, H };
}

// mapa del mundo (Equal Earth, sin la Antártida) con color, tramas, selección, lectura y clic
let MUNDO = null;
async function mundo() {
  if (!MUNDO) {
    const g = await geoMundo();
    MUNDO = { type: 'FeatureCollection', features: g.fc.features.filter((f) => f.iso3 !== 'ATA') };
  }
  return MUNDO;
}
function centro(path, f) {
  if (f.geometry.type !== 'MultiPolygon') return path.centroid(f);
  let mejor = null, am = -1;
  f.geometry.coordinates.forEach((c) => { const g = { type: 'Polygon', coordinates: c }; const a = d3.geoArea(g); if (a > am) { am = a; mejor = g; } });
  return path.centroid(mejor);
}
async function mapa(cont, { color, trama = () => 0, tipF, abajo = 0 }) {
  const fc = await mundo();
  const { svg, W, H } = svgEn(cont);
  const proj = d3.geoEqualEarth().fitExtent([[2, 2], [W - 2, H - 2 - abajo]], fc);
  const path = d3.geoPath(proj);
  const tr = tramas(svg, true);
  const conIso = (f) => f.iso3 && porIso.has(f.iso3);
  svg.append('path').attr('d', path({ type: 'Sphere' })).attr('fill', '#f6f3ec').attr('stroke', '#d8d3c8');
  svg.append('g').selectAll('path').data(fc.features).join('path').attr('d', path).attr('fill', (f) => (f.iso3 ? color(f.iso3) : SIN)).attr('stroke', '#fff').attr('stroke-width', 0.6)
    .attr('class', (f) => (conIso(f) ? 'pais-mapa' : null))
    .on('mousemove', (ev, f) => { const h = conIso(f) ? tipF(f.iso3) : null; if (h) tip(h, ev); else tip(null); })
    .on('mouseleave', () => tip(null))
    .on('click', (ev, f) => { if (conIso(f)) alternar(f.iso3); });
  // rayado de lo estimado, solo con «señalar lo estimado»
  if (E.est) svg.append('g').attr('pointer-events', 'none').selectAll('path').data(fc.features.filter((f) => f.iso3 && trama(f.iso3) & EST)).join('path').attr('d', path).attr('fill', tr.est);
  svg.append('g').attr('pointer-events', 'none').selectAll('path').data(fc.features.filter((f) => E.p.includes(f.iso3))).join('path').attr('d', path).attr('fill', 'none').attr('stroke', '#15181e').attr('stroke-width', Math.max(1.6, F.fe / 7));
  return { svg, W, H, proj, path, fc };
}

// ───────── 1 relaciones: dos variables frente a frente y su correlación ─────────
async function relaciones() {
  await cargarPaneles([...VARS[E.x].need, ...VARS[E.y].need, 'pob']);
  titulo(`${t('¿Cómo se relacionan', 'How do')} <b>${vl(E.x)}</b> ${t('y', 'and')} <b>${vl(E.y)}</b> ${t('en', 'relate in')} ${E.a}?`);
  const X = VARS[E.x], Y = VARS[E.y];
  const todos = indice.map((p) => { const [xv, ex] = X.f(p.iso3, E.a), [yv, ey] = Y.f(p.iso3, E.a), [pv] = val('pob', p.iso3, E.a); return { iso: p.iso3, p, x: xv, y: yv, e: ex | ey, pob: pv }; });
  const pts = todos.filter((d) => d.x != null && d.y != null && Number.isFinite(d.x) && Number.isFinite(d.y) && (!E.lx || d.x > 0) && (!E.ly || d.y > 0));
  // países que se quedan sin punto porque su consumo no sirve de denominador; los que tienen una cota (algún combustible
  // aún sin cifra en la base) se dibujan con borde punteado y no entran en la correlación
  const [nP, nM] = cuentaSin(todos.filter((d) => d.x == null || d.y == null).map((d) => d.e));
  const ptsC = pts.filter((d) => !(d.e & COT)), nCota = pts.length - ptsC.length;
  // notas de una línea: Singapur (si está elegido o es el extremo de un eje con energía), antorchas, GEI sin suelo
  const conEne = (V) => V.need.includes('ene_total_cons');
  const extremo = (k) => pts.length && [d3.least(pts, (d) => d[k]), d3.greatest(pts, (d) => d[k])].some((d) => d.iso === 'SGP');
  const verSGP = (conEne(X) || conEne(Y)) && (E.p.includes('SGP') || (conEne(X) && extremo('x')) || (conEne(Y) && extremo('y')));
  const notas = (verSGP ? nota1(NOTA_SGP) : '') + (!CO2_COMB && (E.x === 'co2_ene' || E.y === 'co2_ene') ? nota1(NOTA_ANTORCHA) : '') + ([...X.need, ...Y.need].includes('co2e_sin_suelo') ? nota1(NOTA_SUELO) : '');
  CSV = pts.map((d) => ({ pais: d.p.es, iso3: d.iso, anio: E.a, [E.x]: d.x, [E.y]: d.y, estimado: d.e & EST ? 'sí' : 'no', cota: cotaCSV(d.e) }));
  let corr = '', rho = null, r = null;
  if (ptsC.length >= 3) {
    const tx = (v) => (E.lx ? Math.log10(v) : v), ty = (v) => (E.ly ? Math.log10(v) : v);
    rho = spearman(ptsC.map((d) => d.x), ptsC.map((d) => d.y)); r = pearson(ptsC.map((d) => tx(d.x)), ptsC.map((d) => ty(d.y)));
    const sobre = E.lx && E.ly ? t('sobre logaritmos', 'on logs') : E.lx || E.ly ? t('sobre lo dibujado: un eje en log', 'as drawn: one log axis') : t('sobre los valores', 'on the values');
    corr = `<span class="corr">Spearman ρ <b>${fmt(rho, 2)}</b> · Pearson r <b>${fmt(r, 2)}</b> <small>(${sobre})</small> · ${ptsC.length} ${t('países', 'countries')}${nCota ? ` <small>(${t(`sin ${nCota} con cota`, `without ${nCota} with a bound`)})</small>` : ''}</span>`;
  }
  const arriba = `<span class="nota">${t('eje vertical', 'vertical axis')}</span>${selVars('ey', E.y)}<label class="chk"><input type="checkbox" id="ly" ${E.ly ? 'checked' : ''}> log</label>${corr}`;
  const abajo = `<div class="eje-x-abajo"><span class="nota">${t('eje horizontal', 'horizontal axis')}</span>${selVars('ex', E.x)}<label class="chk"><input type="checkbox" id="lx" ${E.lx ? 'checked' : ''}> log</label></div>`
    + `<div class="leyenda ley-centro">${REGS.map((rg) => `<span><i class="cuad" style="background:${colReg(rg)}"></i>${rg}</span>`).join('')}${E.est ? `<span><i class="cuad hueco"></i>${t('alguna cifra estimada', 'an estimated figure')}</span>` : ''}${nCota ? `<span>${PUNTO_COTA}${t(`cota (${nCota}): algún combustible aún no tiene cifra en la base; fuera de la correlación`, `bound (${nCota}): some fuel has no figure yet in the dataset; left out of the correlation`)}</span>` : ''}${lineaSin(nP, nM, t(`países sin punto en ${E.a}`, `countries with no point in ${E.a}`))}${notas}</div>`
    + citaWD(t('Sobre la relación a largo plazo entre bienestar, crecimiento y emisiones:', 'On the long-run relationship between wellbeing, growth and emissions:'), t('figura 8 (IDH aumentado y emisiones por habitante)', 'Fig. 8 (augmented HDI and emissions per person)'));
  const plot = armar(arriba, abajo);
  G.querySelector('#ex').addEventListener('change', (e) => { E.x = e.target.value; dibujar(); });
  G.querySelector('#ey').addEventListener('change', (e) => { E.y = e.target.value; dibujar(); });
  G.querySelector('#lx').addEventListener('change', (e) => { E.lx = e.target.checked; dibujar(); });
  G.querySelector('#ly').addEventListener('change', (e) => { E.ly = e.target.checked; dibujar(); });
  const { svg, W, H } = svgEn(plot);
  if (pts.length < 3) { svg.append('text').attr('x', W / 2).attr('y', H / 2).attr('text-anchor', 'middle').attr('class', 'rotulo-slab').text(t(`Solo ${pts.length} países con las dos cifras en ${E.a}: prueba otro año o quita el logaritmo`, `Only ${pts.length} countries with both figures in ${E.a}: try another year or drop the log`)); leer('', hueco()); return; }
  const m = { t: Math.round(F.fe * 1.9), r: Math.round(F.fe * 1.5), b: Math.round(F.fe * 2.4), l: 40 };
  const ex = d3.extent(pts, (d) => d.x), ey = d3.extent(pts, (d) => d.y);
  const y = (E.ly ? d3.scaleLog().domain(ey[1] > ey[0] ? ey : [ey[0] / 2, ey[0] * 2]) : d3.scaleLinear().domain([Math.min(0, ey[0]), ey[1] > 0 ? ey[1] : 1])).range([H - m.b, m.t]).nice();
  const my = marcas(y, E.ly, H - m.t - m.b, false);
  m.l = margenIzq(my);
  const x = (E.lx ? d3.scaleLog().domain(ex[1] > ex[0] ? ex : [ex[0] / 2, ex[0] * 2]) : d3.scaleLinear().domain([Math.min(0, ex[0]), ex[1] > 0 ? ex[1] : 1])).nice();
  m.r = margenDer(x, m.r); x.range([m.l, W - m.r]);
  const mx = marcas(x, E.lx, W - m.l - m.r, true);
  rejillaY(svg, y, my, m, W);
  svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(mx.vals).tickFormat(mx.f).tickSizeOuter(0));
  svg.append('text').attr('class', 'rotulo').attr('x', W - m.r).attr('y', H - m.b - F.fe * 0.6).attr('text-anchor', 'end').text(X.u);
  svg.append('text').attr('class', 'rotulo').attr('x', m.l + 6).attr('y', m.t - F.fe * 0.6).text(Y.u);
  svg.append('text').attr('class', 'marca-agua').attr('x', W - m.r - 8).attr('y', m.t + Math.min(H * 0.16, W * 0.09)).attr('text-anchor', 'end').style('font-size', `${Math.round(Math.min(H * 0.18, W * 0.1))}px`).text(E.a);
  const rad = d3.scaleSqrt().domain([0, d3.max(pts, (d) => d.pob || 0) || 1]).range([Math.max(2.5, F.fe * 0.22), Math.max(16, Math.min(W, H) * 0.055)]);
  const okX = (v) => v != null && (!E.lx || v > 0), okY = (v) => v != null && (!E.ly || v > 0);
  E.p.forEach((iso) => {
    const tr = [];
    for (let yy = Math.max(1800, E.a - 60); yy <= E.a; yy++) { const [a] = X.f(iso, yy), [b] = Y.f(iso, yy); if (okX(a) && okY(b)) tr.push([x(a), y(b)]); else if (tr.length && tr[tr.length - 1] !== null) tr.push(null); }
    const segs = []; let cur = [];
    tr.forEach((p) => { if (p) cur.push(p); else { if (cur.length > 1) segs.push(cur); cur = []; } });
    if (cur.length > 1) segs.push(cur);
    segs.forEach((sg) => svg.append('path').attr('d', d3.line()(sg)).attr('fill', 'none').attr('stroke', colorPais(iso)).attr('stroke-width', Math.max(1.6, F.fe / 7)).attr('opacity', 0.8));
  });
  svg.append('g').selectAll('circle').data(pts.slice().sort((a, b) => (b.pob || 0) - (a.pob || 0))).join('circle')
    .attr('cx', (d) => x(d.x)).attr('cy', (d) => y(d.y)).attr('r', (d) => rad(d.pob || 0)).style('cursor', 'pointer')
    .attr('fill', (d) => (d.e & EST && E.est ? '#fff' : colReg(d.p.regm))).attr('fill-opacity', (d) => (d.e & EST && E.est ? 1 : d.e & COT ? 0.3 : 0.78))
    .attr('stroke', (d) => (E.p.includes(d.iso) || d.e & COT ? '#15181e' : colReg(d.p.regm))).attr('stroke-width', (d) => (E.p.includes(d.iso) ? 2.6 : d.e & COT ? 1.5 : 1.3))
    .attr('stroke-dasharray', (d) => (d.e & COT ? '2 1.6' : null))
    .on('mousemove', (ev, d) => tip(`<b>${nombre(d.p)}</b> · ${E.a}<br>${vl(E.x)}: <span class="t-num">${fmt(d.x)}</span> ${X.u}<br>${vl(E.y)}: <span class="t-num">${fmt(d.y)}</span> ${Y.u}${marcaTxt(d.e)}`, ev))
    .on('mouseleave', () => tip(null)).on('click', (ev, d) => alternar(d.iso));
  etiquetar(svg, pts.filter((d) => E.p.includes(d.iso)).map((d) => ({ x: x(d.x), y: y(d.y), r: rad(d.pob || 0), txt: nombre(d.p) })), W, H);
  leer(`<p>${t(`${ptsC.length} países con las dos cifras en ${E.a}${nCota ? ` (y ${nCota} más con una cota, que no entran en la correlación)` : ''}. <b>ρ de Spearman = ${fmt(rho, 2)}</b>: compara el orden de los países en las dos variables (1, el mismo orden; 0, ninguna relación; −1, orden inverso) y no depende de la escala. <b>r de Pearson = ${fmt(r, 2)}</b>: mide cuánto se alinean los puntos en una recta tal como están dibujados (sobre logaritmos en los ejes logarítmicos). Tamaño: población; líneas: los últimos 60 años de los países elegidos.`,
    `${ptsC.length} countries with both figures in ${E.a}${nCota ? ` (and ${nCota} more with a bound, left out of the correlation)` : ''}. <b>Spearman ρ = ${fmt(rho, 2)}</b>: compares the order of countries on both variables (1 same order, 0 none, −1 reversed) and does not depend on the scale. <b>Pearson r = ${fmt(r, 2)}</b>: how closely points line up as drawn (on logs for log axes). Size: population; lines: last 60 years of the chosen countries.`)}</p>`,
    hueco() + t('Por habitante: ÷ población de la base del mismo año; por unidad de PIB: cifra por habitante ÷ PIB por habitante. Si algún combustible aún no tiene cifra en la base, el total de energía de ese país es solo una cota mínima (dividir por él da una cota máxima): su punto sale con borde punteado y no entra en la correlación. Una correlación entre países no dice qué causa qué. Pulsa un punto para seguir a ese país.', 'Per person: ÷ population of the same year; per unit of GDP: per-person figure ÷ GDP per person. If some fuel has no figure yet in the dataset, that country\'s energy total is only a lower bound (dividing by it gives an upper bound): its point has a dotted outline and is left out of the correlation. Correlation across countries is not causation. Click a point to follow that country.'));
}

// ───────── 2 intensidades: cocientes en el tiempo, varios países ─────────
async function intensidades() {
  const C = cociente(E.num, E.den);
  await cargarPaneles(C.need);
  titulo(`<b>${C.es}</b>, ${E.a0}–${E.a1}`);
  if (C.invalido) return vacio(t('Numerador y denominador son la misma serie', 'Numerator and denominator are the same series'), t('Elige otro denominador.', 'Pick another denominator.'));
  if (!E.p.length) return vacio(t('Elige al menos un país', 'Pick at least one country'), t('Usa el buscador o un grupo.', 'Use the search box or a group.'));
  const anios = d3.range(E.a0, E.a1 + 1);
  CSV = [];
  const series = E.p.map((iso) => ({ iso, nom: nombre(porIso.get(iso)), col: colorPais(iso),
    f: anios.map((y) => { const [v, e] = C.f(iso, y); if (v != null) CSV.push({ pais: porIso.get(iso).es, iso3: iso, anio: y, valor: v, unidad: C.u, estimado: e & EST ? 'sí' : 'no', cota: cotaCSV(e) }); return { y, v, e }; }) }));
  // años sin cociente por un consumo frágil: no se dibujan, se cuentan. Años con cota (algún combustible aún sin cifra
  // en la base): se dibujan punteados y se dicen por país y tramo
  const sinPais = series.map((s) => [s, s.f.filter((d) => d.v == null && d.e & (PARC | MAL)).length]).filter(([, k]) => k);
  const [nP, nM] = cuentaSin(series.flatMap((s) => s.f.filter((d) => d.v == null).map((d) => d.e)));
  const conEne = C.need.includes('ene_total_cons');
  const cotas = cotasDe(series), cotaPais = series.map((s) => [s, tramosCota(s.f)]).filter(([, tx]) => tx);
  const p2024 = conEne && E.a1 >= 2024 && series.some((s) => { const d = s.f[s.f.length - 1]; return d.y === 2024 && d.v != null && d.e & COT; });
  let ref = null;
  if (E.med) {
    ref = { nom: t('mediana', 'median'), col: '#8a8f98', f: anios.map((y) => {
      const vs = []; indice.forEach((p) => { const [v, e] = C.f(p.iso3, y); if (v != null && !(e & COT) && (!E.lt || v > 0)) vs.push(v); });
      return { y, v: vs.length >= 5 ? d3.median(vs) : null, e: 0, n: vs.length };
    }) };
  }
  // aviso, sin tocar nada, cuando una sola cifra extrema aplasta la escala lineal
  let aviso = lineaSin(nP, nM, nP + nM === 1 ? t('año sin cociente', 'year with no ratio') : t('años sin cociente', 'years with no ratio'))
    + (cotaPais.length ? nota1(`${t('Punteado', 'Dotted')}, ${cotas & COTAX ? COTA_TXT.max : COTA_TXT.min}: ${cotaPais.map(([s, tx]) => `${s.nom} ${tx}`).join('; ')}.`) : '')
    + (p2024 ? nota1(t('2024 está incompleto en la base: donde falta algún combustible, la cifra de ese año es una cota.', '2024 is incomplete in the dataset: where some fuel is missing, that year\'s figure is a bound.')) : '')
    + (conEne && E.p.includes('SGP') ? nota1(NOTA_SGP) : '')
    + (!CO2_COMB && E.num === 'co2_fosil' && E.den === 'ene_total_cons' ? nota1(NOTA_ANTORCHA) : '');
  if (!E.lt) {
    const todosV = series.flatMap((s) => s.f.map((d) => ({ s, d }))).filter((q) => q.d.v != null);
    const vs = todosV.map((q) => q.d.v).sort(d3.ascending);
    if (vs.length > 20) {
      const p95 = d3.quantileSorted(vs, 0.95), top = todosV.reduce((a, q) => (q.d.v > a.d.v ? q : a));
      if (p95 > 0 && top.d.v > 8 * p95) aviso += `<span class="nota aviso-escala">${t(`La cifra más alta (${top.s.nom}, ${top.d.y}: ${fmt(top.d.v)}) aplasta la escala: prueba la escala logarítmica, una gráfica por país o quita ese país.`, `The highest figure (${top.s.nom}, ${top.d.y}: ${fmt(top.d.v)}) flattens the scale: try the log scale, one chart per country or remove that country.`)}</span>`;
    }
  }
  const plot = armar(aviso, leyendaLineas({ ref: !!ref, cota: cotas }) + citaWD(t('Intensidades de carbono del PIB y del bienestar a largo plazo, en', 'Long-run carbon intensities of GDP and of wellbeing, in'), t('figura 4', 'Fig. 4')));
  const vis = (d) => d.v != null && (!E.lt || d.v > 0);
  if (E.fac && series.length > 1) {
    const todos = [...series.flatMap((s) => s.f), ...(ref ? ref.f : [])].filter(vis);
    if (!todos.length) return vacio(t('Sin cifras en ese tramo', 'No figures in that span'), t('Amplía los años o cambia el cociente.', 'Widen the years or change the ratio.'));
    const dom = d3.extent(todos, (d) => d.v);
    const ss = series.slice(0, 16);
    const conts = facetas(plot, ss.map((s) => { const u = [...s.f].reverse().find(vis); return `<i class="cuad" style="background:${s.col}"></i>${s.nom}${u ? ` <span class="fac-v">${fmtCota(u.v, u.e)} (${u.y})</span>` : ''}`; }));
    conts.forEach((c, k) => graficoLineas(c, { series: [ss[k]], ref, a0: E.a0, a1: E.a1, log: E.lt, unidad: C.u, finales: false, dominio: dom }));
  } else if (!graficoLineas(plot, { series, ref, a0: E.a0, a1: E.a1, log: E.lt, unidad: C.u, finales: true })) {
    return vacio(t('Sin cifras en ese tramo', 'No figures in that span'), t('Amplía los años o cambia el cociente.', 'Widen the years or change the ratio.'));
  }
  // tasa media anual entre los dos años del tramo, solo si los dos tienen cifra y ninguna es una cota
  const filasT = series.map((s) => { const a = s.f[0], b = s.f[s.f.length - 1]; const g = a.v > 0 && b.v > 0 && !((a.e | b.e) & COT) ? 100 * ((b.v / a.v) ** (1 / (E.a1 - E.a0)) - 1) : null; return `<tr><td><i class="cuad" style="background:${s.col}"></i>${s.nom}</td><td class="n">${fmtCota(a.v, a.e)}</td><td class="n">${fmtCota(b.v, b.e)}</td><td class="n">${g == null ? '—' : pct(g)}</td></tr>`; }).join('');
  leer(`<p>${t('Cociente', 'Ratio')}: ${BASE[E.num][0]} ${C.op} (<b>${C.u}</b>).</p><table class="che tabla-an"><thead><tr><th>${t('País', 'Country')}</th><th>${E.a0}</th><th>${E.a1}</th><th>${t('% al año', '% per year')}</th></tr></thead><tbody>${filasT}</tbody></table>`,
    t('Cada cifra es el cociente de dos series de la base del mismo país y año; si falta una de las dos, ese año queda en blanco: el visor no rellena ni interpola. La tasa anual solo se da si hay cifra en los dos años del tramo. ', 'Each figure is the ratio of two dataset series for the same country and year; if one is missing, that year stays blank: the viewer never fills or interpolates. The annual rate is given only when both years of the span have figures. ')
    + (C.need.some((s) => s.startsWith('ene_')) ? t('La energía es solo la fósil (carbón, petróleo y gas): no incluye leña, hidráulica, nuclear ni renovables. Si algún combustible aún no tiene cifra en la base (ni un cero), el total de energía de ese año es solo una cota mínima, y un cociente por él, una cota máxima: se dibuja punteado, la tabla lo marca con ≥ o ≤ y no entra en la mediana ni en la tasa. ', 'Energy is fossil only (coal, oil and gas): no fuelwood, hydro, nuclear or renewables. If some fuel has no figure yet in the dataset (not even a zero), that year\'s energy total is only a lower bound, and a ratio to it an upper bound: it is drawn dotted, the table marks it with ≥ or ≤ and it does not enter the median or the rate. ')
      + (E.den === 'ene_total_cons' ? t('Tampoco hay cociente por energía cuando el consumo aparente es negativo o menor del 2 % de la producción del país ese año (es la resta de dos cifras grandes). ', 'Nor is there a ratio to energy when apparent consumption is negative or below 2 % of the country\'s production that year (it is the difference of two large figures). ') : '')
      + (sinPais.length ? `${t('Años sin cociente', 'Years with no ratio')}: ${sinPais.map(([s, k]) => `${s.nom} ${k}`).join(', ')}. ` : '') + (E.a1 >= 2024 ? NOTA_2024 : '') : '')
    + (C.need.includes('co2_fosil') && E.den === 'ene_total_cons' ? NOTA_ANTORCHA + ' ' : '')
    + (conEne && E.p.includes('SGP') ? NOTA_SGP + ' ' : '')
    + (esGEI(E.num) ? NOTA_SUELO + ' ' : '')
    + (esGEI(E.num) && E.den === 'ene_total_cons' ? t('Con los GEI, el cociente por energía incluye el metano y el óxido nitroso de la agricultura (y, con usos del suelo, ese CO2), que no salen de la energía: en los países agrarios con poca energía fósil sale muy alto. ', 'With GHG, the ratio to energy includes methane and nitrous oxide from farming (and, with land use, that CO2), which do not come from energy: in farming countries with little fossil energy it is very high. ') : '')
    + (C.need.includes('idh') && E.est ? t('El IDH (CHE) la base lo da entero como estimación, así que con él toda la línea lleva trazos blancos. ', 'The dataset gives the HDI (CHE) as estimates throughout, so the whole line is dashed. ') : '')
    + (E.est ? '' : SIN_SENAL)
    + (ref ? t('Mediana: la de todos los países con cifra ese año (al menos 5); su número cambia de un año a otro. ', 'Median: of all countries with a figure that year (at least 5); their number changes over time. ') : ''));
}

// ───────── 3 desacoplamiento: actividad o bienestar frente a presión, cuadrantes y mapa ─────────
// con la energía de presión, un año con cota (algún combustible aún sin cifra en la base) no da una tasa que valga: el
// país queda fuera, se cuenta (nParc) y, si es de los elegidos, se dice desde qué año tiene los tres combustibles (fuera)
function datosDesacople() {
  const A = serie(E.act), Pz0 = E.dpc ? cociente(E.pre, 'pob').f : serie(E.pre), Pz = (i, y) => sinCota(Pz0(i, y));
  const n = E.a1 - E.a0, out = new Map();
  out.nParc = 0; out.fuera = [];
  indice.forEach((p) => {
    const [a0, ea0] = A(p.iso3, E.a0), [a1, ea1] = A(p.iso3, E.a1), [p0, ep0] = Pz(p.iso3, E.a0), [p1, ep1] = Pz(p.iso3, E.a1);
    if (!(a0 > 0 && a1 > 0 && p0 > 0 && p1 > 0)) { if ((ep0 | ep1) & PARC) { out.nParc++; if (E.p.includes(p.iso3)) out.fuera.push([p, primerCompleto(E.pre, p.iso3)]); } return; }
    const ga = 100 * ((a1 / a0) ** (1 / n) - 1), gp = 100 * ((p1 / p0) ** (1 / n) - 1);
    out.set(p.iso3, { iso: p.iso3, p, a0, a1, p0, p1, ga, gp, e: ea0 | ea1 | ep0 | ep1, c: clase(ga, gp), pob: val('pob', p.iso3, E.a1)[0] });
  });
  return out;
}
async function desacople() {
  await cargarPaneles([E.act, E.pre, 'pob']);
  const nomA = ACT[E.act], presEs = E.dpc ? `${PRES[E.pre].es} ${t('por habitante', 'per person')}` : PRES[E.pre].es, presArt = E.dpc ? `${PRES[E.pre].art} ${t('por habitante', 'per person')}` : PRES[E.pre].art;
  titulo(`${t('¿Quién hizo crecer', 'Who raised')} <b>${nomA.art}</b> ${t('sin aumentar', 'without raising')} <b>${presArt}</b>? ${E.a0}–${E.a1}`);
  const D = datosDesacople(), pts = [...D.values()];
  const tipD = (d) => `<b>${nombre(d.p)}</b> · ${E.a0}–${E.a1}<br><span style="color:${CLASES[d.c].col === '#7a2a10' ? '#e7a98d' : CLASES[d.c].col}">■</span> ${CLASES[d.c].es}<br>${nomA.es}: <span class="t-num">${pct(d.ga)}</span> ${t('al año', 'per year')} <span class="t-gris">(${fmtC(d.a0)} → ${fmtC(d.a1)})</span><br>${presEs}: <span class="t-num">${pct(d.gp)}</span> ${t('al año', 'per year')} <span class="t-gris">(${fmtC(d.p0)} → ${fmtC(d.p1)})</span>${marcaTxt(d.e)}`;
  CSV = pts.map((d) => ({ pais: d.p.es, iso3: d.iso, desde: E.a0, hasta: E.a1, actividad: E.act, actividad_inicio: d.a0, actividad_fin: d.a1, crec_actividad_pct_anual: d.ga, presion: E.pre + (E.dpc ? '_por_hab' : ''), presion_inicio: d.p0, presion_fin: d.p1, crec_presion_pct_anual: d.gp, clase: CLASES[d.c].es, estimado: d.e & EST ? 'sí' : 'no' }));
  // los elegidos que quedan fuera por una cota, con el primer año en que su energía tiene los tres combustibles
  const fueraTxt = D.fuera.length ? `${D.fuera.map(([p, y]) => `${nombre(p)}${y ? ` (${t('completa desde', 'complete from')} ${y})` : ''}`).join(', ')}` : '';
  if (pts.length < 3) return vacio(t('Pocos países con las cuatro cifras', 'Too few countries with all four figures'), t('Prueba años más recientes u otras variables.', 'Try more recent years or other variables.') + (D.nParc ? ` ${fmt(D.nParc)} ${t('países quedan fuera porque en uno de los dos años su energía es solo una cota mínima (algún combustible aún no tiene cifra en la base) y su tasa no valdría', 'countries are left out because in one of the two years their energy is only a lower bound (some fuel has no figure yet in the dataset) and its rate would be meaningless')}${fueraTxt ? `: ${fueraTxt}` : ''}.` : ''));
  const cuenta = d3.rollup(pts, (v) => v.length, (d) => d.c);
  const mapaV = E.dvis === 'mapa';
  // Singapur, con la energía de presión: si está elegido o tiene la tasa de presión más alta o más baja
  const eneP = E.pre.startsWith('ene_total_');
  const verSGP = E.pre === 'ene_total_cons' && D.has('SGP') && (E.p.includes('SGP') || [d3.least(pts, (d) => d.gp), d3.greatest(pts, (d) => d.gp)].some((d) => d.iso === 'SGP'));
  const ley = `<div class="leyenda ley-centro">${Object.entries(CLASES).map(([k, c]) => `<span><i class="cuad" style="background:${c.col}"></i>${c.es} · <b>${cuenta.get(k) || 0}</b></span>`).join('')}`
    + (mapaV ? `<span><i class="cuad" style="background:${SIN}"></i>${t('sin cifra', 'no figure')} · <b>${indice.length - pts.length}</b></span>` : '')
    + (E.est ? `<span><i class="cuad ${mapaV ? 'rayado' : 'hueco'}"></i>${t('alguna cifra estimada', 'an estimated figure')}</span>` : '')
    + lineaSin(D.nParc, 0, t('países fuera', 'countries left out'))
    + (fueraTxt ? nota1(`${t('Fuera de los elegidos', 'Left out among the chosen')}: ${fueraTxt}.`) : '')
    + (eneP && E.a1 >= 2024 ? nota1(t('2024 está incompleto en la base: donde falta algún combustible, la energía es solo una cota y el país queda fuera.', '2024 is incomplete in the dataset: where some fuel is missing, energy is only a bound and the country is left out.')) : '')
    + (verSGP ? nota1(NOTA_SGP) : '')
    + '</div>'
    + `<p class="cita-fig">${t('Sobre el desacople entre crecimiento y emisiones en la historia:', 'On decoupling growth from emissions in history:')} ${CITA_GG}.</p>`;
  const plot = armar('', ley);
  if (mapaV) {
    await mapa(plot, { color: (iso) => (D.has(iso) ? CLASES[D.get(iso).c].col : SIN), trama: (iso) => D.get(iso)?.e || 0,
      tipF: (iso) => (D.has(iso) ? tipD(D.get(iso)) : `<b>${nombre(porIso.get(iso))}</b><br>${t('Sin cifra de las dos variables en los dos años.', 'No figure for both variables in both years.')}`) });
  } else {
    const { svg, W, H } = svgEn(plot);
    const m = { t: Math.round(F.fe * 1.9), r: Math.round(F.fe * 1.2), b: Math.round(F.fe * 2.4), l: 40 };
    const lim = (v) => Math.max(0.5, d3.max(v, Math.abs) * 1.08);
    const lx = Math.min(12, lim(pts.map((d) => d.ga))), ly = Math.min(15, lim(pts.map((d) => d.gp)));
    const y = d3.scaleLinear().domain([-ly, ly]).range([H - m.b, m.t]).clamp(true);
    const my = marcas(y, false, H - m.t - m.b, false); m.l = margenIzq(my);
    const x = d3.scaleLinear().domain([-lx, lx]).range([m.l, W - m.r]).clamp(true);
    const d0 = Math.min(lx, ly);
    const zona = (pts2, c) => svg.append('path').attr('d', `M${pts2.map(([a, b]) => `${x(a)},${y(b)}`).join('L')}Z`).attr('fill', CLASES[c].zona);
    zona([[0, 0], [lx, 0], [lx, -ly], [0, -ly]], 'abs');
    zona([[0, 0], [lx, 0], [lx, Math.min(lx, ly)], [d0, d0]], 'rel');
    zona([[0, 0], [d0, d0], [lx, Math.min(lx, ly)], [lx, ly], [0, ly]], 'aco');
    zona([[0, 0], [-lx, 0], [-lx, -ly], [0, -ly]], 'rbaj');
    zona([[0, 0], [-lx, 0], [-lx, ly], [0, ly]], 'rsub');
    rejillaY(svg, y, my, m, W);
    const mx = marcas(x, false, W - m.l - m.r, true);
    svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(mx.vals).tickFormat((v) => fmt(v)).tickSizeOuter(0));
    svg.append('line').attr('x1', x(-lx)).attr('x2', x(lx)).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', '#15181e').attr('stroke-width', 1.4);
    svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', y(-ly)).attr('y2', y(ly)).attr('stroke', '#15181e').attr('stroke-width', 1.4);
    svg.append('line').attr('x1', x(0)).attr('y1', y(0)).attr('x2', x(d0)).attr('y2', y(d0)).attr('stroke', '#15181e').attr('stroke-dasharray', '5 4');
    svg.append('text').attr('class', 'rotulo').attr('x', W - m.r).attr('y', y(0) - F.fe * 0.6).attr('text-anchor', 'end').text(`${nomA.es}, % ${t('al año', 'per year')} →`);
    svg.append('text').attr('class', 'rotulo').attr('x', x(0) + 6).attr('y', m.t - F.fe * 0.6).text(`↑ ${presEs}, % ${t('al año', 'per year')}`);
    // el nombre de cada cuadrante en una línea; si no cabe en su mitad (pantalla estrecha), en dos
    const medio = (W - m.l - m.r) / 2 - 8;
    [[lx * 0.62, -ly * 0.88, 'abs'], [lx * 0.98, Math.min(lx, ly) * 0.16, 'rel', 'end'], [lx * 0.3, ly * 0.9, 'aco'], [-lx * 0.55, -ly * 0.88, 'rbaj'], [-lx * 0.55, ly * 0.9, 'rsub']]
      .forEach(([a, b, c, anc]) => {
        const txt = CLASES[c].es, el = svg.append('text').attr('class', 'cuadrante').attr('x', x(a)).attr('y', y(b)).attr('text-anchor', anc || 'middle').attr('fill', CLASES[c].col === '#8fbbe8' ? '#4f86c2' : CLASES[c].col);
        if (anchoTxt(txt, F.fl * 1.05, 'slab', 800) <= medio || !txt.includes(' ')) { el.text(txt); return; }
        const ps = txt.split(' '), k = Math.ceil(ps.length / 2);
        el.append('tspan').attr('x', x(a)).attr('dy', b < 0 ? '-1.1em' : 0).text(ps.slice(0, k).join(' '));
        el.append('tspan').attr('x', x(a)).attr('dy', '1.1em').text(ps.slice(k).join(' '));
      });
    const rad = d3.scaleSqrt().domain([0, d3.max(pts, (d) => d.pob || 0) || 1]).range([Math.max(2.5, F.fe * 0.22), Math.max(14, Math.min(W, H) * 0.05)]);
    svg.append('g').selectAll('circle').data(pts.slice().sort((a, b) => (b.pob || 0) - (a.pob || 0))).join('circle').attr('cx', (d) => x(d.ga)).attr('cy', (d) => y(d.gp)).attr('r', (d) => rad(d.pob || 0)).style('cursor', 'pointer')
      .attr('fill', (d) => (d.e & EST && E.est ? '#fff' : CLASES[d.c].col)).attr('fill-opacity', (d) => (d.e & EST && E.est ? 0.9 : 0.8))
      .attr('stroke', (d) => (E.p.includes(d.iso) ? '#15181e' : d3.color(CLASES[d.c].col).darker(0.6))).attr('stroke-width', (d) => (E.p.includes(d.iso) ? 2.6 : d.e & EST && E.est ? 1.8 : 1.1))
      .on('mousemove', (e, d) => tip(tipD(d), e)).on('mouseleave', () => tip(null)).on('click', (e, d) => alternar(d.iso));
    etiquetar(svg, pts.filter((d) => E.p.includes(d.iso)).map((d) => ({ x: x(d.ga), y: y(d.gp), r: rad(d.pob || 0), txt: nombre(d.p) })), W, H);
  }
  const sel = E.p.filter((i) => D.has(i)).map((i) => D.get(i));
  leer(`<p>${t(`De ${pts.length} países con las cuatro cifras, <b>${cuenta.get('abs') || 0}</b> hicieron crecer ${nomA.art} mientras bajaban ${presArt}, y <b>${cuenta.get('rel') || 0}</b> los hicieron crecer los dos, pero ${presArt} más despacio.`, `Of ${pts.length} countries with all four figures, <b>${cuenta.get('abs') || 0}</b> raised ${nomA.art} while cutting ${presArt}, and <b>${cuenta.get('rel') || 0}</b> raised both, ${presArt} more slowly.`)}</p>`
    + (sel.length ? `<p>${sel.map((d) => `<b>${nombre(d.p)}</b>: ${CLASES[d.c].es.toLowerCase()} (${pct(d.ga)} ${t('frente a', 'vs')} ${pct(d.gp)})`).join(' · ')}</p>` : '')
    + listaClases(),
    (mapaV ? (E.est ? t('Rayado: alguna de las cuatro cifras es estimada. ', 'Hatched: an estimated figure among the four. ') : SIN_SENAL) + t('Gris: sin las cuatro cifras. Los países muy pequeños no tienen forma en este mapa: están en el CSV y en los cuadrantes. ', 'Grey: missing figures. Very small countries have no shape on this map: see the CSV and the quadrants. ') : hueco() + t('Lo que se sale de la escala se dibuja en el borde (el valor exacto, al pasar el ratón). ', 'Off-scale points sit on the edge (exact value on hover). '))
    + t('Tasas medias anuales compuestas entre los dos años, solo con cifra (positiva) de las dos variables en los dos años; lo que pasa entre medias no cuenta. Emisiones y energía territoriales; la energía es solo la fósil. ', 'Compound average annual rates between the two years, only with (positive) figures for both variables in both years; what happens in between is ignored. Territorial emissions and energy; energy is fossil only. ')
    + (D.nParc ? t(`Si en uno de los dos años algún combustible aún no tiene cifra en la base, la energía es solo una cota mínima y su tasa no vale (saltaría cuando el combustible entra en la base): ${fmt(D.nParc)} países quedan fuera${fueraTxt ? `, entre ellos ${fueraTxt}` : ''}. `, `If in either year some fuel has no figure yet in the dataset, energy is only a lower bound and its rate is meaningless (it would jump when the fuel enters the dataset): ${fmt(D.nParc)} countries are left out${fueraTxt ? `, among them ${fueraTxt}` : ''}. `) : '')
    + (eneP && E.a1 >= 2024 ? NOTA_2024F : '') + (verSGP ? NOTA_SGP + ' ' : '') + (esGEI(E.pre) ? NOTA_SUELO + ' ' : '')
    + (E.act === 'pib_total' && E.est ? t('El PIB total es el de la base, que lo marca entero como calculado con partes estimadas: con él, todo sale estimado; con PIB por habitante se ve qué cifras son de fuente. ', 'Total GDP is the dataset\'s, flagged throughout as computed with estimated parts: with it, everything shows as estimated; GDP per person shows which figures are sourced. ') : '')
    + (E.act === 'idh' ? t('El IDH (CHE) es todo él estimación de la base; el del PNUD, de fuente, empieza en 1990. ', 'The HDI (CHE) is entirely an estimate; the UNDP HDI, sourced, starts in 1990. ') : ''));
}

// ───────── 3b recesiones: la figura 4 de Infante-Amate, Travieso y Aguilera (2025), rehecha con las series de CHE ─────────
// Operaciones de presentación, declaradas al lector: para cada país y año, PIB y emisiones frente a los del año anterior,
// solo si hay cifra en los dos años; recesión = PIB menor que el del año anterior; caída = diferencia de emisiones entre
// los dos años; cada barra suma las caídas de los países ese año. Nada se interpola ni se rellena: lo que no tiene las
// cuatro cifras queda fuera y se cuenta.
const sum2 = (a) => a[0] + a[1];
// con los ajustes de ahora, o con otros (la ventana de novedades los calcula también con los del artículo)
function datosRecesiones({ emi = E.remi, pib = E.rpib, isos = E.rpa === 'elegidos' ? E.p : indice.map((p) => p.iso3), a0 = E.a0, a1 = E.a1 } = {}) {
  const anios = d3.range(a0 + 1, a1 + 1);
  const mapa = new Map(anios.map((y) => [y, { y, rec: [0, 0], cre: [0, 0], nRec: 0, nCre: 0, nPar: 0, top: [] }]));
  const porCrisis = new Map([...CRISIS, OTRAS].map((c) => [c.k, [0, 0]]));
  const porPais = new Map(), filas = [];
  const rec = [0, 0], cre = [0, 0];
  let nPar = 0, nRec = 0, nCre = 0, fueraE = 0, fueraP = 0, igual = 0;
  for (const iso of isos) {
    const pp = { rec: 0, cre: 0, nRec: 0, nCre: 0, nPar: 0 };
    for (const y of anios) {
      const [g0, fg0] = val(pib, iso, y - 1), [g1, fg1] = val(pib, iso, y), [e0, fe0] = val(emi, iso, y - 1), [e1, fe1] = val(emi, iso, y);
      const hayE = e0 != null && e1 != null, hayP = g0 > 0 && g1 != null;
      if (!hayE || !hayP) { if (e0 != null || e1 != null || g0 != null || g1 != null) { if (!hayE) fueraE++; else fueraP++; } continue; }
      const A = mapa.get(y), de = e1 - e0, dg = g1 - g0, est = (fg0 | fg1 | fe0 | fe1) & EST ? 1 : 0;
      nPar++; pp.nPar++; A.nPar++;
      let cuenta = 'no', cri = '';
      if (de < 0 && dg === 0) igual++;
      else if (de < 0) {
        const k = dg < 0 ? 'rec' : 'cre';
        A[k][est] += de; pp[k] += de;
        if (k === 'rec') { rec[est] += de; nRec++; A.nRec++; pp.nRec++; A.top.push([iso, de]); const c = crisisDe(y); porCrisis.get(c.k)[est] += de; cri = c.es; cuenta = t('en recesión', 'in recession'); }
        else { cre[est] += de; nCre++; A.nCre++; pp.nCre++; cuenta = t('creciendo', 'with growth'); }
      }
      filas.push({ pais: porIso.get(iso).es, iso3: iso, anio: y, pib_serie: pib, pib_anio_anterior: g0, pib_anio: g1, crec_pib_pct: 100 * (g1 / g0 - 1), emisiones_serie: emi, emisiones_anio_anterior: e0, emisiones_anio: e1, cambio_emisiones: de, unidad_emisiones: REC_EMI[emi].u, en_la_figura: cuenta, crisis: cri, estimado: est ? 'sí' : 'no' });
    }
    porPais.set(iso, pp);
  }
  return { anios, porAnio: [...mapa.values()], mapa, porCrisis, porPais, filas, rec, cre, totRec: sum2(rec), totCre: sum2(cre), nPar, nRec, nCre, fueraE, fueraP, igual };
}
// las tres cifras del artículo: parte de la caída en recesión, parte de esa caída en las cinco crisis, parte de los casos
function resumenRec(D) {
  const tot = D.totRec + D.totCre;
  return {
    pR: tot < 0 ? 100 * D.totRec / tot : null,
    pC: D.totRec < 0 ? 100 * (D.totRec - sum2(D.porCrisis.get('otras'))) / D.totRec : null,
    pN: D.nRec + D.nCre ? 100 * D.nRec / (D.nRec + D.nCre) : null,
  };
}
// ventana «Novedades respecto al artículo» (Juan, 2-dic-2026: «luego podemos poner una ventana flotante de
// actualizaciones sobre el paper»): las cifras de CHE se calculan aquí mismo, con los datos de ahora
async function novedades() {
  const tit = t('Novedades respecto al artículo', 'Updates since the paper');
  const n = ventana(tit, `<p class="cargando">${t('Calculando…', 'Computing…')}</p>`);
  await cargarPaneles(['co2_fosil', 'co2e_total', 'pib_total', E.remi, E.rpib]);
  if (!dlg.open || +dlg.dataset.n !== n) return;
  const todos = indice.map((p) => p.iso3), art = { pib: 'pib_total', isos: todos, a0: 1820, a1: 2022 };
  const F = resumenRec(datosRecesiones({ ...art, emi: 'co2_fosil' })), G = resumenRec(datosRecesiones({ ...art, emi: 'co2e_total' }));
  const mismos = E.rpib === 'pib_total' && E.rpa === 'todos' && E.a0 === 1820 && E.a1 === 2022;
  const Y = mismos ? null : resumenRec(datosRecesiones());
  const pc = (v) => (v == null ? '—' : `${fmt(v, 0)}&nbsp;%`);
  const fila = (txt, ref, che) => `<tr><td>${txt}</td><td class="n">${pc(ref)}</td><td class="n"><b>${pc(che)}</b></td></tr>`;
  const html = `<p>${t('La figura de esta página rehace la figura 4 del artículo con los datos de CHE. Con el mismo tramo (1820–2022), el PIB total y todos los países con cifra, las cifras cambian así:', 'This page remakes Fig. 4 of the paper with CHE data. With the same span (1820–2022), total GDP and all countries with figures, the numbers change as follows:')}</p>`
    + `<table class="che tabla-an v-tabla"><thead><tr><th></th><th>${t('artículo', 'paper')}</th><th>CHE</th></tr></thead><tbody>`
    + fila(t('Parte de la caída del CO2 fósil ocurrida en recesión', 'Share of the fall in fossil CO2 that happened in recessions'), REC_EMI.co2_fosil.ref, F.pR)
    + fila(t('De esa caída en recesión, parte en las cinco grandes crisis', 'Of that fall in recessions, share in the five great crises'), REC_EMI.co2_fosil.refC, F.pC)
    + fila(t('Casos de caída del CO2 fósil que fueron en recesión', 'Cases of falling fossil CO2 that were in recessions'), REC_EMI.co2_fosil.refN, F.pN)
    + fila(t('Parte de la caída de todos los gases ocurrida en recesión', 'Share of the fall in all gases that happened in recessions'), REC_EMI.co2e_total.ref, G.pR)
    + '</tbody></table>'
    + (Y ? `<p>${t(`Con los ajustes de ahora (${REC_EMI[E.remi].corto}, ${REC_PIB[E.rpib].corto}, ${E.rpa === 'todos' ? 'todos los países con cifra' : 'solo los países elegidos'}, ${E.a0}–${E.a1}): el <b>${pc(Y.pR)}</b> de la caída en recesión, el <b>${pc(Y.pC)}</b> de esa caída en las cinco crisis y el <b>${pc(Y.pN)}</b> de los casos.`, `With the current settings (${REC_EMI[E.remi].corto}, ${REC_PIB[E.rpib].corto}, ${E.rpa === 'todos' ? 'all countries with figures' : 'only the chosen countries'}, ${E.a0}–${E.a1}): <b>${pc(Y.pR)}</b> of the fall in recessions, <b>${pc(Y.pC)}</b> of that fall in the five crises and <b>${pc(Y.pN)}</b> of the cases.`)}</p>` : '')
    + `<h3>${t('Por qué cambian', 'Why they change')}</h3><ul>`
    + `<li><b>${t('Emisiones nuevas', 'New emissions')}</b>: ${t('el artículo tomó el CO2 fósil del Global Carbon Project, el CO2 de usos del suelo de Jones y otros, y el metano y el óxido nitroso de PRIMAP-hist; aquí las emisiones son las reestimaciones de CHE desde los registros históricos, con otros países y años con cifra.', 'the paper took fossil CO2 from the Global Carbon Project, land-use CO2 from Jones et al., and methane and nitrous oxide from PRIMAP-hist; here emissions are CHE\'s re-estimates from historical records, with other countries and years covered.')}</li>`
    + `<li><b>${t('Otro PIB', 'Another GDP')}</b>: ${t('el artículo usó el Maddison Project; aquí, el panel de PIB de CHE construido sobre el Maddison Project 2023. Un año cambia de lado si cambia el signo del crecimiento del PIB.', 'the paper used the Maddison Project; here, CHE\'s GDP panel built on the Maddison Project 2023. A year changes side if the sign of GDP growth changes.')}</li>`
    + `<li><b>${t('Caída bruta y neta', 'Gross and net fall')}</b>: ${t('el artículo cuenta la caída neta (descontando lo que subieran a la vez otras emisiones del país) y dice que con la bruta el resultado apenas cambia; aquí se cuenta la caída bruta de la serie elegida.', 'the paper counts the net fall (net of any simultaneous rise in the country\'s other emissions) and says the gross fall barely changes the result; here the gross fall of the chosen series is counted.')}</li></ul>`
    + `<p class="nota">${t('Cifras de CHE calculadas en el momento con los datos provisionales de ahora; cambiarán cuando cambien los datos. Las cifras del artículo son las publicadas.', 'CHE figures computed on the spot with the current provisional data; they will change when the data change. The paper\'s figures are as published.')}</p>`;
  ventana(tit, html);
}
// rótulos de las crisis encima de las barras: un rótulo por tramo con nombre (el segundo tramo del petróleo va con el
// primero) y, si se pisan, una segunda fila
function bandasRec() {
  const out = [];
  CRISIS.forEach((c) => c.tramos.forEach(([a, b, l], i) => {
    if (b < E.a0 + 1 || a > E.a1) return;
    out.push({ a: Math.max(a, E.a0 + 1), b: Math.min(b, E.a1), col: c.col, c, l, i });
  }));
  const etq = [];
  out.forEach((o, k) => {
    if (!o.l) { const prev = etq[etq.length - 1]; if (prev && prev.c === o.c) prev.b = o.b; else etq.push({ ...o, l: o.c.tramos.find((tr) => tr[2])[2] }); return; }
    etq.push({ ...o });
  });
  return { tramos: out, etq };
}
function barrasRecesiones(cont, D, u) {
  const { svg, W, H } = svgEn(cont);
  const tr = tramas(svg, true);
  const fe = F.fe, filaH = Math.round(fe * 1.35);
  const minV = Math.min(-1e-9, d3.min(D.porAnio, (A) => sum2(A.rec) + sum2(A.cre)) || 0);
  const maxPar = d3.max(D.porAnio, (A) => A.nPar) || 1;
  const { tramos, etq } = bandasRec();
  // arriba, filas de rótulos (la unidad, a la izquierda de la primera; las crisis donde no se pisen); abajo, el eje de
  // años y, debajo, la franja de cuántos países tienen las cuatro cifras cada año
  const ejeH = Math.round(fe * 2.3), etqFr = Math.round(fe * 1.3), franjaH = Math.round(Math.max(fe * 1.5, Math.min(H * 0.07, fe * 2.6)));
  const m = { r: Math.ceil(anchoTxt('0000', fe) / 2 + 6), b: ejeH + etqFr + franjaH + 2, l: 40 };
  const unidad = `${u} · ${t('caída de un año al siguiente', 'fall from one year to the next')}`;
  // dos pasadas: con tres filas de rótulos, y otra vez con las que de verdad hagan falta
  const montaje = (nf) => {
    const y0 = nf * filaH + Math.round(fe * 0.5);
    const y = d3.scaleLinear().domain([minV * 1.03, 0]).range([H - m.b, y0]).nice();
    const my = marcas(y, false, H - m.b - y0, false);
    m.l = Math.max(margenIzq(my), Math.ceil(anchoTxt('0000', fe) / 2) + 6);
    const x = d3.scaleLinear([E.a0, E.a1], [m.l, W - m.r]);
    const puestas = [[[m.l - 2, m.l + anchoTxt(unidad, fe, 'txt', 500) + 10]], [], []]; let usadas = 1;
    const etqs = etq.map((e) => {
      const cx = (x(e.a - 1) + x(e.b)) / 2, w = anchoTxt(e.l, fe, 'txt', 700) + 8;
      let fila = puestas.findIndex((f) => f.every(([p0, p1]) => cx + w / 2 < p0 || cx - w / 2 > p1));
      if (fila < 0) fila = puestas.length - 1;
      puestas[fila].push([cx - w / 2, cx + w / 2]); usadas = Math.max(usadas, fila + 1);
      return { ...e, cx: Math.max(m.l + w / 2, Math.min(W - w / 2, cx)), fila };
    });
    return { y0, y, my, x, etqs, usadas };
  };
  let L = montaje(3);
  if (L.usadas < 3) L = montaje(L.usadas);
  const { y0, y, my, x, etqs } = L;
  const abajo = H - m.b, franjaT = abajo + ejeH + etqFr;
  // bandas de las crisis (fondo) y sus rótulos
  tramos.forEach((o) => { const xa = x(o.a - 1), xb = x(o.b); svg.append('rect').attr('x', xa).attr('width', Math.max(1, xb - xa)).attr('y', y0 - Math.round(fe * 0.3)).attr('height', abajo - y0 + Math.round(fe * 0.3)).attr('fill', o.col).attr('opacity', 0.15); });
  etqs.forEach((e) => svg.append('text').attr('class', 'banda-etq').attr('x', e.cx).attr('y', e.fila * filaH + filaH * 0.74).attr('text-anchor', 'middle').attr('fill', d3.color(e.col).darker(0.6)).text(e.l));
  svg.append('text').attr('class', 'rotulo').attr('x', m.l).attr('y', filaH * 0.74).text(unidad);
  rejillaY(svg, y, my, m, W);
  // franja de abajo: cuántos países tienen las cuatro cifras cada año
  const hs = d3.scaleLinear([0, maxPar], [0, franjaH]);
  svg.append('g').selectAll('rect').data(D.porAnio).join('rect').attr('x', (A) => x(A.y - 1)).attr('width', (A) => Math.max(0.6, x(A.y) - x(A.y - 1) - 0.3))
    .attr('y', (A) => franjaT + franjaH - hs(A.nPar)).attr('height', (A) => hs(A.nPar)).attr('fill', '#cfc9bd');
  svg.append('text').attr('class', 'rotulo gris').attr('x', m.l).attr('y', franjaT - Math.round(fe * 0.35)).text(`${t('países con las cuatro cifras cada año', 'countries with all four figures each year')} · ${t('máx.', 'max')} ${maxPar}`);
  // barras hacia abajo: recesión junto al cero, crecimiento debajo; con «señalar lo estimado», rayado lo que tiene
  // alguna cifra estimada
  const gB = svg.append('g');
  D.porAnio.forEach((A) => {
    const xa = x(A.y - 1), w = x(A.y) - xa, pad = w > 3 ? w * 0.14 : 0, bx = xa + pad / 2, bw = Math.max(0.8, w - pad);
    let c = 0;
    [['rec', 0], ['rec', 1], ['cre', 0], ['cre', 1]].forEach(([k, e]) => {
      const v = A[k][e]; if (!(v < 0)) return;
      const top = y(c), bot = y(c + v); c += v;
      gB.append('rect').attr('x', bx).attr('width', bw).attr('y', top).attr('height', Math.max(0.5, bot - top)).attr('fill', REC_COL[k]);
      if (e && E.est) gB.append('rect').attr('x', bx).attr('width', bw).attr('y', top).attr('height', Math.max(0.5, bot - top)).attr('fill', tr.est);
    });
  });
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y0).attr('y2', y0).attr('stroke', '#15181e').attr('stroke-width', 1.3);
  ejeAnios(svg, x, abajo, E.a0, E.a1);
  // lectura de un año al pasar el ratón (barras y franja)
  const marco = svg.append('rect').attr('fill', 'none').attr('stroke', '#15181e').attr('stroke-width', 1).attr('pointer-events', 'none').style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', y0).attr('width', Math.max(1, W - m.l - m.r)).attr('height', Math.max(1, H - y0)).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const yr = Math.max(E.a0 + 1, Math.min(E.a1, Math.ceil(x.invert(d3.pointer(ev)[0])))), A = D.mapa.get(yr);
      if (!A) return;
      marco.attr('x', x(yr - 1)).attr('width', Math.max(1, x(yr) - x(yr - 1))).attr('y', y0).attr('height', abajo - y0).style('display', null);
      const r = sum2(A.rec), c = sum2(A.cre), cr = crisisDe(yr);
      const top = A.top.slice().sort((p, q) => p[1] - q[1]).slice(0, 4).map(([i, v]) => `${nombre(porIso.get(i))} <span class="t-num">${fmt(v)}</span>`).join(' · ');
      const linea = (k, txt, v, n, ve) => `<div class="t-proc"><i class="t-cuad" style="background:${REC_COL[k]}"></i>${txt}: <span class="t-num">${fmt(v)}</span> ${u} (${n} ${t('países', 'countries')})${ve ? ` <span class="t-est">${fmt(ve)} ${t('con alguna cifra estimada', 'with an estimated figure')}</span>` : ''}</div>`;
      tip(`<b>${yr - 1} → ${yr}</b>${cr !== OTRAS ? ` <span class="t-gris">· ${cr.es}</span>` : ''}${linea('rec', t('en recesión', 'in recession'), r, A.nRec, A.rec[1])}${linea('cre', t('creciendo', 'with growth'), c, A.nCre, A.cre[1])}`
        + `<div class="t-proc t-gris">${A.nPar} ${t('países con las cuatro cifras', 'countries with all four figures')}</div>${top ? `<div class="t-proc">${t('Mayores caídas en recesión', 'Largest falls in recession')}: ${top}</div>` : ''}`, ev);
    })
    .on('mouseleave', () => { marco.style('display', 'none'); tip(null); });
}
// columnas de la derecha: reparto de toda la caída del tramo (recesión / crecimiento) y de la caída en recesión por crisis
function cuotasRecesiones(cont, D, u) {
  const { svg, W, H } = svgEn(cont);
  const tr = tramas(svg, true);
  const fe = F.fe, tot = D.totRec + D.totCre;
  const R = E.rpib === 'pib_total' && E.rpa === 'todos' ? REC_EMI[E.remi] : null;
  const m = { t: Math.round(fe * 0.6), b: Math.round(fe * (R ? 4.1 : 2.9)) };
  const y = d3.scaleLinear([0, 100], [H - m.b, m.t]);
  const wc = Math.max(fe * 2.2, Math.min(W * 0.3, fe * 5.5)), cx = [W * 0.26, W * 0.74], xs = cx.map((c) => c - wc / 2);
  const claro = (col) => d3.lab(col).l > 62;
  const grupos = (lista, base) => { let c = 0; return lista.filter((g) => g.mt[0] + g.mt[1] < 0).map((g) => { const v = 100 * sum2(g.mt) / base, ve = 100 * g.mt[1] / base; const o = { ...g, a: c, b: c + v, v, ve }; c += v; return o; }); };
  const colA = grupos([{ k: 'rec', nom: t('en recesión', 'in recession'), col: REC_COL.rec, mt: D.rec }, { k: 'cre', nom: t('creciendo', 'with growth'), col: REC_COL.cre, mt: D.cre }], tot);
  const colB = D.totRec < 0 ? grupos([...CRISIS, OTRAS].map((c) => ({ k: c.k, nom: c.es, col: c.col, mt: D.porCrisis.get(c.k) })), D.totRec) : [];
  // embudo: la columna de la derecha abre la parte en recesión de la de la izquierda
  const gR = colA.find((g) => g.k === 'rec');
  if (gR && colB.length) svg.append('path').attr('d', `M${xs[0] + wc},${y(gR.a)}L${xs[1]},${y(0)}L${xs[1]},${y(100)}L${xs[0] + wc},${y(gR.b)}Z`).attr('fill', '#efebe2');
  const columna = (gs, x0, base) => gs.forEach((g) => {
    const top = y(g.b), alto = Math.max(0.5, y(g.a) - y(g.b));
    svg.append('rect').attr('x', x0).attr('width', wc).attr('y', top).attr('height', alto).attr('fill', g.col)
      .on('mousemove', (ev) => tip(`<b>${g.nom}</b><br><span class="t-num">${fmt(g.v, 1)} %</span> ${base} · <span class="t-num">${fmt(-sum2(g.mt))}</span> ${u}${g.mt[1] ? `<br><span class="t-est">${t('con alguna cifra estimada', 'with an estimated figure')}: ${fmt(-g.mt[1])} ${u}</span>` : ''}`, ev))
      .on('mouseleave', () => tip(null));
    if (g.ve > 0 && E.est) svg.append('rect').attr('x', x0).attr('width', wc).attr('y', top).attr('height', Math.max(0.5, y(g.b - g.ve) - top)).attr('fill', tr.est).attr('pointer-events', 'none');
    svg.append('rect').attr('x', x0).attr('width', wc).attr('y', top).attr('height', alto).attr('fill', 'none').attr('stroke', '#fff').attr('stroke-width', 1).attr('pointer-events', 'none');
    // la cifra lleva un halo del color de la columna para leerse sobre el rayado
    if (alto >= fe * 1.25) svg.append('text').attr('class', 'pct-in').attr('x', x0 + wc / 2).attr('y', top + alto / 2).attr('dy', '0.35em').attr('text-anchor', 'middle')
      .attr('fill', claro(g.col) ? '#15181e' : '#fff').attr('stroke', g.col).attr('stroke-width', Math.max(3, fe * 0.3)).attr('stroke-linejoin', 'round').style('paint-order', 'stroke').text(`${fmt(g.v, 0)} %`);
  });
  columna(colA, xs[0], t('de toda la caída', 'of the whole fall'));
  columna(colB, xs[1], t('de la caída en recesión', 'of the fall in recession'));
  // cifras del artículo (su propia base, 1820–2022): raya de trazos en la columna
  const refs = R ? [R.ref, R.refC] : [];
  refs.forEach((r, k) => {
    if (r == null) return;
    const yy = y(r), x0 = xs[k] - 4, x1 = xs[k] + wc + 4;
    svg.append('line').attr('x1', x0).attr('x2', x1).attr('y1', yy).attr('y2', yy).attr('stroke', '#fff').attr('stroke-width', 4);
    svg.append('line').attr('x1', x0).attr('x2', x1).attr('y1', yy).attr('y2', yy).attr('stroke', '#15181e').attr('stroke-width', 1.6).attr('stroke-dasharray', '4 3');
  });
  const lab = [[t('toda', 'the whole'), t('la caída', 'fall')], [t('la caída', 'the fall'), t('en recesión', 'in recession')]];
  lab.forEach((ls, k) => ls.forEach((s, j) => svg.append('text').attr('class', 'rotulo').attr('x', cx[k]).attr('y', H - m.b + fe * (1.2 + 1.15 * j)).attr('text-anchor', 'middle').text(s)));
  if (R) {
    const txt = `${t('artículo', 'paper')}: ${R.ref} %${R.refC != null ? ` · ${R.refC} %` : ''}`, yy = H - m.b + fe * 3.55, w = anchoTxt(txt, fe * 0.92, 'txt') + 18;
    const x0 = Math.max(1, W / 2 - w / 2);
    svg.append('line').attr('x1', x0).attr('x2', x0 + 13).attr('y1', yy - fe * 0.3).attr('y2', yy - fe * 0.3).attr('stroke', '#15181e').attr('stroke-width', 1.6).attr('stroke-dasharray', '4 3');
    svg.append('text').attr('class', 'rotulo gris').style('font-size', `${fe * 0.92}px`).attr('x', x0 + 17).attr('y', yy).text(txt);
  }
}
async function recesiones() {
  await cargarPaneles([E.remi, E.rpib]);
  const Re = REC_EMI[E.remi], Pb = REC_PIB[E.rpib], u = Re.u;
  titulo(`${t('¿Cuánto de la caída de', 'How much of the fall in')} <b>${Re.nom}</b> ${t('ocurrió en recesión?', 'happened in recessions?')} ${E.a0}–${E.a1}`);
  if (E.rpa === 'elegidos' && !E.p.length) return vacio(t('Elige al menos un país', 'Pick at least one country'), t('O vuelve a «todos los que tienen cifra».', 'Or go back to «all with figures».'));
  const D = datosRecesiones();
  CSV = D.filas;
  const tot = D.totRec + D.totCre;
  if (!(tot < 0)) return vacio(t('Ninguna caída de emisiones con las cuatro cifras en este tramo', 'No fall in emissions with all four figures in this span'), t('Amplía los años o cambia los países.', 'Widen the years or change the countries.'));
  // la cita del artículo, con el botón de la ventana de novedades al lado
  const cita = `<p class="cita-fig">${t('Figura rehecha con los datos de CHE a partir de', 'Figure remade with CHE data from')} <b>Infante-Amate, Travieso ${t('y', 'and')} Aguilera (2025)</b>, <i>Nature Communications</i> 16, 3766, ${t('figura 4', 'Fig. 4')} (<a href="https://doi.org/10.1038/s41467-025-58777-4" target="_blank" rel="noopener">doi:10.1038/s41467-025-58777-4</a>). `
    + `${t('Las emisiones son las reestimaciones de CHE y el PIB, el panel de CHE.', 'Emissions are CHE\'s re-estimates and GDP is CHE\'s panel.')} <button type="button" class="an-nov" data-info="rec:nov" aria-haspopup="dialog">${t('Novedades respecto al artículo', 'Updates since the paper')}</button></p>`;
  const ley = `<div class="leyenda ley-centro"><span><i class="cuad" style="background:${REC_COL.rec}"></i>${Pb.cae} · <b>${fmt(D.nRec)}</b> ${t('casos', 'cases')}</span><span><i class="cuad" style="background:${REC_COL.cre}"></i>${Pb.sube} (${t('desacoplamiento absoluto', 'absolute decoupling')}) · <b>${fmt(D.nCre)}</b></span>`
    + (E.est ? `<span><i class="cuad rayado oscuro"></i>${t('con alguna cifra estimada', 'with an estimated figure')}</span>` : '')
    + `${CRISIS.map((c) => `<span><i class="cuad" style="background:${c.col}"></i>${c.es}</span>`).join('')}</div>${cita}`;
  const plot = armar('', ley);
  plot.innerHTML = `<div class="rc-split"><div class="rc-main"></div><div class="rc-cuota"><h4>${t('Reparto de la caída', 'Split of the fall')} ${E.a0}–${E.a1}</h4><div class="rc-cuota-svg"></div></div></div>`;
  barrasRecesiones(plot.querySelector('.rc-main'), D, u);
  cuotasRecesiones(plot.querySelector('.rc-cuota-svg'), D, u);
  const pR = 100 * D.totRec / tot, pCasos = 100 * D.nRec / (D.nRec + D.nCre);
  const pCrisis = D.totRec < 0 ? 100 * (D.totRec - sum2(D.porCrisis.get('otras'))) / D.totRec : null;
  const sel = E.p.filter((i) => D.porPais.get(i)?.nPar).slice(0, 12);
  const tabla = sel.length ? `<table class="che tabla-an"><thead><tr><th>${t('País', 'Country')}</th><th>${t('caída en recesión', 'fall in recession')}</th><th>${t('caída creciendo', 'fall with growth')}</th><th>% ${t('en recesión', 'in recession')}</th></tr></thead><tbody>`
    + sel.map((i) => { const q = D.porPais.get(i), s = q.rec + q.cre; return `<tr><td><i class="cuad" style="background:${colorPais(i)}"></i>${nombre(porIso.get(i))}</td><td class="n">${fmt(-q.rec)} <small>(${q.nRec})</small></td><td class="n">${fmt(-q.cre)} <small>(${q.nCre})</small></td><td class="n">${s < 0 ? `${fmt(100 * q.rec / s, 0)}&nbsp;%` : '—'}</td></tr>`; }).join('')
    + `</tbody></table><p class="nota">${t(`En ${u}; entre paréntesis, los años con caída.`, `In ${u}; in brackets, the years with a fall.`)}</p>` : '';
  leer(`<p>${t(`Entre ${E.a0} y ${E.a1}, ${Re.nom} bajaron de un año al siguiente en <b>${fmt(D.nRec + D.nCre)}</b> de ${fmt(D.nPar)} casos país-año con las cuatro cifras. Con ${Pb.art} cayendo (recesión) fueron ${fmt(D.nRec)} casos (${fmt(pCasos, 0)}&nbsp;%), pero sumaron el <b>${fmt(pR, 0)}&nbsp;%</b> de toda la caída (${fmt(-D.totRec)} de ${fmt(-tot)} ${u}); con ${Pb.art} creciendo (desacoplamiento absoluto), ${fmt(D.nCre)} casos y el ${fmt(100 - pR, 0)}&nbsp;%.`,
    `Between ${E.a0} and ${E.a1}, ${Re.nom} fell from one year to the next in <b>${fmt(D.nRec + D.nCre)}</b> of ${fmt(D.nPar)} country-years with all four figures. With ${Pb.art} falling (recession) there were ${fmt(D.nRec)} cases (${fmt(pCasos, 0)}&nbsp;%), but they added up to <b>${fmt(pR, 0)}&nbsp;%</b> of the whole fall (${fmt(-D.totRec)} of ${fmt(-tot)} ${u}); with ${Pb.art} growing (absolute decoupling), ${fmt(D.nCre)} cases and ${fmt(100 - pR, 0)}&nbsp;%.`)}</p>`
    + (pCrisis != null ? `<p>${t(`Las cinco crisis mundiales que señala el artículo (las dos guerras mundiales, 1929, las crisis del petróleo, 2008 y la covid) suman el <b>${fmt(pCrisis, 0)}&nbsp;%</b> de la caída en recesión.`, `The five global crises singled out by the paper (the two world wars, 1929, the oil crises, 2008 and covid) add up to <b>${fmt(pCrisis, 0)}&nbsp;%</b> of the fall in recession.`)}</p>` : '')
    + `<p>${t(`Quedan fuera ${fmt(D.fueraE + D.fueraP)} casos país-año a los que les falta alguna de las cuatro cifras: ${fmt(D.fueraE)} por las emisiones (casi todos, años anteriores a la primera cifra del país) y ${fmt(D.fueraP)} por el PIB${D.igual ? `; además, ${fmt(D.igual)} caídas con el PIB igual al del año anterior no cuentan en ningún lado` : ''}.`, `Left out: ${fmt(D.fueraE + D.fueraP)} country-years missing one of the four figures: ${fmt(D.fueraE)} for emissions (mostly years before the country's first figure) and ${fmt(D.fueraP)} for GDP${D.igual ? `; also, ${fmt(D.igual)} falls with GDP equal to the previous year's count on neither side` : ''}.`)}</p>`
    + `<p>${t('En el artículo, con su propia base y para 1820–2022, el 60&nbsp;% de la caída acumulada del CO2 fósil ocurrió en recesión (el 40&nbsp;% con todos los gases), y las cinco crisis suman el 67&nbsp;% de la caída del CO2 fósil en recesión (raya de trazos a la derecha, con el PIB total y todos los países). Qué cambia con los datos de CHE y por qué: «Novedades respecto al artículo», junto a la cita.', 'In the paper, with its own dataset and for 1820–2022, 60&nbsp;% of the cumulative fall in fossil CO2 happened in recessions (40&nbsp;% with all gases), and the five crises add up to 67&nbsp;% of the fall in fossil CO2 in recession (dashed line on the right, with total GDP and all countries). What changes with CHE data and why: «Updates since the paper», next to the citation.')}</p>`
    + tabla,
    t('Operaciones de presentación sobre las series de la base, y ninguna más: para cada país y año, el PIB y las emisiones se comparan con los del año anterior, solo si hay cifra en los dos años. Un año es de recesión si el PIB es menor que el del año anterior; la caída es la diferencia de emisiones entre los dos años, y cada barra suma las caídas de los países ese año (en el eje, la barra entre dos años es el cambio del uno al otro). No se interpola ni se rellena nada. La suma depende de cuántos países tienen cifra (franja gris de abajo): antes de 1900 son pocos. ', 'Display operations on the dataset series, and nothing else: for each country and year, GDP and emissions are compared with the previous year\'s, only when both years have figures. A year is a recession year if GDP is below the previous year\'s; the fall is the difference in emissions between the two years, and each bar adds up the falls of all countries that year (on the axis, the bar between two years is the change from one to the other). Nothing is interpolated or filled. The sum depends on how many countries have figures (grey strip at the bottom): before 1900 they are few. ')
    + (E.est ? t('Rayado: la parte de la caída en la que alguna de las cuatro cifras es estimada (por CHE o por la base de la que se toma). ', 'Hatched: the part of the fall where one of the four figures is estimated (by CHE or by the source dataset). ')
      + (E.rpib === 'pib_total' ? t('El PIB total es el de la base, que lo marca entero como calculado con partes estimadas: con él, todo sale rayado; con PIB por habitante se ve qué parte descansa en cifras de fuente. ', 'Total GDP is the dataset\'s, flagged throughout as computed with estimated parts: with it, everything is hatched; GDP per person shows which part rests on source figures. ') : '') : SIN_SENAL)
    + t('Las ventanas de las cinco crisis son las del código publicado con el artículo (Zenodo, registro 13944279): guerras mundiales 1914–1921 y 1939–1949, 1929–1935, petróleo 1973–1975 y 1980–1983, 2008–2015 y covid 2020–2021, con cada caída contada en su segundo año. El artículo cuenta la caída neta (descontando lo que subieran a la vez otras emisiones del país) y dice que con la bruta el resultado apenas cambia; aquí se cuenta la caída de la serie elegida. Emisiones territoriales, fronteras de hoy.', 'The windows of the five crises are those of the code published with the paper (Zenodo, record 13944279): world wars 1914–1921 and 1939–1949, 1929–1935, oil 1973–1975 and 1980–1983, 2008–2015 and covid 2020–2021, each fall counted in its second year. The paper counts the net fall (net of any simultaneous rise in the country\'s other emissions) and says the gross fall barely changes the result; here the fall of the chosen series is counted. Territorial emissions, present-day borders.'));
}

// ───────── 3c espacio seguro y justo: la figura 8 de Infante-Amate, Travieso y Aguilera (2024), con las series de CHE ─────────
// Operaciones de presentación, declaradas al lector: por habitante (÷ población de la base del mismo año); comparación con
// los umbrales fijos del artículo (SOS, arriba), sin recalcularlos; recuento de países por zona y de años dentro. Nada se
// interpola ni se rellena: un país sin las dos cifras un año no tiene punto ni zona ese año.
// Los grandes bloques de GEI (blq_*) llevan su propia bandera (0 publicado; 1 reestimado por CHE; 2 mezcla con estimación
// de CHE; 3 modelo de la fuente): aquí todo lo que no es 0 cuenta como estimado.
function valEsp(sid, iso, y) {
  if (!sid.startsWith('blq_')) return val(sid, iso, y);
  const q = P[sid], k = q?.idx.get(iso); if (k == null) return NUL;
  const j = y - q.p.y0; if (j < 0 || j >= q.p.v[k].length || q.p.v[k][j] == null) return NUL;
  return [q.p.v[k][j], q.fl[k][j] > 0 ? EST : 0];
}
const porHabEsp = (sid) => (i, y) => { const [a, ea] = valEsp(sid, i, y); if (a == null) return nada(ea); const [p, ep] = val('pob', i, y); return p > 0 ? [a * 1e6 / p, ea | ep] : nada(ep); };
// el límite (t por habitante) del año y: uno de los fijos del artículo, o, año a año, el borde de 1,5 °C con un 50 % de la
// franja que publica la base; null si no vale con esta medida de emisiones (o si la franja no tiene cifra ese año)
const limEsp = (y = E.a) => { const k = limK(); return k === 'din' ? bordeDin('sup_15_50', y) : k ? SOS.lim[k] : null; };
let ES_CACHE = null;
function datosEspacio() {
  const B = ES_BIEN[E.ebi], M = ES_EMI[E.eem], h = B.umbral, k = limK();
  const clave = `${E.ebi}|${E.eem}|${k}`;
  if (ES_CACHE?.clave === clave) return ES_CACHE;
  const fx = porHabEsp(M.sid), fy = serie(B.sid), zs = zonasDe(h, k ? 0 : null), anios = d3.range(ES_A0, ES_A1 + 1);
  const Ls = anios.map((y) => limEsp(y));
  const porAnio = anios.map((y) => ({ y, n: 0, z: Object.fromEntries(zs.map((z) => [z, 0])) }));
  const porPais = new Map(), csv = [], dentro = [];
  for (const p of indice) {
    let nD = 0, a = null, b = null;
    const fil = anios.map((y, j) => {
      const [x, ex] = fx(p.iso3, y), [v, ev] = fy(p.iso3, y), L = Ls[j];
      if (x == null || v == null || !Number.isFinite(x) || !Number.isFinite(v) || (k && L == null)) return null;
      const z = zonaDe(x, v, h, L), A = porAnio[j];
      A.n++; if (z) A.z[z]++;
      if (z === 'dentro') { nD++; a ??= y; b = y; }
      csv.push({ pais: p.es, iso3: p.iso3, anio: y, bienestar: B.sid, valor_bienestar: v, umbral_bienestar: h ?? '', emisiones: `${M.sid}_por_hab`, emisiones_por_hab: x, unidad: M.u, limite: k === 'din' ? 'franja año a año: borde de 1,5 °C con 50 % (base de emisiones)' : k ? ES_LIM[k] : '', limite_por_hab: L ?? '', zona:z ? ZONAS[z].es : '', estimado: (ex | ev) & EST ? 'sí' : 'no' });
      return { x, v, e: ex | ev, z };
    });
    if (!fil.some(Boolean)) continue;
    porPais.set(p.iso3, { fil, nD, a, b });
    if (nD) dentro.push({ iso: p.iso3, p, n: nD, a, b });
  }
  dentro.sort((u, w) => w.n - u.n || u.a - w.a);
  ES_CACHE = { clave, h, k, zs, porAnio, porPais, csv, dentro };
  return ES_CACHE;
}
// marcas del eje logarítmico simétrico: el 0, los límites que se ven (los del artículo o los bordes de la franja del año)
// y potencias, sin que se pisen
function marcasSim(sc, lims = []) {
  const [lo, hi] = sc.domain(), w = (v) => anchoTxt(fmt(v), F.fe) + F.fe;
  const vals = [];
  [0, ...lims.filter((v) => v != null), 10, 1, 30, 100, -1, -10, 3, -3, 0.3, 0.1, 20, 50, 2, 5, -5].forEach((v) => {
    if (v < lo || v > hi) return;
    if (vals.every((u) => Math.abs(sc(u) - sc(v)) >= (w(u) + w(v)) / 2)) vals.push(v);
  });
  return { vals: vals.sort((a, b) => a - b), f: (v) => fmt(v) };
}
const FR_HIST = '#dcefe0', FR_HOY = '#a9d8b4';
function dispersionEsp(cont, pts, D) {
  const { svg, W, H } = svgEn(cont);
  const B = ES_BIEN[E.ebi], M = ES_EMI[E.eem], { h, L } = D;
  // el rótulo del eje de emisiones va debajo de las cifras del eje, para no pisar los puntos de abajo
  const m = { t: Math.round(F.fe * 1.9), r: Math.round(F.fe * 1.5), b: Math.round(F.fe * 3.7), l: 40 };
  const y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
  const my = marcas(y, false, H - m.t - m.b, false); m.l = margenIzq(my);
  // emisiones: escala logarítmica simétrica (caben las emisiones netas negativas por los usos del suelo) o lineal; lo que
  // pase de −10 o de 100 t por habitante se dibuja en el borde (la cifra exacta, al pasar el ratón)
  const ex = d3.extent(pts, (d) => d.x);
  // año a año: los tres bordes del año elegido, copiados de la base (el de 50 % es el que cuenta para estar dentro)
  const din = D.k === 'din', fijo = M.franja && !din && D.k != null;
  const Bd = din ? { inf: bordeDin('inf_15_67', E.a), sup: bordeDin('sup_15_50', E.a), l2: bordeDin('l2_67', E.a) } : null;
  const lo = Math.max(-10, Math.min(0, ex[0])), hi = Math.min(100, Math.max(ex[1], din ? (Bd.l2 ?? 1) * 1.3 : fijo ? SOS.lim.hist * 1.3 : 1));
  const x = E.elog ? d3.scaleSymlog().constant(0.25).domain([lo, hi]) : d3.scaleLinear().domain([lo, hi]).nice();
  x.clamp(true);
  m.r = margenDer(x, m.r); x.range([m.l, W - m.r]);
  const mx = E.elog ? marcasSim(x, din ? [Bd.sup, Bd.l2] : fijo ? [SOS.lim.hist, SOS.lim.hoy] : []) : marcas(x, false, W - m.l - m.r, true);
  const yTop = y(1), yb = h != null ? y(h) : H - m.b;
  if (din && Bd.sup != null) {
    // la franja del año: clara por debajo del borde de 67 % (dentro con los dos bordes), más oscura entre el de 67 % y el de
    // 50 % (la franja), con borde verde hasta el de 50 %, que es el que cuenta; la línea de 2 °C, a trazos
    const g = svg.append('g').attr('pointer-events', 'none'), alto = Math.max(0, yb - yTop), op = h != null ? 1 : 0.6;
    if (Bd.inf != null) g.append('rect').attr('x', m.l).attr('y', yTop).attr('width', Math.max(0, x(Bd.inf) - m.l)).attr('height', alto).attr('fill', FR_HIST).attr('opacity', op);
    g.append('rect').attr('x', Bd.inf != null ? x(Bd.inf) : m.l).attr('y', yTop).attr('width', Math.max(0, x(Bd.sup) - (Bd.inf != null ? x(Bd.inf) : m.l))).attr('height', alto).attr('fill', FR_HOY).attr('opacity', op);
    g.append('rect').attr('x', m.l).attr('y', yTop).attr('width', Math.max(0, x(Bd.sup) - m.l)).attr('height', alto).attr('fill', 'none').attr('stroke', ZONAS.dentro.col).attr('stroke-width', 2);
    if (Bd.l2 != null) g.append('line').attr('x1', x(Bd.l2)).attr('x2', x(Bd.l2)).attr('y1', yTop).attr('y2', H - m.b).attr('stroke', ZONAS.dentro.col).attr('stroke-width', 1.6).attr('stroke-dasharray', '6 4');
  }
  // la franja fija: la histórica (3,5 t) clara y la de hoy (0,4 t) oscura, como en el artículo; la elegida, con borde
  if (fijo) {
    const g = svg.append('g').attr('pointer-events', 'none');
    [[SOS.lim.hist, FR_HIST], [SOS.lim.hoy, FR_HOY]].forEach(([lim, col]) => g.append('rect').attr('x', m.l).attr('y', yTop).attr('width', Math.max(0, x(lim) - m.l)).attr('height', Math.max(0, yb - yTop)).attr('fill', col).attr('opacity', h != null ? 1 : 0.6));
    if (L != null) g.append('rect').attr('x', m.l).attr('y', yTop).attr('width', Math.max(0, x(L) - m.l)).attr('height', Math.max(0, yb - yTop)).attr('fill', 'none').attr('stroke', ZONAS.dentro.col).attr('stroke-width', 2);
  }
  rejillaY(svg, y, my, m, W);
  svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(mx.vals).tickFormat(mx.f).tickSizeOuter(0));
  if (h != null) {
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(h)).attr('y2', y(h)).attr('stroke', '#2f6b45').attr('stroke-width', 1.4).attr('stroke-dasharray', '5 4');
    // a la izquierda, bajo la raya: ahí casi nunca hay puntos (poco bienestar con pocas emisiones queda más abajo)
    svg.append('text').attr('class', 'es-etq').attr('x', m.l + 6).attr('y', y(h) + F.fe * 1.15).text(`${t('umbral de bienestar', 'wellbeing threshold')} ${fmt(h)}`);
  }
  if (din && Bd.sup != null) {
    // rótulos: la franja del año en el borde derecho de su caja (si no cabe, solo el borde de 50 %); la de 2 °C, junto a su raya
    const yy = h != null ? yb - 5 : yTop + F.fe * 1.2;
    const largo = `${t('1,5 °C', '1.5 °C')} ${E.a}: ${Bd.inf != null ? `${fmt(Bd.inf)}–` : ''}${fmt(Bd.sup)} t`, corto = `${fmt(Bd.sup)} t`;
    svg.append('text').attr('class', 'es-etq').attr('x', x(Bd.sup) - 4).attr('y', yy).attr('text-anchor', 'end').text(anchoTxt(largo, F.fe, 'txt', 700) <= x(Bd.sup) - m.l - 8 ? largo : corto);
    if (Bd.l2 != null) {
      const t2 = `2 °C: ${fmt(Bd.l2)} t`, w2 = anchoTxt(t2, F.fe, 'txt', 700), der = x(Bd.l2) + 5 + w2 <= W - m.r;
      svg.append('text').attr('class', 'es-etq').attr('x', der ? x(Bd.l2) + 5 : x(Bd.l2) - 5).attr('y', yTop + F.fe * 1.2).attr('text-anchor', der ? 'start' : 'end').text(t2);
    }
    if (h != null && anchoTxt(t('Espacio seguro y justo', 'Safe and just space'), F.fe, 'txt', 700) < x(Bd.sup) - m.l - 10) svg.append('text').attr('class', 'es-etq').attr('x', m.l + 6).attr('y', yTop + F.fe * 1.2).text(t('Espacio seguro y justo', 'Safe and just space'));
  }
  if (fijo) {
    // los dos límites, en el borde derecho de su caja (el de 3,5 t sin entrar en la de 0,4 t; si no cabe, solo la cifra):
    // abajo de la caja si hay umbral; si no, arriba
    [[SOS.lim.hist, t('3,5 t: de 1850 a 2050', '3.5 t: 1850 to 2050'), x(SOS.lim.hoy)], [SOS.lim.hoy, t('0,4 t: hoy', '0.4 t: today'), m.l]].forEach(([lim, txt, desde]) => {
      const xx = x(lim), corto = `${fmt(lim)} t`, ancho = xx - desde - 8;
      const yy = h != null ? yb - 5 : yTop + F.fe * 1.2;
      svg.append('text').attr('class', 'es-etq').attr('x', xx - 4).attr('y', yy).attr('text-anchor', 'end').text(anchoTxt(txt, F.fe, 'txt', 700) <= ancho ? txt : corto);
    });
    if (h != null && anchoTxt(t('Espacio seguro y justo', 'Safe and just space'), F.fe, 'txt', 700) < x(SOS.lim.hist) - m.l - 10) svg.append('text').attr('class', 'es-etq').attr('x', m.l + 6).attr('y', yTop + F.fe * 1.2).text(t('Espacio seguro y justo', 'Safe and just space'));
  }
  svg.append('text').attr('class', 'rotulo').attr('x', W - m.r).attr('y', H - F.fe * 0.35).attr('text-anchor', 'end').text(((largo, corto) => (anchoTxt(largo, F.fe, 'txt', 500) <= W - m.r - 6 ? largo : recorta(corto, F.fe, W - m.r - 6, 'txt', 500)))(`${M.eje}, ${M.u} ${t('por habitante', 'per person')}${E.elog ? t(' · escala log', ' · log scale') : ''}`, `${M.u} ${t('por habitante', 'per person')}${E.elog ? ' · log' : ''}`));
  svg.append('text').attr('class', 'rotulo').attr('x', m.l + 6).attr('y', m.t - F.fe * 0.6).text(B.eje);
  svg.append('text').attr('class', 'marca-agua').attr('x', W - m.r - 8).attr('y', m.t + Math.min(H * 0.16, W * 0.09) + F.fe * 1.4).attr('text-anchor', 'end').style('font-size', `${Math.round(Math.min(H * 0.18, W * 0.1))}px`).text(E.a);
  const rad = d3.scaleSqrt().domain([0, d3.max(pts, (d) => d.pob || 0) || 1]).range([Math.max(2.5, F.fe * 0.22), Math.max(14, Math.min(W, H) * 0.05)]);
  const colP = (d) => (d.z ? ZONAS[d.z].col : colReg(d.p.regm));
  // trayectoria de cada país elegido desde 1870 hasta el año elegido
  E.p.forEach((iso) => {
    const q = D.porPais.get(iso); if (!q) return;
    const segs = []; let cur = [];
    q.fil.slice(0, E.a - ES_A0 + 1).forEach((d) => { if (d) cur.push([x(d.x), y(d.v)]); else { if (cur.length > 1) segs.push(cur); cur = []; } });
    if (cur.length > 1) segs.push(cur);
    segs.forEach((sg) => svg.append('path').attr('d', d3.line()(sg)).attr('fill', 'none').attr('stroke', colorPais(iso)).attr('stroke-width', Math.max(1.6, F.fe / 7)).attr('opacity', 0.75));
  });
  const tipE = (d) => { const q = D.porPais.get(d.iso); return `<b>${nombre(d.p)}</b> · ${E.a}<br>${B.eje}: <span class="t-num">${fmt(d.v, 3)}</span><br>${M.eje} ${t('por habitante', 'per person')}: <span class="t-num">${fmt(d.x)}</span> ${M.u}`
    + (d.z ? `<br><span style="color:${ZONAS[d.z].col}">■</span> ${ZONAS[d.z].es}` : '') + (D.zs[0] === 'dentro' ? `<br>${t('Años dentro', 'Years inside')}, ${ES_A0}–${ES_A1}: <span class="t-num">${q.nD}</span>` : '') + marcaTxt(d.e); };
  svg.append('g').selectAll('circle').data(pts.slice().sort((a, b) => (b.pob || 0) - (a.pob || 0))).join('circle')
    .attr('cx', (d) => x(d.x)).attr('cy', (d) => y(d.v)).attr('r', (d) => rad(d.pob || 0)).style('cursor', 'pointer')
    .attr('fill', (d) => (d.e & EST && E.est ? '#fff' : colP(d))).attr('fill-opacity', (d) => (d.e & EST && E.est ? 1 : 0.8))
    .attr('stroke', (d) => (E.p.includes(d.iso) ? '#15181e' : d3.color(colP(d)).darker(0.7))).attr('stroke-width', (d) => (E.p.includes(d.iso) ? 2.6 : d.e & EST && E.est ? 1.8 : 1.1))
    .on('mousemove', (ev, d) => tip(tipE(d), ev)).on('mouseleave', () => tip(null)).on('click', (ev, d) => alternar(d.iso));
  etiquetar(svg, pts.filter((d) => E.p.includes(d.iso)).map((d) => ({ x: x(d.x), y: y(d.v), r: rad(d.pob || 0), txt: nombre(d.p) })), W, H);
}
// países de cada zona, año a año (áreas apiladas), con el año elegido marcado
function cuentaEsp(cont, D) {
  const { svg, W, H } = svgEn(cont);
  if (!D.zs.length) { svg.append('text').attr('x', W / 2).attr('y', H / 2).attr('text-anchor', 'middle').attr('class', 'rotulo gris').text(t('Sin franja con esta combinación', 'No band with this combination')); return; }
  const m = { t: Math.round(F.fe * 1.7), r: Math.ceil(anchoTxt('0000', F.fe) / 2 + 6), b: Math.round(F.fe * 2.3), l: 40 };
  const filas = D.porAnio.map((A) => ({ y: A.y, n: A.n, ...A.z }));
  const capas = d3.stack().keys(D.zs)(filas);
  const y = d3.scaleLinear([0, d3.max(filas, (f) => f.n) || 1], [H - m.b, m.t]).nice();
  const my = marcas(y, false, H - m.t - m.b, false); m.l = margenIzq(my);
  const x = d3.scaleLinear([ES_A0, ES_A1], [m.l, W - m.r]);
  rejillaY(svg, y, my, m, W);
  const area = d3.area().x((d) => x(d.data.y)).y0((d) => y(d[0])).y1((d) => y(d[1]));
  capas.forEach((c) => svg.append('path').datum(c).attr('d', area).attr('fill', ZONAS[c.key].col).attr('opacity', 0.9));
  // la primera zona (dentro, o la de arriba del umbral, o la de debajo del límite) con su línea, que se vea aunque sea cero
  svg.append('path').datum(capas[0]).attr('d', d3.line().x((d) => x(d.data.y)).y((d) => y(d[1]))).attr('fill', 'none').attr('stroke', d3.color(ZONAS[D.zs[0]].col).darker(0.8)).attr('stroke-width', 2);
  ejeAnios(svg, x, H - m.b, ES_A0, ES_A1);
  svg.append('text').attr('class', 'rotulo').attr('x', m.l + 4).attr('y', m.t - F.fe * 0.6).text(t('países', 'countries'));
  const A = D.porAnio[E.a - ES_A0];
  svg.append('line').attr('x1', x(E.a)).attr('x2', x(E.a)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#15181e').attr('stroke-width', 1.4);
  const corto = { dentro: t('dentro', 'inside'), arriba: t('sobre el umbral', 'above the threshold'), bajo: t('bajo el límite', 'below the limit') }[D.zs[0]];
  const etq = `${E.a}: ${A.z[D.zs[0]]} ${corto}`;
  const derecha = x(E.a) + 6 + anchoTxt(etq, F.fe, 'txt', 700) < W - 2;
  svg.append('text').attr('class', 'es-etq').attr('x', derecha ? x(E.a) + 5 : x(E.a) - 5).attr('y', m.t + F.fe * 1.1).attr('text-anchor', derecha ? 'start' : 'end').text(etq);
  const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#8a8f98').style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', Math.max(1, W - m.l - m.r)).attr('height', Math.max(1, H - m.t - m.b)).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const yr = Math.max(ES_A0, Math.min(ES_A1, Math.round(x.invert(d3.pointer(ev)[0])))), F2 = D.porAnio[yr - ES_A0];
      regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
      tip(`<b>${yr}</b> · ${F2.n} ${t('países con las dos cifras', 'countries with both figures')}${D.zs.map((z) => `<div class="t-proc"><i class="t-cuad" style="background:${ZONAS[z].col}"></i>${ZONAS[z].es}: <span class="t-num">${F2.z[z]}</span></div>`).join('')}`, ev);
    })
    .on('mouseleave', () => { regla.style('display', 'none'); tip(null); });
}
const minusc = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
// carriles de los países elegidos: en qué zona estuvo cada uno, año a año, y cuántos años dentro
function carrilesEsp(cont, D) {
  const isos = E.p.filter((i) => D.porPais.has(i));
  if (!D.zs.length) { cont.innerHTML = ''; return; }
  if (!isos.length) { cont.innerHTML = `<p class="nota">${E.p.length ? t('Los países elegidos no tienen las dos cifras.', 'The chosen countries lack both figures.') : t('Elige países para ver en qué zona estuvo cada uno, año a año.', 'Choose countries to see which zone each was in, year by year.')}</p>`; return; }
  const lane = Math.round(F.fe * 1.35), gap = Math.max(3, Math.round(F.fe * 0.3)), conD = D.zs[0] === 'dentro';
  const W = Math.max(200, Math.floor(cont.clientWidth));
  const der = Math.max(conD ? Math.ceil(anchoTxt(t('99 años', '99 yrs'), F.fe, 'mono') + 10) : 0, Math.ceil(anchoTxt('0000', F.fe) / 2 + 4));
  const izq = Math.ceil(Math.min(W * 0.34, d3.max(isos, (i) => anchoTxt(nombre(porIso.get(i)), F.fe, 'txt', 600)) + 10));
  const H = isos.length * (lane + gap) + Math.round(F.fe * 2.3);
  // en pantalla ancha, como mucho la mitad de la columna (lo demás, desplazando); en el teléfono, entero
  const lado = cont.parentElement;
  cont.style.height = `${ESTRECHA.matches ? H : Math.min(H, Math.max(lane * 3, Math.floor(lado.clientHeight * 0.45)))}px`;
  const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H);
  const x = d3.scaleLinear([ES_A0, ES_A1 + 1], [izq, W - der]);
  const clave = (d) => (d ? d.z : '');
  isos.forEach((iso, k) => {
    const q = D.porPais.get(iso), y0 = k * (lane + gap);
    svg.append('text').attr('class', 'rotulo fuerte').attr('x', izq - 6).attr('y', y0 + lane / 2).attr('dy', '0.35em').attr('text-anchor', 'end').text(recorta(nombre(porIso.get(iso)), F.fe, izq - 8, 'txt', 600));
    svg.append('rect').attr('x', izq).attr('y', y0).attr('width', W - der - izq).attr('height', lane).attr('fill', '#f1ede4');
    // tramos seguidos de la misma zona, en un solo rectángulo
    let a = 0;
    for (let j = 1; j <= q.fil.length; j++) {
      if (j < q.fil.length && clave(q.fil[j]) === clave(q.fil[a])) continue;
      const z = clave(q.fil[a]);
      if (z) svg.append('rect').attr('x', x(ES_A0 + a)).attr('y', y0).attr('width', Math.max(0.5, x(ES_A0 + j) - x(ES_A0 + a))).attr('height', lane).attr('fill', ZONAS[z].col);
      a = j;
    }
    if (conD) svg.append('text').attr('class', 'rotulo num').attr('x', W - der + 6).attr('y', y0 + lane / 2).attr('dy', '0.35em').attr('fill', q.nD ? ZONAS.dentro.col : '#8a8f98').text(`${q.nD} ${t('años', 'yrs')}`);
    svg.append('rect').attr('x', izq).attr('y', y0).attr('width', W - der - izq).attr('height', lane).attr('fill', 'transparent')
      .on('mousemove', (ev) => {
        const yr = Math.max(ES_A0, Math.min(ES_A1, Math.floor(x.invert(d3.pointer(ev)[0])))), d = q.fil[yr - ES_A0];
        tip(`<b>${nombre(porIso.get(iso))}</b> · ${yr}<br>${d ? `<span style="color:${ZONAS[d.z].col}">■</span> ${ZONAS[d.z].es}<br>${ES_BIEN[E.ebi].eje}: <span class="t-num">${fmt(d.v, 3)}</span><br>${ES_EMI[E.eem].eje}: <span class="t-num">${fmt(d.x)}</span> ${ES_EMI[E.eem].u} ${t('por hab.', 'per person')}${marcaTxt(d.e)}` : t('Sin las dos cifras ese año', 'Without both figures that year')}`, ev);
      })
      .on('mouseleave', () => tip(null)).on('click', () => alternar(iso));
  });
  const yEje = isos.length * (lane + gap) + 2;
  svg.append('line').attr('x1', x(E.a + 0.5)).attr('x2', x(E.a + 0.5)).attr('y1', 0).attr('y2', yEje).attr('stroke', '#15181e').attr('stroke-width', 1.4).attr('pointer-events', 'none');
  ejeAnios(svg, x, yEje, ES_A0, ES_A1);
}
// la franja en el tiempo (1850-2050): los tres bordes copiados de la base y, si la base lo da, la media mundial por habitante
// de sus agregados (suma de los países con cifra ÷ su población; a puntos donde cubre menos del 80 % de la población)
const AGR_ESP = {};
async function agrEsp(v) { if (v && !(v in AGR_ESP)) AGR_ESP[v] = await cargar(`agregados/${v}.json`).catch(() => null); return AGR_ESP[v] || null; }
function mundoEsp(v) {
  const A = AGR_ESP[v], k = A ? A.agr.indexOf('mundo|World') : -1;
  return k < 0 ? [] : A.ph[k].map((x, j) => ({ y: A.y0 + j, v: x, cob: A.cob[k][j] }));
}
function franjaTiempo(cont, M) {
  const { svg, W, H } = svgEn(cont);
  const C = BANDA_DIN.cestas[M.din], y0 = BANDA_DIN.y0, y1 = BANDA_DIN.y1;
  const fila = (b) => C.bordes[b].v.map((v, j) => ({ y: y0 + j, v }));
  const inf = fila('inf_15_67'), sup = fila('sup_15_50'), l2 = fila('l2_67');
  const mun = mundoEsp(M.agr).filter((d) => d.y >= y0 && d.y <= y1);
  const ult = d3.max(sup.filter((d) => d.v != null), (d) => d.y) ?? y1;
  const maxV = d3.max([...l2, ...mun].map((d) => d.v).filter((v) => v != null)) || 1;
  const m = { t: Math.round(F.fe * 1.7), r: Math.ceil(anchoTxt('0000', F.fe) / 2 + 6), b: Math.round(F.fe * 2.3), l: 40 };
  const y = d3.scaleLinear([0, maxV * 1.08], [H - m.b, m.t]).nice();
  const my = marcas(y, false, H - m.t - m.b, false); m.l = margenIzq(my);
  const x = d3.scaleLinear([y0, y1], [m.l, W - m.r]);
  // años sin emisiones del año anterior todavía: la franja queda vacía (no se inventan emisiones futuras)
  if (ult < y1) {
    svg.append('rect').attr('x', x(ult + 0.5)).attr('y', m.t).attr('width', Math.max(0, x(y1) - x(ult + 0.5))).attr('height', Math.max(0, H - m.b - m.t)).attr('fill', '#f1ede4');
    const txt = t('sin datos aún', 'no data yet');
    if (anchoTxt(txt, F.fe, 'txt', 500) < x(y1) - x(ult + 0.5) - 6) svg.append('text').attr('class', 'rotulo gris').attr('x', x(y1) - 3).attr('y', H - m.b - 5).attr('text-anchor', 'end').text(txt);
  }
  rejillaY(svg, y, my, m, W);
  const hay = (d) => d && d.v != null;
  svg.append('path').datum(d3.zip(inf, sup)).attr('fill', FR_HOY).attr('opacity', 0.95)
    .attr('d', d3.area().defined(([a, b]) => hay(a) && hay(b)).x(([a]) => x(a.y)).y0(([a]) => y(a.v)).y1(([, b]) => y(b.v)));
  const linea = d3.line().defined(hay).x((d) => x(d.y)).y((d) => y(d.v));
  svg.append('path').datum(inf).attr('d', linea).attr('fill', 'none').attr('stroke', ZONAS.dentro.col).attr('stroke-width', 1.1);
  svg.append('path').datum(sup).attr('d', linea).attr('fill', 'none').attr('stroke', ZONAS.dentro.col).attr('stroke-width', 2.2);
  svg.append('path').datum(l2).attr('d', linea).attr('fill', 'none').attr('stroke', ZONAS.dentro.col).attr('stroke-width', 1.6).attr('stroke-dasharray', '6 4');
  if (mun.length) {
    const bien = (d) => hay(d) && d.cob != null && d.cob >= 80, flojo = (d) => hay(d) && !(d.cob != null && d.cob >= 80);
    svg.append('path').datum(mun).attr('d', d3.line().defined(bien).x((d) => x(d.y)).y((d) => y(d.v))).attr('fill', 'none').attr('stroke', '#15181e').attr('stroke-width', 1.8);
    // a puntos, los años con poca cobertura (y el tramo que los une con los buenos)
    const tramosF = []; let cur = null;
    mun.forEach((d, i) => { const ant = mun[i - 1]; if (flojo(d) || (flojo(ant) && hay(d))) { if (!cur) { cur = hay(ant) ? [ant] : []; tramosF.push(cur); } cur.push(d); } else cur = null; });
    tramosF.forEach((q) => svg.append('path').attr('d', d3.line().x((d) => x(d.y)).y((d) => y(d.v))(q.filter(hay))).attr('fill', 'none').attr('stroke', '#8a8f98').attr('stroke-width', 1.6).attr('stroke-dasharray', '1.5 3').attr('stroke-linecap', 'round'));
  }
  ejeAnios(svg, x, H - m.b, y0, y1);
  svg.append('text').attr('class', 'rotulo').attr('x', m.l + 4).attr('y', m.t - F.fe * 0.6).text(`${M.u} ${t('por habitante y año', 'per person per year')}`);
  // rótulos al final de los datos, sin pisarse: 2 °C, la franja de 1,5 °C y el mundo
  const enU = (s) => s.find((d) => d.y === ult)?.v;
  const mu = mun.filter(hay).at(-1);
  const etqs = [[enU(l2), '2 °C'], [enU(inf) != null && enU(sup) != null ? (enU(inf) + enU(sup)) / 2 : null, t('1,5 °C', '1.5 °C')], [mu?.v, t('mundo', 'world')]]
    .filter(([v]) => v != null).map(([v, txt]) => ({ yy: y(v), txt })).sort((a, b) => a.yy - b.yy);
  for (let i = 1; i < etqs.length; i++) etqs[i].yy = Math.max(etqs[i].yy, etqs[i - 1].yy + F.fe * 1.05);
  const xe = x(ult) + 4, cabe = etqs.every((e) => xe + anchoTxt(e.txt, F.fe, 'txt', 700) <= W - 2);
  etqs.forEach((e) => svg.append('text').attr('class', 'es-etq').attr('x', cabe ? xe : x(ult) - 4).attr('y', e.yy).attr('dy', '0.35em').attr('text-anchor', cabe ? 'start' : 'end').text(e.txt));
  svg.append('line').attr('x1', x(E.a)).attr('x2', x(E.a)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#15181e').attr('stroke-width', 1.4);
  const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#8a8f98').style('display', 'none');
  const est = (yr) => { const e = C.bordes.sup_15_50.est, j = yr - y0; let n = 0; for (let i = 0; i < e.length; i += 2) { n += e[i]; if (j < n) return e[i + 1]; } return null; };
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', Math.max(1, W - m.l - m.r)).attr('height', Math.max(1, H - m.t - m.b)).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const yr = Math.max(y0, Math.min(y1, Math.round(x.invert(d3.pointer(ev)[0])))), j = yr - y0, w = mun.find((d) => d.y === yr);
      regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
      const dic = BANDA_DIN.dicc?.estado?.[est(yr)];
      const fila2 = (nom, v) => `<div class="t-proc">${nom}: <span class="t-num">${v != null ? fmt(v) : '—'}</span> ${M.u}</div>`;
      tip(`<b>${yr}</b>${inf[j]?.v != null || sup[j]?.v != null ? fila2(t('1,5 °C, 67 %', '1.5 °C, 67 %'), inf[j]?.v) + fila2(t('1,5 °C, 50 % (cuenta para estar dentro)', '1.5 °C, 50 % (counts for inside)'), sup[j]?.v) + fila2(t('2 °C, 67 %', '2 °C, 67 %'), l2[j]?.v)
        : `<div class="t-proc">${dic ? t(dic.es, dic.en) : t('Sin franja ese año', 'No band that year')}</div>`}${w && w.v != null ? fila2(t('media mundial', 'world average'), w.v) + (w.cob != null && w.cob < 80 ? `<div class="t-proc t-gris">${t(`cubre el ${fmt(w.cob, 2)} % de la población`, `covers ${fmt(w.cob, 2)} % of the population`)}</div>` : '') : ''}`, ev);
    })
    .on('mouseleave', () => { regla.style('display', 'none'); tip(null); });
}
function infoEspacio() {
  const sec = (h, c) => `<h3>${h}</h3>${c}`;
  ventana(t('Cómo se fija la franja', 'How the band is set'),
    `<p>${t('El artículo compara cada país con un «espacio seguro y justo»: un bienestar al que todos los países deberían poder llegar y unas emisiones por habitante compatibles con el clima (p. 5 y figura 8, p. 10).', 'The paper compares each country with a “safe and just operating space”: a level of wellbeing every country should be able to reach, and per-person emissions compatible with the climate (p. 5 and Fig. 8, p. 10).')}</p>`
    + sec(t('Lo justo: el umbral de bienestar', 'Just: the wellbeing threshold'), `<p>${t('Que todos los países puedan llegar al bienestar medio de los países occidentales desde 2000: un IDH aumentado sin renta mayor de 0,69. Es el índice de Prados de la Escosura sin su parte de renta (esperanza de vida, escolarización y libertades), el que usa el artículo para poder comparar el bienestar con la renta y con las emisiones.', '“All countries should be able to converge to the average wellbeing standards enjoyed by Western countries since 2000 (AHDI&gt;0.69)”. This is Prados de la Escosura\'s augmented HDI without its income component (life expectancy, schooling and freedoms), which the paper uses so that wellbeing can be compared with income and with emissions.')}</p>`)
    + sec(t('Lo seguro: el límite de emisiones', 'Safe: the emissions limit'), `<p>${t('A cada persona le toca la misma parte del presupuesto de carbono para no pasar de 1,5 °C con un 50 % de probabilidad: lo emitido desde 1850 más el presupuesto que queda según el Global Carbon Budget 2023, repartido entre toda la población de 1850 a 2050 (con las proyecciones de Naciones Unidas para los años que faltan). Salen unas <b>3,5 t CO2e por habitante y año</b>. Con el mismo cálculo, lo que queda de hoy a 2050 son <b>0,4 t</b>.', 'Each person gets “the per capita emissions that they would be entitled to between 1850 and 2050 to maintain global mean temperatures below 1.5 °C above pre-industrial levels”: emissions since 1850 plus the remaining budget in the Global Carbon Budget 2023 (50 % probability), divided among the whole population of 1850–2050 (UN projections for the years to come). The result is about <b>3.5 t CO2e per person per year</b>; with the same procedure, what remains from today to 2050 is <b>0.4 t</b>.')}</p>`
      + `<p>${t('El artículo cuenta todos los gases de efecto invernadero, también los de usos del suelo, y no encuentra ningún país ni región dentro en ningún momento (p. 11).', 'The paper counts all greenhouse gases, land use included, and finds no country or region inside at any time (p. 11).')}</p>`)
    + sec(t('Lo que hace este análisis', 'What this analysis does'), `<p>${t('Toma esos umbrales tal cual, sin recalcularlos, y los compara con las series de CHE: para cada país y año, el IDH y las emisiones de la base divididas por la población de ese año. Dentro de la franja quiere decir bienestar por encima del umbral y emisiones por habitante iguales o menores que el límite elegido, el mismo año. Las series de CHE no son las del artículo, así que el resultado puede no coincidir.', 'It takes those thresholds as they are, without recomputing them, and compares them with CHE series: for each country and year, the HDI and the dataset\'s emissions divided by that year\'s population. Inside the band means wellbeing above the threshold and per-person emissions equal to or below the chosen limit, in the same year. CHE series are not the paper\'s, so the result may differ.')}</p>`
      + `<p>${t(`El artículo rotula el límite en CO2e, pero con las series de CHE sale con la historia de CO2 (${CIF_FR('repro_3_5_co2_total_gcb2023')} t por habitante con CO2; con todos los gases serían ${CIF_FR('repro_3_5_co2e_gcb2023')} t), y el presupuesto restante que usa es solo de CO2. Por eso la franja fija se dibuja con el CO2 total. Para el IDH (CHE), el artículo no da en el texto el umbral de bienestar; con su misma regla (la media de los países occidentales desde 2000), la base del IDH lo calcula para este índice.`, `The paper labels the limit in CO2e, but with CHE's series it comes from the CO2 history (${CIF_FR('repro_3_5_co2_total_gcb2023')} t per person with CO2; with all gases it would be ${CIF_FR('repro_3_5_co2e_gcb2023')} t), and the remaining budget it uses is CO2-only. So the fixed band is drawn with total CO2. For the HDI (CHE), the paper does not state the wellbeing threshold; with its same rule (the mean of Western countries since 2000), the HDI dataset computes it for this index.`)}</p>`
      + `<p>${t('Prados de la Escosura publica su índice en años sueltos (1870, 1880… 2020); los años de entre medias son estimaciones de la base del IDH y salen señalados con «señalar lo estimado».', 'Prados de la Escosura publishes his index for benchmark years (1870, 1880… 2020); the years in between are estimates by the HDI dataset and are flagged with «mark estimated figures».')}</p>`)
    + sec(t('La franja año a año', 'The band year by year'), infoDin()));
}
// la franja año a año, explicada con las líneas que escribe la base (diccionario de franja_espacio) y las citas que da
function infoDin() {
  if (!BANDA_DIN) return `<p>${t('Los dos límites del artículo son dos momentos del mismo cálculo: en 1850 tocaban 3,5 t a cada persona y año; hoy, después de lo emitido, quedan 0,4 t. Año a año, el límite sería lo que queda del presupuesto ese año repartido entre todos los que viven de ese año a 2050. Está en preparación en la base de emisiones.', 'The paper\'s two limits are two moments of the same calculation: in 1850 each person was entitled to 3.5 t a year; today, after what has been emitted, 0.4 t remain. Year by year, the limit would be what remains of the budget that year, shared among everyone living from that year to 2050. It is in preparation in the emissions dataset.')}</p>`;
  const Dc = BANDA_DIN.dicc || {}, lin = (c, k) => (Dc[c]?.[k] ? t(Dc[c][k].es, Dc[c][k].en) : '');
  const s2 = BANDA_DIN.secundario?.co2_total;
  return `<p>${t('Los dos límites del artículo son dos momentos del mismo cálculo: en 1850 tocaban 3,5 t a cada persona y año; hoy, después de lo emitido, quedan 0,4 t. Año a año, el límite es lo que queda del presupuesto cada año, repartido entre todos los que viven de ese año a 2050. Así se ve cómo se estrecha el espacio seguro a medida que se emite.', 'The paper\'s two limits are two moments of the same calculation: in 1850 each person was entitled to 3.5 t a year; today, after what has been emitted, 0.4 t remain. Year by year, the limit is what remains of the budget each year, shared among everyone living from that year to 2050. This shows how the safe space narrows as emissions accumulate.')}</p>`
    + `<p>${t('Es una construcción de la base de emisiones de CHE (ninguna obra publicada da una franja por habitante que baje cada año con las emisiones), con sus propias emisiones mundiales, los presupuestos restantes del IPCC desde el 1 de enero de 2020 y la población de la base hasta 2023 y la de Naciones Unidas (variante media) de 2024 a 2050. El visor la copia tal cual, sin recalcularla.', 'It is a construction of the CHE emissions dataset (no published work gives a per-person band that falls each year with emissions), with its own world emissions, the IPCC remaining budgets from 1 January 2020, and the dataset\'s population up to 2023 and the United Nations\' (medium variant) from 2024 to 2050. The viewer copies it as it is, without recomputing it.')}</p>`
    + `<ul><li>${lin('reparto', 'vivos_t_2050')}</li><li>${lin('borde', 'inf_15_67')}</li><li>${lin('borde', 'sup_15_50')}</li><li>${lin('borde', 'l2_67')}</li><li>${lin('cesta', 'co2_total')}</li><li>${lin('cesta', 'co2e')}</li><li>${lin('estado', 'agotado')}</li><li>${lin('estado', 'sin_emisiones_de_t_menos_1')}</li></ul>`
    + `<p>${t('Dentro de la franja cuenta contra el borde de 1,5 °C con un 50 % de probabilidad, el del artículo: emisiones por habitante iguales o menores que ese borde, el mismo año. La franja entre el 67 % y el 50 % es la incertidumbre del presupuesto; la línea de 2 °C va aparte.', 'Inside the band is counted against the 1.5 °C edge with 50 % probability, the paper\'s: per-person emissions equal to or below that edge, in the same year. The band between 67 % and 50 % is the uncertainty of the budget; the 2 °C line is shown separately.')}</p>`
    + `<p>${t(`La franja reproduce las 3,5 t del artículo solo de forma aproximada: en 1850, con el CO2, salen ${s2 ? fmt(s2.v0) : '3,9'} t con el presupuesto del IPCC y ${CIF_FR('repro_3_5_co2_total_gcb2023')} t con el del artículo, un ${CIF_FR('dif_3_5_co2_total_gcb2023', 0)} % más; con todos los gases (CO2e) saldrían ${CIF_FR('repro_3_5_co2e_gcb2023')} t, un ${CIF_FR('dif_3_5_co2e_gcb2023', 0)} % más. Se acerca con el CO2, no con el CO2e.`, `The band reproduces the paper's 3.5 t only approximately: in 1850, with CO2, it gives ${s2 ? fmt(s2.v0) : '3.9'} t with the IPCC budget and ${CIF_FR('repro_3_5_co2_total_gcb2023')} t with the paper's, ${CIF_FR('dif_3_5_co2_total_gcb2023', 0)} % more; with all gases (CO2e) it would be ${CIF_FR('repro_3_5_co2e_gcb2023')} t, ${CIF_FR('dif_3_5_co2e_gcb2023', 0)} % more. It comes close with CO2, not with CO2e.`)}</p>`
    + (s2 ? `<p>${lin('reparto', 'todos_1850_2050')} ${t(`Con ese reparto, la franja de CO2 a 1,5 °C con un 50 % vale ${fmt(s2.v1, 2)} t en ${s2.y1}: es el 0,4 t del artículo. No se dibuja: el reparto principal es el de quienes viven de cada año a 2050.`, `With that allocation, the CO2 band at 1.5 °C with 50 % is ${fmt(s2.v1, 2)} t in ${s2.y1}: the paper's 0.4 t. It is not drawn: the main allocation is that of those living from each year to 2050.`)}</p>` : '')
    + `<p class="nota">${t('Fuentes: Infante-Amate, Travieso y Aguilera (2024), <i>World Development</i> 184, 106754, p. 5 (el presupuesto y su reparto entre la población de 1850 a 2050); IPCC, Sexto Informe de Evaluación, Grupo de Trabajo I, resumen para responsables de políticas, tabla SPM.2 (presupuestos restantes de CO2 desde el 1 de enero de 2020: 500, 400 y 1150 Gt); IPCC, Sexto Informe de Evaluación, Grupo de Trabajo III, resumen para responsables de políticas, C.1.2 (reducciones medianas de los gases que no son CO2, para la cesta CO2e).', 'Sources: Infante-Amate, Travieso and Aguilera (2024), <i>World Development</i> 184, 106754, p. 5 (the budget and its allocation among the population of 1850–2050); IPCC, Sixth Assessment Report, Working Group I, Summary for Policymakers, Table SPM.2 (remaining CO2 budgets from 1 January 2020: 500, 400 and 1150 Gt); IPCC, Sixth Assessment Report, Working Group III, Summary for Policymakers, C.1.2 (median reductions of non-CO2 gases, for the CO2e basket).')}</p>`;
}
async function espacio() {
  const B = ES_BIEN[E.ebi], M = ES_EMI[E.eem];
  const din = limK() === 'din';
  await Promise.all([cargarPaneles([B.sid, M.sid, 'pob']), din ? agrEsp(M.agr) : null]);
  titulo(`${t('¿Qué países han estado en el', 'Which countries have been in the')} <b>${t('espacio seguro y justo', 'safe and just space')}</b>? ${E.a}`);
  const D = { ...datosEspacio(), L: limEsp(E.a) };
  CSV = D.csv;
  const pts = [];
  D.porPais.forEach((q, iso) => { const d = q.fil[E.a - ES_A0]; if (d) pts.push({ ...d, iso, p: porIso.get(iso), pob: val('pob', iso, E.a)[0] }); });
  if (pts.length < 3) return vacio(t('Pocos países con las dos cifras ese año', 'Too few countries with both figures that year'), t('Prueba otro año u otra medida.', 'Try another year or another measure.'));
  const A = D.porAnio[E.a - ES_A0];
  const cita = citaWD(din ? t('Umbrales de', 'Thresholds from') : t('Franja y umbrales de', 'Band and thresholds from'), t('figura 8 y p. 5', 'Fig. 8 and p. 5'),
    `${din ? `${t('Franja año a año: base de emisiones de CHE, con los presupuestos restantes del IPCC (Grupo I, tabla SPM.2) y, en CO2e, lo que no es CO2 según el Grupo III (C.1.2).', 'Year-by-year band: CHE emissions dataset, with the IPCC remaining budgets (Working Group I, Table SPM.2) and, in CO2e, the non-CO2 share from Working Group III (C.1.2).')} ` : ''}${t('El IDH, las emisiones y la población son las series de CHE.', 'HDI, emissions and population are CHE series.')} <button type="button" class="an-nov" data-info="esp:franja" aria-haspopup="dialog">${t('Cómo se fija la franja', 'How the band is set')}</button>`);
  const fijo = M.franja && !din && D.k != null;
  const ley = `<div class="leyenda ley-centro">${D.zs.length ? D.zs.map((z) => `<span><i class="cuad" style="background:${ZONAS[z].col}"></i>${ZONAS[z].es} · <b>${A.z[z]}</b></span>`).join('') : REGS.map((rg) => `<span><i class="cuad" style="background:${colReg(rg)}"></i>${rg}</span>`).join('')}`
    + (fijo ? `<span><i class="cuad" style="background:${FR_HIST}"></i>${t('franja de 1850 a 2050 (3,5 t)', 'band for 1850–2050 (3.5 t)')}</span><span><i class="cuad" style="background:${FR_HOY}"></i>${t('franja de hoy a 2050 (0,4 t)', 'band from today to 2050 (0.4 t)')}</span>` : '')
    + (din ? `<span><i class="cuad" style="background:${FR_HOY}"></i>${t(`franja de 1,5 °C en ${E.a}: del 67 % al 50 % de probabilidad`, `1.5 °C band in ${E.a}: from 67 % to 50 % probability`)}</span><span><i style="border-top:2px dashed ${ZONAS.dentro.col}"></i>${t('2 °C (67 %)', '2 °C (67 %)')}</span>` : '')
    + (E.est ? `<span><i class="cuad hueco"></i>${t('alguna cifra estimada', 'an estimated figure')}</span>` : '')
    + `<span class="nota">${t('Tamaño: población.', 'Size: population.')}</span></div>${cita}`;
  const plot = armar('', ley);
  // año a año, arriba del lado: la franja en el tiempo (cómo se estrecha) con la media mundial por habitante
  const conMundo = din && mundoEsp(M.agr).some((d) => d.v != null);
  const hFr = din ? `<h4>${conMundo ? t('La franja, año a año, y la media mundial', 'The band, year by year, and the world average') : t('La franja, año a año', 'The band, year by year')}</h4><div class="es-cuenta es-franja"></div>` : '';
  plot.innerHTML = `<div class="es-split"><div class="es-main"></div><div class="es-lado">${hFr}<h4>${t('Países en cada zona, año a año', 'Countries in each zone, year by year')}</h4><div class="es-cuenta es-zonas"></div><h4>${t('Los países elegidos', 'The chosen countries')}</h4><div class="es-carriles"></div></div></div>`;
  if (ESTRECHA.matches) plot.style.height = 'auto';
  dispersionEsp(plot.querySelector('.es-main'), pts, D);
  carrilesEsp(plot.querySelector('.es-carriles'), D);
  cuentaEsp(plot.querySelector('.es-zonas'), D);
  if (din) franjaTiempo(plot.querySelector('.es-franja'), M);
  // lectura
  const lista = (l, max = 12) => `${l.slice(0, max).map((d) => nombre(d.p)).join(', ')}${l.length > max ? ` ${t('y', 'and')} ${l.length - max} ${t('más', 'more')}` : ''}`;
  const enA = pts.filter((d) => d.z === 'dentro').sort((a, b) => (b.pob || 0) - (a.pob || 0));
  let p1;
  // año a año, qué límite cuenta: el borde de 50 % de ese año (y, para comparar, el de 67 % y la línea de 2 °C)
  const bInf = din ? bordeDin('inf_15_67', E.a) : null, bL2 = din ? bordeDin('l2_67', E.a) : null;
  const limTxt = din ? t(` Dentro cuenta contra el borde de 1,5 °C con un 50 % de probabilidad de la franja de ${E.a}: ${fmt(D.L)} ${M.u} por habitante (el de 67 %, ${fmt(bInf)}; la línea de 2 °C, ${fmt(bL2)}).`, ` Inside is counted against the 1.5 °C edge with 50 % probability of the ${E.a} band: ${fmt(D.L)} ${M.u} per person (the 67 % edge, ${fmt(bInf)}; the 2 °C line, ${fmt(bL2)}).`) : '';
  if (D.zs[0] === 'dentro') {
    p1 = t(`En ${E.a}, de ${pts.length} países con las dos cifras, <b>${enA.length}</b> estaban dentro de la franja${enA.length ? `: ${lista(enA)}` : ''}.${limTxt} ${A.z.justo} tenían el bienestar por encima del umbral pero emitían por encima del límite; ${A.z.seguro} emitían dentro del límite, pero con el bienestar por debajo; ${A.z.fuera} no cumplían ni lo uno ni lo otro.`,
      `In ${E.a}, of ${pts.length} countries with both figures, <b>${enA.length}</b> were inside the band${enA.length ? `: ${lista(enA)}` : ''}.${limTxt} ${A.z.justo} had wellbeing above the threshold but emitted above the limit; ${A.z.seguro} emitted within the limit, but with wellbeing below the threshold; ${A.z.fuera} met neither.`);
  } else if (D.zs[0] === 'arriba') {
    p1 = t(`En ${E.a}, <b>${A.z.arriba}</b> de ${pts.length} países con las dos cifras tenían el bienestar por encima del umbral del artículo (${fmt(D.h)}). Con el CO2 fósil solo no hay límite de emisiones: la franja es para el CO2 total o para todos los gases.`, `In ${E.a}, <b>${A.z.arriba}</b> of ${pts.length} countries with both figures had wellbeing above the paper's threshold (${fmt(D.h)}). With fossil CO2 alone there is no emissions limit: the band is for total CO2 or for all gases.`);
  } else if (D.zs[0] === 'bajo') {
    p1 = t(`En ${E.a}, <b>${A.z.bajo}</b> de ${pts.length} países con las dos cifras emitían por debajo del límite elegido (${fmt(D.L)} ${M.u} por habitante).${limTxt} Sin umbral de bienestar para el IDH (CHE), no se puede decir quién estaba dentro de la franja.`, `In ${E.a}, <b>${A.z.bajo}</b> of ${pts.length} countries with both figures emitted below the chosen limit (${fmt(D.L)} ${M.u} per person).${limTxt} Without a wellbeing threshold for the HDI (CHE), it cannot be said who was inside the band.`);
  } else {
    p1 = t('Con esta combinación no hay franja: la del artículo se define con el IDH aumentado sin renta y con todos los gases y usos del suelo.', 'With this combination there is no band: the paper\'s is defined with the augmented HDI without income and with all gases and land use.');
  }
  let p2 = '';
  if (D.zs[0] === 'dentro') {
    p2 = D.dentro.length
      ? t(`Entre ${ES_A0} y ${ES_A1}, <b>${D.dentro.length}</b> países estuvieron dentro algún año (años dentro; primero y último, no siempre seguidos): ${D.dentro.slice(0, 15).map((d) => `${nombre(d.p)} (${d.n}; ${d.a}${d.b > d.a ? `–${d.b}` : ''})`).join(', ')}${D.dentro.length > 15 ? ` y ${D.dentro.length - 15} más` : ''}.`,
        `Between ${ES_A0} and ${ES_A1}, <b>${D.dentro.length}</b> countries were inside in some year (years inside; first and last, not always in a row): ${D.dentro.slice(0, 15).map((d) => `${nombre(d.p)} (${d.n}; ${d.a}${d.b > d.a ? `–${d.b}` : ''})`).join(', ')}${D.dentro.length > 15 ? ` and ${D.dentro.length - 15} more` : ''}.`)
      : t(`Entre ${ES_A0} y ${ES_A1}, ningún país estuvo dentro de la franja ningún año.`, `Between ${ES_A0} and ${ES_A1}, no country was inside the band in any year.`);
  }
  const sel = E.p.filter((i) => D.porPais.has(i)).map((i) => [i, D.porPais.get(i)]);
  const p3 = sel.length && D.zs.length ? `<p>${sel.map(([i, q]) => { const d = q.fil[E.a - ES_A0]; return `<b>${nombre(porIso.get(i))}</b>: ${D.zs[0] === 'dentro' ? (q.nD ? t(`${q.nD} años dentro (${q.a}${q.b > q.a ? `–${q.b}` : ''})`, `${q.nD} years inside (${q.a}${q.b > q.a ? `–${q.b}` : ''})`) : t('nunca dentro', 'never inside')) + '; ' : ''}${d ? `${t('en', 'in')} ${E.a}, ${minusc(ZONAS[d.z].es)}` : t(`sin las dos cifras en ${E.a}`, `without both figures in ${E.a}`)}`; }).join(' · ')}.</p>` : '';
  const p4 = E.ebi === 'idha_sr' && E.eem === 'co2' ? `<p>${t('El artículo, con sus propias series de emisiones y de población y solo en los años de referencia de Prados, no encuentra ningún país ni región dentro de la franja en ningún momento (p. 11).', 'The paper, with its own emissions and population series and only for Prados\' benchmark years, finds no country or region inside the band at any time (p. 11).')}</p>` : '';
  leer(`<p>${p1}</p>${p2 ? `<p>${p2}</p>` : ''}${p3}${p4}`,
    hueco() + t('Por habitante: las emisiones de la base ÷ la población de la base del mismo año. Los umbrales son los del artículo, fijos y sin recalcular (IDH aumentado sin renta mayor de 0,69; 3,5 o 0,4 t CO2e por habitante y año); el artículo los saca de sus propias series de emisiones y de población, que no son las de CHE. Dentro de la franja: bienestar por encima del umbral y emisiones por habitante iguales o menores que el límite elegido, el mismo año. ', 'Per person: the dataset\'s emissions ÷ the dataset\'s population of the same year. The thresholds are the paper\'s, fixed and not recomputed (augmented HDI without income above 0.69; 3.5 or 0.4 t CO2e per person per year); the paper derives them from its own emissions and population series, which are not CHE\'s. Inside the band: wellbeing above the threshold and per-person emissions equal to or below the chosen limit, in the same year. ')
    + (din ? t('Año a año, el límite de cada año es el borde de 1,5 °C con un 50 % de probabilidad de la franja que publica la base de emisiones, copiado sin recalcular; la franja va de ese borde al de 67 %, y la línea de 2 °C va aparte. La media mundial es la de los agregados de la base (la suma de los países con cifra ÷ su población; sin búnkeres internacionales), a puntos donde cubre menos del 80 % de la población. El reparto del artículo (todas las personas-año de 1850 a 2050), que da su 0,4 t, no se dibuja. ', 'Year by year, each year\'s limit is the 1.5 °C edge with 50 % probability of the band published by the emissions dataset, copied without recomputing; the band runs from that edge to the 67 % one, and the 2 °C line is separate. The world average is that of the dataset\'s aggregates (the sum of countries with a figure ÷ their population; no international bunkers), dotted where it covers less than 80 % of the population. The paper\'s allocation (all person-years from 1850 to 2050), which gives its 0.4 t, is not drawn. ') : '')
    + (E.elog ? t('El flujo neto de los usos del suelo puede ser negativo: la escala logarítmica es simétrica para que quepan esos países. ', 'The net land-use flux can be negative: the log scale is symmetric so that those countries fit. ') : '')
    + t('Lo que pasa de −10 o de 100 t por habitante se dibuja en el borde (la cifra exacta, al pasar el ratón). Un país sin las dos cifras un año no tiene punto ni zona ese año: nada se interpola ni se rellena. Emisiones territoriales, fronteras de hoy.', 'Anything beyond −10 or 100 t per person sits on the edge (exact value on hover). A country without both figures in a year has no point or zone that year: nothing is interpolated or filled. Territorial emissions, present-day borders.'));
}

// ───────── 4 factores (Kaya, LMDI) con identidad a elegir ─────────
const Lm = (a, b) => (a === b ? a : (a - b) / (Math.log(a) - Math.log(b)));
// null si falta alguna cifra en los extremos; un número (PARC o MAL) si falta porque la energía es solo una cota mínima
// (algún combustible aún sin cifra en la base: repartiría mal el cambio) o por un consumo frágil, para contarlo
const bloqueo = (e) => (e & PARC ? PARC : e & MAL ? MAL : null);
const valK = (sid, iso, y) => sinCota(val(sid, iso, y));
function lmdi(iso, a, b, I) {
  const [c0, e0] = valK(I.tot, iso, a), [c1, e1] = valK(I.tot, iso, b);
  if (!(c0 > 0 && c1 > 0)) return bloqueo(e0 | e1);
  const w = Lm(c1, c0), ef = {}; let e = e0 | e1;
  for (const k of I.fac) { const [f0, x0] = FAC[k].f(iso, a), [f1, x1] = FAC[k].f(iso, b); if (!(f0 > 0 && f1 > 0)) return bloqueo(x0 | x1); ef[k] = w * Math.log(f1 / f0); e |= x0 | x1; }
  return { a, b, c0, c1, ef, total: c1 - c0, e };
}
// periodos (o años, en índices) que se quedan fuera, con su razón: [parciales, consumo frágil]
function sinKaya(iso, I) {
  if (E.vis === 'indices') return cuentaSin(d3.range(E.a0, E.a1 + 1).map((y) => [valK(I.tot, iso, y), ...I.fac.map((k) => FAC[k].f(iso, y))].filter(([v]) => v == null).reduce((s, [, e]) => s | e, 0)).filter(Boolean));
  return cuentaSin(periodos().map(([a, b]) => lmdi(iso, a, b, I)).filter((d) => typeof d === 'number'));
}
function periodos() {
  if (E.per === 'tramo') return [[E.a0, E.a1]];
  const paso = E.per === 'decadas' ? 10 : 1, out = []; let a = E.a0;
  for (; a + paso <= E.a1; a += paso) out.push([a, a + paso]);
  if (a < E.a1) out.push([a, E.a1]);
  return out;
}
function dibujaKaya(cont, iso, I, solo) {
  if (E.vis === 'indices') {
    const anios = d3.range(E.a0, E.a1 + 1);
    const fns = [['tot', (y) => valK(I.tot, iso, y), t('total', 'total'), '#15181e'], ...I.fac.map((k) => [k, (y) => FAC[k].f(iso, y), FAC[k].es, FAC[k].col])];
    const base = anios.find((y) => fns.every(([, fn]) => fn(y)[0] > 0));
    if (base == null) { cont.innerHTML = `<p class="nota">${t('Ningún año con todas las cifras en este tramo.', 'No year with every figure in this span.')}</p>`; return false; }
    const series = fns.map(([k, fn, nom, col]) => { const b = fn(base)[0]; return { nom: k === 'tot' ? (I.tot === 'co2_fosil' ? t('CO2 fósil', 'fossil CO2') : t('energía fósil', 'fossil energy')) : nom, col, f: anios.map((y) => { const [v, e] = fn(y); return { y, v: v > 0 ? 100 * v / b : null, e }; }) }; });
    const vs = series.flatMap((s) => s.f.map((d) => d.v)).filter((v) => v > 0);
    const log = d3.max(vs) / d3.min(vs) > 20;
    CSV.push(...series.flatMap((s) => s.f.filter((d) => d.v != null).map((d) => ({ pais: porIso.get(iso).es, serie: s.nom, anio: d.y, indice: d.v, base, estimado: d.e & EST ? 'sí' : 'no' }))));
    graficoLineas(cont, { series, a0: E.a0, a1: E.a1, log, unidad: `${t('índice', 'index')}, ${base} = 100${log ? t(' · escala log', ' · log scale') : ''}`, finales: solo });
    return true;
  }
  const filasD = periodos().map(([a, b]) => lmdi(iso, a, b, I)).filter((d) => d && typeof d === 'object');
  CSV.push(...filasD.map((d) => ({ pais: porIso.get(iso).es, identidad: I.formula, desde: d.a, hasta: d.b, ...Object.fromEntries(I.fac.map((k) => [`efecto_${FAC[k].c}`, d.ef[k]])), cambio_total: d.total, unidad: I.u, estimado: d.e & EST ? 'sí' : 'no' })));
  if (!filasD.length) { cont.innerHTML = `<p class="nota">${t('Sin periodos con todas las cifras en sus dos extremos.', 'No periods with every figure at both ends.')}</p>`; return false; }
  const { svg, W, H } = svgEn(cont);
  const tr = tramas(svg);
  const m = { t: Math.round(F.fe * 1.9), r: Math.ceil(anchoTxt('0000', F.fe) / 2 + 6), b: Math.round(F.fe * 2.3), l: 40 };
  const marcar = (sel, e) => { if (E.est && e & EST) sel.clone().attr('fill', tr.est).attr('pointer-events', 'none'); };
  if (E.vis === 'cascada') {
    const s = (k) => d3.sum(filasD, (d) => d.ef[k]);
    const c0 = filasD[0].c0, c1 = filasD[filasD.length - 1].c1, eAll = filasD.reduce((a, d) => a | d.e, 0);
    const pasos = [[`${filasD[0].a}`, 0, c0, '#15181e', eAll]]; let acc = c0;
    I.fac.forEach((k) => { pasos.push([FAC[k].c, acc, acc + s(k), FAC[k].col, eAll]); acc += s(k); });
    pasos.push([`${filasD[filasD.length - 1].b}`, 0, c1, '#15181e', eAll]);
    const y = d3.scaleLinear().domain([Math.min(0, d3.min(pasos, (p) => Math.min(p[1], p[2]))), d3.max(pasos, (p) => Math.max(p[1], p[2]))]).range([H - m.b, m.t]).nice();
    const my = marcas(y, false, H - m.t - m.b, false); m.l = margenIzq(my);
    const x = d3.scaleBand().domain(pasos.map((p) => p[0])).range([m.l, W - m.r]).padding(0.28);
    rejillaY(svg, y, my, m, W);
    svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickSize(0).tickPadding(F.fe * 0.5));
    pasos.forEach(([l, a, b, c, e], k) => {
      const bar = svg.append('rect').attr('x', x(l)).attr('width', x.bandwidth()).attr('y', y(Math.max(a, b))).attr('height', Math.max(1, Math.abs(y(a) - y(b)))).attr('fill', c)
        .on('mousemove', (ev) => tip(`<b>${nombre(porIso.get(iso))} · ${filasD[0].a}–${filasD[filasD.length - 1].b}</b><br>${k === 0 || k === pasos.length - 1 ? `${l}: <span class="t-num">${fmt(b)}</span> ${I.u}` : `${FAC[I.fac[k - 1]].es}: <span class="t-num">${b - a >= 0 ? '+' : ''}${fmt(b - a)}</span> ${I.u}`}${marcaTxt(e)}`, ev)).on('mouseleave', () => tip(null));
      marcar(bar, e);
      svg.append('text').attr('class', 'rotulo').attr('x', x(l) + x.bandwidth() / 2).attr('y', y(Math.max(a, b)) - 4).attr('text-anchor', 'middle').text((k === 0 || k === pasos.length - 1 ? '' : b - a >= 0 ? '+' : '') + fmt(k === 0 || k === pasos.length - 1 ? b : b - a));
    });
    svg.append('text').attr('class', 'rotulo').attr('x', m.l + 4).attr('y', m.t - F.fe * 0.6).text(I.u);
    return true;
  }
  const ext = [d3.min(filasD, (d) => Math.min(d.total, d3.sum(I.fac, (k) => Math.min(0, d.ef[k])))), d3.max(filasD, (d) => Math.max(d.total, d3.sum(I.fac, (k) => Math.max(0, d.ef[k]))))];
  const y = d3.scaleLinear().domain([Math.min(0, ext[0]), Math.max(0, ext[1]) || 1]).range([H - m.b, m.t]).nice();
  const my = marcas(y, false, H - m.t - m.b, false); m.l = Math.max(margenIzq(my), Math.ceil(anchoTxt('0000', F.fe) / 2) + 6);
  const x = d3.scaleLinear([E.a0, E.a1], [m.l, W - m.r]);
  rejillaY(svg, y, my, m, W);
  ejeAnios(svg, x, H - m.b, E.a0, E.a1);
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', '#15181e');
  const hueco = E.per === 'anios' ? 0.12 : 0.2;
  filasD.forEach((d) => {
    const x0 = x(d.a), w = x(d.b) - x0, bx = x0 + w * hueco / 2, bw = Math.max(1, w * (1 - hueco));
    let pos = 0, neg = 0;
    I.fac.forEach((k) => {
      const v = d.ef[k], y0 = v >= 0 ? pos : neg, y1 = y0 + v;
      if (v >= 0) pos = y1; else neg = y1;
      const bar = svg.append('rect').attr('x', bx).attr('width', bw).attr('y', y(Math.max(y0, y1))).attr('height', Math.abs(y(y0) - y(y1))).attr('fill', FAC[k].col)
        .on('mousemove', (e) => tip(`<b>${nombre(porIso.get(iso))} · ${d.a}–${d.b}</b><br>${FAC[k].es}: <span class="t-num">${v >= 0 ? '+' : ''}${fmt(v)}</span> ${I.u}<br>${t('cambio total', 'total change')}: <span class="t-num">${fmt(d.total)}</span> ${I.u}${marcaTxt(d.e)}`, e)).on('mouseleave', () => tip(null));
      marcar(bar, d.e);
    });
    svg.append('rect').attr('x', bx + bw * 0.15).attr('width', bw * 0.7).attr('y', y(d.total) - 1.5).attr('height', 3).attr('fill', '#15181e').attr('pointer-events', 'none');
  });
  svg.append('text').attr('class', 'rotulo').attr('x', m.l + 4).attr('y', m.t - F.fe * 0.6).text(`${I.u} · ${t('cambio en cada periodo', 'change in each period')}`);
  return true;
}
async function factores() {
  const I = IDENT[E.kid];
  await cargarPaneles(I.need);
  const quien = E.p.length === 1 ? nombre(porIso.get(E.p[0])) : `${E.p.length} ${t('países', 'countries')}`;
  titulo(`${t('¿Qué movió', 'What drove')} ${I.art}? <b>${quien}</b>, ${E.a0}–${E.a1} <small class="formula-t">${I.formula}</small>`);
  if (!E.p.length) return vacio(t('Elige uno o varios países', 'Pick one or more countries'), t('Con varios, una faceta por país.', 'Several: one facet each.'));
  CSV = [];
  const conE = I.need.includes('ene_total_cons');
  const ps = E.p.slice(0, 12);
  const sinK = conE ? ps.map((iso) => sinKaya(iso, I)) : [];
  const nP = d3.sum(sinK, (s) => s[0]), nM = d3.sum(sinK, (s) => s[1]);
  // los países cuya energía aún es una cota mínima al principio del tramo: desde qué año tiene los tres combustibles
  const desdeE = conE ? ps.map((iso) => [iso, primerCompleto('ene_total_cons', iso)]).filter(([, y]) => y != null && y > E.a0) : [];
  const desdeTxt = desdeE.map(([iso, y]) => `${nombre(porIso.get(iso))} ${t('desde', 'from')} ${y}`).join(', ');
  const ley = E.vis === 'indices' ? leyendaLineas({}) + `<div class="leyenda">${[[t('total', 'total'), '#15181e'], ...I.fac.map((k) => [FAC[k].es, FAC[k].col])].map(([l, c]) => `<span><i class="cuad" style="background:${c}"></i>${l}</span>`).join('')}</div>`
    : `<div class="leyenda">${I.fac.map((k) => `<span><i class="cuad" style="background:${FAC[k].col}"></i>${FAC[k].c} · ${FAC[k].es}</span>`).join('')}${E.vis === 'barras' ? `<span><i style="border-top:3px solid #15181e"></i>${t('cambio total', 'total change')}</span>` : ''}${E.est ? `<span><i class="cuad rayado oscuro"></i>${t('con alguna cifra estimada', 'with an estimated figure')}</span>` : ''}</div>`;
  const plot = armar(lineaSin(nP, nM, E.vis === 'indices' ? t('años sin índice', 'years with no index') : t('periodos sin descomponer', 'periods not decomposed'))
    + (desdeTxt ? nota1(`${t('Energía con los tres combustibles', 'Energy with all three fuels')}: ${desdeTxt}. ${t('Antes es solo una cota mínima y no se descompone.', 'Before that it is only a lower bound and is not decomposed.')}`) : '')
    + (conE && E.p.includes('SGP') ? nota1(NOTA_SGP) : '') + (conE && E.a1 >= 2024 ? nota1(t('2024 está incompleto en la base: donde falta algún combustible, la energía es solo una cota y no se descompone.', '2024 is incomplete in the dataset: where some fuel is missing, energy is only a bound and is not decomposed.')) : ''), ley);
  if (E.p.length === 1) dibujaKaya(plot, E.p[0], I, true);
  else {
    facetas(plot, ps.map((iso) => `<i class="cuad" style="background:${colorPais(iso)}"></i>${nombre(porIso.get(iso))}`), 1.5).forEach((c, k) => dibujaKaya(c, ps[k], I, false));
  }
  leer(`<p>${I.formula}: ${I.fac.map((k) => `<b>${FAC[k].c}</b> ${FAC[k].es}`).join(' · ')}. ${t('Cada barra reparte el cambio del periodo entre los factores; la raya negra es el cambio total.', 'Each bar splits the change in the period between the factors; the black tick is the total change.')}</p>`,
    t('Descomposición LMDI aditiva (media logarítmica de Ang): los efectos suman exactamente el cambio total. Solo entran los periodos con todas las cifras en sus dos extremos; los factores son cocientes de series de la base del mismo año (por habitante y por unidad de PIB con la población de la base). ', 'Additive LMDI decomposition (Ang\'s logarithmic mean): effects add up exactly to the total change. Only periods with every figure at both ends; factors are ratios of dataset series of the same year. ')
    + (E.est ? t('Rayado: alguna cifra estimada. ', 'Hatched: an estimated figure. ') : SIN_SENAL)
    + (conE ? t('E es solo la energía fósil (consumo aparente): E/PIB baja también cuando entran leña, hidráulica, nuclear o renovables, y CO2/E recoge sobre todo el paso del carbón al petróleo y al gas (el CO2 fósil incluye cemento y antorcha). Si en un extremo del periodo algún combustible aún no tiene cifra en la base, la energía es solo una cota mínima y el reparto entre E/PIB y CO2/E saldría deformado: ese periodo no se descompone. ', 'E is fossil energy only (apparent consumption): E/GDP also falls when fuelwood, hydro, nuclear or renewables come in, and CO2/E mostly reflects the shift from coal to oil and gas (fossil CO2 includes cement and flaring). If at either end of the period some fuel has no figure yet in the dataset, energy is only a lower bound and the split between E/GDP and CO2/E would be distorted: that period is not decomposed. ')
      + (desdeTxt ? `${t('Energía con los tres combustibles', 'Energy with all three fuels')}: ${desdeTxt}. ` : '')
      + (I.fac.includes('ci') ? t('Tampoco cuando el consumo aparente es negativo o menor del 2 % de la producción (CO2/E no sirve). ', 'Nor when apparent consumption is negative or below 2 % of production (CO2/E is meaningless). ') : '') + (E.a1 >= 2024 ? NOTA_2024F : '') + (E.p.includes('SGP') ? NOTA_SGP + ' ' : '') : '')
    + (E.kid === 'bienestar' && E.est ? t('Con el IDH (CHE), que la base da entero como estimación, todos los periodos salen rayados. ', 'With the HDI (CHE), an estimate throughout, every period is hatched. ') : '')
    + t('Índices: cada factor y el total con base 100 en el primer año del tramo con todas las cifras.', 'Indices: each factor and the total with base 100 in the first year of the span with every figure.'));
}

// ───────── 4b escenarios: el antiguo «What if?» de Growth & Earth (CHE-20) ─────────
// La aritmética y las constantes publicadas están en js/che/escenarios.js; aquí, los datos del proyecto y el dibujo. Lo que
// mueve el lector (crecimiento, intensidad, población) es una cuenta declarada de la web y nunca una proyección del proyecto:
// se dice en la gráfica, en la lectura y en «Para leerlo bien». La población proyectada se copia de la base de población
// (data/che/escenarios.json); el historial sale de los agregados mundiales y de los paneles de países de data/che.
// Juan, nota de CHE-27 A (2-dic-2026): «igual para el what if que aquí se cita abajo lo de global enviormentla change» → la
// cita del artículo de GEC debajo de la gráfica, con su ventana de novedades como en recesiones.
const ESC_MET = {
  co2: { nom: t('CO2 fósil y de usos del suelo', 'fossil and land-use CO2'), corto: t('CO2 total', 'total CO2'), agr: 'co2_fosil_suelo', panel: 'blq_co2_total', u: 'CO2', co2: true },
  co2_fosil: { nom: t('CO2 fósil', 'fossil CO2'), corto: t('CO2 fósil', 'fossil CO2'), agr: 'co2_fosil', panel: 'co2_fosil', u: 'CO2', co2: true },
  gei: { nom: t('todos los gases (CO2e)', 'all gases (CO2e)'), corto: t('todos los gases', 'all gases'), agr: 'gei_co2e', panel: 'co2e_total', u: 'CO2e', co2: false },
};
const ESC_X0 = 1950, ESC_N = 10, ESC_LARGO = 1950, ESC_TRAMO = 30;
const ESC_COL = { hist: '#15181e', proy: '#ee5a24', meta: '#2d6ab0', zona: '#fbeee6' };
const pctE = (x) => (x == null || !Number.isFinite(x) ? '—' : pct(x * 100));
const gradosTxt = (mt) => `${t(mt.replace('.', ','), mt)} °C`;
let ESC = null;
async function datosEsc() {
  if (!ESC) {
    const [pob] = await Promise.all([cargar('escenarios.json').catch(() => null), ...Object.values(ESC_MET).map((m) => agrEsp(m.agr)),
      cargarPaneles(['pib_total', 'pob', 'pib_pc', ...Object.values(ESC_MET).map((m) => m.panel)])]);
    ESC = { pob, idx: new Map((pob?.iso || []).map((i, k) => [i, k])), pib: new Map(), proy: new Map() };
  }
  return ESC;
}
// cuántos países y territorios suma la fila del mundo de la base de población (los que trae escenarios.json)
const nPobEsc = () => ESC?.pob?.iso?.length ?? '';
// población: la de escenarios.json (base de población, 2020-2100, con la proyección media de la ONU) y, antes, la del panel
function pobEsc(iso, y) {
  const q = ESC?.pob;
  if (q && y >= q.y0 && y <= q.y1) { const fila = iso === 'WLD' ? q.mundo.v : q.v[ESC.idx.get(iso)]; return fila ? fila[y - q.y0] : null; }
  return iso === 'WLD' ? null : val('pob', iso, y)[0];
}
// ¿esa población es ya la proyección de la ONU? (la marca de la base, tal cual)
function esProy(iso, y) {
  const q = ESC?.pob; if (!q || y < q.y0 || y > q.y1) return false;
  if (!ESC.proy.has(iso)) { const r = iso === 'WLD' ? q.mundo.proy : q.proy[ESC.idx.get(iso)]; ESC.proy.set(iso, r ? desRLE(r, q.y1 - q.y0 + 1) : []); }
  return ESC.proy.get(iso)[y - q.y0] === 1;
}
// PIB y población del mundo: suma de los países con las dos cifras ese año (para la intensidad y el PIB por habitante)
function pibMundo(y) {
  if (!ESC.pib.has(y)) {
    let g = 0, p = 0, n = 0;
    for (const iso of P.pib_total?.p.iso || []) { const a = val('pib_total', iso, y)[0], b = val('pob', iso, y)[0]; if (a > 0 && b > 0) { g += a; p += b; n++; } }
    ESC.pib.set(y, n ? { g, p, n } : null);
  }
  return ESC.pib.get(y);
}
function normEsc() {
  if (E.eamb !== 'WLD' && !E.p.includes(E.eamb)) E.eamb = 'WLD';
  const ok = ESC_MET[E.emet].co2 ? METAS : Object.keys(AR6);
  if (!ok.includes(E.eob)) E.eob = ESC_MET[E.emet].co2 ? '2.0' : 'c3';
}
// el ámbito: el mundo (CO2: total mundial de la base, con sus estimaciones de hueco y los búnkeres; todos los gases: ese
// total es un rango por el metano, así que va la suma de los países con cifra, solo donde cubren el 99 % de la población)
// o un país (su serie del panel)
function ambitoEsc() {
  if (!ESC) return null;
  normEsc();
  const M = ESC_MET[E.emet], iso = E.eamb;
  if (iso === 'WLD') {
    const A = AGR_ESP[M.agr]; if (!A) return null;
    const k = A.agr.indexOf('mundo|World'), vals = M.co2 ? A.mundo_base?.v : A.tot[k], cob = A.cob[k];
    if (!vals) return null;
    const Ef = (y) => { const j = y - A.y0, v = vals[j]; return v == null || (!M.co2 && !(cob[j] >= 99)) ? null : v; };
    return { iso, M, nom: t('el mundo', 'the world'), de: t('del mundo', 'the world\'s'), E: Ef, pib: (y) => pibMundo(y)?.g ?? null, pibpc: (y) => { const q = pibMundo(y); return q ? q.g / q.p : null; },
      pob: (y) => pobEsc('WLD', y), y0: A.y0, y1: A.y1, div: 1000, u: `Gt ${M.u}` };
  }
  const q = P[M.panel]; if (!q) return null;
  return { iso, M, nom: nombre(porIso.get(iso)), de: t(`de ${nombre(porIso.get(iso))}`, `${nombre(porIso.get(iso))}'s`), E: (y) => val(M.panel, iso, y)[0], pib: (y) => val('pib_total', iso, y)[0], pibpc: (y) => val('pib_pc', iso, y)[0],
    pob: (y) => pobEsc(iso, y), y0: q.p.y0, y1: q.p.y1, div: 1, u: `Mt ${M.u}` };
}
// año de partida: el último con cifra de emisiones y de población (desde 2000)
function partidaEsc(A) {
  for (let y = Math.min(A.y1, 2024); y >= 2000; y--) { const e = A.E(y); if (e != null && A.pob(y) > 0) return { yb: y, Eb: e }; }
  return null;
}
const intensidadEsc = (A) => (y) => { const e = A.E(y), g = A.pib(y); return e > 0 && g > 0 ? e / g : null; };
// tasas de referencia: medias anuales compuestas de las series del proyecto (cuenta de la web) y la del artículo (publicada)
function refsEsc(A, yb) {
  const I = intensidadEsc(A), pc = A.pibpc, a = yb - ESC_N;
  let desde = Math.max(1850, A.y0); while (desde < yb && I(desde) == null) desde++;
  const mejor = mejorTramo(I, desde, yb, ESC_TRAMO);
  return {
    desde, mejor, dec: [tasaMedia(pc(a), pc(yb), ESC_N), tasaMedia(I(a), I(yb), ESC_N)],
    g: [['dec', tasaMedia(pc(a), pc(yb), ESC_N), t(`como en ${a}–${yb}`, `as in ${a}–${yb}`)],
      ['lar', tasaMedia(pc(ESC_LARGO), pc(yb), yb - ESC_LARGO), t(`como en ${ESC_LARGO}–${yb}`, `as in ${ESC_LARGO}–${yb}`)],
      ['cero', 0, t('sin crecimiento', 'no growth')]],
    r: [['dec', tasaMedia(I(a), I(yb), ESC_N), t(`como en ${a}–${yb}`, `as in ${a}–${yb}`)],
      ['mejor', mejor?.r ?? null, mejor ? t(`su mejor tramo de 30 años (${mejor.a}–${mejor.b})`, `its best 30-year span (${mejor.a}–${mejor.b})`) : ''],
      ['gec', GEC.requerida / 100, t('la que pide el artículo para 2 °C con el PIB de la OCDE', 'the one the paper requires for 2 °C with OECD GDP')],
      ['cero', 0, t('sin mejora', 'no improvement')]],
  };
}
// las palancas: las que eligió el lector o, sin tocar, las de la última década del ámbito; la población, un cambio anual
// sobre la senda de la base (0 por defecto: la proyección de la ONU tal cual)
function palancasEsc() {
  const A = ambitoEsc(), pa = A && partidaEsc(A), R = pa ? refsEsc(A, pa.yb) : null;
  return { g: E.eg != null ? E.eg / 100 : R?.g[0][1] ?? 0, r: E.er != null ? E.er / 100 : R?.r[0][1] ?? 0, d: (E.ep || 0) / 100, A, pa, R };
}
// las cuatro palancas de encima de la gráfica: clave, rótulo, mínimo, máximo y paso (en % al año; el horizonte, en años)
const PALANCAS_ESC = [
  ['eg', t('Crecimiento', 'Growth'), -3, 5, 0.05],
  ['er', t('Tecnología', 'Technology'), -15, 3, 0.05],
  ['ep', t('Población', 'Population'), -1.5, 1.5, 0.05],
  ['ehz', t('Hasta', 'Up to'), 2030, 2100, 1],
];
const valPalEsc = (k, v) => (k === 'ehz' ? String(v) : `${pctE(v / 100)} ${t('al año', 'a year')}`);
function ayudaPalEsc(k, v) {
  if (k === 'eg') return t('PIB por habitante, cada año', 'GDP per person, every year');
  if (k === 'er') return t('intensidad de carbono del PIB; negativo, mejora', 'carbon intensity of GDP; negative, improvement');
  if (k === 'ep') {
    if (E.epo === 'fija') return +v ? t('cambio anual desde la población de partida', 'annual change from the starting population') : t('0: población fija en la de partida', '0: population fixed at the starting level');
    return +v ? t('sobre la proyección media de la ONU', 'on top of the UN medium projection') : t('0: la proyección media de la ONU, tal cual', '0: the UN medium projection, as is');
  }
  return t(`lo emitido se suma desde ${RCB_DESDE}`, `emissions are summed from ${RCB_DESDE}`);
}
const nomCat = (k) => k.toUpperCase();
const limCat = (q) => t(`${q.lim} °C (${q.prob} %)`, `${q.lim} °C (${q.prob} %)`);
function opcEsc(paso) {
  normEsc();
  const M = ESC_MET[E.emet], { g, r, pa, R } = palancasEsc();
  const pres = (k, lista, sel) => `<div class="presets sc-pre" data-g="${k}">${lista.filter((q) => q[1] != null).map(([, x, l]) => `<button type="button" data-v="${(x * 100).toFixed(2)}" aria-pressed="${Math.abs(sel - x) < 1e-4}"><b>${pctE(x)} ${t('al año', 'a year')}</b><small>${l}</small></button>`).join('')}</div>`;
  let h = paso(t('Ámbito', 'Scope')) + grupo('eamb', [['WLD', t('Mundo', 'World')], ...E.p.map((i) => [i, nombre(porIso.get(i))])], E.eamb);
  h += paso(t('Emisiones', 'Emissions'), 'esc:pres') + grupo('emet', Object.entries(ESC_MET).map(([k, m]) => [k, m.corto]), E.emet)
    + `<p class="nota">${E.emet === 'co2' ? t('Fósil y de usos del suelo: el CO2 que cuentan los presupuestos de carbono.', 'Fossil and land use: the CO2 counted by carbon budgets.')
      : E.emet === 'co2_fosil' ? t('Solo el fósil: los presupuestos cuentan también el CO2 del suelo, así que con él solo se agotan más tarde de lo que se agotarían.', 'Fossil only: budgets also count land-use CO2, so with fossil CO2 alone they run out later than they would.')
        : t('Todos los gases no tienen presupuesto de carbono: se comparan con las categorías de 2050 del IPCC (tabla SPM.2).', 'All gases have no carbon budget: they are compared with the IPCC 2050 categories (Table SPM.2).')}</p>`;
  h += `<p class="nota">${t('Las cuatro palancas están encima de la gráfica; estos botones son atajos.', 'The four levers are above the chart; these buttons are shortcuts.')}</p>`;
  h += paso(t('Crecimiento: atajos', 'Growth: shortcuts'), 'esc:met') + (R ? pres('eg', R.g, g) : '');
  h += paso(t('Tecnología: atajos', 'Technology: shortcuts'), 'esc:met') + (R ? pres('er', R.r, r) : '');
  h += paso(t('Población', 'Population'), 'esc:pob') + grupo('epo', [['onu', t('proyección media de la ONU (base de población)', 'UN medium projection (population dataset)')], ['fija', t(`fija en la de ${pa?.yb ?? 2024}`, `fixed at its ${pa?.yb ?? 2024} level`)]], E.epo)
    + grupo('ep-atajo', [['0', t('palanca a 0: la senda tal cual', 'lever at 0: the path as is')]], String(+E.ep || 0), 'ep');
  h += paso(t('Hasta: atajos', 'Up to: shortcuts')) + grupo('ehz-atajos', [['2050', '2050'], ['2100', '2100']], String(+E.ehz), 'ehz');
  if (M.co2) {
    h += paso(t('Presupuestos de carbono', 'Carbon budgets'), 'esc:pres') + `<div class="an-sub"><span>${t('probabilidad de no pasar de esa temperatura', 'probability of staying below that temperature')}</span>${grupo('epr', PROBS.map((p) => [p, `${p} %`]), E.epr)}</div>`
      + (E.eamb === 'WLD' ? `<div class="an-sub"><span>${t('¿qué haría falta para no pasar de…?', 'what would it take to stay below…?')}</span>${grupo('eob', METAS.map((mt) => [mt, gradosTxt(mt)]), E.eob)}</div>` : '')
      + `<p class="nota">${t('Forster y otros (2025), desde el comienzo de 2025.', 'Forster et al. (2025), from the beginning of 2025.')} ${btnTxt('esc:pres', t('¿De dónde salen?', 'Where do they come from?'))}</p>`;
  } else if (E.eamb === 'WLD') {
    h += paso(t('Categorías del IPCC para 2050', 'IPCC categories for 2050'), 'esc:pres') + `<div class="an-sub"><span>${t('¿qué haría falta para llegar a 2050 con…?', 'what would it take to reach 2050 with…?')}</span>${grupo('eob', Object.entries(AR6).map(([k, q]) => [k, `${nomCat(k)} · ${limCat(q)}: ${q.e} Gt`]), E.eob)}</div>`
      + `<p class="nota">${t('Medianas de la tabla SPM.2 del IPCC (Grupo III); su temperatura es la de 2100.', 'Medians from IPCC Table SPM.2 (Working Group III); their temperature is that of 2100.')} ${btnTxt('esc:pres', t('¿De dónde salen?', 'Where do they come from?'))}</p>`;
  }
  h += `<p class="nota">${btnTxt('esc:met', t('Metodología de los escenarios', 'Scenario methodology'))}</p>`;
  return h;
}
const metasEsc = () => METAS.map((mt) => ({ mt, gt: presupuesto(mt, E.epr) }));
async function escenarios() {
  await datosEsc();
  const M = ESC_MET[E.emet], { g, r, d, A, pa, R } = palancasEsc(), H = Math.max(2030, Math.min(2100, Math.round(+E.ehz) || 2050));
  if (!A || !ESC.pob) { CSV = []; return vacio(t('Sin datos para los escenarios', 'No data for the scenarios'), t('Esta construcción no trae las emisiones o la población que hacen falta.', 'This build lacks the emissions or the population needed.')); }
  titulo(t(`¿Y si…? <b>${mayus(M.nom)}</b> ${A.de} hasta ${H} con el PIB por habitante a <b>${pctE(g)}</b> y la intensidad a <b>${pctE(r)}</b> al año`,
    `What if…? <b>${mayus(M.nom)}</b> of ${A.nom} to ${H} with GDP per person at <b>${pctE(g)}</b> and intensity at <b>${pctE(r)}</b> a year`));
  if (!pa) { CSV = []; return vacio(t(`${mayus(A.nom)} no tiene cifra reciente de ${M.nom}`, `${mayus(A.nom)} has no recent figure for ${M.nom}`), t('Elige otras emisiones u otro ámbito.', 'Choose other emissions or another scope.')); }
  if (!(pa.Eb > 0)) { CSV = []; return vacio(t(`Las emisiones netas de ${A.nom} en ${pa.yb} no son positivas`, `${mayus(A.nom)}'s net emissions in ${pa.yb} are not positive`), t('Con emisiones netas negativas o nulas la cuenta (población × riqueza × intensidad) no vale: prueba con el CO2 fósil.', 'With negative or zero net emissions the identity (population × affluence × intensity) does not work: try fossil CO2.')); }
  // población: la senda de la base (ONU o fija) movida por la palanca
  const Pb = A.pob(pa.yb), baseP = E.epo === 'fija' ? () => Pb : (y) => A.pob(y), popRel = poblacionRel(baseP, pa.yb, d);
  const o = { Eb: pa.Eb, yb: pa.yb, popRel, g, r, hasta: H };
  const tray = proyectar(o), fin = tray[tray.length - 1] || { y: pa.yb, v: pa.Eb };
  const mundo = A.iso === 'WLD', div = A.div, dU = mundo ? 1 : 0;
  const cum = acumuladoGt(tray, RCB_DESDE, H);
  const metas = M.co2 ? metasEsc().map((q) => ({ ...q, y: anioAgota(tray, q.gt) })) : [];
  const v2050 = tray.find((q) => q.y === AR6_ANIO)?.v;
  // CSV: historia de la base y escenario, con la población de la base y la del escenario
  const hist = []; for (let y = Math.max(ESC_X0, A.y0); y <= pa.yb; y++) hist.push({ y, v: A.E(y) });
  let acc = 0;
  const amb = mundo ? 'Mundo' : A.nom;
  CSV = [...hist.map((q) => ({ ambito: amb, emisiones: M.corto, anio: q.y, serie: t('dato de la base', 'dataset figure'), valor_mt: q.v, poblacion_base: A.pob(q.y), poblacion_proyeccion_onu: esProy(A.iso, q.y) ? t('sí', 'yes') : t('no', 'no') })),
    ...tray.map((q) => { if (q.y >= RCB_DESDE) acc += q.v / 1000; return { ambito: amb, emisiones: M.corto, anio: q.y, serie: t('escenario (cuenta de la web)', 'scenario (web calculation)'), valor_mt: q.v,
      poblacion_base: E.epo === 'fija' ? Pb : A.pob(q.y), poblacion_proyeccion_onu: E.epo === 'fija' ? t('fija', 'fixed') : esProy(A.iso, q.y) ? t('sí', 'yes') : t('no', 'no'), poblacion_escenario: Pb * q.p,
      acumulado_desde_2025_gt: q.y >= RCB_DESDE ? acc : null, crecimiento_pib_pc_pct: g * 100, cambio_intensidad_pct: r * 100, cambio_poblacion_pct: d * 100 }; })];
  // leyenda y cita del artículo de GEC, con su ventana de corrección y novedades
  const cats = !M.co2 && mundo && H >= AR6_ANIO;
  const ley = `<div class="leyenda ley-centro"><span>${muestra('', ESC_COL.hist)}${t('datos de la base (CHE)', 'dataset figures (CHE)')}</span><span>${muestra('', ESC_COL.proy, '7 4')}${t('escenario: cuenta de la web con tus palancas', 'scenario: web calculation with your levers')}</span>`
    + (cats ? `<span><svg class="mues" viewBox="0 0 14 14" style="width:14px" aria-hidden="true"><path d="M7 1L13 7L7 13L1 7Z" fill="#fff" stroke="${ESC_COL.meta}" stroke-width="2"/></svg>${t('categorías del IPCC en 2050 (mediana y percentiles 5–95, tabla SPM.2)', 'IPCC categories in 2050 (median and 5th–95th percentiles, Table SPM.2)')}</span>` : '')
    + (M.co2 && mundo ? `<span><svg class="mues" viewBox="0 0 14 14" style="width:14px" aria-hidden="true"><circle cx="7" cy="7" r="4.5" fill="#fff" stroke="${ESC_COL.meta}" stroke-width="2"/></svg>${t(`año en que se agota cada presupuesto (${E.epr} %)`, `year each budget runs out (${E.epr} %)`)}</span>` : '')
    + '</div>'
    + `<p class="cita-fig">${t('Escenarios en la línea de la sección 3.4 y la figura 7 de', 'Scenarios along the lines of section 3.4 and Fig. 7 of')} ${CITA_GEC()}. ${t('Aquí, con los datos de CHE y las palancas del lector, y con las categorías de 2050 del IPCC tal como las da su tabla SPM.2 (emisiones de 2050, temperaturas de 2100).', 'Here, with CHE data and the reader\'s levers, and with the IPCC 2050 categories as its Table SPM.2 gives them (2050 emissions, 2100 temperatures).')} <button type="button" class="an-nov" data-info="esc:nov" aria-haspopup="dialog">${t('Diferencias y novedades respecto al artículo', 'Differences and updates since the paper')}</button></p>`;
  const plot = armar('', ley);
  plot.innerHTML = `<div class="sc-split"><div class="sc-main"></div><div class="sc-lado"><h4></h4><div class="sc-lado-svg"></div><div class="sc-term"></div></div></div>`;
  graficoEsc(plot.querySelector('.sc-main'), A, pa, tray, H, mundo ? metas.filter((q) => q.y) : [], cats);
  ladoEsc(plot.querySelector('.sc-lado'), A, pa, { cum, metas, v2050, H, mundo });
  // lectura
  const dT = pctE(d), Pfin = Pb * (fin.p ?? 1);
  const popTxt = E.epo === 'fija'
    ? (d ? t(`la población cambiando un ${dT} al año desde la de ${pa.yb}`, `population changing ${dT} a year from its ${pa.yb} level`) : t(`la población fija en la de ${pa.yb}`, `population fixed at its ${pa.yb} level`))
    : (d ? t(`la población de la proyección media de la ONU movida un ${dT} al año`, `population on the UN medium projection shifted by ${dT} a year`) : t('la población de la proyección media de la ONU (base de población)', 'population on the UN medium projection (population dataset)'));
  const cifra = (v) => `${fmt(v / div, dU)} ${A.u}`;
  let txt = `<p>${t(`Con el PIB por habitante a <b>${pctE(g)}</b> al año, la intensidad de carbono del PIB a <b>${pctE(r)}</b> al año y ${popTxt} (${fmtC(Pfin)} personas en ${fin.y}), ${M.nom} ${A.de} pasaría de ${cifra(pa.Eb)} en ${pa.yb} a <b>${cifra(fin.v)}</b> en ${fin.y}. De ${RCB_DESDE} a ${fin.y} se emitirían <b>${fmt(cum, cum < 10 ? 2 : 0)} Gt</b>.`,
    `With GDP per person at <b>${pctE(g)}</b> a year, carbon intensity of GDP at <b>${pctE(r)}</b> a year and ${popTxt} (${fmtC(Pfin)} people in ${fin.y}), ${M.nom} of ${A.nom} would go from ${cifra(pa.Eb)} in ${pa.yb} to <b>${cifra(fin.v)}</b> in ${fin.y}. From ${RCB_DESDE} to ${fin.y}, <b>${fmt(cum, cum < 10 ? 2 : 0)} Gt</b> would be emitted.`)}</p>`;
  if (M.co2 && mundo) {
    txt += `<p>${t('Presupuestos de carbono restantes desde el comienzo de 2025 (Forster y otros 2025, con un', 'Remaining carbon budgets from the beginning of 2025 (Forster et al. 2025, with a')} ${E.epr} % ${t('de probabilidad', 'probability')}): ${metas.map((q) => (q.y ? t(`el de ${gradosTxt(q.mt)} (${fmt(q.gt)} Gt) se agotaría en <b>${q.y}</b>`, `the ${gradosTxt(q.mt)} one (${fmt(q.gt)} Gt) would run out in <b>${q.y}</b>`)
      : t(`el de ${gradosTxt(q.mt)} (${fmt(q.gt)} Gt) no se agotaría antes de ${H} (se usaría el ${fmt(100 * cum / q.gt, 0)}&nbsp;%)`, `the ${gradosTxt(q.mt)} one (${fmt(q.gt)} Gt) would not run out before ${H} (${fmt(100 * cum / q.gt, 0)}&nbsp;% used)`))).join('; ')}.</p>`;
  } else if (M.co2) {
    txt += `<p>${t(`Lo que emitiría ${A.nom} de ${RCB_DESDE} a ${fin.y} equivale ${metas.map((q) => `al ${fmt(100 * cum / q.gt, 1)}&nbsp;% del presupuesto mundial de ${gradosTxt(q.mt)}`).join(', ')} (${E.epr} % de probabilidad; Forster y otros 2025). Los presupuestos son del mundo entero: cuánto le tocaría a cada país es otra cuestión (véase «Responsabilidad histórica»).`,
      `What ${A.nom} would emit from ${RCB_DESDE} to ${fin.y} equals ${metas.map((q) => `${fmt(100 * cum / q.gt, 1)}&nbsp;% of the world ${gradosTxt(q.mt)} budget`).join(', ')} (${E.epr} % probability; Forster et al. 2025). Budgets are for the whole world: what each country's share should be is another question (see «Historical responsibility»).`)}</p>`;
  } else if (mundo) {
    const cs = Object.entries(AR6);
    txt += `<p>${v2050 != null ? t(`En ${AR6_ANIO} serían <b>${fmt(v2050 / 1000, 1)} Gt CO2e</b>. `, `In ${AR6_ANIO} they would be <b>${fmt(v2050 / 1000, 1)} Gt CO2e</b>. `) : t(`El horizonte no llega a ${AR6_ANIO}. `, `The horizon does not reach ${AR6_ANIO}. `)}`
      + t('En la tabla SPM.2 del IPCC (Grupo III), ', 'In IPCC Table SPM.2 (Working Group III), ')
      + cs.map(([k, q]) => t(`las trayectorias ${nomCat(k)}, que limitan el calentamiento a ${q.lim} °C con ${q.prob} % de probabilidad, emiten en ${AR6_ANIO} una mediana de ${q.e} Gt (${q.elo}–${q.ehi}) y llegan a 2100 con ${fmt(q.t, 1)} °C`,
        `${nomCat(k)} pathways, which limit warming to ${q.lim} °C with ${q.prob} % probability, emit a median of ${q.e} Gt (${q.elo}–${q.ehi}) in ${AR6_ANIO} and reach ${fmt(q.t, 1)} °C in 2100`)).join('; ')
      + `. ${t('Son temperaturas de 2100, no de 2050: el IPCC no asigna una temperatura de 2050 a un nivel de emisiones de 2050.', 'These are 2100 temperatures, not 2050 ones: the IPCC does not assign a 2050 temperature to a 2050 emissions level.')}</p>`;
  }
  if (M.co2) {
    const w = calentamiento(cum);
    txt += `<p>${t(`Con la respuesta del clima al CO2 acumulado del IPCC (0,45 °C por cada 1000 Gt), ese CO2 añadiría <b>+${fmt(w.c, 2)} °C</b> (de ${fmt(w.lo, 2)} a ${fmt(w.hi, 2)}) ${mundo ? `a los ${fmt(T2024.c, 2)} °C de calentamiento causado por el ser humano en 2024 (Forster y otros 2025)` : 'al calentamiento mundial'}. Solo cuenta el CO2: el metano y los demás gases calientan más, y por eso los presupuestos, que ya lo descuentan, se agotan antes de que esta cuenta llegue a esas temperaturas.`,
      `With the IPCC climate response to cumulative CO2 (0.45 °C per 1000 Gt), that CO2 would add <b>+${fmt(w.c, 2)} °C</b> (${fmt(w.lo, 2)} to ${fmt(w.hi, 2)}) ${mundo ? `to the ${fmt(T2024.c, 2)} °C of human-induced warming in 2024 (Forster et al. 2025)` : 'to global warming'}. Only CO2 counts here: methane and other gases add warming, which is why budgets, which already discount it, run out before this calculation reaches those temperatures.`)}</p>`;
  }
  // cálculo inverso: la tasa de una palanca que, con las demás fijas, cumple la meta elegida
  if (mundo) {
    let rN, gN, meta;
    if (M.co2) {
      const gt = presupuesto(E.eob, E.epr); meta = t(`no pasar de ${fmt(gt)} Gt de ${RCB_DESDE} a ${H} (presupuesto de ${gradosTxt(E.eob)}, ${E.epr} %)`, `not exceed ${fmt(gt)} Gt from ${RCB_DESDE} to ${H} (${gradosTxt(E.eob)} budget, ${E.epr} %)`);
      rN = resolver('r', o, gt); gN = resolver('g', o, gt);
    } else {
      const q = AR6[E.eob], nv = q.e * 1000;
      meta = t(`llegar a ${AR6_ANIO} con ${q.e} Gt CO2e (mediana de ${nomCat(E.eob)}, ${q.lim} °C con ${q.prob} %)`, `reach ${AR6_ANIO} with ${q.e} Gt CO2e (${nomCat(E.eob)} median, ${q.lim} °C with ${q.prob} %)`);
      rN = resolverNivel('r', o, AR6_ANIO, nv); gN = resolverNivel('g', o, AR6_ANIO, nv);
    }
    const fuera = (x, lim) => (x == null ? t(`ni con ${pctE(lim)} al año`, `not even with ${pctE(lim)} a year`) : `<b>${pctE(x)}</b> ${t('al año', 'a year')}`);
    txt += `<p>${t(`Para ${meta}, con este crecimiento y esta población la intensidad tendría que cambiar ${fuera(rN, SOLVER.R[0])}; con esta intensidad, el PIB por habitante tendría que cambiar ${fuera(gN, SOLVER.G[0])}.`,
      `To ${meta}, with this growth and this population intensity would have to change ${fuera(rN, SOLVER.R[0])}; with this intensity, GDP per person would have to change ${fuera(gN, SOLVER.G[0])}.`)}</p>`;
  }
  if (R.mejor) txt += `<p>${t(`En los datos de CHE, la intensidad de carbono del PIB ${A.de} (${M.nom}) bajó como mucho un <b>${pctE(R.mejor.r)}</b> al año en 30 años seguidos (${R.mejor.a}–${R.mejor.b}); en ${pa.yb - ESC_N}–${pa.yb}, ${pctE(R.dec[1])}.${mundo ? ` El artículo da ${pctE(GEC.mejor30 / 100)} como mejor ritmo mundial en 30 años con todos los gases, y ${pctE(GEC.requerida / 100)} como lo que haría falta para 2 °C con el crecimiento de la OCDE.` : ''}`,
    `In CHE data, the carbon intensity of ${A.de} GDP (${M.nom}) fell at most <b>${pctE(R.mejor.r)}</b> a year over 30 consecutive years (${R.mejor.a}–${R.mejor.b}); in ${pa.yb - ESC_N}–${pa.yb}, ${pctE(R.dec[1])}.${mundo ? ` The paper gives ${pctE(GEC.mejor30 / 100)} as the best global 30-year pace with all gases, and ${pctE(GEC.requerida / 100)} as what 2 °C would require with OECD growth.` : ''}`)}</p>`;
  leer(txt, t(`<b>La línea naranja es una cuenta de la web con tus palancas, no una proyección del proyecto ni de nadie.</b> Parte de la última cifra de la base (${pa.yb}) y mantiene las tasas constantes; la población parte de la proyección media de la ONU que da la base de población. Presupuestos de Forster y otros (2025), respuesta del clima al CO2 del IPCC AR6 y, para todos los gases, las categorías de la tabla SPM.2 del IPCC, tal como las da. No hay incertidumbre de los datos ni otros gases en el termómetro. `,
    `<b>The orange line is a web calculation with your levers, not a projection by the project or anyone else.</b> It starts from the dataset's last figure (${pa.yb}) and keeps rates constant; population starts from the UN medium projection given by the population dataset. Budgets from Forster et al. (2025), climate response to CO2 from IPCC AR6 and, for all gases, the categories of IPCC Table SPM.2, as it gives them. No data uncertainty and no other gases in the thermometer. `)
    + btnTxt('esc:met', t('Metodología de los escenarios', 'Scenario methodology')));
}
// la gráfica: historia de la base (negro) y escenario (naranja, en la zona sombreada), con los años en que se agota cada
// presupuesto (mundo, CO2) o las categorías de 2050 del IPCC (mundo, todos los gases)
function graficoEsc(cont, A, pa, tray, H, hitos, cats) {
  const { svg, W, H: alto } = svgEn(cont);
  const div = A.div, x0 = Math.max(ESC_X0, A.y0), dU = div > 1 ? 1 : 0;
  const hist = []; for (let y = x0; y <= pa.yb; y++) { const v = A.E(y); hist.push({ y, v: v == null ? null : v / div }); }
  const proy = [{ y: pa.yb, v: pa.Eb / div }, ...tray.map((q) => ({ y: q.y, v: q.v / div }))];
  const refs = cats ? Object.entries(AR6) : [];
  const vals = [...hist, ...proy].map((q) => q.v).filter((v) => v != null).concat(refs.map(([, q]) => q.ehi));
  const lw = Math.max(2.2, F.fe / 5), ult = proy[proy.length - 1], etqFin = fmt(ult.v, dU);
  const m = { t: Math.round(F.fe * 2.2), b: Math.round(F.fe * 2.3), r: Math.ceil(anchoTxt(etqFin, F.fl, 'slab', 700)) + Math.round(F.fe * 1.2), l: 40 };
  const y = d3.scaleLinear([Math.min(0, d3.min(vals)), (d3.max(vals) || 1) * 1.06], [alto - m.b, m.t]).nice();
  const my = marcas(y, false, alto - m.t - m.b, false);
  m.l = Math.max(margenIzq(my), Math.ceil(anchoTxt('0000', F.fe) / 2) + 6);
  const x = d3.scaleLinear([x0, H], [m.l, W - m.r]);
  svg.append('rect').attr('x', x(pa.yb)).attr('y', m.t).attr('width', Math.max(0, x(H) - x(pa.yb))).attr('height', alto - m.t - m.b).attr('fill', ESC_COL.zona);
  rejillaY(svg, y, my, m, W);
  ejeAnios(svg, x, alto - m.b, x0, H);
  svg.append('text').attr('class', 'rotulo').attr('x', m.l + 4).attr('y', m.t - Math.round(F.fe * 0.7)).text(`${A.u} ${t('al año', 'a year')}`);
  const zt = (xx, anc, txt) => svg.append('text').attr('class', 'sc-zona').attr('x', xx).attr('y', m.t + F.fe * 1.15).attr('text-anchor', anc).text(txt);
  zt(x(pa.yb) + 6, 'start', recorta(t('cuenta de la web', 'web calculation'), F.fe, Math.max(30, x(H) - x(pa.yb) - 10), 'txt', 700));
  if (x(pa.yb) - m.l > anchoTxt(t('datos de la base', 'dataset figures'), F.fe, 'txt', 700) + 20) zt(x(pa.yb) - 6, 'end', t('datos de la base', 'dataset figures'));
  if (y.domain()[0] < 0) svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', '#15181e').attr('stroke-width', 1);
  const linea = d3.line().defined((q) => q.v != null).x((q) => x(q.y)).y((q) => y(q.v));
  svg.append('path').datum(hist).attr('d', linea).attr('fill', 'none').attr('stroke', ESC_COL.hist).attr('stroke-width', lw).attr('stroke-linejoin', 'round');
  svg.append('path').datum(proy).attr('d', linea).attr('fill', 'none').attr('stroke', ESC_COL.proy).attr('stroke-width', lw).attr('stroke-linejoin', 'round').attr('stroke-dasharray', `${(lw * 2.4).toFixed(1)} ${(lw * 1.3).toFixed(1)}`);
  // años en que se agota cada presupuesto: un aro sobre la línea, una guía punteada hasta abajo y el rótulo encima del eje de
  // años; si dos rótulos se pisarían, el segundo una fila más arriba
  let prevX = -1e9, prevW = 0, fila = 0;
  hitos.forEach((q) => {
    const p = proy.find((z) => z.y === q.y); if (!p) return;
    const cx = x(p.y), cy = y(p.v), txt = `${gradosTxt(q.mt)} · ${q.y}`, w = anchoTxt(txt, F.fe, 'txt', 700) + 8;
    fila = cx - prevX < (w + prevW) / 2 ? fila + 1 : 0; prevX = cx; prevW = w;
    const ty = alto - m.b - F.fe * (0.8 + 1.35 * fila), anc = cx + w / 2 > W - 2 ? 'end' : 'middle';
    svg.append('line').attr('x1', cx).attr('x2', cx).attr('y1', cy + lw * 1.6).attr('y2', ty - F.fe * 0.9).attr('stroke', ESC_COL.meta).attr('stroke-width', 1).attr('stroke-dasharray', '2 3');
    svg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', lw * 1.6).attr('fill', '#fff').attr('stroke', ESC_COL.meta).attr('stroke-width', lw * 0.8);
    svg.append('text').attr('class', 'sc-hito').attr('x', anc === 'end' ? cx + 4 : cx).attr('y', ty).attr('text-anchor', anc).text(txt);
  });
  // categorías del IPCC en 2050: la mediana (rombo) y los percentiles 5–95 (raya), con su temperatura de 2100
  refs.forEach(([k, q], i) => {
    const cx = x(AR6_ANIO) + (i - 1) * 5;
    svg.append('line').attr('x1', cx).attr('x2', cx).attr('y1', y(q.elo)).attr('y2', y(q.ehi)).attr('stroke', ESC_COL.meta).attr('stroke-width', 1.5);
    svg.append('path').attr('d', 'M0,-6L6,0L0,6L-6,0Z').attr('transform', `translate(${cx},${y(q.e)})`).attr('fill', '#fff').attr('stroke', ESC_COL.meta).attr('stroke-width', 2);
    // rótulo corto junto al rombo (la categoría, su límite y su temperatura de 2100 van al lado, en el panel)
    svg.append('text').attr('class', 'sc-hito').attr('x', x(AR6_ANIO) - 12).attr('y', y(q.e)).attr('dy', '0.35em').attr('text-anchor', 'end').text(`${nomCat(k)} · ${q.e}`);
  });
  svg.append('text').attr('class', 'etq-fin').attr('x', x(H) + 6).attr('y', y(ult.v)).attr('dy', '0.35em').attr('fill', ESC_COL.proy).text(etqFin);
  const regla = svg.append('line').attr('y1', m.t).attr('y2', alto - m.b).attr('stroke', '#15181e').style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', Math.max(1, W - m.l - m.r)).attr('height', Math.max(1, alto - m.t - m.b)).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const yr = Math.max(x0, Math.min(H, Math.round(x.invert(d3.pointer(ev)[0]))));
      regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
      const enProy = yr > pa.yb, p = enProy ? proy.find((z) => z.y === yr) : hist.find((z) => z.y === yr), tr = enProy ? tray.find((z) => z.y === yr) : null;
      const cumY = enProy && yr >= RCB_DESDE ? acumuladoGt(tray, RCB_DESDE, yr) : null;
      tip(`<b>${yr}</b> · ${enProy ? t('escenario (cuenta de la web)', 'scenario (web calculation)') : t('dato de la base', 'dataset figure')}<br>${A.M.corto}: <span class="t-num">${p?.v != null ? fmt(p.v, dU) : '—'}</span> ${A.u}`
        + (cumY != null ? `<br>${t(`acumulado desde ${RCB_DESDE}`, `cumulative since ${RCB_DESDE}`)}: <span class="t-num">${fmt(cumY, cumY < 10 ? 2 : 0)}</span> Gt` : '')
        + (tr ? `<br>${t('población del escenario', 'scenario population')}: <span class="t-num">${fmtC(A.pob(pa.yb) * tr.p)}</span>${E.epo !== 'fija' && !E.ep && esProy(A.iso, yr) ? ` <span class="t-est">${t('proyección de la ONU', 'UN projection')}</span>` : ''}` : ''), ev);
    })
    .on('mouseleave', () => { regla.style('display', 'none'); tip(null); });
}
// al lado: lo emitido de 2025 al horizonte frente a los presupuestos (CO2) o las emisiones de 2050 frente a las categorías del
// IPCC (todos los gases), y el termómetro TCRE debajo
function ladoEsc(lado, A, pa, { cum, metas, v2050, H, mundo }) {
  const M = A.M, cont = lado.querySelector('.sc-lado-svg'), h4 = lado.querySelector('h4'), term = lado.querySelector('.sc-term');
  let filas, valor, etqValor;
  if (M.co2) {
    h4.textContent = t(`Lo emitido de ${RCB_DESDE} a ${H} y los presupuestos (${E.epr} %)`, `Emitted ${RCB_DESDE}–${H} and the budgets (${E.epr} %)`);
    valor = cum; etqValor = `${fmt(cum, cum < 10 ? 2 : 0)} Gt`;
    filas = metas.map((q) => ({ v: q.gt, l1: `${gradosTxt(q.mt)}: ${fmt(q.gt)} Gt`, l2: mundo ? (q.y ? t(`se agota en ${q.y}`, `runs out in ${q.y}`) : t(`queda en ${H}`, `left in ${H}`)) : t(`usa el ${fmt(100 * cum / q.gt, 1)} %`, `uses ${fmt(100 * cum / q.gt, 1)} %`) }));
    const w = calentamiento(cum);
    term.innerHTML = `<b>+${fmt(w.c, 2)} °C</b> <small>(${fmt(w.lo, 2)}–${fmt(w.hi, 2)})</small><span>${t(`por el CO2 de ${RCB_DESDE} a ${H}${mundo ? `, sobre ${fmt(T2024.c, 2)} °C en 2024` : ''}`, `from the CO2 of ${RCB_DESDE}–${H}${mundo ? `, on top of ${fmt(T2024.c, 2)} °C in 2024` : ''}`)}</span>`;
  } else if (mundo && v2050 != null) {
    h4.textContent = t(`Emisiones de ${AR6_ANIO} y las categorías del IPCC`, `${AR6_ANIO} emissions and the IPCC categories`);
    valor = v2050 / 1000; etqValor = `${fmt(valor, 1)} Gt`;
    filas = Object.entries(AR6).map(([k, q]) => ({ v: q.e, l1: `${nomCat(k)} · ${limCat(q)}: ${q.e} Gt`, l2: t(`${fmt(q.t, 1)} °C en 2100 · ${valor > q.e ? '+' : ''}${fmt(100 * (valor / q.e - 1), 0)} %`, `${fmt(q.t, 1)} °C in 2100 · ${valor > q.e ? '+' : ''}${fmt(100 * (valor / q.e - 1), 0)} %`) }));
    term.innerHTML = `<span>${t('Sin termómetro: la respuesta del clima al CO2 acumulado solo vale para el CO2. La temperatura de cada categoría es la de 2100.', 'No thermometer: the climate response to cumulative CO2 applies to CO2 only. Each category\'s temperature is that of 2100.')}</span>`;
  } else {
    h4.textContent = t('Sin referencias', 'No references');
    term.innerHTML = `<span>${mundo ? t(`Las categorías del IPCC son de ${AR6_ANIO}: lleva el horizonte a ${AR6_ANIO} o más.`, `The IPCC categories are for ${AR6_ANIO}: move the horizon to ${AR6_ANIO} or later.`)
      : t(`Las categorías del IPCC son del mundo entero; para ${A.nom} se ve solo su trayectoria.`, `The IPCC categories are for the whole world; for ${A.nom} only its path is shown.`)}</span>`;
    return;
  }
  const { svg, W, H: alto } = svgEn(cont);
  const top = Math.max(valor, d3.max(filas, (f) => f.v)) * 1.08;
  const m = { t: Math.round(F.fe * 1.4), b: Math.round(F.fe * 0.6), l: 4 };
  const bw = Math.max(26, Math.min(56, W * 0.24)), xT = m.l + bw + 10;
  const ys = d3.scaleLinear([0, top], [alto - m.b, m.t]);
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', bw).attr('height', alto - m.t - m.b).attr('fill', '#f3efe6');
  svg.append('rect').attr('x', m.l).attr('y', ys(valor)).attr('width', bw).attr('height', Math.max(1, ys(0) - ys(valor))).attr('fill', ESC_COL.proy);
  // la cifra encima de la barra; si ahí pisa la raya de un presupuesto y la barra es alta, dentro de ella, en blanco
  const dentro = ys(0) - ys(valor) > F.fe * 2 && filas.some((f) => Math.abs(ys(f.v) - (ys(valor) - 5 - F.fe * 0.4)) < F.fe * 1.1);
  svg.append('text').attr('class', dentro ? 'sc-hito sc-dentro' : 'sc-hito').attr('x', m.l + bw / 2).attr('y', dentro ? ys(valor) + F.fe * 1.15 : Math.max(F.fe, ys(valor) - 5)).attr('text-anchor', 'middle').text(etqValor);
  // rótulos de los presupuestos o las categorías, sin pisarse (dos líneas cada uno)
  const alto2 = F.fe * 2.4; let prev = Infinity;
  [...filas].sort((a, b) => a.v - b.v).forEach((f) => {
    const yy = ys(f.v); let ty = Math.min(yy, prev - alto2); prev = ty;
    svg.append('line').attr('x1', m.l - 2).attr('x2', m.l + bw + 4).attr('y1', yy).attr('y2', yy).attr('stroke', ESC_COL.meta).attr('stroke-width', 2);
    if (Math.abs(ty - yy) > 2) svg.append('line').attr('x1', m.l + bw + 4).attr('x2', xT - 2).attr('y1', yy).attr('y2', ty).attr('stroke', ESC_COL.meta).attr('stroke-width', 1);
    ty = Math.max(F.fe, ty);
    svg.append('text').attr('class', 'sc-rot').attr('x', xT).attr('y', ty).attr('dy', '0.35em').text(recorta(f.l1, F.fe, W - xT - 2, 'txt', 700));
    svg.append('text').attr('class', 'sc-rot gris').attr('x', xT).attr('y', ty + F.fe * 1.15).attr('dy', '0.35em').text(recorta(f.l2, F.fe, W - xT - 2, 'txt', 500));
  });
}
// ───────── metodología de los escenarios (Juan, 3-dic-2026: «aquí hacerlo bien y explicar la metodología») ─────────
const secEsc = (h, cuerpo) => `<section class="v-sec"><h3>${h}</h3>${cuerpo}</section>`;
function infoEscMet() {
  const { pa, R } = palancasEsc(), yb = pa?.yb ?? t('partida', 'start');
  const cats = Object.entries(AR6).map(([k, q]) => `${nomCat(k)} (${limCat(q)}): ${q.e} [${q.elo}–${q.ehi}] Gt → ${fmt(q.t, 1)} °C`).join('; ');
  ventana(t('Metodología de los escenarios', 'Scenario methodology'),
    secEsc(t('1. Qué es dato de CHE y qué es cuenta de la web', '1. What is CHE data and what is a web calculation'),
      `<ul><li><b>${t('Datos', 'Data')}</b>: ${t('la línea negra (emisiones de la base de emisiones de CHE: el total mundial de la base para el CO2; la suma de los países con cifra para todos los gases; la serie del país), el PIB y la población históricos de las bases de PIB y de población, y la población de 2024 a 2100, que es la proyección de variante media de la ONU (WPP 2024) tal como la da la base de población.', 'the black line (emissions from the CHE emissions dataset: the dataset world total for CO2; the sum of countries with figures for all gases; the country series), historical GDP and population from the GDP and population datasets, and population from 2024 to 2100, which is the UN medium-variant projection (WPP 2024) as given by the population dataset.')}</li>`
      + `<li><b>${t('Cuenta de la web', 'Web calculation')}</b>: ${t('todo lo naranja (la trayectoria, lo acumulado, los años en que se agota cada presupuesto, el termómetro y el cálculo inverso) y las tasas de los atajos. No son cifras del proyecto ni se pueden citar como tales: las mueve el lector.', 'everything orange (the path, cumulative emissions, the years each budget runs out, the thermometer and the inverse calculation) and the shortcut rates. They are not project figures and cannot be cited as such: the reader moves them.')}</li>`
      + `<li><b>${t('Constantes publicadas', 'Published constants')}</b>: ${t('presupuestos de carbono, respuesta del clima al CO2 acumulado (TCRE), calentamiento de 2024 y categorías del IPCC para 2050, cada una con su cita (abajo y en «¿De dónde salen?»).', 'carbon budgets, the climate response to cumulative CO2 (TCRE), 2024 warming and the IPCC categories for 2050, each with its citation (below and in «Where do they come from?»).')}</li></ul>`)
    + secEsc(t('2. La identidad de Kaya y la fórmula', '2. The Kaya identity and the formula'),
      `<p>${t('Emisiones = población × PIB por habitante × intensidad de carbono del PIB (emisiones ÷ PIB). Cada factor cambia a una tasa constante que fija una palanca:', 'Emissions = population × GDP per person × carbon intensity of GDP (emissions ÷ GDP). Each factor changes at a constant rate set by a lever:')}</p>`
      + `<p class="formula"><b>E<sub>t</sub> = E<sub>${yb}</sub> × (P<sub>t</sub> ÷ P<sub>${yb}</sub>) × [(1 + g) × (1 + r)]<sup>t − ${yb}</sup></b><br><b>P<sub>t</sub> = P<sup>${t('base', 'base')}</sup><sub>t</sub> × (1 + d)<sup>t − ${yb}</sup></b></p>`
      + `<p>${t('g: crecimiento anual del PIB por habitante; r: cambio anual de la intensidad (negativo, mejora técnica o cambio de fuentes de energía); d: palanca de población, cambio anual sobre la senda de la base, que es la proyección de la ONU o la población fija en la de partida (con d = 0 queda tal cual). El horizonte va de 2030 a 2100.', 'g: annual growth of GDP per person; r: annual change in intensity (negative means technical improvement or a change of energy sources); d: population lever, annual change on the base path, which is the UN projection or population fixed at the starting level (with d = 0 it stays as is). The horizon runs from 2030 to 2100.')}</p>`)
    + secEsc(t('3. Punto de partida y de dónde sale cada cosa', '3. Starting point and where each thing comes from'),
      `<ul><li>${t(`Año de partida: el último con cifra de la base (aquí, ${yb}; en el mundo, 2024 con el CO2 y 2023 con todos los gases). Lo emitido se suma desde el 1 de enero de ${RCB_DESDE}, que es cuando empiezan los presupuestos.`, `Starting year: the last with a dataset figure (here, ${yb}; for the world, 2024 with CO2 and 2023 with all gases). Emissions are summed from 1 January ${RCB_DESDE}, when the budgets start.`)}</li>`
      + `<li>${t('Población: base de población, hasta 2023 cifras de la ONU y desde 2024 su proyección de variante media; el mundo es la suma de sus ' + nPobEsc() + ' países y territorios que hace la propia base.', 'Population: population dataset, UN figures up to 2023 and its medium-variant projection from 2024; the world is the sum of its ' + nPobEsc() + ' countries and territories made by the dataset itself.')}</li>`
      + `<li>${t(`Presupuestos de carbono restantes desde el comienzo de 2025, solo CO2 (fósil y del suelo), por probabilidad: ${CITA_FORSTER()}, tabla 8.`, `Remaining carbon budgets from the beginning of 2025, CO2 only (fossil and land use), by probability: ${CITA_FORSTER()}, Table 8.`)}</li>`
      + `<li>${t(`TCRE, 0,45 °C (0,27–0,63) por cada 1000 Gt de CO2: ${CITA_IPCC()}, D.1.1; calentamiento causado por el ser humano en 2024, 1,36 °C (1,1–1,7): Forster y otros (2025), p. 2659.`, `TCRE, 0.45 °C (0.27–0.63) per 1000 Gt of CO2: ${CITA_IPCC()}, D.1.1; human-induced warming in 2024, 1.36 °C (1.1–1.7): Forster et al. (2025), p. 2659.`)}</li>`
      + `<li>${t(`Todos los gases: categorías de trayectorias del IPCC, emisiones de 2050 y calentamiento de 2100 (${cats}): ${CITA_IPCC3()}, tabla SPM.2.`, `All gases: IPCC pathway categories, 2050 emissions and 2100 warming (${cats}): ${CITA_IPCC3()}, Table SPM.2.`)}</li>`
      + `<li>${t(`Atajos: tasas medias anuales compuestas de las series de CHE entre dos años con cifra, (final ÷ inicio)<sup>1/años</sup> − 1: la última década, desde 1950 y, para la intensidad, el tramo de 30 años con la caída más rápida${R ? ` (buscado desde ${R.desde})` : ''}; en el mundo, el PIB y la población son la suma de los países con las dos cifras. El −5,7 % es el que imprime el artículo.`, `Shortcuts: compound annual average rates of CHE series between two years with figures, (end ÷ start)<sup>1/years</sup> − 1: the last decade, since 1950 and, for intensity, the 30-year span with the fastest fall${R ? ` (searched from ${R.desde})` : ''}; for the world, GDP and population are the sum of countries with both figures. The −5.7 % one is printed in the paper.`)}</li></ul>`)
    + secEsc(t('4. El cálculo inverso', '4. The inverse calculation'),
      `<p>${t(`Con el CO2: la tasa de una palanca (intensidad o crecimiento) que, con las demás fijas, hace que lo emitido de ${RCB_DESDE} al horizonte sea justo el presupuesto elegido. Se busca por bisección, como en el antiguo What if?, entre ${pctE(SOLVER.R[0])} y ${pctE(SOLVER.R[1])} al año para la intensidad y entre ${pctE(SOLVER.G[0])} y ${pctE(SOLVER.G[1])} para el crecimiento; si ni con el extremo se llega, se dice. Con todos los gases: la tasa que lleva las emisiones de 2050 justo a la mediana de la categoría elegida, que se despeja directamente: (1 + g)(1 + r) = (nivel ÷ (E<sub>partida</sub> × P<sub>2050</sub> ÷ P<sub>partida</sub>))<sup>1/años</sup>.`,
        `With CO2: the rate of one lever (intensity or growth) that, with the others fixed, makes emissions from ${RCB_DESDE} to the horizon exactly equal to the chosen budget. It is found by bisection, as in the old What if?, between ${pctE(SOLVER.R[0])} and ${pctE(SOLVER.R[1])} a year for intensity and between ${pctE(SOLVER.G[0])} and ${pctE(SOLVER.G[1])} for growth; if not even the bracket end reaches it, the page says so. With all gases: the rate that brings 2050 emissions exactly to the median of the chosen category, solved directly: (1 + g)(1 + r) = (level ÷ (E<sub>start</sub> × P<sub>2050</sub> ÷ P<sub>start</sub>))<sup>1/years</sup>.`)}</p>`)
    + secEsc(t('5. Lo que no hace', '5. What it does not do'),
      `<ul><li>${t('No da incertidumbre de los datos ni de la proyección: la trayectoria es una sola línea. Los rangos del termómetro y las probabilidades de los presupuestos son solo los de la respuesta del clima al CO2 (TCRE).', 'It gives no uncertainty for the data or the projection: the path is a single line. The thermometer ranges and budget probabilities only reflect the climate response to CO2 (TCRE).')}</li>`
      + `<li>${t('El termómetro solo cuenta el CO2: no suma lo que calientan el metano, el óxido nitroso y los demás gases, ni lo que enfrían los aerosoles. Los presupuestos sí lo descuentan, y por eso se agotan antes de que el termómetro llegue a esas temperaturas. Con todos los gases no hay termómetro.', 'The thermometer only counts CO2: it does not add the warming from methane, nitrous oxide and other gases, nor the cooling from aerosols. Budgets do discount it, which is why they run out before the thermometer reaches those temperatures. With all gases there is no thermometer.')}</li>`
      + `<li>${t('Nada retroalimenta: el crecimiento no cambia la población ni la técnica, y las tasas no cambian en todo el tramo. Con el CO2 total, el CO2 del suelo se mueve con el PIB como el fósil, que es una simplificación.', 'Nothing feeds back: growth changes neither population nor technology, and rates stay the same throughout. With total CO2, land-use CO2 moves with GDP like fossil CO2, which is a simplification.')}</li>`
      + `<li>${t('Los presupuestos y las categorías son del mundo entero; para un país solo se dice qué parte usaría, sin juzgar cuánto le tocaría.', 'Budgets and categories are for the whole world; for a country the page only says what share it would use, without judging what it should get.')}</li></ul>`)
    + secEsc(t('6. Diferencias con el artículo', '6. Differences from the paper'),
      `<p>${t('El artículo de Global Environmental Change (2025) hizo la misma pregunta con otros datos (Global Carbon Project, Jones y otros, PRIMAP-hist y Maddison 2020) y desde 2019. Aquí cambian los datos, el punto de partida y las palancas, y las categorías del IPCC se toman tal como las da su tabla SPM.2 (la de 3 °C es C6, con 52 Gt en 2050, y las temperaturas de las categorías son de 2100). Las cifras y por qué cambian, en la ventana «Diferencias y novedades respecto al artículo».', 'The Global Environmental Change paper (2025) asked the same question with other data (Global Carbon Project, Jones et al., PRIMAP-hist and Maddison 2020) and from 2019. Here data, starting point and levers change, and the IPCC categories are taken as its Table SPM.2 gives them (the 3 °C one is C6, with 52 Gt in 2050, and the categories\' temperatures are for 2100). Figures and why they change are in the window «Differences and updates since the paper».')} <button type="button" class="an-nov" data-info="esc:nov">${t('Abrirla', 'Open it')}</button></p>`));
  dlg.querySelector('[data-info="esc:nov"]')?.addEventListener('click', () => novedadesEsc());
}
function infoEscPres() {
  const filas = METAS.map((mt) => `<tr><td>${gradosTxt(mt)}</td>${PROBS.map((p) => `<td class="n">${fmt(RCB[mt][p])}</td>`).join('')}</tr>`).join('');
  const filasC = Object.entries(AR6).map(([k, q]) => `<tr><td>${nomCat(k)}</td><td>${t(`limitar a ${q.lim} °C (${q.prob} %)`, `limit to ${q.lim} °C (${q.prob} %)`)}</td><td class="n">${q.e} <small>(${q.elo}–${q.ehi})</small></td><td class="n">${fmt(q.t, 1)} <small>(${fmt(q.tlo, 1)}–${fmt(q.thi, 1)})</small></td></tr>`).join('');
  ventana(t('Presupuestos, termómetro y categorías', 'Budgets, thermometer and categories'), secEsc(t('Presupuestos de carbono restantes', 'Remaining carbon budgets'),
    `<p>${t('Gt de CO2 desde el comienzo de 2025, por probabilidad de no pasar de esa temperatura (solo por la incertidumbre de la TCRE). Tal como los imprime la tabla 8 (p. 2663) de', 'Gt of CO2 from the beginning of 2025, by probability of staying below that temperature (TCRE uncertainty only). As printed in Table 8 (p. 2663) of')} ${CITA_FORSTER()}.</p>`
    + `<table class="che tabla-an v-tabla"><thead><tr><th></th>${PROBS.map((p) => `<th>${p} %</th>`).join('')}</tr></thead><tbody>${filas}</tbody></table>`
    + `<p class="nota">${t('Cuentan todo el CO2, fósil y de usos del suelo, y ya descuentan lo que calentarán el metano y los demás gases. La franja del espacio seguro usa los del IPCC AR6 desde 2020 (500 Gt para 1,5 °C con un 50 %), como la base de emisiones; esta actualización deja menos.', 'They count all CO2, fossil and land use, and already discount the warming from methane and other gases. The safe-space band uses the IPCC AR6 ones from 2020 (500 Gt for 1.5 °C at 50 %), as the emissions dataset does; this update leaves less.')}</p>`)
    + secEsc(t('Termómetro', 'Thermometer'), `<p>${t(`Cada 1000 Gt de CO2 acumulado calientan probablemente de ${fmt(TCRE.lo, 2)} a ${fmt(TCRE.hi, 2)} °C, con ${fmt(TCRE.c, 2)} °C de mejor estimación (TCRE):`, `Each 1000 Gt of cumulative CO2 likely causes ${fmt(TCRE.lo, 2)} to ${fmt(TCRE.hi, 2)} °C of warming, with a best estimate of ${fmt(TCRE.c, 2)} °C (TCRE):`)} ${CITA_IPCC()}, D.1.1. ${t('Es la misma TCRE con la que la base de emisiones atribuye el calentamiento del CO2 a cada país.', 'It is the same TCRE the emissions dataset uses to attribute CO2 warming to each country.')}</p>`
      + `<p>${t(`Calentamiento causado por el ser humano en 2024: ${fmt(T2024.c, 2)} °C (de ${fmt(T2024.lo, 1)} a ${fmt(T2024.hi, 1)}) sobre 1850–1900, de`, `Human-induced warming in 2024: ${fmt(T2024.c, 2)} °C (${fmt(T2024.lo, 1)} to ${fmt(T2024.hi, 1)}) above 1850–1900, from`)} ${CITA_FORSTER()}, p. 2659.</p>`)
    + secEsc(t('Categorías del IPCC para todos los gases', 'IPCC categories for all gases'), `<p>${t('Emisiones de todos los gases en 2050 (mediana y percentiles 5–95, Gt CO2e al año) y calentamiento en 2100 (mediana y percentiles 5–95, con un 50 % de probabilidad) de las trayectorias de cada categoría, tal como los imprime la tabla SPM.2 de', 'All-gas emissions in 2050 (median and 5th–95th percentiles, Gt CO2e a year) and warming in 2100 (median and 5th–95th percentiles, 50 % probability) of the pathways in each category, as printed in Table SPM.2 of')} ${CITA_IPCC3()}.</p>`
      + `<table class="che tabla-an v-tabla"><thead><tr><th></th><th>${t('categoría', 'category')}</th><th>${t('Gt en 2050', 'Gt in 2050')}</th><th>${t('°C en 2100', '°C in 2100')}</th></tr></thead><tbody>${filasC}</tbody></table>`
      + `<p class="nota">${t('Las categorías emparejan emisiones de 2050 con temperaturas de 2100: no dicen qué temperatura habrá en 2050. El artículo tomó 35 Gt (el percentil 95 de C4) como referencia de 3 °C; la categoría de 3 °C es C6.', 'The categories pair 2050 emissions with 2100 temperatures: they do not say what the temperature will be in 2050. The paper took 35 Gt (the 95th percentile of C4) as a 3 °C reference; the 3 °C category is C6.')}</p>`));
}
function infoEscPob() {
  ventana(t('La población de los escenarios', 'Population in the scenarios'), `<p>${t('El punto de partida es la de la base de población, tal cual (data/che/escenarios.json): hasta 2023, las cifras de la ONU (World Population Prospects 2024); desde 2024, su proyección de variante media hasta 2100, que la base marca como estimada. El mundo es la suma de sus ' + nPobEsc() + ' países y territorios que hace la propia base. El visor no proyecta población.', 'The starting point is the population dataset\'s, as is (data/che/escenarios.json): up to 2023, UN figures (World Population Prospects 2024); from 2024, its medium-variant projection to 2100, which the dataset flags as estimated. The world is the sum of its ' + nPobEsc() + ' countries and territories made by the dataset itself. The viewer does not project population.')}</p>`
    + `<p>${t('La palanca «Población» es una cuenta de la web: mueve esa senda un tanto por ciento al año (P<sub>t</sub> = P<sup>base</sup><sub>t</sub> × (1 + d)<sup>t − partida</sup>); en 0 queda la proyección de la ONU tal cual. Con «fija», la senda de la base es la población del año de partida y la palanca la hace crecer o caer a ese ritmo.', 'The «Population» lever is a web calculation: it shifts that path by a percentage each year (P<sub>t</sub> = P<sup>base</sup><sub>t</sub> × (1 + d)<sup>t − start</sup>); at 0 it is the UN projection as is. With «fixed», the base path is the starting-year population and the lever makes it grow or fall at that pace.')}</p>`
    + `<p>${t('Las variantes baja y alta de la ONU, que tenía el antiguo What if?, no están en la base: se verán cuando la base de población las dé.', 'The UN low and high variants, which the old What if? had, are not in the dataset: they will be shown when the population dataset provides them.')}</p>`);
}
// ventana «Diferencias y novedades respecto al artículo» (como en recesiones; redacción neutra, firmada CHE-66 B el 4-dic-2026): las categorías del IPCC y sus
// cifras frente a las de CHE calculadas aquí mismo
async function novedadesEsc() {
  const tit = t('Diferencias y novedades respecto al artículo', 'Differences and updates since the paper');
  const n = ventana(tit, `<p class="cargando">${t('Calculando…', 'Computing…')}</p>`);
  await datosEsc();
  if (!dlg.open || +dlg.dataset.n !== n) return;
  const A = AGR_ESP.gei_co2e, mb = A?.mundo_base;
  // las dos cifras de 2050 de la sección 3.4, rehechas con el método del propio artículo: 0,5 kg × (1 + tasa)^años
  const nA = GEC.anio - GEC.desde, kgReq = GEC.kgHoy * (1 + GEC.requerida / 100) ** nA, kgRec = GEC.kgHoy * (1 + GEC.reciente / 100) ** nA;
  const cats = Object.entries(AR6).map(([k, q]) => `<tr><td>${nomCat(k)}</td><td>${t(`limitar a ${q.lim} °C (${q.prob} %)`, `limit to ${q.lim} °C (${q.prob} %)`)}</td><td class="n">${q.e} <small>(${q.elo}–${q.ehi})</small></td><td class="n">${fmt(q.t, 1)} <small>(${fmt(q.tlo, 1)}–${fmt(q.thi, 1)})</small></td></tr>`).join('');
  const correccion = `<h3>${t('Cómo se leen aquí las categorías del IPCC', 'How the IPCC categories are read here')}</h3>`
    + `<p>${t(`El artículo compara sus emisiones de 2050 con dos referencias del IPCC: «approximately 20 GtCO2-eq for C3 and 35 GtCO2-eq for C4» (sección 2.3), que trata como 2 °C y 3 °C; las bandas de la figura 7 se llaman «temperature outcomes by 2050» y la sección 4.2 concluye que «temperatures would exceed the 3° threshold by 2050». La tabla SPM.2 del IPCC (Grupo III) las da así:`,
      `The paper compares its 2050 emissions with two IPCC references: «approximately 20 GtCO2-eq for C3 and 35 GtCO2-eq for C4» (section 2.3), treated as 2 °C and 3 °C; the bands of Fig. 7 are called «temperature outcomes by 2050» and section 4.2 concludes that «temperatures would exceed the 3° threshold by 2050». IPCC Table SPM.2 (Working Group III) gives them as follows:`)}</p>`
    + `<ul><li>${t('las categorías emparejan emisiones de 2050 con temperaturas de 2100, no de 2050;', 'the categories pair 2050 emissions with 2100 temperatures, not 2050 ones;')}</li>`
    + `<li>${t('35 Gt es el percentil 95 de C4, que es una categoría de 2 °C (más del 50 %), no la mediana de una de 3 °C;', '35 Gt is the 95th percentile of C4, a 2 °C category (more than 50 %), not the median of a 3 °C one;')}</li>`
    + `<li>${t('la categoría de 3 °C (más del 50 %) es C6: 52 Gt (45–57) en 2050 y 2,7 °C (2,4–2,9) en 2100.', 'the 3 °C category (more than 50 %) is C6: 52 Gt (45–57) in 2050 and 2.7 °C (2.4–2.9) in 2100.')}</li></ul>`
    + `<table class="che tabla-an v-tabla"><thead><tr><th></th><th>${t('categoría', 'category')}</th><th>${t('Gt CO2e en 2050', 'Gt CO2e in 2050')}</th><th>${t('°C en 2100', '°C in 2100')}</th></tr></thead><tbody>${cats}</tbody></table>`
    + `<p>${t('Aquí, con todos los gases, la gráfica y el cálculo inverso usan esas tres categorías tal como las da la tabla, con su temperatura de 2100. La referencia de C3 (20 Gt, 2 °C) y la caída del −5,7 % que de ella sale son las del artículo.', 'Here, with all gases, the chart and the inverse calculation use those three categories as the table gives them, with their 2100 temperature. The C3 reference (20 Gt, 2 °C) and the −5.7 % fall derived from it are the paper\'s.')}</p>`
    + `<p>${t(`Con el método de la sección 3.4 del artículo, con una intensidad de ${fmt(GEC.kgHoy, 1)} kg CO2e por dólar en ${GEC.desde}, caer un 5,7 % al año hasta ${GEC.anio} deja ≈ ${fmt(kgReq, 2)} kg y caer un 2,2 % deja ≈ ${fmt(kgRec, 2)} kg; el artículo imprime ${fmt(GEC.kgReq, 3)} y ${fmt(GEC.kgRec, 2)}.`,
      `With the method of the paper's section 3.4, with an intensity of ${fmt(GEC.kgHoy, 1)} kg CO2e per dollar in ${GEC.desde}, falling 5.7 % a year to ${GEC.anio} leaves ≈ ${fmt(kgReq, 2)} kg and falling 2.2 % leaves ≈ ${fmt(kgRec, 2)} kg; the paper prints ${fmt(GEC.kgReq, 3)} and ${fmt(GEC.kgRec, 2)}.`)} ${t('Nada de esto toca la descomposición histórica ni las series del artículo.', 'None of this affects the paper\'s historical decomposition or series.')}</p>`;
  if (!mb) return ventana(tit, correccion + `<p>${t('Esta construcción no trae los totales mundiales de la base de emisiones.', 'This build lacks the emissions dataset\'s world totals.')}</p>`);
  // todos los gases del mundo: el total de la base es un rango (por el metano), así que cada cifra sale con la baja y la alta
  const Iw = (arr) => (y) => { const e = arr[y - A.y0], q = pibMundo(y); return e > 0 && q ? e / q.g : null; };
  let yU = A.y1; while (yU > 2000 && mb.lo[yU - A.y0] == null) yU--;
  const dos = (f) => ['lo', 'hi'].map((k) => f(mb[k], Iw(mb[k])));
  const largo = dos((arr, I) => tasaMedia(I(1820), I(2018), 2018 - 1820));
  const mej = dos((arr, I) => mejorTramo(I, 1820, yU, ESC_TRAMO));
  const req = dos((arr) => (GEC.c3 * 1000 / arr[yU - A.y0]) ** (1 / (GEC.anio - yU)) / (1 + GEC.pibOcde / 100) - 1);
  const rango = (a, b) => (a == null || b == null ? '—' : Math.abs(a - b) < 5e-5 ? pctE(a) : `${pctE(Math.max(a, b))} ${t('a', 'to')} ${pctE(Math.min(a, b))}`);
  const fila = (txt, ref, che) => `<tr><td>${txt}</td><td class="n">${ref}</td><td class="n"><b>${che}</b></td></tr>`;
  const tramos = mej.every(Boolean) ? [...new Set(mej.map((q) => `${q.a}–${q.b}`))].join(t(' y ', ' and ')) : '';
  ventana(tit, correccion
    + `<h3>${t('Las cifras del artículo con los datos de CHE', 'The paper\'s figures with CHE data')}</h3>`
    + `<p>${t('El artículo mide la intensidad de carbono del PIB mundial con todos los gases y pregunta si algún ritmo de la historia basta para el crecimiento previsto y los 2 °C. Con los datos de CHE, las mismas cifras salen así (todos los gases del mundo: el total de la base, que es un rango por el metano):', 'The paper measures the carbon intensity of world GDP with all gases and asks whether any historical pace is enough for projected growth and 2 °C. With CHE data, the same figures come out as follows (all gases for the world: the dataset total, a range because of methane):')}</p>`
    + `<table class="che tabla-an v-tabla"><thead><tr><th></th><th>${t('artículo', 'paper')}</th><th>CHE</th></tr></thead><tbody>`
    + fila(t('Cambio medio anual de la intensidad, 1820–2018', 'Average annual change in intensity, 1820–2018'), pctE(GEC.media1820 / 100), rango(...largo))
    + fila(t(`Mejor tramo de 30 años${tramos ? ` (CHE: ${tramos})` : ''}`, `Best 30-year span${tramos ? ` (CHE: ${tramos})` : ''}`), pctE(GEC.mejor30 / 100), rango(mej[0]?.r, mej[1]?.r))
    + fila(t(`Caída que pedirían 2 °C (C3, ${GEC.c3} Gt en 2050) y el PIB de la OCDE (+2,6 % al año): artículo desde ${GEC.desde}, CHE desde ${yU}`, `Fall that 2 °C (C3, ${GEC.c3} Gt in 2050) and OECD GDP (+2.6 % a year) would require: paper from ${GEC.desde}, CHE from ${yU}`), pctE(GEC.requerida / 100), rango(...req))
    + '</tbody></table>'
    + `<h3>${t('Por qué cambian', 'Why they change')}</h3><ul>`
    + `<li><b>${t('Emisiones nuevas', 'New emissions')}</b>: ${t('el artículo tomó el CO2 fósil del Global Carbon Project, el de usos del suelo de Jones y otros (2023), llevado atrás hasta 1820 con LUH2, y el metano, el óxido nitroso y los gases fluorados de PRIMAP-hist; aquí, las reestimaciones de CHE desde los registros históricos, sin gases fluorados.', 'the paper took fossil CO2 from the Global Carbon Project, land-use CO2 from Jones et al. (2023), extended back to 1820 with LUH2, and methane, nitrous oxide and fluorinated gases from PRIMAP-hist; here, CHE\'s re-estimates from historical records, without fluorinated gases.')}</li>`
    + `<li><b>${t('Otro PIB', 'Another GDP')}</b>: ${t('el artículo usó el Maddison Project 2020 en ocho regiones; aquí, la suma de los países del panel de PIB de CHE, construido sobre el Maddison Project 2023.', 'the paper used the 2020 Maddison Project in eight regions; here, the sum of the countries in CHE\'s GDP panel, built on the 2023 Maddison Project.')}</li>`
    + `<li><b>${t('Otro punto de partida', 'Another starting point')}</b>: ${t(`el artículo mide la caída necesaria de ${GEC.desde} a 2050; aquí, desde ${yU}, el último año con cifra: con menos años por delante, la caída tiene que ser más rápida.`, `the paper measures the required fall from ${GEC.desde} to 2050; here, from ${yU}, the last year with figures: with fewer years ahead, the fall has to be faster.`)}</li></ul>`
    + `<p>${t('En la página, la gráfica hace la misma pregunta con las palancas del lector: el CO2 frente a los presupuestos de Forster y otros (2025) y todos los gases frente a las categorías de la tabla SPM.2 del IPCC.', 'On the page, the chart asks the same question with the reader\'s levers: CO2 against the Forster et al. (2025) budgets and all gases against the categories of IPCC Table SPM.2.')}</p>`
    + `<p class="nota">${t('Cifras de CHE calculadas en el momento con los datos provisionales de ahora; cambiarán cuando cambien los datos. Las del artículo son las publicadas: resumen y secciones 2.3, 3.4 y 4.2 (pp. 3, 7–9). Tabla SPM.2: IPCC (2022), Grupo III.', 'CHE figures computed on the spot with the current provisional data; they will change when the data change. The paper\'s are as published: abstract and sections 2.3, 3.4 and 4.2 (pp. 3, 7–9). Table SPM.2: IPCC (2022), Working Group III.')}</p>`);
}

// ───────── 5 responsabilidad histórica (métodos de la base: resp/<metodo>.json) ─────────
// Cada fichero trae v (la cifra) y, si la base la da, c (cuota sobre el total mundial, en %) y, en todos los gases, vb/va y
// cb/ca (el total mundial es un rango por el metano; donde no hay c, la cuota solo existe como rango). En un crédito (exceso
// negativo) la base da la cuota en positivo, como parte del total de créditos: aquí lleva el signo del valor. Si un fichero
// no trae ni c ni rango, la cuota la calcula el visor (cifrasResp) y la nota lo dice. Lo negativo (sumidero neto del suelo,
// crédito de la parte justa) se dibuja con el cero en el eje y en azul.
const R = {};
async function resp(mid) { if (!(mid in R)) { const p = await cargar(`resp/${mid}.json`).catch(() => null); R[mid] = p ? { p, idx: new Map(p.iso.map((i, k) => [i, k])) } : null; } return R[mid]; }
const rv = (mid, iso, y, k = 'v') => {
  const q = R[mid]; if (!q || !q.p[k]) return null;
  const i = q.idx.get(iso); if (i == null) return null;
  const fila = q.p[k][i], j = y - q.p.y0;
  return fila && j >= 0 && j < fila.length ? fila[j] ?? null : null;
};
const etqMet = (mid) => (MET_ID.has(mid) ? t(MET_ID.get(mid).label_es, MET_ID.get(mid).label_en) || mid : mid);
const NEG_COL = '#2d6ab0', PAL_NEG = ['#d6e7f8', '#9cc3ea', '#4b92dc', '#2d6ab0'];
const negNom = (c) => (c?.credito ? t('crédito', 'credit') : t('negativo', 'negative'));
const negExp = (c) => (c?.credito ? t('crédito: por debajo de su parte justa', 'credit: below its fair share') : t('negativo: absorbió más de lo que emitió', 'negative: absorbed more than it emitted'));
// forma de la medida, en su color (leyendas, lectura al pasar el ratón, ficha y tabla)
const simbSvg = (c, col = c.col) => `<svg class="r-simb" viewBox="-8 -8 16 16" aria-hidden="true"><path d="${d3.symbol(c.simb, 64)()}" fill="${col}"/></svg>`;
const puesto = (r) => t(`${r}.º`, `#${r}`);
const rangoV = (d) => (d && d.vb != null && d.va != null ? ` <span class="t-gris">(${fmt(d.vb)}–${fmt(d.va)})</span>` : '');
// la cuota en texto: la central si la hay, si no el rango; en un crédito, en positivo y «de los créditos»
function cuotaTxt(d, c, dec = 1, conRango = true) {
  if (!d) return '—';
  const cred = c?.credito && d.v < 0, suf = cred ? ` ${t('de los créditos', 'of credits')}` : '';
  let r = '';
  if (d.cb != null && d.ca != null) { const a = cred ? [Math.abs(d.cb), Math.abs(d.ca)] : [d.cb, d.ca]; r = `${fmt(Math.min(...a), dec)}–${fmt(Math.max(...a), dec)} %`; }
  if (d.cuota != null) return `${fmt(cred ? Math.abs(d.cuota) : d.cuota, dec)} %${suf}${conRango && r ? ` (${r})` : ''}`;
  return r ? `${r}${suf}` : '—';
}
// un método en un año: por país, la cifra tal cual (v), su rango (vb–va), la cuota de la base (c y su rango cb–ca, con el
// signo del valor) o, si el fichero no trae ninguna y el método es un total, la del visor sobre la suma de las cifras
// positivas. El puesto, por orden de la cifra. Sin cifra o con cifra cero, fuera, como siempre en el mapa.
function cifrasResp(mid, y) {
  const q = R[mid]; if (!q) return null;
  const tot = habDe(MET_ID.get(mid) || {}) === 'total', base = !!q.p.c, rango = !!(q.p.cb && q.p.ca);
  const filas = [];
  indice.forEach((p) => {
    const v = rv(mid, p.iso3, y);
    if (v == null || v === 0 || !Number.isFinite(v)) return;
    filas.push({ p, v, vb: rv(mid, p.iso3, y, 'vb'), va: rv(mid, p.iso3, y, 'va'), cb: rv(mid, p.iso3, y, 'cb'), ca: rv(mid, p.iso3, y, 'ca'), cBase: rv(mid, p.iso3, y, 'c') });
  });
  filas.sort((a, b) => b.v - a.v);
  const sPos = d3.sum(filas, (d) => Math.max(0, d.v));
  filas.forEach((d, k) => {
    const sg = (x) => (x == null ? null : d.v < 0 ? -Math.abs(x) : Math.abs(x));
    d.rank = k + 1;
    d.cuota = base ? sg(d.cBase) : rango ? null : tot && sPos > 0 ? 100 * d.v / sPos : null;
    d.cb = sg(d.cb); d.ca = sg(d.ca);
  });
  return { mid, y, filas, dat: new Map(filas.map((d) => [d.p.iso3, d])), n: filas.length, base, soloRango: !base && rango, propia: !base && !rango && tot, neg: filas.some((d) => d.v < 0), rango: !!(q.p.vb || q.p.cb) };
}
// nombres de un grupo de criterios para las notas: el grupo entero cuando están todos los suyos, si no cada medida
function nombresCrit(cs, vistos) {
  const out = [];
  [...new Set(cs.map((c) => c.m.g))].forEach((g) => {
    const deG = cs.filter((c) => c.m.g === g);
    if (deG.length > 1 && deG.length === vistos.filter((c) => c.m.g === g).length) out.push(minus(GRUPOS_R.get(g))); else out.push(...deG.map((c) => c.m.nom));
  });
  return out.join(', ');
}
// qué cuota se usa, dicho al lector (objs: [{ c, cf }]), y los avisos de la base que tocan a lo que se ve
function notaCuota(objs, conAvisos = true) {
  const ok = objs.filter((o) => o.cf), conBase = ok.filter((o) => o.cf.base || o.cf.soloRango), propios = ok.filter((o) => o.cf.propia);
  if (!conBase.length && !propios.length) return t('Por habitante no hay cuota. Puesto: por orden de la cifra entre los países con cifra.', 'Per person there is no share. Rank: by figure among countries with a figure.');
  const tBase = t('cuota sobre el total mundial que da la base', 'share of the world total given by the dataset');
  const tProp = t('calculada por el visor, la cifra del país sobre la suma de los países con cifra positiva con ese criterio y ese año', 'computed by the viewer, the country figure over the sum of countries with a positive figure for that criterion and year');
  const cs = ok.map((o) => o.c).filter(Boolean);
  let s = `${t('Cuota', 'Share')}: ${!propios.length ? tBase : !conBase.length ? tProp : `${tBase}; ${t('en', 'for')} ${nombresCrit(propios.map((o) => o.c), cs)}, ${tProp}`}. ${t('Puesto: por orden de la cifra entre los países con cifra.', 'Rank: by figure among countries with a figure.')}`;
  if (!conAvisos) return s;
  const cred = ok.filter((o) => o.c?.credito);
  if (cred.length) s += ` ${t('En el exceso, la base da la cuota sobre la suma de los excesos del mismo signo; en un crédito (exceso negativo) la da en positivo, como parte del total de créditos, y aquí lleva el signo del valor: a la izquierda del cero.', 'For the excess, the dataset gives the share of the sum of excesses of the same sign; for a credit (negative excess) it gives it as a positive share of all credits, and here it takes the sign of the value: left of zero.')}`;
  if (ok.some((o) => o.cf.soloRango)) s += ` ${t('En todos los gases el total mundial es un rango (por el metano) y la base da la cuota como un rango, entre la cuota baja y la alta.', 'For all gases the world total is a range (because of methane) and the dataset gives the share as a range, between the low and high shares.')}`;
  if (cred.some((o) => o.cf.rango)) s += ` ${t('En los excesos de todos los gases, cuando el rango cruza el cero la base no da cuota baja ni alta.', 'For all-gas excesses, when the range crosses zero the dataset gives no low or high share.')}`;
  return s + notaSuma(ok);
}
// cuotas de la base que no suman 100 (ajustado a tecnología en 2023 y 2024: países sin PIB): su parte queda sin asignar
function notaSuma(ok) {
  const casos = ok.filter((o) => o.cf.base && !o.c?.credito).map((o) => {
    const s = d3.sum(o.cf.filas, (d) => (d.v > 0 && d.cuota != null ? d.cuota : 0));
    if (!(s > 0) || s >= 99.5) return null;
    const sin = indice.filter((p) => rv(o.cf.mid, p.iso3, o.cf.y) == null && d3.range(1, 31).some((k) => rv(o.cf.mid, p.iso3, o.cf.y - k) != null)).map((p) => nombre(p));
    // lo que falta hasta 100 (la base, 2-dic-2026): en tecnología, los países sin PIB ese año (reparte el total mundial sin
    // búnkeres); en lo demás, los búnkeres internacionales y los incendios de pozos de Kuwait de 1991, que no son de ningún
    // país, y con reglas que dejan países sin cifra, también lo de esos países
    let resto;
    if (o.c.fam === 'tecnologia') resto = sin.length ? `${sin.join(', ')} ${t('no tienen PIB ese año; su parte queda sin asignar.', 'have no GDP that year; their part is left unassigned.')}` : t('el resto queda sin asignar.', 'the rest is left unassigned.');
    else resto = `${t('el resto son los búnkeres internacionales (barcos y aviones) y los incendios de pozos de Kuwait de 1991, que no se asignan a ningún país', 'the rest is international bunkers (ships and aircraft) and the 1991 Kuwait oil-well fires, which are not assigned to any country')}${sin.length ? t(`, y lo de los países sin cifra con esta regla (${sin.join(', ')})`, `, plus the countries without a figure under this rule (${sin.join(', ')})`) : ''}.`;
    return { nom: o.c.m.nom, y: o.cf.y, s: fmt(s, 2), resto };
  }).filter(Boolean);
  // los casos iguales (misma suma, mismo motivo), en una sola frase
  return d3.groups(casos, (q) => `${q.y}|${q.s}|${q.resto}`).map(([, l]) => {
    const noms = [...new Set(l.map((q) => q.nom))], q = l[0], y = noms.length > 1 ? `${noms.slice(0, -1).join(', ')} ${t('y', 'and')} ${noms.at(-1)}` : noms[0];
    return ` ${t(`En ${y}, las cuotas de ${q.y} suman ${q.s} % y no 100: ${q.resto}`, `For ${y}, the ${q.y} shares add up to ${q.s} %, not 100: ${q.resto}`)}`;
  }).join('');
}
function preguntaResp(c) {
  const k = c?.m.k || '';
  if (c?.fam === 'calentamiento') return t('¿Quién ha calentado más el planeta?', 'Who has warmed the planet most?');
  if (c?.fam === 'acumulado') return t('¿Quién ha emitido más?', 'Who has emitted most?');
  if (c?.fam === 'tecnologia') return t('¿Quién pesa más por el tamaño de su economía?', 'Who weighs most by the size of its economy?');
  if (/exceso/.test(k)) return t('¿Quién se ha pasado más de su parte?', 'Who has gone furthest over their share?');
  if (c?.fam === 'parte_justa') return t('¿Cuánto le tocaría a cada país?', 'How much would each country be due?');
  if (c?.fam === 'extraccion') return t('¿Quién ha extraído más?', 'Who has extracted most?');
  return t('¿Quién pesa más con este criterio?', 'Who weighs most by this criterion?');
}
async function responsabilidad() {
  if (E.rvis === 'todos') return respTodos();
  if (E.rvis === 'listado') return respListado();
  const c = CRIT.get(E.cri), mapaV = E.rvis === 'mapa';
  const ids = reglasResp().map(idMetodo).filter(Boolean);
  await Promise.all(ids.map(resp));
  const m0 = MET_ID.get(ids[0]);
  titulo(`${preguntaResp(c)} <b>${E.a}</b>${c ? ` <span class="formula-t">${c.nom}</span>` : ''}`);
  if (!m0 || !R[ids[0]]) return c && E.pc && !ids.length ? vacio(t('Esta medida no se da por habitante', 'This measure is not given per person'), t('Quita «por habitante» para ver el total.', 'Untick «per person» to see the total.')) : vacio(t('Ese método no está en la tabla de la base', 'Method not in the dataset table'), '');
  const u = m0.unidad || '';
  const cfs = ids.map((mid) => cifrasResp(mid, E.a)), cf = cfs[0];
  // si la cuota solo es un rango, la ficha «colores: cuota» se apaga (la columna de opciones se rehace con el fichero leído)
  if (mapaV && cf.soloRango && !opc.querySelector('#rmap button[disabled]')) montarOpciones();
  const filasR = cf.filas.map((d) => ({ p: d.p, d, v: cfs.map((x) => x?.dat.get(d.p.iso3)?.v ?? null) }));
  const sinCifra = indice.length - filasR.length;
  CSV = filasR.flatMap((r) => ids.map((mid, k) => {
    const d = cfs[k]?.dat.get(r.p.iso3);
    return { pais: r.p.es, iso3: r.p.iso3, anio: E.a, criterio: c?.nom ?? '', metodo: mid, valor: d?.v ?? null, unidad: u, cuota_pct: d?.cuota ?? null, cuota_de: d?.cuota != null || d?.cb != null ? (cfs[k].propia ? 'visor' : 'base') : '', puesto: d?.rank ?? null,
      ...(cfs[k]?.rango ? { valor_bajo: d?.vb ?? null, valor_alto: d?.va ?? null, cuota_baja_pct: d?.cb ?? null, cuota_alta_pct: d?.ca ?? null } : {}) };
  }));
  if (!filasR.length) return vacio(t('Ningún país con cifra con este método ese año', 'No country with a figure'), t('Prueba otro año.', 'Try another year.'));
  if (mapaV) await respMapa(filasR, u, cf, c); else respReglas(filasR, ids, u);
  const suma = d3.sum(filasR, (d) => Math.max(0, d.v[0]));
  const dif = ids.length === 2 ? d3.sum(filasR, (d) => Math.abs((d.v[0] ?? 0) - (d.v[1] ?? 0))) / (suma || 1) : null;
  const pos = filasR.filter((r) => r.v[0] > 0), nNeg = filasR.length - pos.length, top = pos.slice(0, 3);
  const top3 = top.map((r) => `${nombre(r.p)} (${E.pc || (r.d.cuota == null && r.d.cb == null) ? `${fmt(r.v[0])} ${u}` : cuotaTxt(r.d, c, 1, false)})`).join(', ');
  const deTot = cf.propia ? t('del total de los países con cifra', 'of the total of countries with figures') : t('del total mundial', 'of the world total');
  const sumaTxt = top.every((r) => r.d.cuota != null) ? `${fmt(d3.sum(top, (r) => r.d.cuota), 1)} %` : top.every((r) => r.d.cb != null && r.d.ca != null) ? t(`entre el ${fmt(d3.sum(top, (r) => Math.min(r.d.cb, r.d.ca)), 1)} y el ${fmt(d3.sum(top, (r) => Math.max(r.d.cb, r.d.ca)), 1)} %`, `between ${fmt(d3.sum(top, (r) => Math.min(r.d.cb, r.d.ca)), 1)} and ${fmt(d3.sum(top, (r) => Math.max(r.d.cb, r.d.ca)), 1)} %`) : null;
  const deQue = c?.credito ? t('de los excesos', 'of the excesses') : deTot;
  leer(`<p>${E.pc || !sumaTxt ? t(`Más ${E.pc ? 'por habitante ' : ''}en ${E.a}: ${top3}.`, `Highest${E.pc ? ' per person' : ''} in ${E.a}: ${top3}.`) : t(`En ${E.a}, los tres primeros suman ${sumaTxt} ${deQue}: ${top3}.`, `In ${E.a}, the top three add up to ${sumaTxt} ${deQue}: ${top3}.`)}</p>`
    + `<p>${ids.map((mid) => `<b>${etqMet(mid)}</b>`).join(` ${t('y', 'and')} `)}. ${btnTxt('resp:met', t('¿Qué mide este método?', 'What does this method measure?'))}</p>`
    + `<p>${t(`Con este método, ${sinCifra} países no tienen cifra en ${E.a}.`, `With this method, ${sinCifra} countries have no figure in ${E.a}.`)}${nNeg ? ' ' + t(`${nNeg} tienen cifra negativa (${negExp(c)}).`, `${nNeg} have a negative figure (${negExp(c)}).`) : ''}${dif != null ? ' ' + t(`Entre las dos reglas, la diferencia suma el ${fmt(100 * dif, 2)} % del total de estos países.`, `The two rules differ by ${fmt(100 * dif, 2)} % of the total.`) : ''}</p>`,
    t('Cifras leídas tal cual de la tabla de métodos de la base (versión provisional). Fronteras de hoy. Qué regla usar para los años sin cifra está por decidir. ', 'Figures read as published in the dataset method table (provisional version). Present-day borders. Which rule to use for years without a figure is still to be decided. ')
    + (mapaV && !E.pc ? `${notaCuota([{ c, cf }])} ` : '')
    + (mapaV ? t('Círculos: área proporcional a la cifra. Colores: cinco cortes en los cuantiles, redondeados. Los países muy pequeños no tienen forma en el mapa: están en el ranking y en el CSV. ', 'Circles: area proportional to the figure. Colours: quantile breaks, rounded. Very small countries have no shape on the map: see the ranking and the CSV. ') : '')
    + (nNeg ? t('Lo negativo, en azul y con el cero en el eje; en el mapa, los círculos van por su valor absoluto. ', 'Negatives in blue with zero on the axis; on the map, circles use the absolute value. ') : '')
    + (cf.rango ? t('La base da un rango para este método (por el metano): sale al pasar el ratón y en el CSV.', 'The dataset gives a range for this method (because of methane): shown on hover and in the CSV.') : ''));
}
function respReglas(filasR, ids, u) {
  const COLR = ['#15181e', '#a9adb3'];
  const plot = armar('', `<div class="leyenda">${ids.map((mid, k) => `<span><i class="cuad" style="background:${COLR[k]}"></i>${etqMet(mid)}</span>`).join('')}<span>${u}</span></div>`);
  const { svg, W, H } = svgEn(plot);
  const m = { t: 4, b: Math.round(F.fe * 2.3) };
  const rowH = F.fe * (ids.length === 2 ? 2.6 : 1.9);
  const top = filasR.slice(0, Math.max(5, Math.min(40, Math.floor((H - m.t - m.b) / rowH))));
  const txtV = (d) => d.v.map((v) => (v == null ? '—' : fmt(v))).join(' · ');
  m.l = Math.ceil(d3.max(top, (d) => anchoTxt(nombre(d.p), F.fe, 'txt', 500))) + 12;
  m.r = Math.ceil(d3.max(top, (d) => anchoTxt(txtV(d), F.fe, 'txt', 500))) + 10;
  // con lo negativo, el cero dentro del eje
  const vals = top.flatMap((d) => d.v.filter((v) => v != null));
  const x = d3.scaleLinear().domain([Math.min(0, d3.min(vals)), Math.max(0, d3.max(vals))]).range([m.l, W - m.r]).nice();
  const y = d3.scaleBand().domain(top.map((d) => d.p.iso3)).range([m.t, H - m.b]).padding(0.18);
  const sub = d3.scaleBand().domain(d3.range(ids.length)).range([0, y.bandwidth()]).padding(0.08);
  const mx = marcas(x, false, W - m.l - m.r, true);
  svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(mx.vals).tickSize(-(H - m.t - m.b)).tickFormat(''));
  svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(mx.vals).tickFormat((v) => fmt(v)).tickSizeOuter(0));
  if (x.domain()[0] < 0) svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#15181e').attr('stroke-width', 1.2);
  top.forEach((d) => {
    const yy = y(d.p.iso3);
    d.v.forEach((v, k) => { if (v != null) svg.append('rect').attr('x', Math.min(x(0), x(v))).attr('width', Math.abs(x(v) - x(0))).attr('y', yy + sub(k)).attr('height', sub.bandwidth()).attr('fill', v < 0 && k === 0 ? NEG_COL : COLR[k]); });
    svg.append('text').attr('class', `rotulo${E.p.includes(d.p.iso3) ? ' fuerte' : ''}`).attr('x', m.l - 8).attr('y', yy + y.bandwidth() / 2).attr('dy', '0.35em').attr('text-anchor', 'end').text(nombre(d.p));
    svg.append('text').attr('class', 'rotulo').attr('x', x(Math.max(0, d3.max(d.v.filter((v) => v != null)))) + 5).attr('y', yy + y.bandwidth() / 2).attr('dy', '0.35em').text(txtV(d));
    svg.append('rect').attr('x', 0).attr('width', W).attr('y', yy).attr('height', y.bandwidth()).attr('fill', 'transparent').style('cursor', 'pointer')
      .on('mousemove', (e) => tip(`<b>${nombre(d.p)}</b> · ${E.a}${ids.map((mid, k) => `<br>${etqMet(mid)}: <span class="t-num">${d.v[k] != null ? fmt(d.v[k]) : '—'}</span> ${u}`).join('')}`, e)).on('mouseleave', () => tip(null)).on('click', () => alternar(d.p.iso3));
  });
}
// cortes de color en los cuantiles, redondeados (cuantos: número de cortes); sirve para lo positivo y para lo negativo
function clasesColor(vs, pal, cuantos) {
  if (!vs.length) return null;
  const cortes = [...new Set(d3.range(1, cuantos + 1).map((k) => +d3.quantileSorted(vs, k / (cuantos + 1)).toPrecision(2)))].filter((c) => c > vs[0]);
  const cols = pal.slice(pal.length - cortes.length - 1);
  return { esc: d3.scaleThreshold().domain(cortes).range(cols), cortes, cols };
}
async function respMapa(filasR, u, cf, c) {
  // con la cuota solo como rango (todos los gases), el mapa va en círculos: no hay una cifra de cuota que colorear
  const modo = E.pc ? 'hab' : cf.soloRango ? 'circulos' : E.rmap;
  const dat = new Map(filasR.map((r) => [r.p.iso3, { r, d: r.d, v: r.v[0], cuota: r.d.cuota, rank: r.d.rank }]));
  const valor = (o) => (modo === 'cuota' ? o.cuota : o.v);
  const uVal = modo === 'cuota' ? (c?.credito ? t('cuota de los excesos (rojo) o de los créditos (azul), %', 'share of excesses (red) or of credits (blue), %') : t('cuota del total mundial, %', 'share of the world total, %')) : u;
  let colorF = (iso) => (dat.has(iso) ? '#f3efe6' : SIN), leyHtml = '';
  if (modo !== 'circulos') {
    const vs = [...dat.values()].map(valor).filter((v) => v != null && v !== 0);
    const P = clasesColor(vs.filter((v) => v > 0).sort(d3.ascending), PAL_SEQ, 5);
    const N = clasesColor(vs.filter((v) => v < 0).map((v) => -v).sort(d3.ascending), PAL_NEG, 3);
    colorF = (iso) => { const o = dat.get(iso), v = o ? valor(o) : null; return v == null || v === 0 ? SIN : v > 0 ? P.esc(v) : N.esc(-v); };
    const etq = (K, i, s) => (!K.cortes.length ? (s ? '< 0' : '> 0') : i === 0 ? (s ? `${s}${fmt(K.cortes[0])} – 0` : `< ${fmt(K.cortes[0])}`) : i === K.cols.length - 1 ? `${s ? '≤ ' + s : '≥ '}${fmt(K.cortes[i - 1])}` : `${s}${fmt(s ? K.cortes[i] : K.cortes[i - 1])} – ${s}${fmt(s ? K.cortes[i - 1] : K.cortes[i])}`);
    leyHtml = `<span>${uVal}:</span>`
      + (N ? N.cols.map((col, i) => `<span><i class="cuad" style="background:${col}"></i>${etq(N, i, '−')}</span>`).reverse().join('') : '')
      + (P ? P.cols.map((col, i) => `<span><i class="cuad" style="background:${col}"></i>${etq(P, i, '')}</span>`).join('') : '');
  } else if (cf.neg) leyHtml = `<span><i class="cuad" style="background:#ee5a24;opacity:.6"></i>${t('positivo', 'positive')}</span><span><i class="cuad" style="background:${NEG_COL};opacity:.6"></i>${negNom(c)}</span>`;
  const plot = armar('', `<div class="leyenda ley-centro">${leyHtml}<span><i class="cuad" style="background:${SIN}"></i>${t('sin cifra', 'no figure')}</span><span><i class="cuad marco"></i>${t('países elegidos', 'chosen countries')}</span></div>`);
  plot.innerHTML = '<div class="r-split"><div class="r-mapa"></div><div class="r-rank"></div></div>';
  const tipR = (iso) => { const o = dat.get(iso); return o ? `<b>${nombre(o.r.p)}</b> · ${E.a}<br><span class="t-num">${fmt(o.v)}</span> ${u}${rangoV(o.d)}${o.v < 0 ? ` <span class="t-gris">${negNom(c)}</span>` : ''}${modo !== 'hab' && (o.cuota != null || o.d.cb != null) ? `<br>${t('cuota', 'share')}: <span class="t-num">${cuotaTxt(o.d, c, 2)}</span>` : ''}<br>${t('puesto', 'rank')} ${o.rank} ${t('de', 'of')} ${dat.size}` : `<b>${nombre(porIso.get(iso))}</b><br>${t('Sin cifra con este método ese año.', 'No figure with this method that year.')}`; };
  const caja = plot.querySelector('.r-mapa');
  const rMax = Math.max(18, Math.min(caja.clientWidth * 0.08, caja.clientHeight * 0.1));
  const M = await mapa(caja, { color: colorF, tipF: tipR, abajo: modo === 'circulos' ? Math.round(rMax * 1.6) : 0 });
  if (modo === 'circulos') {
    // área por el valor absoluto; lo negativo, en azul
    const max = d3.max(filasR, (d) => Math.abs(d.v[0]));
    const rad = d3.scaleSqrt().domain([0, max]).range([0, rMax]);
    const cen = new Map(M.fc.features.filter((f) => f.iso3 && dat.has(f.iso3)).map((f) => [f.iso3, centro(M.path, f)]));
    const circ = filasR.filter((d) => cen.has(d.p.iso3)).sort((a, b) => Math.abs(b.v[0]) - Math.abs(a.v[0]));
    const neg = (d) => d.v[0] < 0;
    M.svg.append('g').selectAll('circle').data(circ).join('circle').attr('cx', (d) => cen.get(d.p.iso3)[0]).attr('cy', (d) => cen.get(d.p.iso3)[1]).attr('r', (d) => Math.max(1.5, rad(Math.abs(d.v[0]))))
      .attr('fill', (d) => (neg(d) ? NEG_COL : '#ee5a24')).attr('fill-opacity', 0.55).attr('stroke', (d) => (E.p.includes(d.p.iso3) ? '#15181e' : neg(d) ? '#17345a' : '#c4421a')).attr('stroke-width', (d) => (E.p.includes(d.p.iso3) ? 2.4 : 1)).style('cursor', 'pointer')
      .on('mousemove', (e, d) => tip(tipR(d.p.iso3), e)).on('mouseleave', () => tip(null)).on('click', (e, d) => alternar(d.p.iso3));
    // leyenda de círculos, abajo a la izquierda
    const refs = [max, max / 4, max / 20].map((v) => +v.toPrecision(1)).filter((v, i, a) => v > 0 && a.indexOf(v) === i);
    const cx = rMax + 8, base = M.H - 6;
    const gl = M.svg.append('g').attr('pointer-events', 'none');
    refs.forEach((v) => {
      gl.append('circle').attr('cx', cx).attr('cy', base - rad(v)).attr('r', rad(v)).attr('fill', 'none').attr('stroke', '#646a73');
      gl.append('line').attr('x1', cx).attr('x2', cx + rMax + 10).attr('y1', base - 2 * rad(v)).attr('y2', base - 2 * rad(v)).attr('stroke', '#646a73').attr('stroke-dasharray', '2 2');
      gl.append('text').attr('class', 'rotulo').attr('x', cx + rMax + 14).attr('y', base - 2 * rad(v)).attr('dy', '0.35em').text(`${fmt(v)} ${u}`);
    });
  }
  rankingSvg(plot.querySelector('.r-rank'), filasR, dat, u, modo, c);
}
// ranking: número, país y cifra en una línea; debajo, una barra fina proporcional desde el cero (cabe en una columna estrecha)
function rankingSvg(cont, filasR, dat, u, modo, c) {
  const { svg, W, H } = svgEn(cont);
  const rowH = Math.round(F.fe * 1.95), top0 = Math.round(F.fl * 2.1);
  const n = Math.max(3, Math.min(filasR.length, Math.floor((H - top0) / rowH)));
  const filas = filasR.slice(0, n);
  const conCuota = (d) => modo !== 'hab' && (d.d.cuota != null || d.d.cb != null);
  const txtV = (d) => (conCuota(d) ? `${fmt(d.v[0])} · ${cuotaTxt(d.d, null, 1, false)}` : fmt(d.v[0]));
  const wNum = anchoTxt(`${n}`, F.fe), x0 = wNum + 7;
  const lo = Math.min(0, d3.min(filas, (d) => d.v[0])), hi = Math.max(0, d3.max(filas, (d) => d.v[0]));
  const x = d3.scaleLinear([lo, hi || 1], [x0, W - 2]);
  svg.append('text').attr('class', 'rotulo fuerte').attr('x', 0).attr('y', F.fl).text(recorta(`${t('Ranking', 'Ranking')} · ${u}${modo !== 'hab' ? (c?.credito ? t(' · % de los excesos', ' · % of excesses') : t(' · % del total', ' · % of total')) : ''}`, F.fe, W - 4, 'txt', 700));
  filas.forEach((d, k) => {
    const yy = top0 + k * rowH, sel = E.p.includes(d.p.iso3), yt = yy + rowH * 0.42, v = d.v[0];
    const wVal = anchoTxt(txtV(d), F.fe) + 4;
    const g = svg.append('g').style('cursor', 'pointer').on('click', () => alternar(d.p.iso3))
      .on('mousemove', (e) => tip(`<b>${nombre(d.p)}</b><br><span class="t-num">${fmt(v)}</span> ${u}${rangoV(d.d)}${conCuota(d) ? ` · ${cuotaTxt(d.d, c, 2)}` : ''}<br>${t('puesto', 'rank')} ${k + 1}`, e)).on('mouseleave', () => tip(null));
    g.append('rect').attr('x', 0).attr('y', yy).attr('width', W).attr('height', rowH).attr('fill', sel ? '#fcdccd' : 'transparent');
    g.append('text').attr('class', 'rotulo gris num').attr('x', wNum).attr('y', yt).attr('dy', '0.35em').attr('text-anchor', 'end').text(k + 1);
    g.append('text').attr('class', `rotulo${sel ? ' fuerte' : ''}`).attr('x', x0).attr('y', yt).attr('dy', '0.35em').text(recorta(nombre(d.p), F.fe, Math.max(30, W - x0 - wVal - 8)));
    g.append('text').attr('class', 'rotulo num').attr('x', W - 2).attr('y', yt).attr('dy', '0.35em').attr('text-anchor', 'end').text(txtV(d));
    g.append('rect').attr('x', Math.min(x(0), x(v))).attr('y', yy + rowH * 0.8).attr('width', Math.max(1.5, Math.abs(x(v) - x(0)))).attr('height', Math.max(3, rowH * 0.14)).attr('fill', v < 0 ? NEG_COL : '#ee5a24');
  });
  if (lo < 0) svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', top0).attr('y2', top0 + filas.length * rowH).attr('stroke', '#15181e').attr('stroke-width', 1).attr('pointer-events', 'none');
}

// ───────── 5b responsabilidad: todos los criterios ─────────
// Juan, 2-dic-2026: «que haya opción de mostrar en cada país todas las cantidades emitidas y en porcentajes por criterio o
// con todos los criterios». Para el año y los gases elegidos, una medida por punto (lo extraído, que solo es CO2 fósil, va
// siempre), cada una con las reglas elegidas (o, si no las tiene, las suyas), su cifra tal cual de la base y su cuota.
// Países: los elegidos, o los diez primeros con la medida elegida, que además los ordena. Porcentajes: puntos tipo
// Cleveland, una fila por país, un carril por grupo de medidas, color y forma por medida; la parte justa en sí no va como
// punto (su cuota es casi la de población), solo en la tabla y en la ficha. Cantidades: tabla con la unidad de cada medida
// en su columna; las barras de cada columna van a su escala y no se comparan entre columnas (Mt frente a grados).
async function respTodos() {
  const hueSel = E.hue === 'las_dos' ? 'huecos_estimados' : E.hue, modo = E.pc ? 'cant' : E.rtod;
  const todos = MED_ORD.map((me) => me.crits.get(E.gas) || (!me.gases.length ? [...me.crits.values()][0] : null)).filter(Boolean);
  const crits = todos.map((c) => ({ c, mid: metodoDe(c.k, hueSel) })).filter((o) => o.mid && MET_ID.has(o.mid));
  const sinHab = todos.filter((c) => !metodoDe(c.k, hueSel));
  await Promise.all(crits.map((o) => resp(o.mid)));
  titulo(`${t('¿Cuánto pesa cada país según el criterio?', 'How much does each country weigh by criterion?')} <b>${E.a}</b> <span class="formula-t">${GAS_NOM[E.gas]}</span>`);
  crits.forEach((o) => { o.m = MET_ID.get(o.mid); o.u = o.m.unidad || ''; o.cf = cifrasResp(o.mid, E.a); });
  const ok = crits.filter((o) => o.cf);
  if (!ok.length) { CSV = []; return vacio(t('Ninguna medida con cifras', 'No measure with figures'), E.pc ? t('Quita «por habitante» para ver los totales.', 'Untick «per person» to see the totals.') : ''); }
  const puntos = ok.filter((o) => !o.c.m.tabla);
  const vistosO = modo === 'pct' ? puntos : ok;
  const oSel = vistosO.find((o) => o.c.k === E.cri) || vistosO[0] || ok[0];
  const elegidos = E.p.length ? E.p : oSel.cf.filas.slice(0, 10).map((d) => d.p.iso3);
  const orden = (iso) => oSel.cf.dat.get(iso)?.v ?? -Infinity;
  const paises = [...elegidos].sort((a, b) => { const x = orden(a), y = orden(b); return x === y ? 0 : y > x ? 1 : -1; }).map((i) => porIso.get(i)).filter(Boolean);
  CSV = paises.flatMap((p) => ok.map((o) => {
    const d = o.cf.dat.get(p.iso3);
    return { pais: p.es, iso3: p.iso3, anio: E.a, criterio: o.c.nom, metodo: o.mid, valor: d?.v ?? null, unidad: o.u, cuota_pct: d?.cuota ?? null, cuota_de: d?.cuota != null || d?.cb != null ? (o.cf.propia ? 'visor' : 'base') : '', puesto: d?.rank ?? null, paises_con_cifra: o.cf.n,
      ...(o.cf.rango ? { valor_bajo: d?.vb ?? null, valor_alto: d?.va ?? null, cuota_baja_pct: d?.cb ?? null, cuota_alta_pct: d?.ca ?? null } : {}) };
  }));
  if (!paises.length) return vacio(t('Ningún país con cifra con la medida elegida ese año', 'No country with a figure by the chosen measure that year'), t('Prueba otro año o elige países.', 'Try another year or choose countries.'));
  const desplaza = modo === 'pct' ? respPuntos(paises, puntos, oSel) : respTabla(paises, ok, oSel);
  // lectura: quién va delante con la medida elegida y qué cuota cambia más de una medida a otra
  const p1 = paises[0], d1 = oSel.cf.dat.get(p1.iso3), grupoTxt = E.p.length ? t('los elegidos', 'the chosen countries') : t('los diez primeros', 'the top ten');
  const l1 = !d1 ? '' : modo === 'pct' && (d1.cuota != null || d1.cb != null)
    ? t(`Con «${oSel.c.m.nom}», ${nombre(p1)} va delante de ${grupoTxt} en ${E.a}: ${cuotaTxt(d1, oSel.c, 1, false)} (puesto ${d1.rank} de ${oSel.cf.n}).`, `By «${oSel.c.m.nom}», ${nombre(p1)} leads ${grupoTxt} in ${E.a}: ${cuotaTxt(d1, oSel.c, 1, false)} (rank ${d1.rank} of ${oSel.cf.n}).`)
    : t(`Con «${oSel.c.m.nom}», ${nombre(p1)} va delante de ${grupoTxt} en ${E.a}: ${fmt(d1.v)} ${oSel.u} (puesto ${d1.rank} de ${oSel.cf.n}).`, `By «${oSel.c.m.nom}», ${nombre(p1)} leads ${grupoTxt} in ${E.a}: ${fmt(d1.v)} ${oSel.u} (rank ${d1.rank} of ${oSel.cf.n}).`);
  // la cuota que más cambia, solo entre cuotas centrales de lo emitido (sin la parte justa ni su exceso, que reparten otra cosa)
  let mas = null;
  paises.forEach((p) => {
    const l = ok.filter((o) => !o.c.credito && !o.c.m.tabla).map((o) => [o, o.cf.dat.get(p.iso3)?.cuota]).filter(([, q]) => q != null && q > 0); if (l.length < 2) return;
    const lo = d3.least(l, (d) => d[1]), hi = d3.greatest(l, (d) => d[1]);
    if (!mas || hi[1] - lo[1] > mas.dif) mas = { p, lo, hi, dif: hi[1] - lo[1] };
  });
  const l2 = mas && mas.dif > 0 ? t(`La cuota que más cambia de una medida a otra es la de ${nombre(mas.p)}: de ${fmt(mas.lo[1], 1)} % (${mas.lo[0].c.m.nom}) a ${fmt(mas.hi[1], 1)} % (${mas.hi[0].c.m.nom}).`, `The share that changes most across measures is ${nombre(mas.p)}'s: from ${fmt(mas.lo[1], 1)} % (${mas.lo[0].c.m.nom}) to ${fmt(mas.hi[1], 1)} % (${mas.hi[0].c.m.nom}).`) : '';
  const vistosC = vistosO.map((o) => o.c);
  // medidas sin las reglas elegidas, agrupadas por las que usan
  const exc = d3.groups(vistosO.filter((o) => String(o.m.inicio) !== E.ini || (o.m.huecos ?? null) !== hueSel), (o) => `${o.m.inicio}|${o.m.huecos ?? ''}`);
  const excTxt = exc.length ? `${t('Con sus propias reglas, porque no tienen las elegidas', 'With their own rules, as they lack the chosen ones')}: ${exc.map(([, l]) => `${nombresCrit(l.map((o) => o.c), vistosC)} (${t('desde', 'from')} ${l[0].m.inicio}${NOM_REGLA[l[0].m.huecos] ? `, ${NOM_REGLA[l[0].m.huecos].toLowerCase()}` : ''})`).join('; ')}. ` : '';
  const vacios = vistosO.filter((o) => !o.cf.n), conNeg = vistosO.filter((o) => paises.some((p) => (o.cf.dat.get(p.iso3)?.v ?? 0) < 0));
  leer(`<p>${l1} ${l2}</p>`
    + `<p>${t('Gases', 'Gases')}: ${GAS_NOM[E.gas]}${ok.some((o) => !o.c.m.gases.length) ? t(' (lo extraído, siempre CO2 fósil)', ' (extraction, always fossil CO2)') : ''}. ${t('Reglas elegidas', 'Chosen rules')}: ${t('desde', 'from')} ${E.ini}, ${(NOM_REGLA[hueSel] || '').toLowerCase()}, ${E.pc ? t('por habitante', 'per person') : t('total del país', 'country total')}. ${btnTxt('resp:met', t('¿Qué mide la medida elegida?', 'What does the chosen measure measure?'))}</p>`
    + (oSel.c.k !== E.cri ? `<p>${MEDS.get(E.rmed)?.tabla && modo === 'pct' ? t(`La parte justa no va como punto (su cuota es casi la de población): ordena «${oSel.c.m.nom}». Está en «cantidades» y en la ficha de cada país.`, `The fair share is not drawn as a point (its share is close to the population share): «${oSel.c.m.nom}» sorts instead. It is in «amounts» and in each country card.`) : t(`La medida elegida no se da ${E.pc ? 'por habitante' : 'con estos gases'}: ordena «${oSel.c.m.nom}».`, `The chosen measure is not given ${E.pc ? 'per person' : 'for these gases'}: «${oSel.c.m.nom}» sorts instead.`)}</p>` : '')
    + (desplaza ? `<p>${t(`No caben todos: desplaza la gráfica hacia abajo para ver los ${paises.length} países.`, `They do not all fit: scroll the chart down to see all ${paises.length} countries.`)}</p>` : '')
    + (vacios.length || sinHab.length ? `<p>${vacios.length ? t(`Sin cifras en ${E.a}: ${nombresCrit(vacios.map((o) => o.c), vistosC)}. `, `No figures in ${E.a}: ${nombresCrit(vacios.map((o) => o.c), vistosC)}. `) : ''}${sinHab.length ? t(`No se dan por habitante: ${nombresCrit(sinHab, todos)}.`, `Not given per person: ${nombresCrit(sinHab, todos)}.`) : ''}</p>` : ''),
    t('Cifras leídas tal cual de la tabla de métodos de la base (versión provisional). Fronteras de hoy. ', 'Figures read as published in the dataset method table (provisional version). Present-day borders. ')
    + `${notaCuota(vistosO)} `
    + (vistosO.some((o) => o.cf.propia) ? t('Lo único que calcula el visor son las cuotas que no da la base, los puestos y el orden. ', 'The viewer only computes the shares the dataset does not give, the ranks and the order. ') : t('El visor solo ordena y numera los puestos. ', 'The viewer only sorts and numbers the ranks. '))
    + (modo === 'cant' ? t('Cada medida va en su unidad: las cifras no se suman ni se comparan entre columnas. ', 'Each measure is in its own unit: figures are not added or compared across columns. ') : '')
    + (conNeg.length ? t('Lo negativo, a la izquierda del cero y en azul. ', 'Negatives to the left of zero, in blue. ') : '')
    + (vistosO.some((o) => o.cf.rango) ? t(`Los rangos de la base (por el metano) ${modo === 'pct' ? 'se dibujan como una raya entre la cuota baja y la alta' : 'van debajo de la cifra'}, y están en la ficha y en el CSV. `, `The dataset ranges (because of methane) ${modo === 'pct' ? 'are drawn as a bar between the low and high shares' : 'are shown below the figure'}, and are in the card and the CSV. `) : '')
    + excTxt
    + t('Qué regla usar para los años sin cifra está por decidir.', 'Which rule to use for years without a figure is still to be decided.'));
}
// leyenda de los porcentajes: una entrada por medida, con su forma y su color
function leyendaTodos(crits, oSel, hayCred, hayNeg) {
  return `<div class="leyenda r-ley"><div class="r-ley-fila">${crits.map((o) => `<span${o === oSel ? ' class="r-ley-sel"' : ''}>${simbSvg(o.c)}${o.c.m.ley}</span>`).join('')}</div>`
    + `<div class="r-ley-fila r-ley-nota"><span>${t('Grande y con borde: la medida elegida, que ordena los países.', 'Large with outline: the chosen measure, which sorts the countries.')}</span>`
    + (hayCred ? `<span>${simbSvg(crits.find((o) => o.c.credito).c, NEG_COL)}${t('en azul y a la izquierda del cero: crédito (emitió menos que su parte justa)', 'in blue, left of zero: credit (emitted less than its fair share)')}</span>` : hayNeg ? `<span><i class="cuad" style="background:#d6e7f8"></i>${t('negativo', 'negative')}</span>` : '')
    + `</div></div>`;
}
function respPuntos(paises, crits, oSel) {
  // un carril por familia (acumulado y calentamiento por CO2 fósil dan la misma cuota: en un carril se taparían)
  const grs = [...new Set(crits.map((o) => o.c.fam))], nF = grs.length;
  const cuotaDe = (o, p) => o.cf.dat.get(p.iso3);
  const hayCred = crits.some((o) => o.c.credito && paises.some((p) => (cuotaDe(o, p)?.v ?? 0) < 0));
  const hayNeg = crits.some((o) => paises.some((p) => (cuotaDe(o, p)?.v ?? 0) < 0));
  const plot = armar('', leyendaTodos(crits, oSel, hayCred, hayNeg));
  const muchas = nF > 3, lane = Math.round(F.fe * (muchas ? 0.82 : 1.05));
  const rowMin = Math.round(F.fe * (muchas ? 0.6 : 0.9) + lane * nF), rowMax = Math.round(rowMin * 1.8);
  const m = { t: Math.round(F.fe * 2.2), b: 6, r: Math.round(F.fe * 1.6) };
  const disp = plot.clientHeight - m.t - m.b;
  // alto: el que piden las filas. En el teléfono la página baja; en pantalla grande, si no caben, la gráfica se desplaza
  const vis = paises, row = ESTRECHA.matches ? rowMin + 4 : Math.max(rowMin, Math.min(rowMax, Math.floor(disp / paises.length)));
  const hTodo = m.t + m.b + vis.length * row, cabe = ESTRECHA.matches || hTodo <= disp + m.t + m.b;
  plot.style.flex = 'none'; plot.style.height = `${cabe ? hTodo : disp + m.t + m.b}px`; plot.style.overflowY = cabe ? '' : 'auto';
  // la caja se ciñe a las filas: sin hueco en blanco debajo cuando hay pocos países (Juan, 2-dic: «ajustar a pantalla siempre»)
  if (cabe && !ESTRECHA.matches) GRAF.style.height = 'auto';
  const W = Math.max(240, plot.clientWidth);
  const svg = d3.select(plot).append('svg').attr('viewBox', `0 0 ${W} ${hTodo}`).attr('width', W).attr('height', hTodo);
  m.l = Math.ceil(Math.min(W * 0.36, d3.max(vis, (p) => anchoTxt(nombre(p), F.fe, 'txt', 500)) + 12));
  const hRows = vis.length * row;
  const cuotas = vis.flatMap((p) => crits.flatMap((o) => { const d = cuotaDe(o, p); return d ? [d.cuota, d.cb, d.ca].filter((x) => x != null) : []; }));
  if (!cuotas.length) { svg.append('text').attr('class', 'rotulo-slab').attr('x', W / 2).attr('y', m.t + hRows / 2).attr('text-anchor', 'middle').text(t('Sin cuota con estas medidas ese año', 'No share by these measures that year')); return !cabe; }
  const x = d3.scaleLinear().domain([Math.min(0, d3.min(cuotas)), Math.max(0, d3.max(cuotas))]).nice().range([m.l, W - m.r]);
  vis.forEach((p, i) => { if (i % 2) svg.append('rect').attr('x', 0).attr('y', m.t + i * row).attr('width', W).attr('height', row).attr('fill', '#f6f3ec'); });
  if (x.domain()[0] < 0) {
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', x(0) - m.l).attr('height', hRows).attr('fill', '#d6e7f8').attr('opacity', 0.6);
    if (x(0) - m.l > anchoTxt(t('crédito', 'credit'), F.fe) + 8) svg.append('text').attr('class', 'rotulo gris').attr('x', x(0) - 4).attr('y', m.t + hRows - 5).attr('text-anchor', 'end').text(hayCred ? t('crédito', 'credit') : t('negativo', 'negative'));
  }
  // eje de cuotas: siempre los dos extremos (redondos, por .nice) y el cero; fuera las marcas que los pisarían
  const [d0, d1] = x.domain(), lw = anchoTxt(`${fmt(d0)} %`, F.fe) + F.fe;
  const lejos = (v) => x(v) - x(d0) >= lw && x(d1) - x(v) >= lw;
  const medio = marcas(x, false, W - m.l - m.r, true).vals.filter((v) => v > d0 && v < d1 && lejos(v));
  if (d0 < 0 && !medio.includes(0) && lejos(0)) medio.push(0);
  const mx = { vals: [d0, ...medio.sort(d3.ascending), d1] };
  svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(0,${m.t})`).call(d3.axisTop(x).tickValues(mx.vals).tickSize(-hRows).tickFormat(''));
  svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${m.t})`).call(d3.axisTop(x).tickValues(mx.vals).tickFormat((v) => `${fmt(v)} %`).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
  svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', m.t).attr('y2', m.t + hRows).attr('stroke', '#15181e').attr('stroke-width', 1.2);
  const area = (F.fe * (muchas ? 0.38 : 0.42)) ** 2 * Math.PI, areaSel = area * 2.2;
  vis.forEach((p, i) => {
    const y0 = m.t + i * row, cy = y0 + row / 2;
    svg.append('text').attr('class', 'rotulo').attr('x', m.l - 8).attr('y', cy).attr('dy', '0.35em').attr('text-anchor', 'end').text(recorta(nombre(p), F.fe, m.l - 12));
    grs.forEach((g, gi) => {
      const yy = cy + (gi - (nF - 1) / 2) * lane;
      const ds = crits.filter((o) => o.c.fam === g).map((o) => ({ o, d: cuotaDe(o, p) })).filter((e) => e.d && (e.d.cuota != null || (e.d.cb != null && e.d.ca != null)));
      const pos = (d) => (d.cuota != null ? [d.cuota] : [d.cb, d.ca]);
      // raya de la familia, de la menor a la mayor de sus cuotas; rango de la base, raya gruesa del color de la medida
      if (ds.length > 1) { const xs = ds.flatMap((e) => pos(e.d)); svg.append('line').attr('x1', x(d3.min(xs))).attr('x2', x(d3.max(xs))).attr('y1', yy).attr('y2', yy).attr('stroke', '#bdb7aa').attr('stroke-width', 1.5); }
      ds.forEach(({ o, d }) => {
        if (d.cb == null || d.ca == null) return;
        const col = d.v < 0 && o.c.credito ? o.c.m.neg : o.c.col;
        svg.append('line').attr('x1', x(d.cb)).attr('x2', x(d.ca)).attr('y1', yy).attr('y2', yy).attr('stroke', col).attr('stroke-width', Math.max(3, F.fe * 0.34)).attr('stroke-linecap', 'round').attr('opacity', d.cuota != null ? 0.4 : 0.85);
      });
      // la elegida, debajo: lo que coincide con ella se sigue viendo encima
      ds.sort((a, b) => (b.o === oSel) - (a.o === oSel)).forEach(({ o, d }) => {
        const col = d.v < 0 && o.c.credito ? o.c.m.neg : o.c.col;
        // sin cuota central (todos los gases), la forma en los dos extremos del rango de la base
        pos(d).forEach((q) => {
          const gq = svg.append('g').attr('transform', `translate(${x(q)},${yy})`);
          if (o === oSel) gq.append('path').attr('d', d3.symbol(o.c.simb, areaSel * 2)()).attr('fill', '#fff').attr('stroke', '#15181e').attr('stroke-width', 1.5);
          gq.append('path').attr('d', d3.symbol(o.c.simb, (o === oSel ? areaSel : area) * (d.cuota != null ? 1 : 0.7))()).attr('fill', col).attr('stroke', '#fff').attr('stroke-width', 0.8);
        });
      });
    });
    svg.append('rect').attr('x', 0).attr('y', y0).attr('width', W).attr('height', row).attr('fill', 'transparent').style('cursor', 'pointer')
      .on('mousemove', (e) => tip(fichaTip(p, crits, oSel), e)).on('mouseleave', () => tip(null)).on('click', () => fichaPais(p, crits));
  });
  return !cabe;
}
function respTabla(paises, crits, oSel) {
  const negs = crits.filter((o) => paises.some((p) => (o.cf.dat.get(p.iso3)?.v ?? 0) < 0)).map((o) => o.c);
  const plot = armar('', `<div class="leyenda"><span>${t('Cada columna, en la unidad de su medida; las barras van a la escala de su columna y no se comparan entre columnas.', 'Each column in its measure\'s unit; bars are scaled within their column and are not comparable across columns.')}${ESTRECHA.matches && crits.length > 2 ? ` ${t('Desliza la tabla de lado para ver las demás medidas.', 'Swipe the table sideways to see the other measures.')}` : ''}</span>${negs.length ? `<span><i class="cuad" style="background:${NEG_COL}"></i>${[...new Set(negs.map(negNom))].join(' · ')}</span>` : ''}</div>`);
  const esc = crits.map((o) => { const vs = paises.map((p) => o.cf.dat.get(p.iso3)?.v).filter((v) => v != null); const lo = Math.min(0, d3.min(vs) ?? 0), hi = Math.max(0, d3.max(vs) ?? 0); return { lo, r: hi - lo || 1 }; });
  const barra = (o, j, v) => {
    const e = esc[j], z = (-e.lo / e.r) * 100, w = (Math.abs(v) / e.r) * 100;
    return `<span class="r-barra">${e.lo < 0 ? `<b style="left:${z.toFixed(2)}%"></b>` : ''}<i style="left:${(v < 0 ? z - w : z).toFixed(2)}%;width:${Math.max(0.8, w).toFixed(2)}%;background:${v < 0 ? (o.c.credito ? o.c.m.neg : NEG_COL) : o.c.col}"></i></span>`;
  };
  const grs = [...new Set(crits.map((o) => o.c.m.g))];
  const cab1 = grs.map((g) => `<th scope="colgroup" colspan="${crits.filter((o) => o.c.m.g === g).length}" class="r-th-fam">${GRUPOS_R.get(g)}</th>`).join('');
  const cab2 = crits.map((o) => `<th scope="col"${o === oSel ? ' class="r-sel"' : ''}><span class="r-th-cri">${simbSvg(o.c)}${o.c.corto}</span><span class="r-th-u">${o.u}</span></th>`).join('');
  const cuerpo = paises.map((p) => `<tr data-iso="${p.iso3}"><th scope="row">${nombre(p)}</th>${crits.map((o, j) => {
    const d = o.cf.dat.get(p.iso3);
    return `<td${o === oSel ? ' class="r-sel"' : ''}>${d ? `<span class="r-v">${fmt(d.v)}</span>${d.vb != null && d.va != null ? `<span class="r-rango">${fmt(d.vb)}–${fmt(d.va)}</span>` : ''}${barra(o, j, d.v)}` : '<span class="r-v r-sin">—</span>'}</td>`;
  }).join('')}</tr>`).join('');
  plot.innerHTML = `<div class="r-tabla-caja"><table class="r-tabla"><thead><tr><th scope="col" rowspan="2" class="r-th-pais">${t('País', 'Country')}</th>${cab1}</tr><tr>${cab2}</tr></thead><tbody>${cuerpo}</tbody></table></div>`;
  if (ESTRECHA.matches) plot.style.height = 'auto';
  plot.querySelectorAll('tbody tr').forEach((tr) => {
    const p = porIso.get(tr.dataset.iso);
    tr.addEventListener('mousemove', (e) => tip(fichaTip(p, crits, oSel), e));
    tr.addEventListener('mouseleave', () => tip(null));
    tr.addEventListener('click', () => fichaPais(p, crits));
  });
  return false;
}
// ficha de un país con todas las medidas (las de la tabla, con la parte justa): al pasar el ratón (corta) y al pulsar
// (ventana con la tabla entera)
function fichaTip(p, crits, oSel) {
  return `<b>${nombre(p)}</b> · ${E.a} · ${GAS_NOM[E.gas]}` + crits.map((o) => {
    const d = o.cf.dat.get(p.iso3), nom = o === oSel ? `<b>${o.c.m.nom}</b>` : o.c.m.nom;
    return `<br>${simbSvg(o.c, d && d.v < 0 && o.c.credito ? o.c.m.neg : o.c.col)} ${nom}: ${d ? `<span class="t-num">${fmt(d.v)}</span> ${o.u}${d.cuota != null || d.cb != null ? ` · <span class="t-num">${cuotaTxt(d, o.c, 1, false).replace(' %', '&nbsp;%')}</span>` : ''} · ${puesto(d.rank)}` : `<span class="t-gris">${t('sin cifra', 'no figure')}</span>`}`;
  }).join('') + `<br><span class="t-gris">${t('Pulsa para abrir la ficha.', 'Click to open the card.')}</span>`;
}
function fichaPais(p, crits) {
  const sel = E.p.includes(p.iso3);
  // la ficha lleva también la parte justa en sí, que no va como punto
  const todas = MED_ORD.map((me) => crits.find((o) => o.c.m === me) || null).filter(Boolean);
  const extra = MED_ORD.filter((me) => me.tabla && !todas.some((o) => o.c.m === me)).map((me) => {
    const c = me.crits.get(E.gas) || [...me.crits.values()][0], mid = c && metodoDe(c.k, E.hue === 'las_dos' ? 'huecos_estimados' : E.hue);
    return mid && R[mid] ? { c, mid, u: MET_ID.get(mid).unidad || '', cf: cifrasResp(mid, E.a) } : null;
  }).filter(Boolean);
  const filas = [...todas, ...extra].map((o) => {
    const d = o.cf.dat.get(p.iso3);
    return `<tr><td>${simbSvg(o.c, d && d.v < 0 && o.c.credito ? o.c.m.neg : o.c.col)} <b>${o.c.m.nom}</b><br><small>${etqMet(o.mid)}</small></td>`
      + `<td class="n">${d ? `${fmt(d.v)}<small class="r-u-in">${o.u}</small>${d.vb != null && d.va != null ? `<br><small>${fmt(d.vb)}–${fmt(d.va)}</small>` : ''}` : '—'}</td><td class="r-u">${o.u}</td>`
      + `<td class="n">${cuotaTxt(d, o.c, 2, false)}${d && d.cuota != null && d.cb != null && d.ca != null ? `<br><small>${cuotaTxt({ ...d, cuota: null }, o.c, 2)}</small>` : ''}${d ? `<small class="r-u-in">${t('puesto', 'rank')} ${d.rank} ${t('de', 'of')} ${o.cf.n}</small>` : ''}</td>`
      + `<td class="n r-p">${d ? `${d.rank} ${t('de', 'of')} ${o.cf.n}` : '—'}</td></tr>`;
  }).join('');
  ventana(`${nombre(p)} · ${E.a} · ${GAS_NOM[E.gas]}`, `<p>${t('Cada medida con su cifra tal cual de la base, en su unidad, su cuota y su puesto entre los países con cifra.', 'Each measure with its figure as published in the dataset, in its unit, its share and its rank among countries with a figure.')}</p>`
    + `<table class="che tabla-an v-tabla r-ficha"><thead><tr><th>${t('Medida', 'Measure')}</th><th>${t('Cifra', 'Figure')}</th><th class="r-u">${t('Unidad', 'Unit')}</th><th>${t('Cuota', 'Share')}</th><th class="r-p">${t('Puesto', 'Rank')}</th></tr></thead><tbody>${filas}</tbody></table>`
    + `<p class="nota">${notaCuota([...todas, ...extra])}${PREP.length ? ` ${t('Aún sin cifras', 'No figures yet')}: ${PREP.map((q) => q.nom).join(', ')}.` : ''}</p>`
    + `<p><button type="button" class="boton" id="r-seguir">${sel ? t('Dejar de seguir este país', 'Stop following this country') : t('Seguir este país en todos los análisis', 'Follow this country in every analysis')}</button></p>`);
  dlg.querySelector('#r-seguir')?.addEventListener('click', () => { dlg.close(); E.p = sel ? E.p.filter((i) => i !== p.iso3) : [...E.p, p.iso3]; montarOpciones(); dibujar(); });
}

// ───────── 5c responsabilidad: todas las estimaciones (listado) ─────────
// Juan, CHE-36 B (3-dic-2026): «una estimación de la responsabilidad histórica de cada país con múltiples criterios … que
// aparezcan como un listado de todas las estimaciones posibles». Una fila por estimación posible (js/che/resp_listado.js
// la saca de la tabla de métodos de la base), agrupadas por familia con la línea de la base; por país elegido, la cifra tal
// cual, la cuota que da la base y el puesto (el visor ordena las cifras de la base entre los países con cifra ese año). Se
// ordena por cualquier país: por su puesto y, al volver a pulsar, por su cuota. Lo que la base no da, en gris. La cuota que
// la base no da no se calcula aquí.
let ordenL = null, ordenNuevo = false;   // orden elegido en la cabecera ({ iso, k: 'puesto' | 'cuota' }); sin él, por familias
const escA = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
async function respListado() {
  const yo = turno, L = LISTADO;
  const paises = E.p.map((i) => porIso.get(i)).filter(Boolean);
  titulo(`${t('Todas las estimaciones', 'Every estimate')} <b>${E.a}</b> <span class="formula-t">${t(`${L.filas.length} posibles`, `${L.filas.length} possible`)}</span>`);
  if (!paises.length) { CSV = []; vacio(t('Elige uno o más países', 'Choose one or more countries'), t('Cada país elegido es una columna del listado.', 'Each chosen country is a column of the list.')); GRAF.style.height = 'auto'; return; }
  const conCifra = L.filas.filter((r) => r.estado === 'da');
  await Promise.all(conCifra.map((r) => resp(r.mid)));
  if (yo !== turno) return;
  const CF = new Map();
  conCifra.forEach((r) => {
    if (!R[r.mid] || CF.has(r.mid)) return;
    const cf = cifrasResp(r.mid, E.a);
    if (cf.propia) cf.filas.forEach((d) => { d.cuota = null; });
    CF.set(r.mid, cf);
  });
  // un método de la tabla cuyo fichero no llega cuenta como «la base aún no lo da»
  const est = (r) => (r.estado === 'da' ? (CF.has(r.mid) ? 'da' : 'falta') : r.estado);
  const dDe = (r, iso) => (est(r) === 'da' ? CF.get(r.mid).dat.get(iso) || null : null);
  if (ordenL && !E.p.includes(ordenL.iso)) ordenL = null;
  let filas = L.filas;
  if (ordenL) {
    // por puesto (el 1.º arriba) o por cuota (la mayor arriba); sin cifra de ese país y en gris, al final
    const { iso, k } = ordenL;
    const clave = (r) => {
      const d = dDe(r, iso); if (!d) return [est(r) === 'da' ? 2 : 3, 0];
      if (k === 'cuota') { const q = d.cuota ?? (d.cb != null && d.ca != null ? (d.cb + d.ca) / 2 : null); return q == null ? [1, d.rank] : [0, -q]; }
      return [0, d.rank];
    };
    filas = L.filas.map((r, i) => [r, clave(r), i]).sort((a, b) => a[1][0] - b[1][0] || a[1][1] - b[1][1] || a[2] - b[2]).map(([r]) => r);
  }
  const nCol = 2 + paises.length, plano = !!ordenL;
  // la estimación: nombre y gases en la primera línea; desde, total o por habitante y regla, en la segunda. Cuántos países
  // tienen cifra, junto a la unidad (es el mismo para todos los países de la fila)
  const nCon = (r) => (est(r) === 'da' ? t(`${CF.get(r.mid).n} con cifra`, `${CF.get(r.mid).n} with a figure`) : '');
  const descr = (r) => {
    const [gas, ...resto] = piezasFila(r), u = uL(r.u, r.m);
    return `<th scope="row" class="l-est">${plano ? `<span class="l-famtag">${r.famNom}</span>` : ''}<span class="l-nom" role="button" tabindex="0" data-k="${escA(r.k)}" title="${escA(r.m && r.estado === 'da' ? lineaDe(r.m) : '')}"><b>${r.nom}</b> · ${gas}</span>`
      + `<span class="l-tok">${resto.join(' · ')}${u ? `<span class="l-u-in"> · ${u}</span>` : ''}</span></th>`;
  };
  const celda = (r, p) => {
    const d = dDe(r, p.iso3); if (!d) return '<td class="l-sin">—</td>';
    const q = cuotaL(d);
    return `<td data-iso="${p.iso3}" data-k="${escA(r.k)}"${d.v < 0 ? ' class="l-neg"' : ''}><span class="l-v">${fmtL(d.v)}</span><span class="l-c">${q ? `${q} · ` : ''}${puesto(d.rank)}</span></td>`;
  };
  const fila = (r) => {
    const e = est(r);
    return e === 'da' ? `<tr class="l-fila">${descr(r)}<td class="l-u">${uL(r.u, r.m)}<small>${nCon(r)}</small></td>${paises.map((p) => celda(r, p)).join('')}</tr>`
      : `<tr class="l-fila l-gris">${descr(r)}<td class="l-u">${uL(r.u, r.m)}</td><td colspan="${paises.length}" class="l-falta">${estadoTxt(r, e)}</td></tr>`;
  };
  const cuenta = (fs) => {
    const n = fs.length, nDa = fs.filter((r) => est(r) === 'da').length, nNo = fs.filter((r) => est(r) === 'no_aplica').length, nF = n - nDa - nNo;
    return t(`${n} estimaciones · ${nDa} con cifras de la base${nF ? ` · ${nF} aún no` : ''}${nNo ? ` · ${nNo} no aplican` : ''}`, `${n} estimates · ${nDa} with dataset figures${nF ? ` · ${nF} not yet` : ''}${nNo ? ` · ${nNo} not applicable` : ''}`);
  };
  const cabF = (F) => `<tr class="l-fam"><th colspan="${nCol}" scope="colgroup"><div class="l-fam-in"><b>${F.nom}</b><span class="l-cuenta">${cuenta(F.filas)}</span>${F.linea ? `<span class="l-linea">${F.linea}</span>` : ''}</div></th></tr>`;
  const cabS = (s) => `<tr class="l-sub"><th colspan="${nCol}"><div class="l-fam-in"><span class="l-linea">${s}</span></div></th></tr>`;
  let cuerpo = '';
  if (plano) cuerpo = filas.map(fila).join('');
  else L.familias.forEach((F) => {
    cuerpo += cabF(F);
    let s = -1;
    F.filas.forEach((r) => { if (F.subs.length && r.sub !== s) { s = r.sub; cuerpo += cabS(F.subs[s]); } cuerpo += fila(r); });
  });
  const thP = (p) => {
    const o = ordenL?.iso === p.iso3 ? ordenL.k : null;
    const ind = o === 'puesto' ? t('▲ puesto', '▲ rank') : o === 'cuota' ? t('▼ cuota', '▼ share') : t('cifra · cuota · puesto', 'figure · share · rank');
    return `<th scope="col" class="l-th-p${o ? ' l-ord' : ''}"${o ? ` aria-sort="${o === 'puesto' ? 'ascending' : 'descending'}"` : ''}><button type="button" data-ord="${p.iso3}" title="${t('Ordenar por este país: por su puesto y, otra vez, por su cuota', 'Sort by this country: by its rank and, again, by its share')}"><span>${nombre(p)}</span><small>${ind}</small></button></th>`;
  };
  const thead = `<thead><tr><th scope="col" class="l-th-est">${t('Estimación', 'Estimate')}<small>${t('criterio · gases; desde · total o por habitante · años sin cifra', 'criterion · gases; from · total or per person · years without a figure')}</small></th><th scope="col" class="l-th-u">${t('Unidad', 'Unit')}<small>${t('países con cifra', 'countries with a figure')}</small></th>${paises.map(thP).join('')}</tr></thead>`;
  const ley = `<div class="leyenda l-ley"><span>${t('En cada país, la cifra en la unidad de la fila y, debajo, la cuota del total mundial que da la base y el puesto entre los países con cifra.', 'For each country, the figure in the row\'s unit and, below, the share of the world total given by the dataset and the rank among countries with a figure.')}</span>${ordenL ? `<button type="button" class="an-info-txt" data-ord="_">${t('Volver al orden por familias', 'Back to the order by family')}</button>` : ''}</div>`;
  // al cambiar de año se queda donde estaba; al ordenar, vuelve arriba
  const viejo = G.querySelector('.l-caja'), sc = viejo && !ordenNuevo ? [viejo.scrollTop, viejo.scrollLeft] : [0, 0];
  ordenNuevo = false;
  const plot = armar('', ley);
  plot.innerHTML = `<div class="l-caja"><table class="l-tabla${plano ? ' l-plano' : ''}">${thead}<tbody>${cuerpo}</tbody></table></div>`;
  const caja = plot.querySelector('.l-caja'), tab = caja.querySelector('table');
  // la caja se ciñe a la tabla si es más corta que el sitio (sin hueco en blanco); si es más larga, se desplaza por dentro
  if (ESTRECHA.matches) plot.style.height = 'auto';
  else {
    const hT = tab.offsetHeight + (caja.scrollWidth > caja.clientWidth ? 18 : 2);
    if (hT < plot.clientHeight) { plot.style.flex = 'none'; plot.style.height = `${hT}px`; GRAF.style.height = 'auto'; }
  }
  caja.scrollTop = sc[0]; caja.scrollLeft = sc[1];
  const porK = new Map(L.filas.map((r) => [r.k, r]));
  G.querySelectorAll('[data-ord]').forEach((b) => b.addEventListener('click', () => {
    const iso = b.dataset.ord;
    ordenL = iso === '_' ? null : ordenL?.iso !== iso ? { iso, k: 'puesto' } : ordenL.k === 'puesto' ? { iso, k: 'cuota' } : null;
    ordenNuevo = true; tip(null); dibujar(true);
  }));
  caja.addEventListener('click', (e) => { const b = e.target.closest('.l-nom'); if (b) ventanaFila(porK.get(b.dataset.k), paises, CF, est); });
  caja.addEventListener('keydown', (e) => { const b = e.target.closest('.l-nom'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ventanaFila(porK.get(b.dataset.k), paises, CF, est); } });
  caja.addEventListener('mousemove', (e) => {
    const td = e.target.closest('td[data-iso]'); if (!td) { tip(null); return; }
    const r = porK.get(td.dataset.k), p = porIso.get(td.dataset.iso), d = r && dDe(r, p.iso3); if (!d) { tip(null); return; }
    tip(`<b>${nombre(p)}</b> · ${E.a}<br>${etqMet(r.mid)}<br><span class="t-num">${fmtL(d.v)}</span> ${uL(r.u, r.m)}${d.vb != null && d.va != null ? ` <span class="t-gris">(${fmtL(d.vb)}–${fmtL(d.va)})</span>` : ''}${d.cuota != null || d.cb != null ? `<br>${t('cuota', 'share')}: <span class="t-num">${cuotaTxt(d, r, 2)}</span>` : ''}<br>${t('puesto', 'rank')} ${d.rank} ${t('de', 'of')} ${CF.get(r.mid).n}`, e);
  });
  caja.addEventListener('mouseleave', () => tip(null));
  // CSV: una fila por estimación y país, con lo que no da la base dicho en «estado»
  CSV = paises.flatMap((p) => L.filas.map((r) => {
    const e = est(r), d = dDe(r, p.iso3), cf = e === 'da' ? CF.get(r.mid) : null;
    return { familia: r.famNom, estimacion: r.nom, gases: r.gasNom, desde: +r.ini || r.ini, respecto_a: r.ref ?? '', total_o_por_habitante: HAB_L[r.hab], anios_sin_cifra: r.hue ? REGLA_L[r.hue] || r.hue : '', metodo: r.mid || (e === 'no_aplica' ? r.k : ''),
      estado: e === 'da' ? t('da la base', 'given by the dataset') : estadoTxt(r, e), unidad: uL(r.u, r.m), pais: p.es, iso3: p.iso3, anio: E.a,
      valor: d?.v ?? null, valor_bajo: d?.vb ?? null, valor_alto: d?.va ?? null, cuota_pct: d?.cuota ?? null, cuota_baja_pct: d?.cb ?? null, cuota_alta_pct: d?.ca ?? null, puesto: d?.rank ?? null, paises_con_cifra: cf ? cf.n : null };
  }));
  // lectura: entre qué puestos se mueve cada país según la estimación (los tres primeros elegidos); sin la parte justa en sí,
  // que es lo que le tocaría y no lo que ha emitido
  const vivas = L.filas.filter((r) => est(r) === 'da');
  const nNo = L.filas.filter((r) => est(r) === 'no_aplica').length, nFalta = L.filas.length - vivas.length - nNo;
  const lect = paises.slice(0, 3).map((p) => {
    const ds = vivas.filter((r) => !MEDS.get(r.mk)?.tabla).map((r) => [r, dDe(r, p.iso3)]).filter(([, d]) => d);
    if (!ds.length) return t(`${nombre(p)} no tiene cifra en ${E.a} con ninguna estimación.`, `${nombre(p)} has no figure in ${E.a} with any estimate.`);
    const lo = d3.least(ds, ([, d]) => d.rank), hi = d3.greatest(ds, ([, d]) => d.rank);
    return lo[1].rank === hi[1].rank ? t(`${nombre(p)}: puesto ${lo[1].rank} con todas las estimaciones que tiene.`, `${nombre(p)}: rank ${lo[1].rank} with every estimate it has.`)
      : t(`${nombre(p)} va del puesto ${lo[1].rank} (${etqMet(lo[0].mid)}) al ${hi[1].rank} (${etqMet(hi[0].mid)}), según la estimación.`, `${nombre(p)} ranges from rank ${lo[1].rank} (${etqMet(lo[0].mid)}) to ${hi[1].rank} (${etqMet(hi[0].mid)}), depending on the estimate.`);
  });
  const hayCred = vivas.some((r) => r.credito), hayRango = vivas.some((r) => CF.get(r.mid).rango);
  leer(`<p>${lect.join(' ')}</p>`
    + `<p>${t(`De las ${L.filas.length} estimaciones posibles, la base da ${vivas.length}`, `Of the ${L.filas.length} possible estimates, the dataset gives ${vivas.length}`)}${nFalta ? t(`; ${nFalta} aún no`, `; ${nFalta} not yet`) : ''}${nNo ? t(`; ${nNo} no aplican`, `; ${nNo} are not applicable`) : ''}. ${t('Pulsa el nombre de una estimación para leer qué mide.', 'Click an estimate\'s name to read what it measures.')}</p>`,
    t('Cifras leídas tal cual de la tabla de métodos de la base (versión provisional). Fronteras de hoy. ', 'Figures read as published in the dataset method table (provisional version). Present-day borders. ')
    + t('Cuota: la del total mundial que da la base; por habitante no hay cuota. ', 'Share: of the world total, as given by the dataset; per person there is no share. ')
    + (hayCred ? t('En el exceso, la base da la cuota sobre la suma de los excesos del mismo signo; en un crédito (exceso negativo) la da en positivo, como parte del total de créditos, y aquí lleva el signo del valor. ', 'For the excess, the dataset gives the share of the sum of excesses of the same sign; for a credit (negative excess) it gives it as a positive share of all credits, and here it takes the sign of the value. ') : '')
    + (hayRango ? t('En todos los gases el total mundial es un rango (por el metano): la cifra y la cuota con su rango salen al pasar el ratón y en el CSV. ', 'For all gases the world total is a range (because of methane): the figure and the share with their range are shown on hover and in the CSV. ') : '')
    + t('Puesto: lo único que calcula el visor; ordena de mayor a menor las cifras de la base entre los países con cifra ese año (cuántos son, junto a la unidad). No es una cifra de la base. ', 'Rank: the only thing the viewer computes; it sorts the dataset figures from highest to lowest among countries with a figure that year (how many, next to the unit). It is not a dataset figure. ')
    + t('Cada fila va en su unidad: las cifras no se suman ni se comparan entre filas. ', 'Each row is in its own unit: figures are not added or compared across rows. ')
    + t('En gris, lo que la base aún no da o lo que marca como no aplicable, con su motivo: el visor no lo calcula. Las estimaciones posibles son cada criterio de la base con los gases y los años de partida que usan al menos dos familias, total o por habitante, y sus reglas para los años sin cifra. ', 'Greyed out: what the dataset does not give yet, or marks as not applicable, with its reason; the viewer does not compute it. The possible estimates are each dataset criterion with the gases and starting years used by at least two families, total or per person, and its rules for years without a figure. ')
    + t('Qué regla usar para los años sin cifra está por decidir.', 'Which rule to use for years without a figure is still to be decided.'));
}
// una estimación, al pulsar su nombre: sus cifras en los países elegidos y el texto de la base
function ventanaFila(r, paises, CF, est) {
  if (!r) return;
  const e = est(r), m = r.m, txt = e === 'no_aplica' ? '' : textoDe(m), fu = fuenteDe(m), cf = e === 'da' ? CF.get(r.mid) : null;
  const filasP = cf ? paises.map((p) => {
    const d = cf.dat.get(p.iso3);
    return `<tr><td>${nombre(p)}</td><td class="n">${d ? `${fmtL(d.v)} <small>${uL(r.u, m)}</small>${d.vb != null && d.va != null ? `<br><small>${fmtL(d.vb)}–${fmtL(d.va)}</small>` : ''}` : '—'}</td><td class="n">${d ? cuotaTxt(d, r, 2) : '—'}</td><td class="n">${d ? `${d.rank} ${t('de', 'of')} ${cf.n}` : '—'}</td></tr>`;
  }).join('') : '';
  ventana(`${r.famNom} · ${r.nom}`, `<p class="v-lema"><b>${cf ? etqMet(r.mid) : piezasFila(r).join(' · ')}</b></p>`
    + (cf ? `<p>${piezasFila(r).join(' · ')} · ${E.a}</p><table class="che tabla-an v-tabla r-ficha"><thead><tr><th>${t('País', 'Country')}</th><th>${t('Cifra', 'Figure')}</th><th>${t('Cuota', 'Share')}</th><th>${t('Puesto', 'Rank')}</th></tr></thead><tbody>${filasP}</tbody></table>`
      : `<p>${mayus(estadoTxt(r, e))}.</p>${r.F?.linea ? `<p class="nota">${r.F.nom}: ${r.F.linea}</p>` : ''}`)
    + (txt ? `<section class="v-sec"><h3>${t('Qué mide (texto de la base)', 'What it measures (dataset text)')}</h3><p>${txt}</p></section>` : '')
    + (fu ? `<p class="nota">${t('Fuente', 'Source')}: ${fu}</p>` : ''));
}

// ───────── montar ─────────
const FN = { relaciones, intensidades, desacople, espacio, recesiones, factores, escenarios, responsabilidad };
// botones de ventana flotante dentro de la gráfica o de la lectura (la columna de opciones tiene los suyos)
document.querySelector('.an-lienzo').addEventListener('click', (e) => { const b = e.target.closest('[data-info]'); if (b) abrirInfo(b.dataset.info); });
// escenarios: sus opciones y sus palancas necesitan antes los datos (las tasas de referencia salen de ellos)
async function montar() { if (E.am === 'escenarios') await datosEsc(); montarOpciones(); montarMandos(); return dibujar(); }
let turno = 0;
async function dibujar(rapido) {
  const mio = ++turno;
  guardar();
  if (!rapido) G.innerHTML = `<p class="cargando">${t('Calculando…', 'Computing…')}</p>`;
  document.getElementById('leer').innerHTML = '';
  try { await FN[E.am](); } catch (err) { if (mio === turno) { console.error(err); vacio(t('No se pudo dibujar', 'Could not draw'), String(err.message || err)); } }
}
document.getElementById('csv').addEventListener('click', () => {
  if (!CSV.length) return;
  const cols = [...new Set(CSV.flatMap((r) => Object.keys(r)))];
  const txt = [`# CHE data · ${E.am} · ${new Date().toISOString().slice(0, 10)}`, '# Cifras provisionales: no publicar', cols.join(','), ...CSV.map((r) => cols.map((c) => (typeof r[c] === 'number' ? +r[c].toPrecision(6) : `"${String(r[c] ?? '').replace(/"/g, '""')}"`)).join(','))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv' })); a.download = `che_${E.am}.csv`; a.click();
});
document.getElementById('enlace').addEventListener('click', () => navigator.clipboard?.writeText(location.href));
await montar();
window.__che = { listo: true };
