import { cargar, t, fmt, nombre, desRLE, tip, geoMundo } from './comun.js';
import { avisosDe, primerAnio, tipAvisos, franjaAvisos, hayAviso, marcasAviso, DE } from './avisos.js';

const indice = await cargar('indice.json');
const porIso = new Map(indice.map((p) => [p.iso3, p]));
async function fuentes() { try { await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]); } catch {  } }

let sonda = null;
let F = { fe: 12, fl: 13 };
function medirLetra() {
  if (!sonda) {
    sonda = document.createElement('span');
    sonda.setAttribute('aria-hidden', 'true');
    sonda.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;pointer-events:none';
    document.body.append(sonda);
  }
  sonda.style.fontSize = 'var(--fs-eje)'; const fe = parseFloat(getComputedStyle(sonda).fontSize) || 12;
  sonda.style.fontSize = 'var(--fs-ley)'; const fl = parseFloat(getComputedStyle(sonda).fontSize) || 13;
  F = { fe, fl };
}
const FAM = { mono: '"IBM Plex Mono", ui-monospace, Consolas, monospace', txt: '"IBM Plex Sans", system-ui, "Segoe UI", sans-serif', slab: 'Rokkitt, Rockwell, Georgia, serif' };
const ctxTxt = document.createElement('canvas').getContext('2d');
function anchoTxt(s, px, fam = 'mono', peso = 400) {
  ctxTxt.font = `${peso} ${px}px ${FAM[fam]}`;
  const w = ctxTxt.measureText(String(s)).width;
  return fam === 'mono' ? Math.max(w, String(s).length * px * 0.6) : w;
}

const EST = 1, PARC = 2, MAL = 4, NADA = { v: null, e: 0 };
const P = {};
async function panel(sid) {
  if (!(sid in P)) {
    const p = await cargar(`panel/${sid}.json`).catch(() => null);
    P[sid] = p ? { p, idx: new Map(p.iso.map((i, k) => [i, k])), fl: p.f.map((r) => desRLE(r, p.y1 - p.y0 + 1)), tot: sid.startsWith('ene_total_') } : null;
  }
  return P[sid];
}
const cargarPaneles = (sids) => Promise.all([...new Set(sids.filter(Boolean))].map(panel));
function val(sid, iso, y) {
  const q = P[sid]; if (!q) return NADA;
  const k = q.idx.get(iso); if (k == null) return NADA;
  const j = y - q.p.y0; if (j < 0 || j >= q.p.v[k].length) return NADA;
  const v = q.p.v[k][j]; if (v == null) return NADA;
  const f = q.fl[k][j];
  if (q.tot) return { v, e: f === 1 ? PARC : 0 };
  if (sid === 'co2_extraccion_total') return { v, e: f === 2 ? PARC : f > 0 ? EST : 0 };
  return { v, e: f > 0 ? EST : 0 };
}

const FLUJOS = ['prod', 'imp', 'exp', 'cons', 'bunk'];
const TOT_FLUJOS = new Set((await cargar('codigos.json').catch(() => ({}))).ene_total_flujos || ['prod', 'imp', 'exp', 'cons']);
export const COMB = [['carbon', t('carbón', 'coal'), '#2a2a2a'], ['petroleo', t('petróleo', 'oil'), '#ee5a24'], ['gas', 'gas', '#4b92dc']];
const OTROS = ['otros', t('otros fósiles', 'other fossil'), '#9a948a'];
export const NOMC = { carbon: t('carbón', 'coal'), petroleo: t('petróleo', 'oil'), gas: 'gas', total: t('energía fósil', 'fossil energy') };
const CON_ART = { carbon: t('el carbón', 'coal'), petroleo: t('el petróleo', 'oil'), gas: t('el gas', 'gas'), total: t('la energía fósil', 'fossil energy') };
const NOMF = { prod: t('Extracción', 'Extraction'), imp: t('Importación', 'Imports'), exp: t('Exportación', 'Exports'), cons: t('Consumo aparente', 'Apparent consumption'), bunk: t('Búnkeres', 'Bunkers') };
const nomF = { prod: t('extracción', 'extraction'), imp: t('importación', 'imports'), exp: t('exportación', 'exports'), cons: t('consumo aparente', 'apparent consumption'), bunk: t('búnkeres', 'bunkers') };
const sidE = (c, f) => `ene_${c}_${f}`;
const combs = (E) => (E.comb === 'total' ? COMB : COMB.filter(([k]) => k === E.comb));
const panelesEne = (E) => (E.comb === 'total' ? [...COMB.flatMap(([c]) => FLUJOS.map((f) => sidE(c, f))), ...FLUJOS.filter((f) => TOT_FLUJOS.has(f)).map((f) => `ene_total_${f}`)] : FLUJOS.map((f) => sidE(E.comb, f)));
function flujoPJ(c, f, iso, y) {
  if (c !== 'total') return val(sidE(c, f), iso, y);
  const r = { ...val(`ene_total_${f}`, iso, y) };
  if (r.v != null) COMB.forEach(([k]) => { if (val(sidE(k, f), iso, y).e & EST) r.e |= EST; });
  return r;
}
function porHabE(E, r, iso, y) {
  if (r.v == null || E.u !== 'gjh') return r;
  const p = val('pob', iso, y);
  return p.v > 0 ? { v: (r.v * 1e6) / p.v, e: r.e | p.e } : { v: null, e: r.e };
}
const UNI = (E) => (E.u === 'gjh' ? t('GJ por habitante', 'GJ per person') : 'PJ');
const UNI_C = (E) => (E.u === 'gjh' ? t('t CO2 por habitante', 't CO2 per person') : 'Mt CO2');
function estado(o, med) {
  return {
    iso: o.iso, a: o.anio, u: o.porHab ? 'gjh' : 'pj', est: !!o.est,
    comb: ['carbon', 'petroleo', 'gas', 'total'].includes(o.comb) ? o.comb : 'total',
    ...(med ? { med } : {}),
  };
}

const CO2_TER = { carbon: 'co2_carbon', petroleo: 'co2_petroleo', gas: 'co2_gas', otros: 'co2_otros' };
export const CO2_EXTRACCION = 'co2_extraccion';
const sidExtr = (c) => (CO2_EXTRACCION ? `${CO2_EXTRACCION}_${c}` : null);
const LIM_EN = '(a) a single factor for all coal (lignite would be 101 t/TJ); (b) potential CO2: it includes what ends up in non-energy uses; (c) without gas flared, which is not part of marketed production; (d) since 1950 territorial CO2 is that of the Global Carbon Project (GCP), with its own factors: see the decomposition.';
const LIM_CORTO = t('Límites: un solo factor para todo el carbón · CO2 potencial, con los usos no energéticos · sin antorchas · desde 1950 el CO2 quemado es el del Global Carbon Project, con sus factores.',
  'Limits: one factor for all coal · potential CO2, including non-energy uses · no flaring · since 1950 burnt CO2 is the Global Carbon Project\'s, with its own factors.');
const C_DESC = { coal: 'carbon', oil: 'petroleo', gas: 'gas' };
let DESC = null;
const cifraB = (E, sid, iso, nom) => ({ sid, iso, nom, ...(E.u === 'gjh' ? { hab: 'web', min: primerAnio(P[sid], iso) } : {}) });
const SIN_BUNK = FLUJOS.filter((f) => f !== 'bunk');
const cifrasFlujos = (E, iso, pre = '', flujos = FLUJOS) => combs(E).flatMap(([c]) => flujos.map((f) => cifraB(E, sidE(c, f), iso, `${pre}${NOMC[c]}, ${nomF[f]}`)));
const cifrasCO2 = (E, iso, pre = '') => combs(E).flatMap(([c]) => [...(CO2_EXTRACCION ? [cifraB(E, sidExtr(c), iso, `${pre}${t('CO2 de lo extraído', 'CO2 extracted')}, ${NOMC[c]}`)] : []), cifraB(E, CO2_TER[c], iso, `${pre}CO2, ${NOMC[c]}`)]);
export function cifrasBalance(o) {
  const E = { comb: o.comb, u: o.porHab ? 'gjh' : 'pj' }, varios = o.isos.length > 1;
  const co2 = o.medida === 'co2';
  if (co2 && o.vista === 'mapa' && E.comb === 'total') E.comb = 'carbon';
  if (o.vista === 'mapa') return o.isos.flatMap((iso) => (co2 ? cifrasCO2(E, iso) : cifrasFlujos(E, iso)).map((c) => ({ ...c, nom: nombre(porIso.get(iso)) })));
  return o.isos.flatMap((iso) => { const pre = varios ? `${nombre(porIso.get(iso))}, ` : ''; return [...(co2 ? [] : cifrasFlujos(E, iso, pre, o.vista === 'tiempo' ? SIN_BUNK : FLUJOS)), ...(co2 || o.vista === 'sankey' ? cifrasCO2(E, iso, pre) : [])].map((c) => ({ ...c, pais: pre.replace(/, $/, '') })); });
}
async function cargarDesc() { if (!DESC) DESC = await cargar('flujos/descomposicion.json').catch(() => ({ periodos: [], paises: [] })); return DESC; }
const descPais = (iso) => (DESC?.paises || []).filter((r) => r.iso3 === iso && C_DESC[r.combustible]).map((r) => ({ ...r, c: C_DESC[r.combustible] }));

let dlg = null;
function ventana(titulo, html) {
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.className = 'be-ventana';
    dlg.setAttribute('aria-labelledby', 'be-ventana-t');
    document.body.append(dlg);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  }
  dlg.innerHTML = `<header class="be-ventana-cab"><h2 id="be-ventana-t">${titulo}</h2><button type="button" class="be-ventana-x" aria-label="${t('Cerrar', 'Close')}">×</button></header><div class="be-ventana-cuerpo">${html}</div>`;
  dlg.querySelector('.be-ventana-x').addEventListener('click', () => dlg.close());
  tip(null);
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('.be-ventana-cuerpo').scrollTop = 0;
}
const IDIOMA_EN = t('es', 'en') === 'en';
const limTexto = () => (IDIOMA_EN ? LIM_EN : P[sidExtr('carbon')]?.p.limites || '');
const btnTxt = (k, txt, iso) => `<button type="button" class="be-info-txt" data-be-info="${k}"${iso ? ` data-iso="${iso}"` : ''} aria-haspopup="dialog">${txt}</button>`;
const nota1 = (txt) => `<span class="be-nota be-aviso">${txt}</span>`;

const horquilla = (comb, k) => { const v = (DESC?.periodos || []).filter((r) => r.combustible === comb).map((r) => r[k]); return v.length ? `${fmt(d3.min(v), 0)} ${t('a', 'to')} ${fmt(d3.max(v), 0)} %` : '—'; };
function tablaDesc(iso) {
  const per = DESC?.periodos || [];
  const orden = ['coal', 'oil', 'gas'];
  const filas = per.slice().sort((a, b) => orden.indexOf(a.combustible) - orden.indexOf(b.combustible) || a.periodo.localeCompare(b.periodo));
  let h = `<p class="be-nota">${t('Mt CO2, sumando los países con cifra de cada periodo.', 'Mt CO2, adding up the countries with figures in each period.')}</p><table class="che be-desc"><thead><tr><th>${t('Combustible', 'Fuel')}</th><th>${t('Periodo', 'Period')}</th><th>${t('Extraído', 'Extracted')}</th><th>${t('Quemado', 'Burnt')}</th><th>${t('Parte de factores', 'Factor share')}</th><th>${t('Factores, neto', 'Factors, net')}</th></tr></thead><tbody>`;
  h += filas.map((r) => `<tr><td>${NOMC[C_DESC[r.combustible]]}</td><td>${r.periodo.replace('-', '–')}</td><td class="n">${fmt(r.extraido_mt, 0)}</td><td class="n">${fmt(r.territorial_mt, 0)}</td><td class="n">${fmt(r.parte_factores_pct, 1)} %</td><td class="n">${r.factores_neto_pct_del_territorial > 0 ? '+' : ''}${fmt(r.factores_neto_pct_del_territorial, 1)} %</td></tr>`).join('');
  h += '</tbody></table>';
  const dp = descPais(iso);
  if (dp.length) h += `<p><b>${nombre(porIso.get(iso))}</b>: ${dp.map((r) => `${NOMC[r.c]} ${fmt(r.parte_factores_pct, 1)} % (${r.n} ${t('años', 'years')})`).join(' · ')}.</p>`;
  return h;
}
const INFO = {
  est: () => ventana(t('Lo estimado', 'Estimated figures'), `<p>${t('En energía y emisiones cada cifra es observada (la da una fuente), observada ajustada (la da una fuente y se ha repartido entre países o empalmado con otra serie) o estimada (no hay cifra de fuente). Aquí se señala solo lo estimado; la ficha de cada país separa las tres. Al abrir, todo se dibuja igual.', 'In energy and emissions every figure is observed (a source gives it), an adjusted observation (a source gives it and it has been split among countries or spliced to another series) or estimated (no source gives it). Only estimates are marked here; each country sheet tells the three apart. By default, everything is drawn the same way.')}</p>`
    + `<p>${t('Con <b>señalar lo estimado</b>, lo que tiene alguna cifra estimada sale rayado. El total fósil cuenta como estimado si lo es alguno de sus combustibles; por habitante, también si lo es la población de ese año. En el CO2 de lo extraído, «estimado» quiere decir que la extracción de ese año es estimada.', 'With <b>mark estimated figures</b>, anything with an estimated figure is hatched. The fossil total counts as estimated if any of its fuels is; per person, also if that year\'s population is. In extraction CO2, «estimated» means that year\'s extraction is estimated.')}</p>`
    + `<p>${t('El CSV dice siempre qué cifra es estimada. Los años sin cifra siguen sin cifra: el visor no rellena ni interpola.', 'The CSV always says which figure is estimated. Years without a figure stay without one: the viewer never fills or interpolates.')}</p>`),
  flujos: () => ventana(t('Qué es cada flujo', 'What each flow is'), `<ul>`
    + `<li><b>${t('Extracción', 'Extraction')}</b>: ${t('el carbón, el petróleo y el gas que se sacan del subsuelo del país.', 'the coal, oil and gas taken out of the country\'s ground.')}</li>`
    + `<li><b>${t('Importación y exportación', 'Imports and exports')}</b>: ${t('lo que entra y lo que sale por comercio exterior.', 'what comes in and goes out through foreign trade.')}</li>`
    + `<li><b>${t('Consumo aparente', 'Apparent consumption')}</b>: ${t('lo que queda para usar en el país. No se lee en ninguna fuente: la base lo calcula como extracción + importación − exportación − búnkeres (el combustible de barcos y aviones en ruta internacional) ± variación de existencias.', 'what is left for use in the country. No source prints it: the dataset computes it as extraction + imports − exports − bunkers (fuel for ships and aircraft on international routes) ± stock changes.')}</li>`
    + `<li><b>${t('Búnkeres', 'Bunkers')}</b>: ${t('el combustible que cargan en el país los barcos y aviones en ruta internacional (antes de 1914, sobre todo el carbón de los vapores). Se carga en el país pero no se usa en él: por eso el consumo aparente lo descuenta.', 'the fuel loaded in the country by ships and aircraft on international routes (before 1914, mostly steamship coal). It is loaded in the country but not used there, which is why apparent consumption deducts it.')}${TOT_FLUJOS.has('bunk') ? '' : t(' La base lo da por combustible, sin total fósil.', ' The dataset gives it by fuel, without a fossil total.')}</li></ul>`
    + `<p>${t('Todo en petajulios (PJ; un PJ son unas 34.000 toneladas equivalentes de carbón). Solo energía fósil: sin leña, hidráulica, nuclear ni renovables. <b>GJ por habitante</b>: la cifra ÷ la población de la base de ese año.', 'All in petajoules (PJ; one PJ is about 34,000 tonnes of coal equivalent). Fossil energy only: no fuelwood, hydro, nuclear or renewables. <b>GJ per person</b>: the figure ÷ the dataset population of that year.')}</p>`
    + `<p>${t('<b>Total fósil</b>: el que publica la base; el visor nunca suma combustibles. Si algún combustible aún no tiene cifra en la base para ese año (ni siquiera un cero), el total es la suma de los que la tienen: una <b>cota mínima</b>, porque la energía de verdad es igual o mayor. Se dibuja y se marca con * (o a trazos en el tiempo).', '<b>Fossil total</b>: the one published by the dataset; the viewer never adds fuels up. If some fuel has no figure yet in the dataset for that year (not even a zero), the total is the sum of those that do: a <b>lower bound</b>, since true energy is equal or higher. It is drawn and marked with * (or dashed over time).')}</p>`
    + `<p>${t('El comercio neto y la autosuficiencia restan o dividen dos totales: si uno es una cota, el resultado no es una cifra ni una cota. Esos años quedan fuera y se cuentan; por combustible se ve el de cada uno.', 'Net trade and self-sufficiency subtract or divide two totals: if one is a bound, the result is neither a figure nor a bound. Those years are left out and counted; each fuel shows its own.')}</p>`
    + `<p>${t('<b>Comercio neto</b> = exportación − importación (positivo: el país vende fuera más de lo que compra). <b>Autosuficiencia</b> = extracción ÷ consumo aparente.', '<b>Net trade</b> = exports − imports (positive: the country sells more abroad than it buys). <b>Self-sufficiency</b> = extraction ÷ apparent consumption.')}</p>`),
  cuadrar: () => ventana(t('Por qué el origen y el destino no cuadran', 'Why sources and uses do not match'), `<p>${t('A la izquierda, lo que la base da como extracción e importación; a la derecha, su consumo aparente, su exportación y, si los hay, los <b>búnkeres</b> (el combustible que cargan barcos y aviones en ruta internacional; antes de 1914, sobre todo el carbón de los vapores). No tienen por qué medir lo mismo:', 'On the left, what the dataset gives as extraction and imports; on the right, its apparent consumption, exports and, if any, <b>bunkers</b> (fuel loaded by ships and aircraft on international routes; before 1914, mostly steamship coal). They need not be equal:')}</p><ul>`
    + `<li>${t('el consumo aparente suma o resta la <b>variación de existencias</b> cuando se conoce, y la base no la da como un flujo aparte;', 'apparent consumption adds or deducts <b>stock changes</b> when known, and the dataset does not give them as a separate flow;')}</li>`
    + `<li>${t('además hay redondeos, y años en que falta alguna cifra.', 'there is also rounding, and years with a missing figure.')}</li></ul>`
    + `<p>${t('Cada lado se dibuja tal cual. El visor no añade ninguna partida para cuadrarlos ni reparte la diferencia; al pasar el ratón por cada combustible se ve lo que entra y lo que sale.', 'Each side is drawn as it is. The viewer adds no item to make them match and does not allocate the difference; hovering over each fuel shows what comes in and what goes out.')}</p>`),
  uni: () => ventana(t('Unidades', 'Units'), `<p>${t('<b>PJ</b>: petajulios, mil billones de julios (10<sup>15</sup> J); un PJ son unas 34.000 toneladas equivalentes de carbón.', '<b>PJ</b>: petajoules (10<sup>15</sup> J); one PJ is about 34,000 tonnes of coal equivalent.')}</p>`
    + `<p>${t('<b>GJ por habitante</b>: la cifra en PJ × 1.000.000 ÷ la población de la base de ese año. El CO2, en millones de toneladas (Mt) o en toneladas por habitante. Sin población ese año, no hay cifra por habitante.', '<b>GJ per person</b>: the PJ figure × 1,000,000 ÷ the dataset population of that year. CO2 in million tonnes (Mt) or tonnes per person. Without population that year, there is no per-person figure.')}</p>`),
  co2: () => ventana(t('Tres maneras de contar el CO2', 'Three ways of counting CO2'), `<ul>`
    + `<li><b>${t('Quemado en el país (territorial)', 'Burnt in the country (territorial)')}</b>: ${t('lo que se quema dentro del país.', 'what is burnt inside the country.')}</li>`
    + `<li><b>${t('De consumo', 'Consumption-based')}</b>: ${t('lo que se emite para producir lo que el país consume, también fuera.', 'what is emitted to produce what the country consumes, also abroad.')}</li>`
    + `<li><b>${t('De lo extraído', 'Extraction-based')}</b>: ${t('lo que el país saca del subsuelo, se queme donde se queme.', 'what the country takes out of the ground, wherever it is burnt.')}</li></ul>`
    + `<p>${t('Lo extraído difiere de lo quemado por el comercio de combustibles; lo quemado difiere del consumo por el comercio de bienes. <b>CHE no tiene el CO2 de consumo.</b>', 'Extraction differs from territorial because of fuel trade; territorial differs from consumption because of trade in goods. <b>CHE does not have consumption-based CO2.</b>')}</p>`
    + `<p>${t('Lo quemado es el de la base de emisiones, por combustible: carbón, petróleo, gas y otros fósiles; las antorchas y el cemento van aparte porque no salen de la energía consumida. Lo extraído es la extracción de la base de energía por los factores de la base.', 'Burnt CO2 is from the emissions dataset, by fuel: coal, oil, gas and other fossil fuels; flaring and cement go apart because they do not come from energy consumed. Extracted CO2 is the energy dataset\'s extraction times the dataset\'s factors.')}</p>`
    + `<h3>${t('Límites del CO2 de lo extraído', 'Limits of extraction CO2')}</h3><p>${limTexto()}</p>`
    + `<p class="be-nota">${t('Donde algún combustible aún no tiene cifra en la base, el total de lo extraído es una cota mínima (la suma de los que la tienen; la base no da por cero lo que no ha probado) y se dibuja a trazos.', 'Where some fuel has no figure yet in the dataset, the extraction total is a lower bound (the sum of those that do; the dataset does not assume an unproven zero) and is drawn dashed.')}</p>`),
  lim: (o) => ventana(t('Límites del CO2 de lo extraído', 'Limits of extraction CO2'), `<p>${limTexto()}</p>`
    + `<p>${t('Por el límite (d), parte de la diferencia entre lo extraído y lo quemado viene de los factores de emisión y no del comercio: ver «¿Cuánto es de factores?».', 'Because of limit (d), part of the gap between extracted and burnt CO2 comes from emission factors, not trade: see «How much is factors?».')} ${btnTxt('desc', t('¿Cuánto es de factores?', 'How much is factors?'), o.iso)}</p>`),
  desc: (o) => ventana(t('Factores o comercio', 'Factors or trade'), `<p>${t('La diferencia entre el CO2 de lo extraído y el quemado en el país no es toda comercio de combustibles: parte viene de que desde 1950 el CO2 quemado es el del Global Carbon Project, con sus propios factores de emisión. La base la reparte, de 1950 a 2024, en lo que se debe al comercio y lo que se debe a los factores.', 'The gap between extraction CO2 and CO2 burnt in the country is not all fuel trade: part of it comes from burnt CO2 being, since 1950, the Global Carbon Project\'s, with its own emission factors. The dataset splits it, 1950 to 2024, into what is due to trade and what is due to factors.')}</p>`
    + `<p>${t(`<b>Parte de factores</b>: el porcentaje de la diferencia bruta (sumando países y años sin que se compensen) que se debe a los factores. <b>Factores, neto</b>: cuánto más da lo extraído con nuestros factores, en porcentaje del CO2 quemado. Parte de factores según el periodo: ${horquilla('coal', 'parte_factores_pct')} en el carbón y ${horquilla('oil', 'parte_factores_pct')} en el petróleo; en neto, nuestros factores dan en el petróleo ${horquilla('oil', 'factores_neto_pct_del_territorial')} más que el quemado del Global Carbon Project.`, `<b>Factor share</b>: the percentage of the gross gap (adding countries and years without netting) due to factors. <b>Factors, net</b>: how much more extracted CO2 gives with our factors, as a percentage of burnt CO2. Factor share by period: ${horquilla('coal', 'parte_factores_pct')} for coal and ${horquilla('oil', 'parte_factores_pct')} for oil; net, our factors give for oil ${horquilla('oil', 'factores_neto_pct_del_territorial')} more than the Global Carbon Project's burnt CO2.`)}</p>`
    + tablaDesc(o.iso)),
  mapa: (o) => ventana(t('Qué colorea el mapa', 'What the map colours'), `<ul>`
    + `<li><b>${t('Comercio neto', 'Net trade')}</b>: ${t('exportación − importación del combustible, en PJ o en GJ por habitante. Azul, exportador neto; naranja, importador neto.', 'exports − imports of the fuel, in PJ or GJ per person. Blue, net exporter; orange, net importer.')}</li>`
    + `<li><b>${t('Autosuficiencia', 'Self-sufficiency')}</b>: ${t('extracción ÷ consumo aparente, en %. Por debajo de 100, el país consume más de lo que extrae; por encima, extrae más. No se calcula si el consumo aparente es negativo o menor del 2 % de la extracción: entonces es la resta de dos cifras grandes y cualquier error pequeño lo cambia por completo.', 'extraction ÷ apparent consumption, in %. Below 100, the country consumes more than it extracts; above, it extracts more. Not computed if apparent consumption is negative or below 2 % of extraction: it is then the difference of two large figures and any small error changes it completely.')}</li>`
    + (CO2_EXTRACCION ? `<li><b>${t('CO2: extraído − quemado', 'CO2: extracted − burnt')}</b>: ${t('el CO2 de lo que el país extrae menos el que se quema dentro, por combustible. Azul, extrae más CO2 del que quema; naranja, quema más del que extrae. Parte de la diferencia viene de los factores de emisión, no del comercio.', 'the CO2 of what the country extracts minus what is burnt inside, by fuel. Blue, it extracts more CO2 than it burns; orange, it burns more than it extracts. Part of the gap comes from emission factors, not trade.')} ${btnTxt('desc', t('¿Cuánto?', 'How much?'), o.iso)}</li>` : '')
    + `</ul><p>${t('Con el total fósil, si algún combustible aún no tiene cifra en la base, los totales de ese país son cotas mínimas y su resta o su cociente no valen: el país queda sin color (rayado) y se cuenta debajo. Gris, sin cifra. Pulsa un país para ver su balance.', 'With the fossil total, if some fuel has no figure yet in the dataset, that country\'s totals are lower bounds and their difference or ratio is meaningless: the country is left uncoloured (hatched) and counted below. Grey, no figure. Click a country to see its balance.')}</p>`),
};
export async function abrirInfoEnergia(k, o = {}) {
  if (!INFO[k]) return;
  if (['co2', 'lim'].includes(k) && CO2_EXTRACCION) await panel(sidExtr('carbon'));
  if (['desc', 'lim', 'mapa'].includes(k) && CO2_EXTRACCION) await cargarDesc();
  INFO[k]({ iso: o.iso || null });
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-be-info]'); if (b) abrirInfoEnergia(b.dataset.beInfo, { iso: b.dataset.iso }); });

let tactilFl = false, ultToque = { iso: null, t: 0 };
window.addEventListener('pointerdown', (e) => { tactilFl = e.pointerType !== 'mouse'; }, true);
const TACTIL = window.matchMedia('(pointer: coarse)');
const ESTRECHA = window.matchMedia('(max-width: 760px)');

function prepararCont(el) {
  el.innerHTML = '';
  el.style.display = ''; el.style.gridTemplateColumns = ''; el.style.gridTemplateRows = ''; el.style.gap = '';
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  return el;
}
const vacioHtml = (a, b) => `<div class="be-vacio"><b>${a}</b>${b}</div>`;
function svgEn(cont) {
  const W = Math.max(200, Math.floor(cont.clientWidth)), H = Math.max(140, Math.floor(cont.clientHeight));
  const svg = d3.select(cont).append('svg').attr('class', 'be-svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H);
  return { svg, W, H };
}
let nTrama = 0;
function tramas(svg) {
  const id = ++nTrama, defs = svg.append('defs');
  defs.append('pattern').attr('id', `fest${id}`).attr('width', 6).attr('height', 6).attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', 'rotate(45)')
    .append('rect').attr('width', 1.7).attr('height', 6).attr('fill', '#fff').attr('opacity', 0.85);
  defs.append('pattern').attr('id', `fpar${id}`).attr('width', 5).attr('height', 5).attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', 'rotate(-45)')
    .append('rect').attr('width', 1.4).attr('height', 5).attr('fill', '#a9adb3');
  return { est: `url(#fest${id})`, parc: `url(#fpar${id})` };
}
function apartar(items, ymin, ymax) {
  let prev = null;
  items.forEach((it) => { it.yy = prev ? Math.max(it.y, prev.yy + (prev.h + it.h) / 2) : Math.max(it.y, ymin + it.h / 2); prev = it; });
  let lim = ymax;
  for (let i = items.length - 1; i >= 0; i--) { const it = items[i]; if (it.yy + it.h / 2 > lim) it.yy = lim - it.h / 2; lim = it.yy - it.h / 2; }
  return items;
}
function ejeAnios(svg, x, yPx, a0, a1) {
  const lw = anchoTxt('0000', F.fe) + F.fe;
  const largo = Math.abs(x(a1) - x(a0));
  const n = Math.floor(largo / (lw * 1.9));
  const lejos = lw * 1.25;
  const mid = n >= 2 ? d3.ticks(a0, a1, Math.min(n, 12)).filter((v) => Number.isInteger(v) && v > a0 && v < a1 && x(v) - x(a0) >= lejos && x(a1) - x(v) >= lejos) : [];
  return svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${yPx})`)
    .call(d3.axisBottom(x).tickValues(a1 > a0 ? [a0, ...mid, a1] : [a0]).tickFormat(d3.format('d')).tickSizeOuter(0));
}
const estTxt = (e) => (e & EST ? ` <span class="t-est">${t('estimada', 'estimated')}</span>` : '');
const signo = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v))}`;
const muestra = (col, dash = '', casco = false) => `<svg class="be-mues" viewBox="0 0 28 10" aria-hidden="true">${casco ? '<line x1="0" y1="5" x2="28" y2="5" stroke="#fff" stroke-width="6"/>' : ''}<line x1="0" y1="5" x2="28" y2="5" stroke="${col}" stroke-width="2.6" ${dash ? `stroke-dasharray="${dash}"` : ''}/></svg>`;
const cuad = (col, op = 1, clase = '') => `<i class="be-cuad ${clase}" style="${clase === 'rayado' ? '' : `background:${col};`}opacity:${op}"></i>`;
function notaFactores(iso, cs) {
  const dp = iso ? descPais(iso).filter((r) => cs.includes(r.c)) : [];
  let det = '';
  if (dp.length) det = ` (${nombre(porIso.get(iso))}, 1950–2024: ${dp.map((r) => `${NOMC[r.c]} ${fmt(r.parte_factores_pct, 1)} %`).join(', ')})`;
  else {
    const rg = cs.map((c) => { const ps = (DESC?.periodos || []).filter((r) => C_DESC[r.combustible] === c).map((r) => r.parte_factores_pct); return ps.length ? `${NOMC[c]} ${fmt(d3.min(ps), 0)}–${fmt(d3.max(ps), 0)} %` : null; }).filter(Boolean);
    if (rg.length) det = ` (${t('en el mundo, según el periodo', 'worldwide, by period')}: ${rg.join(', ')})`;
  }
  return t(`Parte de la diferencia entre lo extraído y lo quemado viene de los factores de emisión, no del comercio${det}.`, `Part of the gap between extracted and burnt CO2 comes from emission factors, not trade${det}.`)
    + ` ${btnTxt('desc', t('¿Cuánto?', 'How much?'), iso)}`;
}
const lineaLim = (iso) => `${LIM_CORTO} ${btnTxt('lim', t('Texto entero', 'Full text'), iso)}`;

export async function sankeyEnergia(cont, o) {
  const E = estado(o);
  const iso = E.iso, y = E.a, p = porIso.get(iso), tot = E.comb === 'total';
  const porHab = (r, i, yy) => porHabE(E, r, i, yy);
  const sidC = tot ? ['co2_carbon', 'co2_petroleo', 'co2_gas', 'co2_otros', 'co2_combustion', 'co2_antorcha', 'co2_cemento', 'co2_fosil'] : [CO2_TER[E.comb], 'co2_combustion'];
  const sidX = CO2_EXTRACCION ? (tot ? [...COMB.map(([c]) => sidExtr(c)), sidExtr('total')] : [sidExtr(E.comb)]) : [];
  await Promise.all([cargarPaneles([...panelesEne(E), 'pob', ...sidC, ...sidX]), CO2_EXTRACCION ? cargarDesc() : null]);
  const titulo = t(`¿De dónde sale y a dónde va ${CON_ART[E.comb]} de <b>${nombre(p)}</b>? <b>${y}</b>`, `<b>${nombre(p)}</b>: where its ${NOMC[E.comb]} comes from and goes, <b>${y}</b>`);
  const cifra = (c, f) => { const pj = flujoPJ(c, f, iso, y); return { ...porHab(pj, iso, y), pj: pj.v }; };
  const D = combs(E).map(([c, nom, col]) => ({ c, nom, col, ...Object.fromEntries(FLUJOS.map((f) => [f, cifra(c, f)])) }));
  const T = Object.fromEntries(FLUJOS.map((f) => [f, cifra(E.comb, f)]));
  const conPJ = D.some((d) => FLUJOS.some((f) => d[f].pj != null));
  const hay = D.some((d) => FLUJOS.some((f) => d[f].v != null));
  const filas = [...D.flatMap((d) => FLUJOS.map((f) => ({ pais: p.es, iso3: iso, anio: y, combustible: d.c, flujo: f, pj: d[f].pj, valor: d[f].v, unidad: UNI(E), estimado: d[f].e & EST ? 'sí' : 'no' }))),
    ...(tot ? FLUJOS.filter((f) => TOT_FLUJOS.has(f)).map((f) => ({ pais: p.es, iso3: iso, anio: y, combustible: 'total', flujo: f, pj: T[f].pj, valor: T[f].v, unidad: UNI(E), estimado: T[f].e & EST ? 'sí' : 'no', total_parcial: T[f].e & PARC ? 'sí' : 'no' })) : [])];
  if (!hay) {
    let y0 = null, y1 = null;
    for (let k = 1800; k <= 2024; k++) if (FLUJOS.some((f) => flujoPJ(E.comb, f, iso, k).v != null)) { y0 ??= k; y1 = k; }
    const vacio = {
      titulo: t(`Sin cifras de ${NOMC[E.comb]} de ${nombre(p)} en ${y}`, `No ${NOMC[E.comb]} figures for ${nombre(p)} in ${y}`),
      texto: conPJ ? t('No hay población de la base ese año: el balance por habitante no se puede dar. Prueba en PJ.', 'No dataset population that year: no per-person balance. Try PJ.')
        : y0 ? t(`La base tiene cifras de ${y0} a ${y1}.`, `The dataset has figures from ${y0} to ${y1}.`) : t('La base no tiene cifras de este país.', 'The dataset has no figures for this country.'),
    };
    const res = { titulo, filas, nota: '', co2Html: '', vacio };
    await fuentes();
    const el = typeof cont === 'function' ? cont(res) : cont;
    if (el) prepararCont(el).innerHTML = vacioHtml(vacio.titulo, vacio.texto);
    return res;
  }
  const parte = (f, es, en) => (T[f].v == null ? t(`sin cifra de ${nomF[f]}`, `no ${nomF[f]} figure`) : `${t(es, en)} ${fmt(T[f].v)}${T[f].e & PARC ? '*' : ''}`);
  const partes = [parte('prod', 'extrajo', 'extracted'), parte('imp', 'importó', 'imported'), parte('exp', 'exportó', 'exported'), ...(T.bunk.v > 0 ? [parte('bunk', 'cargó en búnkeres', 'loaded as bunkers')] : []), parte('cons', 'consumió', 'consumed')];
  const netoOK = T.exp.v != null && T.imp.v != null && !((T.exp.e | T.imp.e) & PARC);
  const lectura = `${t(`En ${y}, ${nombre(p)}`, `In ${y}, ${nombre(p)}`)} ${partes.slice(0, -1).join(', ')} ${t('y', 'and')} ${partes[partes.length - 1]} ${UNI(E)} ${t('de', 'of')} ${NOMC[E.comb]}${netoOK ? `; ${t('comercio neto', 'net trade')} ${signo(T.exp.v - T.imp.v)}` : ''}.`;
  const parc = FLUJOS.some((f) => T[f].e & PARC), neg = D.filter((d) => FLUJOS.some((f) => d[f].v != null && d[f].v < 0));
  const nota = `<p class="be-leer">${lectura}</p><div class="be-ley">`
    + (tot ? COMB.map(([, nom, col]) => `<span>${cuad(col)}${nom}</span>`).join('') : '')
    + (E.est ? `<span>${cuad('#8a8f98', 1, 'rayado')}${t('cifra estimada', 'estimated figure')}</span>` : '')
    + `<span class="be-nota">${t('Origen y destino se dibujan tal cual, sin partidas para cuadrarlos.', 'Sources and uses are drawn as they are, with no item to make them match.')} ${btnTxt('cuadrar', t('¿Por qué no cuadran?', 'Why don\'t they match?'))}</span>`
    + (parc ? nota1(t(`* cota mínima: algún combustible aún no tiene cifra en la base${netoOK || !(T.exp.v != null && T.imp.v != null) ? '' : '; sin comercio neto, porque la resta de dos cotas no es una cifra'}.`, `* lower bound: some fuel has no figure yet in the dataset${netoOK || !(T.exp.v != null && T.imp.v != null) ? '' : '; no net trade, since the difference of two bounds is not a figure'}.`)) : '')
    + (neg.length ? nota1(t(`Cifra negativa en la base (${neg.map((d) => d.nom).join(', ')}): no se dibuja.`, `Negative figure in the dataset (${neg.map((d) => d.nom).join(', ')}): not drawn.`)) : '')
    + '</div>';
  const c2 = htmlCO2(E);
  const res = { titulo, filas: [...filas, ...c2.filas], nota, co2Html: c2.html, vacio: null };
  await fuentes();
  const el = typeof cont === 'function' ? cont(res) : cont;
  if (el) { medirLetra(); dibujarSankey(prepararCont(el), D, T, E); }
  return res;
}

function dibujarSankey(cont, D, T, E) {
  const { svg, W, H } = svgEn(cont);
  const tr = tramas(svg);
  const uno = D.length === 1;
  const dv = (c) => (c.v != null && c.v > 0 ? c.v : 0);
  const fH = F.fl * 1.05, fS = F.fe;
  const DER = ['cons', 'exp', ...(D.some((d) => dv(d.bunk) > 0) ? ['bunk'] : [])];
  const sinTot = (f) => E.comb === 'total' && !TOT_FLUJOS.has(f);
  const cabVal = (f) => (sinTot(f) ? '' : T[f].v == null ? t('sin cifra', 'no figure') : `${fmt(T[f].v)}${T[f].e & PARC ? '*' : ''}`);
  const cabTxt = (f) => (sinTot(f) ? NOMF[f] : `${NOMF[f]} ${cabVal(f)}`);
  const estrecho = W < 520;
  const NOMF_C = { prod: NOMF.prod, imp: NOMF.imp, exp: NOMF.exp, cons: t('Consumo', 'Consumption'), bunk: NOMF.bunk };
  const cabAncho = (f) => (estrecho ? Math.max(anchoTxt(NOMF_C[f], fH, 'slab', 700), anchoTxt(cabVal(f), fH, 'slab', 700)) : anchoTxt(cabTxt(f), fH, 'slab', 700));
  const segTxt = (d, f) => { if (uno) return null; const c = d[f]; if (c.v == null) return `${d.nom}: ${t('sin cifra', 'no figure')}`; if (c.v <= 0) return c.v < 0 ? `${d.nom} ${fmt(c.v)}` : null; return `${d.nom} ${fmt(c.v)}`; };
  const anchoLado = (fs) => Math.max(...fs.map(cabAncho), ...fs.flatMap((f) => D.map((d) => segTxt(d, f))).filter(Boolean).map((s) => anchoTxt(s, fS, 'txt', 500)));
  const mx = estrecho ? 0.34 : 0.3;
  const Lm = Math.min(W * mx, Math.ceil(anchoLado(['prod', 'imp'])) + 14), Rm = Math.min(W * mx, Math.ceil(anchoLado(DER)) + 14);
  const bw = Math.round(Math.max(10, Math.min(30, W * 0.03)));
  const xL = Lm, xR = W - Rm - bw, xM = Math.round((xL + bw + xR) / 2 - bw);
  const yT = Math.round(F.fe * 1.5 + fH * 1.5), yB = H - 4;
  const gB = Math.round(fH * 2), gS = 2, gN = Math.round(fH * 1.6);
  const nSeg = (f) => D.filter((d) => dv(d[f]) > 0).length;
  const suma = (f) => d3.sum(D, (d) => dv(d[f]));
  const avail = yB - yT;
  const kL = (avail - gB - gS * (Math.max(0, nSeg('prod') - 1) + Math.max(0, nSeg('imp') - 1))) / (suma('prod') + suma('imp') || 1);
  const kR = (avail - gB * (DER.length - 1) - gS * d3.sum(DER, (f) => Math.max(0, nSeg(f) - 1))) / (d3.sum(DER, (f) => suma(f)) || 1);
  const kN = (avail - gN * (D.length - 1)) / (d3.sum(D, (d) => Math.max(dv(d.prod) + dv(d.imp), d3.sum(DER, (f) => dv(d[f])))) || 1);
  const k = Math.max(0, Math.min(kL, kR, kN));
  function columna(fs) {
    let y = yT; const out = {};
    fs.forEach((f, i) => {
      if (i) y += gB;
      const top = y; let algo = false;
      const segs = D.map((d) => { const h = dv(d[f]) * k; const s = { d, f, y0: y, y1: y + h }; if (h > 0) { y += h + gS; algo = true; } return s; });
      if (algo) y -= gS;
      out[f] = { top, bot: y, segs };
    });
    return out;
  }
  const CL = columna(['prod', 'imp']), CR = columna(DER);
  let yn = yT;
  const nodos = D.map((d, i) => { if (i) yn += gN; const src = (dv(d.prod) + dv(d.imp)) * k, use = d3.sum(DER, (f) => dv(d[f])) * k; const nd = { d, y0: yn, src, use }; yn += Math.max(src, use); return nd; });
  const dy = Math.max(0, (Math.max(CL.imp.bot, CR[DER[DER.length - 1]].bot) - yn) / 2);
  nodos.forEach((nd) => { nd.y0 += dy; });
  const xm = (a, b) => (a + b) / 2;
  const cinta = (x0, a0, a1, x1, b0, b1) => `M${x0},${a0}C${xm(x0, x1)},${a0} ${xm(x0, x1)},${b0} ${x1},${b0}L${x1},${b1}C${xm(x0, x1)},${b1} ${xm(x0, x1)},${a1} ${x0},${a1}Z`;
  const tipFlujo = (d, f) => `<b>${uno ? NOMF[f] : t(`${NOMF[f]} de ${d.nom}`, `${d.nom} ${nomF[f]}`)}</b> · ${E.a}<br><span class="t-num">${d[f].v == null ? t('sin cifra', 'no figure') : fmt(d[f].v)}</span> ${d[f].v == null ? '' : UNI(E)}${E.u === 'gjh' && d[f].pj != null ? ` <span class="t-gris">(${fmt(d[f].pj)} PJ)</span>` : ''}${estTxt(d[f].e)}`;
  const lado = (d, fs) => (fs.every((f) => d[f].v != null) ? fmt(d3.sum(fs, (f) => d[f].v)) : t('falta alguna cifra', 'some figure missing'));
  const tipNodo = (d) => `<b>${d.nom}</b> · ${E.a}<br>${t('entra', 'in')}: <span class="t-num">${lado(d, ['prod', 'imp'])}</span> <span class="t-gris">(${nomF.prod} + ${nomF.imp})</span><br>${t('sale', 'out')}: <span class="t-num">${lado(d, DER)}</span> <span class="t-gris">(${DER.map((f) => nomF[f]).join(' + ')})</span><br><span class="t-gris">${UNI(E)} · ${t('suma de cifras de la base', 'sum of dataset figures')}</span>`;
  const hover = (sel, html) => sel.style('cursor', 'default').on('mousemove', (ev) => tip(html, ev)).on('mouseleave', () => tip(null));
  const gc = svg.append('g');
  const band = (x0, a0, a1, x1, b0, b1, d, f) => {
    const dd = cinta(x0, a0, a1, x1, b0, b1);
    hover(gc.append('path').attr('d', dd).attr('fill', d.col).attr('opacity', f === 'prod' || f === 'cons' ? 0.4 : 0.26), tipFlujo(d, f) + tipAvisos([cifraB(E, sidE(d.c, f), E.iso, '')], E.a));
    if (E.est && d[f].e & EST) gc.append('path').attr('d', dd).attr('fill', tr.est).attr('pointer-events', 'none');
  };
  nodos.forEach((nd) => {
    let c = nd.y0;
    ['prod', 'imp'].forEach((f) => { const s = CL[f].segs.find((q) => q.d === nd.d); const h = s.y1 - s.y0; if (h > 0) { band(xL + bw, s.y0, s.y1, xM, c, c + h, nd.d, f); c += h; } });
    c = nd.y0;
    DER.forEach((f) => { const s = CR[f].segs.find((q) => q.d === nd.d); const h = s.y1 - s.y0; if (h > 0) { band(xM + 2 * bw, c, c + h, xR, s.y0, s.y1, nd.d, f); c += h; } });
  });
  const barra = (x, y0, y1, d, f, html) => {
    hover(svg.append('rect').attr('x', x).attr('y', y0).attr('width', bw).attr('height', Math.max(0.6, y1 - y0)).attr('fill', d.col), html);
    if (E.est && f && d[f].e & EST) svg.append('rect').attr('x', x).attr('y', y0).attr('width', bw).attr('height', Math.max(0.6, y1 - y0)).attr('fill', tr.est).attr('pointer-events', 'none');
  };
  [[CL, xL], [CR, xR]].forEach(([C, x]) => Object.values(C).forEach((B) => B.segs.forEach((s) => { if (s.y1 > s.y0) barra(x, s.y0, s.y1, s.d, s.f, tipFlujo(s.d, s.f)); })));
  nodos.forEach((nd) => {
    if (nd.src > 0) barra(xM, nd.y0, nd.y0 + nd.src, nd.d, null, tipNodo(nd.d));
    if (nd.use > 0) barra(xM + bw, nd.y0, nd.y0 + nd.use, nd.d, null, tipNodo(nd.d));
    svg.append('line').attr('x1', xM + bw).attr('x2', xM + bw).attr('y1', nd.y0).attr('y2', nd.y0 + Math.max(nd.src, nd.use)).attr('stroke', '#fff').attr('stroke-width', 1);
    svg.append('text').attr('class', 'be-nodo').attr('x', xM + bw).attr('y', nd.y0 - fH * 0.45).attr('text-anchor', 'middle').text(nd.d.nom);
  });
  svg.append('text').attr('class', 'be-col').attr('x', xL + bw).attr('y', F.fe).attr('text-anchor', 'end').text(t('de dónde sale', 'where it comes from').toUpperCase());
  svg.append('text').attr('class', 'be-col').attr('x', xR).attr('y', F.fe).attr('text-anchor', 'start').text(t('a dónde va', 'where it goes').toUpperCase());
  svg.append('text').attr('class', 'be-col').attr('x', xM + bw).attr('y', F.fe).attr('text-anchor', 'middle').text(UNI(E).toUpperCase());
  function rotulos(C, fs, izq) {
    const items = [];
    fs.forEach((f) => {
      const B = C[f];
      items.push(estrecho ? { y: B.top - fH * 0.6, h: fH * 2.4, cab: true, f } : { y: B.top - fH * 0.15, h: fH * 1.3, cab: true, f });
      B.segs.forEach((s) => { const txt = segTxt(s.d, s.f); if (txt) items.push({ y: s.y1 > s.y0 ? xm(s.y0, s.y1) : B.bot + fS * 0.4, h: fS * 1.28, txt, s, gris: s.d[s.f].v == null || s.d[s.f].v < 0 }); });
    });
    apartar(items, F.fe * 1.5, H - 2);
    const x = izq ? xL - 8 : xR + bw + 8, anc = izq ? 'end' : 'start';
    items.forEach((it) => {
      if (it.cab) {
        const tx = svg.append('text').attr('class', `be-cab${!sinTot(it.f) && (T[it.f].v == null || T[it.f].e & PARC) ? ' gris' : ''}`).attr('x', x).attr('y', it.yy).attr('text-anchor', anc);
        if (estrecho) { tx.append('tspan').attr('x', x).attr('dy', '-0.25em').text(NOMF_C[it.f]); tx.append('tspan').attr('x', x).attr('dy', '1.15em').text(cabVal(it.f)); }
        else tx.attr('dy', '0.35em').text(cabTxt(it.f));
        if (sinTot(it.f)) hover(tx, `<b>${NOMF[it.f]}</b> · ${E.a}<br>${t('La base no publica el total fósil de los búnkeres: cada combustible lleva su cifra y el visor no las suma.', 'The dataset does not publish the fossil total of bunkers: each fuel carries its own figure and the viewer does not add them up.')}`);
        if (T[it.f].e & PARC) hover(tx, `<b>${NOMF[it.f]}</b> · ${E.a}<br>${t('Cota mínima: la base aún no tiene cifra de', 'Lower bound: the dataset has no figure yet for')} ${D.filter((d) => d[it.f].v == null).map((d) => d.nom).join(', ') || t('algún combustible', 'some fuel')}.`);
        return;
      }
      svg.append('text').attr('class', `be-seg${it.gris ? ' gris' : ''}`).attr('x', x).attr('y', it.yy).attr('dy', '0.35em').attr('text-anchor', anc).text(it.txt);
      if (it.s && it.s.y1 > it.s.y0 && Math.abs(it.yy - it.y) > 1.5) {
        const xa = izq ? xL - 6 : xR + bw + 6, xb = izq ? xL - 1 : xR + bw + 1;
        svg.append('path').attr('d', `M${xa},${it.yy}L${xb},${it.y}`).attr('stroke', '#a9adb3').attr('fill', 'none').attr('stroke-width', 1);
      }
    });
  }
  rotulos(CL, ['prod', 'imp'], true);
  rotulos(CR, DER, false);
}

function htmlCO2(E) {
  const iso = E.iso, y = E.a;
  const p = porIso.get(iso), tot = E.comb === 'total';
  const c = (sid) => (sid ? porHabE(E, val(sid, iso, y), iso, y) : NADA);
  const lista = tot ? COMB : COMB.filter(([k]) => k === E.comb);
  const filas = [];
  lista.forEach(([k, nom, col]) => {
    const x = CO2_EXTRACCION ? c(sidExtr(k)) : null, q = c(CO2_TER[k]);
    filas.push({ nom, col, x, q, sid: CO2_TER[k], sidX: sidExtr(k) });
  });
  if (tot) filas.push({ nom: OTROS[1], col: OTROS[2], x: null, q: c(CO2_TER.otros), sinX: true });
  const xTot = tot && CO2_EXTRACCION ? c(sidExtr('total')) : null;
  const sumas = tot ? [{ nom: t('combustión', 'combustion'), sub: t('carbón, petróleo, gas y otros', 'coal, oil, gas and other'), r: c('co2_combustion') },
    { nom: t('antorchas', 'flaring'), r: c('co2_antorcha'), col: '#e3a92f', fuera: true }, { nom: t('cemento', 'cement'), r: c('co2_cemento'), col: '#9a948a', fuera: true },
    { nom: t('CO2 fósil', 'fossil CO2'), sub: t('todo lo anterior', 'all of the above'), r: c('co2_fosil') }]
    : [{ nom: t('toda la combustión', 'all combustion'), r: c('co2_combustion'), contexto: true }];
  const max = d3.max([...filas.flatMap((f) => [f.x?.v, f.q.v]), xTot?.v, ...sumas.map((s) => s.r.v)].filter((v) => v > 0)) || 1;
  const bar = (r, col, op = 1) => (r && r.v > 0 ? `<b class="${E.est && r.e & EST ? 'est' : ''}" style="width:${Math.max(0.6, (100 * r.v) / max).toFixed(2)}%;background:${col};opacity:${op}"></b>` : '');
  const v = (r) => (r == null || r.v == null ? `<em>${t('sin cifra', 'no figure')}</em>` : fmt(r.v));
  const tipo = (txt) => `<span class="ti">${txt}</span>`;
  let h = `<div class="be-co2-cab"><h4>CO2 <small>${UNI_C(E)}</small></h4>${CO2_EXTRACCION ? `<span class="be-co2-ley"><span>${cuad('#15181e')}${t('de lo extraído', 'extracted')}</span><span>${cuad('#15181e', 0.4)}${t('quemado en el país', 'burnt in the country')}</span></span>` : ''}</div><div class="be-tabla">`;
  filas.forEach((f) => {
    const dos = CO2_EXTRACCION && !f.sinX;
    h += `<span class="n${dos ? ' dos' : ''}">${cuad(f.col)}${f.nom}</span>`;
    if (dos) h += `${tipo(t('extraído', 'extracted'))}<span class="b">${bar(f.x, f.col)}</span><span class="v">${v(f.x)}</span>`;
    h += `${tipo(t('quemado', 'burnt'))}<span class="b">${bar(f.q, f.col, 0.42)}</span><span class="v">${v(f.q)}</span>`;
  });
  h += '<span class="sep"></span>';
  if (xTot) h += `<span class="n">${t('total', 'total')}</span>${tipo(t('extraído', 'extracted'))}<span class="b">${bar(xTot, '#15181e')}</span><span class="v">${xTot.v == null ? `<em title="${t('Falta la fila de algún combustible en la base', 'A fuel has no row in the dataset')}">${t('sin total', 'no total')}</em>` : fmt(xTot.v)}</span>`;
  sumas.forEach((s, i) => {
    if (s.fuera && !sumas[i - 1]?.fuera) h += `<span class="sub">${t('fuera de la energía consumida', 'not from energy consumed')}</span>`;
    h += `<span class="n${s.contexto ? ' ctx' : ''}"${s.sub ? ` title="${s.sub}"` : ''}>${s.col ? cuad(s.col) : ''}${s.nom}</span>${tipo(s.fuera || s.nom === t('CO2 fósil', 'fossil CO2') ? '' : t('quemado', 'burnt'))}<span class="b">${bar(s.r, s.col || '#15181e', s.fuera ? 0.75 : s.contexto ? 0.3 : 0.42)}</span><span class="v${s.contexto ? ' ctx' : ''}">${v(s.r)}</span>`;
  });
  h += '</div>';
  if (CO2_EXTRACCION) {
    h += `<p class="be-co2-nota">${notaFactores(iso, lista.map(([k]) => k))}</p><p class="be-co2-nota lim">${lineaLim()}</p>`
      + `<p class="be-co2-nota">${t('CHE no tiene el CO2 de consumo (el de lo que el país consume, emitido también fuera).', 'CHE does not have consumption-based CO2 (what the country consumes, also emitted abroad).')} ${btnTxt('co2', t('Las tres maneras', 'The three ways'))}</p>`;
  } else h += `<p class="be-co2-nota">${t('La base de emisiones no da el CO2 de lo que extrae cada país.', 'The emissions dataset does not give the CO2 of what each country extracts.')}</p>`;
  const U = UNI_C(E);
  const de = (sid) => (sid ? { [DE]: [{ cols: ['valor'], sids: [sid], iso, anios: [y] }] } : { [DE]: [] });
  const csv = [...filas.flatMap((f) => [f.x ? { pais: p.es, iso3: iso, anio: y, combustible: f.nom, flujo: 'co2_extraido', valor: f.x.v, unidad: U, estimado: f.x.e & EST ? 'sí' : 'no', ...de(f.sidX) } : null,
    { pais: p.es, iso3: iso, anio: y, combustible: f.nom, flujo: 'co2_quemado_en_el_pais', valor: f.q.v, unidad: U, estimado: f.q.e & EST ? 'sí' : 'no', ...de(f.sid) }]).filter(Boolean),
  ...(xTot ? [{ pais: p.es, iso3: iso, anio: y, combustible: 'total', flujo: 'co2_extraido', valor: xTot.v, unidad: U, estimado: xTot.e & EST ? 'sí' : 'no', ...de(sidExtr('total')) }] : []),
  ...sumas.map((s) => ({ pais: p.es, iso3: iso, anio: y, combustible: s.nom, flujo: 'co2_quemado_en_el_pais', valor: s.r.v, unidad: U, estimado: s.r.e & EST ? 'sí' : 'no', ...de(null) }))];
  return { html: `<div class="be-co2">${h}</div>`, filas: csv };
}

export async function espejoEnergia(cont, o) {
  const isos = (o.isos || []).filter((i) => porIso.has(i));
  const a0 = o.a0, a1 = o.a1;
  const E = estado({ ...o, iso: isos[0] });
  const tot = E.comb === 'total', co2 = o.medida === 'co2' && !!CO2_EXTRACCION;
  const multi = isos.length > 1;
  const lista = combs(E);
  if (co2) await Promise.all([cargarPaneles([...lista.map(([c]) => sidExtr(c)), ...lista.map(([c]) => CO2_TER[c]), ...(tot ? [sidExtr('total'), 'co2_otros', 'co2_combustion'] : []), 'pob']), cargarDesc()]);
  else await cargarPaneles([...panelesEne(E), 'pob']);
  const nombres = isos.map((i) => nombre(porIso.get(i))).join(', ');
  const deC = tot ? '' : ` (${NOMC[E.comb]})`;
  const titulo = co2 ? t(`<b>${nombres}</b>: CO2 de lo extraído y de lo quemado${deC}, <b>${a0}–${a1}</b>`, `<b>${nombres}</b>: extracted and burnt CO2${deC}, <b>${a0}–${a1}</b>`)
    : multi ? t(`<b>${nombres}</b>: ${CON_ART[E.comb]} que extraen y que consumen, <b>${a0}–${a1}</b>`, `<b>${nombres}</b>: the ${NOMC[E.comb]} they extract and consume, <b>${a0}–${a1}</b>`)
      : t(`<b>${nombres}</b>: ${CON_ART[E.comb]} que extrae y que consume, <b>${a0}–${a1}</b>`, `<b>${nombres}</b>: the ${NOMC[E.comb]} it extracts and consumes, <b>${a0}–${a1}</b>`);
  const U = co2 ? UNI_C(E) : UNI(E);
  const Ds = isos.map((iso) => datosEspejo(E, iso, a0, a1, co2, lista, tot));
  const filas = Ds.flatMap((d) => d.csv);
  if (!Ds.some((d) => d.hay)) {
    const vacio = { titulo: t(`Sin cifras de ${NOMC[E.comb]} de ${nombres} entre ${a0} y ${a1}`, `No ${NOMC[E.comb]} figures for ${nombres} between ${a0} and ${a1}`), texto: t('Prueba otro tramo, otro combustible u otro país.', 'Try another span, fuel or country.') };
    const res = { titulo, filas, leyenda: '', nota: '', vacio };
    await fuentes();
    const el = typeof cont === 'function' ? cont(res) : cont;
    if (el) prepararCont(el).innerHTML = vacioHtml(vacio.titulo, vacio.texto);
    return res;
  }
  const verNeto = Ds.some((d) => d.verNeto);
  const arribaTxt = co2 ? t('CO2 de lo extraído', 'extracted CO2') : t('extracción', 'extraction');
  const abajoTxt = co2 ? t('CO2 quemado en el país', 'CO2 burnt in the country') : t('consumo aparente', 'apparent consumption');
  const leyenda = `<div class="be-ley">${(tot ? [...COMB, ...(co2 ? [OTROS] : [])] : lista).map(([, nom, col]) => `<span>${cuad(col)}${nom}</span>`).join('')}`
    + `<span>${cuad('#8a8f98')}${t('arriba', 'above')}: ${arribaTxt}</span><span>${cuad('#8a8f98', 0.45)}${t('abajo', 'below')}: ${abajoTxt}</span>`
    + (verNeto ? `<span>${muestra('#15181e', '', true)}${t('comercio neto = exportación − importación', 'net trade = exports − imports')}</span>` : '')
    + (tot ? `<span>${muestra('#15181e', '1.5 2')}${co2 ? t('totales de la base; a trazos, cota mínima', 'dataset totals; dashed, lower bound') : t('total de la base; a trazos, cota mínima (algún combustible aún sin cifra)', 'dataset total; dashed, lower bound (some fuel without a figure yet)')}</span>` : '')
    + (E.est ? `<span>${cuad('#8a8f98', 1, 'rayado')}${t('cifra estimada', 'estimated figure')}</span>` : '') + '</div>';
  const notas = [];
  Ds.forEach((d) => {
    const pre = multi ? `${nombre(d.p)}: ` : '';
    if (d.nParc) notas.push(nota1(pre + t(`Contorno a trazos, cota mínima (algún combustible aún no tiene cifra en la base): ${d.tramosParc}.`, `Dashed outline, lower bound (some fuel has no figure yet in the dataset): ${d.tramosParc}.`)));
    if (d.nNetoP) notas.push(nota1(pre + t(`${d.nNetoP} años sin comercio neto: la importación o la exportación total es una cota mínima, y la resta de dos cotas no es una cifra${tot ? '; por combustible se ve el de cada uno' : ''}.`, `${d.nNetoP} years without net trade: total imports or exports are a lower bound, and the difference of two bounds is not a figure${tot ? '; each fuel shows its own' : ''}.`)));
  });
  if (co2) notas.push(`<span class="be-nota">${notaFactores(multi ? null : isos[0], lista.map(([c]) => c))}</span>`, `<span class="be-nota">${lineaLim(multi ? null : isos[0])}</span>`);
  if (co2 && tot) notas.push(nota1(t('Abajo entran también los otros fósiles.', 'Below also includes other fossil fuels.')));
  const nota = notas.length ? `<div class="be-ley be-notas">${notas.join('')}</div>` : '';
  const res = { titulo, filas, leyenda, nota, vacio: null };
  await fuentes();
  const el = typeof cont === 'function' ? cont(res) : cont;
  if (!el) return res;
  medirLetra();
  prepararCont(el);
  const maxUpDe = (d) => d3.max(d.filas, (r) => Math.max(r.up, r.ta.v ?? 0, r.neto.v ?? 0)) || 1;
  const maxDnDe = (d) => d3.max(d.filas, (r) => Math.max(r.dn, r.tb.v ?? 0, -(r.neto.v ?? 0))) || 1;
  const comun = multi && o.ejes !== 'propio' ? { up: d3.max(Ds, maxUpDe), dn: d3.max(Ds, maxDnDe) } : null;
  const G = { E, a0, a1, co2, tot, U, arribaTxt, abajoTxt, anio: o.anio, lista };
  if (!multi) {
    dibujarEspejo(el, Ds[0], { ...G, maxUp: maxUpDe(Ds[0]), maxDn: maxDnDe(Ds[0]) });
    return res;
  }
  const n = Ds.length, Wc = el.clientWidth;
  const cols = Wc < 520 ? 1 : n === 2 ? 2 : n === 3 ? (Wc >= 900 ? 3 : 2) : n <= 4 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  el.style.display = 'grid';
  el.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
  el.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
  el.style.gap = '8px 14px';
  Ds.forEach((d) => {
    const pn = document.createElement('div');
    pn.className = 'be-panel';
    pn.innerHTML = `<div class="be-panel-t">${nombre(d.p)}</div><div class="be-panel-plot"></div>`;
    el.append(pn);
  });
  Ds.forEach((d, i) => {
    const plot = el.children[i].querySelector('.be-panel-plot');
    if (!d.hay) { plot.innerHTML = vacioHtml(t(`Sin cifras entre ${a0} y ${a1}`, `No figures between ${a0} and ${a1}`), ''); return; }
    dibujarEspejo(plot, d, { ...G, maxUp: comun ? comun.up : maxUpDe(d), maxDn: comun ? comun.dn : maxDnDe(d) });
  });
  return res;
}

function datosEspejo(E, iso, a0, a1, co2, lista, tot) {
  const p = porIso.get(iso);
  const porHab = (r, i, y) => porHabE(E, r, i, y);
  const ene = (c, f) => (y) => porHab(flujoPJ(c, f, iso, y), iso, y);
  const pan = (sid) => (y) => porHab(val(sid, iso, y), iso, y);
  const arriba = lista.map(([c, nom, col]) => ({ c, nom, col, get: co2 ? pan(sidExtr(c)) : ene(c, 'prod') }));
  const abajo = [...lista.map(([c, nom, col]) => ({ c, nom, col, get: co2 ? pan(CO2_TER[c]) : ene(c, 'cons') })), ...(co2 && tot ? [{ c: 'otros', nom: OTROS[1], col: OTROS[2], get: pan(CO2_TER.otros) }] : [])];
  const totA = tot ? (co2 ? pan(sidExtr('total')) : ene('total', 'prod')) : arriba[0].get;
  const totB = tot ? (co2 ? pan('co2_combustion') : ene('total', 'cons')) : abajo[0].get;
  const netoDe = (y) => {
    if (co2) return NADA;
    const ex = ene(E.comb, 'exp')(y), im = ene(E.comb, 'imp')(y);
    if (ex.v == null || im.v == null) return { v: null, e: (ex.e | im.e) & PARC };
    if ((ex.e | im.e) & PARC) return { v: null, e: PARC };
    return { v: ex.v - im.v, e: ex.e | im.e };
  };
  const filas = d3.range(a0, a1 + 1).map((y) => {
    const r = { y, A: arriba.map((l) => l.get(y)), B: abajo.map((l) => l.get(y)), ta: totA(y), tb: totB(y), neto: netoDe(y) };
    let s = 0; r.pa = r.A.map((q) => { const s0 = s; if (q.v > 0) s += q.v; return [s0, s]; }); r.up = s;
    s = 0; r.pb = r.B.map((q) => { const s0 = s; if (q.v > 0) s += q.v; return [s0, s]; }); r.dn = s;
    return r;
  });
  const hay = filas.some((r) => r.A.some((q) => q.v != null) || r.B.some((q) => q.v != null));
  const U = co2 ? UNI_C(E) : UNI(E);
  const csv = filas.map((r) => {
    const o = { pais: p.es, iso3: iso, anio: r.y, unidad: U };
    arriba.forEach((l, i) => { o[`${co2 ? 'co2_extraido' : 'extraccion'}_${l.c}`] = r.A[i].v; o[`${co2 ? 'co2_extraido' : 'extraccion'}_${l.c}_estimado`] = r.A[i].e & EST ? 'sí' : 'no'; });
    abajo.forEach((l, i) => { o[`${co2 ? 'co2_quemado' : 'consumo_aparente'}_${l.c}`] = r.B[i].v; o[`${co2 ? 'co2_quemado' : 'consumo_aparente'}_${l.c}_estimado`] = r.B[i].e & EST ? 'sí' : 'no'; });
    if (tot) { o[co2 ? 'co2_extraido_total' : 'extraccion_total'] = r.ta.v; o[co2 ? 'co2_combustion' : 'consumo_aparente_total'] = r.tb.v; if (!co2) o.total_parcial = (r.ta.e | r.tb.e) & PARC ? 'sí' : 'no'; }
    if (!co2) o.comercio_neto = r.neto.v;
    return o;
  });
  const esParc = (r) => !!((r.ta.e | r.tb.e) & PARC) && (r.ta.v != null || r.tb.v != null);
  const nParc = tot ? filas.filter(esParc).length : 0;
  const tramosParc = tot ? filas.filter(esParc).reduce((o, r) => { const u = o[o.length - 1]; if (u && u[1] === r.y - 1) u[1] = r.y; else o.push([r.y, r.y]); return o; }, []).map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(', ') : '';
  const nNetoP = filas.filter((r) => r.neto.e & PARC).length;
  const verNeto = !co2 && filas.some((r) => r.neto.v != null);
  return { iso, p, filas, arriba, abajo, hay, csv, nParc, tramosParc, nNetoP, verNeto };
}

function dibujarEspejo(cont, d, G) {
  const { E, a0, a1, co2, tot, U, arribaTxt, abajoTxt, maxUp, maxDn } = G;
  const { p, filas, arriba, abajo, verNeto } = d;
  const { svg, W, H } = svgEn(cont);
  const tr = tramas(svg);
  const ult = (get) => { for (let i = filas.length - 1; i >= 0; i--) { const q = get(filas[i]); if (q && q.v != null) return { r: filas[i], q }; } return null; };
  const fin = [];
  const uA = ult((r) => r.ta), uB = ult((r) => r.tb), uN = verNeto ? ult((r) => r.neto) : null;
  const finTxt = (a, b) => ({ a, b, txt: `${a} ${b}` });
  if (uA) fin.push({ ...finTxt(arribaTxt, `${fmt(uA.q.v)}${uA.q.e & PARC ? '*' : ''}${uA.r.y !== a1 ? ` (${uA.r.y})` : ''}`), val: uA.q.v, clase: 'be-fin' });
  if (uB) fin.push({ ...finTxt(abajoTxt, `${fmt(uB.q.v)}${uB.q.e & PARC ? '*' : ''}${uB.r.y !== a1 ? ` (${uB.r.y})` : ''}`), val: -uB.q.v, clase: 'be-fin' });
  if (uN) fin.push({ ...finTxt(t('neto', 'net'), `${signo(uN.q.v)}${uN.r.y !== a1 ? ` (${uN.r.y})` : ''}`), val: uN.q.v, clase: 'be-fin neto' });
  const capR = W < 520 ? 0.36 : 0.3, anchoUna = W * capR - F.fe * 1.2;
  const anchoFin = fin.length ? d3.max(fin, (f) => { const w = anchoTxt(f.txt, F.fe, 'txt', 600); return w <= anchoUna ? w : Math.max(anchoTxt(f.a, F.fe, 'txt', 600), anchoTxt(f.b, F.fe, 'txt', 600)); }) : 0;
  const m = { t: Math.round(F.fe * 1.2), b: Math.round(F.fe * 2.3), r: Math.min(Math.round(W * capR), Math.ceil(anchoFin) + Math.round(F.fe * 1.2)), l: 40 };
  const y = d3.scaleLinear().domain([-maxDn, maxUp]).range([H - m.b, m.t]).nice();
  const nT = Math.max(3, Math.min(10, Math.floor((H - m.t - m.b) / (F.fe * 2.6))));
  const vals = y.ticks(nT);
  const fT = (v) => fmt(Math.abs(v));
  m.l = Math.ceil(d3.max(vals, (v) => anchoTxt(fT(v), F.fe)) || 16) + 12;
  const x = d3.scaleLinear().domain([a0, a1]).range([m.l, W - m.r]);
  svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(vals).tickSize(-(W - m.l - m.r)).tickFormat(''));
  svg.append('g').attr('class', 'eje').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(vals).tickFormat(fT).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
  const medio = (yy) => [x(Math.max(a0, yy - 0.5)), x(Math.min(a1, yy + 0.5))];
  const capas = (L, pila, signoY, op, lado) => L.forEach((l, i) => {
    const def = (r) => lado(r)[i].v != null && lado(r)[i].v >= 0;
    const runs = []; let cur = null;
    filas.forEach((r) => { if (def(r)) { if (!cur) { cur = []; runs.push(cur); } cur.push(r); } else cur = null; });
    runs.forEach((run) => {
      if (run.length === 1) { const [x0, x1] = medio(run[0].y); svg.append('rect').attr('x', x0).attr('width', Math.max(1.5, x1 - x0)).attr('y', y(signoY * pila(run[0])[i][signoY > 0 ? 1 : 0])).attr('height', Math.abs(y(pila(run[0])[i][1]) - y(pila(run[0])[i][0]))).attr('fill', l.col).attr('opacity', op); return; }
      svg.append('path').attr('d', d3.area().x((r) => x(r.y)).y0((r) => y(signoY * pila(r)[i][0])).y1((r) => y(signoY * pila(r)[i][1]))(run)).attr('fill', l.col).attr('opacity', op);
    });
    if (E.est) filas.forEach((r) => { const q = lado(r)[i]; if (q.v > 0 && q.e & EST) { const [x0, x1] = medio(r.y); const ya = y(signoY * pila(r)[i][0]), yb = y(signoY * pila(r)[i][1]); svg.append('rect').attr('x', x0).attr('width', Math.max(1, x1 - x0)).attr('y', Math.min(ya, yb)).attr('height', Math.abs(yb - ya)).attr('fill', tr.est).attr('pointer-events', 'none'); } });
  });
  capas(arriba, (r) => r.pa, 1, 0.92, (r) => r.A);
  capas(abajo, (r) => r.pb, -1, 0.45, (r) => r.B);
  const contorno = (get, sg) => {
    const pts = filas.map((r) => { const q = get(r); return q.v != null && q.v >= 0 ? { x: x(r.y), y: y(sg * q.v), parc: !!(q.e & PARC) } : null; });
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1]; if (!a || !b) continue;
      svg.append('line').attr('x1', a.x).attr('y1', a.y).attr('x2', b.x).attr('y2', b.y).attr('stroke', '#15181e').attr('stroke-width', a.parc || b.parc ? 1.4 : 1.1).attr('stroke-dasharray', a.parc || b.parc ? '2 2.5' : null);
    }
  };
  if (tot) { contorno((r) => r.ta, 1); contorno((r) => r.tb, -1); }
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', '#15181e').attr('stroke-width', 1.4);
  if (verNeto) {
    const lw = Math.max(2.2, F.fe / 5.5);
    const runs = []; let cur = null;
    filas.forEach((r) => { if (r.neto.v != null) { if (!cur) { cur = []; runs.push(cur); } cur.push(r); } else cur = null; });
    const ln = d3.line().x((r) => x(r.y)).y((r) => y(r.neto.v));
    runs.forEach((run) => {
      if (run.length === 1) { svg.append('circle').attr('cx', x(run[0].y)).attr('cy', y(run[0].neto.v)).attr('r', lw * 1.1).attr('fill', '#15181e').attr('stroke', '#fff').attr('stroke-width', 1.5); return; }
      svg.append('path').attr('d', ln(run)).attr('fill', 'none').attr('stroke', '#fff').attr('stroke-width', lw + 3.2).attr('stroke-linejoin', 'round');
      svg.append('path').attr('d', ln(run)).attr('fill', 'none').attr('stroke', '#15181e').attr('stroke-width', lw).attr('stroke-linejoin', 'round');
      if (E.est) for (let i = 0; i < run.length - 1; i++) if ((run[i].neto.e | run[i + 1].neto.e) & EST) svg.append('path').attr('d', ln([run[i], run[i + 1]])).attr('fill', 'none').attr('stroke', '#fff').attr('stroke-width', lw * 0.55).attr('stroke-dasharray', '3 3');
    });
  }
  ejeAnios(svg, x, H - m.b, a0, a1);
  const cif = co2 ? cifrasCO2(E, d.iso) : cifrasFlujos(E, d.iso, '', SIN_BUNK);
  franjaAvisos(svg, x, H - m.b, avisosDe(cif, a0, a1), a0, a1);
  if (Number.isFinite(G.anio) && G.anio >= a0 && G.anio <= a1) {
    svg.append('line').attr('x1', x(G.anio)).attr('x2', x(G.anio)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#ee5a24').attr('stroke-width', 1.6).attr('pointer-events', 'none');
    svg.append('text').attr('class', 'be-fin').attr('x', x(G.anio)).attr('y', H - m.b - 4).attr('text-anchor', G.anio > (a0 + a1) / 2 ? 'end' : 'start').attr('dx', G.anio > (a0 + a1) / 2 ? -4 : 4).attr('pointer-events', 'none').text(G.anio);
  }
  svg.append('text').attr('class', 'be-lado').attr('x', m.l + 8).attr('y', m.t + F.fl * 1.1).text(`↑ ${arribaTxt}`);
  svg.append('text').attr('class', 'be-lado').attr('x', m.l + 8).attr('y', H - m.b - F.fl * 0.7).text(`↓ ${abajoTxt}`);
  svg.append('text').attr('class', 'g-unidad').attr('x', W - m.r).attr('y', m.t + F.fe * 0.4).attr('text-anchor', 'end').attr('fill', '#646a73').text(U);
  const cabeFin = m.r - 8;
  const its = fin.map((f) => { const dos = anchoTxt(f.txt, F.fe, 'txt', 600) > cabeFin; return { ...f, dos, y: y(f.val), h: F.fe * (dos ? 2.5 : 1.3) }; }).sort((a, b) => a.y - b.y);
  apartar(its, m.t, H - m.b);
  its.forEach((it) => {
    const tx = svg.append('text').attr('class', it.clase).attr('x', W - m.r + 6).attr('y', it.yy);
    if (!it.dos) { tx.attr('dy', '0.35em').text(it.txt); return; }
    tx.append('tspan').attr('x', W - m.r + 6).attr('dy', '-0.25em').text(it.a);
    tx.append('tspan').attr('x', W - m.r + 6).attr('dy', '1.15em').text(it.b);
  });
  const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#15181e').attr('stroke-width', 1).attr('stroke-dasharray', '3 3').style('display', 'none').attr('pointer-events', 'none');
  const linea = (l, q) => `<div class="t-fila"><i class="t-cuad" style="background:${l.col}"></i>${l.nom}: <span class="t-num">${q.v == null ? t('sin cifra', 'no figure') : fmt(q.v)}</span>${estTxt(q.e)}</div>`;
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', Math.max(1, W - m.l - m.r)).attr('height', Math.max(1, H - m.t - m.b)).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const yr = Math.max(a0, Math.min(a1, Math.round(x.invert(d3.pointer(ev)[0]))));
      const r = filas[yr - a0];
      regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
      const totL = (q, txt) => `<div class="t-proc"><b>${txt}</b>${tot ? `: <span class="t-num">${q.v == null ? t('sin total', 'no total') : fmt(q.v)}</span>${q.e & PARC ? ` <span class="t-parcial">${t('cota mínima', 'lower bound')}</span>` : ''}` : ''}</div>`;
      tip(`<b>${nombre(p)} · ${yr}</b> <span class="t-gris">${U}</span>${totL(r.ta, arribaTxt)}${arriba.map((l, i) => linea(l, r.A[i])).join('')}${totL(r.tb, abajoTxt)}${abajo.map((l, i) => linea(l, r.B[i])).join('')}`
        + (co2 ? '' : `<div class="t-proc">${t('comercio neto', 'net trade')}: <span class="t-num">${r.neto.v == null ? (r.neto.e & PARC ? t('no: resta de dos cotas', 'no: difference of two bounds') : t('sin cifra', 'no figure')) : signo(r.neto.v)}</span>${estTxt(r.neto.e)}</div>`) + tipAvisos(cif, yr), ev);
    })
    .on('mouseleave', () => { regla.style('display', 'none'); tip(null); });
}

const AZ = ['#d6e7f8', '#a3c8ee', '#5f9fe0', '#2d6ab0', '#17345a'];
const NA = ['#fcdccd', '#f6ab8a', '#ee5a24', '#c4421a', '#7f2a0f'];
const SIN = '#dcd7cc', NEUTRO = '#ffffff';
const UMBRAL = { neto: { pj: [1, 10, 100, 1000, 10000], gjh: [1, 10, 30, 100, 300] }, co2: { pj: [1, 10, 50, 200, 1000], gjh: [0.1, 1, 3, 10, 30] } };
const AUTO = [[0, 10, NA[3]], [10, 50, NA[2]], [50, 90, NA[0]], [90, 110, NEUTRO], [110, 200, AZ[0]], [200, 1000, AZ[2]], [1000, Infinity, AZ[4]]];
let MUNDO = null;
async function mundo() {
  if (!MUNDO) { const g = await geoMundo(); MUNDO = { type: 'FeatureCollection', features: g.fc.features.filter((f) => f.iso3 !== 'ATA') }; }
  return MUNDO;
}
function clasesSim(um) {
  const cl = [];
  for (let i = um.length - 1; i >= 0; i--) cl.push({ lo: -(um[i + 1] ?? Infinity), hi: -um[i], col: NA[i] });
  cl.push({ lo: -um[0], hi: um[0], col: NEUTRO, neutro: true });
  um.forEach((u, i) => cl.push({ lo: u, hi: um[i + 1] ?? Infinity, col: AZ[i] }));
  return cl;
}
export async function mapaFlujos(cont, o) {
  const med = ['neto', 'auto', 'co2'].includes(o.medida) && (o.medida !== 'co2' || CO2_EXTRACCION) ? o.medida : 'neto', co2 = med === 'co2';
  const E = estado(o, med);
  if (co2 && E.comb === 'total') E.comb = 'carbon';
  const y = E.a;
  const porHab = (r, i, yy) => porHabE(E, r, i, yy);
  await Promise.all([cargarPaneles([...panelesEne(E), 'pob', ...(co2 ? [sidExtr(E.comb), CO2_TER[E.comb]] : [])]), co2 ? cargarDesc() : null, mundo()]);
  const cb = NOMC[E.comb], del = E.comb === 'total' ? 'de la' : 'del';
  const titulo = {
    neto: t(`¿Quién exporta y quién importa <b>${cb}</b>? <b>${y}</b>`, `Who exports and who imports <b>${cb}</b>? <b>${y}</b>`),
    auto: t(`¿Quién extrae más <b>${cb}</b> ${del} que consume? <b>${y}</b>`, `Who extracts more <b>${cb}</b> than it consumes? <b>${y}</b>`),
    co2: t(`¿Quién extrae más CO2 del que quema? <b>${cb[0].toUpperCase() + cb.slice(1)}, ${y}</b>`, `Who extracts more CO2 than it burns? <b>${cb[0].toUpperCase() + cb.slice(1)}, ${y}</b>`),
  }[med];
  const U = co2 ? UNI_C(E) : UNI(E);
  const filas = indice.map((p) => {
    const iso = p.iso3, r = { p, iso };
    FLUJOS.forEach((f) => { const pj = flujoPJ(E.comb, f, iso, y); r[f] = { ...porHab(pj, iso, y), pj: pj.v }; });
    if (r.exp.v != null && r.imp.v != null) r.neto = (r.exp.e | r.imp.e) & PARC ? { v: null, e: PARC } : { v: r.exp.v - r.imp.v, e: r.exp.e | r.imp.e };
    else r.neto = { v: null, e: (r.exp.e | r.imp.e) & PARC };
    const pr = flujoPJ(E.comb, 'prod', iso, y), cs = flujoPJ(E.comb, 'cons', iso, y);
    if (pr.v == null || cs.v == null) r.auto = { v: null, e: (pr.e | cs.e) & PARC };
    else if ((pr.e | cs.e) & PARC) r.auto = { v: null, e: PARC };
    else if (!(cs.v > 0) || cs.v < 0.02 * pr.v) r.auto = { v: null, e: MAL };
    else r.auto = { v: (100 * pr.v) / cs.v, e: pr.e | cs.e };
    if (co2) {
      r.x = porHab(val(sidExtr(E.comb), iso, y), iso, y); r.q = porHab(val(CO2_TER[E.comb], iso, y), iso, y);
      r.co2 = r.x.v != null && r.q.v != null ? { v: r.x.v - r.q.v, e: r.x.e | r.q.e } : { v: null, e: 0 };
    }
    r.m = r[med];
    return r;
  });
  const conM = filas.filter((r) => r.m.v != null);
  const nParc = filas.filter((r) => r.m.v == null && r.m.e & PARC).length, nMal = filas.filter((r) => r.m.v == null && r.m.e & MAL).length;
  const cl = med === 'auto' ? AUTO.map(([lo, hi, col]) => ({ lo, hi, col, neutro: lo === 90 })) : clasesSim(UMBRAL[co2 ? 'co2' : 'neto'][E.u]);
  const claseDe = (v) => cl.findIndex((c) => (med === 'auto' ? v >= c.lo && v < c.hi : (c.neutro ? v > c.lo && v < c.hi : c.lo < 0 ? v > c.lo && v <= c.hi : v >= c.lo && v < c.hi)));
  conM.forEach((r) => { r.k = claseDe(r.m.v); });
  const cuenta = cl.map((_, i) => conM.filter((r) => r.k === i).length);
  const etqC = (c) => {
    if (med === 'auto') return c.hi === Infinity ? `> ${fmt(c.lo)} %` : `${fmt(c.lo)}–${fmt(c.hi)} %`;
    if (c.neutro) return `± ${fmt(c.hi)}`;
    const a = Math.min(Math.abs(c.lo), Math.abs(c.hi)), b = Math.max(Math.abs(c.lo), Math.abs(c.hi));
    return b === Infinity ? `> ${fmt(a)}` : `${fmt(a)}–${fmt(b)}`;
  };
  const csv = filas.filter((r) => FLUJOS.some((f) => r[f].v != null) || (co2 && (r.x.v != null || r.q.v != null))).map((r) => ({
    pais: r.p.es, iso3: r.iso, anio: y, combustible: E.comb, unidad: U,
    extraccion: r.prod.v, importacion: r.imp.v, exportacion: r.exp.v, consumo_aparente: r.cons.v, comercio_neto: r.neto.v, autosuficiencia_pct: r.auto.v,
    ...(co2 ? { co2_extraido: r.x.v, co2_quemado: r.q.v, co2_extraido_menos_quemado: r.co2.v } : {}),
    total_parcial: FLUJOS.some((f) => r[f].e & PARC) ? 'sí' : 'no', estimado: FLUJOS.some((f) => r[f].e & EST) || (co2 && r.co2.e & EST) ? 'sí' : 'no',
  }));
  const titCl = { neto: t(`exportación − importación, ${U}`, `exports − imports, ${U}`), auto: t('extracción ÷ consumo aparente', 'extraction ÷ apparent consumption'), co2: t(`CO2 extraído − quemado, ${U}`, `CO2 extracted − burnt, ${U}`) }[med];
  const leyenda = `<div class="be-ley be-clases"><span class="be-nota">${titCl}</span>`
    + `<span class="be-lado-l">${med === 'auto' ? t('consume más de lo que extrae', 'consumes more than it extracts') : med === 'co2' ? t('quema más', 'burns more') : t('importador neto', 'net importer')}</span>`
    + cl.map((c, i) => `<span title="${cuenta[i]} ${t('países', 'countries')}">${cuad(c.col, 1, c.neutro ? 'hueco' : '')}${etqC(c)} <small>${cuenta[i]}</small></span>`).join('')
    + `<span class="be-lado-l">${med === 'auto' ? t('extrae más', 'extracts more') : med === 'co2' ? t('extrae más', 'extracts more') : t('exportador neto', 'net exporter')}</span>`
    + `<span>${cuad(SIN)}${t('sin cifra', 'no figure')}</span>${E.est ? `<span>${cuad('#8a8f98', 1, 'rayado')}${t('alguna cifra estimada', 'an estimated figure')}</span>` : ''}</div>`;
  const notas = [];
  notas.push(`<span class="be-nota">${fmt(conM.length, 0)} ${t('países con cifra', 'countries with a figure')}</span>`);
  if (nParc) notas.push(nota1(t(`${nParc} sin color (rayado): algún combustible aún no tiene cifra en la base, los totales son cotas mínimas y su ${med === 'auto' ? 'cociente' : 'resta'} no vale`, `${nParc} uncoloured (hatched): some fuel has no figure yet in the dataset, totals are lower bounds and their ${med === 'auto' ? 'ratio' : 'difference'} is meaningless`)));
  if (nMal) notas.push(nota1(t(`${nMal} sin cociente: consumo aparente negativo o menor del 2 % de la extracción`, `${nMal} without ratio: apparent consumption negative or below 2 % of extraction`)));
  if (co2) notas.push(`<span class="be-nota">${notaFactores(null, [E.comb])}</span>`, `<span class="be-nota">${lineaLim()}</span>`);
  notas.push(`<span class="be-nota">${TACTIL.matches ? t('Toca un país para ver sus cifras; tócalo otra vez para ver su balance.', 'Tap a country to see its figures; tap it again to see its balance.') : t('Pulsa un país para ver su balance.', 'Click a country to see its balance.')}</span>`);
  const nota = `<div class="be-ley be-notas">${notas.join('')}</div>`;
  const res = { titulo, filas: csv, leyenda, nota, comb: E.comb, vacio: null };
  await fuentes();
  const dado = typeof cont === 'function' ? cont(res) : cont;
  if (!dado) return res;
  const elMapa = dado.cont || dado;
  const rk = dado.cont ? dado.ranking : o.ranking;
  medirLetra();
  const alPulsar = (iso) => { if (typeof o.alPulsar === 'function') o.alPulsar(iso); };
  prepararCont(elMapa);
  const fc = MUNDO;
  const { svg, W, H } = svgEn(elMapa);
  const tr = tramas(svg);
  const proj = d3.geoEqualEarth().fitExtent([[2, 2], [W - 2, H - 2]], fc);
  const path = d3.geoPath(proj);
  const porI = new Map(filas.map((r) => [r.iso, r]));
  const conIso = (f) => f.iso3 && porIso.has(f.iso3);
  const colorDe = (f) => { const r = porI.get(f.iso3); return r && r.m.v != null ? cl[r.k].col : SIN; };
  const fv = (c) => (c.v == null ? t('sin cifra', 'no figure') : fmt(c.v));
  const cifrasP = (iso) => (co2 ? cifrasCO2(E, iso) : cifrasFlujos(E, iso));
  const tipP = (r) => `<b>${nombre(r.p)}</b> · ${y} · ${NOMC[E.comb]}<br>${FLUJOS.map((f) => `${nomF[f]}: <span class="t-num">${fv(r[f])}</span>${r[f].e & PARC ? ` <span class="t-parcial">${t('cota mínima', 'lower bound')}</span>` : ''}`).join('<br>')} <span class="t-gris">${UNI(E)}</span>`
    + `<div class="t-proc">${t('comercio neto', 'net trade')}: <span class="t-num">${r.neto.v == null ? '—' : signo(r.neto.v)}</span><br>${t('autosuficiencia', 'self-sufficiency')}: <span class="t-num">${r.auto.v == null ? (r.auto.e & MAL ? t('no se calcula', 'not computed') : '—') : `${fmt(r.auto.v, 0)} %`}</span></div>`
    + (co2 ? `<div class="t-proc">${t('CO2 extraído', 'CO2 extracted')}: <span class="t-num">${fv(r.x)}</span><br>${t('CO2 quemado', 'CO2 burnt')}: <span class="t-num">${fv(r.q)}</span> <span class="t-gris">${U}</span>${(() => { const d = descPais(r.iso).find((q) => q.c === E.comb); return d ? `<br><span class="t-gris">${t('de la diferencia, por factores (1950–2024)', 'of the gap, due to factors (1950–2024)')}: ${fmt(d.parte_factores_pct, 1)} %</span>` : ''; })()}</div>` : '')
    + (FLUJOS.some((f) => r[f].e & EST) || (co2 && r.co2.e & EST) ? `<div class="t-proc"><span class="t-est">${t('con alguna cifra estimada', 'with an estimated figure')}</span></div>` : '') + tipAvisos(cifrasP(r.iso), y);
  svg.append('path').attr('d', path({ type: 'Sphere' })).attr('fill', '#f6f3ec').attr('stroke', '#d8d3c8');
  svg.append('g').selectAll('path').data(fc.features).join('path').attr('d', path).attr('fill', colorDe).attr('stroke', (f) => (colorDe(f) === NEUTRO ? '#c9c4b8' : '#fff')).attr('stroke-width', 0.6)
    .attr('class', (f) => (conIso(f) ? 'be-pais' : null))
    .on('mousemove', (ev, f) => { const r = conIso(f) && porI.get(f.iso3); if (r) tip(tipP(r), ev); else tip(null); })
    .on('mouseleave', () => tip(null))
    .on('click', (ev, f) => {
      if (!conIso(f)) return;
      if (tactilFl && !(ultToque.iso === f.iso3 && performance.now() - ultToque.t < 8000)) { ultToque = { iso: f.iso3, t: performance.now() }; return; }
      ultToque = { iso: null, t: 0 };
      alPulsar(f.iso3);
    });
  svg.append('g').attr('pointer-events', 'none').selectAll('path').data(fc.features.filter((f) => { const r = porI.get(f.iso3); return r && r.m.v == null && r.m.e & PARC; })).join('path').attr('d', path).attr('fill', tr.parc);
  if (E.est) svg.append('g').attr('pointer-events', 'none').selectAll('path').data(fc.features.filter((f) => { const r = porI.get(f.iso3); return r && r.m.v != null && r.m.e & EST; })).join('path').attr('d', path).attr('fill', tr.est);
  const deColor = (iso) => cifrasP(iso).filter((c) => co2 || (med === 'auto' ? /_(prod|cons)$/ : /_(imp|exp)$/).test(c.sid));
  marcasAviso(svg, fc.features.filter((f) => porI.get(f.iso3)?.m.v != null && hayAviso(deColor(f.iso3), y)).map((f) => path.centroid(f)).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b)), Math.max(7, Math.round(F.fe * 0.72)));
  if (o.iso) svg.append('g').attr('pointer-events', 'none').selectAll('path').data(fc.features.filter((f) => f.iso3 === o.iso)).join('path').attr('d', path).attr('fill', 'none').attr('stroke', '#15181e').attr('stroke-width', Math.max(1.8, F.fe / 6));
  if (!rk) return res;
  rk.innerHTML = '';
  const filasMax = Math.max(3, Math.floor((rk.clientHeight - F.fl * 4.4) / (TACTIL.matches ? Math.max(40, F.fl * 1.72) : F.fl * 1.72)));
  const fila = (r, i, txt, frac, col) => `<button type="button" class="be-r" data-iso="${r.iso}"${r.iso === o.iso ? ' aria-current="true"' : ''}><span class="i">${i + 1}</span><span class="nm">${nombre(r.p)}</span><span class="v">${txt}</span><i style="width:${Math.max(1, frac * 100).toFixed(1)}%;background:${col}"></i></button>`;
  let hr = '';
  if (med === 'auto') {
    const top = conM.length ? filas.filter((r) => r.cons.v > 0 && !(r.cons.e & PARC)).sort((a, b) => b.cons.v - a.cons.v).slice(0, filasMax) : [];
    hr = `<h4>${t('Mayores consumidores', 'Largest consumers')} <small>${t('y cuánto cubren con lo que extraen', 'and how much their extraction covers')}</small></h4>`
      + (top.map((r, i) => fila(r, i, r.auto.v == null ? '—' : `${fmt(r.auto.v, 0)} %`, Math.min(1, (r.auto.v || 0) / 200), r.auto.v == null ? SIN : cl[claseDe(r.auto.v)].col)).join('') || `<p class="be-nota">${t('Sin cifras.', 'No figures.')}</p>`)
      + `<p class="be-nota">${t('Barra hasta 200 %.', 'Bar up to 200 %.')}</p>`;
  } else {
    const n2 = Math.max(2, Math.floor(filasMax / 2));
    const pos = conM.filter((r) => r.m.v > 0).sort((a, b) => b.m.v - a.m.v).slice(0, n2), neg = conM.filter((r) => r.m.v < 0).sort((a, b) => a.m.v - b.m.v).slice(0, n2);
    const mx = d3.max([...pos, ...neg], (r) => Math.abs(r.m.v)) || 1;
    hr = `<h4>${co2 ? t('Extrae más CO2 del que quema', 'Extracts more CO2 than it burns') : t('Mayores exportadores netos', 'Largest net exporters')}</h4>${pos.map((r, i) => fila(r, i, signo(r.m.v), Math.abs(r.m.v) / mx, AZ[3])).join('') || `<p class="be-nota">${t('Ninguno con cifra.', 'None with a figure.')}</p>`}`
      + `<h4>${co2 ? t('Quema más CO2 del que extrae', 'Burns more CO2 than it extracts') : t('Mayores importadores netos', 'Largest net importers')}</h4>${neg.map((r, i) => fila(r, i, signo(r.m.v), Math.abs(r.m.v) / mx, NA[2])).join('') || `<p class="be-nota">${t('Ninguno con cifra.', 'None with a figure.')}</p>`}`
      + `<p class="be-nota">${U}</p>`;
  }
  rk.classList.add('be-rank');
  rk.innerHTML = hr;
  if (ESTRECHA.matches) rk.style.height = 'auto';
  rk.querySelectorAll('.be-r').forEach((b) => b.addEventListener('click', () => alPulsar(b.dataset.iso)));
  return res;
}
