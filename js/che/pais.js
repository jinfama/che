import { arrancar, cargar, avisoProvisional, t, fmt, nombre, sinTildes, filas, tip, desRLE, camposClase } from './comun.js';
import { globo } from './globo.js';
import { lineas, apiladas, tiras, prepararCodigos, cortaDe, idDeFuente } from './graficas.js';
import { MARCA, hayAviso, cotaAlta, sumaIncompleta } from './avisos.js';
import { claseDe, leyendaClases, leyendaTrazo, barraClases, tablaClases, muestraClase, nombreClase, sinClase, ORDEN_CLASES } from './clases.js';
import { montarAnalisis } from './pais_analisis.js';

arrancar('pais.html');
const C = await prepararCodigos();
const indice = await cargar('indice.json');
const porIso = new Map(indice.map((p) => [p.iso3, p]));
await avisoProvisional(document.getElementById('ficha'));

export const COLOR = {
  co2_carbon: '#2a2a2a', co2_petroleo: '#ee5a24', co2_gas: '#4b92dc', co2_otros: '#9a948a', co2_fosil: '#15181e',
  co2_cemento: '#b9b2a4', co2_antorcha: '#e3a92f', co2_suelo: '#6f8f3a',
  ch4_ganado: '#a0572f', ch4_agri: '#d0915c', ch4_energia: '#575d68', ch4_ippu: '#9aa0a8', ch4_residuos: '#8c7aa8', ch4_otros: '#c8ccd2',
  n2o_ganado: '#7a5230', n2o_agri: '#9bb35a', n2o_energia: '#3f454f', n2o_ippu: '#b3b8bf', n2o_residuos: '#6d5c8a', n2o_otros: '#d9dce0',
  carbon: '#2a2a2a', petroleo: '#ee5a24', gas: '#4b92dc',
};
const FLUJOS = [['prod', 'producción (extracción)', 'production (extraction)'], ['imp', 'importaciones', 'imports'],
  ['exp', 'exportaciones', 'exports'], ['cons', 'consumo aparente', 'apparent consumption'], ['bunk', 'búnkeres', 'bunkers']];
const COMBS = [['carbon', 'carbón', 'coal'], ['petroleo', 'petróleo', 'oil'], ['gas', 'gas', 'gas']];
const GWP_FOSIL = new Set(['ch4_energia', 'ch4_ippu']);

const valorCO2 = (p) => p.r?.co2_fosil_acum_mt ?? null;
const maxCO2 = d3.max(indice, valorCO2);
const escala = d3.scaleSequentialLog([30, maxCO2], (k) => d3.interpolateRgb('#fbf8f2', '#2b3340')(Math.pow(k, 1.35))).clamp(true);
const colorPais = (iso) => { const p = porIso.get(iso); const v = p && valorCO2(p); return v > 0 ? escala(v) : '#e7e2d7'; };
document.getElementById('sel-ley').innerHTML = `<span>${t('CO2 fósil acumulado', 'Cumulative fossil CO2')}</span>
  <span class="grad" style="background:linear-gradient(90deg,#fbf8f2,#c9c7c1,#2b3340)"></span><span>${t('poco', 'low')} → ${fmt(maxCO2 / 1000, 0)} Gt</span>`;

const G = await globo(document.getElementById('globo'), {
  alSeleccionar: (iso) => porIso.has(iso) && elegir(iso, true),
  alPasar: (iso, ev) => {
    const p = iso && porIso.get(iso);
    if (!p) return tip(null);
    tip(`<b>${nombre(p)}</b><br>${t('CO2 fósil acumulado', 'Cumulative fossil CO2')}: ${p.r?.co2_fosil_acum_mt != null ? fmt(p.r.co2_fosil_acum_mt / 1000, 2) + ' Gt' : '—'}
      ${p.r?.co2_fosil_che_pct != null ? `<br><span class="t-est">${fmt(p.r.co2_fosil_che_pct, 1)} % ${t('calculado por CHE', 'computed by CHE')}</span>` : ''}`, ev);
  },
});
G.colorear(colorPais);

let orden = 'co2';
const lista = document.getElementById('lista');
const buscar = document.getElementById('buscar');
function pintarLista() {
  const q = sinTildes(buscar.value.trim());
  let ps = indice.filter((p) => !q || sinTildes(p.es).includes(q) || sinTildes(p.en).includes(q) || p.iso3.toLowerCase() === q);
  if (orden === 'co2') ps.sort((a, b) => (valorCO2(b) ?? -1) - (valorCO2(a) ?? -1));
  else if (orden === 'che') ps.sort((a, b) => (b.r?.co2_fosil_che_pct ?? -1) - (a.r?.co2_fosil_che_pct ?? -1));
  else ps.sort((a, b) => nombre(a).localeCompare(nombre(b)));
  lista.innerHTML = ps.map((p) => {
    const v = orden === 'che' ? p.r?.co2_fosil_che_pct : valorCO2(p);
    const max = orden === 'che' ? 100 : maxCO2;
    const w = v ? Math.sqrt(v / max) * 100 : 0;
    const cifra = orden === 'che' ? (v != null ? fmt(v, 1) + ' %' : '—') : (v != null ? fmt(v / 1000, 2) + ' Gt' : '—');
    return `<button type="button" data-iso="${p.iso3}">${nombre(p)} <span class="cifra">${cifra}</span><span class="barra"><i style="width:${w}%"></i></span></button>`;
  }).join('');
  return ps;
}
lista.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) elegir(b.dataset.iso, true); });
buscar.addEventListener('input', pintarLista);
buscar.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { const ps = pintarLista(); if (ps[0]) elegir(ps[0].iso3, true); } });
document.getElementById('orden').addEventListener('click', (ev) => {
  const b = ev.target.closest('button'); if (!b) return;
  orden = b.dataset.o;
  document.querySelectorAll('#orden button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  pintarLista();
});
pintarLista();

async function elegir(iso, desplazar, hash = '') {
  history.replaceState(null, '', `?iso=${iso}${hash}`);
  G.elegir(iso);
  lista.querySelectorAll('button').forEach((b) => b.classList.toggle('activo', b.dataset.iso === iso));
  await pintarFicha(iso);
  if (desplazar) document.getElementById('ficha').scrollIntoView({ behavior: 'smooth' });
}

function suma(fs, filtro = () => true) { return fs.reduce((a, f) => a + (f.v != null && filtro(f) ? f.v : 0), 0); }
function rango(fs) { const c = fs.filter((f) => f.v != null); return c.length ? [c[0].y, c[c.length - 1].y] : null; }
function ultimo(fs, soloObs) { for (let i = fs.length - 1; i >= 0; i--) if (fs[i].v != null && (!soloObs || fs[i].e === 'obs')) return fs[i]; return null; }

const MUNDO = 'mundo|World';
const GRIS = '#8a8f98', GRIS_CLARO = '#c3c0b8';
const MUNDO_IDH = await cargar('mundo_idh.json').catch(() => null);
const MUNDO_POB = await cargar('mundo_pob.json').catch(() => null);
const MUNDO_PIB = await cargar('mundo_pib.json').catch(() => null);
const NOTA_TOTAL_MUNDO = (await cargar('wiki/notas.json').catch(() => null))?.total_mundial;
function avisoPob(core, S) {
  const tx = [];
  for (const x of core.erratas_pob || []) {
    if (x.e === 'india_1947_doble_recuento') {
      const ej = Object.entries(x.ej || {}).map(([y, v]) => t(`${fmt(v, 1)} millones en ${y}`, `${fmt(v, 1)} million in ${y}`));
      const lista = ej.length > 1 ? ej.slice(0, -1).join(', ') + t(' y ', ' and ') + ej.at(-1) : ej[0] || '';
      tx.push(t(`hasta ${x.y1}, la serie cuenta de más parte de lo que hoy son Pakistán y Bangladés, que van además aparte con su propia serie: ${x.ymax ? `hasta ${x.ymax} es la India indivisa y de ${x.ymax + 1} a ${x.y1} baja en línea hasta el nivel de la India de hoy` : 'es la India indivisa'}${lista ? ` (lo contado de más: ${lista})` : ''}. La densidad de esos años sale alta (divide por la superficie de la India de hoy) y las cifras por habitante dividen por esa población.`,
        `until ${x.y1}, the series counts in part of today's Pakistan and Bangladesh, which are also listed separately with their own series: ${x.ymax ? `until ${x.ymax} it is undivided India, and from ${x.ymax + 1} to ${x.y1} it falls in a straight line to the level of today's India` : 'it is undivided India'}${lista ? ` (counted twice: ${lista})` : ''}. Density in those years comes out high (it divides by the area of today's India) and per-person figures divide by that population.`));
    } else if (x.e === 'arabia_saudi_costura_1950') {
      const p = (y) => S.pob?.find((f) => f.y === y)?.v, a = p(x.y1), b = p(x.y1 + 1);
      const cif = a && b ? t(` (${fmt(a / 1e6, 2)} millones en ${x.y1} y ${fmt(b / 1e6, 2)} en ${x.y1 + 1})`, ` (${fmt(a / 1e6, 2)} million in ${x.y1} and ${fmt(b / 1e6, 2)} in ${x.y1 + 1})`) : '';
      tx.push(t(`hasta ${x.y1}, la serie es una conjetura de Gapminder muy por encima del nivel que da la ONU desde ${x.y1 + 1}${cif}, y la base pide no usar ese nivel. La densidad y las cifras por habitante de esos años dividen por ella y salen bajas.`,
        `until ${x.y1}, the series is a Gapminder conjecture far above the level the UN gives from ${x.y1 + 1}${cif}, and the dataset asks not to use that level. Density and per-person figures in those years divide by it and come out low.`));
    }
  }
  return tx.length ? `<b>${t('Fe de erratas de la población', 'Population erratum')}</b><br>${t('La base de población la tiene apuntada como errata; aquí van las cifras como están: ', 'The population dataset lists it as an erratum; figures here are shown as they are: ')}${tx.join(' ')}` : '';
}
const refIdh = (k) => { const m = MUNDO_IDH?.[k]; return m ? [{ label: t('mundo (media de la base del IDH)', 'world (HDI dataset mean)'), filas: m.v.map((v, i) => ({ y: m.y0 + i, p: v })), color: GRIS, dash: '' }] : []; };
const umbralCobertura = async () => (await cargar('agregados/meta.json').catch(() => null))?.umbral_cobertura ?? 80;
async function panelPais(sid, iso) {
  const p = await cargar(`panel/${sid}.json`).catch(() => null);
  const k = p ? p.iso.indexOf(iso) : -1;
  if (k < 0) return null;
  const fl = desRLE(p.f[k], p.v[k].length);
  return p.v[k].map((v, i) => ({ y: p.y0 + i, v, fl: fl[i] }));
}
function refsMundo(A, umbral) {
  const j = A.agr.indexOf(MUNDO);
  if (j < 0) return null;
  const f = A.ph[j].map((p, i) => ({ y: A.y0 + i, p, ok: p != null && A.cob[j][i] != null && A.cob[j][i] >= umbral }));
  const solida = f.map((d) => ({ y: d.y, p: d.ok ? d.p : null }));
  const hayOk = f.some((d) => d.ok), hayPocos = f.some((d) => d.p != null && !d.ok);
  const refs = [];
  if (hayOk) refs.push({ label: t('mundo (media de los países con cifra)', 'world (mean of the countries with a figure)'), filas: solida, color: GRIS, dash: '' });
  return { refs, desde: f.find((d) => d.ok)?.y ?? null, hayPocos, hayOk };
}

function graficasMundo(padre, ctx, { tituloHab, tituloParte, opciones, cuerpoParte }) {
  const { S, F, core, graf } = ctx;
  const pobY = new Map((S.pob || []).filter((f) => f.v > 0).map((f) => [f.y, f.v]));
  const unaOp = opciones.length === 1;
  const pastillas = unaOp ? '' : `<div class="controles"><div class="pastillas">${opciones.map((o, i) => `<button type="button" data-k="${o.k}" aria-pressed="${i === 0}">${o.corto}</button>`).join('')}</div></div>`;
  const cH = graf(padre, tituloHab, '&nbsp;', pastillas);
  const cP = graf(padre, tituloParte, '&nbsp;', '');
  const subH = cH.parentElement.querySelector('.g-sub'), subP = cP.parentElement.querySelector('.g-sub');
  const nombrePais = nombre(core);
  let turno = 0;
  const dibuja = async (k) => {
    const mio = ++turno;
    const op = opciones.find((o) => o.k === k) || opciones[0];
    const [A, tot, umbral] = await Promise.all([cargar(`agregados/${op.k}.json`).catch(() => null), op.filas(), umbralCobertura()]);
    if (mio !== turno) return;
    const uHabTxt = t(op.uHab, op.uHab.replace(' por habitante', ' per person'));
    const filasHab = (tot || []).map((f) => { const p = pobY.get(f.y); return { y: f.y, v: f.v != null && p ? f.v * 1e6 / p : null, e: f.e, s: f.s, m: f.m, n: f.n, c: f.c, pf: f.pf, cu: f.cu, inc: f.inc, iq: f.iq, tm: f.tm, tz: f.tz, mz: f.mz, fu: f.fu, suma: f.suma, sc: f.sc, co2: f.co2 }; });
    const unidadOk = !!A && A.u_tot === op.uTot && A.u_hab === op.uHab;
    const R = A && unidadOk ? refsMundo(A, umbral) : null;
    const mundoTxt = R ? (R.hayOk
      ? t(`Línea gris: el mundo, media de los países con cifra (su total entre su población, tal como lo da la base de emisiones). Desde ${R.desde}, cuando esos países suman al menos el ${umbral} % de la población mundial${R.hayPocos ? '; antes no se dibuja, porque son pocos y la media saltaría cada vez que entra un país' : ''}.`,
        `Grey line: the world, mean of the countries with a figure (their total divided by their population, as given by the emissions dataset). From ${R.desde}, when those countries add up to at least ${umbral} % of the world population${R.hayPocos ? '; not drawn before, because they are few and the mean would jump each time a country enters' : ''}.`)
      : t(`Sin línea del mundo: en ningún año los países con cifra suman el ${umbral} % de la población mundial.`, `No world line: in no year do the countries with a figure reach ${umbral} % of the world population.`))
      : (A && !unidadOk ? t('Sin línea del mundo: la unidad de la base de emisiones no coincide con la del país.', 'No world line: the unit in the emissions dataset does not match the country\'s.') : t('Sin línea del mundo: la base de emisiones no la da para esta cifra.', 'No world line: the emissions dataset does not give it for this figure.'));
    const errP = (core.erratas_pob || [])[0];
    const errTxt = errP ? ' ' + t(`Ojo: la población de este país hasta ${errP.y1} está en la fe de erratas de su base (en «PIB y población»).`, `Note: this country's population up to ${errP.y1} is in its dataset's erratum (see «GDP and population»).`) : '';
    subH.innerHTML = `${t(`${nombrePais}: su total entre su población (base de población).`, `${nombrePais}: its total divided by its population (population dataset).`)}${errTxt} ${mundoTxt}${op.nota ? ' ' + op.nota : ''}`;
    lineas(cH, {
      series: [{ id: op.k, label: nombrePais, color: '#15181e', filas: filasHab }],
      referencia: R ? R.refs : [], unidad: uHabTxt, ficha: F, alto: 260,
      avisos: [{ sid: op.sid, iso: core.iso3, hab: 'web', nom: nombrePais }, ...(R?.hayOk ? [{ sid: op.sid, iso: 'MUNDO', hab: 'base', nom: t('mundo', 'world'), min: R.desde }] : [])],
    });
    const j = A && unidadOk ? A.agr.indexOf(MUNDO) : -1;
    const avA = (A?.avisos || []).filter((x) => x.agr === MUNDO).map((x) => t(x.es, x.en)).join(' ');
    const met = t('cociente: cifra del país ÷ total de los países con cifra que da la base de emisiones', 'ratio: country figure ÷ total of the countries with a figure given by the emissions dataset');
    const filasP = (tot || []).map((f) => {
      const i = f.y - (A ? A.y0 : 0), W = j >= 0 ? A.tot[j][i] : null, c = j >= 0 ? A.cob[j][i] : null;
      const ok = f.v != null && W > 0 && c != null && c >= umbral;
      return { y: f.y, v: ok ? 100 * f.v / W : null, e: f.e, m: met, n: -1, c: f.c, pf: f.pf, cu: f.cu, sc: f.sc };
    });
    subP.innerHTML = j >= 0
      ? `${cuerpoParte(op)} ${t(`Es un cociente que declaramos aquí: el visor no estima el total mundial, lo copia. Solo se dibuja donde los países con cifra suman al menos el ${umbral} % de la población mundial${R?.desde ? ` (desde ${R.desde})` : ''}.`, `This is a ratio declared here: the viewer does not estimate the world total, it copies it. Drawn only where the countries with a figure add up to at least ${umbral} % of the world population${R?.desde ? ` (from ${R.desde})` : ''}.`)}`
      : t('Sin parte del mundo: la base de emisiones no da el total mundial en esta unidad.', 'No share of the world: the emissions dataset gives no world total in this unit.');
    if (op.notaParte && j >= 0) subP.insertAdjacentHTML('beforeend', ' ' + op.notaParte);
    if (avA && j >= 0) subP.insertAdjacentHTML('beforeend', ` <b>${t('Error conocido de la energía.', 'Known error in the energy data.')}</b> ${avA}`);
    lineas(cP, { series: [{ id: `${op.k}_parte`, label: t('parte del mundo', 'share of the world'), color: '#2d6ab0', filas: filasP }], unidad: t('% del mundo', '% of the world'), ficha: F, alto: 260,
      avisos: [{ sid: op.sid, iso: core.iso3, nom: nombrePais }, { sid: op.sid, iso: 'MUNDO', nom: t('mundo', 'world'), min: R?.desde ?? undefined }] });
  };
  cH.parentElement.querySelector('.pastillas')?.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    cH.parentElement.querySelectorAll('.pastillas button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    dibuja(b.dataset.k);
  });
  dibuja(opciones[0].k);
}

function clasesTotal(core, sid) {
  const x = core.clases_total?.[sid];
  if (!x) return new Map();
  const cl = camposClase(x, x.n);
  return new Map(Array.from({ length: x.n }, (_, i) => { const f = cl(i); return [x.y0 + i, f.c && f.c !== 'sin' ? f : { sc: true }]; }));
}

const deLista = (id) => id.startsWith('tramos');
function textoApartado(core, a) {
  let h = '', ul = [];
  const cierra = () => { if (ul.length) h += `<ul>${ul.join('')}</ul>`; ul = []; };
  for (const [id, es, en] of a.ids.flatMap((k) => core.texto_clases.filter(([id]) => id === k))) {
    for (const l of t(es, en).split('\n').filter(Boolean)) {
      if (!l.startsWith('- ')) { cierra(); h += `<p>${l}</p>`; continue; }
      ul.push(`<li>${deLista(id) ? l.slice(2).replace(/^(.+?)\. /, '<b>$1.</b> ') : l.slice(2)}</li>`);
    }
  }
  cierra();
  return h && `<div class="cl-txt">${a.es ? `<h4>${t(a.es, a.en)}</h4>` : ''}${h}</div>`;
}
function lineaEmpalmes(core) {
  const cuenta = (pre) => Object.entries(core.series || {}).filter(([k, s]) => k.startsWith(pre) && s.c && !s.suma)
    .reduce((a, [, s]) => a + desRLE(s.c, s.v.length).filter((c) => c === 'empalmado').length, 0);
  const ene = cuenta('ene_'), co2 = cuenta('co2_');
  if (!ene && !co2) return '';
  const n = (x, es, en) => (x ? t(`${fmt(x, 0)} ${es}`, `${fmt(x, 0)} ${en}`) : '');
  const que = [n(ene, 'de energía', 'in energy'), n(co2, 'de CO₂', 'in CO₂')].filter(Boolean).join(t(' y ', ' and '));
  return `<p class="cl-empalmes">${muestraClase('empalmado')}<b>${t('Cifras reescaladas para empalmar', 'Figures rescaled to splice')}: ${que}.</b> `
    + t('Son cifras de una fuente subidas o bajadas para enlazarlas con otra serie; al pasar el ratón por un año sale la cifra que da la fuente. Nota de método en revisión.',
      'They are source figures raised or lowered to join them to another series; hovering over a year shows the figure the source gives. Method note under review.')
    + '</p>';
}
function cajaClases(core) {
  const K = core.clases;
  if (!K?.energia && !K?.co2) return '';
  const ap = core.texto_clases ? C.clases_apartados || [] : [], con = (id) => ap.find((a) => a.ids.includes(id));
  const entrada = con('resto'), bajo = { energia: con('tramos_energia'), co2: con('tramos_co2') };
  const pon = (a) => (a ? textoApartado(core, a) : '');
  const uno = (k, tit, q) => {
    const ps = [K[k]?.antes, K[k]?.desde].filter(Boolean);
    if (!ps.length) return `<div class="cl-bloque"><h3>${tit}</h3><p class="cl-frase">${t('Sin cifras.', 'No figures.')}</p>${pon(bajo[k])}</div>`;
    return `<div class="cl-bloque"><h3>${tit}</h3>
    ${ps.map((b) => `<div class="cl-peri"><b>${b.y0}-${b.y1}</b><div>${barraClases(b.cantidad, { rotulo: t(`en ${q}`, `in ${q}`) })}${barraClases(b.casillas, { rotulo: t(`en número de cifras (${fmt(b.n, 0)})`, `in number of figures (${fmt(b.n, 0)})`) })}</div></div>`).join('')}
    <p class="cl-ley">${ORDEN_CLASES.filter((c) => ps.some((b) => b.cantidad[c] > 0 || b.casillas[c] > 0)).map((c) => `<span>${muestraClase(c)}${nombreClase(c)}</span>`).join('')}</p>
    <details class="cl-det"><summary>${t('ver las cifras', 'see the figures')}</summary>${tablaClases(ps.flatMap((b) => [[q, b.cantidad], [t('cifras', 'figures'), b.casillas]]), ps.map((b) => `${b.y0}-${b.y1}`))}</details>
    ${pon(bajo[k])}</div>`;
  };
  const otros = ap.filter((a) => a !== entrada && !Object.values(bajo).includes(a)).map((a) => [a, pon(a)]).filter(([, h]) => h);
  const R = core.reparto_co2, rep = R ? `<div class="cl-txt"><h4>${t('CO2 repartido', 'Apportioned CO2')}, ${R[0] === R[1] ? R[0] : R.join('-')}.</h4><p>${t(C.nota_reparto_co2.es, C.nota_reparto_co2.en)}</p></div>` : '';
  return `<div class="cl-caja" id="f-clases"><p class="cl-tit">${t('¿De dónde salen estas cifras?', 'Where do these figures come from?')}<a href="metodologia.html?parte=general#g0">${t('qué quiere decir cada clase', 'what each class means')}</a></p>
    ${lineaEmpalmes(core)}
    ${pon(entrada)}
    <div class="cl-dos">${uno('energia', t('energía fósil', 'fossil energy'), t('energía', 'energy'))}${uno('co2', t('CO2 fósil y cemento', 'fossil CO2 and cement'), t('toneladas', 'tonnes'))}</div>
    ${rep || otros.length ? `<div class="cl-resto">${rep}${otros.length ? `<details class="cl-det"><summary>${t('más detalle', 'more detail')}: ${otros.map(([a]) => t(a.es, a.en).replace(/\.$/, '').replace(/^(?!CO)./, (x) => x.toLowerCase())).join('; ')}</summary>${otros.map(([, h]) => h).join('')}</details>` : ''}</div>` : ''}</div>`;
}

async function pintarFicha(iso) {
  const caja = document.getElementById('ficha');
  caja.querySelectorAll(':scope > :not(.caja-aviso)').forEach((n) => n.remove());
  const cargando = document.createElement('p'); cargando.className = 'cargando envoltura'; cargando.textContent = t('Cargando la ficha…', 'Loading…');
  caja.append(cargando);
  const [core, det] = await Promise.all([cargar(`paises/${iso}.json`), cargar(`paises/${iso}.det.json`).catch(() => null)]);
  const F = { ...core, notas: det?.notas || [], notas_en: det?.notas_en || null, unidades: det?.unidades || [], ediciones: det?.ediciones || [] };
  const S = {};
  for (const [k, s] of Object.entries(core.series)) S[k] = filas({ ...s, imp: det?.imp?.[k] });
  const lab = (k) => (core.series[k] ? t(core.series[k].es, core.series[k].en) : k);
  cargando.remove();

  const fos = S.co2_fosil || [];
  const acum = suma(fos), acumChe = suma(fos, (f) => f.e === 'est');
  const rf = rango(fos);
  const pubMismos = fos.filter((f) => f.e === 'est' && f.p != null);
  const nuestroMismos = suma(pubMismos), gcpMismos = pubMismos.reduce((a, f) => a + f.p, 0);
  const suelo = S.co2_suelo || [];
  const pib = S.pib_pc && ultimo(S.pib_pc, true), idh = S.idh && ultimo(S.idh);
  const pob = S.pob && ultimo(S.pob);
  const prodIni = ['carbon', 'petroleo', 'gas'].map((c) => S[`ene_${c}_prod`]).filter(Boolean)
    .map((fs) => fs.find((f) => f.v > 0 && ['observado', 'repartido', 'empalmado'].includes(claseDe(f)))).filter(Boolean);
  const primerObs = prodIni.length ? d3.min(prodIni, (f) => f.y) : null;
  const primerRep = prodIni.some((f) => f.y === primerObs) && prodIni.filter((f) => f.y === primerObs).every((f) => claseDe(f) === 'repartido');

  const falta = rf ? sumaIncompleta(core.iso3, rf[0], rf[1]) : '';
  const cab = document.createElement('div');
  cab.innerHTML = `
  <section class="f-cab grano"><div class="envoltura">
    <p class="etiqueta">${t('Ficha de país', 'Country sheet')} · ${core.iso3}</p>
    <h2>${nombre(core)}</h2>
    <div class="f-reg">${core.regm || core.reg || ''}</div>
    <div class="kpis">
      <div class="kpi"><div class="k-t">${t('CO2 fósil acumulado', 'Cumulative fossil CO2')}</div><div class="k-n">${acum ? fmt(acum / 1000, 2) : '—'}</div><div class="k-u">Gt CO2${rf ? ` · ${rf[0]}–${rf[1]}` : ''}</div>${falta ? `<div class="k-u" title="${falta.replace(/"/g, '&quot;')}"><a class="av-k" href="#f-emi">${t('en algunos años falta un combustible', 'a fuel is missing in some years')}</a></div>` : ''}${rf && hayAviso([{ sid: 'co2_fosil', iso: core.iso3 }], rf[0], rf[1]) ? `<div class="k-u"><a class="av-k" href="#f-emi">${MARCA}${t('incluye años con aviso', 'includes years with a warning')}</a></div>` : ''}</div>
      <div class="kpi che"><div class="k-t">${t('Calculado por CHE', 'Computed by CHE')}</div><div class="k-n">${acum ? fmt(100 * acumChe / acum, 1) + ' %' : '—'}</div><div class="k-u">${t('de ese acumulado; el resto, de otras bases', 'of that total; the rest, from other datasets')}</div></div>
      <div class="kpi"><div class="k-t">${t('CO2 de usos del suelo', 'Land-use CO2')}</div><div class="k-n">${suelo.length ? fmt(suma(suelo) / 1000, 2) : '—'}</div><div class="k-u">Gt CO2 ${t('acumulado', 'cumulative')}</div></div>
      <div class="kpi"><div class="k-t">${t('Primera extracción con fuente', 'First extraction from a source')}</div><div class="k-n">${primerObs ?? '—'}</div><div class="k-u">${t('carbón, petróleo o gas', 'coal, oil or gas')}${primerRep ? t('; parte de un territorio mayor', '; share of a larger territory') : ''}</div></div>
      <div class="kpi"><div class="k-t">${t('PIB por habitante', 'GDP per capita')}</div><div class="k-n">${pib ? fmt(pib.v, 0) : '—'}</div><div class="k-u">int$ 2011${pib ? ' · ' + pib.y : ''}</div></div>
      <div class="kpi"><div class="k-t">${t('IDH (CHE)', 'HDI (CHE)')}</div><div class="k-n">${idh ? fmt(idh.v, 3) : '—'}</div><div class="k-u">${idh ? idh.y : ''}</div></div>
      <div class="kpi"><div class="k-t">${t('Población', 'Population')}</div><div class="k-n">${pob ? fmt(pob.v / 1e6, 1) : '—'}</div><div class="k-u">${t('millones', 'million')}${pob ? ' · ' + pob.y : ''}</div></div>
    </div>
    ${cajaClases(core)}
  </div></section>
  <nav class="f-nav"><div class="envoltura">
    <a href="#f-emi"><span class="num">01</span>${t('emisiones', 'emissions')}</a>
    <a href="#f-ene"><span class="num">02</span>${t('energía fósil', 'fossil energy')}</a>
    <a href="#f-pib"><span class="num">03</span>${t('PIB y población', 'GDP and population')}</a>
    <a href="#f-idh"><span class="num">04</span>${t('IDH', 'HDI')}</a>
    <a href="#f-ana"><span class="num">05</span>${t('análisis', 'analysis')}</a>
    <a href="#f-cal"><span class="num">06</span>${t('calidad del dato', 'data quality')}</a>
    <a href="#f-fue"><span class="num">07</span>${t('fuentes', 'sources')}</a>
    <a href="metodologia.html?pais=${core.iso3}#pais"><span class="num">→</span>${t('metodología del país', 'country methods')}</a>
  </div></nav>`;
  caja.append(...cab.children);

  const env = document.createElement('div');
  env.className = 'envoltura ancha';
  caja.append(env);
  const sec = (id, num, tit, lede) => {
    const s = document.createElement('section');
    s.className = 'f-sec'; s.id = id;
    s.innerHTML = `<h2 class="seccion"><span class="num">${num}</span>${tit}</h2>${lede ? `<p class="lede">${lede}</p>` : ''}`;
    env.append(s);
    return s;
  };
  const graf = (padre, tit, sub, extra = '') => {
    const g = document.createElement('div');
    g.className = 'grafica';
    g.innerHTML = `<p class="g-titulo">${tit}</p>${sub ? `<p class="g-sub">${sub}</p>` : ''}${extra}<div class="lienzo"></div>`;
    padre.append(g);
    return g.querySelector('.lienzo');
  };
  const ctxM = { S, F, core, graf };

  const tieneEmi = Object.values(core.series).some((s) => s.b === 'emi');
  let ledeEmi = t('Sin cifras de emisiones para este territorio.', 'No emission figures for this territory.');
  if (acum) {
    ledeEmi = t(
      `De ${rf[0]} a ${rf[1]}, ${nombre(core)} emitió <b>${fmt(acum / 1000, 2)} Gt de CO2</b> al quemar carbón, petróleo y gas. <b>${fmt(100 * acumChe / acum, 1)} %</b> son cifras nuevas que calcula CHE con la energía fósil del país.`,
      `From ${rf[0]} to ${rf[1]}, ${nombre(core)} emitted <b>${fmt(acum / 1000, 2)} Gt of CO2</b> from coal, oil and gas. <b>${fmt(100 * acumChe / acum, 1)} %</b> are new figures computed by CHE from the country's fossil energy.`);
    if (pubMismos.length) ledeEmi += ' ' + t(
      `En los ${pubMismos.length} años en que el Global Carbon Project también da cifra, la nuestra suma ${fmt(nuestroMismos / 1000, 2)} Gt y la suya ${fmt(gcpMismos / 1000, 2)} Gt (${fmt(100 * (nuestroMismos / gcpMismos - 1), 1)} %).`,
      `In the ${pubMismos.length} years for which the Global Carbon Project also has a figure, ours adds up to ${fmt(nuestroMismos / 1000, 2)} Gt and theirs to ${fmt(gcpMismos / 1000, 2)} Gt (${fmt(100 * (nuestroMismos / gcpMismos - 1), 1)} %).`);
  }
  const s1 = sec('f-emi', '01', t('emisiones', 'emissions'), ledeEmi);
  if (tieneEmi) {
    s1.insertAdjacentHTML('beforeend', leyendaTrazo() + `<p class="nota">${t('El trazo dice de dónde sale la cifra; el color es el de cada serie. Debajo de cada gráfica, una tira aparte lo repite año a año, con sus propios colores. En las áreas, rayado blanco: años estimados. Línea gris: lo que publica la base de referencia para el mismo año.', 'The line style tells where the figure comes from; the colour belongs to each series. Below each chart, a separate strip repeats it year by year, with its own colours. In areas, white hatching: estimated years. Grey line: what the reference dataset publishes for the same year.')}</p>`);
    const ctr = document.createElement('div'); ctr.className = 'controles';
    ctr.innerHTML = `<div class="pastillas" id="gases"><button type="button" data-g="co2e" aria-pressed="true">${t('todos los gases (CO2e)', 'all gases (CO2e)')}</button><button type="button" data-g="co2" aria-pressed="false">${t('solo CO2', 'CO2 only')}</button></div>`;
    s1.append(ctr);
    const CE = {};
    const co2e = await cargar(`paises/${iso}.co2e.json`).catch(() => null);
    if (co2e) for (const [k, s] of Object.entries(co2e.series)) CE[k] = sinClase(filas(s));
    const COL_CE = { co2e_fossil_co2: '#15181e', co2e_lulucf: '#6f8f3a', co2e_energy: '#575d68', co2e_ippu: '#9aa0a8', co2e_agriculture_livestock: '#a0572f', co2e_agriculture_other: '#d0915c', co2e_waste: '#8c7aa8', co2e_other: '#c8ccd2' };
    const avisosCapas = (cs) => cs.map((c) => ({ sid: c.id, iso, nom: c.label }));
    const labCE = (k) => t(co2e.series[k].es, co2e.series[k].en);
    const cA = graf(s1, t('Todas las emisiones, por gas y sector', 'All emissions, by gas and sector'),
      t('CO2 equivalente publicado por la base (GWP100 del IPCC AR6: CH4 de energía e industria 29,8, resto 27,0, N2O 273). Cifras provisionales. «Solo CO2»: el CO2 por combustible y sector.', 'CO2-equivalent published by the dataset (IPCC AR6 GWP100: CH4 from energy and industry 29.8, other CH4 27.0, N2O 273). Provisional figures. "CO2 only": CO2 by fuel and sector.'));
    const pieA = document.createElement('p'); pieA.className = 'nota'; cA.after(pieA);
    const pintaA = (modo) => {
      pieA.textContent = '';
      if (modo === 'co2e' && co2e) {
        const capas = Object.keys(COL_CE).filter((k) => CE[k]).map((k) => ({ id: k, label: labCE(k), color: COL_CE[k], filas: CE[k] }));
        const hasta = (cs) => d3.max(cs, (c) => ultimo(c.filas)?.y), esCO2 = (c) => ['co2e_fossil_co2', 'co2e_lulucf'].includes(c.id);
        const y2 = hasta(capas.filter(esCO2)), x1 = d3.min([y2, hasta(capas.filter((c) => !esCO2(c)))].filter(Boolean));
        pieA.textContent = y2 > x1 ? t(`La gráfica acaba en ${x1}, el último año con todos los gases. De ${y2} solo hay CO2.`, `The chart ends in ${x1}, the last year with all gases. For ${y2} there is only CO2.`) : '';
        apiladas(cA, { capas, unidad: 'Mt CO2e', ficha: F, alto: 300, x1, avisos: avisosCapas(capas) });
        return;
      }
      const capas = ['co2_carbon', 'co2_petroleo', 'co2_gas', 'co2_otros', 'co2_cemento', 'co2_antorcha', 'co2_suelo'].filter((k) => S[k]).map((k) => ({ id: k, label: lab(k), color: COLOR[k], filas: S[k] }));
      apiladas(cA, { capas, unidad: 'Mt CO2', ficha: F, alto: 300, franja: true, avisos: avisosCapas(capas) });
    };
    pintaA('co2e');
    ctr.querySelector('#gases').addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      ctr.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
      pintaA(b.dataset.g);
    });
    const par1 = document.createElement('div'); par1.className = 'par'; s1.append(par1);
    if (S.co2_fosil) {
      const c = graf(par1, t('CO2 fósil: nuestra serie y la del Global Carbon Project', 'Fossil CO2: our series and the Global Carbon Project'),
        t('Antes de 1950, casi todo calculado por CHE con la energía fósil; el cemento y unas pocas cifras más son del Global Carbon Project (GCP). La tira de abajo dice la clase de cada año. Gris: cifra del GCP para ese año.', 'Before 1950, mostly computed by CHE from fossil energy; cement and a few other figures are the Global Carbon Project\'s (GCP). The strip below gives the class of each year. Grey: GCP figure for that year.'));
      lineas(c, {
        series: ['co2_fosil', 'co2_carbon', 'co2_petroleo', 'co2_gas'].filter((k) => S[k]).map((k) => ({ id: k, label: lab(k), color: COLOR[k],
          filas: k === 'co2_fosil' ? S[k].map((f) => { const a = f.v != null ? cotaAlta(k, core.iso3, f.y) : null; return a == null ? f : { ...f, alto: a }; }) : S[k] })),
        referencia: [{ label: t('Global Carbon Project (publicado)', 'Global Carbon Project (published)'), filas: S.co2_fosil, color: '#8a8f98', dash: '4 2' }],
        etiquetaP: t('Global Carbon Project', 'Global Carbon Project'), unidad: 'Mt CO2', ficha: F, alto: 260, franja: true, total: 'co2_fosil',
        avisos: avisosCapas(['co2_fosil', 'co2_carbon', 'co2_petroleo', 'co2_gas'].filter((k) => S[k]).map((k) => ({ id: k, label: lab(k) }))),
      });
    }
    if (S.ch4_ganado) {
      const c = graf(par1, t('CH4 del ganado: nuestra serie y PRIMAP-hist', 'Livestock CH4: our series and PRIMAP-hist'),
        t('En los países con cabezas de ganado contadas, de 1850 a 1960 lo calcula CHE con ellas y los factores del IPCC, y antes de 1850 sigue la forma de PRIMAP-hist llevada a ese nivel. En los demás, y desde 1961 en todos, PRIMAP-hist. La tira de abajo dice la clase de cada año. Gris: lo que publica PRIMAP-hist esos años.', 'In countries with counted livestock heads, CHE computes 1850 to 1960 from them and IPCC factors, and before 1850 it follows the PRIMAP-hist shape brought to that level. Elsewhere, and from 1961 everywhere, PRIMAP-hist. The strip below gives the class of each year. Grey: what PRIMAP-hist publishes for those years.'));
      lineas(c, {
        series: [{ id: 'ch4_ganado', label: lab('ch4_ganado'), color: COLOR.ch4_ganado, filas: S.ch4_ganado }],
        referencia: [{ label: 'PRIMAP-hist', filas: S.ch4_ganado, color: '#8a8f98', dash: '4 2' }],
        etiquetaP: 'PRIMAP-hist', unidad: 'Mt CH4', ficha: F, alto: 260, franja: true,
      });
    }
    const deBase = (sid, estado) => async () => sinClase((await panelPais(sid, iso))?.map((d) => ({ y: d.y, v: d.v, e: estado(d.fl), n: -1 })));
    const ctS = clasesTotal(core, 'co2_total'), conSuelo = async () => (await deBase('blq_co2_total', (f) => (f === 0 ? 'pub' : f === 1 || f === 2 ? 'est' : 'pub_est'))()).map((f) => ({ ...f, ...(ctS.get(f.y) ? { sc: false, ...ctS.get(f.y) } : {}) }));
    const parH = document.createElement('div'); parH.className = 'par'; parH.style.marginTop = '18px'; s1.append(parH);
    graficasMundo(parH, ctxM, {
      tituloHab: t('Por habitante, frente al mundo', 'Per person, against the world'),
      tituloParte: t('Parte del total mundial', 'Share of the world total'),
      opciones: [
        { k: 'co2_fosil', sid: 'co2_fosil', corto: t('CO2 fósil', 'fossil CO2'), uTot: 'Mt CO2', uHab: 't CO2 por habitante', filas: async () => S.co2_fosil || [] },
        { k: 'co2_fosil_suelo', sid: 'blq_co2_total', corto: t('CO2 fósil y de usos del suelo', 'fossil and land-use CO2'), uTot: 'Mt CO2', uHab: 't CO2 por habitante', filas: conSuelo },
        { k: 'gei_co2e', sid: 'co2e_total', corto: t('todos los gases (CO2e)', 'all gases (CO2e)'), uTot: 'Mt CO2e', uHab: 't CO2e por habitante', filas: deBase('co2e_total', (f) => (f === 0 ? 'pub' : 'pub_est')) },
      ],
      cuerpoParte: (op) => t(`Cuánto pesa ${nombre(core)} en el total mundial de ${op.corto}: su cifra entre la suma de los países con cifra ese año.`, `How much ${nombre(core)} weighs in the world total of ${op.corto}: its figure divided by the sum of the countries with a figure that year.`),
    });
    const par2 = document.createElement('div'); par2.className = 'par'; par2.style.marginTop = '18px'; s1.append(par2);
    if (S.co2_suelo) {
      const c = graf(par2, t('CO2 de usos del suelo', 'Land-use CO2'),
        t('Desde 1850, Jones et al. (media de tres modelos de contabilidad). Antes, estimado por CHE con la tendencia del carbono de la vegetación de LUH2, con la banda entre los tres modelos.', 'From 1850, Jones et al. (mean of three bookkeeping models). Before, estimated by CHE from the LUH2 vegetation carbon trend, with the range across the three models.'));
      lineas(c, { series: [{ id: 'co2_suelo', label: lab('co2_suelo'), color: COLOR.co2_suelo, filas: S.co2_suelo }], unidad: 'Mt CO2', ficha: F, alto: 240, franja: true });
    }
    if (co2e) {
      const c = graf(par2, t('CH4 y N2O por sector (CO2e de la base)', 'CH4 and N2O by sector (dataset CO2e)'),
        t('Sin usos del suelo. Rayado: años con algún componente estimado.', 'Excluding land use. Hatched: years with an estimated component.'));
      const ks = ['co2e_agriculture_livestock', 'co2e_agriculture_other', 'co2e_energy', 'co2e_waste', 'co2e_ippu', 'co2e_other'].filter((k) => CE[k]);
      apiladas(c, { capas: ks.map((k) => ({ id: k, label: labCE(k), color: COL_CE[k], filas: CE[k] })), unidad: 'Mt CO2e', ficha: F, alto: 240, avisos: avisosCapas(ks.map((k) => ({ id: k, label: labCE(k) }))) });
    }
  } else s1.insertAdjacentHTML('beforeend', '<div class="vacio">—</div>');

  const s2 = sec('f-ene', '02', t('energía fósil', 'fossil energy'),
    t('Producción (extracción), importaciones, exportaciones, consumo aparente y búnkeres (el combustible que cargan barcos y aviones en ruta internacional) de carbón, petróleo y gas, en petajulios (PJ, poder calorífico inferior). Al pasar el ratón sale la cifra tal como la imprimió la fuente, con su unidad original, salvo si su licencia no deja enseñarla.',
      'Production (extraction), imports, exports, apparent consumption and bunkers (fuel loaded by ships and aircraft on international routes) of coal, oil and gas, in petajoules (PJ, net calorific value). Hovering shows the figure as printed by the source, in its original unit, unless the source licence does not allow showing it.'));
  s2.insertAdjacentHTML('beforeend', leyendaTrazo(['observado', 'repartido', 'empalmado', 'estimado']) +
    `<div class="leyenda">${COMBS.map(([c, es, en]) => `<span><i class="cuad" style="background:${COLOR[c]}"></i>${t(es, en)}</span>`).join('')}</div>`);
  const avE = (core.cortes_ene || []).map((x) => t(x.es, x.en)).join(' ');
  if (avE) s2.insertAdjacentHTML('beforeend', `<div class="caja-aviso"><b>${t('Error conocido de la energía', 'Known error in the energy data')}</b><br>${avE}</div>`);
  const cuatro = document.createElement('div'); cuatro.className = 'cuatro'; s2.append(cuatro);
  let hayEne = false;
  FLUJOS.forEach(([f, es, en]) => {
    const series = COMBS.filter(([c]) => S[`ene_${c}_${f}`]).map(([c, ces, cen]) => ({ id: c, label: t(ces, cen), color: COLOR[c], filas: S[`ene_${c}_${f}`] }));
    if (!series.length) return;
    if (f === 'bunk' && !series.some((s) => s.filas.some((r) => r.v))) return;
    hayEne = true;
    const c = graf(cuatro, t(es, en), '');
    lineas(c, { series, unidad: 'PJ', ficha: F, alto: 210, franja: true, avisos: series.map((s) => ({ sid: `ene_${s.id}_${f}`, iso, nom: s.label })) });
  });
  if (!hayEne) cuatro.innerHTML = `<div class="vacio">${t('Sin cifras de energía fósil para este territorio en la base de energía.', 'No fossil energy figures for this territory in the energy dataset.')}</div>`;
  if (hayEne) {
    const parE = document.createElement('div'); parE.className = 'par'; parE.style.marginTop = '18px'; s2.append(parE);
    graficasMundo(parE, ctxM, {
      tituloHab: t('Energía fósil por habitante, frente al mundo', 'Fossil energy per person, against the world'),
      tituloParte: t('Parte del consumo mundial de energía fósil', 'Share of world fossil energy consumption'),
      opciones: [{
        k: 'energia_fosil', sid: 'ene_total_cons', corto: t('energía fósil', 'fossil energy'), uTot: 'PJ', uHab: 'GJ por habitante',
        filas: async () => { const ct = clasesTotal(core, 'ene_total_cons'); return (await panelPais('ene_total_cons', iso))?.map((d) => ({ y: d.y, v: d.fl === 1 ? null : d.v, e: 'der', n: -1, ...(ct.get(d.y) || { sc: true }) })) || []; },
        nota: t('Consumo aparente (producción + importaciones − exportaciones − búnkeres ± existencias). Sin los años en que a la base le falta algún combustible: ahí el total es solo una cota mínima.', 'Apparent consumption (production + imports − exports − bunkers ± stock changes). Without the years in which the dataset lacks some fuel: there the total is only a lower bound.'),
        notaParte: NOTA_TOTAL_MUNDO?.es ? t(`Ese total es la suma de los países de hoy con cifra. La base de energía avisa: «${NOTA_TOTAL_MUNDO.es}»`,
          `That total is the sum of today's countries with a figure. The energy dataset notes: “${NOTA_TOTAL_MUNDO.en}”`) : '',
      }],
      cuerpoParte: () => t(`Cuánto pesa ${nombre(core)} en el consumo mundial de energía fósil: su cifra entre la suma de los países con cifra ese año (el total mundial incluye países con alguna cota mínima, así que la parte es una cota máxima).`, `How much ${nombre(core)} weighs in world fossil energy consumption: its figure divided by the sum of the countries with a figure that year (the world total includes countries with a lower bound, so the share is an upper bound).`),
    });
  }

  const s3 = sec('f-pib', '03', t('PIB y población', 'GDP and population'),
    t('PIB por habitante del panel equilibrado sobre Maddison Project 2023 (dólares internacionales de 2011). Continuo: cifra de Maddison; discontinuo: hueco rellenado, con su método.',
      'GDP per capita from the balanced panel built on the Maddison Project 2023 (2011 international dollars). Solid: Maddison figure; dashed: filled gap, with its method.'));
  s3.insertAdjacentHTML('beforeend', leyendaTrazo(['observado', 'estimado']));
  const avP = avisoPob(core, S);
  if (avP) s3.insertAdjacentHTML('beforeend', `<div class="caja-aviso">${avP}</div>`);
  const par3 = document.createElement('div'); par3.className = 'par'; s3.append(par3);
  if (S.pib_pc) {
    const mp = MUNDO_PIB, pc = (x) => fmt(x * 100, 0);
    const fP = mp ? mp.v.map((v, i) => ({ y: mp.y0 + i, p: v != null && mp.n?.[i] === mp.n_max ? v : null })) : [];
    const conP = fP.filter((d) => d.p != null);
    const extraP = (f) => {
      const i = f.y - mp.y0, a = mp.obs?.[i], np = mp.paises?.[i], sp = mp.pob?.[i];
      const tr = [];
      if (a != null) tr.push(t(`${pc(a)} % del valor sale de cifras que Maddison da como observadas`, `${pc(a)} % of the value comes from figures Maddison gives as observed`));
      if (np != null && sp != null) tr.push(t(`${np} países con cifra propia (${pc(sp)} % de la población)`, `${np} countries with their own figure (${pc(sp)} % of the population)`));
      return tr.length ? `<br><span style="font-size:.92em">${tr.join('; ')}</span>` : '';
    };
    const refPib = conP.length ? [{ label: t('mundo (fila del mundo de la base del PIB)', 'world (world row of the GDP dataset)'), filas: fP, color: GRIS, dash: '', extra: extraP }] : [];
    let notaP = '';
    if (conP.length) {
      const lista = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(', ') + t(' y ', ' and ') + xs.at(-1) : xs[0] ?? '');
      const ej = [1820, 1913, 1950].filter((y) => mp.obs?.[y - mp.y0] != null);
      const ejes = lista(ej.map((y) => t(`${pc(mp.obs[y - mp.y0])} % en ${y}`, `${pc(mp.obs[y - mp.y0])} % in ${y}`)));
      const fin = conP.at(-1).y, ult = mp.y0 + mp.v.length - 1;
      const fuera = Object.entries(mp.fuera || {}).filter(([y]) => +y > fin);
      const nomF = lista([...new Set(fuera.flatMap(([, l]) => l))].map((i) => (porIso.get(i) ? nombre(porIso.get(i)) : i)));
      const anF = lista(fuera.map(([y]) => y));
      const corte = fin < ult && fuera.length
        ? t(` Llega hasta ${fin}: en ${anF} la fila del mundo no suma ${nomF}, sin cifra esos años, y la media saltaría solo por cambiar de conjunto.`,
          ` It stops in ${fin}: in ${anF} the world row leaves out ${nomF}, which have no figure those years, and the mean would jump just because the set changes.`)
        : '';
      const ini = conP[0].y;
      const empieza = ini > 1750
        ? t(` Empieza en ${ini}: antes, la base del PIB no tiene fila del mundo, porque le faltan países (se explica en la metodología, parte PIB).`,
          ` It starts in ${ini}: before that, the GDP dataset has no world row, because countries are missing (explained in the methodology, GDP part).`)
        : '';
      notaP = `<p class="nota">${t(`En gris, el mundo: la fila del mundo de la base del PIB, el PIB de sus ${mp.n_max} países entre su población, también el de los que llevan el hueco rellenado, así que casa con la línea de cada país. La parte del valor que sale de cifras que Maddison da como observadas cambia mucho (${ejes}); al pasar el ratón, cada año, cuántos países tienen cifra propia y qué parte de la población reúnen.${empieza}${corte}`,
        `In grey, the world: the world row of the GDP dataset, the GDP of its ${mp.n_max} countries divided by their population, including those with a filled gap, so it matches each country's line. The share of the value that comes from figures Maddison gives as observed varies a lot (${ejes}); hover to see, each year, how many countries have their own figure and what share of the population they hold.${empieza}${corte}`)}</p>`;
    }
    lineas(graf(par3, t('PIB por habitante', 'GDP per capita'), t('$ int. PPA de 2011', '2011 PPP int. $'), notaP), { series: [{ id: 'pib_pc', label: lab('pib_pc'), color: '#15181e', filas: S.pib_pc }], referencia: refPib, unidad: 'int$', ficha: F, alto: 240 });
  }
  const COLA_1750 = {
    GIB: ['Gibraltar conserva sus censos desde 1753', 'Gibraltar keeps its censuses from 1753'],
    ETH: ['Etiopía y Baréin siguen hacia atrás el crecimiento de su subregión desde sus cifras de época', 'Ethiopia and Bahrain follow their subregion\'s growth back from their period figures'],
  };
  COLA_1750.BHR = COLA_1750.ETH;
  const cola1750 = COLA_1750[iso];
  const nota1750 = S.pob && S.pob[0]?.y < 1800 ? ' ' + t(`Antes de 1800 (discontinua), estimación de la base de población: según el país, la forma de las cifras de HYDE 3.3 del propio país, una recta desde su cifra más temprana de HYDE en 1750-1799 o el crecimiento de su subregión en HYDE (el del mundo si la subregión no lo da), siempre llevada a su primera cifra publicada${cola1750 ? '; ' + cola1750[0] : ''}. El método de cada año sale en su nota.`,
    `Before 1800 (dashed), estimate of the population dataset: depending on the country, the shape of its own HYDE 3.3 figures, a straight line from its earliest HYDE figure in 1750-1799 or the growth of its subregion in HYDE (the world's if the subregion gives none), always brought to its first published figure${cola1750 ? '; ' + cola1750[1] : ''}. Each year's method is in its note.`) : '';
  if (S.pob) lineas(graf(par3, t('Población', 'Population'), t('Base de población: su tabla de trabajo, sin sellar (la v0.2.0 sellada, con 1750-1807 añadidos, la India corregida hasta 1949, Arabia Saudí corregida, el salto de 1950 suavizado y más territorios)', 'Population dataset: its working table, unsealed (sealed v0.2.0, with 1750-1807 added, India corrected up to 1949, Saudi Arabia corrected, the 1950 step smoothed and more territories)'), `<p class="nota">${S.dens ? t('Sin línea del mundo: la comparación con el mundo va en la densidad.', 'No world line: the comparison with the world is in the density chart.') : core.sup_retenida ? t('Sin densidad ni línea del mundo: la superficie de este país en la base de población sale de una fuente cuya licencia para publicarla está por decidir.', 'No density and no world line: this country\'s land area in the population dataset comes from a source whose licence for publication is still to be decided.') : t('Sin densidad ni línea del mundo: este país no tiene superficie de tierra en la base de población (FAOSTAT la da para otro territorio).', 'No density and no world line: this country has no land area in the population dataset (FAOSTAT gives it for a different territory).')}${nota1750}</p>`), { series: [{ id: 'pob', label: lab('pob'), color: '#2d6ab0', filas: S.pob.map((f) => ({ ...f, v: f.v != null ? f.v / 1e6 : null })) }], unidad: t('millones', 'million'), ficha: F, alto: 240 });
  if (S.dens) {
    const sd = core.series.dens || {}, md = MUNDO_POB?.dens;
    const sdo = md?.sin_doble, okCob = (i) => (md.cob?.[i] ?? 1) >= 0.99;
    const fD = md ? md.v.map((v, i) => ({ y: md.y0 + i, p: v != null && okCob(i) && !(sdo && md.y0 + i < sdo.y0) ? v : null })) : [];
    const desdeD = fD.find((d) => d.p != null)?.y;
    const desdeCob = md ? md.y0 + md.v.findIndex((v, i) => v != null && okCob(i)) : null;
    const txtDoble = sdo ? t(`; hasta ${sdo.y1}, sin lo que la India cuenta dos veces de lo que hoy son Pakistán y Bangladés, como pide la fe de erratas de la base de población${sdo.y0 > md.y0 ? `, y por eso solo desde ${sdo.y0}: antes la fe de erratas no da esa cifra` : ''}`,
      `; until ${sdo.y1}, without what India counts twice of today's Pakistan and Bangladesh, as the population dataset's erratum asks${sdo.y0 > md.y0 ? `, and so only from ${sdo.y0}: the erratum does not give that figure before` : ''}`) : '';
    const refDens = desdeD ? [{ label: t('mundo (población de los países con cifra ÷ su superficie)', 'world (population of the countries with a figure ÷ their area)'), filas: fD, color: GRIS, dash: '' }] : [];
    const notaD = t(`Población entre superficie de tierra de ${nombre(core)}, las dos de la base de población; ${sd.km2_fuente ? `la superficie, ${fmt(sd.km2, 0)} km², es una cifra fija en fronteras de hoy, así que la línea sigue a la población. Su nota en la base: «${sd.km2_fuente.es}» Se enseña citando su fuente y no va en ninguna tabla de descarga.` : `la superficie es de FAO, FAOSTAT, Land Use (RL), consultado el 17-ago-2026, CC BY 4.0 (${fmt(sd.km2, 0)} km² en ${sd.km2_y}, sin aguas interiores): una cifra fija en fronteras de hoy, así que la línea sigue a la población.`}${sd.km2_aviso ? ' ' + sd.km2_aviso.es : ''}${md ? ` En gris, el mundo: cada año, la población de los países con cifra y superficie entre la suma de sus superficies (los ${md.n_sup} países con superficie suman ${fmt(md.km2, 0)} km²)${txtDoble}${desdeCob > md.y0 ? `; solo desde ${desdeCob}, cuando los países con cifra cubren al menos el 99 % de esa superficie: antes faltan muchos y la línea saltaría cada vez que entran unos nuevos` : ''}.` : ''} Es un cociente que declaramos aquí.`,
      `Population divided by the land area of ${nombre(core)}, both from the population dataset; ${sd.km2_fuente ? `the area, ${fmt(sd.km2, 0)} km², is a fixed figure within today's borders, so the line follows population. Its note in the dataset, translated from Spanish by the dataset's team: “${sd.km2_fuente.en}” It is shown citing its source and is not included in any download table.` : `the area is from FAO, FAOSTAT, Land Use (RL), accessed 17 Aug 2026, CC BY 4.0 (${fmt(sd.km2, 0)} km² in ${sd.km2_y}, excluding inland water): a fixed figure within today's borders, so the line follows population.`}${sd.km2_aviso ? ' ' + sd.km2_aviso.en : ''}${md ? ` In grey, the world: each year, the population of the countries with a figure and an area divided by the sum of their areas (the ${md.n_sup} countries with an area add up to ${fmt(md.km2, 0)} km²)${txtDoble}${desdeCob > md.y0 ? `; only from ${desdeCob}, when the countries with a figure cover at least 99 % of that area: before, many are missing and the line would jump each time new ones enter` : ''}.` : ''} This is a ratio declared here.`);
    lineas(graf(par3, t('Densidad de población', 'Population density'), t('Habitantes por km² de tierra', 'People per km² of land'), `<p class="nota">${notaD}${nota1750}</p>`), { series: [{ id: 'dens', label: lab('dens'), color: '#2d6ab0', filas: S.dens }], referencia: refDens, unidad: t('hab./km²', 'people/km²'), ficha: F, alto: 240 });
  }

  const s4 = sec('f-idh', '04', t('índice de desarrollo humano', 'human development index'),
    t('IDH (CHE): un índice convencional, del tipo del PNUD (media geométrica de renta, esperanza de vida y años de escolarización) con los componentes históricos de Prados de la Escosura, con los huecos rellenados y marcados. Al lado, el IDH aumentado de Prados y, como referencia, el IDH del PNUD desde 1990.',
      'HDI (CHE): a conventional, UNDP-style index (geometric mean of income, life expectancy and years of schooling) with Prados de la Escosura\'s historical components, gaps filled and flagged. Alongside, Prados\' augmented HDI and, for reference, UNDP\'s HDI since 1990.'));
  const par4 = document.createElement('div'); par4.className = 'par'; s4.append(par4);
  const sIdh = [['idh', '#ee5a24'], ['idha', '#2d6ab0'], ['idh_pnud', '#8a8f98']].filter(([k]) => S[k]).map(([k, c]) => ({ id: k, label: lab(k), color: c, filas: S[k] }));
  if (sIdh.length) lineas(graf(par4, t('IDH', 'HDI'), t('Índice 0-1', 'Index 0-1')), { series: sIdh, referencia: refIdh('idh'), unidad: '', ficha: F, alto: 250 });
  if (MUNDO_IDH) par4.insertAdjacentHTML('beforeend', `<p class="nota">${t('En gris, el IDH (CHE) del mundo y, abajo, su esperanza de vida y escolarización: medias que da la base del IDH con su regla de agregados (componentes ponderados por población y después la fórmula). Entre los años de referencia de Prados va interpolada, como la del país.', 'In grey, the world HDI (CHE) and, below, its life expectancy and schooling: means given by the HDI dataset with its aggregation rule (population-weighted components, then the formula). Between Prados\'s benchmark years it is interpolated, like the country\'s.')}</p>`);
  const sComp = [['vida', '#15181e'], ['escuela', '#6f8f3a']].filter(([k]) => S[k]);
  if (sComp.length) {
    const g = document.createElement('div'); g.style.display = 'grid'; g.style.gap = '14px'; par4.append(g);
    sComp.forEach(([k, c]) => lineas(graf(g, lab(k), t('años', 'years')), { series: [{ id: k, label: lab(k), color: c, filas: S[k] }], referencia: refIdh(k), unidad: t('años', 'years'), ficha: F, alto: 105 }));
  }

  const sA = sec('f-ana', '05', t('análisis', 'analysis'),
    t(`Seis análisis con las cifras de ${nombre(core)}: su lugar en el mundo por habitante, su responsabilidad histórica según cada medida, la intensidad de carbono de su economía, qué movió sus emisiones y cuándo compensó la eficiencia el crecimiento, qué pasó con ellas en las recesiones y cómo van con su desarrollo humano. Casi todos los bloques abren el análisis completo con ${nombre(core)} ya elegido.`,
      `Six analyses of ${nombre(core)}'s figures: its place in the world per person, its historical responsibility under each measure, the carbon intensity of its economy, what drove its emissions and when efficiency offset growth, what happened to them in recessions, and how they relate to human development. Most blocks open the full analysis with ${nombre(core)} already selected.`));
  montarAnalisis(sA, { iso, core, indice });

  const s5 = sec('f-cal', '06', t('calidad del dato', 'data quality'),
    t('Una tira por serie y una marca por año, con los mismos colores que arriba. Al pasar por encima sale la clase de cada tramo y de dónde viene.',
      'One strip per series, one mark per year, with the same colours as above. Hover to see the class of each stretch and where it comes from.'));
  s5.insertAdjacentHTML('beforeend', leyendaClases(ORDEN_CLASES));
  const cajaT = document.createElement('div'); cajaT.className = 'grafica'; s5.append(cajaT);
  const filasT = [];
  ['co2_fosil', 'co2_suelo', 'ch4_ganado', 'ch4_total', 'n2o_total'].forEach((k) => S[k] && filasT.push({ label: lab(k), filas: S[k] }));
  COMBS.forEach(([c, ces, cen]) => FLUJOS.forEach(([f, fes, fen]) => S[`ene_${c}_${f}`] && filasT.push({ label: `${t(ces, cen)} · ${t(fes, fen).replace(' (extracción)', '').replace(' (extraction)', '')}`, filas: S[`ene_${c}_${f}`] })));
  ['pib_pc', 'pob', 'idh', 'idha'].forEach((k) => S[k] && filasT.push({ label: lab(k), filas: S[k] }));
  if (filasT.length) tiras(cajaT, filasT, { ficha: F });

  const s6 = sec('f-fue', '07', t('fuentes', 'sources'),
    t('Todas las fuentes que dan alguna cifra de esta ficha, con los años en que la dan. La metodología del país explica el orden entre fuentes y cada relleno.',
      'Every source behind a figure in this sheet, with the years it covers. The country methods page explains the ranking between sources and every gap-filling step.'));
  const uso = new Map();
  for (const [k, fs] of Object.entries(S)) {
    fs.forEach((f) => {
      const ids = new Set(String(f.s || '').split(' + ').map((x) => idDeFuente(x)));
      if (f.imp) { const ed = F.ediciones[f.imp[3]]; if (ed) ids.add(ed[0]); }
      ids.forEach((id) => {
        if (!id || !C.fuentes[id]) return;
        const u = uso.get(id) || { años: new Set(), series: new Set() };
        u.años.add(f.y); u.series.add(core.series[k].b);
        uso.set(id, u);
      });
    });
  }
  const BL = { emi: t('emisiones', 'emissions'), ene: t('energía', 'energy'), soc: t('PIB, IDH y población', 'GDP, HDI and population') };
  const LIC = { redistribuible_citando: t('redistribuible', 'redistributable'), citar_sin_redistribuir: t('citar, no redistribuir', 'cite only'), serie_citando: t('citar, sin su tabla completa', 'cite, full table not offered'), solo_grafica: t('solo en la gráfica', 'chart only'), sin_decidir: t('sin decidir', 'undecided'), propia_sin_sello: t('propia', 'own'), solo_interno: t('solo interno', 'internal only') };
  const propias = uso.get('che'); uso.delete('che');
  const filasF = [...uso.entries()].sort((a, b) => b[1].años.size - a[1].años.size).map(([id, u]) => {
    const f = C.fuentes[id]; const a = [...u.años].sort((x, y) => x - y);
    return `<tr><td><b>${cortaDe(id)}</b><br><span class="nota">${t(f.cita, f.cita_en || f.cita)}${f.url ? ` · <a href="${f.url}" target="_blank" rel="noopener">${t('enlace', 'link')}</a>` : ''}</span></td>
      <td>${[...u.series].map((b) => BL[b]).join(', ')}</td><td class="n">${a.length === 1 ? a[0] : `${a[0]}–${a[a.length - 1]}`}</td><td class="n">${a.length}</td>
      <td><span class="lic ${f.licencia}">${LIC[f.licencia] || f.licencia}</span>${f.condicion ? `<br><span class="nota">${t(f.condicion, f.condicion_en || f.condicion)}</span>` : ''}</td></tr>`;
  }).join('');
  s6.insertAdjacentHTML('beforeend', `<table class="che"><thead><tr><th>${t('Fuente', 'Source')}</th><th>${t('Bloque', 'Block')}</th><th>${t('Años', 'Years')}</th><th>${t('N.º de años', 'No. of years')}</th><th>${t('Licencia', 'Licence')}</th></tr></thead><tbody>${filasF}</tbody></table>
    <p class="nota" style="margin-top:10px"><a href="acerca.html#licencias">${t('Licencias de las fuentes, con su enlace', 'Source licences, with links')} →</a></p>
    ${propias ? (() => { const a = [...propias.años].sort((x, y) => x - y); return `<p class="nota" style="margin-top:10px">${t(`Además, ${a.length} años de emisiones (${a[0]}–${a[a.length - 1]}) son estimaciones de CHE hechas a partir de estas fuentes; la metodología del país dice cómo se hace cada una.`, `In addition, ${a.length} years of emissions (${a[0]}–${a[a.length - 1]}) are CHE estimates made from these sources; the country methods page explains how each one is made.`)}</p>`; })() : ''}
    <p style="margin-top:18px"><a class="boton naranja" href="metodologia.html?pais=${core.iso3}#pais">${t('Metodología de', 'Methods for')} ${nombre(core)} →</a></p>`);
}

const inicial = new URLSearchParams(location.search).get('iso');
const anclaInicial = /^#[a-z][a-z0-9-]*$/i.test(location.hash) ? location.hash : '';
if (inicial && porIso.has(inicial)) {
  await elegir(inicial, false, anclaInicial);
  if (anclaInicial) document.getElementById(anclaInicial.slice(1))?.scrollIntoView();
}
window.__che = { listo: true };
