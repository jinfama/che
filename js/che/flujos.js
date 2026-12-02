// CHE · flujos. La energía fósil de un país, de la extracción y las importaciones al consumo aparente y las
// exportaciones, con el CO2 de lo que extrae y el de lo que quema (Juan, 2-dic-2026: «una sección para los flujos de
// emisiones y energía!»; es la casa propia del antiguo análisis «extraer o quemar», quitado ese mismo día).
// Tres vistas: balance de un año, en el tiempo y mapa. Mismo aspecto que análisis (columna de vistas, columna de
// opciones, ventanas flotantes para los textos largos, «señalar lo estimado» apagado al abrir).
// El visor no estima: cada cifra es de data/che/panel tal como la deja la base. Lo único que hace, declarado al lector:
// por habitante (÷ población de la base del mismo año), exportación − importación, extracción ÷ consumo aparente,
// CO2 de lo extraído − CO2 quemado (siempre con la nota de los factores) y, en la lectura al pasar el ratón, lo que
// entra y lo que sale de un mismo combustible. Nunca suma combustibles: el total fósil es el que publica la base; un
// total parcial (ene_total_*, bandera 1: falta algún combustible) se marca con * o trazos, o queda fuera y se cuenta.
// Origen y destino no se fuerzan a cuadrar: no se dibuja ninguna partida para cuadrarlos. Nunca se interpola ni rellena.
import { arrancar, cargar, avisoProvisional, t, fmt, nombre, sinTildes, desRLE, tip, geoMundo } from './comun.js';

arrancar('flujos.html');
const indice = await cargar('indice.json');
const porIso = new Map(indice.map((p) => [p.iso3, p]));
await avisoProvisional(document.querySelector('.fl-lienzo'));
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

// ───────── datos ─────────
// {v, e}: v = la cifra o null; e = EST (la base la marca estimada), PARC (total de energía parcial), MAL (consumo que
// no sirve de denominador)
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
// banderas de la base: -1 sin cifra; en los totales de energía, 1 = total parcial; en lo demás, > 0 = estimada (en el
// CO2 de la combustión, 1 reestimado por CHE, 2 mezcla con estimación de CHE, 3 modelo de la fuente)
function val(sid, iso, y) {
  const q = P[sid]; if (!q) return NADA;
  const k = q.idx.get(iso); if (k == null) return NADA;
  const j = y - q.p.y0; if (j < 0 || j >= q.p.v[k].length) return NADA;
  const v = q.p.v[k][j]; if (v == null) return NADA;
  const f = q.fl[k][j];
  if (q.tot) return { v, e: f === 1 ? PARC : 0 };
  return { v, e: f > 0 ? EST : 0 };
}

const FLUJOS = ['prod', 'imp', 'exp', 'cons'];
const COMB = [['carbon', t('carbón', 'coal'), '#2a2a2a'], ['petroleo', t('petróleo', 'oil'), '#ee5a24'], ['gas', 'gas', '#4b92dc']];
const OTROS = ['otros', t('otros fósiles', 'other fossil'), '#9a948a'];
const NOMC = { carbon: t('carbón', 'coal'), petroleo: t('petróleo', 'oil'), gas: 'gas', total: t('energía fósil', 'fossil energy') };
const CON_ART = { carbon: t('el carbón', 'coal'), petroleo: t('el petróleo', 'oil'), gas: t('el gas', 'gas'), total: t('la energía fósil', 'fossil energy') };
const NOMF = { prod: t('Extracción', 'Extraction'), imp: t('Importación', 'Imports'), exp: t('Exportación', 'Exports'), cons: t('Consumo aparente', 'Apparent consumption') };
const nomF = { prod: t('extracción', 'extraction'), imp: t('importación', 'imports'), exp: t('exportación', 'exports'), cons: t('consumo aparente', 'apparent consumption') };
const sidE = (c, f) => `ene_${c}_${f}`;
const combs = () => (E.comb === 'total' ? COMB : COMB.filter(([k]) => k === E.comb));
const panelesEne = () => (E.comb === 'total' ? [...COMB.flatMap(([c]) => FLUJOS.map((f) => sidE(c, f))), ...FLUJOS.map((f) => `ene_total_${f}`)] : FLUJOS.map((f) => sidE(E.comb, f)));
// un flujo en PJ. El total es el de la base; es «estimado» si lo es alguna cifra de sus combustibles en ese flujo
function flujoPJ(c, f, iso, y) {
  if (c !== 'total') return val(sidE(c, f), iso, y);
  const r = { ...val(`ene_total_${f}`, iso, y) };
  if (r.v != null) COMB.forEach(([k]) => { if (val(sidE(k, f), iso, y).e & EST) r.e |= EST; });
  return r;
}
// por habitante: la cifra × 1e6 ÷ población de la base del mismo año (PJ → GJ por habitante; Mt CO2 → t por habitante)
function porHab(r, iso, y) {
  if (r.v == null || E.u !== 'gjh') return r;
  const p = val('pob', iso, y);
  return p.v > 0 ? { v: (r.v * 1e6) / p.v, e: r.e | p.e } : { v: null, e: r.e };
}
const UNI = () => (E.u === 'gjh' ? t('GJ por habitante', 'GJ per person') : 'PJ');
const UNI_C = () => (E.u === 'gjh' ? t('t CO2 por habitante', 't CO2 per person') : 'Mt CO2');

// CO2 quemado en el país (territorial) por combustible, de la base de emisiones
const CO2_TER = { carbon: 'co2_carbon', petroleo: 'co2_petroleo', gas: 'co2_gas', otros: 'co2_otros' };
// CO2 de lo extraído (capataz, 2-dic-2026): panel/co2_extraccion_{carbon,petroleo,gas,total}.json, Mt CO2, bandera 1 =
// la producción de ese año es estimada. El total solo existe donde la base tiene fila de los tres combustibles (no
// prueba un cero), así que se prefiere el de cada combustible y el total sale solo donde está. Va detrás de una
// constante: con null la capa desaparece sin pedir ficheros (preguntar por uno que no existe deja un 404 en la consola).
const CO2_EXTRACCION = 'co2_extraccion';
const sidExtr = (c) => (CO2_EXTRACCION ? `${CO2_EXTRACCION}_${c}` : null);
// los cuatro límites del CO2 de lo extraído: el texto de la base (campo «limites» del panel); en inglés, su traducción
const LIM_EN = '(a) a single factor for all coal (lignite would be 101 t/TJ); (b) potential CO2: it includes what ends up in non-energy uses; (c) without gas flared, which is not part of marketed production; (d) since 1950 territorial CO2 is that of the Global Carbon Project (GCP), with its own factors: see the decomposition.';
const LIM_CORTO = t('Límites: un solo factor para todo el carbón · CO2 potencial, con los usos no energéticos · sin antorchas · desde 1950 el CO2 quemado es el del Global Carbon Project, con sus factores.',
  'Limits: one factor for all coal · potential CO2, including non-energy uses · no flaring · since 1950 burnt CO2 is the Global Carbon Project\'s, with its own factors.');
// descomposición de la diferencia entre lo extraído y lo quemado: factores frente a comercio (capataz, 2-dic-2026)
const C_DESC = { coal: 'carbon', oil: 'petroleo', gas: 'gas' };
let DESC = null;
async function cargarDesc() { if (!DESC) DESC = await cargar('flujos/descomposicion.json').catch(() => ({ periodos: [], paises: [] })); return DESC; }
const descPais = (iso) => (DESC?.paises || []).filter((r) => r.iso3 === iso && C_DESC[r.combustible]).map((r) => ({ ...r, c: C_DESC[r.combustible] }));

// ───────── estado (URL) ─────────
const A0 = 1800, A1 = 2024;
const Q = new URLSearchParams(location.search);
const VISTAS = ['balance', 'tiempo', 'mapa'];
const ent = (k, def) => { const n = parseInt(Q.get(k), 10); return Number.isFinite(n) ? Math.max(A0, Math.min(A1, n)) : def; };
const E = {
  v: VISTAS.includes(Q.get('v')) ? Q.get('v') : 'balance',
  iso: porIso.has(Q.get('pais')) ? Q.get('pais') : 'GBR',
  comb: ['carbon', 'petroleo', 'gas', 'total'].includes(Q.get('comb')) ? Q.get('comb') : 'total',
  u: Q.get('u') === 'gjh' ? 'gjh' : 'pj',
  mt: Q.get('mt') === 'co2' && CO2_EXTRACCION ? 'co2' : 'ene',
  med: ['neto', 'auto', 'co2'].includes(Q.get('med')) && (Q.get('med') !== 'co2' || CO2_EXTRACCION) ? Q.get('med') : 'neto',
  a: ent('a', 1913), a0: ent('a0', A0), a1: ent('a1', A1),
  est: Q.get('est') === '1',
};
if (E.a1 - E.a0 < 5) { E.a0 = Math.max(A0, Math.min(E.a0, A1 - 5)); E.a1 = E.a0 + 5; }
if (E.v === 'mapa' && E.med === 'co2' && E.comb === 'total') E.comb = 'carbon';
function guardar() {
  const q = new URLSearchParams({ v: E.v, pais: E.iso, comb: E.comb, u: E.u });
  if (E.v === 'tiempo') { q.set('mt', E.mt); q.set('a0', E.a0); q.set('a1', E.a1); } else q.set('a', E.a);
  if (E.v === 'mapa') q.set('med', E.med);
  if (E.est) q.set('est', 1);
  history.replaceState(null, '', `?${q}`);
}

// ───────── columna de vistas ─────────
const ICON = {
  balance: '<svg viewBox="0 0 60 30"><g fill="none" stroke="#15181e" stroke-width="2"><rect x="3" y="3" width="5" height="14"/><rect x="3" y="21" width="5" height="6"/><rect x="52" y="3" width="5" height="9"/><rect x="52" y="16" width="5" height="11"/><path d="M8,10 C30,10 30,7 52,7"/><path d="M8,24 C30,24 30,21 52,21"/></g></svg>',
  tiempo: '<svg viewBox="0 0 60 30"><line x1="2" y1="15" x2="58" y2="15" stroke="#15181e" stroke-width="1.4"/><path class="rel" d="M2,15 L2,11 L16,8 L30,4 L44,7 L58,11 L58,15Z" fill="#15181e"/><path d="M2,17 L16,19 L30,23 L44,26 L58,22" fill="none" stroke="#15181e" stroke-width="2"/></svg>',
  mapa: '<svg viewBox="0 0 60 30"><g fill="none" stroke="#15181e" stroke-width="2"><ellipse cx="30" cy="15" rx="25" ry="12"/><path d="M30,3 C21,9 21,21 30,27 M30,3 C39,9 39,21 30,27 M5,15 L55,15"/></g></svg>',
};
const VISTA = [
  ['balance', t('Balance de un año', 'One-year balance'), t('de dónde sale y a dónde va la energía de un país, y su CO2', 'where a country\'s energy comes from and goes, and its CO2')],
  ['tiempo', t('En el tiempo', 'Over time'), t('extracción y consumo en espejo, con el comercio neto', 'extraction and consumption mirrored, with net trade')],
  ['mapa', t('Mapa', 'Map'), t('quién exporta y quién importa, o quién se basta', 'who exports and who imports, or who is self-sufficient')],
];
const modos = document.getElementById('modos');
const pintarModos = () => { modos.innerHTML = VISTA.map(([k, l, s]) => `<button type="button" data-m="${k}" aria-pressed="${k === E.v}">${ICON[k]}<span>${l}</span><small>${s}</small></button>`).join(''); };
pintarModos();
modos.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  E.v = b.dataset.m;
  if (E.v === 'mapa' && E.med === 'co2' && E.comb === 'total') E.comb = 'carbon';
  pintarModos(); centrarModo(); montar();
});
// móvil (2-dic-2026): las vistas son una fila de fichas que se desliza de lado (css/analisis.css); la elegida, a la vista
const ESTRECHA = window.matchMedia('(max-width: 760px)');
function centrarModo() {
  if (!ESTRECHA.matches) return;
  const b = modos.querySelector('[aria-pressed="true"]');
  if (b) modos.scrollTo({ left: b.offsetLeft - (modos.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
}
centrarModo();
// tacto: en el mapa, el primer toque en un país enseña sus cifras; el segundo abre su balance
let tactilFl = false, ultToque = { iso: null, t: 0 };
window.addEventListener('pointerdown', (e) => { tactilFl = e.pointerType !== 'mouse'; }, true);
const TACTIL = window.matchMedia('(pointer: coarse)');

// ───────── ventana flotante (como en análisis: los textos largos, fuera de la columna de opciones) ─────────
const dlg = document.createElement('dialog');
dlg.className = 'an-ventana';
dlg.setAttribute('aria-labelledby', 'an-ventana-t');
document.body.append(dlg);
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
function ventana(titulo, html) {
  dlg.innerHTML = `<header class="an-ventana-cab"><h2 id="an-ventana-t">${titulo}</h2><button type="button" class="an-ventana-x" aria-label="${t('Cerrar', 'Close')}">×</button></header><div class="an-ventana-cuerpo">${html}</div>`;
  dlg.querySelector('.an-ventana-x').addEventListener('click', () => dlg.close());
  tip(null);
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('.an-ventana-cuerpo').scrollTop = 0;
}
const btnInfo = (k, txt) => `<button type="button" class="an-info" data-info="${k}" aria-haspopup="dialog" title="${t('¿Qué es?', 'What is it?')}" aria-label="${t('¿Qué es?', 'What is it?')} ${txt}">?</button>`;
const btnTxt = (k, txt) => `<button type="button" class="an-info-txt" data-info="${k}" aria-haspopup="dialog">${txt}</button>`;
const limTexto = () => (IDIOMA_EN ? LIM_EN : P[sidExtr('carbon')]?.p.limites || '');
const IDIOMA_EN = t('es', 'en') === 'en';
const nota1 = (txt) => `<span class="nota aviso-parc">${txt}</span>`;

// tabla de la descomposición por periodos, y la fila del país
function tablaDesc(iso) {
  const per = DESC?.periodos || [];
  const orden = ['coal', 'oil', 'gas'];
  const filas = per.slice().sort((a, b) => orden.indexOf(a.combustible) - orden.indexOf(b.combustible) || a.periodo.localeCompare(b.periodo));
  let h = `<p class="nota">${t('Mt CO2, sumando los países con cifra de cada periodo.', 'Mt CO2, adding up the countries with figures in each period.')}</p><table class="che v-tabla fl-desc"><thead><tr><th>${t('Combustible', 'Fuel')}</th><th>${t('Periodo', 'Period')}</th><th>${t('Extraído', 'Extracted')}</th><th>${t('Quemado', 'Burnt')}</th><th>${t('Parte de factores', 'Factor share')}</th><th>${t('Factores, neto', 'Factors, net')}</th></tr></thead><tbody>`;
  h += filas.map((r) => `<tr><td>${NOMC[C_DESC[r.combustible]]}</td><td>${r.periodo.replace('-', '–')}</td><td class="n">${fmt(r.extraido_mt, 0)}</td><td class="n">${fmt(r.territorial_mt, 0)}</td><td class="n">${fmt(r.parte_factores_pct, 1)} %</td><td class="n">${r.factores_neto_pct_del_territorial > 0 ? '+' : ''}${fmt(r.factores_neto_pct_del_territorial, 1)} %</td></tr>`).join('');
  h += '</tbody></table>';
  const dp = descPais(iso);
  if (dp.length) h += `<p><b>${nombre(porIso.get(iso))}</b>: ${dp.map((r) => `${NOMC[r.c]} ${fmt(r.parte_factores_pct, 1)} % (${r.n} ${t('años', 'years')})`).join(' · ')}.</p>`;
  return h;
}
const INFO = {
  est: () => ventana(t('Lo estimado', 'Estimated figures'), `<p>${t('Cada cifra de la base es de fuente o estimada (por CHE o por la base de la que se toma). Al abrir, todo se dibuja igual.', 'Every figure in the dataset is either sourced or estimated (by CHE or by the source dataset). By default, everything is drawn the same way.')}</p>`
    + `<p>${t('Con <b>señalar lo estimado</b>, lo que tiene alguna cifra estimada sale rayado. El total fósil cuenta como estimado si lo es alguno de sus combustibles; por habitante, también si lo es la población de ese año. En el CO2 de lo extraído, «estimado» quiere decir que la extracción de ese año es estimada.', 'With <b>mark estimated figures</b>, anything with an estimated figure is hatched. The fossil total counts as estimated if any of its fuels is; per person, also if that year\'s population is. In extraction CO2, «estimated» means that year\'s extraction is estimated.')}</p>`
    + `<p>${t('El CSV dice siempre qué cifra es estimada. Los años sin cifra siguen sin cifra: el visor no rellena ni interpola.', 'The CSV always says which figure is estimated. Years without a figure stay without one: the viewer never fills or interpolates.')}</p>`),
  flujos: () => ventana(t('Qué es cada flujo', 'What each flow is'), `<ul>`
    + `<li><b>${t('Extracción', 'Extraction')}</b>: ${t('el carbón, el petróleo y el gas que se sacan del subsuelo del país.', 'the coal, oil and gas taken out of the country\'s ground.')}</li>`
    + `<li><b>${t('Importación y exportación', 'Imports and exports')}</b>: ${t('lo que entra y lo que sale por comercio exterior.', 'what comes in and goes out through foreign trade.')}</li>`
    + `<li><b>${t('Consumo aparente', 'Apparent consumption')}</b>: ${t('lo que queda para usar en el país. No se lee en ninguna fuente: la base lo calcula como extracción + importación − exportación − búnkeres (el combustible de barcos y aviones en ruta internacional) ± variación de existencias.', 'what is left for use in the country. No source prints it: the dataset computes it as extraction + imports − exports − bunkers (fuel for ships and aircraft on international routes) ± stock changes.')}</li></ul>`
    + `<p>${t('Todo en petajulios (PJ; un PJ son unas 34.000 toneladas equivalentes de carbón). Solo energía fósil: sin leña, hidráulica, nuclear ni renovables. <b>GJ por habitante</b>: la cifra ÷ la población de la base de ese año.', 'All in petajoules (PJ; one PJ is about 34,000 tonnes of coal equivalent). Fossil energy only: no fuelwood, hydro, nuclear or renewables. <b>GJ per person</b>: the figure ÷ the dataset population of that year.')}</p>`
    + `<p>${t('<b>Total fósil</b>: el que publica la base; el visor nunca suma combustibles. Si falta la cifra de algún combustible, el total es <b>parcial</b>: se marca con * (o con trazos en el tiempo) y no entra en el comercio neto, la autosuficiencia ni el mapa, que cuentan cuántos países o años quedan fuera.', '<b>Fossil total</b>: the one published by the dataset; the viewer never adds fuels up. If a fuel has no figure, the total is <b>partial</b>: it is marked with * (or dashed over time) and kept out of net trade, self-sufficiency and the map, which count how many countries or years are left out.')}</p>`
    + `<p>${t('<b>Comercio neto</b> = exportación − importación (positivo: el país vende fuera más de lo que compra). <b>Autosuficiencia</b> = extracción ÷ consumo aparente.', '<b>Net trade</b> = exports − imports (positive: the country sells more abroad than it buys). <b>Self-sufficiency</b> = extraction ÷ apparent consumption.')}</p>`),
  cuadrar: () => ventana(t('Por qué el origen y el destino no cuadran', 'Why sources and uses do not match'), `<p>${t('A la izquierda, lo que la base da como extracción e importación; a la derecha, su consumo aparente y su exportación. No tienen por qué medir lo mismo:', 'On the left, what the dataset gives as extraction and imports; on the right, its apparent consumption and exports. They need not be equal:')}</p><ul>`
    + `<li>${t('el consumo aparente descuenta los <b>búnkeres</b>, el combustible que cargan barcos y aviones en ruta internacional (el carbón de los vapores fue enorme antes de 1914);', 'apparent consumption deducts <b>bunkers</b>, the fuel loaded by ships and aircraft on international routes (steamship coal was huge before 1914);')}</li>`
    + `<li>${t('y suma o resta la <b>variación de existencias</b> cuando se conoce;', 'and adds or deducts <b>stock changes</b> when known;')}</li>`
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
    + `<p class="nota">${t('El total de lo extraído solo existe donde la base tiene cifra de los tres combustibles: si falta uno, no hay total (la base no da por cero lo que no ha probado).', 'The extraction total only exists where the dataset has all three fuels: if one is missing, there is no total (the dataset does not assume an unproven zero).')}</p>`),
  lim: () => ventana(t('Límites del CO2 de lo extraído', 'Limits of extraction CO2'), `<p>${limTexto()}</p>`
    + `<p>${t('Por el límite (d), parte de la diferencia entre lo extraído y lo quemado viene de los factores de emisión y no del comercio: ver «¿Cuánto es de factores?».', 'Because of limit (d), part of the gap between extracted and burnt CO2 comes from emission factors, not trade: see «How much is factors?».')} ${btnTxt('desc', t('¿Cuánto es de factores?', 'How much is factors?'))}</p>`),
  desc: () => ventana(t('Factores o comercio', 'Factors or trade'), `<p>${t('La diferencia entre el CO2 de lo extraído y el quemado en el país no es toda comercio de combustibles: parte viene de que desde 1950 el CO2 quemado es el del Global Carbon Project, con sus propios factores de emisión. La base la reparte, de 1950 a 2024, en lo que se debe al comercio y lo que se debe a los factores.', 'The gap between extraction CO2 and CO2 burnt in the country is not all fuel trade: part of it comes from burnt CO2 being, since 1950, the Global Carbon Project\'s, with its own emission factors. The dataset splits it, 1950 to 2024, into what is due to trade and what is due to factors.')}</p>`
    + `<p>${t('<b>Parte de factores</b>: el porcentaje de la diferencia bruta (sumando países y años sin que se compensen) que se debe a los factores. <b>Factores, neto</b>: cuánto más da lo extraído con nuestros factores, en porcentaje del CO2 quemado. En el carbón, del 15 al 38 % de la diferencia bruta según el periodo; en el petróleo, del 7 al 10 %, pero en neto nuestros factores dan un 8 a 11 % más que el quemado del Global Carbon Project.', '<b>Factor share</b>: the percentage of the gross gap (adding countries and years without netting) due to factors. <b>Factors, net</b>: how much more extracted CO2 gives with our factors, as a percentage of burnt CO2. For coal, 15 to 38 % of the gross gap depending on the period; for oil, 7 to 10 %, but net our factors give 8 to 11 % more than the Global Carbon Project\'s burnt CO2.')}</p>`
    + tablaDesc(E.iso)),
  mapa: () => ventana(t('Qué colorea el mapa', 'What the map colours'), `<ul>`
    + `<li><b>${t('Comercio neto', 'Net trade')}</b>: ${t('exportación − importación del combustible, en PJ o en GJ por habitante. Azul, exportador neto; naranja, importador neto.', 'exports − imports of the fuel, in PJ or GJ per person. Blue, net exporter; orange, net importer.')}</li>`
    + `<li><b>${t('Autosuficiencia', 'Self-sufficiency')}</b>: ${t('extracción ÷ consumo aparente, en %. Por debajo de 100, el país consume más de lo que extrae; por encima, extrae más. No se calcula si el consumo aparente es negativo o menor del 2 % de la extracción: entonces es la resta de dos cifras grandes y cualquier error pequeño lo cambia por completo.', 'extraction ÷ apparent consumption, in %. Below 100, the country consumes more than it extracts; above, it extracts more. Not computed if apparent consumption is negative or below 2 % of extraction: it is then the difference of two large figures and any small error changes it completely.')}</li>`
    + (CO2_EXTRACCION ? `<li><b>${t('CO2: extraído − quemado', 'CO2: extracted − burnt')}</b>: ${t('el CO2 de lo que el país extrae menos el que se quema dentro, por combustible. Azul, extrae más CO2 del que quema; naranja, quema más del que extrae. Parte de la diferencia viene de los factores de emisión, no del comercio.', 'the CO2 of what the country extracts minus what is burnt inside, by fuel. Blue, it extracts more CO2 than it burns; orange, it burns more than it extracts. Part of the gap comes from emission factors, not trade.')} ${btnTxt('desc', t('¿Cuánto?', 'How much?'))}</li>` : '')
    + `</ul><p>${t('Con el total fósil, un total parcial (falta algún combustible) deja al país sin color y se cuenta debajo. Gris, sin cifra. Pulsa un país para ver su balance.', 'With the fossil total, a partial total (a fuel missing) leaves the country uncoloured and is counted below. Grey, no figure. Click a country to see its balance.')}</p>`),
};
function abrirInfo(k) { if (INFO[k]) INFO[k](); }
// un solo oyente para todos los botones de ventana (columna de opciones, gráfica y la propia ventana)
document.addEventListener('click', (e) => { const b = e.target.closest('[data-info]'); if (b) abrirInfo(b.dataset.info); });

// ───────── columna de opciones ─────────
const opc = document.getElementById('opc');
// móvil: la columna de opciones se pliega tras un botón «Opciones» entre las vistas y la gráfica (como en análisis)
const opcBoton = document.createElement('button');
opcBoton.type = 'button'; opcBoton.className = 'an-opc-boton';
opcBoton.setAttribute('aria-controls', 'opc'); opcBoton.setAttribute('aria-expanded', 'false');
opc.before(opcBoton);
opcBoton.addEventListener('click', () => {
  const ab = !opc.classList.contains('abierta');
  opc.classList.toggle('abierta', ab); opcBoton.setAttribute('aria-expanded', String(ab));
  if (!ab) opcBoton.scrollIntoView({ block: 'nearest' });
});
const ATAJO_P = ['GBR', 'USA', 'DEU', 'RUS', 'CHN', 'SAU', 'JPN', 'IND', 'ESP'];
const grupo = (id, ops, sel) => `<div class="pastillas" id="${id}" data-g="${id}">${ops.map(([k, l, off]) => `<button type="button" data-k="${k}" aria-pressed="${sel === k}" ${off ? 'disabled' : ''}>${l}</button>`).join('')}</div>`;
const casilla = (id, on, txt) => `<label class="an-fila"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}> ${txt}</label>`;
function montarOpciones() {
  const ae = document.activeElement, fq = ae && opc.contains(ae) ? (ae.dataset.k ? `#${ae.parentElement.id} [data-k="${ae.dataset.k}"]` : ae.id ? `#${ae.id}` : null) : null;
  let n = 0, h = '';
  const paso = (txt, info) => `<h3><span class="paso-n">${++n}</span><span>${txt}</span>${info ? btnInfo(info, txt) : ''}</h3>`;
  const p = porIso.get(E.iso);
  h += paso(t('País', 'Country')) + `<div class="fl-pais"><b>${nombre(p)}</b>${E.v === 'mapa' ? `<small>${t('con borde en el mapa; pulsa otro para ver su balance', 'outlined on the map; click another to see its balance')}</small>` : ''}</div>`
    + `<div class="an-buscar"><input id="pb" type="search" placeholder="${t('buscar otro país…', 'find another country…')}" autocomplete="off" aria-label="${t('buscar país', 'find country')}"></div><div class="an-sug" id="ps"></div>`
    + `<div class="preajustes fl-atajos">${ATAJO_P.filter((i) => porIso.has(i)).map((i) => `<button type="button" data-a="${i}" aria-pressed="${i === E.iso}">${nombre(porIso.get(i))}</button>`).join('')}</div>`;
  const sinTotal = E.v === 'mapa' && E.med === 'co2';
  h += paso(t('Combustible', 'Fuel')) + grupo('comb', [...COMB.map(([k, l]) => [k, l]), ['total', t('total fósil', 'fossil total'), sinTotal]], E.comb)
    + (sinTotal ? `<p class="nota">${t('El CO2 de lo extraído y el quemado se comparan combustible a combustible.', 'Extracted and burnt CO2 are compared fuel by fuel.')}</p>` : '');
  if (E.v === 'tiempo' && CO2_EXTRACCION) h += paso(t('Qué se mide', 'What is measured'), 'co2') + grupo('mt', [['ene', t('energía', 'energy')], ['co2', t('CO2: extraído y quemado', 'CO2: extracted and burnt')]], E.mt);
  if (E.v === 'mapa') h += paso(t('Qué colorea el mapa', 'What the map colours'), 'mapa') + grupo('med', [['neto', t('comercio neto', 'net trade')], ['auto', t('autosuficiencia', 'self-sufficiency')], ...(CO2_EXTRACCION ? [['co2', t('CO2: extraído − quemado', 'CO2: extracted − burnt')]] : [])], E.med);
  const sinU = E.v === 'mapa' && E.med === 'auto';
  const uEne = E.v === 'balance' || (E.v === 'tiempo' && E.mt === 'ene') || (E.v === 'mapa' && E.med !== 'co2');
  h += paso(t('Unidades', 'Units'), 'uni') + grupo('u', [['pj', uEne ? 'PJ' : 'Mt CO2', sinU], ['gjh', uEne ? t('GJ por habitante', 'GJ per person') : t('t CO2 por habitante', 't CO2 per person'), sinU]], sinU ? '' : E.u)
    + (sinU ? `<p class="nota">${t('La autosuficiencia es un porcentaje: no lleva unidades.', 'Self-sufficiency is a percentage: no units.')}</p>` : '');
  h += paso(t('Presentación', 'Display')) + `<div class="an-con-info">${casilla('est', E.est, t('señalar lo estimado', 'mark estimated figures'))}${btnInfo('est', t('lo estimado', 'estimated figures'))}</div>`;
  h += `<div class="fl-mas">${btnTxt('flujos', t('¿Qué es cada flujo?', 'What is each flow?'))}${CO2_EXTRACCION ? btnTxt('co2', t('¿Qué CO2 es cada uno?', 'Which CO2 is which?')) : ''}<a class="boton fl-met" href="metodologia.html?pais=${E.iso}&amp;parte=energia">${t('Metodología', 'Methods')} →</a></div>`;
  opc.innerHTML = h;
  opcBoton.innerHTML = `<span>${t('Opciones', 'Options')}</span><small>${nombre(p)} · ${NOMC[E.comb]}</small><i aria-hidden="true"></i>`;
  opc.querySelectorAll('.pastillas button').forEach((b) => b.addEventListener('click', () => {
    const g = b.parentElement.dataset.g; E[g] = b.dataset.k;
    if (g === 'med' && E.med === 'co2' && E.comb === 'total') E.comb = 'carbon';
    montarOpciones(); dibujar();
  }));
  opc.querySelector('#est').addEventListener('change', (e) => { E.est = e.target.checked; dibujar(); });
  const pb = opc.querySelector('#pb'), ps = opc.querySelector('#ps');
  pb.addEventListener('input', () => { const q = sinTildes(pb.value.trim()); ps.innerHTML = q ? indice.filter((x) => sinTildes(x.es).includes(q) || sinTildes(x.en).includes(q)).slice(0, 7).map((x) => `<button type="button" data-a="${x.iso3}">${nombre(x)}</button>`).join('') : ''; });
  pb.addEventListener('keydown', (e) => { if (e.key === 'Enter') ps.querySelector('button')?.click(); });
  opc.onclick = (e) => { const a = e.target.closest('[data-a]'); if (!a) return; E.iso = a.dataset.a; montarOpciones(); dibujar(); };
  if (fq) opc.querySelector(fq)?.focus();
}
// pulsar un país en el mapa o en el ranking: su balance
function abrirPais(iso) { E.iso = iso; E.v = 'balance'; tip(null); pintarModos(); montar(); }

// ───────── mandos de tiempo, debajo de la gráfica, con el CSV y el enlace ─────────
const mandos = document.getElementById('mandos');
let timer = null;
function montarMandos() {
  parar();
  const acc = `<span class="fl-acc"><button class="boton" id="csv" type="button">${t('Datos (CSV)', 'Data (CSV)')}</button><button class="boton" id="enlace" type="button">${t('Copiar enlace', 'Copy link')}</button></span>`;
  if (E.v === 'tiempo') {
    mandos.innerHTML = `<button class="boton" id="play" type="button" aria-label="${t('Reproducir', 'Play')}">▶</button><span class="anio-grande" id="ya">${E.a0}–${E.a1}</span>
      <div class="rango"><input type="range" id="ra0" min="${A0}" max="${A1 - 5}" value="${E.a0}" aria-label="${t('Desde', 'From')}"><input type="range" id="ra1" min="${A0 + 5}" max="${A1}" value="${E.a1}" aria-label="${t('Hasta', 'To')}"></div>${acc}`;
  } else {
    mandos.innerHTML = `<button class="boton" id="play" type="button" aria-label="${t('Reproducir', 'Play')}">▶</button><span class="anio-grande" id="ya">${E.a}</span><input type="range" id="ra" min="${A0}" max="${A1}" value="${E.a}" aria-label="${t('Año', 'Year')}">${acc}`;
  }
  mandos.querySelectorAll('input[type=range]').forEach((r) => r.addEventListener('input', () => {
    parar();
    if (r.id === 'ra') E.a = +r.value;
    if (r.id === 'ra0') { E.a0 = Math.min(+r.value, E.a1 - 5); r.value = E.a0; }
    if (r.id === 'ra1') { E.a1 = Math.max(+r.value, E.a0 + 5); r.value = E.a1; }
    mandos.querySelector('#ya').textContent = r.id === 'ra' ? E.a : `${E.a0}–${E.a1}`;
    dibujar(true);
  }));
  mandos.querySelector('#play').addEventListener('click', () => (timer ? parar() : correr()));
  mandos.querySelector('#csv').addEventListener('click', bajarCSV);
  mandos.querySelector('#enlace').addEventListener('click', () => navigator.clipboard?.writeText(location.href));
}
function correr() {
  const ra = mandos.querySelector('#ra'), ra1 = mandos.querySelector('#ra1');
  mandos.querySelector('#play').textContent = '❚❚';
  if (ra) { if (E.a >= A1) E.a = 1850; } else if (E.a1 >= A1) E.a1 = E.a0 + 10;
  timer = d3.interval(() => {
    if (ra) { E.a++; ra.value = E.a; mandos.querySelector('#ya').textContent = E.a; if (E.a >= A1) parar(); }
    else { E.a1++; ra1.value = E.a1; mandos.querySelector('#ya').textContent = `${E.a0}–${E.a1}`; if (E.a1 >= A1) parar(); }
    dibujar(true);
  }, ra ? 260 : 90);
}
function parar() { if (timer) { timer.stop(); timer = null; } const b = mandos.querySelector('#play'); if (b) b.textContent = '▶'; }

// ───────── utilidades de dibujo ─────────
const G = document.getElementById('grafico');
let CSV = [];
const vacio = (a, b) => { G.innerHTML = `<div class="vacio-an"><b>${a}</b>${b}</div>`; };
function titulo(html) { document.getElementById('pregunta').innerHTML = html; }
function armar(arriba = '', abajo = '') {
  G.innerHTML = `${arriba ? `<div class="g-arriba">${arriba}</div>` : ''}<div class="g-plot"></div>${abajo ? `<div class="g-abajo">${abajo}</div>` : ''}`;
  return G.querySelector('.g-plot');
}
function svgEn(cont) {
  const W = Math.max(200, Math.floor(cont.clientWidth)), H = Math.max(140, Math.floor(cont.clientHeight));
  const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H);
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
// rótulos en columna sin pisarse: cada uno lo más cerca de su sitio, empujando hacia abajo y, si no caben, hacia arriba
function apartar(items, ymin, ymax) {
  let prev = null;
  items.forEach((it) => { it.yy = prev ? Math.max(it.y, prev.yy + (prev.h + it.h) / 2) : Math.max(it.y, ymin + it.h / 2); prev = it; });
  let lim = ymax;
  for (let i = items.length - 1; i >= 0; i--) { const it = items[i]; if (it.yy + it.h / 2 > lim) it.yy = lim - it.h / 2; lim = it.yy - it.h / 2; }
  return items;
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
const estTxt = (e) => (e & EST ? ` <span class="t-est">${t('estimada', 'estimated')}</span>` : '');
const signo = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v))}`;
const muestra = (col, dash = '', casco = false) => `<svg class="mues" viewBox="0 0 28 10" aria-hidden="true">${casco ? '<line x1="0" y1="5" x2="28" y2="5" stroke="#fff" stroke-width="6"/>' : ''}<line x1="0" y1="5" x2="28" y2="5" stroke="${col}" stroke-width="2.6" ${dash ? `stroke-dasharray="${dash}"` : ''}/></svg>`;
const cuad = (col, op = 1, clase = '') => `<i class="cuad ${clase}" style="${clase === 'rayado' ? '' : `background:${col};`}opacity:${op}"></i>`;
// nota de los factores (regla de la capataz: nunca la diferencia entre lo extraído y lo quemado sin ella): con un país,
// su parte de factores cuando la base la da; sin país (el mapa) o si no la da, la horquilla mundial por periodos
function notaFactores(iso, cs) {
  const dp = iso ? descPais(iso).filter((r) => cs.includes(r.c)) : [];
  let det = '';
  if (dp.length) det = ` (${nombre(porIso.get(iso))}, 1950–2024: ${dp.map((r) => `${NOMC[r.c]} ${fmt(r.parte_factores_pct, 1)} %`).join(', ')})`;
  else {
    const rg = cs.map((c) => { const ps = (DESC?.periodos || []).filter((r) => C_DESC[r.combustible] === c).map((r) => r.parte_factores_pct); return ps.length ? `${NOMC[c]} ${fmt(d3.min(ps), 0)}–${fmt(d3.max(ps), 0)} %` : null; }).filter(Boolean);
    if (rg.length) det = ` (${t('en el mundo, según el periodo', 'worldwide, by period')}: ${rg.join(', ')})`;
  }
  return t(`Parte de la diferencia entre lo extraído y lo quemado viene de los factores de emisión, no del comercio${det}.`, `Part of the gap between extracted and burnt CO2 comes from emission factors, not trade${det}.`)
    + ` ${btnTxt('desc', t('¿Cuánto?', 'How much?'))}`;
}
const lineaLim = () => `${LIM_CORTO} ${btnTxt('lim', t('Texto entero', 'Full text'))}`;

// ───────── 1 · balance de un año ─────────
async function balance() {
  const iso = E.iso, y = E.a, p = porIso.get(iso), tot = E.comb === 'total';
  const sidC = tot ? ['co2_carbon', 'co2_petroleo', 'co2_gas', 'co2_otros', 'co2_combustion', 'co2_antorcha', 'co2_cemento', 'co2_fosil'] : [CO2_TER[E.comb], 'co2_combustion'];
  const sidX = CO2_EXTRACCION ? (tot ? [...COMB.map(([c]) => sidExtr(c)), sidExtr('total')] : [sidExtr(E.comb)]) : [];
  await Promise.all([cargarPaneles([...panelesEne(), 'pob', ...sidC, ...sidX]), CO2_EXTRACCION ? cargarDesc() : null]);
  titulo(t(`¿De dónde sale y a dónde va ${CON_ART[E.comb]} de <b>${nombre(p)}</b>? <b>${y}</b>`, `<b>${nombre(p)}</b>: where its ${NOMC[E.comb]} comes from and goes, <b>${y}</b>`));
  const cifra = (c, f) => { const pj = flujoPJ(c, f, iso, y); return { ...porHab(pj, iso, y), pj: pj.v }; };
  const D = combs().map(([c, nom, col]) => ({ c, nom, col, ...Object.fromEntries(FLUJOS.map((f) => [f, cifra(c, f)])) }));
  const T = Object.fromEntries(FLUJOS.map((f) => [f, cifra(E.comb, f)]));
  const conPJ = D.some((d) => FLUJOS.some((f) => d[f].pj != null));
  const hay = D.some((d) => FLUJOS.some((f) => d[f].v != null));
  CSV = [...D.flatMap((d) => FLUJOS.map((f) => ({ pais: p.es, iso3: iso, anio: y, combustible: d.c, flujo: f, pj: d[f].pj, valor: d[f].v, unidad: UNI(), estimado: d[f].e & EST ? 'sí' : 'no' }))),
    ...(tot ? FLUJOS.map((f) => ({ pais: p.es, iso3: iso, anio: y, combustible: 'total', flujo: f, pj: T[f].pj, valor: T[f].v, unidad: UNI(), estimado: T[f].e & EST ? 'sí' : 'no', total_parcial: T[f].e & PARC ? 'sí' : 'no' })) : [])];
  if (!hay) {
    let y0 = null, y1 = null;
    for (let k = A0; k <= A1; k++) if (FLUJOS.some((f) => flujoPJ(E.comb, f, iso, k).v != null)) { y0 ??= k; y1 = k; }
    return vacio(t(`Sin cifras de ${NOMC[E.comb]} de ${nombre(p)} en ${y}`, `No ${NOMC[E.comb]} figures for ${nombre(p)} in ${y}`),
      conPJ ? t('No hay población de la base ese año: el balance por habitante no se puede dar. Prueba en PJ.', 'No dataset population that year: no per-person balance. Try PJ.')
        : y0 ? t(`La base tiene cifras de ${y0} a ${y1}.`, `The dataset has figures from ${y0} to ${y1}.`) : t('La base no tiene cifras de este país.', 'The dataset has no figures for this country.'));
  }
  // lectura de una línea, con las cifras de la base (el total, el de la base, con * si es parcial)
  const parte = (f, es, en) => (T[f].v == null ? t(`sin cifra de ${nomF[f]}`, `no ${nomF[f]} figure`) : `${t(es, en)} ${fmt(T[f].v)}${T[f].e & PARC ? '*' : ''}`);
  const partes = [parte('prod', 'extrajo', 'extracted'), parte('imp', 'importó', 'imported'), parte('exp', 'exportó', 'exported'), parte('cons', 'consumió', 'consumed')];
  const netoOK = T.exp.v != null && T.imp.v != null && !((T.exp.e | T.imp.e) & PARC);
  const lectura = `${t(`En ${y}, ${nombre(p)}`, `In ${y}, ${nombre(p)}`)} ${partes.slice(0, -1).join(', ')} ${t('y', 'and')} ${partes[3]} ${UNI()} ${t('de', 'of')} ${NOMC[E.comb]}${netoOK ? `; ${t('comercio neto', 'net trade')} ${signo(T.exp.v - T.imp.v)}` : ''}.`;
  const parc = FLUJOS.some((f) => T[f].e & PARC), neg = D.filter((d) => FLUJOS.some((f) => d[f].v != null && d[f].v < 0));
  const abajo = `<p class="fl-leer">${lectura}</p><div class="leyenda fl-ley">`
    + (tot ? COMB.map(([, nom, col]) => `<span>${cuad(col)}${nom}</span>`).join('') : '')
    + (E.est ? `<span>${cuad('#8a8f98', 1, 'rayado')}${t('cifra estimada', 'estimated figure')}</span>` : '')
    + `<span class="nota">${t('Origen y destino se dibujan tal cual, sin partidas para cuadrarlos.', 'Sources and uses are drawn as they are, with no item to make them match.')} ${btnTxt('cuadrar', t('¿Por qué no cuadran?', 'Why don\'t they match?'))}</span>`
    + (parc ? nota1(t('* total parcial: falta la cifra de algún combustible.', '* partial total: a fuel has no figure.')) : '')
    + (neg.length ? nota1(t(`Cifra negativa en la base (${neg.map((d) => d.nom).join(', ')}): no se dibuja.`, `Negative figure in the dataset (${neg.map((d) => d.nom).join(', ')}): not drawn.`)) : '')
    + '</div>';
  const plot = armar('', abajo);
  plot.classList.add('fl-plot-balance');   // móvil: la columna del CO2 debajo del diagrama (css/flujos.css)
  plot.innerHTML = '<div class="fl-split"><div class="fl-sankey"></div><div class="fl-co2"></div></div>';
  dibujarSankey(plot.querySelector('.fl-sankey'), D, T);
  const co2 = plot.querySelector('.fl-co2');
  co2.innerHTML = htmlCO2(iso, y);
  CSV.push(...co2CSV);
}

// el diagrama: a la izquierda, extracción e importación (por combustible); en medio, cada combustible con lo que entra
// (mitad izquierda) y lo que sale (mitad derecha); a la derecha, consumo aparente y exportación. Las cintas solo unen
// cada cifra con su combustible: no se reparte nada entre flujos. Si entra más de lo que sale, se ve en el escalón.
function dibujarSankey(cont, D, T) {
  const { svg, W, H } = svgEn(cont);
  const tr = tramas(svg);
  const uno = D.length === 1;
  const dv = (c) => (c.v != null && c.v > 0 ? c.v : 0);
  const fH = F.fl * 1.05, fS = F.fe;
  const cabVal = (f) => (T[f].v == null ? t('sin cifra', 'no figure') : `${fmt(T[f].v)}${T[f].e & PARC ? '*' : ''}`);
  const cabTxt = (f) => `${NOMF[f]} ${cabVal(f)}`;
  // teléfono (diagrama estrecho): cada cabecera en dos líneas, nombre corto y cifra, para que quepa en su margen
  const estrecho = W < 520;
  const NOMF_C = { prod: NOMF.prod, imp: NOMF.imp, exp: NOMF.exp, cons: t('Consumo', 'Consumption') };
  const cabAncho = (f) => (estrecho ? Math.max(anchoTxt(NOMF_C[f], fH, 'slab', 700), anchoTxt(cabVal(f), fH, 'slab', 700)) : anchoTxt(cabTxt(f), fH, 'slab', 700));
  const segTxt = (d, f) => { if (uno) return null; const c = d[f]; if (c.v == null) return `${d.nom}: ${t('sin cifra', 'no figure')}`; if (c.v <= 0) return c.v < 0 ? `${d.nom} ${fmt(c.v)}` : null; return `${d.nom} ${fmt(c.v)}`; };
  const anchoLado = (fs) => Math.max(...fs.map(cabAncho), ...fs.flatMap((f) => D.map((d) => segTxt(d, f))).filter(Boolean).map((s) => anchoTxt(s, fS, 'txt', 500)));
  const mx = estrecho ? 0.34 : 0.3;
  const Lm = Math.min(W * mx, Math.ceil(anchoLado(['prod', 'imp'])) + 14), Rm = Math.min(W * mx, Math.ceil(anchoLado(['cons', 'exp'])) + 14);
  const bw = Math.round(Math.max(10, Math.min(30, W * 0.03)));
  const xL = Lm, xR = W - Rm - bw, xM = Math.round((xL + bw + xR) / 2 - bw);
  const yT = Math.round(F.fe * 1.5 + fH * 1.5), yB = H - 4;
  const gB = Math.round(fH * 2), gS = 2, gN = Math.round(fH * 1.6);
  const nSeg = (f) => D.filter((d) => dv(d[f]) > 0).length;
  const suma = (f) => d3.sum(D, (d) => dv(d[f]));
  const avail = yB - yT;
  const kL = (avail - gB - gS * (Math.max(0, nSeg('prod') - 1) + Math.max(0, nSeg('imp') - 1))) / (suma('prod') + suma('imp') || 1);
  const kR = (avail - gB - gS * (Math.max(0, nSeg('cons') - 1) + Math.max(0, nSeg('exp') - 1))) / (suma('cons') + suma('exp') || 1);
  const kN = (avail - gN * (D.length - 1)) / (d3.sum(D, (d) => Math.max(dv(d.prod) + dv(d.imp), dv(d.cons) + dv(d.exp))) || 1);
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
  const CL = columna(['prod', 'imp']), CR = columna(['cons', 'exp']);
  let yn = yT;
  const nodos = D.map((d, i) => { if (i) yn += gN; const src = (dv(d.prod) + dv(d.imp)) * k, use = (dv(d.cons) + dv(d.exp)) * k; const nd = { d, y0: yn, src, use }; yn += Math.max(src, use); return nd; });
  const dy = Math.max(0, (Math.max(CL.imp.bot, CR.exp.bot) - yn) / 2);
  nodos.forEach((nd) => { nd.y0 += dy; });
  const xm = (a, b) => (a + b) / 2;
  const cinta = (x0, a0, a1, x1, b0, b1) => `M${x0},${a0}C${xm(x0, x1)},${a0} ${xm(x0, x1)},${b0} ${x1},${b0}L${x1},${b1}C${xm(x0, x1)},${b1} ${xm(x0, x1)},${a1} ${x0},${a1}Z`;
  const tipFlujo = (d, f) => `<b>${uno ? NOMF[f] : t(`${NOMF[f]} de ${d.nom}`, `${d.nom} ${nomF[f]}`)}</b> · ${E.a}<br><span class="t-num">${d[f].v == null ? t('sin cifra', 'no figure') : fmt(d[f].v)}</span> ${d[f].v == null ? '' : UNI()}${E.u === 'gjh' && d[f].pj != null ? ` <span class="t-gris">(${fmt(d[f].pj)} PJ)</span>` : ''}${estTxt(d[f].e)}`;
  const lado = (d, fs) => { const ok = fs.every((f) => d[f].v != null); return ok ? fmt(d[fs[0]].v + d[fs[1]].v) : t('sin las dos cifras', 'not both figures'); };
  const tipNodo = (d) => `<b>${d.nom}</b> · ${E.a}<br>${t('entra', 'in')}: <span class="t-num">${lado(d, ['prod', 'imp'])}</span> <span class="t-gris">(${nomF.prod} + ${nomF.imp})</span><br>${t('sale', 'out')}: <span class="t-num">${lado(d, ['cons', 'exp'])}</span> <span class="t-gris">(${nomF.cons} + ${nomF.exp})</span><br><span class="t-gris">${UNI()} · ${t('suma de dos cifras de la base', 'sum of two dataset figures')}</span>`;
  const hover = (sel, html) => sel.style('cursor', 'default').on('mousemove', (ev) => tip(html, ev)).on('mouseleave', () => tip(null));
  // cintas
  const gc = svg.append('g');
  const band = (x0, a0, a1, x1, b0, b1, d, f) => {
    const dd = cinta(x0, a0, a1, x1, b0, b1);
    hover(gc.append('path').attr('d', dd).attr('fill', d.col).attr('opacity', f === 'prod' || f === 'cons' ? 0.4 : 0.26), tipFlujo(d, f));
    if (E.est && d[f].e & EST) gc.append('path').attr('d', dd).attr('fill', tr.est).attr('pointer-events', 'none');
  };
  nodos.forEach((nd) => {
    let c = nd.y0;
    ['prod', 'imp'].forEach((f) => { const s = CL[f].segs.find((q) => q.d === nd.d); const h = s.y1 - s.y0; if (h > 0) { band(xL + bw, s.y0, s.y1, xM, c, c + h, nd.d, f); c += h; } });
    c = nd.y0;
    ['cons', 'exp'].forEach((f) => { const s = CR[f].segs.find((q) => q.d === nd.d); const h = s.y1 - s.y0; if (h > 0) { band(xM + 2 * bw, c, c + h, xR, s.y0, s.y1, nd.d, f); c += h; } });
  });
  // barras de cada flujo y de cada combustible
  const barra = (x, y0, y1, d, f, html) => {
    hover(svg.append('rect').attr('x', x).attr('y', y0).attr('width', bw).attr('height', Math.max(0.6, y1 - y0)).attr('fill', d.col), html);
    if (E.est && f && d[f].e & EST) svg.append('rect').attr('x', x).attr('y', y0).attr('width', bw).attr('height', Math.max(0.6, y1 - y0)).attr('fill', tr.est).attr('pointer-events', 'none');
  };
  [[CL, xL], [CR, xR]].forEach(([C, x]) => Object.values(C).forEach((B) => B.segs.forEach((s) => { if (s.y1 > s.y0) barra(x, s.y0, s.y1, s.d, s.f, tipFlujo(s.d, s.f)); })));
  nodos.forEach((nd) => {
    if (nd.src > 0) barra(xM, nd.y0, nd.y0 + nd.src, nd.d, null, tipNodo(nd.d));
    if (nd.use > 0) barra(xM + bw, nd.y0, nd.y0 + nd.use, nd.d, null, tipNodo(nd.d));
    svg.append('line').attr('x1', xM + bw).attr('x2', xM + bw).attr('y1', nd.y0).attr('y2', nd.y0 + Math.max(nd.src, nd.use)).attr('stroke', '#fff').attr('stroke-width', 1);
    svg.append('text').attr('class', 'fl-nodo').attr('x', xM + bw).attr('y', nd.y0 - fH * 0.45).attr('text-anchor', 'middle').text(nd.d.nom);
  });
  // títulos de columna
  svg.append('text').attr('class', 'fl-col').attr('x', xL + bw).attr('y', F.fe).attr('text-anchor', 'end').text(t('de dónde sale', 'where it comes from').toUpperCase());
  svg.append('text').attr('class', 'fl-col').attr('x', xR).attr('y', F.fe).attr('text-anchor', 'start').text(t('a dónde va', 'where it goes').toUpperCase());
  svg.append('text').attr('class', 'fl-col').attr('x', xM + bw).attr('y', F.fe).attr('text-anchor', 'middle').text(UNI().toUpperCase());
  // rótulos de cada lado: cabecera del bloque (cifra de la base) y, con varios combustibles, uno por combustible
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
        const tx = svg.append('text').attr('class', `fl-cab${T[it.f].v == null || T[it.f].e & PARC ? ' gris' : ''}`).attr('x', x).attr('y', it.yy).attr('text-anchor', anc);
        if (estrecho) { tx.append('tspan').attr('x', x).attr('dy', '-0.25em').text(NOMF_C[it.f]); tx.append('tspan').attr('x', x).attr('dy', '1.15em').text(cabVal(it.f)); }
        else tx.attr('dy', '0.35em').text(cabTxt(it.f));
        if (T[it.f].e & PARC) hover(tx, `<b>${NOMF[it.f]}</b> · ${E.a}<br>${t('Total parcial: falta la cifra de', 'Partial total: no figure for')} ${D.filter((d) => d[it.f].v == null).map((d) => d.nom).join(', ') || t('algún combustible', 'some fuel')}.`);
        return;
      }
      svg.append('text').attr('class', `fl-seg${it.gris ? ' gris' : ''}`).attr('x', x).attr('y', it.yy).attr('dy', '0.35em').attr('text-anchor', anc).text(it.txt);
      if (it.s && it.s.y1 > it.s.y0 && Math.abs(it.yy - it.y) > 1.5) {
        const xa = izq ? xL - 6 : xR + bw + 6, xb = izq ? xL - 1 : xR + bw + 1;
        svg.append('path').attr('d', `M${xa},${it.yy}L${xb},${it.y}`).attr('stroke', '#a9adb3').attr('fill', 'none').attr('stroke-width', 1);
      }
    });
  }
  rotulos(CL, ['prod', 'imp'], true);
  rotulos(CR, ['cons', 'exp'], false);
}

// columna del CO2: por combustible, lo extraído (color lleno) y lo quemado en el país (claro); debajo, los totales de
// la base, las antorchas y el cemento aparte, y las notas obligatorias (factores, límites, CO2 de consumo)
let co2CSV = [];
function htmlCO2(iso, y) {
  const p = porIso.get(iso), tot = E.comb === 'total';
  const c = (sid) => (sid ? porHab(val(sid, iso, y), iso, y) : NADA);
  const lista = tot ? COMB : COMB.filter(([k]) => k === E.comb);
  const filas = [];
  lista.forEach(([k, nom, col]) => {
    const x = CO2_EXTRACCION ? c(sidExtr(k)) : null, q = c(CO2_TER[k]);
    filas.push({ nom, col, x, q });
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
  let h = `<div class="fl-co2-cab"><h4>CO2 <small>${UNI_C()}</small></h4>${CO2_EXTRACCION ? `<span class="fl-co2-ley"><span>${cuad('#15181e')}${t('de lo extraído', 'extracted')}</span><span>${cuad('#15181e', 0.4)}${t('quemado en el país', 'burnt in the country')}</span></span>` : ''}</div><div class="fl-tabla">`;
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
    h += `<p class="fl-co2-nota">${notaFactores(iso, lista.map(([k]) => k))}</p><p class="fl-co2-nota lim">${lineaLim()}</p>`
      + `<p class="fl-co2-nota">${t('CHE no tiene el CO2 de consumo (el de lo que el país consume, emitido también fuera).', 'CHE does not have consumption-based CO2 (what the country consumes, also emitted abroad).')} ${btnTxt('co2', t('Las tres maneras', 'The three ways'))}</p>`;
  } else h += `<p class="fl-co2-nota">${t('El CO2 de lo que extrae cada país llegará de la base.', 'The CO2 of what each country extracts will come from the dataset.')}</p>`;
  co2CSV = [...filas.flatMap((f) => [f.x ? { pais: p.es, iso3: iso, anio: y, combustible: f.nom, flujo: 'co2_extraido', valor: f.x.v, unidad: UNI_C(), estimado: f.x.e & EST ? 'sí' : 'no' } : null,
    { pais: p.es, iso3: iso, anio: y, combustible: f.nom, flujo: 'co2_quemado_en_el_pais', valor: f.q.v, unidad: UNI_C(), estimado: f.q.e & EST ? 'sí' : 'no' }]).filter(Boolean),
  ...(xTot ? [{ pais: p.es, iso3: iso, anio: y, combustible: 'total', flujo: 'co2_extraido', valor: xTot.v, unidad: UNI_C(), estimado: xTot.e & EST ? 'sí' : 'no' }] : []),
  ...sumas.map((s) => ({ pais: p.es, iso3: iso, anio: y, combustible: s.nom, flujo: 'co2_quemado_en_el_pais', valor: s.r.v, unidad: UNI_C(), estimado: s.r.e & EST ? 'sí' : 'no' }))];
  return h;
}

// ───────── 2 · en el tiempo: arriba lo extraído, abajo lo consumido (o quemado), en espejo ─────────
async function tiempo() {
  const iso = E.iso, p = porIso.get(iso), a0 = E.a0, a1 = E.a1, tot = E.comb === 'total', co2 = E.mt === 'co2';
  const lista = combs();
  if (co2) await Promise.all([cargarPaneles([...lista.map(([c]) => sidExtr(c)), ...lista.map(([c]) => CO2_TER[c]), ...(tot ? [sidExtr('total'), 'co2_otros', 'co2_combustion'] : []), 'pob']), cargarDesc()]);
  else await cargarPaneles([...panelesEne(), 'pob']);
  const deC = tot ? '' : ` (${NOMC[E.comb]})`;
  titulo(co2 ? t(`<b>${nombre(p)}</b>: CO2 de lo extraído y de lo quemado${deC}, <b>${a0}–${a1}</b>`, `<b>${nombre(p)}</b>: extracted and burnt CO2${deC}, <b>${a0}–${a1}</b>`)
    : t(`<b>${nombre(p)}</b>: ${CON_ART[E.comb]} que extrae y que consume, <b>${a0}–${a1}</b>`, `<b>${nombre(p)}</b>: the ${NOMC[E.comb]} it extracts and consumes, <b>${a0}–${a1}</b>`));
  const U = co2 ? UNI_C() : UNI();
  // capas: arriba y abajo, cada una con su lectura {v, e} del año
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
  CSV = filas.map((r) => {
    const o = { pais: p.es, iso3: iso, anio: r.y, unidad: U };
    arriba.forEach((l, i) => { o[`${co2 ? 'co2_extraido' : 'extraccion'}_${l.c}`] = r.A[i].v; o[`${co2 ? 'co2_extraido' : 'extraccion'}_${l.c}_estimado`] = r.A[i].e & EST ? 'sí' : 'no'; });
    abajo.forEach((l, i) => { o[`${co2 ? 'co2_quemado' : 'consumo_aparente'}_${l.c}`] = r.B[i].v; o[`${co2 ? 'co2_quemado' : 'consumo_aparente'}_${l.c}_estimado`] = r.B[i].e & EST ? 'sí' : 'no'; });
    if (tot) { o[co2 ? 'co2_extraido_total' : 'extraccion_total'] = r.ta.v; o[co2 ? 'co2_combustion' : 'consumo_aparente_total'] = r.tb.v; if (!co2) o.total_parcial = (r.ta.e | r.tb.e) & PARC ? 'sí' : 'no'; }
    if (!co2) o.comercio_neto = r.neto.v;
    return o;
  });
  if (!hay) return vacio(t(`Sin cifras de ${NOMC[E.comb]} de ${nombre(p)} entre ${a0} y ${a1}`, `No ${NOMC[E.comb]} figures for ${nombre(p)} between ${a0} and ${a1}`), t('Prueba otro tramo, otro combustible u otro país.', 'Try another span, fuel or country.'));
  const nParc = tot && !co2 ? filas.filter((r) => (r.ta.e | r.tb.e) & PARC).length : 0;
  const nNetoP = filas.filter((r) => r.neto.e & PARC).length;
  const verNeto = !co2 && filas.some((r) => r.neto.v != null);
  const arribaTxt = co2 ? t('CO2 de lo extraído', 'extracted CO2') : t('extracción', 'extraction');
  const abajoTxt = co2 ? t('CO2 quemado en el país', 'CO2 burnt in the country') : t('consumo aparente', 'apparent consumption');
  const ley = `<div class="leyenda fl-ley">${(tot ? [...COMB, ...(co2 ? [OTROS] : [])] : lista).map(([, nom, col]) => `<span>${cuad(col)}${nom}</span>`).join('')}`
    + `<span>${cuad('#8a8f98')}${t('arriba', 'above')}: ${arribaTxt}</span><span>${cuad('#8a8f98', 0.45)}${t('abajo', 'below')}: ${abajoTxt}</span>`
    + (verNeto ? `<span>${muestra('#15181e', '', true)}${t('comercio neto = exportación − importación', 'net trade = exports − imports')}</span>` : '')
    + (tot ? `<span>${muestra('#15181e', '1.5 2')}${co2 ? t('totales de la base', 'dataset totals') : t('total de la base; a trazos, parcial', 'dataset total; dashed, partial')}</span>` : '')
    + (E.est ? `<span>${cuad('#8a8f98', 1, 'rayado')}${t('cifra estimada', 'estimated figure')}</span>` : '') + '</div>';
  const notas = [];
  if (nParc) notas.push(nota1(t(`${nParc} años con la extracción o el consumo total parcial (falta algún combustible): contorno a trazos.`, `${nParc} years with partial extraction or consumption totals (a fuel missing): dashed outline.`)));
  if (nNetoP) notas.push(nota1(t(`${nNetoP} años sin comercio neto: la importación o la exportación total es parcial${tot ? '; por combustible se ve el de cada uno' : ''}.`, `${nNetoP} years without net trade: total imports or exports are partial${tot ? '; each fuel shows its own' : ''}.`)));
  if (co2) notas.push(`<span class="nota">${notaFactores(iso, lista.map(([c]) => c))}</span>`, `<span class="nota">${lineaLim()}</span>`);
  if (co2 && tot) notas.push(nota1(t('Abajo entran también los otros fósiles; el total de lo extraído solo sale donde la base tiene los tres combustibles.', 'Below also includes other fossil fuels; the extraction total only appears where the dataset has all three fuels.')));
  const plot = armar(ley, notas.length ? `<div class="leyenda fl-notas">${notas.join('')}</div>` : '');
  const { svg, W, H } = svgEn(plot);
  const tr = tramas(svg);
  // escala: de lo más consumido (abajo) a lo más extraído (arriba), con el comercio neto dentro
  const maxUp = d3.max(filas, (r) => Math.max(r.up, r.ta.v ?? 0, r.neto.v ?? 0)) || 1;
  const maxDn = d3.max(filas, (r) => Math.max(r.dn, r.tb.v ?? 0, -(r.neto.v ?? 0))) || 1;
  // rótulos del final: la última cifra de arriba, de abajo y del comercio neto
  const ult = (get) => { for (let i = filas.length - 1; i >= 0; i--) { const q = get(filas[i]); if (q && q.v != null) return { r: filas[i], q }; } return null; };
  const fin = [];
  const uA = ult((r) => r.ta), uB = ult((r) => r.tb), uN = verNeto ? ult((r) => r.neto) : null;
  // a: nombre, b: cifra (en pantalla estrecha, si no cabe en una línea, van en dos)
  const finTxt = (a, b) => ({ a, b, txt: `${a} ${b}` });
  if (uA) fin.push({ ...finTxt(arribaTxt, `${fmt(uA.q.v)}${uA.q.e & PARC ? '*' : ''}${uA.r.y !== a1 ? ` (${uA.r.y})` : ''}`), val: uA.q.v, clase: 'fl-fin' });
  if (uB) fin.push({ ...finTxt(abajoTxt, `${fmt(uB.q.v)}${uB.q.e & PARC ? '*' : ''}${uB.r.y !== a1 ? ` (${uB.r.y})` : ''}`), val: -uB.q.v, clase: 'fl-fin' });
  if (uN) fin.push({ ...finTxt(t('neto', 'net'), `${signo(uN.q.v)}${uN.r.y !== a1 ? ` (${uN.r.y})` : ''}`), val: uN.q.v, clase: 'fl-fin neto' });
  // gráfica estrecha (teléfono): margen derecho algo mayor y, el rótulo que no quepa, en dos líneas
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
  // áreas apiladas: cada capa solo donde tiene cifra (si falta en la de debajo, la de encima se apoya donde acaba lo
  // que sí tiene cifra: es una posición de dibujo, no un cero); un año suelto, una barra estrecha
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
  // contorno del total de la base (solo con el total fósil): continuo si es completo, a trazos si es parcial
  const contorno = (get, sg) => {
    const pts = filas.map((r) => { const q = get(r); return q.v != null && q.v >= 0 ? { x: x(r.y), y: y(sg * q.v), parc: !!(q.e & PARC) } : null; });
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1]; if (!a || !b) continue;
      svg.append('line').attr('x1', a.x).attr('y1', a.y).attr('x2', b.x).attr('y2', b.y).attr('stroke', '#15181e').attr('stroke-width', a.parc || b.parc ? 1.4 : 1.1).attr('stroke-dasharray', a.parc || b.parc ? '2 2.5' : null);
    }
  };
  if (tot) { contorno((r) => r.ta, 1); contorno((r) => r.tb, -1); }
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', '#15181e').attr('stroke-width', 1.4);
  // comercio neto: línea negra con borde blanco; trazos blancos encima donde alguna cifra es estimada (si se pide)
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
  svg.append('text').attr('class', 'fl-lado').attr('x', m.l + 8).attr('y', m.t + F.fl * 1.1).text(`↑ ${arribaTxt}`);
  svg.append('text').attr('class', 'fl-lado').attr('x', m.l + 8).attr('y', H - m.b - F.fl * 0.7).text(`↓ ${abajoTxt}`);
  svg.append('text').attr('class', 'g-unidad').attr('x', W - m.r).attr('y', m.t + F.fe * 0.4).attr('text-anchor', 'end').attr('fill', '#646a73').text(U);
  // rótulos finales sin pisarse
  const cabeFin = m.r - 8;
  const its = fin.map((f) => { const dos = anchoTxt(f.txt, F.fe, 'txt', 600) > cabeFin; return { ...f, dos, y: y(f.val), h: F.fe * (dos ? 2.5 : 1.3) }; }).sort((a, b) => a.y - b.y);
  apartar(its, m.t, H - m.b);
  its.forEach((it) => {
    const tx = svg.append('text').attr('class', it.clase).attr('x', W - m.r + 6).attr('y', it.yy);
    if (!it.dos) { tx.attr('dy', '0.35em').text(it.txt); return; }
    tx.append('tspan').attr('x', W - m.r + 6).attr('dy', '-0.25em').text(it.a);
    tx.append('tspan').attr('x', W - m.r + 6).attr('dy', '1.15em').text(it.b);
  });
  // lectura al pasar el ratón
  const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#15181e').attr('stroke-width', 1).attr('stroke-dasharray', '3 3').style('display', 'none').attr('pointer-events', 'none');
  const linea = (l, q) => `<div class="t-fila"><i class="t-cuad" style="background:${l.col}"></i>${l.nom}: <span class="t-num">${q.v == null ? t('sin cifra', 'no figure') : fmt(q.v)}</span>${estTxt(q.e)}</div>`;
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', Math.max(1, W - m.l - m.r)).attr('height', Math.max(1, H - m.t - m.b)).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const yr = Math.max(a0, Math.min(a1, Math.round(x.invert(d3.pointer(ev)[0]))));
      const r = filas[yr - a0];
      regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
      const totL = (q, txt) => `<div class="t-proc"><b>${txt}</b>${tot ? `: <span class="t-num">${q.v == null ? t('sin total', 'no total') : fmt(q.v)}</span>${q.e & PARC ? ` <span class="t-est">${t('parcial', 'partial')}</span>` : ''}` : ''}</div>`;
      tip(`<b>${nombre(p)} · ${yr}</b> <span class="t-gris">${U}</span>${totL(r.ta, arribaTxt)}${arriba.map((l, i) => linea(l, r.A[i])).join('')}${totL(r.tb, abajoTxt)}${abajo.map((l, i) => linea(l, r.B[i])).join('')}`
        + (co2 ? '' : `<div class="t-proc">${t('comercio neto', 'net trade')}: <span class="t-num">${r.neto.v == null ? (r.neto.e & PARC ? t('no, total parcial', 'no, partial total') : t('sin cifra', 'no figure')) : signo(r.neto.v)}</span>${estTxt(r.neto.e)}</div>`), ev);
    })
    .on('mouseleave', () => { regla.style('display', 'none'); tip(null); });
}

// ───────── 3 · mapa ─────────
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
  // de más importador a más exportador: [-inf,-u4], …, [-u0,u0] neutro, …, [u4, inf]
  const cl = [];
  for (let i = um.length - 1; i >= 0; i--) cl.push({ lo: -(um[i + 1] ?? Infinity), hi: -um[i], col: NA[i] });
  cl.push({ lo: -um[0], hi: um[0], col: NEUTRO, neutro: true });
  um.forEach((u, i) => cl.push({ lo: u, hi: um[i + 1] ?? Infinity, col: AZ[i] }));
  return cl;
}
async function mapa() {
  const y = E.a, med = E.med, co2 = med === 'co2';
  await Promise.all([cargarPaneles([...panelesEne(), 'pob', ...(co2 ? [sidExtr(E.comb), CO2_TER[E.comb]] : [])]), co2 ? cargarDesc() : null, mundo()]);
  const cb = NOMC[E.comb], del = E.comb === 'total' ? 'de la' : 'del';
  titulo({
    neto: t(`¿Quién exporta y quién importa <b>${cb}</b>? <b>${y}</b>`, `Who exports and who imports <b>${cb}</b>? <b>${y}</b>`),
    auto: t(`¿Quién extrae más <b>${cb}</b> ${del} que consume? <b>${y}</b>`, `Who extracts more <b>${cb}</b> than it consumes? <b>${y}</b>`),
    co2: t(`¿Quién extrae más CO2 del que quema? <b>${cb[0].toUpperCase() + cb.slice(1)}, ${y}</b>`, `Who extracts more CO2 than it burns? <b>${cb[0].toUpperCase() + cb.slice(1)}, ${y}</b>`),
  }[med]);
  const U = co2 ? UNI_C() : UNI();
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
    // sin signo: cada lado lleva su rótulo («importador neto», «exportador neto»)
    if (c.neutro) return `± ${fmt(c.hi)}`;
    const a = Math.min(Math.abs(c.lo), Math.abs(c.hi)), b = Math.max(Math.abs(c.lo), Math.abs(c.hi));
    return b === Infinity ? `> ${fmt(a)}` : `${fmt(a)}–${fmt(b)}`;
  };
  CSV = filas.filter((r) => FLUJOS.some((f) => r[f].v != null) || (co2 && (r.x.v != null || r.q.v != null))).map((r) => ({
    pais: r.p.es, iso3: r.iso, anio: y, combustible: E.comb, unidad: U,
    extraccion: r.prod.v, importacion: r.imp.v, exportacion: r.exp.v, consumo_aparente: r.cons.v, comercio_neto: r.neto.v, autosuficiencia_pct: r.auto.v,
    ...(co2 ? { co2_extraido: r.x.v, co2_quemado: r.q.v, co2_extraido_menos_quemado: r.co2.v } : {}),
    total_parcial: FLUJOS.some((f) => r[f].e & PARC) ? 'sí' : 'no', estimado: FLUJOS.some((f) => r[f].e & EST) || (co2 && r.co2.e & EST) ? 'sí' : 'no',
  }));
  const titCl = { neto: t(`exportación − importación, ${U}`, `exports − imports, ${U}`), auto: t('extracción ÷ consumo aparente', 'extraction ÷ apparent consumption'), co2: t(`CO2 extraído − quemado, ${U}`, `CO2 extracted − burnt, ${U}`) }[med];
  const ley = `<div class="leyenda fl-ley fl-clases"><span class="nota">${titCl}</span>`
    + `<span class="fl-lado-l">${med === 'auto' ? t('consume más de lo que extrae', 'consumes more than it extracts') : med === 'co2' ? t('quema más', 'burns more') : t('importador neto', 'net importer')}</span>`
    + cl.map((c, i) => `<span title="${cuenta[i]} ${t('países', 'countries')}">${cuad(c.col, 1, c.neutro ? 'hueco' : '')}${etqC(c)} <small>${cuenta[i]}</small></span>`).join('')
    + `<span class="fl-lado-l">${med === 'auto' ? t('extrae más', 'extracts more') : med === 'co2' ? t('extrae más', 'extracts more') : t('exportador neto', 'net exporter')}</span>`
    + `<span>${cuad(SIN)}${t('sin cifra', 'no figure')}</span>${E.est ? `<span>${cuad('#8a8f98', 1, 'rayado')}${t('alguna cifra estimada', 'an estimated figure')}</span>` : ''}</div>`;
  const notas = [];
  notas.push(`<span class="nota">${fmt(conM.length, 0)} ${t('países con cifra', 'countries with a figure')}</span>`);
  if (nParc) notas.push(nota1(t(`${nParc} sin color por total parcial (falta algún combustible)`, `${nParc} uncoloured: partial total (a fuel missing)`)));
  if (nMal) notas.push(nota1(t(`${nMal} sin cociente: consumo aparente negativo o menor del 2 % de la extracción`, `${nMal} without ratio: apparent consumption negative or below 2 % of extraction`)));
  if (co2) notas.push(`<span class="nota">${notaFactores(null, [E.comb])}</span>`, `<span class="nota">${lineaLim()}</span>`);
  notas.push(`<span class="nota">${TACTIL.matches ? t('Toca un país para ver sus cifras; tócalo otra vez para ver su balance.', 'Tap a country to see its figures; tap it again to see its balance.') : t('Pulsa un país para ver su balance.', 'Click a country to see its balance.')}</span>`);
  const plot = armar('', ley + `<div class="leyenda fl-notas">${notas.join('')}</div>`);
  plot.classList.add('fl-plot-mapa');   // móvil: mapa y ranking uno encima del otro (css/flujos.css)
  plot.innerHTML = '<div class="fl-msplit"><div class="fl-mapa"></div><div class="fl-rank"></div></div>';
  // mapa (Equal Earth, sin la Antártida)
  const cont = plot.querySelector('.fl-mapa');
  const fc = MUNDO;
  const { svg, W, H } = svgEn(cont);
  const tr = tramas(svg);
  const proj = d3.geoEqualEarth().fitExtent([[2, 2], [W - 2, H - 2]], fc);
  const path = d3.geoPath(proj);
  const porI = new Map(filas.map((r) => [r.iso, r]));
  const conIso = (f) => f.iso3 && porIso.has(f.iso3);
  const colorDe = (f) => { const r = porI.get(f.iso3); return r && r.m.v != null ? cl[r.k].col : SIN; };
  const fv = (c) => (c.v == null ? t('sin cifra', 'no figure') : fmt(c.v));
  const tipP = (r) => `<b>${nombre(r.p)}</b> · ${y} · ${NOMC[E.comb]}<br>${FLUJOS.map((f) => `${nomF[f]}: <span class="t-num">${fv(r[f])}</span>${r[f].e & PARC ? ` <span class="t-est">${t('parcial', 'partial')}</span>` : ''}`).join('<br>')} <span class="t-gris">${UNI()}</span>`
    + `<div class="t-proc">${t('comercio neto', 'net trade')}: <span class="t-num">${r.neto.v == null ? '—' : signo(r.neto.v)}</span><br>${t('autosuficiencia', 'self-sufficiency')}: <span class="t-num">${r.auto.v == null ? (r.auto.e & MAL ? t('no se calcula', 'not computed') : '—') : `${fmt(r.auto.v, 0)} %`}</span></div>`
    + (co2 ? `<div class="t-proc">${t('CO2 extraído', 'CO2 extracted')}: <span class="t-num">${fv(r.x)}</span><br>${t('CO2 quemado', 'CO2 burnt')}: <span class="t-num">${fv(r.q)}</span> <span class="t-gris">${U}</span>${(() => { const d = descPais(r.iso).find((q) => q.c === E.comb); return d ? `<br><span class="t-gris">${t('de la diferencia, por factores (1950–2024)', 'of the gap, due to factors (1950–2024)')}: ${fmt(d.parte_factores_pct, 1)} %</span>` : ''; })()}</div>` : '')
    + (FLUJOS.some((f) => r[f].e & EST) || (co2 && r.co2.e & EST) ? `<div class="t-proc"><span class="t-est">${t('con alguna cifra estimada', 'with an estimated figure')}</span></div>` : '');
  svg.append('path').attr('d', path({ type: 'Sphere' })).attr('fill', '#f6f3ec').attr('stroke', '#d8d3c8');
  svg.append('g').selectAll('path').data(fc.features).join('path').attr('d', path).attr('fill', colorDe).attr('stroke', (f) => (colorDe(f) === NEUTRO ? '#c9c4b8' : '#fff')).attr('stroke-width', 0.6)
    .attr('class', (f) => (conIso(f) ? 'pais-mapa' : null))
    .on('mousemove', (ev, f) => { const r = conIso(f) && porI.get(f.iso3); if (r) tip(tipP(r), ev); else tip(null); })
    .on('mouseleave', () => tip(null))
    .on('click', (ev, f) => {
      if (!conIso(f)) return;
      if (tactilFl && !(ultToque.iso === f.iso3 && performance.now() - ultToque.t < 8000)) { ultToque = { iso: f.iso3, t: performance.now() }; return; }
      ultToque = { iso: null, t: 0 };
      abrirPais(f.iso3);
    });
  svg.append('g').attr('pointer-events', 'none').selectAll('path').data(fc.features.filter((f) => { const r = porI.get(f.iso3); return r && r.m.v == null && r.m.e & PARC; })).join('path').attr('d', path).attr('fill', tr.parc);
  if (E.est) svg.append('g').attr('pointer-events', 'none').selectAll('path').data(fc.features.filter((f) => { const r = porI.get(f.iso3); return r && r.m.v != null && r.m.e & EST; })).join('path').attr('d', path).attr('fill', tr.est);
  svg.append('g').attr('pointer-events', 'none').selectAll('path').data(fc.features.filter((f) => f.iso3 === E.iso)).join('path').attr('d', path).attr('fill', 'none').attr('stroke', '#15181e').attr('stroke-width', Math.max(1.8, F.fe / 6));
  // a la derecha: los mayores de cada lado (comercio neto o CO2) o los mayores consumidores y cuánto cubren (autosuficiencia)
  const rk = plot.querySelector('.fl-rank');
  // con tacto, filas de dedo (40 px, css/flujos.css): caben menos
  const filasMax = Math.max(3, Math.floor((rk.clientHeight - F.fl * 4.4) / (TACTIL.matches ? Math.max(40, F.fl * 1.72) : F.fl * 1.72)));
  const fila = (r, i, txt, frac, col) => `<button type="button" class="fl-r" data-iso="${r.iso}"${r.iso === E.iso ? ' aria-current="true"' : ''}><span class="i">${i + 1}</span><span class="nm">${nombre(r.p)}</span><span class="v">${txt}</span><i style="width:${Math.max(1, frac * 100).toFixed(1)}%;background:${col}"></i></button>`;
  let hr = '';
  if (med === 'auto') {
    const top = conM.length ? filas.filter((r) => r.cons.v > 0 && !(r.cons.e & PARC)).sort((a, b) => b.cons.v - a.cons.v).slice(0, filasMax) : [];
    hr = `<h4>${t('Mayores consumidores', 'Largest consumers')} <small>${t('y cuánto cubren con lo que extraen', 'and how much their extraction covers')}</small></h4>`
      + (top.map((r, i) => fila(r, i, r.auto.v == null ? '—' : `${fmt(r.auto.v, 0)} %`, Math.min(1, (r.auto.v || 0) / 200), r.auto.v == null ? SIN : cl[claseDe(r.auto.v)].col)).join('') || `<p class="nota">${t('Sin cifras.', 'No figures.')}</p>`)
      + `<p class="nota">${t('Barra hasta 200 %.', 'Bar up to 200 %.')}</p>`;
  } else {
    const n2 = Math.max(2, Math.floor(filasMax / 2));
    const pos = conM.filter((r) => r.m.v > 0).sort((a, b) => b.m.v - a.m.v).slice(0, n2), neg = conM.filter((r) => r.m.v < 0).sort((a, b) => a.m.v - b.m.v).slice(0, n2);
    const mx = d3.max([...pos, ...neg], (r) => Math.abs(r.m.v)) || 1;
    hr = `<h4>${co2 ? t('Extrae más CO2 del que quema', 'Extracts more CO2 than it burns') : t('Mayores exportadores netos', 'Largest net exporters')}</h4>${pos.map((r, i) => fila(r, i, signo(r.m.v), Math.abs(r.m.v) / mx, AZ[3])).join('') || `<p class="nota">${t('Ninguno con cifra.', 'None with a figure.')}</p>`}`
      + `<h4>${co2 ? t('Quema más CO2 del que extrae', 'Burns more CO2 than it extracts') : t('Mayores importadores netos', 'Largest net importers')}</h4>${neg.map((r, i) => fila(r, i, signo(r.m.v), Math.abs(r.m.v) / mx, NA[2])).join('') || `<p class="nota">${t('Ninguno con cifra.', 'None with a figure.')}</p>`}`
      + `<p class="nota">${U}</p>`;
  }
  rk.innerHTML = hr;
  if (ESTRECHA.matches) rk.style.height = 'auto';   // móvil: medido el sitio, la caja se ajusta a lo que lleva
  rk.querySelectorAll('.fl-r').forEach((b) => b.addEventListener('click', () => abrirPais(b.dataset.iso)));
}

// ───────── montar ─────────
const FN = { balance, tiempo, mapa };
function montar() { montarOpciones(); montarMandos(); return dibujar(); }
let turno = 0;
async function dibujar(rapido) {
  const mio = ++turno;
  guardar();
  if (!rapido) G.innerHTML = `<p class="cargando">${t('Cargando…', 'Loading…')}</p>`;
  try { await FN[E.v](); } catch (err) { if (mio === turno) { console.error(err); vacio(t('No se pudo dibujar', 'Could not draw'), String(err.message || err)); } }
}
function bajarCSV() {
  if (!CSV.length) return;
  const cols = [...new Set(CSV.flatMap((r) => Object.keys(r)))];
  const txt = [`# CHE data · flujos · ${E.v} · ${new Date().toISOString().slice(0, 10)}`, '# Cifras provisionales: no publicar', cols.join(','), ...CSV.map((r) => cols.map((c) => (typeof r[c] === 'number' ? +r[c].toPrecision(6) : `"${String(r[c] ?? '').replace(/"/g, '""')}"`)).join(','))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv' })); a.download = `che_flujos_${E.v}_${E.iso}.csv`; a.click();
}
let _ancho = window.innerWidth, _alto = window.innerHeight;
// en el teléfono, la barra de direcciones cambia el alto al desplazar: solo un cambio de ancho (girar) redibuja
window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - _ancho) > 30 || (!ESTRECHA.matches && Math.abs(window.innerHeight - _alto) > 30)) { _ancho = window.innerWidth; _alto = window.innerHeight; medirLetra(); dibujar(true); } });
await montar();
window.__che = { listo: true };
