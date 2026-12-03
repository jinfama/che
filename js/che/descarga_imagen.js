// CHE · «↓ Imagen»: descarga de cualquier gráfica como PNG, al modo de Our World in Data (Juan, 2-dic-2026: «este logo
// puede estar en todas las páginas que se vayan descargando, como en Our World in Data»).
// Se engancha solo desde comun.js (arrancar): vigila las cajas .grafica de la página (series, análisis, ficha de país,
// metodología) y pone en cada una que tenga un SVG de verdad un botón pequeño arriba a la derecha. No toca los módulos
// de página: la página dibuja y este módulo solo lee lo que hay en pantalla.
// La imagen, al doble de resolución: antetítulo, título y subtítulo de la página; la gráfica tal como se ve (cada SVG
// clonado con sus estilos calculados y la letra de la web incrustada; leyendas, notas y tablas HTML dibujadas desde el
// DOM con la letra ya cargada); la línea de fuente con la nota de la gráfica; el aviso de provisional mientras la
// construcción sea local, y el logo «cielo / infierno» (js/che/logo.js, variante c) en la esquina. Sin bibliotecas.
import { t, cargar, sinTildes } from './comun.js';
import { dibujarLogo, prepararLogo } from './logo.js';

const ESCALA = 2;            // píxeles del PNG por píxel de pantalla
const MARGEN = 26;           // margen de la imagen
const LOGO = 50;             // lado del logo
const ANCHO_MIN = 600;       // una gráfica estrecha (teléfono) no da una imagen más estrecha que esto
const AREA_MIN = 9000;       // px²: un SVG así ya es una gráfica y no la muestra de una leyenda
const NS = 'http://www.w3.org/2000/svg';
const FUENTE_CHE = 'CHE · Comparative Historical Emissions, jinfama.github.io/che';
// lo que no sale en la imagen: mandos, el propio botón y lo que va a la línea de fuente
const EXCLUIR = ['.che-img', '.cita-fig', 'figcaption', '.lectura', '.an-nov', '.be-info-txt', '.sr', '[hidden]', 'input',
  'textarea', 'label:has(input)', 'button:not(.leyenda button):not(.be-ley button)'].join(',');

// ───────── botón en cada gráfica ─────────
let vigilando = false;
export function vigilarGraficas() {
  if (vigilando || typeof MutationObserver === 'undefined' || !HTMLCanvasElement.prototype.toBlob) return;
  vigilando = true;
  let espera = 0;
  const repasar = () => { espera = 0; document.querySelectorAll('.grafica').forEach(equipar); };
  const pronto = () => { if (!espera) espera = setTimeout(repasar, 300); };
  // las páginas redibujan a menudo (animación por años): un repaso como mucho cada 300 ms
  new MutationObserver(pronto).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('click', pronto, true);
  addEventListener('resize', pronto);
  repasar();
}

function tieneGrafica(g) {
  for (const s of g.querySelectorAll('svg')) {
    if (s.ownerSVGElement || s.closest('.leyenda, .be-ley')) continue;
    const r = s.getBoundingClientRect();
    if (r.width * r.height >= AREA_MIN && r.height >= 40) return true;
  }
  return false;
}

function equipar(g) {
  if (g.parentElement?.closest('.grafica')) return;          // solo la caja de fuera
  // una gráfica con cifras que solo se pueden enseñar en pantalla (Energy History Project: «solo gráfica, citando») lo dice
  // con data-sin-descarga y no lleva botón
  if (g.matches('[data-sin-descarga]')) { g.querySelector(':scope > .che-img')?.remove(); return; }
  let b = g.querySelector(':scope > .che-img');
  const si = tieneGrafica(g);
  if (!b) {
    if (!si) return;
    b = document.createElement('button');
    b.type = 'button';
    b.className = 'che-img';
    b.textContent = t('↓ Imagen', '↓ Image');
    b.title = t('Descargar esta gráfica como imagen (PNG)', 'Download this chart as an image (PNG)');
    b.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); descargar(g, b); });
    g.append(b);
  }
  if (b.hidden === si) b.hidden = !si;
}

async function descargar(g, b) {
  if (b.disabled || g.matches('[data-sin-descarga]')) return;
  const txt = b.textContent;
  b.disabled = true;
  b.textContent = t('preparando…', 'preparing…');
  try {
    const { lienzo, nombre } = await componer(g);
    const blob = await new Promise((ok, ko) => lienzo.toBlob((x) => (x ? ok(x) : ko(new Error('toBlob'))), 'image/png'));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nombre;
    a.style.display = 'none';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  } catch (err) {
    console.warn('CHE · no se pudo hacer la imagen de la gráfica', err);
    b.textContent = t('no se pudo', 'failed');
    await new Promise((ok) => setTimeout(ok, 1500));
  } finally {
    b.disabled = false;
    b.textContent = txt;
  }
}

// ───────── título, subtítulo y nota, tomados de la página ─────────
const $ = (s) => document.querySelector(s);
// texto de un encabezado sin su número («01emisiones» → «emisiones»)
function limpio(el) {
  if (!el) return '';
  const c = el.cloneNode(true);
  c.querySelectorAll('.num, button, .sr, .che-img, svg, select, input').forEach((x) => x.remove());
  return c.textContent.replace(/\s+/g, ' ').trim().replace(/^\d{1,2}(?=\p{L})/u, '').trim();
}
// tramos de texto con su peso y estilo (para conservar las negritas y cursivas de un título o de una cita); el tramo con
// otra familia, otro tamaño u otro color que su elemento (la identidad de Kaya en mono junto a la pregunta) los conserva
function tramos(el) {
  const out = [];
  const b = el && getComputedStyle(el);
  const ir = (n) => {
    if (n.nodeType === 3) {
      if (n.data) {
        const cs = getComputedStyle(n.parentElement);
        const tr = { s: n.data, peso: cs.fontWeight, estilo: cs.fontStyle };
        if (cs.fontFamily !== b.fontFamily) tr.fam = cs.fontFamily;
        if (cs.fontSize !== b.fontSize) tr.rel = parseFloat(cs.fontSize) / parseFloat(b.fontSize);
        if (cs.color !== b.color) tr.color = cs.color;
        out.push(tr);
      }
      return;
    }
    if (n.nodeType !== 1 || n.matches('button, .sr, .che-img, .an-nov, .be-info-txt, input, select, svg, .num')) return;
    if (getComputedStyle(n).display === 'none') return;
    n.childNodes.forEach(ir);
  };
  if (el) ir(el);
  if (out.length) out[0].s = out[0].s.replace(/^\s*\d{1,2}(?=\p{L})/u, '');
  return out.some((x) => x.s.trim()) ? out : null;
}
const plano = (s, peso = '400') => (s ? [{ s, peso, estilo: 'normal' }] : null);
const textoDe = (tr) => (tr || []).map((x) => x.s).join('').replace(/\s+/g, ' ').trim();

// el último elemento que casa con «sel» antes de la gráfica en el orden del documento (y después de «desde», si se da)
function anterior(g, sel, desde = null) {
  let ult = null;
  for (const h of document.querySelectorAll(sel)) {
    if (h.closest('.che-nav')) continue;
    if (!(h.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING)) break;
    if (desde && !(desde.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
    ult = h;
  }
  return ult;
}

function cabecera(g) {
  const quitar = [];
  const tit = g.querySelector(':scope > .g-titulo'), gsub = g.querySelector(':scope > .g-sub');
  if (tit) quitar.push(tit);
  if (gsub) quitar.push(gsub);
  let ante = '', titulo = tramos(tit), sub = tramos(gsub);
  if (g.closest('.se-centro')) {                                   // series
    ante = limpio($('#se-bloque'));
    titulo = tramos($('#se-titulo')) || titulo;
    sub = tramos($('#se-sub')) || sub;
  } else if (g.closest('.an-lienzo')) {                            // análisis
    const m = $('#modos button[aria-pressed="true"]');
    ante = limpio(m?.querySelector('span'));
    titulo = tramos($('#pregunta')) || titulo;
    sub = plano(limpio(m?.querySelector('small'))) || sub;
  } else if (g.closest('#ficha')) {                                // ficha de país y metodología país a país
    const pais = anterior(g, '#ficha h2:not(.seccion)');
    const partes = [limpio(pais)];
    const sec = anterior(g, 'h2.seccion', pais);                  // ficha de país: la sección
    if (sec) partes.push(limpio(sec));
    const parte = anterior(g, 'h3.parte-tit', pais);              // metodología: la parte y el bloque
    if (parte) {
      partes.push(limpio(parte));
      // el bloque es la serie elegida arriba (carbón · producción); una gráfica que no depende de ella lo dice con data-sin-serie
      const bloque = g.matches('[data-sin-serie]') ? null : anterior(g, 'h3:not(.parte-tit)', parte);
      if (bloque) partes.push(limpio(bloque));
    }
    ante = partes.filter(Boolean).join(' · ');
    if (!titulo) {
      const h = anterior(g, 'h4.sec', parte || pais) || sec;
      titulo = plano(limpio(h), '700');
      if (h && !sub && h.nextElementSibling?.matches('p.lede') && h.nextElementSibling.textContent.length < 400) sub = tramos(h.nextElementSibling);
    }
  }
  if (!titulo) titulo = plano(limpio(anterior(g, 'main h1, main h2, main h3, main h4, .cabecera h1')), '700') || plano(document.title, '700');
  return { ante, titulo, sub, quitar };
}

function notaDe(g) {
  const els = [...g.querySelectorAll('.cita-fig'), ...g.querySelectorAll(':scope > figcaption')];
  const out = [];
  els.forEach((el) => { const tr = tramos(el); if (tr) { if (out.length) out.push({ s: ' ', peso: '400', estilo: 'normal' }); out.push(...tr); } });
  return out.length ? out : null;
}

// ───────── recorrido del DOM de la gráfica → órdenes de dibujo ─────────
const transparente = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c);
const relativo = (r, o) => ({ x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height });
function cortar(a, b) {
  if (!a) return b;
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
  return { x, y, w: Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x), h: Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y) };
}
const fuenteCSS = (cs) => `${cs.fontStyle === 'italic' ? 'italic ' : ''}${cs.fontVariantCaps === 'small-caps' ? 'small-caps ' : ''}${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
function transformar(s, tt) {
  if (tt === 'uppercase') return s.toUpperCase();
  if (tt === 'lowercase') return s.toLowerCase();
  if (tt === 'capitalize') return s.charAt(0).toUpperCase() + s.slice(1);
  return s;
}

function recorrer(el, e) {
  if (el !== e.g && (e.fuera.has(el) || el.matches(EXCLUIR))) return;
  const cs = getComputedStyle(el);
  if (cs.display === 'none') return;
  const alfa = e.alfa * parseFloat(cs.opacity || '1');
  if (alfa < 0.02) return;
  const r = relativo(el.getBoundingClientRect(), e.o);
  const visible = cs.visibility === 'visible';
  const tag = el.localName;
  const base = { alfa, clip: e.clip };
  if (el instanceof SVGSVGElement) {
    if (visible && r.w > 0 && r.h > 0) e.ops.push({ tipo: 'svg', el, ...r, ...base });
    return;
  }
  if (el instanceof SVGElement) return;
  if (tag === 'canvas' || tag === 'img') {
    if (visible && r.w > 0 && r.h > 0) e.ops.push({ tipo: 'imagen', el, ...r, ...base });
    return;
  }
  if (tag === 'select') {                                          // un desplegable sale como el texto elegido
    const op = el.options[el.selectedIndex];
    if (visible && op) {
      const x = r.x + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft);
      e.ops.push({ tipo: 'texto', s: op.text.trim(), x, y: r.y, w: r.w, h: r.h, font: fuenteCSS(cs), color: cs.color, ls: cs.letterSpacing, ...base });
    }
    return;
  }
  if (el !== e.g && visible) cajaOps(cs, r, base, e.ops);
  let clip = e.clip;
  if (el !== e.g && (cs.overflowX !== 'visible' || cs.overflowY !== 'visible')) {
    const bl = parseFloat(cs.borderLeftWidth), bt = parseFloat(cs.borderTopWidth);
    clip = cortar(clip, { x: r.x + bl, y: r.y + bt, w: el.clientWidth || r.w, h: el.clientHeight || r.h });
  }
  const sub = { ...e, alfa, clip };
  for (const n of el.childNodes) {
    if (n.nodeType === 1) recorrer(n, sub);
    else if (n.nodeType === 3 && visible) textoOps(n, cs, { alfa, clip }, e);
  }
}

function cajaOps(cs, r, base, ops) {
  if (r.w <= 0 || r.h <= 0) return;
  if (!transparente(cs.backgroundColor)) ops.push({ tipo: 'caja', color: cs.backgroundColor, ...r, ...base });
  if (cs.backgroundImage && /gradient\(/.test(cs.backgroundImage)) ops.push({ tipo: 'degradado', valor: cs.backgroundImage, ...r, ...base });
  for (const lado of ['Top', 'Right', 'Bottom', 'Left']) {
    const w = parseFloat(cs[`border${lado}Width`]), est = cs[`border${lado}Style`], col = cs[`border${lado}Color`];
    if (!w || est === 'none' || est === 'hidden' || transparente(col)) continue;
    const q = lado === 'Top' ? { x: r.x, y: r.y, w: r.w, h: w } : lado === 'Bottom' ? { x: r.x, y: r.y + r.h - w, w: r.w, h: w }
      : lado === 'Left' ? { x: r.x, y: r.y, w, h: r.h } : { x: r.x + r.w - w, y: r.y, w, h: r.h };
    ops.push({ tipo: 'borde', color: col, estilo: est, grosor: w, ...q, ...base });
  }
}

function textoOps(n, cs, base, e) {
  const s = n.data;
  if (!/\S/.test(s)) return;
  const font = fuenteCSS(cs), color = cs.color, ls = cs.letterSpacing, tt = cs.textTransform;
  const rg = document.createRange();
  for (const m of s.matchAll(/\S+/g)) {
    rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length);
    const rs = [...rg.getClientRects()].filter((q) => q.width > 0);
    if (rs.length === 1) e.ops.push({ tipo: 'texto', s: transformar(m[0], tt), ...relativo(rs[0], e.o), font, color, ls, ...base });
    else if (rs.length > 1) {                                       // palabra partida entre dos líneas: letra a letra
      for (let i = 0; i < m[0].length; i++) {
        rg.setStart(n, m.index + i); rg.setEnd(n, m.index + i + 1);
        const q = rg.getClientRects()[0];
        if (q && q.width) e.ops.push({ tipo: 'texto', s: transformar(m[0][i], tt), ...relativo(q, e.o), font, color, ls, ...base });
      }
    }
  }
}

// ───────── SVG → imagen, con sus estilos calculados y la letra de la web dentro ─────────
const HEREDADAS_PINTURA = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray',
  'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'paint-order', 'visibility', 'shape-rendering',
  'color', 'marker-start', 'marker-mid', 'marker-end'];
const HEREDADAS_TEXTO = ['font-family', 'font-size', 'font-weight', 'font-style', 'font-variant-numeric', 'letter-spacing',
  'word-spacing', 'text-anchor', 'dominant-baseline', 'white-space', 'text-transform', 'text-rendering'];
const PROPIAS = ['opacity', 'display', 'alignment-baseline', 'baseline-shift', 'mix-blend-mode', 'vector-effect', 'stop-color',
  'stop-opacity', 'flood-color', 'flood-opacity', 'text-decoration-line', 'isolation', 'clip-path', 'mask', 'filter'];
// valores de partida dentro de un SVG suelto (lo que heredaría la raíz en la imagen)
const INICIAL = {
  fill: 'rgb(0, 0, 0)', 'fill-opacity': '1', 'fill-rule': 'nonzero', stroke: 'none', 'stroke-width': '1px', 'stroke-opacity': '1',
  'stroke-dasharray': 'none', 'stroke-dashoffset': '0px', 'stroke-linecap': 'butt', 'stroke-linejoin': 'miter', 'stroke-miterlimit': '4',
  'paint-order': 'normal', visibility: 'visible', 'shape-rendering': 'auto', color: 'rgb(0, 0, 0)', 'marker-start': 'none',
  'marker-mid': 'none', 'marker-end': 'none', 'font-family': '', 'font-size': '16px', 'font-weight': '400',
  'font-style': 'normal', 'font-variant-numeric': 'normal', 'letter-spacing': 'normal', 'word-spacing': '0px', 'text-anchor': 'start',
  'dominant-baseline': 'auto', 'white-space': 'normal', 'text-transform': 'none', 'text-rendering': 'auto', opacity: '1', display: 'inline',
  'alignment-baseline': 'auto', 'baseline-shift': '0px', 'mix-blend-mode': 'normal', 'vector-effect': 'none', 'stop-color': 'rgb(0, 0, 0)',
  'stop-opacity': '1', 'flood-color': 'rgb(0, 0, 0)', 'flood-opacity': '1', 'text-decoration-line': 'none', isolation: 'auto',
  'clip-path': 'none', mask: 'none', filter: 'none',
};
const ES_TEXTO = new Set(['svg', 'text', 'tspan', 'textPath']);
// En el clon se quitan los atributos de presentación (fill="none", font-size="10" de los ejes de d3…): su efecto ya está
// en el estilo calculado, y así lo único que manda en la imagen es el estilo en línea y lo que hereda.
const TODAS = [...HEREDADAS_PINTURA, ...HEREDADAS_TEXTO, ...PROPIAS];
// url("http://…/pagina.html#p1") → url(#p1): dentro de la imagen solo valen las referencias locales
const urlLocal = (v) => v.replace(/url\((["']?)[^)"']*?#([^)"']+)\1\)/g, 'url(#$2)');

function inlinar(orig, clon, padre, usadas, raiz) {
  const cs = getComputedStyle(orig);
  const tag = orig.localName;
  const ef = {};
  let st = '';
  const mirar = (lista) => lista.forEach((p) => {
    const v = cs.getPropertyValue(p);
    const ref = padre ? padre[p] : INICIAL[p];
    ef[p] = v;
    if (v !== ref && v !== '') st += `${p}:${urlLocal(v)};`;
  });
  mirar(HEREDADAS_PINTURA);
  if (ES_TEXTO.has(tag)) {
    mirar(HEREDADAS_TEXTO);
    if (tag !== 'svg' || orig.querySelector('text')) usadas.add(`${cs.fontFamily.split(',')[0].replace(/["']/g, '').trim()}|${cs.fontStyle}|${cs.fontWeight}`);
  } else HEREDADAS_TEXTO.forEach((p) => { ef[p] = padre ? padre[p] : INICIAL[p]; });
  PROPIAS.forEach((p) => {
    if (raiz && p === 'display') return;
    const v = cs.getPropertyValue(p);
    if (v && v !== INICIAL[p]) st += `${p}:${urlLocal(v)};`;
  });
  // transformación puesta por CSS (las de atributo ya viajan con el clon)
  if (!raiz && !orig.hasAttribute('transform') && cs.transform && cs.transform !== 'none') st += `transform:${cs.transform};transform-origin:${cs.transformOrigin};transform-box:${cs.transformBox};`;
  TODAS.forEach((p) => clon.removeAttribute(p));
  if (st) clon.setAttribute('style', st); else clon.removeAttribute('style');
  clon.removeAttribute('class');
  const ho = orig.children, hc = clon.children;
  for (let i = 0; i < ho.length && i < hc.length; i++) inlinar(ho[i], hc[i], ef, usadas, false);
}

// las referencias url(#id) o href="#id" a elementos de fuera del SVG (motivos compartidos) se copian dentro
function traerReferencias(clon) {
  const ids = new Set();
  clon.querySelectorAll('*').forEach((el) => {
    for (const a of el.attributes) {
      for (const m of a.value.matchAll(/url\(["']?#([^"')]+)["']?\)/g)) ids.add(m[1]);
      if ((a.localName === 'href') && a.value.startsWith('#')) ids.add(a.value.slice(1));
    }
  });
  let defs = null;
  for (const id of ids) {
    if (clon.querySelector(`[id="${CSS.escape(id)}"]`)) continue;
    const fuera = document.getElementById(id);
    if (!(fuera instanceof SVGElement)) continue;
    if (!defs) { defs = document.createElementNS(NS, 'defs'); clon.insertBefore(defs, clon.firstChild); }
    const c = fuera.cloneNode(true);
    inlinar(fuera, c, null, new Set(), false);
    defs.append(c);
  }
}

// La letra de la web (Google Fonts, pedida desde css/che.css) se incrusta en el SVG: una imagen SVG no ve las fuentes
// de la página. Solo latín y latín ampliado, y solo las caras que usa cada SVG.
let carasP = null;
function carasWeb() {
  carasP ||= (async () => {
    let href = null;
    for (const ss of document.styleSheets) {
      let reglas;
      try { reglas = ss.cssRules; } catch { continue; }
      for (const r of reglas) if (r instanceof CSSImportRule && /fonts\.googleapis\.com/.test(r.href)) href = r.href;
    }
    href ||= document.querySelector('link[href*="fonts.googleapis.com"]')?.href;
    if (!href) return [];
    const css = await (await fetch(href)).text();
    const caras = [];
    for (const m of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
      const b = m[1];
      const fam = /font-family:\s*['"]?([^;'"]+)/.exec(b)?.[1]?.trim();
      const url = /src:\s*url\(([^)]+)\)/.exec(b)?.[1]?.replace(/['"]/g, '');
      const rango = /unicode-range:\s*([^;]+)/.exec(b)?.[1]?.trim() || '';
      const pw = /font-weight:\s*(\d+)(?:\s+(\d+))?/.exec(b);
      if (!fam || !url || (rango && !/U\+0000-00FF|U\+0100-02/i.test(rango))) continue;
      caras.push({ fam, est: /font-style:\s*(\w+)/.exec(b)?.[1] || 'normal', p0: +(pw?.[1] || 400), p1: +(pw?.[2] || pw?.[1] || 400), url, rango });
    }
    return caras;
  })().catch(() => []);
  return carasP;
}
const datos = new Map();
function comoDatos(url) {
  if (!datos.has(url)) {
    datos.set(url, fetch(url).then((r) => r.blob()).then((b) => new Promise((ok, ko) => {
      const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = ko; fr.readAsDataURL(b);
    })).catch(() => null));
  }
  return datos.get(url);
}
async function cssFuentes(usadas) {
  const caras = await carasWeb();
  if (!caras.length || !usadas.size) return '';
  const elegidas = new Map();                                      // url → cara, con el tramo de pesos que cubre
  for (const u of usadas) {
    const [fam, est, peso] = u.split('|');
    const p = +peso || 400;
    let deFam = caras.filter((c) => c.fam.toLowerCase() === fam.toLowerCase() && c.est === est);
    if (!deFam.length) deFam = caras.filter((c) => c.fam.toLowerCase() === fam.toLowerCase());
    if (!deFam.length) continue;
    const dist = (c) => (p < c.p0 ? c.p0 - p : p > c.p1 ? p - c.p1 : 0);
    const mejor = Math.min(...deFam.map(dist));
    deFam.filter((c) => dist(c) === mejor).forEach((c) => {
      const k = c.url + '|' + c.est;
      const y = elegidas.get(k);
      if (y) { y.a = Math.min(y.a, c.p0); y.b = Math.max(y.b, c.p1); } else elegidas.set(k, { ...c, a: c.p0, b: c.p1 });
    });
  }
  // un mismo fichero (fuente variable) puede venir en varios bloques con pesos distintos: se juntan
  const porUrl = new Map();
  for (const c of caras) {
    const y = elegidas.get(c.url + '|' + c.est);
    if (y && c.p0 >= y.a - 100 && c.p1 <= y.b + 100) { y.a = Math.min(y.a, c.p0); y.b = Math.max(y.b, c.p1); }
  }
  for (const c of elegidas.values()) porUrl.set(c.url + '|' + c.est, c);
  const reglas = await Promise.all([...porUrl.values()].map(async (c) => {
    const d = await comoDatos(c.url);
    return d ? `@font-face{font-family:"${c.fam}";font-style:${c.est};font-weight:${c.a} ${c.b};src:url(${d}) format("woff2");${c.rango ? `unicode-range:${c.rango};` : ''}}` : '';
  }));
  return reglas.join('\n');
}

async function svgImagen(op) {
  const svg = op.el;
  const clon = svg.cloneNode(true);
  const usadas = new Set();
  inlinar(svg, clon, null, usadas, true);
  traerReferencias(clon);
  // caja de vista: la del SVG o, si no tiene, su tamaño en pantalla (unidades = píxeles)
  const vbB = svg.viewBox?.baseVal;
  const [vx, vy, vw, vh] = vbB && vbB.width && vbB.height ? [vbB.x, vbB.y, vbB.width, vbB.height] : [0, 0, op.w, op.h];
  const par = (svg.getAttribute('preserveAspectRatio') || 'xMidYMid meet').trim();
  let ix = op.x, iy = op.y, iw = op.w, ih = op.h, nvb = [vx, vy, vw, vh];
  if (par !== 'none') {
    const sx = op.w / vw, sy = op.h / vh;
    const s = /slice/.test(par) ? Math.max(sx, sy) : Math.min(sx, sy);
    const al = par.slice(0, 8);
    const ox = /^xMid/.test(al) ? (op.w - vw * s) / 2 : /^xMax/.test(al) ? op.w - vw * s : 0;
    const oy = /YMid/.test(al) ? (op.h - vh * s) / 2 : /YMax/.test(al) ? op.h - vh * s : 0;
    // con overflow visible, lo que se sale de la caja (rótulos al borde) también entra, hasta 60 px por lado
    let [x0, y0, x1, y1] = [vx, vy, vx + vw, vy + vh];
    if (getComputedStyle(svg).overflow === 'visible') {
      try {
        const bb = svg.getBBox(), m = 4 / s, tope = 60 / s;
        x0 = Math.max(vx - tope, Math.min(x0, bb.x - m)); y0 = Math.max(vy - tope, Math.min(y0, bb.y - m));
        x1 = Math.min(vx + vw + tope, Math.max(x1, bb.x + bb.width + m)); y1 = Math.min(vy + vh + tope, Math.max(y1, bb.y + bb.height + m));
      } catch { /* SVG sin dibujar todavía */ }
    }
    nvb = [x0, y0, x1 - x0, y1 - y0];
    ix = op.x + ox + (x0 - vx) * s; iy = op.y + oy + (y0 - vy) * s; iw = (x1 - x0) * s; ih = (y1 - y0) * s;
  }
  clon.setAttribute('viewBox', nvb.join(' '));
  clon.setAttribute('width', String(iw * ESCALA));
  clon.setAttribute('height', String(ih * ESCALA));
  clon.setAttribute('preserveAspectRatio', par === 'none' ? 'none' : 'xMidYMid meet');
  const css = await cssFuentes(usadas);
  if (css) {
    const est = document.createElementNS(NS, 'style');
    est.textContent = css;
    clon.insertBefore(est, clon.firstChild);
  }
  const xml = new XMLSerializer().serializeToString(clon);
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    Object.assign(op, { img, x: ix, y: iy, w: iw, h: ih });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}

// ───────── dibujo en el lienzo ─────────
function trocear(s) {                                             // comas de primer nivel
  const out = []; let d = 0, ini = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') d++; else if (s[i] === ')') d--;
    else if (s[i] === ',' && d === 0) { out.push(s.slice(ini, i).trim()); ini = i + 1; }
  }
  out.push(s.slice(ini).trim());
  return out;
}
// degradados de fondo (rayados de las leyendas): lineales y lineales repetidos
function pintarDegradado(ctx, op) {
  const primero = trocear(op.valor)[0];
  const m = /^(repeating-)?linear-gradient\((.*)\)$/s.exec(primero);
  if (!m) return;
  const partes = trocear(m[2]);
  let ang = 180;
  if (/^(-?[\d.]+)(deg|turn|rad)$/.test(partes[0])) {
    const [, n, u] = /^(-?[\d.]+)(deg|turn|rad)$/.exec(partes.shift());
    ang = u === 'deg' ? +n : u === 'turn' ? +n * 360 : (+n * 180) / Math.PI;
  } else if (/^to /.test(partes[0])) {
    const d = partes.shift();
    ang = { 'to top': 0, 'to right': 90, 'to bottom': 180, 'to left': 270, 'to top right': 45, 'to right top': 45, 'to bottom right': 135, 'to right bottom': 135, 'to bottom left': 225, 'to left bottom': 225, 'to top left': 315, 'to left top': 315 }[d] ?? 180;
  }
  const rad = (ang * Math.PI) / 180;
  const largo = Math.abs(op.w * Math.sin(rad)) + Math.abs(op.h * Math.cos(rad));
  const paradas = [];
  for (const p of partes) {
    const q = /^((?:rgba?|hsla?)\([^)]*\)|#[0-9a-f]+|[a-z]+)\s*(.*)$/i.exec(p);
    if (!q) continue;
    const pos = q[2].split(/\s+/).filter(Boolean).map((v) => (v.endsWith('%') ? (parseFloat(v) / 100) * largo : parseFloat(v)));
    if (!pos.length) paradas.push({ c: q[1], p: null }); else pos.forEach((v) => paradas.push({ c: q[1], p: v }));
  }
  if (paradas.length < 2) return;
  paradas.forEach((s, i) => { if (s.p == null) s.p = i === 0 ? 0 : i === paradas.length - 1 ? largo : paradas[i - 1].p; });
  ctx.save();
  ctx.beginPath(); ctx.rect(op.x, op.y, op.w, op.h); ctx.clip();
  const cx = op.x + op.w / 2, cy = op.y + op.h / 2;
  if (m[1]) {                                                       // repetido: bandas a lo largo del eje del degradado
    const periodo = paradas[paradas.length - 1].p - paradas[0].p;
    if (periodo > 0.3) {
      ctx.translate(cx, cy); ctx.rotate(rad - Math.PI / 2);
      const d = Math.hypot(op.w, op.h) / 2 + periodo;
      for (let k = Math.floor(-d / periodo) - 1; k * periodo < d; k++) {
        for (let i = 0; i < paradas.length - 1; i++) {
          const a = paradas[i], b = paradas[i + 1];
          if (b.p <= a.p) continue;
          ctx.fillStyle = a.c;
          ctx.fillRect(k * periodo + a.p - paradas[0].p, -d, b.p - a.p, 2 * d);
        }
      }
    }
  } else {
    const dx = (Math.sin(rad) * largo) / 2, dy = (-Math.cos(rad) * largo) / 2;
    const gr = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
    paradas.forEach((s) => { try { gr.addColorStop(Math.max(0, Math.min(1, s.p / (largo || 1))), s.c); } catch { /* color raro */ } });
    ctx.fillStyle = gr;
    ctx.fillRect(op.x, op.y, op.w, op.h);
  }
  ctx.restore();
}

function pintar(ctx, op) {
  ctx.save();
  ctx.globalAlpha = op.alfa;
  if (op.clip) { ctx.beginPath(); ctx.rect(op.clip.x, op.clip.y, op.clip.w, op.clip.h); ctx.clip(); }
  if (op.tipo === 'caja') { ctx.fillStyle = op.color; ctx.fillRect(op.x, op.y, op.w, op.h); }
  else if (op.tipo === 'degradado') pintarDegradado(ctx, op);
  else if (op.tipo === 'borde') {
    ctx.fillStyle = op.color;
    if (op.estilo === 'dashed' || op.estilo === 'dotted') {
      const hor = op.w >= op.h, g = op.grosor, raya = op.estilo === 'dotted' ? g : Math.max(3 * g, 3), hueco = op.estilo === 'dotted' ? g : Math.max(2 * g, 2);
      const total = hor ? op.w : op.h;
      for (let p = 0; p < total; p += raya + hueco) {
        const l = Math.min(raya, total - p);
        if (hor) ctx.fillRect(op.x + p, op.y, l, op.h); else ctx.fillRect(op.x, op.y + p, op.w, l);
      }
    } else ctx.fillRect(op.x, op.y, op.w, op.h);
  } else if (op.tipo === 'texto') {
    ctx.font = op.font;
    ctx.fillStyle = op.color;
    if ('letterSpacing' in ctx) ctx.letterSpacing = op.ls && op.ls !== 'normal' ? op.ls : '0px';
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    const mt = ctx.measureText(op.s);
    const asc = mt.fontBoundingBoxAscent ?? mt.actualBoundingBoxAscent, des = mt.fontBoundingBoxDescent ?? mt.actualBoundingBoxDescent;
    ctx.fillText(op.s, op.x, op.y + (op.h - (asc + des)) / 2 + asc);
  } else if (op.tipo === 'svg' && op.img) ctx.drawImage(op.img, op.x, op.y, op.w, op.h);
  else if (op.tipo === 'imagen') {
    try {
      const el = op.el;
      const limpia = el.localName === 'canvas' ? (el.toDataURL('image/png', 0), true) : /^(data:|blob:)/.test(el.src) || new URL(el.src, location.href).origin === location.origin;
      if (limpia) ctx.drawImage(el, op.x, op.y, op.w, op.h);
    } catch { /* lienzo de otro origen: se deja fuera */ }
  }
  ctx.restore();
}

// texto con tramos (negritas, cursivas) partido en líneas de un ancho dado
function envolver(ctx, trs, fam, tam, ancho, color) {
  const grupos = [];
  let g = null;
  for (const tr of trs) {
    const font = `${tr.estilo === 'italic' ? 'italic ' : ''}${tr.peso} ${Math.round(tam * (tr.rel || 1) * 10) / 10}px ${tr.fam || fam}`;
    for (const p of tr.s.replace(/\s+/g, ' ').split(/( )/)) {
      if (!p) continue;
      if (p === ' ') { g = null; grupos.push({ esp: true, font }); continue; }
      if (!g) { g = { piezas: [] }; grupos.push(g); }
      g.piezas.push({ s: p, font, color: tr.color || color });
    }
  }
  const lineas = [];
  let act = { piezas: [], w: 0 }, espPend = 0;
  for (const gr of grupos) {
    if (gr.esp) { ctx.font = gr.font; if (act.piezas.length) espPend = ctx.measureText(' ').width; continue; }
    gr.piezas.forEach((p) => { ctx.font = p.font; p.w = ctx.measureText(p.s).width; });
    const w = gr.piezas.reduce((a, p) => a + p.w, 0);
    if (act.piezas.length && act.w + espPend + w > ancho) { lineas.push(act); act = { piezas: [], w: 0 }; espPend = 0; }
    let x = act.w + (act.piezas.length ? espPend : 0);
    gr.piezas.forEach((p) => { act.piezas.push({ ...p, x }); x += p.w; });
    act.w = x; espPend = 0;
  }
  if (act.piezas.length) lineas.push(act);
  return lineas;
}
function escribir(ctx, lineas, x, y, alto) {
  lineas.forEach((l, i) => l.piezas.forEach((p) => { ctx.font = p.font; ctx.fillStyle = p.color; ctx.fillText(p.s, x + p.x, y + i * alto); }));
}

// ───────── composición ─────────
async function componer(g) {
  if (document.fonts?.ready) await document.fonts.ready;
  const raizCS = getComputedStyle(document.documentElement);
  const v = (k, d) => raizCS.getPropertyValue(k).trim() || d;
  const SLAB = v('--slab', 'Rokkitt, serif'), TXT = v('--txt', 'sans-serif'), MONO = v('--mono', 'monospace');
  const TINTA = v('--tinta', '#15181e'), GRIS = v('--gris', '#646a73'), LINEA = v('--linea', '#d8d3c8'), NARANJA = v('--naranja', '#ee5a24');

  const cab = cabecera(g);
  const nota = notaDe(g);
  const codigos = await cargar('codigos.json').catch(() => null);
  const provisional = codigos?.construccion === 'local';

  // 1. la gráfica tal como se ve
  const o = g.getBoundingClientRect();
  const ops = [];
  recorrer(g, { g, o, alfa: 1, clip: null, fuera: new Set(cab.quitar), ops });
  await Promise.all(ops.filter((p) => p.tipo === 'svg').map((p) => svgImagen(p).catch((err) => console.warn('CHE · SVG sin imagen', err))));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of ops) {
    if (p.tipo === 'svg' && !p.img) continue;
    const q = p.clip ? cortar(p.clip, p) : p;
    if (q.w <= 0 || q.h <= 0) continue;
    x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x + q.w); y1 = Math.max(y1, q.y + q.h);
  }
  if (!Number.isFinite(x0)) throw new Error('gráfica vacía');
  const cuerpo = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };

  // 2. letra: la de la página, ya cargada (y la que falte, se pide antes de dibujar)
  const TAM_T = 24, ALTO_T = 27, TAM_S = 14, ALTO_S = 19, TAM_P = 12, ALTO_P = 17;
  const med = document.createElement('canvas').getContext('2d');
  const fuentes = new Set(ops.filter((p) => p.tipo === 'texto').map((p) => p.font));
  [[cab.titulo, SLAB, TAM_T], [cab.sub, TXT, TAM_S], [nota, TXT, TAM_P]].forEach(([trs, fam, tam]) => {
    if (trs) envolver(med, trs, fam, tam, 1e6, TINTA).forEach((l) => l.piezas.forEach((p) => fuentes.add(p.font)));
  });
  [`600 12px ${TXT}`, `400 12px ${TXT}`, `400 11.5px ${TXT}`, `600 11px ${MONO}`, `700 10px ${MONO}`].forEach((f) => fuentes.add(f));
  await Promise.all([...fuentes].map((f) => document.fonts.load(f, 'Aa0').catch(() => null)));
  await prepararLogo('c');

  // 3. medidas: cabecera (con el logo a la derecha), cuerpo y pie
  const ancho = Math.max(ANCHO_MIN, Math.ceil(cuerpo.w) + 2 * MARGEN);
  const anchoCab = ancho - 2 * MARGEN - LOGO - 20, anchoPie = ancho - 2 * MARGEN;
  const tit = envolver(med, (cab.titulo || []).map((x) => ({ ...x, peso: x.peso || '700' })), SLAB, TAM_T, anchoCab, TINTA);
  const sub = cab.sub ? envolver(med, cab.sub, TXT, TAM_S, anchoCab, GRIS) : [];
  let ante = (cab.ante || '').toUpperCase();
  med.font = `600 11px ${MONO}`;
  if ('letterSpacing' in med) med.letterSpacing = '1.5px';
  while (ante.length > 4 && med.measureText(ante).width > anchoCab) ante = ante.slice(0, -2).trimEnd() + '…';
  if ('letterSpacing' in med) med.letterSpacing = '0px';
  const altoAnte = ante ? 20 : 0;
  const altoCab = Math.max(LOGO, altoAnte + tit.length * ALTO_T + (sub.length ? 6 + sub.length * ALTO_S : 0));
  const fuente = envolver(med, [{ s: t('Fuente: ', 'Source: '), peso: '600', estilo: 'normal' }, { s: FUENTE_CHE, peso: '400', estilo: 'normal' }], TXT, TAM_P, anchoPie, TINTA);
  const notaL = nota ? envolver(med, nota, TXT, TAM_P, anchoPie, GRIS) : [];
  const aviso = t('Cifras de trabajo, todavía sin revisar ni publicar: no citar ni redistribuir.', 'Working figures, not yet reviewed or published: do not cite or redistribute.');
  med.font = `700 10px ${MONO}`;
  const anchoSello = med.measureText('PROVISIONAL').width + 14;
  const avisoL = provisional ? envolver(med, [{ s: aviso, peso: '400', estilo: 'normal' }], TXT, 11.5, anchoPie - anchoSello - 10, GRIS) : [];
  const yCuerpo = MARGEN + altoCab + 16;
  const yPie = yCuerpo + cuerpo.h + 16;
  const altoPie = 12 + fuente.length * ALTO_P + (notaL.length ? 3 + notaL.length * ALTO_P : 0) + (provisional ? 10 + Math.max(18, avisoL.length * 16) : 0);
  const alto = Math.ceil(yPie + altoPie + MARGEN - 6);

  // 4. dibujo
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(ancho * ESCALA);
  lienzo.height = Math.round(alto * ESCALA);
  const ctx = lienzo.getContext('2d');
  ctx.scale(ESCALA, ESCALA);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, ancho, alto);
  ctx.textBaseline = 'alphabetic';
  // cabecera
  let y = MARGEN;
  if (ante) {
    ctx.font = `600 11px ${MONO}`; ctx.fillStyle = GRIS;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
    ctx.fillText(ante, MARGEN, y + 11);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    y += altoAnte;
  }
  escribir(ctx, tit, MARGEN, y + 20, ALTO_T);
  y += tit.length * ALTO_T;
  if (sub.length) escribir(ctx, sub, MARGEN, y + 6 + 14, ALTO_S);
  dibujarLogo(ctx, ancho - MARGEN - LOGO, MARGEN, LOGO, 'c');
  // cuerpo
  ctx.save();
  ctx.translate(MARGEN + (ancho - 2 * MARGEN - cuerpo.w) / 2 - cuerpo.x, yCuerpo - cuerpo.y);
  ops.forEach((p) => pintar(ctx, p));
  ctx.restore();
  // pie
  ctx.fillStyle = LINEA;
  ctx.fillRect(MARGEN, yPie, anchoPie, 1);
  y = yPie + 12;
  escribir(ctx, fuente, MARGEN, y + 11, ALTO_P);
  y += fuente.length * ALTO_P;
  if (notaL.length) { escribir(ctx, notaL, MARGEN, y + 3 + 11, ALTO_P); y += 3 + notaL.length * ALTO_P; }
  if (provisional) {
    y += 10;
    ctx.strokeStyle = NARANJA; ctx.lineWidth = 1.5;
    ctx.strokeRect(MARGEN + 0.75, y + 0.75, anchoSello - 1.5, 16.5);
    ctx.font = `700 10px ${MONO}`; ctx.fillStyle = NARANJA;
    ctx.fillText('PROVISIONAL', MARGEN + 7, y + 12);
    escribir(ctx, avisoL, MARGEN + anchoSello + 10, y + 12.5, 16);
  }
  const nombre = `che_${sinTildes(`${cab.ante} ${textoDe(cab.titulo)}`).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80) || 'grafica'}.png`;
  return { lienzo, nombre };
}
