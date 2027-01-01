import { vigilarGraficas } from './descarga_imagen.js';
import { logoSVG } from './logo.js';

export const DATA = 'data/che/';
if (/\b(KSV|KOS)\b/.test(location.search)) history.replaceState(null, '', location.pathname + location.search.replace(/\b(KSV|KOS)\b/g, 'XKX') + location.hash);
const cache = new Map();
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
export async function traer(url, intentos = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url);
      if (r.ok || r.status === 404 || i >= intentos) return r;
    } catch (e) { if (i >= intentos) throw e; }
    await espera(300 * i * i);
  }
}
export function cargar(ruta) {
  if (!cache.has(ruta)) {
    const p = traer(DATA + ruta).then((r) => {
      if (!r.ok) throw new Error(`No se pudo leer ${ruta} (${r.status})`);
      return r.json();
    });
    p.catch(() => cache.delete(ruta));
    cache.set(ruta, p);
  }
  return cache.get(ruta);
}

const guardaIdioma = (v) => { try { localStorage.setItem('che-idioma', v); } catch {  } };
const leeIdioma = () => { try { return localStorage.getItem('che-idioma'); } catch { return null; } };
const delEnlace = new URLSearchParams(location.search).get('lang');
if (delEnlace === 'es' || delEnlace === 'en') guardaIdioma(delEnlace);
export const IDIOMA = { v: ['es', 'en'].find((x) => x === delEnlace) || leeIdioma() || (/^(es|ca|gl|eu|ast|an|oc)\b/i.test(navigator.language || 'es') ? 'es' : 'en') };
const UNIDAD_EN = new Map(((await cargar('wiki/notas.json').catch(() => null))?.unidad_impresa_en || []).map((x) => [x.es, x.en]));
export const unidadImp = (u) => {
  if (IDIOMA.v !== 'en' || !u) return u;
  const s = String(u);
  return UNIDAD_EN.get(s) ?? (s.includes(' + ') ? s.split(' + ').map((x) => UNIDAD_EN.get(x) ?? x).join(' + ') : s);
};
export const t = (es, en) => (IDIOMA.v === 'en' && en ? en : es);
export const avisoDescarga = () => t('La descarga lleva nuestras series. Las cifras de algunas fuentes salen vacías, con el motivo. Cite esta web y la fuente de cada cifra.',
  'This file contains our own series. Figures from some sources are left blank, with the reason. Please cite this website and the source of each figure.');
export const lineasLegales = () => [
  t('Cifras de trabajo: pueden cambiar.', 'Working figures: they may change.'),
  t('Elaboración propia: CC BY 4.0. Esa licencia no cubre los datos de otros, que conservan sus condiciones: https://jinfama.github.io/che/acerca.html#licencias', 'Our own work: CC BY 4.0. That licence does not cover data from others, which keep their own terms: https://jinfama.github.io/che/acerca.html#licencias'),
  t('Uso sin ánimo de lucro para los datos de energía de la ONU.', 'Not-for-profit use only for the UN energy data.'),
  avisoDescarga(),
].map((x) => `# ${x}`);

const RE_GAS = /(CO)2(?![0-9])|(N)2(?=O(?![0-9a-z]))|(CH)4(?![0-9])/g;
const hayGas = (s) => typeof s === 'string' && (s.includes('CO2') || s.includes('CH4') || s.includes('N2O'));
export const co2 = (s) => (hayGas(s) ? s.replace(RE_GAS, (m, a, b, c) => (c ? 'CH₄' : `${a || b}₂`)) : s);
(() => {
  const NO = 'script,style,textarea,code,pre';
  const SVGNS = 'http://www.w3.org/2000/svg';
  const texto = (x) => {
    const pa = x.parentElement;
    if (!pa || !hayGas(x.nodeValue) || pa.closest(NO)) return;
    if (pa.namespaceURI === SVGNS || pa.closest('option,select,title')) { x.nodeValue = co2(x.nodeValue); return; }
    const frag = document.createDocumentFragment();
    let i = 0;
    for (const m of x.nodeValue.matchAll(RE_GAS)) {
      const s = document.createElement('sub'); s.className = 'co2'; s.textContent = m[3] ? '4' : '2';
      frag.append(x.nodeValue.slice(i, m.index) + (m[1] || m[2] || m[3]), s); i = m.index + m[0].length;
    }
    if (!i) return;
    if (i < x.nodeValue.length) frag.append(x.nodeValue.slice(i));
    if (pa.matches('.leyenda span')) { const j = document.createElement('co2-t'); j.append(frag); x.replaceWith(j); return; }
    x.replaceWith(frag);
  };
  const nodo = (n) => {
    if (n.nodeType === 3) { texto(n); return; }
    if (n.nodeType !== 1 || n.closest?.(NO)) return;
    if (hayGas(n.title)) n.title = co2(n.title);
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), lista = [];
    for (let x = w.nextNode(); x; x = w.nextNode()) if (hayGas(x.nodeValue)) lista.push(x);
    lista.forEach(texto);
    n.querySelectorAll?.('[title*="CO2"], [title*="CH4"], [title*="N2O"]').forEach((el) => { el.title = co2(el.title); });
  };
  const arrancarCO2 = () => {
    nodo(document.body); document.title = co2(document.title);
    new MutationObserver((ms) => ms.forEach((m) => {
      if (m.type === 'characterData') nodo(m.target);
      else if (m.type === 'attributes') { if (hayGas(m.target.title)) m.target.title = co2(m.target.title); }
      else m.addedNodes.forEach(nodo);
    })).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title'] });
  };
  if (document.body) arrancarCO2(); else document.addEventListener('DOMContentLoaded', arrancarCO2);
  const P = CanvasRenderingContext2D.prototype;
  for (const f of ['fillText', 'strokeText', 'measureText']) { const o = P[f]; P[f] = function (s, ...r) { return o.call(this, co2(s), ...r); }; }
})();
function aplicarIdioma(raiz = document) {
  raiz.querySelectorAll('[data-en]').forEach((el) => {
    if (!el.dataset.es) el.dataset.es = el.innerHTML;
    el.innerHTML = IDIOMA.v === 'en' ? el.dataset.en : el.dataset.es;
  });
  if (IDIOMA.v === 'en') {
    raiz.querySelectorAll('[data-en-ph]').forEach((el) => { el.placeholder = el.dataset.enPh; });
    raiz.querySelectorAll('[data-en-aria]').forEach((el) => el.setAttribute('aria-label', el.dataset.enAria));
    raiz.querySelectorAll('[data-en-title]').forEach((el) => { el.title = el.dataset.enTitle; });
  }
  document.documentElement.lang = IDIOMA.v;
}

const PAGINAS = [
  ['pais.html', 'países', 'countries'],
  ['series.html', 'series', 'series'],
  ['analisis.html', 'análisis', 'analysis'],
  ['metodologia.html', 'metodología', 'methods'],
  ['acerca.html', 'acerca de', 'about'],
];
export function montarCabecera(actual) {
  try {
    const ico = document.querySelector('link[rel="icon"]') || document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'icon' }));
    ico.type = 'image/svg+xml';
    ico.href = 'data:image/svg+xml,' + encodeURIComponent(logoSVG('c', { etiqueta: 'CHE' }).replace(/var\(--[a-z-]+, ([^)]+)\)/g, '$1'));
  } catch (e) {  }
  const nav = document.createElement('header');
  nav.className = 'che-nav';
  nav.innerHTML = `
    <a class="che-marca" href="index.html" aria-label="CHE · Comparative Historical Emissions, portada">
      <span class="m-logo">${logoSVG('c', { etiqueta: 'CHE' })}</span>
      <span class="m-nombre">comparative <b>historical</b> emissions</span>
    </a>
    <nav id="che-secciones">
      ${PAGINAS.map(([h, es, en]) => `<a href="${h}" ${h === actual ? 'aria-current="page"' : ''} data-en="${en}">${es}</a>`).join('')}
      <button class="idioma" type="button" title="Español / English">${IDIOMA.v === 'en' ? 'ES' : 'EN'}</button>
    </nav>
    <button class="idioma idioma-movil" type="button" title="Español / English">${IDIOMA.v === 'en' ? 'ES' : 'EN'}</button>
    <button class="che-menu" type="button" aria-expanded="false" aria-controls="che-secciones"><i aria-hidden="true"></i><span data-en="menu">menú</span></button>`;
  document.body.prepend(nav);
  nav.querySelectorAll('.idioma').forEach((b) => b.addEventListener('click', () => {
    IDIOMA.v = IDIOMA.v === 'en' ? 'es' : 'en';
    guardaIdioma(IDIOMA.v);
    const u = new URL(location.href);
    if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); location.replace(u.href); } else location.reload();
  }));
  const boton = nav.querySelector('.che-menu'), secciones = nav.querySelector('nav');
  const abrir = (si) => { nav.classList.toggle('menu-abierto', si); boton.setAttribute('aria-expanded', String(si)); };
  boton.addEventListener('click', () => abrir(!nav.classList.contains('menu-abierto')));
  document.addEventListener('click', (e) => { if (nav.classList.contains('menu-abierto') && !secciones.contains(e.target) && !boton.contains(e.target)) abrir(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('menu-abierto')) { abrir(false); boton.focus(); } });
  aplicarIdioma();
}

export function montarPie() {
  const pie = document.createElement('footer');
  pie.className = 'che-pie';
  pie.innerHTML = `<div class="envoltura">
    <div><div class="m">CHE <span>data</span></div>
      <p data-en="Comparative Historical Emissions. National emissions re-estimated from historical records, with the source or method of every figure.">Comparative Historical Emissions. Emisiones nacionales reestimadas desde registros históricos, con la fuente o el método de cada cifra.</p></div>
    <div><p><b>Juan Infante-Amate</b> · Universidad de Granada</p><p><b>Emiliano Travieso</b> · Universidad Carlos III de Madrid</p><p><b>Eduardo Aguilera</b> · CSIC</p></div>
    <div><p><a href="metodologia.html" data-en="Methods and sources">Metodología y fuentes</a></p><p><a href="acerca.html" data-en="About, team and how to cite">Acerca de, equipo y cómo citar</a></p></div>
  </div>`;
  document.body.append(pie);
  aplicarIdioma(pie);
}

export async function avisoProvisional(donde) {
  const c = await cargar('codigos.json');
  if (c.construccion !== 'local') return;
  const div = document.createElement('div');
  div.className = 'caja-aviso aviso-prov';
  div.innerHTML = `<span class="sello-provisional">${t('provisional', 'provisional')}</span>
    <b style="margin-left:10px">${t('Cifras de trabajo.', 'Working figures.')}</b>
    <span class="aviso-largo">${t('Las emisiones, el PIB y el IDH son versiones todavía sin revisar ni publicar; la energía fósil es la copia para publicar de una versión cerrada.',
        'Emissions, GDP and HDI are versions not yet reviewed or published; fossil energy is the public copy of a closed version.')}</span>
    <span class="aviso-corto">${t('Pueden cambiar.', 'They may change.')}</span>`;
  div.addEventListener('click', () => div.classList.toggle('abierta'));
  (donde || document.querySelector('main') || document.body).prepend(div);
}

export function desRLE(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += 2) for (let k = 0; k < arr[i]; k++) out.push(arr[i + 1]);
  if (n && out.length < n) while (out.length < n) out.push(out[out.length - 1]);
  return out;
}
const CAMPOS_CLASE = ['c', 'pf', 'cu', 'inc', 'iq', 'tm', 'av', 'rz', 'tz', 'mz', 'fu'];
export function camposClase(s, n) {
  const cs = CAMPOS_CLASE.filter((k) => s[k]).map((k) => [k, desRLE(s[k], n)]);
  return (i) => { const o = {}; for (const [k, v] of cs) if (v[i] || (k === 'pf' && v[i] === 0)) o[k] = v[i]; return o; };
}
export function filas(s) {
  const n = s.v.length;
  const e = desRLE(s.e, n), so = desRLE(IDIOMA.v === 'en' && s.s_en ? s.s_en : s.s, n), m = desRLE(s.m, n), no = desRLE(s.n, n);
  const imp = new Map((s.imp || []).map((r) => [r[0], r]));
  const cl = camposClase(s, n);
  const cp = new Map((s.cp || []).flatMap(([a, b, k]) => Array.from({ length: b - a + 1 }, (_, j) => [a + j, k])));
  return s.v.map((v, i) => ({
    y: s.y0 + i, v, e: e[i], s: so[i], m: m[i], n: no[i],
    ...cl(i), co2: s.gas === 'CO2' || undefined, suma: s.suma || undefined,
    p: s.p ? s.p[i] : undefined, lo: s.lo ? s.lo[i] : undefined, hi: s.hi ? s.hi[i] : undefined,
    imp: imp.get(s.y0 + i), pj: s.u === 'PJ' || undefined, calc: s.km2 != null || undefined,
    ...(cp.has(s.y0 + i) ? { cp: true, e: 'obs', fu: String(cp.get(s.y0 + i)) } : {}),
  }));
}

export const ESTILO = {
  obs: { dash: null, w: 2.4, clase: 'obs' },
  obs_esp: { dash: null, w: 2.4, clase: 'obs' },
  obs_reesc: { dash: null, w: 2.4, clase: 'obs' },
  pub: { dash: null, w: 2.4, clase: 'obs' },
  der: { dash: null, w: 1.6, clase: 'der' },
  cuota: { dash: '6 3.5', w: 2.2, clase: 'est' },
  pub_est: { dash: '1.5 3', w: 2.2, clase: 'pubest' },
  est: { dash: '6 3.5', w: 2.2, clase: 'est' },
  cero_pub: { dash: null, w: 1.2, clase: 'cero' },
  cero_regla: { dash: '2 2', w: 1.2, clase: 'cero' },
  sin: { dash: null, w: 0, clase: 'sin' },
};
export const COLOR_ESTADO = {
  obs: '#15181e', obs_esp: '#15181e', obs_reesc: '#2d6ab0', pub: '#15181e', der: '#4b92dc',
  pub_est: '#8a8f98', est: '#ee5a24', cero_pub: '#c9c4b8', cero_regla: '#c9c4b8', sin: 'transparent',
  tot_est: '#4b92dc', relleno: '#e3a92f', reparto: '#e3a92f', cuota: '#ee5a24',
};

export async function textoProcedencia(f, ficha) {
  const c = await cargar('codigos.json');
  const est = c.estados[f.e] || { es: f.e };
  const fu = f.s && c.fuentes[f.s];
  let linea = `<span class="${f.e === 'est' ? 't-est' : 't-obs'}">${t(est.es, est.en)}</span>`;
  if (fu) linea += ` · ${t(fu.corta, fu.corta_en || fu.corta)}`;
  if (f.m) {
    let me = '';
    if (f.m.startsWith('primap:')) {
      const b = f.m.slice(7);
      me = t(c.primap_base[b], c.primap_base_en?.[b] || c.primap_base[b]) || `PRIMAP-hist: ${b.replaceAll('_', ' ')}`;
    } else me = c.metodos[f.m] ? t(c.metodos[f.m].es, c.metodos[f.m].en) : f.m.replaceAll('_', ' ');
    linea += `<br>${t('Método', 'Method')}: ${me}`;
  }
  if (f.imp) {
    const u = unidadImp(ficha?.unidades?.[f.imp[2]] || '');
    const cf = c.fuentes[f.imp[3]];
    linea += `<br>${t('Impreso', 'Printed')}: ${f.imp[1] != null ? fmt(f.imp[1]) : '—'} ${u}`;
    linea += `<br><span style="opacity:.75">${cf ? t(cf.corta, cf.corta_en || cf.corta) : f.imp[3]}${f.imp[4] ? ', ' + f.imp[4] : ''}${f.imp[5] ? ', ' + f.imp[5] : ''}</span>`;
  }
  return linea;
}

export function fmt(v, dec) {
  if (v == null || Number.isNaN(v)) return '—';
  const a = Math.abs(v);
  const loc = IDIOMA.v === 'en' ? 'en-GB' : 'es-ES';
  if (dec == null && a < 5e-5) return a < 1e-9 ? '0' : v.toLocaleString(loc, { maximumSignificantDigits: 2 });
  const d = dec ?? (a >= 1000 ? 0 : a >= 100 ? 1 : a >= 10 ? 1 : a >= 1 ? 2 : a >= 0.01 ? 3 : 4);
  if (a < 0.5 * 10 ** -d) return '0';
  return v.toLocaleString(loc, { maximumFractionDigits: d, minimumFractionDigits: 0 });
}
export function fmtGrande(v, unidad = '') {
  if (v == null) return '—';
  const a = Math.abs(v);
  if (a >= 1e9) return fmt(v / 1e9, 1) + ' ' + t('mil M', 'bn') + ' ' + unidad;
  if (a >= 1e6) return fmt(v / 1e6, 1) + ' M ' + unidad;
  return fmt(v) + ' ' + unidad;
}
export const nombre = (p) => (IDIOMA.v === 'en' ? p.en || p.es : p.es || p.en);
export const sinTildes = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

let tipEl, tactil = false;
window.addEventListener('pointerdown', (e) => { tactil = e.pointerType !== 'mouse'; if (tactil && tipEl) tipEl.style.display = 'none'; }, true);
window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') tactil = false; }, { passive: true });
window.addEventListener('scroll', () => { if (tactil && tipEl) tipEl.style.display = 'none'; }, { passive: true, capture: true });
export function tip(html, ev) {
  if (!tipEl) {
    tipEl = document.createElement('div');
    tipEl.className = 'che-tip';
    document.body.append(tipEl);
  }
  if (!html) { tipEl.style.display = 'none'; return; }
  tipEl.innerHTML = html;
  tipEl.style.display = 'block';
  const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  let x = ev.clientX + 16, y = ev.clientY + 14;
  if (tactil) {
    x = ev.clientX - w / 2; y = ev.clientY - h - 28;
    if (y < 8) y = ev.clientY + 28;
  } else if (x + w > innerWidth - 8) x = ev.clientX - w - 16;
  if (y + h > innerHeight - 8) y = innerHeight - h - 8;
  x = Math.max(8, Math.min(x, innerWidth - w - 8));
  tipEl.style.left = x + 'px';
  tipEl.style.top = Math.max(8, y) + 'px';
}

export const NUM_ISO3 = {
  4: 'AFG', 8: 'ALB', 12: 'DZA', 20: 'AND', 24: 'AGO', 28: 'ATG', 32: 'ARG', 51: 'ARM', 36: 'AUS', 40: 'AUT', 31: 'AZE', 44: 'BHS', 48: 'BHR', 50: 'BGD', 52: 'BRB', 112: 'BLR', 56: 'BEL', 84: 'BLZ', 204: 'BEN', 64: 'BTN', 68: 'BOL', 70: 'BIH', 72: 'BWA', 76: 'BRA', 96: 'BRN', 100: 'BGR', 854: 'BFA', 108: 'BDI', 132: 'CPV', 116: 'KHM', 120: 'CMR', 124: 'CAN', 140: 'CAF', 148: 'TCD', 152: 'CHL', 156: 'CHN', 170: 'COL', 174: 'COM', 178: 'COG', 180: 'COD', 188: 'CRI', 384: 'CIV', 191: 'HRV', 192: 'CUB', 196: 'CYP', 203: 'CZE', 208: 'DNK', 262: 'DJI', 212: 'DMA', 214: 'DOM', 218: 'ECU', 818: 'EGY', 222: 'SLV', 226: 'GNQ', 232: 'ERI', 233: 'EST', 748: 'SWZ', 231: 'ETH', 242: 'FJI', 246: 'FIN', 250: 'FRA', 266: 'GAB', 270: 'GMB', 268: 'GEO', 276: 'DEU', 288: 'GHA', 300: 'GRC', 308: 'GRD', 320: 'GTM', 324: 'GIN', 624: 'GNB', 328: 'GUY', 332: 'HTI', 340: 'HND', 348: 'HUN', 352: 'ISL', 356: 'IND', 360: 'IDN', 364: 'IRN', 368: 'IRQ', 372: 'IRL', 376: 'ISR', 380: 'ITA', 388: 'JAM', 392: 'JPN', 400: 'JOR', 398: 'KAZ', 404: 'KEN', 296: 'KIR', 408: 'PRK', 410: 'KOR', 414: 'KWT', 417: 'KGZ', 418: 'LAO', 428: 'LVA', 422: 'LBN', 426: 'LSO', 430: 'LBR', 434: 'LBY', 438: 'LIE', 440: 'LTU', 442: 'LUX', 450: 'MDG', 454: 'MWI', 458: 'MYS', 462: 'MDV', 466: 'MLI', 470: 'MLT', 584: 'MHL', 478: 'MRT', 480: 'MUS', 484: 'MEX', 583: 'FSM', 498: 'MDA', 492: 'MCO', 496: 'MNG', 499: 'MNE', 504: 'MAR', 508: 'MOZ', 104: 'MMR', 516: 'NAM', 520: 'NRU', 524: 'NPL', 528: 'NLD', 554: 'NZL', 558: 'NIC', 562: 'NER', 566: 'NGA', 807: 'MKD', 578: 'NOR', 512: 'OMN', 586: 'PAK', 585: 'PLW', 591: 'PAN', 598: 'PNG', 600: 'PRY', 604: 'PER', 608: 'PHL', 616: 'POL', 620: 'PRT', 634: 'QAT', 642: 'ROU', 643: 'RUS', 646: 'RWA', 659: 'KNA', 662: 'LCA', 670: 'VCT', 882: 'WSM', 674: 'SMR', 678: 'STP', 682: 'SAU', 686: 'SEN', 688: 'SRB', 690: 'SYC', 694: 'SLE', 702: 'SGP', 703: 'SVK', 705: 'SVN', 90: 'SLB', 706: 'SOM', 710: 'ZAF', 724: 'ESP', 144: 'LKA', 729: 'SDN', 740: 'SUR', 752: 'SWE', 756: 'CHE', 760: 'SYR', 762: 'TJK', 834: 'TZA', 764: 'THA', 626: 'TLS', 768: 'TGO', 776: 'TON', 780: 'TTO', 788: 'TUN', 792: 'TUR', 795: 'TKM', 798: 'TUV', 800: 'UGA', 804: 'UKR', 784: 'ARE', 826: 'GBR', 840: 'USA', 858: 'URY', 860: 'UZB', 548: 'VUT', 862: 'VEN', 704: 'VNM', 887: 'YEM', 894: 'ZMB', 716: 'ZWE', 275: 'PSE', 736: 'SDN', 728: 'SSD', 158: 'TWN', 304: 'GRL', 732: 'ESH', 630: 'PRI', 540: 'NCL', 238: 'FLK', 260: 'ATF', 10: 'ATA',
};
let mundoGeo;
export async function geoMundo() {
  if (!mundoGeo) {
    mundoGeo = traer('data/countries-110m.json').then((r) => r.json()).then((topo) => {
      const fc = topojson.feature(topo, topo.objects.countries);
      fc.features.forEach((f) => { f.iso3 = NUM_ISO3[+f.id] || (f.properties?.name === 'Kosovo' ? 'XKX' : null); });
      return { fc, borde: topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b), topo };
    });
  }
  return mundoGeo;
}

export function arrancar(pagina) {
  montarCabecera(pagina);
  montarPie();
  if (pagina !== 'index.html') vigilarGraficas();
}
