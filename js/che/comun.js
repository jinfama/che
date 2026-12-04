// CHE · piezas comunes de todas las páginas: barra, pie, aviso de provisional, idioma, carga de datos, procedencia,
// tooltip y formato de cifras. Sin dependencias salvo d3 (global, por CDN).
import { vigilarGraficas } from './descarga_imagen.js';
import { logoSVG } from './logo.js';   // el cuadrado cielo/infierno (CHE-57 B)   // botón «↓ Imagen» en cada gráfica (PNG con el logo)

export const DATA = 'data/che/';
const cache = new Map();
export function cargar(ruta) {
  if (!cache.has(ruta)) {
    cache.set(ruta, fetch(DATA + ruta).then((r) => {
      if (!r.ok) throw new Error(`No se pudo leer ${ruta} (${r.status})`);
      return r.json();
    }));
  }
  return cache.get(ruta);
}

// ───────── idioma ─────────
export const IDIOMA = { v: localStorage.getItem('che-idioma') || 'es' };
export const t = (es, en) => (IDIOMA.v === 'en' && en ? en : es);

// ───────── CO₂ con el 2 en subíndice en todo lo que se lee (Emiliano, 3-dic-2026; CHE-64) ─────────
// Se cambia solo lo que se pinta: nodos de texto de la página (HTML y SVG), el título y las ayudas «title», y el texto que se
// dibuja en lienzos (portada, imágenes descargadas, logo). Claves de datos, URL y CSV no se tocan.
const RE_CO2 = /CO2(?![0-9])/g;
export const co2 = (s) => (typeof s === 'string' && s.includes('CO2') ? s.replace(RE_CO2, 'CO₂') : s);
(() => {
  const NO = 'script,style,textarea,code,pre';
  const SVGNS = 'http://www.w3.org/2000/svg';
  // en HTML, «CO» + <sub class="co2">2</sub> (el carácter ₂ sale casi a tamaño normal en la letra de los títulos); en SVG,
  // desplegables y títulos, el carácter ₂, que ahí no admite marcas
  const texto = (x) => {
    const pa = x.parentElement;
    if (!pa || !x.nodeValue.includes('CO2') || pa.closest(NO)) return;
    if (pa.namespaceURI === SVGNS || pa.closest('option,select,title')) { x.nodeValue = co2(x.nodeValue); return; }
    const frag = document.createDocumentFragment();
    x.nodeValue.split(RE_CO2).forEach((p, i) => {
      if (i) { const s = document.createElement('sub'); s.className = 'co2'; s.textContent = '2'; frag.append('CO', s); }
      if (p) frag.append(p);
    });
    x.replaceWith(frag);
  };
  const nodo = (n) => {
    if (n.nodeType === 3) { texto(n); return; }
    if (n.nodeType !== 1 || n.closest?.(NO)) return;
    if (n.title?.includes?.('CO2')) n.title = co2(n.title);
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), lista = [];
    for (let x = w.nextNode(); x; x = w.nextNode()) if (x.nodeValue.includes('CO2')) lista.push(x);
    lista.forEach(texto);
    n.querySelectorAll?.('[title*="CO2"]').forEach((el) => { el.title = co2(el.title); });
  };
  const arrancarCO2 = () => {
    nodo(document.body); document.title = co2(document.title);
    new MutationObserver((ms) => ms.forEach((m) => {
      if (m.type === 'characterData') nodo(m.target);
      else if (m.type === 'attributes') { if (m.target.title?.includes?.('CO2')) m.target.title = co2(m.target.title); }
      else m.addedNodes.forEach(nodo);
    })).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title'] });
  };
  if (document.body) arrancarCO2(); else document.addEventListener('DOMContentLoaded', arrancarCO2);
  // lienzos: lo que se escribe y se mide con el mismo texto, para que el ancho cuadre
  const P = CanvasRenderingContext2D.prototype;
  for (const f of ['fillText', 'strokeText', 'measureText']) { const o = P[f]; P[f] = function (s, ...r) { return o.call(this, co2(s), ...r); }; }
})();
function aplicarIdioma(raiz = document) {
  raiz.querySelectorAll('[data-en]').forEach((el) => {
    if (!el.dataset.es) el.dataset.es = el.innerHTML;
    el.innerHTML = IDIOMA.v === 'en' ? el.dataset.en : el.dataset.es;
  });
  document.documentElement.lang = IDIOMA.v;
}

// ───────── barra y pie ─────────
const PAGINAS = [
  ['pais.html', 'países', 'countries'],
  ['series.html', 'series', 'series'],
  ['analisis.html', 'análisis', 'analysis'],
  ['metodologia.html', 'metodología', 'methods'],
  ['acerca.html', 'acerca de', 'about'],
];
export function montarCabecera(actual) {
  // el cuadrado cielo/infierno también de icono de la pestaña (los colores de reserva: el icono no lee las variables css)
  try {
    const ico = document.querySelector('link[rel="icon"]') || document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'icon' }));
    ico.type = 'image/svg+xml';
    ico.href = 'data:image/svg+xml,' + encodeURIComponent(logoSVG('c', { etiqueta: 'CHE' }).replace(/var\(--[a-z-]+, ([^)]+)\)/g, '$1'));
  } catch (e) { /* sin icono */ }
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
    localStorage.setItem('che-idioma', IDIOMA.v);
    location.reload();
  }));
  // Móvil (2-dic-2026, «prepara versión móvil»): en pantallas estrechas las secciones se pliegan en un menú; el botón de
  // idioma sigue en la barra. En escritorio el botón no se ve (css/che.css) y la barra es la de siempre.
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

// Aviso obligatorio mientras las emisiones no tengan sello (acuerdo con «capataz: che», 1-dic-2026)
export async function avisoProvisional(donde) {
  const c = await cargar('codigos.json');
  if (c.construccion !== 'local') return;
  const div = document.createElement('div');
  div.className = 'caja-aviso aviso-prov';
  // mismo texto de siempre; en el móvil, la frase larga se pliega y se abre al tocar el aviso (css/che.css)
  div.innerHTML = `<span class="sello-provisional">${t('provisional', 'provisional')}</span>
    <b style="margin-left:10px">${t('Cifras de trabajo.', 'Working figures.')}</b>
    <span class="aviso-largo">${t('Las emisiones, el PIB y el IDH son versiones todavía sin revisar ni publicar; la energía fósil es una versión cerrada de uso interno.',
        'Emissions, GDP and HDI are versions not yet reviewed or published; fossil energy is a closed version for internal use.')}</span>
    <span class="aviso-corto">${t('No citar ni redistribuir.', 'Do not cite or redistribute.')}</span>`;
  div.addEventListener('click', () => div.classList.toggle('abierta'));
  (donde || document.querySelector('main') || document.body).prepend(div);
}

// ───────── procedencia ─────────
export function desRLE(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += 2) for (let k = 0; k < arr[i]; k++) out.push(arr[i + 1]);
  if (n && out.length < n) while (out.length < n) out.push(out[out.length - 1]);
  return out;
}
// expande una serie de la ficha: {y0, v, e, s, m, n} → filas por año
export function filas(s) {
  const n = s.v.length;
  // fuente por año: en inglés, la etiqueta inglesa si la serie la trae (s_en)
  const e = desRLE(s.e, n), so = desRLE(IDIOMA.v === 'en' && s.s_en ? s.s_en : s.s, n), m = desRLE(s.m, n), no = desRLE(s.n, n);
  const imp = new Map((s.imp || []).map((r) => [r[0], r]));
  return s.v.map((v, i) => ({
    y: s.y0 + i, v, e: e[i], s: so[i], m: m[i], n: no[i],
    p: s.p ? s.p[i] : undefined, lo: s.lo ? s.lo[i] : undefined, hi: s.hi ? s.hi[i] : undefined,
    imp: imp.get(s.y0 + i),
  }));
}

export const ESTILO = {           // cómo se dibuja cada estado
  obs: { dash: null, w: 2.4, clase: 'obs' },
  obs_esp: { dash: null, w: 2.4, clase: 'obs' },
  obs_reesc: { dash: null, w: 2.4, clase: 'obs' },
  pub: { dash: null, w: 2.4, clase: 'obs' },
  der: { dash: null, w: 1.6, clase: 'der' },
  cuota: { dash: '6 3.5', w: 2.2, clase: 'est' },   // repartida con una cuota: estimada (unidad de datos, 3-dic)   // parte de un territorio mayor (fuente del territorio × cuota de la base)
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
  if (fu) linea += ` · ${fu.corta}`;
  if (f.m) {
    let me = '';
    if (f.m.startsWith('primap:')) {
      const b = f.m.slice(7);
      me = c.primap_base[b] || `PRIMAP-hist: ${b.replaceAll('_', ' ')}`;
    } else me = c.metodos[f.m] ? t(c.metodos[f.m].es, c.metodos[f.m].en) : f.m.replaceAll('_', ' ');
    linea += `<br>${t('Método', 'Method')}: ${me}`;
  }
  if (f.imp) {
    const u = ficha?.unidades?.[f.imp[2]] || '';
    const cf = c.fuentes[f.imp[3]];
    linea += `<br>${t('Impreso', 'Printed')}: ${f.imp[1] != null ? fmt(f.imp[1]) : '—'} ${u}`;
    linea += `<br><span style="opacity:.75">${cf ? cf.corta : f.imp[3]}${f.imp[4] ? ', ' + f.imp[4] : ''}${f.imp[5] ? ', ' + f.imp[5] : ''}</span>`;
  }
  return linea;
}

// ───────── formato ─────────
export function fmt(v, dec) {
  if (v == null || Number.isNaN(v)) return '—';
  const a = Math.abs(v);
  const d = dec ?? (a >= 1000 ? 0 : a >= 100 ? 1 : a >= 10 ? 1 : a >= 1 ? 2 : a >= 0.01 ? 3 : 4);
  return v.toLocaleString(IDIOMA.v === 'en' ? 'en-GB' : 'es-ES', { maximumFractionDigits: d, minimumFractionDigits: 0 });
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

// ───────── tooltip ─────────
let tipEl, tactil = false;
// Pantallas táctiles: el toque hace de paso del ratón (el navegador lo simula), así que el tooltip sale al tocar; se
// cierra al tocar en otro sitio o al desplazar la página, y se pone encima del dedo para que no lo tape.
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

// ───────── geometría: ISO numérico de Natural Earth → ISO3 ─────────
export const NUM_ISO3 = {
  4: 'AFG', 8: 'ALB', 12: 'DZA', 20: 'AND', 24: 'AGO', 28: 'ATG', 32: 'ARG', 51: 'ARM', 36: 'AUS', 40: 'AUT', 31: 'AZE', 44: 'BHS', 48: 'BHR', 50: 'BGD', 52: 'BRB', 112: 'BLR', 56: 'BEL', 84: 'BLZ', 204: 'BEN', 64: 'BTN', 68: 'BOL', 70: 'BIH', 72: 'BWA', 76: 'BRA', 96: 'BRN', 100: 'BGR', 854: 'BFA', 108: 'BDI', 132: 'CPV', 116: 'KHM', 120: 'CMR', 124: 'CAN', 140: 'CAF', 148: 'TCD', 152: 'CHL', 156: 'CHN', 170: 'COL', 174: 'COM', 178: 'COG', 180: 'COD', 188: 'CRI', 384: 'CIV', 191: 'HRV', 192: 'CUB', 196: 'CYP', 203: 'CZE', 208: 'DNK', 262: 'DJI', 212: 'DMA', 214: 'DOM', 218: 'ECU', 818: 'EGY', 222: 'SLV', 226: 'GNQ', 232: 'ERI', 233: 'EST', 748: 'SWZ', 231: 'ETH', 242: 'FJI', 246: 'FIN', 250: 'FRA', 266: 'GAB', 270: 'GMB', 268: 'GEO', 276: 'DEU', 288: 'GHA', 300: 'GRC', 308: 'GRD', 320: 'GTM', 324: 'GIN', 624: 'GNB', 328: 'GUY', 332: 'HTI', 340: 'HND', 348: 'HUN', 352: 'ISL', 356: 'IND', 360: 'IDN', 364: 'IRN', 368: 'IRQ', 372: 'IRL', 376: 'ISR', 380: 'ITA', 388: 'JAM', 392: 'JPN', 400: 'JOR', 398: 'KAZ', 404: 'KEN', 296: 'KIR', 408: 'PRK', 410: 'KOR', 414: 'KWT', 417: 'KGZ', 418: 'LAO', 428: 'LVA', 422: 'LBN', 426: 'LSO', 430: 'LBR', 434: 'LBY', 438: 'LIE', 440: 'LTU', 442: 'LUX', 450: 'MDG', 454: 'MWI', 458: 'MYS', 462: 'MDV', 466: 'MLI', 470: 'MLT', 584: 'MHL', 478: 'MRT', 480: 'MUS', 484: 'MEX', 583: 'FSM', 498: 'MDA', 492: 'MCO', 496: 'MNG', 499: 'MNE', 504: 'MAR', 508: 'MOZ', 104: 'MMR', 516: 'NAM', 520: 'NRU', 524: 'NPL', 528: 'NLD', 554: 'NZL', 558: 'NIC', 562: 'NER', 566: 'NGA', 807: 'MKD', 578: 'NOR', 512: 'OMN', 586: 'PAK', 585: 'PLW', 591: 'PAN', 598: 'PNG', 600: 'PRY', 604: 'PER', 608: 'PHL', 616: 'POL', 620: 'PRT', 634: 'QAT', 642: 'ROU', 643: 'RUS', 646: 'RWA', 659: 'KNA', 662: 'LCA', 670: 'VCT', 882: 'WSM', 674: 'SMR', 678: 'STP', 682: 'SAU', 686: 'SEN', 688: 'SRB', 690: 'SYC', 694: 'SLE', 702: 'SGP', 703: 'SVK', 705: 'SVN', 90: 'SLB', 706: 'SOM', 710: 'ZAF', 724: 'ESP', 144: 'LKA', 729: 'SDN', 740: 'SUR', 752: 'SWE', 756: 'CHE', 760: 'SYR', 762: 'TJK', 834: 'TZA', 764: 'THA', 626: 'TLS', 768: 'TGO', 776: 'TON', 780: 'TTO', 788: 'TUN', 792: 'TUR', 795: 'TKM', 798: 'TUV', 800: 'UGA', 804: 'UKR', 784: 'ARE', 826: 'GBR', 840: 'USA', 858: 'URY', 860: 'UZB', 548: 'VUT', 862: 'VEN', 704: 'VNM', 887: 'YEM', 894: 'ZMB', 716: 'ZWE', 275: 'PSE', 736: 'SDN', 728: 'SSD', 158: 'TWN', 304: 'GRL', 732: 'ESH', 630: 'PRI', 540: 'NCL', 238: 'FLK', 260: 'ATF', 10: 'ATA',
};
let mundoGeo;
export async function geoMundo() {
  if (!mundoGeo) {
    mundoGeo = fetch('data/countries-110m.json').then((r) => r.json()).then((topo) => {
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
