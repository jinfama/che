// CHE · ficha de país, sección «análisis». Juan, 2-dic-2026: «en países poner también gráficos de los análisis … y de
// responsabilidad histórica con todos métodos para ver si emite más o menos; y de carbon intensity, Kaya, y explicar en
// total y periodos clave cuándo eficiencia compensa… Tapio; recesiones, paper…; y lo de IDH con emisiones, etc.».
// Seis bloques (el primero, «su lugar en el mundo», CHE-43 B, 3-dic-2026), cada uno con su gráfica y una lectura escrita
// con las cifras del país; los cinco de análisis llevan un enlace a analisis.html con el país y el modo ya elegidos. Las cuentas son las de js/che/analisis.js, copiadas aquí porque esa página arranca sola y no
// se puede importar (si un día pasan a un módulo común, este fichero lo usa sin cambiar nada más). El visor no estima: lee
// data/che/panel y data/che/resp tal como los deja la base. Operaciones de presentación, todas dichas al lector en la nota
// de cada bloque: cocientes de dos series del mismo año, variaciones y tasas entre dos años con cifra, descomposición LMDI,
// elasticidad de Tapio, sumas, repartos y medianas de las caídas, puestos y recuentos. Nada se interpola ni se rellena.
// Rendimiento: los datos se piden solo cuando la sección se acerca a la pantalla, un bloque detrás de otro.
import { cargar, t, fmt, nombre, desRLE, tip } from './comun.js';
import { tamLetra, anchoTexto, ejeAnios } from './graficas.js';
import { COL_DESCR, noAplica, armarListado, piezasFila, estadoTxt, fmtL, cuotaL, uL, lineaDe } from './resp_listado.js';

// ───────── estado ─────────
let turno = 0, obsSec = null;
const ESTADO = { est: false };            // «señalar lo estimado», apagado al abrir (como en series y análisis)
const REDIBUJA = new Set();               // bloques dibujados: se redibujan al cambiar «señalar lo estimado»
const VENT = {};                          // ventanas flotantes de la sección, por clave (data-v)

// ───────── paneles de la base (mismas reglas que js/che/analisis.js) ─────────
const EST = 1, PARC = 2, MAL = 4, COTA = 8, COTAX = 16, COT = COTA | COTAX, NUL = [null, 0], SINP = [null, PARC], SINM = [null, MAL];
// COB: un agregado de la base que ese año cubre menos del 80 % de su población (se dibuja a puntos y apagado)
const COB = 32;
const nada = (e) => (e & PARC ? SINP : e & MAL ? SINM : NUL);
// cota (como en análisis): un total de energía al que le falta algún combustible (la base aún no tiene su cifra, ni un
// cero) es una cota mínima (COTA); dividir por él da una cota máxima (COTAX). En Kaya y Tapio una cota deformaría el
// reparto: sinCota la quita (marca PARC) y el periodo pasa a tres factores, con el CO2 por unidad de PIB
const inv = (e) => (e & ~COT) | (e & COTA ? COTAX : 0) | (e & COTAX ? COTA : 0);
const sinCota = (r) => (r[0] != null && r[1] & COT ? SINP : r);
const COTA_TXT = {
  min: t('cota mínima: algún combustible aún no tiene cifra en la base', 'lower bound: some fuel has no figure yet in the dataset'),
  max: t('cota máxima: dividido por una energía a la que le falta algún combustible', 'upper bound: divided by an energy total that lacks some fuel'),
};
const PP = {}, PPcarga = {};
function panel(sid) {
  PPcarga[sid] ||= cargar(`panel/${sid}.json`).then((p) => {
    PP[sid] = { p, idx: new Map(p.iso.map((i, k) => [i, k])), fl: p.f.map((r) => desRLE(r, p.y1 - p.y0 + 1)), parcial: sid.startsWith('ene_total_') };
  }).catch(() => { PP[sid] = null; });
  return PPcarga[sid];
}
const paneles = (l) => Promise.all([...new Set(l)].map(panel));
// [valor, banderas]: bandera 1 de la base = estimado; en los totales de energía, bandera 1 = total parcial, que es una
// cota mínima (sale [v, COTA]: se dibuja punteado y marcado)
function val(sid, iso, y) {
  const q = PP[sid]; if (!q) return NUL;
  const k = q.idx.get(iso); if (k == null) return NUL;
  const j = y - q.p.y0; if (j < 0 || j >= q.p.v[k].length) return NUL;
  const v = q.p.v[k][j]; if (v == null) return NUL;
  if (q.fl[k][j] === 1) return q.parcial ? [v, COTA] : [v, EST];
  return [v, 0];
}
function crudo(sid, iso, y) { const q = PP[sid], k = q?.idx.get(iso); if (k == null) return null; const j = y - q.p.y0; return j >= 0 && j < q.p.v[k].length ? q.p.v[k][j] : null; }
// consumo mal condicionado: negativo o menor del 2 % de la producción del país ese año → no sirve de denominador
const consFragil = (i, y, b) => { if (!(b > 0)) return true; const p = crudo('ene_total_prod', i, y); return p != null && b < 0.02 * p; };
const serie = (sid) => (i, y) => val(sid, i, y);
// por habitante (÷ población de la base del mismo año) y por unidad de PIB (por habitante ÷ PIB por habitante)
const porHab = (sid) => (i, y) => { const [a, ea] = val(sid, i, y); if (a == null) return nada(ea); const [p, ep] = val('pob', i, y); return p > 0 ? [a * 1e6 / p, ea | ep] : nada(ep); };
const porPib = (sid) => { const ph = porHab(sid); return (i, y) => { const [a, ea] = ph(i, y); if (a == null) return nada(ea); const [b, eb] = val('pib_pc', i, y); return b > 0 ? [a / b * 1e3, ea | eb] : nada(eb); }; };
const porEnergia = (sid) => (i, y) => { const [a, ea] = val(sid, i, y); if (a == null) return nada(ea); const [b, eb] = val('ene_total_cons', i, y); if (b == null) return nada(eb); if (consFragil(i, y, b)) return SINM; return b > 0 ? [a / b * 1e3, ea | inv(eb)] : NUL; };

// ───────── utilidades de dibujo ─────────
const MAS = '#a0572f', MENOS = '#2d6ab0';
// cuotas: más decimales cuanto más pequeñas, para que una cuota mínima no salga «0 %»
const pc = (v, d) => (v == null || !Number.isFinite(v) ? '—' : `${fmt(v, d ?? (Math.abs(v) >= 10 ? 1 : Math.abs(v) >= 0.1 ? 2 : Math.abs(v) >= 0.001 ? 3 : 4))} %`);
const conSigno = (v, d) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v), d)}`);
const marcaTxt = (e) => (e & EST ? ` <span class="t-est">${t('con cifra estimada', 'with an estimated figure')}</span>` : '')
  + (e & COTA ? ` <span class="t-parcial">${COTA_TXT.min}</span>` : '') + (e & COTAX ? ` <span class="t-parcial">${COTA_TXT.max}</span>` : '')
  + (e & COB ? ` <span class="t-parcial">${t('el agregado cubre menos del 80 % de su población', 'the aggregate covers less than 80 % of its population')}</span>` : '');
// tramos de años con cota de una serie [{y, v, e}], en texto: «1850–1912, 2024»
function tramosCota(f) {
  const out = [];
  f.forEach((d) => { if (d.v == null || !(d.e & COT)) return; const u = out[out.length - 1]; if (u && u[1] === d.y - 1) u[1] = d.y; else out.push([d.y, d.y]); });
  return out.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(', ');
}
const lista = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${t('y', 'and')} ${xs.at(-1)}`);
const mayus = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const nTicks = (H, fs) => Math.max(2, Math.min(6, Math.floor((H - fs.eje * 3.2 - 18) / (fs.eje * 2.4))));
let nTrama = 0;
function tramas(svg) {
  const id = `pa${++nTrama}`, defs = svg.append('defs');
  defs.append('pattern').attr('id', `${id}e`).attr('width', 6).attr('height', 6).attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', 'rotate(45)')
    .append('rect').attr('width', 1.7).attr('height', 6).attr('fill', '#fff').attr('opacity', 0.85);
  // CO2 por unidad de PIB: la energía por PIB (verde) y el carbono de la energía (amarillo) juntos
  const r = defs.append('pattern').attr('id', `${id}r`).attr('width', 8).attr('height', 8).attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', 'rotate(45)');
  r.append('rect').attr('width', 8).attr('height', 8).attr('fill', '#6f8f3a');
  r.append('rect').attr('width', 4).attr('height', 8).attr('fill', '#e3a92f');
  return { est: `url(#${id}e)`, rayas: `url(#${id}r)`, defs, id };
}
function ejeY(svg, y, ticks, m, W, f = (v) => fmt(v)) {
  svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(ticks).tickSize(-(W - m.l - m.r)).tickFormat(''));
  svg.append('g').attr('class', 'eje').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(ticks).tickFormat(f).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
}
// tramos de línea que tocan un año con la bandera pedida (para los trazos blancos de lo estimado)
function tramosCon(f, vis, bit) {
  const out = []; let cur = null;
  for (let i = 0; i < f.length - 1; i++) {
    const a = f[i], b = f[i + 1];
    if (vis(a) && vis(b) && ((a.e | b.e) & bit)) { if (!cur) { cur = [a]; out.push(cur); } cur.push(b); } else cur = null;
  }
  return out;
}
// marcas de un eje logarítmico: 1-2-5 si caben, si no solo potencias de diez
function marcasLog(lo, hi, largo, fe) {
  const dec = Math.max(0.3, Math.log10(hi / lo)), porDec = largo / dec, need = anchoTexto(fmt(hi), fe) + fe * 1.2;
  const mults = porDec > need * 3.4 ? [1, 2, 5] : [1], vals = [];
  const pasoE = porDec > need ? 1 : Math.ceil(need / porDec);
  for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) {
    if (pasoE > 1 && ((e % pasoE) + pasoE) % pasoE) continue;
    mults.forEach((mm) => { const v = +(mm * 10 ** e).toPrecision(6); if (v >= lo * 0.9999 && v <= hi * 1.0001) vals.push(v); });
  }
  return vals.length ? vals : [lo, hi];
}
// dibuja y redibuja al cambiar el ancho
function pintar(cont, fn) {
  cont._pinta = fn; fn();
  if (!cont._ro) {
    let w = cont.clientWidth;
    cont._ro = new ResizeObserver(() => {
      if (!cont.isConnected) { cont._ro.disconnect(); return; }
      if (Math.abs(cont.clientWidth - w) > 20) { w = cont.clientWidth; cont._pinta(); }
    });
    cont._ro.observe(cont);
  }
}
const grafica = (tit, sub, extra = '') => `<div class="grafica"><p class="g-titulo">${tit}</p>${sub ? `<p class="g-sub">${sub}</p>` : ''}${extra}<div class="lienzo"></div></div>`;
const pastillas = (clave, ops, sel) => `<div class="pastillas" data-pa="${clave}">${ops.map(([k, l]) => `<button type="button" data-k="${k}" aria-pressed="${k === sel}">${l}</button>`).join('')}</div>`;
const botonV = (k, txt) => `<button type="button" class="pa-info-txt" data-v="${k}" aria-haspopup="dialog">${txt}</button>`;
const enlace = (href, txt) => `<a class="boton pa-ir" href="${href}">${txt} →</a>`;
const qEst = () => (ESTADO.est ? '&est=1' : '');
const sinCifras = (txt) => `<p class="pa-vacio">${txt}</p>`;

// ───────── gráfica de líneas en el tiempo (con sombra entre dos curvas, si se pide) ─────────
function lineaTiempo(cont, o) {
  cont.innerHTML = '';
  const fs = tamLetra(), W = Math.max(260, cont.clientWidth), H = o.alto || Math.round(Math.max(210, Math.min(300, W * 0.56)));
  const vis = (d) => d != null && d.v != null && Number.isFinite(d.v);
  const dentro = (d) => d.y >= o.a0 && d.y <= o.a1;
  const todos = o.series.flatMap((s) => s.f).filter((d) => vis(d) && dentro(d));
  if (!todos.length) { cont.innerHTML = `<p class="nota">${t('Sin cifras.', 'No figures.')}</p>`; return; }
  const [lo, hi] = d3.extent(todos, (d) => d.v), ny = nTicks(H, fs);
  const y = d3.scaleLinear().domain([Math.min(0, lo), hi > 0 ? hi * 1.05 : 1]).nice(ny);
  const ty = y.ticks(ny), wA = anchoTexto('0000', fs.eje);
  const m = { t: Math.ceil(fs.eje * 1.25 + 8), r: Math.ceil(wA / 2 + 4), b: Math.ceil(fs.eje * 1.3 + 10), l: Math.ceil(Math.max(d3.max(ty, (v) => anchoTexto(fmt(v), fs.eje)) + 12, wA / 2 + 2)) };
  y.range([H - m.b, m.t]);
  const x = d3.scaleLinear([o.a0, o.a1], [m.l, W - m.r]);
  const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
  const tr = tramas(svg);
  ejeY(svg, y, ty, m, W);
  ejeAnios(svg, x, H - m.b, fs.eje);
  if (o.unidad) svg.append('text').attr('class', 'pa-u').attr('x', 0).attr('y', Math.ceil(fs.eje)).text(o.unidad);
  if (o.entre) {
    // sombra entre a y b: marrón donde a va por encima de b, azul donde va por debajo (recortes por encima y por debajo de b)
    const mapB = new Map(o.entre.b.filter((d) => vis(d) && dentro(d)).map((d) => [d.y, d.v]));
    const filas = o.entre.a.filter(dentro).map((d) => ({ y: d.y, a: vis(d) ? d.v : null, b: mapB.get(d.y) ?? null }));
    const def = (r) => r.a != null && r.b != null;
    tr.defs.append('clipPath').attr('id', `${tr.id}s`).append('path').attr('d', d3.area().defined(def).x((r) => x(r.y)).y0(m.t).y1((r) => y(r.b))(filas));
    tr.defs.append('clipPath').attr('id', `${tr.id}i`).append('path').attr('d', d3.area().defined(def).x((r) => x(r.y)).y0(H - m.b).y1((r) => y(r.b))(filas));
    const banda = d3.area().defined(def).x((r) => x(r.y)).y0((r) => y(r.b)).y1((r) => y(r.a));
    svg.append('path').attr('d', banda(filas)).attr('fill', o.entre.mas).attr('opacity', 0.3).attr('clip-path', `url(#${tr.id}s)`);
    svg.append('path').attr('d', banda(filas)).attr('fill', o.entre.menos).attr('opacity', 0.3).attr('clip-path', `url(#${tr.id}i)`);
  }
  if (y.domain()[0] < 0) svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', '#15181e');
  // la línea firme solo donde la cifra no es una cota; los tramos que tocan una cota, punteados del mismo color
  const linea = d3.line().defined((d) => vis(d) && !(d.e & (COT | COB))).x((d) => x(d.y)).y((d) => y(d.v));
  const tramo = d3.line().x((d) => x(d.y)).y((d) => y(d.v));
  o.series.forEach((s) => {
    const f = s.f.filter(dentro), w = s.ancho || 2.4;
    svg.append('path').datum(f).attr('d', linea).attr('fill', 'none').attr('stroke', s.col).attr('stroke-width', w).attr('stroke-dasharray', s.dash || null).attr('stroke-linejoin', 'round');
    tramosCon(f, vis, COT).forEach((q) => svg.append('path').attr('d', tramo(q)).attr('fill', 'none').attr('stroke', s.col).attr('stroke-width', w).attr('stroke-linecap', 'round').attr('stroke-dasharray', `${(w * 0.35).toFixed(1)} ${(w * 1.5).toFixed(1)}`));
    // agregado con poca cobertura de población: a puntos y apagado
    tramosCon(f, vis, COB).forEach((q) => svg.append('path').attr('d', tramo(q)).attr('fill', 'none').attr('stroke', s.col).attr('stroke-width', w * 0.8).attr('opacity', 0.45).attr('stroke-linecap', 'round').attr('stroke-dasharray', `${(w * 0.3).toFixed(1)} ${(w * 1.6).toFixed(1)}`));
    f.forEach((d, i) => { if (vis(d) && !vis(f[i - 1]) && !vis(f[i + 1])) svg.append('circle').attr('cx', x(d.y)).attr('cy', y(d.v)).attr('r', w * 1.2).attr('fill', (ESTADO.est && d.e & EST) || d.e & COT ? '#fff' : s.col).attr('stroke', s.col).attr('stroke-width', w * 0.7); });
    if (ESTADO.est && !s.dash) tramosCon(f, vis, EST).forEach((q) => svg.append('path').attr('d', tramo(q)).attr('fill', 'none').attr('stroke', '#fff').attr('stroke-width', w * 0.5).attr('stroke-dasharray', `${w * 1.7} ${w * 1.7}`));
  });
  // marcas de cambio (o.marcas: {y, v, txt}): un punto con aro blanco sobre la línea y una etiqueta corta si cabe sin pisar la anterior
  if (o.marcas?.length) {
    const fm = Math.max(10.5, fs.eje * 0.92);
    const libre = [-1e9, -1e9];   // dos carriles de etiquetas: sobre el punto y bajo el punto
    o.marcas.filter((q) => q.y >= o.a0 && q.y <= o.a1 && Number.isFinite(q.v)).sort((a, b) => a.y - b.y).forEach((q) => {
      const cx = x(q.y), cy = y(q.v), w = anchoTexto(q.txt, fm), izq = cx + w > W - m.r;
      svg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 3.6).attr('fill', o.marcasCol).attr('stroke', '#fff').attr('stroke-width', 1.5);
      const x0 = izq ? cx - w : cx - 2, car = libre.findIndex((l) => x0 >= l + 4);
      if (car < 0) return;
      libre[car] = x0 + w;
      const abajo = (car === 1) !== (cy - 8 < m.t);
      svg.append('text').attr('x', izq ? cx + 2 : cx - 2).attr('y', abajo ? cy + fm + 5 : cy - 8).attr('text-anchor', izq ? 'end' : 'start').attr('font-size', fm).attr('fill', o.marcasCol)
        .attr('stroke', '#fff').attr('stroke-width', 3).attr('paint-order', 'stroke').attr('font-weight', 600).text(q.txt);
    });
  }
  const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#15181e').style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', Math.max(1, W - m.l - m.r)).attr('height', Math.max(1, H - m.t - m.b)).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const yr = Math.max(o.a0, Math.min(o.a1, Math.round(x.invert(d3.pointer(ev)[0]))));
      regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
      const filas = o.series.map((s) => ({ s, d: s.f.find((q) => q.y === yr) })).filter((r) => vis(r.d));
      tip(`<b>${yr}</b>${filas.map((r) => `<div class="t-proc"><i class="t-cuad" style="background:${r.s.col}"></i>${r.s.nomY ? r.s.nomY(r.d) : r.s.nom}: <span class="t-num">${fmt(r.d.v)}</span> ${o.unidad || ''}${marcaTxt(r.d.e)}</div>`).join('') || `<div class="t-proc">${t('Sin cifra ese año', 'No figure that year')}</div>`}${o.tipExtra ? o.tipExtra(yr) : ''}`, ev);
    })
    .on('mouseleave', () => { regla.style('display', 'none'); tip(null); });
}

// ───────── ventana flotante (como en análisis: los textos largos, fuera de la ficha) ─────────
let dlg = null;
function ventana(titulo, html) {
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.className = 'pa-ventana';
    dlg.setAttribute('aria-labelledby', 'pa-ventana-t');
    document.body.append(dlg);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  }
  dlg.innerHTML = `<header class="pa-ventana-cab"><h2 id="pa-ventana-t">${titulo}</h2><button type="button" class="pa-ventana-x" aria-label="${t('Cerrar', 'Close')}">×</button></header><div class="pa-ventana-cuerpo">${html}</div>`;
  dlg.querySelector('.pa-ventana-x').addEventListener('click', () => dlg.close());
  tip(null);
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('.pa-ventana-cuerpo').scrollTop = 0;
}
VENT.est = () => ventana(t('Lo estimado', 'Estimated figures'), `<p>${t('Cada cifra de la base es de fuente o estimada (por CHE o por la base de la que se toma). Al abrir, todo se dibuja igual.', 'Every figure in the dataset is either sourced or estimated (by CHE or by the source dataset). By default, everything is drawn the same way.')}</p>`
  + `<p>${t('Con <b>señalar lo estimado</b>, lo que tiene alguna cifra estimada se ve distinto: trazos blancos en las líneas, rayado en las barras y puntos huecos. El PIB total y el IDH (CHE) la base los marca enteros como estimados, así que con ellos todo sale señalado.', 'With <b>mark estimated figures</b>, anything with an estimated figure looks different: white dashes on lines, hatching on bars and hollow points. The dataset flags total GDP and HDI (CHE) as estimates throughout, so with them everything is marked.')}</p>`
  + `<p>${t('Las cifras de responsabilidad no traen esa marca año a año: cómo trata cada medida los años sin cifra se explica en «¿Qué mide cada medida?».', 'Responsibility figures carry no year-by-year flag: how each measure treats years without a figure is explained in «What does each measure measure?».')}</p>`
  + `<p>${t('Los años sin cifra siguen sin cifra: el visor no rellena ni interpola.', 'Years without a figure stay without one: the viewer never fills or interpolates.')}</p>`);

// ═════════ 0 · su lugar en el mundo: por habitante frente al mundo, su continente, su región y su grupo de renta ═════════
// Juan, CHE-43 B, 3-dic-2026: «que el país [salga] con gráfica en comparación a región, grupos de renta y sobre todo el
// promedio global … qué posición ocupan en el mundo». Los agregados son de la base de emisiones (data/che/agregados/,
// copiados sin sumar nada). Cuentas del visor, dichas en la nota: la cifra por habitante del país (÷ la población de la base
// del mismo año), el cociente país ÷ agregado del mismo año y el puesto: los países de la base con cifra y población ese año,
// ordenados de mayor a menor cifra por habitante (en la energía, sin los que tienen solo una cota mínima).
const AGV = {
  co2_fosil: { sid: 'co2_fosil', corto: t('CO2 fósil', 'fossil CO2'), u: 't CO2' },
  co2_fosil_suelo: { sid: 'blq_co2_total', corto: t('CO2 fósil y de usos del suelo', 'fossil and land-use CO2'), u: 't CO2' },
  gei_co2e: { sid: 'co2e_total', corto: t('todos los gases (CO2e)', 'all gases (CO2e)'), u: 't CO2e' },
  energia_fosil: { sid: 'ene_total_cons', corto: t('energía fósil', 'fossil energy'), u: 'GJ' },
};
const AG_COL = { pais: '#ee5a24', mundo: '#15181e', region_continente: '#2d6ab0', region_banco_mundial: '#6f8f3a', grupo_renta: '#8c7aa8', grupo_renta_de_cada_anio: '#8c7aa8' };
// «?renta=anio» abre la ficha con el grupo de renta de cada año (se lee al cargar el módulo: pais.js reescribe la dirección después)
const RENTA_URL = new URLSearchParams(location.search).get('renta');
// etiqueta corta de cada grupo de renta (en las marcas de cambio de la gráfica)
const RENTA_CORTO = { 'Low income': t('bajo', 'low'), 'Lower middle income': t('medio bajo', 'lower-mid'), 'Upper middle income': t('medio alto', 'upper-mid'), 'High income': t('alto', 'high'), Unclassified: t('sin clasificar', 'unclassified') };
// tramos de años seguidos con el mismo grupo: [{i, a, b}] (i = índice del grupo; −1, el país no tiene fila ese año)
function tramosGrupo(g, y0, a, b) {
  const out = [];
  for (let y = Math.max(a, y0); y <= Math.min(b, y0 + g.length - 1); y++) {
    const i = g[y - y0], u = out[out.length - 1];
    if (i < 0) continue;
    if (u && u.i === i && u.b === y - 1) u.b = y; else out.push({ i, a: y, b: y });
  }
  return out;
}
const rangoAnios = (a, b) => (a === b ? `${a}` : `${a}–${b}`);
const AG = {};
const agCargar = (k) => (AG[k] ||= cargar(`agregados/${k}.json`).catch(() => null));
// los grandes bloques de GEI (blq_*) llevan su propia bandera: todo lo que no es 0 (publicado) cuenta como estimado
function valAg(sid, iso, y) {
  if (!sid.startsWith('blq_')) return val(sid, iso, y);
  const q = PP[sid], k = q?.idx.get(iso); if (k == null) return NUL;
  const j = y - q.p.y0; if (j < 0 || j >= q.p.v[k].length || q.p.v[k][j] == null) return NUL;
  return [q.p.v[k][j], q.fl[k][j] > 0 ? EST : 0];
}
const porHabAg = (sid) => (i, y) => { const [a, ea] = valAg(sid, i, y); if (a == null) return nada(ea); const [p, ep] = val('pob', i, y); return p > 0 ? [a * 1e6 / p, ea | ep] : nada(ep); };
// tramos de años con una bandera, en texto: «1800–1889, 1915»
function tramosBit(f, bit) {
  const out = [];
  f.forEach((d) => { if (d.v == null || !(d.e & bit)) return; const u = out[out.length - 1]; if (u && u[1] === d.y - 1) u[1] = d.y; else out.push([d.y, d.y]); });
  return out.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(', ');
}
// el puesto del país cada año: orden de mayor a menor de la cifra por habitante de los países de la base con cifra y población
function puestos(fx, isos, iso, a0, a1) {
  const out = [];
  for (let y = a0; y <= a1; y++) {
    const vs = [];
    let mio = null;
    for (const i of isos) {
      const [v, e] = fx(i, y);
      if (v == null || !Number.isFinite(v) || e & COT) continue;
      vs.push(v);
      if (i === iso) mio = v;
    }
    if (mio == null) { out.push({ y, r: null, M: vs.length }); continue; }
    out.push({ y, r: 1 + vs.filter((v) => v > mio).length, M: vs.length });
  }
  return out;
}
function graficaPuesto(cont, filas, a0, a1, N) {
  cont.innerHTML = '';
  const fs = tamLetra(), W = Math.max(260, cont.clientWidth), H = 230;
  const conR = filas.filter((d) => d.r != null);
  if (!conR.length) { cont.innerHTML = `<p class="nota">${t('Sin puesto.', 'No rank.')}</p>`; return; }
  const maxM = d3.max(filas, (d) => d.M) || 1;
  const y = d3.scaleLinear().domain([1, maxM]);
  const ty = [...new Set([1, ...y.ticks(nTicks(H, fs)).filter((v) => v > Math.max(1, maxM * 0.06) && v < maxM * 0.92), maxM])].sort((a, b) => a - b);
  const wA = anchoTexto('0000', fs.eje);
  const m = { t: Math.ceil(fs.eje * 1.25 + 8), r: Math.ceil(wA / 2 + 4), b: Math.ceil(fs.eje * 1.3 + 10), l: Math.ceil(Math.max(d3.max(ty, (v) => anchoTexto(fmt(v), fs.eje)) + 12, wA / 2 + 2)) };
  y.range([m.t, H - m.b]);
  const x = d3.scaleLinear([a0, a1], [m.l, W - m.r]);
  const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
  ejeY(svg, y, ty, m, W, (v) => fmt(v, 0));
  ejeAnios(svg, x, H - m.b, fs.eje);
  svg.append('text').attr('class', 'pa-u').attr('x', 0).attr('y', Math.ceil(fs.eje)).text(t('puesto (1 = el que más emite por habitante)', 'rank (1 = highest per person)'));
  // el último puesto de cada año (cuántos países hay en el orden), en gris
  svg.append('path').datum(filas).attr('d', d3.line().defined((d) => d.M > 0).x((d) => x(d.y)).y((d) => y(d.M))).attr('fill', 'none').attr('stroke', '#b5b0a5').attr('stroke-width', 1.2).attr('stroke-dasharray', '4 3');
  svg.append('path').datum(filas).attr('d', d3.line().defined((d) => d.r != null).x((d) => x(d.y)).y((d) => y(d.r))).attr('fill', 'none').attr('stroke', AG_COL.pais).attr('stroke-width', 2.4).attr('stroke-linejoin', 'round');
  filas.forEach((d, i) => { if (d.r != null && filas[i - 1]?.r == null && filas[i + 1]?.r == null) svg.append('circle').attr('cx', x(d.y)).attr('cy', y(d.r)).attr('r', 2.6).attr('fill', AG_COL.pais); });
  const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#15181e').style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', Math.max(1, W - m.l - m.r)).attr('height', Math.max(1, H - m.t - m.b)).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const yr = Math.max(a0, Math.min(a1, Math.round(x.invert(d3.pointer(ev)[0])))), d = filas.find((q) => q.y === yr);
      regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
      tip(`<b>${yr}</b><div class="t-proc">${d?.r != null ? t(`${N}: puesto <span class="t-num">${d.r}</span> de <span class="t-num">${d.M}</span>`, `${N}: rank <span class="t-num">${d.r}</span> of <span class="t-num">${d.M}</span>`) : t('Sin puesto ese año', 'No rank that year')}</div>`, ev);
    })
    .on('mouseleave', () => { regla.style('display', 'none'); tip(null); });
}
async function bloqueMundo(caja, ctx) {
  const N = ctx.nom, iso = ctx.iso;
  const meta = await agCargar('meta');
  if (!ctx.vivo()) return;
  const mio = meta?.miembros?.[iso];
  if (!meta || !mio) { caja.innerHTML = sinCifras(t(`${N} no está en los agregados de la base (mundo, regiones y grupos de renta).`, `${N} is not in the dataset's aggregates (world, regions and income groups).`)); return; }
  let vk = 'co2_fosil';
  const nomBase = (k) => { const a = meta.agregados[k]; return a ? t(a.es, a.en) : k.split('|')[1]; };
  // si el continente y la región del Banco Mundial se llaman igual (América del Norte), se dice cuál es cuál
  const TIPO_CORTO = { region_continente: t('continente', 'continent'), region_banco_mundial: t('región del Banco Mundial', 'World Bank region') };
  const nombres = mio.slice(0, 3).map(nomBase);
  const nomAg0 = (k) => { const n = nomBase(k), tp = TIPO_CORTO[k.split('|')[0]]; return tp && nombres.filter((x) => x === n).length > 1 ? `${n} (${tp})` : n; };
  const nomAg = nomAg0;
  // grupo de renta: el de hoy (clasificación de hoy del Banco Mundial, aplicada a todos los años) o el de cada año (histórica, desde 1987)
  const RA = meta.renta_anual, gAnual = RA?.g?.[iso] || null;
  let rk = gAnual && RENTA_URL === 'anio' ? 'anio' : 'hoy';
  const RK_NOTA = { hoy: t('Clasificación de hoy del Banco Mundial, aplicada a todos los años.', 'Today\'s World Bank classification, applied to all years.'), anio: t('Clasificación histórica del Banco Mundial: el grupo que tenía el país cada año; empieza en 1987.', 'World Bank historical classification: the group the country had in each year; it starts in 1987.') };
  const ctlRenta = gAnual ? `<div class="controles"><span class="pa-ctl-t">${t('Grupo de renta', 'Income group')}</span>${pastillas('rk', [['hoy', t('el de hoy', 'today\'s')], ['anio', t('el de cada año (desde 1987)', 'that of each year (from 1987)')]], rk)}<span class="nota pa-rk-nota">${RK_NOTA[rk]}</span></div>` : '';
  caja.innerHTML = `<div class="controles"><span class="pa-ctl-t">${t('Qué cifra', 'Which figure')}</span>${pastillas('agv', Object.entries(AGV).map(([k, a]) => [k, a.corto]), vk)}</div>${ctlRenta}<div class="pa-zona"></div>`;
  const zona = caja.querySelector('.pa-zona');
  let dibujo = null;
  const isos = Object.keys(meta.miembros);
  const montar = async () => {
    const V = AGV[vk], Mv = meta.variables[vk];
    const [A] = await Promise.all([agCargar(vk), paneles([V.sid, 'pob'])]);
    if (!ctx.vivo()) return;
    if (!A) { zona.innerHTML = sinCifras(t('Sin agregados para esta cifra.', 'No aggregates for this figure.')); dibujo = null; return; }
    const fx = porHabAg(V.sid);
    const anios = d3.range(A.y0, Math.min(2024, A.y1) + 1);
    const fPais = anios.map((y) => { const [v, e] = fx(iso, y); return { y, v, e }; });
    const conV = fPais.filter((d) => d.v != null);
    if (!conV.length) { zona.innerHTML = sinCifras(t(`Sin cifra por habitante de ${V.corto} para ${N}.`, `No per-person figure of ${V.corto} for ${N}.`)); dibujo = null; return; }
    const a0 = conV[0].y, a1 = conV.at(-1).y;
    const umbral = meta.umbral_cobertura ?? 80;
    // agregados del país: el mundo, su continente, su región del Banco Mundial y su grupo de renta (claves «tipo|agregado»)
    const claves = ['mundo|World', mio[0], mio[1], ...(rk === 'hoy' ? [mio[2]] : [])];
    const punto = (j, y) => { const q = y - A.y0, v = A.ph[j][q] ?? null, c = A.cob[j][q]; return { y, v, e: v != null && (c == null || c < umbral) ? COB : 0, cob: c, n: A.n[j][q], N: A.N[j] }; };
    const serieAg = (k) => {
      const j = A.agr.indexOf(k); if (j < 0) return null;
      return anios.map((y) => punto(j, y));
    };
    const ags = claves.map((k) => ({ k, tipo: k.split('|')[0], f: serieAg(k) })).filter((a) => a.f);
    // el grupo de renta de hoy se declara como tal en la leyenda; el de cada año sigue al país: cada año, la media del grupo que
    // tenía ese año (antes de 1987 no hay clasificación y no se dibuja nada; tampoco los años sin grupo)
    const gHoy = ags.find((a) => a.tipo === 'grupo_renta');
    if (gHoy) gHoy.nom = `${nomAg(gHoy.k)} (${t('grupo de hoy', 'today\'s group')})`;
    let fRenta = null;
    if (rk === 'anio') {
      const ji = RA.grupos.map((k) => A.agr.indexOf(k));
      fRenta = anios.map((y) => {
        const i = y >= RA.y0 && y <= RA.y1 ? gAnual[y - RA.y0] : -1, k = i >= 0 ? RA.grupos[i] : null;
        return i < 0 || k.endsWith('|Unclassified') || ji[i] < 0 ? { y, v: null, e: 0, k } : { ...punto(ji[i], y), k };
      });
      ags.push({ k: 'grupo_renta_de_cada_anio', tipo: 'grupo_renta_de_cada_anio', f: fRenta, nom: t('su grupo de renta de cada año', 'its income group of each year') });
    }
    const nomA = (a) => a.nom || nomAg(a.k);
    // cortes por error conocido de la energía (agregados/<variable>.json > avisos): los de los agregados que se dibujan
    const avAg = (A.avisos || []).filter((x) => claves.includes(x.agr) || (rk === 'anio' && x.agr.startsWith('grupo_renta_de_cada_anio|')));
    const series = [
      ...ags.map((a) => ({ nom: nomA(a), col: AG_COL[a.tipo], f: a.f, ancho: a.tipo === 'mundo' ? 2.2 : 1.7, nomY: a.tipo === 'grupo_renta_de_cada_anio' ? (d) => `${nomA(a)} (${(d.k ? nomBase(d.k) : '').toLowerCase()})` : null })),
      { nom: N, col: AG_COL.pais, f: fPais, ancho: 2.6 },
    ];
    // marcas de cambio: el primer año con grupo y cada año en que el país cambia de grupo
    const enY0 = (f, y) => f.find((d) => d.y === y);
    const marcas = fRenta ? tramosGrupo(gAnual, RA.y0, a0, a1).map((r) => ({ y: r.a, v: enY0(fRenta, r.a)?.v, txt: RENTA_CORTO[RA.grupos[r.i].split('|')[1]] })) : [];
    const P = puestos(fx, isos, iso, a0, a1);
    // lectura: el último año con las dos cifras (país y mundo, sin cota ni poca cobertura) y el puesto de ese año
    const W0 = ags.find((a) => a.tipo === 'mundo');
    const ok = (d) => d && d.v != null && !(d.e & (COT | COB));
    const yU = [...fPais].reverse().find((d) => ok(d) && ok(W0?.f.find((w) => w.y === d.y)))?.y;
    const veces = (d, w) => (d && w && w.v > 0 ? d.v / w.v : null);
    const enY = (f, y) => f.find((d) => d.y === y);
    let l1 = '', l2 = '';
    if (yU != null) {
      const d = enY(fPais, yU);
      // el puesto se da en el último año en que el orden tiene a casi todos los países (en la energía, los totales que son
      // solo una cota mínima quedan fuera y el último año puede tener pocos): si no es el mismo año, se dice cuál
      const maxM = d3.max(P, (q) => q.M) || 0, pu = [...P].reverse().find((q) => q.r != null && q.M >= 0.8 * maxM);
      const conQ = V.u === 'GJ' ? t('entre los países con los tres combustibles con cifra', 'among countries with figures for all three fuels') : t('entre los países con cifra', 'among countries with a figure');
      const puTxt = !pu ? '' : pu.y === yU ? t(`; <b>puesto ${pu.r} de ${pu.M}</b> ${conQ}`, `; <b>rank ${pu.r} of ${pu.M}</b> ${conQ}`)
        : t(`; en ${pu.y}, <b>puesto ${pu.r} de ${pu.M}</b> ${conQ}`, `; in ${pu.y}, <b>rank ${pu.r} of ${pu.M}</b> ${conQ}`);
      const otros = ags.filter((a) => a.tipo !== 'mundo').map((a) => ({ a, r: veces(d, enY(a.f, yU)), w: enY(a.f, yU) })).filter((o) => o.r != null && !(o.w.e & COB));
      // el grupo de renta, dicho como tal («su grupo de renta de hoy, ingreso alto»; «su grupo de renta de ese año, ingreso medio alto»)
      const nomOtro = (o) => (o.a.tipo === 'grupo_renta_de_cada_anio' ? `${t('su grupo de renta de ese año', 'its income group that year')} (${nomBase(o.w.k).toLowerCase()})`
        : o.a.tipo === 'grupo_renta' ? `${t('su grupo de renta de hoy', 'its income group today')} (${nomAg0(o.a.k).toLowerCase()})` : nomAg0(o.a.k));
      const vM = veces(d, enY(W0.f, yU));
      l1 = t(`En ${yU}, ${N} ${V.u === 'GJ' ? 'consumía' : 'emitía'} ${fmt(d.v)} ${V.u === 'GJ' ? 'GJ de energía fósil' : V.u} por habitante: <b>${fmt(vM, 2)} veces la media mundial</b> (${fmt(enY(W0.f, yU).v)})${otros.length ? `, ${otros.map((o) => `${fmt(o.r, 2)} la de ${nomOtro(o)}`).join(', ')}` : ''}${puTxt}.`,
        `In ${yU}, ${N} ${V.u === 'GJ' ? 'used' : 'emitted'} ${fmt(d.v)} ${V.u === 'GJ' ? 'GJ of fossil energy' : V.u} per person: <b>${fmt(vM, 2)} times the world average</b> (${fmt(enY(W0.f, yU).v)})${otros.length ? `, ${otros.map((o) => `${fmt(o.r, 2)} that of ${nomOtro(o)}`).join(', ')}` : ''}${puTxt}.`);
      const rs = fPais.map((q) => ({ y: q.y, r: ok(q) ? veces(q, enY(W0.f, q.y)) : null })).filter((q) => q.r != null && ok(enY(W0.f, q.y)));
      // el mejor puesto, solo en los años en que la media mundial está bien cubierta (antes, con pocos países, no dice nada)
      // ni en los años en que el orden se queda con pocos países frente a los años anteriores (la energía de 2024)
      const bien = new Set(rs.map((q) => q.y));
      let mAcum = 0;
      const ordenAmplio = new Set(P.filter((q) => { mAcum = Math.max(mAcum, q.M); return q.M >= 0.8 * mAcum; }).map((q) => q.y));
      const mx = d3.greatest(rs, (q) => q.r), best = d3.least(P.filter((q) => q.r != null && bien.has(q.y) && ordenAmplio.has(q.y)), (q) => q.r);
      if (mx && rs.length > 1) l2 = t(`Con la media mundial bien cubierta (desde ${rs[0].y}), su cifra más alta frente a ella fue en ${mx.y}: ${fmt(mx.r, 2)} veces.${best ? ` Su mejor puesto fue el ${best.r} de ${best.M}, en ${best.y}.` : ''}`,
        `With the world average well covered (from ${rs[0].y}), its highest figure against it was in ${mx.y}: ${fmt(mx.r, 2)} times.${best ? ` Its highest rank was ${best.r} of ${best.M}, in ${best.y}.` : ''}`);
    }
    // con el grupo de cada año: en qué años cambió de grupo (clasificación histórica del Banco Mundial, desde 1987), de dónde toma
    // el grupo si su país no existía todavía y por qué no hay línea antes de 1987
    let l3 = '';
    if (rk === 'anio') {
      const rs3 = tramosGrupo(gAnual, RA.y0, a0, a1), gn = (r) => nomBase(RA.grupos[r.i]).toLowerCase();
      const lista = rs3.map((r) => `${gn(r)} (${rangoAnios(r.a, r.b)})`).join(', ');
      if (!rs3.length) l3 = t(`${N} no tiene clasificación histórica de renta entre ${a0} y ${a1}.`, `${N} has no historical income classification between ${a0} and ${a1}.`);
      else if (rs3.length === 1) l3 = t(`Según la clasificación histórica del Banco Mundial, ${N} no cambió de grupo de renta: ${lista}.`, `According to the World Bank historical classification, ${N} did not change income group: ${lista}.`);
      else {
        const cam = rs3.slice(1).map((r) => r.a), camTxt = cam.length > 1 ? `${cam.slice(0, -1).join(', ')} ${t('y', 'and')} ${cam.at(-1)}` : `${cam[0]}`;
        l3 = t(`Según la clasificación histórica del Banco Mundial, ${N} cambió de grupo de renta en ${camTxt}: ${lista}.`, `According to the World Bank historical classification, ${N} changed income group in ${camTxt}: ${lista}.`);
      }
      const ori = (RA.origen?.[iso] || []).filter((r) => r[1] >= a0 && r[0] <= a1);
      if (ori.length) l3 += ' ' + t(ori.map((r) => `${rangoAnios(r[0], r[1])} toma el grupo de ${RA.former[r[2]]?.es} (no tenía clasificación propia)`).join('; ').replace(/^./, (c) => c.toUpperCase()) + '.',
        ori.map((r) => `${rangoAnios(r[0], r[1])} takes the group of ${RA.former[r[2]]?.en} (no classification of its own)`).join('; ').replace(/^./, (c) => c.toUpperCase()) + '.');
    }
    const bajos = ags.map((a) => ({ a, tr: tramosBit(a.f.filter((d) => d.y >= a0 && d.y <= a1), COB) })).filter((o) => o.tr);
    const cotaT = tramosCota(fPais);
    const notaCob = bajos.length ? t(`A puntos y apagado, los años en que el agregado cubre menos del ${umbral} % de su población (la de sus países con población en la base) y su cifra no representa al conjunto: ${bajos.map((o) => `${nomA(o.a)}, ${o.tr}`).join('; ')}. `, `Dotted and faded: years in which the aggregate covers less than ${umbral} % of its population (that of its countries with population in the dataset), so its figure does not represent the whole: ${bajos.map((o) => `${nomA(o.a)}, ${o.tr}`).join('; ')}. `) : '';
    // nota del grupo de renta: de hoy (con las fronteras de hoy en todos los años) o de cada año (empieza en 1987)
    const notaRenta = rk === 'anio'
      ? t(`Grupo de renta de cada año: clasificación histórica del Banco Mundial; cada año el país cuenta en el grupo que tenía ese año. Empieza en 1987: antes no hay clasificación histórica, así que no se dibuja la línea del grupo${a0 < RA.y0 ? ` (${a0}–${RA.y0 - 1})` : ''} ni se rellena con la clasificación de hoy. Los años sin grupo tampoco llevan línea. Cada punto marca el primer año con grupo o un cambio de grupo. Las regiones siguen con la clasificación de hoy. `,
        `Income group of each year: World Bank historical classification; each year the country counts in the group it had that year. It starts in 1987: earlier there is no historical classification, so the group line is not drawn${a0 < RA.y0 ? ` (${a0}–${RA.y0 - 1})` : ''} and is never filled with today's classification. Years without a group have no line either. Each dot marks the first year with a group or a change of group. Regions still use today's classification. `)
      : t('Regiones y grupo de renta del Banco Mundial con la clasificación de hoy aplicada a todos los años, no la histórica (con «el de cada año» se usa la histórica, desde 1987). ', 'World Bank regions and income group use today\'s classification applied to all years, not the historical one (with «that of each year» the historical one is used, from 1987). ');
    const notaCota = cotaT ? t(`Punteado, ${cotaT}: algún combustible del país aún no tiene cifra en la base, así que su energía es solo una cota mínima; esos años no tienen puesto. `, `Dotted, ${cotaT}: some fuel of the country has no figure yet in the dataset, so its energy is only a lower bound; those years have no rank. `) : '';
    const tipos = (k) => (meta.tipos[k.split('|')[0]] ? t(meta.tipos[k.split('|')[0]].es, meta.tipos[k.split('|')[0]].en) : '');
    zona.innerHTML = `<div class="par">${grafica(t(`${mayus(V.corto)} por habitante`, `${mayus(V.corto)} per person`), `${t(`${N} frente al mundo, su continente, su región y su grupo de renta`, `${N} against the world, its continent, its region and its income group`)} · ${Mv ? t(Mv.u_hab, Mv.u_hab.replace('por habitante', 'per person')) : V.u}`,
      `<div class="leyenda">${series.slice().reverse().map((s) => `<span><i style="border-top:${Math.max(2.4, s.ancho)}px solid ${s.col}"></i>${s.nom}</span>`).join('')}</div>`)}`
      + `${grafica(t('Su puesto entre los países, año a año', 'Its rank among countries, year by year'), t('1 = el que más emite por habitante; a trazos grises, el número de países con cifra', '1 = highest per person; grey dashes, the number of countries with a figure'))}</div>`
      + `<div class="pa-leer">${l1 ? `<p>${l1}</p>` : ''}${l2 ? `<p>${l2}</p>` : ''}${l3 ? `<p>${l3}</p>` : ''}</div>`
      + `<p class="nota pa-nota">${t('Agregados de la base de emisiones, copiados tal cual: cada uno es la suma de los países que tienen cifra ese año, y su cifra por habitante, la de esos países entre su población. ', 'Aggregates from the emissions dataset, copied as they are: each is the sum of the countries that have a figure that year, and its per-person figure, that of those countries divided by their population. ')}${notaRenta}${t('Cuentas del visor: la cifra por habitante del país (÷ la población de la base del mismo año), el cociente país ÷ agregado del mismo año y el puesto, que ordena de mayor a menor la cifra por habitante de los países de la base con cifra y población ese año. ', 'Viewer computations: the country\'s per-person figure (÷ the dataset population of the same year), the country ÷ aggregate ratio for the same year, and the rank, which sorts from highest to lowest the per-person figures of the dataset\'s countries with a figure and population that year. ')}${notaCob}${notaCota}</p>`
      + (avAg.length ? `<p class="nota pa-nota"><b>${t('Error conocido de la energía.', 'Known error in the energy data.')}</b> ${[...new Set(avAg.map((x) => t(x.es, x.en)))].join(' ')}</p>` : '')
      + `<p class="pa-pie">${botonV('mundo:como', t('¿De dónde sale cada agregado?', 'Where does each aggregate come from?'))}</p>`;
    const conts = [...zona.querySelectorAll('.lienzo')];
    dibujo = () => {
      pintar(conts[0], () => lineaTiempo(conts[0], { a0, a1, unidad: V.u, series, alto: 230, marcas, marcasCol: AG_COL.grupo_renta_de_cada_anio }));
      pintar(conts[1], () => graficaPuesto(conts[1], P, a0, a1, N));
    };
    dibujo();
    VENT['mundo:como'] = () => ventana(t('Los agregados: mundo, regiones y grupos de renta', 'The aggregates: world, regions and income groups'),
      `<p>${t(`${N} pertenece a:`, `${N} belongs to:`)}</p><ul>${mio.slice(0, 3).map((k) => `<li><b>${nomAg(k)}</b> · ${tipos(k)}</li>`).join('')}</ul>`
      + (gAnual ? `<p>${t('Con «el de cada año», el grupo de renta es el de la clasificación histórica del Banco Mundial, desde 1987.', 'With «that of each year», the income group is that of the World Bank historical classification, from 1987.')}</p>` : '')
      + (Mv ? `<p><b>${t(Mv.es, Mv.en)}</b>: ${t(Mv.linea.es, Mv.linea.en)}</p>` : '')
      + `<ul>${['suma_paises_con_cifra', 'por_habitante_misma_poblacion', 'mundo_de_la_base', 'cobertura', 'frontera_y_renta_de_hoy', 'renta_de_cada_anio', 'antes_de_1987_renta', 'economias_former_renta', 'sin_clasificar'].filter((k) => meta.reglas[k]).map((k) => `<li>${t(meta.reglas[k].es, meta.reglas[k].en)}</li>`).join('')}</ul>`
      + `<p>${t('El puesto lo calcula el visor: cada año ordena de mayor a menor la cifra por habitante (la cifra de la base ÷ la población de la base) de los países de la base que tienen cifra y población ese año; 1 es el que más emite por habitante. En la energía no entran los países con un total que es solo una cota mínima (algún combustible aún sin cifra en la base). Los territorios sin población en la base no tienen puesto.', 'The rank is computed by the viewer: each year it sorts from highest to lowest the per-person figure (the dataset figure ÷ the dataset population) of the dataset\'s countries with a figure and population that year; 1 is the highest per person. In energy, countries whose total is only a lower bound (some fuel still without a figure in the dataset) are left out. Territories without population in the dataset have no rank.')}</p>`
      + `<p>${t(`Cuando un agregado cubre menos del ${umbral} % de su población, su cifra no representa al conjunto: se dibuja a puntos y apagado, y la lectura no lo usa.`, `When an aggregate covers less than ${umbral} % of its population, its figure does not represent the whole: it is drawn dotted and faded, and the reading leaves it out.`)}</p>`);
  };
  caja.querySelector('[data-pa="agv"]').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.dataset.k === vk) return;
    vk = b.dataset.k; caja.querySelectorAll('[data-pa="agv"] button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    montar();
  });
  caja.querySelector('[data-pa="rk"]')?.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.dataset.k === rk) return;
    rk = b.dataset.k; caja.querySelectorAll('[data-pa="rk"] button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    caja.querySelector('.pa-rk-nota').textContent = RK_NOTA[rk];
    montar();
  });
  await montar();
  return () => dibujo && dibujo();
}

// ═════════ 1 · responsabilidad histórica con todas las medidas (como «todos los criterios» de análisis) ═════════
// Las medidas se leen de la tabla de métodos de la base (resp/metodos.json): una medida es una familia y sus columnas de
// variante; un criterio, una medida con unos gases. Mismos nombres, colores y formas que en análisis.
const COL_REGLA = new Set(['metodo_id', 'label_es', 'label_en', 'texto_es', 'texto_en', 'unidad', 'inicio', 'alcance', 'por_habitante', 'huecos', 'familia', 'referencia', 'familia_es', 'familia_en', 'criterio_es', 'criterio_en', ...COL_DESCR]);
const esIdent = (v) => typeof v === 'string' && /^[a-z0-9_.-]{1,48}$/i.test(v);
const gasDe = (fam, alc) => { const al = alc.startsWith(`${fam}_`) ? alc.slice(fam.length + 1) : alc; return al === 'gei_co2e' ? 'gei' : al; };
const GAS_NOM = { co2_fosil: t('CO2 fósil', 'fossil CO2'), co2_fosil_suelo: t('CO2 fósil y de usos del suelo', 'fossil and land-use CO2'), gei: t('todos los gases', 'all gases') };
const GAS_FRASE = { co2_fosil: t('del CO2 fósil', 'of fossil CO2'), co2_fosil_suelo: t('del CO2 fósil y de usos del suelo', 'of fossil and land-use CO2'), gei: t('de todos los gases (CO2e)', 'of all gases (CO2e)') };
const GAS_ORD = ['co2_fosil', 'co2_fosil_suelo', 'gei'];
const GRUPO_ORD = ['emitido', 'tecnologia', 'otras', 'exceso', 'parte_justa'];
const MED_NOM = {
  acumulado: { g: 'emitido', nom: t('emisiones acumuladas', 'cumulative emissions'), ley: t('emisiones acumuladas', 'cumulative emissions'), col: '#15181e' },
  calentamiento: { g: 'emitido', nom: t('calentamiento atribuido', 'attributed warming'), ley: t('calentamiento atribuido', 'attributed warming'), col: '#ee5a24' },
  'tecnologia.central': { g: 'tecnologia', nom: t('ajustado a tecnología: intensidad media del periodo', 'technology-adjusted: average intensity of the period'), ley: t('tecnología: media del periodo', 'technology: period average'), col: '#4f6f26' },
  'tecnologia.anual': { g: 'tecnologia', nom: t('ajustado a tecnología: intensidad de cada año', 'technology-adjusted: intensity of each year'), ley: t('tecnología: de cada año', 'technology: each year'), col: '#9bbb59' },
  'parte_justa.exceso.personas_anio': { g: 'exceso', nom: t('exceso sobre la parte justa: por personas-año', 'excess over the fair share: by person-years'), ley: t('exceso: por personas-año', 'excess: by person-years'), col: '#a0572f', neg: '#2d6ab0' },
  'parte_justa.exceso.anual': { g: 'exceso', nom: t('exceso sobre la parte justa: año a año', 'excess over the fair share: year by year'), ley: t('exceso: año a año', 'excess: year by year'), col: '#d4936a', neg: '#8fbbe8' },
  'parte_justa.parte_justa.personas_anio': { g: 'parte_justa', nom: t('parte justa: por personas-año', 'fair share: by person-years'), ley: t('parte justa: por personas-año', 'fair share: by person-years'), col: '#7d776d' },
  'parte_justa.parte_justa.anual': { g: 'parte_justa', nom: t('parte justa: año a año', 'fair share: year by year'), ley: t('parte justa: año a año', 'fair share: year by year'), col: '#b3ada2' },
  extraccion: { g: 'otras', nom: t('de lo extraído', 'extraction-based'), ley: t('lo extraído (CO2 fósil)', 'extraction (fossil CO2)'), col: '#e3a92f' },
};
const SIMB_FAM = { acumulado: d3.symbolCircle, calentamiento: d3.symbolDiamond, tecnologia: d3.symbolSquare, parte_justa: d3.symbolTriangle, extraccion: d3.symbolCross };
const SIMB_MAS = [d3.symbolStar, d3.symbolWye, d3.symbolCircle, d3.symbolDiamond, d3.symbolSquare];
const COL_MAS = ['#2d6ab0', '#8c7aa8', '#c4421a', '#17345a', '#9a948a', '#e3a92f'];
const simbSvg = (me, col = me.col) => `<svg class="r-simb" viewBox="-8 -8 16 16" aria-hidden="true"><path d="${d3.symbol(me.simb, 64)()}" fill="${col}"/></svg>`;
const PIEZA_REGLA = /^(total|por habitante|per inhabitant|per person|cota mínima|lower bound|huecos estimados|con huecos estimados|estimated gaps|with estimated gaps|desde la primera cifra|from (the )?first figure)$/i;
function nomDerivado(filas) {
  const piezas = (m) => (t(m.label_es, m.label_en) || m.metodo_id).split(' · ').map((s) => s.trim());
  const comunes = piezas(filas[0]).filter((s) => filas.every((m) => piezas(m).includes(s)) && !PIEZA_REGLA.test(s));
  const s = (comunes.length ? comunes : piezas(filas[0]).filter((x) => !PIEZA_REGLA.test(x)).slice(0, 1)).join(' · ');
  return s.replace(/\s+(desde|respecto a|from|against|since)\s+\d{4}\b/gi, '').trim() || filas[0].metodo_id;
}
function medidas(MET) {
  const MEDS = new Map();
  MET.forEach((m) => {
    if (!m.metodo_id || !m.familia) return;
    const extra = Object.keys(m).filter((k) => !COL_REGLA.has(k) && esIdent(m[k])).sort().map((k) => m[k]);
    const mk = [m.familia, ...extra].join('.'), gas = gasDe(m.familia, m.alcance || '');
    if (!MEDS.has(mk)) MEDS.set(mk, { k: mk, fam: m.familia, crits: new Map() });
    const me = MEDS.get(mk);
    if (!me.crits.has(gas)) me.crits.set(gas, []);
    me.crits.get(gas).push(m);
  });
  let nCol = 0, nSim = 0;
  const out = [...MEDS.values()];
  out.forEach((me, i) => {
    const d = MED_NOM[me.k], filas = [...me.crits.values()].flat();
    me.i = i; me.g = d ? d.g : 'otras';
    me.nom = d?.nom || t(filas[0].criterio_es, filas[0].criterio_en) || nomDerivado(filas);
    me.ley = d?.ley || me.nom;
    me.col = d?.col || COL_MAS[nCol++ % COL_MAS.length];
    me.neg = d?.neg || MENOS;
    me.simb = SIMB_FAM[me.fam] || SIMB_MAS[nSim++ % SIMB_MAS.length];
    me.gases = GAS_ORD.filter((g) => me.crits.has(g));
    me.exceso = /exceso|excess/i.test(me.k);
    me.justa = me.g === 'parte_justa';
  });
  return out.sort((a, b) => GRUPO_ORD.indexOf(a.g) - GRUPO_ORD.indexOf(b.g) || a.i - b.i);
}
// el método de una medida con las reglas de análisis al abrir «todos los criterios»: desde 1851, huecos estimados y total
// del país; si la medida no tiene esa regla, la más cercana (cota mínima, luego la primera de la tabla)
function metodoDe(filas, hue = 'huecos_estimados', ini = '1851') {
  const pool = filas.filter((m) => m.por_habitante !== 'hab');
  if (!pool.length) return null;
  const nota = (m) => ((m.huecos ?? null) === hue ? 4 : 0) + (String(m.inicio) === ini ? 2 : 0) + (m.huecos === 'cota_minima' ? 1 : 0);
  return pool.reduce((a, m) => (nota(m) > nota(a) ? m : a));
}
const R = {};
async function resp(mid) {
  if (!(mid in R)) R[mid] = cargar(`resp/${mid}.json`).then((p) => ({ p, idx: new Map(p.iso.map((i, k) => [i, k])) })).catch(() => null);
  return R[mid];
}
const rv = (q, iso, y, k = 'v') => {
  if (!q || !q.p[k]) return null;
  const i = q.idx.get(iso); if (i == null) return null;
  const fila = q.p[k][i], j = y - q.p.y0;
  return fila && j >= 0 && j < fila.length ? fila[j] ?? null : null;
};
// un método en un año para todos los países: la cifra tal cual, su rango, la cuota de la base (con el signo del valor) o,
// si no la trae y el método es un total, la del visor sobre la suma de las cifras positivas; el puesto, por orden de cifra
function cifrasMetodo(q, m, y, indice) {
  const tot = m.por_habitante !== 'hab', base = !!q.p.c, rango = !!(q.p.cb && q.p.ca), filas = [];
  indice.forEach((p) => {
    const v = rv(q, p.iso3, y);
    if (v == null || v === 0 || !Number.isFinite(v)) return;
    filas.push({ iso: p.iso3, v, vb: rv(q, p.iso3, y, 'vb'), va: rv(q, p.iso3, y, 'va'), cb: rv(q, p.iso3, y, 'cb'), ca: rv(q, p.iso3, y, 'ca'), cBase: rv(q, p.iso3, y, 'c') });
  });
  filas.sort((a, b) => b.v - a.v);
  const sPos = d3.sum(filas, (d) => Math.max(0, d.v));
  filas.forEach((d, k) => {
    const sg = (x) => (x == null ? null : d.v < 0 ? -Math.abs(x) : Math.abs(x));
    d.rank = k + 1;
    d.cuota = base ? sg(d.cBase) : rango ? null : tot && sPos > 0 ? 100 * d.v / sPos : null;
    d.cb = sg(d.cb); d.ca = sg(d.ca);
  });
  return { filas, dat: new Map(filas.map((d) => [d.iso, d])), n: filas.length, base, propia: !base && !rango && tot };
}
function cuotaTxt(d, me) {
  if (!d) return '—';
  const cred = me?.exceso && d.v < 0, suf = cred ? ` ${t('de los créditos', 'of credits')}` : '';
  let r = '';
  if (d.cb != null && d.ca != null) { const a = cred ? [Math.abs(d.cb), Math.abs(d.ca)] : [d.cb, d.ca]; r = `${fmt(Math.min(...a), 2)}–${fmt(Math.max(...a), 2)} %`; }
  if (d.cuota != null) return `${pc(cred ? Math.abs(d.cuota) : d.cuota)}${suf}`;
  return r ? `${r}${suf}` : '—';
}
// tramo de ahora del signo de una serie (el exceso) y el tramo de signo contrario que lo precede
function tramoActual(q, iso, y0, y1) {
  const ys = [];
  for (let y = y0; y <= y1; y++) { const v = rv(q, iso, y); if (v != null && v !== 0) ys.push([y, Math.sign(v)]); }
  if (!ys.length) return null;
  const s = ys.at(-1)[1]; let k = ys.length - 1;
  while (k > 0 && ys[k - 1][1] === s) k--;
  let antes = null;
  if (k > 0) { let j = k - 1; const fin = ys[j][0]; while (j > 0 && ys[j - 1][1] === -s) j--; antes = [ys[j][0], fin]; }
  return { s, desde: ys[k][0], primero: ys[0][0], antes };
}

// puntos: la parte del total mundial con cada medida, frente a la banda de la parte justa (lo que le tocaría)
function puntosResp(cont, filas, ref) {
  cont.innerHTML = '';
  const fs = tamLetra(), W = Math.max(260, cont.clientWidth), estrecha = W < 560;
  const conCuota = filas.filter((o) => o.d && (o.d.cuota != null || (o.d.cb != null && o.d.ca != null)));
  if (!conCuota.length) { cont.innerHTML = `<p class="nota">${t('Sin cuota con estas medidas.', 'No share for these measures.')}</p>`; return; }
  const wEtq = estrecha ? 0 : Math.min(W * 0.42, d3.max(conCuota, (o) => anchoTexto(o.me.ley, fs.ley, 'txt', 500)) + fs.ley * 1.7 + 12);
  const fila = Math.round(estrecha ? fs.ley * 3.4 : fs.ley * 2.5);
  // las cifras van en una columna a la derecha, alineadas, para que no pisen la raya ni el punto
  const txtCuota = (d) => (d.cuota != null ? pc(d.cuota) : `${fmt(Math.min(d.cb, d.ca), 2)}–${pc(Math.max(d.cb, d.ca))}`);
  const wCifra = d3.max(conCuota, (o) => anchoTexto(txtCuota(o.d), fs.eje));
  const m = { t: Math.round(fs.eje * 2.4), b: Math.round(fs.eje * 2.4), l: Math.round(wEtq + 8), r: Math.round(wCifra + fs.ley * 1.4) };
  if (estrecha) m.l = 10;
  const H = m.t + m.b + conCuota.length * fila;
  const vals = conCuota.flatMap((o) => [o.d.cuota, o.d.cb, o.d.ca]).concat(ref ? [ref.pj, ref.pja] : []).filter((v) => v != null && Number.isFinite(v));
  const x = d3.scaleLinear().domain([Math.min(0, d3.min(vals)), Math.max(0, d3.max(vals)) * 1.06 || 1]).nice().range([m.l, W - m.r]);
  const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
  const abajo = H - m.b;
  // rejilla y eje de cuotas abajo, con los dos extremos
  const nx = Math.max(2, Math.min(6, Math.floor((W - m.l - m.r) / (fs.eje * 6))));
  const tv = x.ticks(nx);
  svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(0,${abajo})`).call(d3.axisBottom(x).tickValues(tv).tickSize(-(abajo - m.t + 6)).tickFormat(''));
  svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${abajo})`).call(d3.axisBottom(x).tickValues(tv).tickFormat((v) => `${fmt(v)} %`).tickSizeOuter(0));
  // banda de la parte justa: de la cuota por personas-año a la de año a año
  if (ref && ref.pj != null) {
    const a = x(Math.min(ref.pj, ref.pja ?? ref.pj)), b = x(Math.max(ref.pj, ref.pja ?? ref.pj));
    svg.append('rect').attr('x', a - 1.5).attr('y', m.t - 4).attr('width', Math.max(3, b - a + 3)).attr('height', abajo - m.t + 4).attr('fill', '#d9d3c5').attr('opacity', 0.75);
    svg.append('line').attr('x1', x(ref.pj)).attr('x2', x(ref.pj)).attr('y1', m.t - 4).attr('y2', abajo).attr('stroke', '#7d776d').attr('stroke-width', 1.4).attr('stroke-dasharray', '4 3');
    const txt = `${t('lo que le tocaría', 'fair share')}: ${pc(ref.pj)}`, w = anchoTexto(txt, fs.eje, 'txt', 600);
    const cx = Math.max(m.l + w / 2, Math.min(W - w / 2 - 2, x(ref.pj)));
    svg.append('text').attr('class', 'pa-rot pa-gris').attr('x', cx).attr('y', m.t - Math.round(fs.eje * 0.75)).attr('text-anchor', 'middle').text(txt);
  }
  const area = (fs.ley * 0.5) ** 2 * Math.PI;
  conCuota.forEach((o, i) => {
    const y0 = m.t + i * fila, cy = y0 + (estrecha ? fila * 0.66 : fila / 2), d = o.d;
    // rótulo: a la izquierda en pantalla ancha; encima del punto en el teléfono
    if (estrecha) {
      svg.append('path').attr('transform', `translate(${m.l + fs.ley * 0.45},${y0 + fs.ley * 0.8})`).attr('d', d3.symbol(o.me.simb, area * 0.6)()).attr('fill', o.me.col);
      svg.append('text').attr('class', 'pa-rot').attr('x', m.l + fs.ley * 1.2).attr('y', y0 + fs.ley * 0.8).attr('dy', '0.35em').text(o.me.ley);
    } else {
      svg.append('path').attr('transform', `translate(${fs.ley * 0.6},${cy})`).attr('d', d3.symbol(o.me.simb, area * 0.6)()).attr('fill', o.me.col);
      svg.append('text').attr('class', 'pa-rot').attr('x', fs.ley * 1.4).attr('y', cy).attr('dy', '0.35em').text(o.me.ley);
    }
    const pos = d.cuota != null ? [d.cuota] : [d.cb, d.ca];
    const medio = d.cuota != null ? d.cuota : (d.cb + d.ca) / 2;
    if (ref && ref.pj != null) svg.append('line').attr('x1', x(ref.pj)).attr('x2', x(medio)).attr('y1', cy).attr('y2', cy).attr('stroke', medio >= ref.pj ? MAS : MENOS).attr('stroke-width', Math.max(3, fs.eje * 0.38)).attr('opacity', 0.7);
    if (d.cuota == null) svg.append('line').attr('x1', x(d.cb)).attr('x2', x(d.ca)).attr('y1', cy).attr('y2', cy).attr('stroke', o.me.col).attr('stroke-width', Math.max(4, fs.eje * 0.45)).attr('stroke-linecap', 'round');
    pos.forEach((q) => svg.append('path').attr('transform', `translate(${x(q)},${cy})`).attr('d', d3.symbol(o.me.simb, area * (d.cuota != null ? 1.5 : 1))()).attr('fill', o.me.col).attr('stroke', '#fff').attr('stroke-width', 1));
    svg.append('text').attr('class', 'pa-cifra').attr('x', W - 2).attr('y', cy).attr('dy', '0.35em').attr('text-anchor', 'end').attr('fill', d3.lab(o.me.col).l > 58 ? d3.lab(o.me.col).darker(1.1).formatHex() : o.me.col).text(txtCuota(d));
    svg.append('rect').attr('x', 0).attr('y', y0).attr('width', W).attr('height', fila).attr('fill', 'transparent')
      .on('mousemove', (ev) => tip(`<b>${o.me.nom}</b><br><span class="t-num">${fmt(d.v)}</span> ${o.u} · ${t('cuota', 'share')} <span class="t-num">${cuotaTxt(d, o.me)}</span><br>${t('Puesto', 'Rank')} ${d.rank} ${t('de', 'of')} ${o.cf.n}${ref && ref.pj != null && d.cuota != null ? `<br>${conSigno(d.cuota - ref.pj, 2)} ${t('puntos frente a la parte justa', 'points against the fair share')} (${pc(ref.pj)})` : ''}`, ev))
      .on('mouseleave', () => tip(null));
  });
}

// ───── 1b · todas las estimaciones, en compacto (Juan, CHE-36 B, 3-dic-2026) ─────
// La misma lista que la vista «todas las estimaciones» de análisis (js/che/resp_listado.js), para este país: cada estimación
// posible con su cifra, la cuota que da la base y el puesto entre los países con cifra; lo que la base no da, en gris. Se
// carga al abrirla, porque lleva todos los métodos de la base (decenas de ficheros, unos 40 MB): no pesa en cada ficha.
const escA = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
function listaPais(det, LIS, ctx) {
  const cuerpo = det.querySelector('.pa-lista-cuerpo');
  det.addEventListener('toggle', async () => {
    if (!det.open || det.dataset.hecho) return;
    det.dataset.hecho = '1';
    cuerpo.innerHTML = `<p class="cargando">${t('Cargando todas las estimaciones…', 'Loading every estimate…')}</p>`;
    const con = LIS.filas.filter((r) => r.estado === 'da');
    const Q = new Map(await Promise.all(con.map(async (r) => [r.mid, await resp(r.mid)])));
    if (!ctx.vivo()) return;
    // el año: el último que tienen todos los métodos, como mucho 2023 (como en el resto del bloque)
    const Y = Math.min(2023, d3.min([...Q.values()].filter(Boolean), (q) => q.p.y1) ?? 2023);
    const CF = new Map();
    con.forEach((r) => {
      const q = Q.get(r.mid); if (!q || CF.has(r.mid)) return;
      const cf = cifrasMetodo(q, r.m, Y, ctx.indice);
      if (cf.propia) cf.filas.forEach((d) => { d.cuota = null; });   // aquí solo la cuota que da la base
      CF.set(r.mid, cf);
    });
    const est = (r) => (r.estado === 'da' ? (CF.has(r.mid) ? 'da' : 'falta') : r.estado);
    const fila = (r) => {
      const e = est(r), [gas, ...resto] = piezasFila(r);
      const desc = `<td class="pl-est"><b>${r.nom}</b> · ${gas}<small>${resto.join(' · ')}</small></td>`;
      if (e !== 'da') return `<tr class="pl-gris">${desc}<td colspan="3">${estadoTxt(r, e)}</td></tr>`;
      const cf = CF.get(r.mid), d = cf.dat.get(ctx.iso);
      return `<tr title="${escA(lineaDe(r.m))}">${desc}<td class="n">${d ? `${fmtL(d.v)}<small>${uL(r.u, r.m)}</small>` : '—'}</td><td class="n">${d ? cuotaL(d) || '—' : '—'}</td><td class="n">${d ? `${d.rank}<small>${t('de', 'of')} ${cf.n}</small>` : '—'}</td></tr>`;
    };
    let h = '';
    LIS.familias.forEach((F) => {
      h += `<tr class="pl-fam"><th colspan="4">${F.nom}${F.linea ? `<span>${F.linea}</span>` : ''}</th></tr>`;
      let s = -1;
      F.filas.forEach((r) => { if (F.subs.length && r.sub !== s) { s = r.sub; h += `<tr class="pl-sub"><td colspan="4">${F.subs[s]}</td></tr>`; } h += fila(r); });
    });
    const nDa = LIS.filas.filter((r) => est(r) === 'da').length, hayCred = LIS.filas.some((r) => r.credito && est(r) === 'da');
    const href = `analisis.html?am=responsabilidad&rvis=listado&a=${Y}&p=${ctx.iso}${qEst()}`;
    cuerpo.innerHTML = `<p class="pa-lista-y">${t(`${ctx.nom} en ${Y}: la base da ${nDa} de las ${LIS.filas.length} estimaciones posibles.`, `${ctx.nom} in ${Y}: the dataset gives ${nDa} of the ${LIS.filas.length} possible estimates.`)}</p>`
      + `<div class="pa-lista-caja"><table class="che pa-t pa-lista-t"><thead><tr><th>${t('Estimación', 'Estimate')}</th><th>${t('Cifra', 'Figure')}</th><th>${t('Cuota', 'Share')}</th><th>${t('Puesto', 'Rank')}</th></tr></thead><tbody>${h}</tbody></table></div>`
      + `<p class="nota pa-nota">${t('Cifras de la base, tal cual (versión provisional), en la unidad de cada fila y en fronteras de hoy. Cuota: la del total mundial que da la base; por habitante no hay cuota. ', 'Dataset figures as published (provisional version), in each row\'s unit and present-day borders. Share: of the world total, as given by the dataset; per person there is no share. ')}`
      + (hayCred ? t('En el exceso, la cuota es sobre la suma de los excesos del mismo signo; un crédito (exceso negativo) lleva signo negativo. ', 'For the excess, the share is of the sum of excesses of the same sign; a credit (negative excess) carries a negative sign. ') : '')
      + t('Puesto: lo calcula el visor, ordenando de mayor a menor las cifras de la base entre los países con cifra ese año. En gris, lo que la base aún no da: el visor no lo calcula.', 'Rank: computed by the viewer, sorting the dataset figures from highest to lowest among countries with a figure that year. Greyed out: what the dataset does not give yet; the viewer does not compute it.')
      + `</p><p class="pa-pie">${enlace(href, t('Todas las estimaciones en análisis, con otros países', 'Every estimate in analysis, with other countries'))}</p>`;
  });
}

async function bloqueResp(caja, ctx) {
  // las filas que la base marca «no aplica» no tienen cifras: solo salen, en gris y con su motivo, en «todas las estimaciones»
  const MET_TODO = await cargar('resp/metodos.json').catch(() => null);
  if (!ctx.vivo()) return;
  if (!MET_TODO) { caja.innerHTML = sinCifras(t('No se pudo leer la tabla de métodos.', 'The method table could not be read.')); return; }
  const MET = MET_TODO.filter((m) => !noAplica(m));
  const MEDS = medidas(MET), N = ctx.nom, LIS = armarListado(MET_TODO, COL_REGLA);
  const nDaL = LIS.filas.filter((r) => r.estado === 'da').length;
  let gas = 'co2_fosil';
  caja.innerHTML = `<div class="controles"><span class="pa-ctl-t">${t('Qué gases', 'Which gases')}</span>${pastillas('gas', GAS_ORD.map((g) => [g, GAS_NOM[g]]), gas)}</div><div class="pa-zona"></div>`
    + `<details class="pa-lista"><summary><span>${t('Todas las estimaciones', 'Every estimate')}</span><small>${t(`${LIS.filas.length} posibles, ${nDaL} con cifras de la base: cada criterio con sus gases, su año de partida, total o por habitante y su regla de años sin cifra`, `${LIS.filas.length} possible, ${nDaL} with dataset figures: each criterion with its gases, starting year, total or per person, and its rule for years without a figure`)}</small></summary><div class="pa-lista-cuerpo"></div></details>`;
  listaPais(caja.querySelector('.pa-lista'), LIS, ctx);
  const zona = caja.querySelector('.pa-zona');
  let dibujo = null;
  const montar = async () => {
    zona.innerHTML = `<p class="cargando">${t('Cargando…', 'Loading…')}</p>`;
    const elegidas = MEDS.map((me) => {
      const filas = me.crits.get(gas) || (!me.gases.length ? [...me.crits.values()][0] : null), m = filas && metodoDe(filas);
      return m ? { me, m, mid: m.metodo_id, u: m.unidad || '' } : null;
    }).filter(Boolean);
    await Promise.all(elegidas.map(async (o) => { o.q = await resp(o.mid); }));
    if (!ctx.vivo()) return;
    const ok = elegidas.filter((o) => o.q);
    if (!ok.length) { zona.innerHTML = sinCifras(t('Sin cifras de responsabilidad para este territorio.', 'No responsibility figures for this territory.')); return; }
    // el año: el último que tienen todos los métodos, como mucho 2023 (el último de la página de análisis)
    const Y = Math.min(2023, d3.min(ok, (o) => o.q.p.y1));
    ok.forEach((o) => { o.cf = cifrasMetodo(o.q, o.m, Y, ctx.indice); o.d = o.cf.dat.get(ctx.iso) || null; });
    const de = (k) => ok.find((o) => o.me.k === k) || null;
    const ac = de('acumulado'), ex1 = de('parte_justa.exceso.personas_anio'), ex2 = de('parte_justa.exceso.anual'), pj1 = de('parte_justa.parte_justa.personas_anio'), pj2 = de('parte_justa.parte_justa.anual');
    if (!ac?.d && !ok.some((o) => o.d)) { zona.innerHTML = sinCifras(t(`Sin cifras de responsabilidad para ${N} en ${Y}.`, `No responsibility figures for ${N} in ${Y}.`)); return; }
    const u = ac?.u || ok[0].u, ini = String(ac?.m.inicio || 1851);
    // veredicto: el exceso sobre la parte justa con los dos repartos de la base (la parte justa + el exceso = lo emitido)
    const lin = (ex, pj, como) => {
      if (!ex?.d || !pj?.d || !(pj.d.v > 0)) return null;
      const p = 100 * ex.d.v / pj.d.v, cl = ex.d.v >= 0 ? 'mas' : 'menos';
      return { s: Math.sign(ex.d.v), html: `${como}, <span class="${cl}">${ex.d.v >= 0 ? t('exceso de', 'excess of') : t('crédito de', 'credit of')} ${fmt(Math.abs(ex.d.v))} ${u}</span> (${fmt(Math.abs(p), Math.abs(p) < 10 ? 1 : 0)} % ${ex.d.v >= 0 ? t('por encima de su parte justa', 'above its fair share') : t('por debajo de su parte justa', 'below its fair share')})` };
    };
    const l1 = lin(ex1, pj1, t('por personas-año', 'by person-years')), l2 = lin(ex2, pj2, t('año a año', 'year by year'));
    let ver = '';
    if (l1 || l2) {
      const ss = [l1, l2].filter(Boolean).map((l) => l.s), todos = (s) => ss.every((x) => x === s);
      const [cl, tit] = todos(1) ? ['mas', t('Ha emitido más de lo que le tocaría por su población', 'It has emitted more than its population would warrant')]
        : todos(-1) ? ['menos', t('Ha emitido menos de lo que le tocaría por su población', 'It has emitted less than its population would warrant')]
          : ['', t('Más o menos de lo que le tocaría según cómo se reparta', 'More or less than its share depending on how it is shared')];
      const frase = ac?.d && pj1?.d && ac.d.cuota != null && pj1.d.cuota != null
        ? t(`De ${ini} a ${Y}, ${N} emitió el ${pc(ac.d.cuota)} ${GAS_FRASE[gas]} del mundo; por su población le tocaría el ${pc(pj1.d.cuota)}.`, `From ${ini} to ${Y}, ${N} emitted ${pc(ac.d.cuota)} ${GAS_FRASE[gas]} worldwide; its population would warrant ${pc(pj1.d.cuota)}.`) : '';
      ver = `<div class="pa-ver ${cl}"><b class="pa-ver-t">${tit}</b>${frase} ${[l1, l2].filter(Boolean).map((l) => mayus(l.html)).join('. ')}.</div>`;
    }
    // filas de los puntos: las medidas con cuota del total mundial (sin el exceso ni la parte justa, que son la referencia)
    const filasP = ok.filter((o) => o.d && !o.me.exceso && !o.me.justa);
    const ref = pj1?.d?.cuota != null ? { pj: pj1.d.cuota, pja: pj2?.d?.cuota ?? null } : null;
    // curvas: lo emitido y la parte justa, año a año, desde el primer año de la base
    const curva = (o) => { if (!o) return []; const out = []; for (let y = o.q.p.y0; y <= Y; y++) out.push({ y, v: rv(o.q, ctx.iso, y), e: 0 }); return out; };
    const cAc = curva(ac), cPj = curva(pj1), cPja = curva(pj2);
    const a0 = ac ? ac.q.p.y0 : 1851;
    // lectura
    const conC = filasP.filter((o) => o.d.cuota != null);
    const lo = d3.least(conC, (o) => o.d.cuota), hi = d3.greatest(conC, (o) => o.d.cuota);
    const tr1 = ex1 && tramoActual(ex1.q, ctx.iso, a0, Y);
    let cruce = '';
    if (tr1) {
      if (tr1.s > 0) cruce = tr1.desde === tr1.primero ? t(`Con el reparto por personas-año, va por encima de su parte justa desde el primer año con cifra (${tr1.primero}).`, `With the person-years split, it has been above its fair share since its first year with a figure (${tr1.primero}).`)
        : t(`Con el reparto por personas-año, pasó por encima de su parte justa en ${tr1.desde} y sigue por encima.`, `With the person-years split, it went above its fair share in ${tr1.desde} and is still above.`);
      else cruce = tr1.desde === tr1.primero ? t(`Con el reparto por personas-año, nunca ha pasado de su parte justa desde ${tr1.primero}.`, `With the person-years split, it has never exceeded its fair share since ${tr1.primero}.`)
        : t(`Con el reparto por personas-año, está por debajo de su parte justa desde ${tr1.desde}${tr1.antes ? ` (la última vez por encima, ${tr1.antes[0] === tr1.antes[1] ? `en ${tr1.antes[0]}` : `de ${tr1.antes[0]} a ${tr1.antes[1]}`})` : ''}.`, `With the person-years split, it has been below its fair share since ${tr1.desde}${tr1.antes ? ` (last above ${tr1.antes[0] === tr1.antes[1] ? `in ${tr1.antes[0]}` : `from ${tr1.antes[0]} to ${tr1.antes[1]}`})` : ''}.`);
    }
    const leer = `<p>${lo && hi && lo !== hi ? t(`Según la medida, ${N} pesa entre el ${pc(lo.d.cuota)} (${lo.me.nom}) y el ${pc(hi.d.cuota)} (${hi.me.nom}) del total mundial en ${Y}.`, `Depending on the measure, ${N} weighs between ${pc(lo.d.cuota)} (${lo.me.nom}) and ${pc(hi.d.cuota)} (${hi.me.nom}) of the world total in ${Y}.`) : ''}`
      + `${ac?.d ? ` ${t(`En emisiones acumuladas es el ${ac.d.rank}.º de ${ac.cf.n} países con cifra.`, `In cumulative emissions it ranks ${ac.d.rank} of ${ac.cf.n} countries with a figure.`)}` : ''}</p>${cruce ? `<p>${cruce}</p>` : ''}`;
    const propias = ok.filter((o) => o.cf.propia && o.d && !o.me.exceso);
    const nota = t(`Cifras de la base, tal cual (versión provisional): desde ${ini}, con huecos estimados en los años sin cifra (el calentamiento y lo extraído solo tienen la cota mínima), total del país y fronteras de hoy. Cuentas del visor: el exceso en % de la parte justa (exceso ÷ parte justa), el puesto (orden de la cifra entre los países con cifra) y la sombra entre las dos curvas, que es el exceso de la base. `, `Dataset figures as published (provisional version): from ${ini}, with estimated gaps in years without a figure (warming and extraction only have the lower bound), country total and present-day borders. Viewer computations: the excess as a % of the fair share (excess ÷ fair share), the rank (order of the figure among countries with a figure) and the shading between the two curves, which is the dataset's excess. `)
      + (propias.length ? t(`Cuota de ${lista(propias.map((o) => o.me.nom))}: la calcula el visor, la cifra del país ÷ la suma de los países con cifra positiva. `, `Share of ${lista(propias.map((o) => o.me.nom))}: computed by the viewer, the country figure ÷ the sum of countries with a positive figure. `) : '')
      + t('Las cuotas de la base no suman 100: los búnkeres internacionales no son de ningún país.', 'Dataset shares do not add up to 100: international bunkers belong to no country.');
    const href = `analisis.html?am=responsabilidad&rvis=todos&rtod=pct&rmed=acumulado&gas=${gas}&ini=${ini}&hue=las_dos&pc=0&a=${Y}&p=${ctx.iso}${qEst()}`;
    zona.innerHTML = ver
      + `<div class="par">${grafica(t('Su parte del total mundial, con cada medida', 'Its share of the world total, by measure'), `${Y} · ${t('banda gris: lo que le tocaría por su población (parte justa); la raya va de ahí a la cuota del país, marrón si la supera y azul si no llega', 'grey band: what its population would warrant (fair share); the bar runs from there to the country share, brown if above and blue if below')}`)}`
      + `${grafica(t('Lo emitido frente a lo que le tocaría', 'Emitted versus fair share'), t(`Acumulado desde ${a0}. Sombra marrón: exceso; azul: crédito (por personas-año).`, `Cumulative since ${a0}. Brown shading: excess; blue: credit (by person-years).`), `<div class="leyenda"><span><i style="border-top:2.5px solid #15181e"></i>${t('emisiones acumuladas', 'cumulative emissions')}</span>${pj1 ? `<span><i style="border-top:2.5px dashed #7d776d"></i>${t('parte justa por personas-año', 'fair share by person-years')}</span>` : ''}${pj2 ? `<span><i style="border-top:2px dotted #8a8f98"></i>${t('parte justa año a año', 'fair share year by year')}</span>` : ''}</div>`)}</div>`
      + `<div class="pa-leer">${leer}</div><p class="nota pa-nota">${nota}</p>`
      + `<p class="pa-pie">${botonV('resp:mide', t('¿Qué mide cada medida?', 'What does each measure measure?'))}${botonV('resp:cifras', t('Todas las cifras', 'All the figures'))}${enlace(href, t('Todos los criterios en análisis', 'All criteria in analysis'))}${enlace(`analisis.html?am=responsabilidad&rvis=listado&a=${Y}&p=${ctx.iso}${qEst()}`, t('Todas las estimaciones en análisis', 'Every estimate in analysis'))}</p>`;
    const [g1, g2] = zona.querySelectorAll('.lienzo');
    dibujo = () => {
      pintar(g1, () => puntosResp(g1, filasP, ref));
      pintar(g2, () => lineaTiempo(g2, {
        a0, a1: Y, unidad: u,
        series: [...(pj2 ? [{ nom: t('parte justa año a año', 'fair share year by year'), col: '#8a8f98', f: cPja, ancho: 1.8, dash: '2 3' }] : []),
          ...(pj1 ? [{ nom: t('parte justa por personas-año', 'fair share by person-years'), col: '#7d776d', f: cPj, ancho: 2, dash: '6 4' }] : []),
          { nom: t('emisiones acumuladas', 'cumulative emissions'), col: '#15181e', f: cAc, dash: '' }],
        entre: pj1 ? { a: cAc, b: cPj, mas: MAS, menos: MENOS } : null,
        tipExtra: (yr) => [[ex1, t('exceso por personas-año', 'excess by person-years')], [ex2, t('exceso año a año', 'excess year by year')]].filter(([o]) => o).map(([o, l]) => { const v = rv(o.q, ctx.iso, yr); return v == null ? '' : `<div class="t-proc">${l}: <span class="t-num">${conSigno(v)}</span> ${u}</div>`; }).join(''),
      }));
    };
    dibujo();
    VENT['resp:cifras'] = () => ventana(`${N} · ${Y} · ${GAS_NOM[gas]}`, `<p>${t('Cada medida con su cifra tal cual de la base, en su unidad, su cuota del total mundial y su puesto entre los países con cifra.', 'Each measure with its figure as published in the dataset, in its unit, its share of the world total and its rank among countries with a figure.')}</p>`
      + `<div class="pa-tabla-caja"><table class="che pa-t"><thead><tr><th>${t('Medida', 'Measure')}</th><th>${t('Cifra', 'Figure')}</th><th>${t('Cuota', 'Share')}</th><th>${t('Puesto', 'Rank')}</th></tr></thead><tbody>`
      + ok.map((o) => `<tr><td>${simbSvg(o.me, o.d && o.d.v < 0 && o.me.exceso ? o.me.neg : o.me.col)} <b>${o.me.nom}</b><br><small>${t(o.m.label_es, o.m.label_en) || o.mid}</small></td><td class="n">${o.d ? `${fmt(o.d.v)} <small>${o.u}</small>${o.d.vb != null && o.d.va != null ? `<br><small>${fmt(o.d.vb)}–${fmt(o.d.va)}</small>` : ''}` : '—'}</td><td class="n">${cuotaTxt(o.d, o.me)}</td><td class="n">${o.d ? `${o.d.rank} ${t('de', 'of')} ${o.cf.n}` : '—'}</td></tr>`).join('')
      + `</tbody></table></div><p class="nota">${t('En el exceso, la base da la cuota sobre la suma de los excesos del mismo signo; en un crédito (exceso negativo), como parte del total de créditos. En todos los gases el total mundial es un rango (por el metano): la base da la cifra y la cuota con su rango.', 'For the excess, the dataset gives the share of the sum of excesses of the same sign; for a credit (negative excess), as a share of all credits. For all gases the world total is a range (because of methane): the dataset gives the figure and the share with their range.')}</p>`);
    VENT['resp:mide'] = () => ventana(t('¿Qué mide cada medida?', 'What does each measure measure?'), `<p>${t(`Las medidas de la ficha, con las reglas con que se ven (desde ${ini}, huecos estimados, total del país). El texto de cada método es el de la base.`, `The measures in the sheet, with the rules shown (from ${ini}, estimated gaps, country total). Each method's text is the dataset's.`)}</p>`
      + ok.map((o) => `<h3>${simbSvg(o.me)} ${mayus(o.me.nom)}</h3><p>${t(o.m.texto_es, o.m.texto_en) || ''}</p>`).join('')
      + `<p class="nota">${t('Qué regla usar para los años sin cifra está por decidir; la página de análisis enseña las demás (cota mínima y desde la primera cifra) y los cálculos desde 1750.', 'Which rule to use for years without a figure is still to be decided; the analysis page shows the others (lower bound and from the first figure) and the calculations from 1750.')}</p>`);
  };
  caja.querySelector('[data-pa="gas"]').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.dataset.k === gas) return;
    gas = b.dataset.k;
    caja.querySelectorAll('[data-pa="gas"] button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    montar();
  });
  await montar();
  return () => dibujo && dibujo();
}

// ═════════ 2 · intensidad de carbono (como «intensidades» de análisis) ═════════
const INT = [
  { k: 'co2_pib', tit: t('CO2 por unidad de PIB', 'CO2 per unit of GDP'), sub: t('CO2 fósil ÷ PIB', 'fossil CO2 ÷ GDP'), u: t('kg CO2 por int$ 2011', 'kg CO2 per int$ 2011'), col: '#15181e', f: porPib('co2_fosil'), num: 'co2_fosil', den: 'pib' },
  { k: 'ene_pib', tit: t('Energía por unidad de PIB', 'Energy per unit of GDP'), sub: t('energía fósil consumida ÷ PIB', 'fossil energy consumed ÷ GDP'), u: t('MJ por int$ 2011', 'MJ per int$ 2011'), col: '#6f8f3a', f: porPib('ene_total_cons'), num: 'ene_total_cons', den: 'pib', ene: true },
  { k: 'co2_ene', tit: t('CO2 por unidad de energía', 'CO2 per unit of energy'), sub: t('CO2 de los combustibles (sin antorchas ni cemento) ÷ energía fósil consumida', 'CO2 from fuels (without flaring or cement) ÷ fossil energy consumed'), u: t('t CO2 por TJ', 't CO2 per TJ'), col: '#c99520', f: porEnergia('co2_combustion'), num: 'co2_combustion', den: 'ene_total_cons', ene: true },
];
async function bloqueInt(caja, ctx) {
  await paneles(['co2_fosil', 'co2_combustion', 'ene_total_cons', 'ene_total_prod', 'pob', 'pib_pc']);
  if (!ctx.vivo()) return;
  const N = ctx.nom, anios = d3.range(1750, 2025);
  const S = INT.map((I) => ({ ...I, f: anios.map((y) => { const [v, e] = I.f(ctx.iso, y); return { y, v, e }; }) }));
  const conV = S.flatMap((s) => s.f.filter((d) => d.v != null));
  if (!conV.length) { caja.innerHTML = sinCifras(t(`Sin cifras de PIB y emisiones para ${N}.`, `No GDP and emission figures for ${N}.`)); return; }
  const a0 = d3.min(conV, (d) => d.y), a1 = d3.max(conV, (d) => d.y);
  // lectura de cada cociente: primera cifra, máximo y última
  // la lectura usa solo las cifras que no son una cota (algún combustible aún sin cifra en la base)
  const frase = (s) => {
    const c = s.f.filter((d) => d.v != null && !(d.e & COT) && d.y >= a0); if (c.length < 2) return '';
    const p = c[0], u = c.at(-1), mx = d3.greatest(c, (d) => d.v), cae = 100 * (u.v / mx.v - 1);
    const pico = mx.y === u.y ? t(`está en su máximo (${fmt(u.v)})`, `is at its peak (${fmt(u.v)})`)
      : mx.y === p.y ? t(`bajó desde su primera cifra, que es la más alta (${fmt(mx.v)} en ${mx.y}), a ${fmt(u.v)} en ${u.y} (${conSigno(cae, 0)} %)`, `fell from its first figure, the highest (${fmt(mx.v)} in ${mx.y}), to ${fmt(u.v)} in ${u.y} (${conSigno(cae, 0)} %)`)
        : t(`pasó de ${fmt(p.v)} en ${p.y} a un máximo de ${fmt(mx.v)} en ${mx.y}, y a ${fmt(u.v)} en ${u.y} (${conSigno(cae, 0)} % desde el máximo)`, `went from ${fmt(p.v)} in ${p.y} to a peak of ${fmt(mx.v)} in ${mx.y}, and to ${fmt(u.v)} in ${u.y} (${conSigno(cae, 0)} % from the peak)`);
    return `<b>${s.tit}</b> (${s.u}): ${pico}.`;
  };
  const nM2 = S[2].f.filter((d) => d.v == null && d.e & MAL).length;
  const cotaT = tramosCota(S[1].f) || tramosCota(S[2].f);
  const sinTxt = (cotaT ? t(`Punteado, ${cotaT}: algún combustible aún no tiene cifra en la base, así que la energía es solo una cota mínima (la energía por PIB, cota mínima; el CO2 por energía, cota máxima); la lectura de arriba no usa esos años. `, `Dotted, ${cotaT}: some fuel has no figure yet in the dataset, so energy is only a lower bound (energy per GDP, a lower bound; CO2 per energy, an upper bound); the reading above leaves those years out. `) : '')
    + (nM2 ? t(`Años sin cociente por energía: ${nM2} por un consumo aparente negativo o menor del 2 % de la producción. `, `Years with no ratio to energy: ${nM2} from apparent consumption negative or below 2 % of production. `) : '');
  const href = `analisis.html?am=intensidades&num=co2_fosil&den=pib&lt=0&fac=0&med=0&a0=${Math.max(1750, Math.min(2019, a0))}&a1=${Math.min(2024, a1)}&p=${ctx.iso}${qEst()}`;
  caja.innerHTML = `<div class="tres">${S.map((s) => grafica(s.tit, `${s.sub} · ${s.u}`)).join('')}</div>`
    + `<div class="pa-leer"><p>${S.map(frase).filter(Boolean).join(' ')}</p></div>`
    + `<p class="nota pa-nota">${t('Cuentas del visor: cocientes de dos series de la base del mismo año (por unidad de PIB: la cifra por habitante ÷ el PIB por habitante, con la población de la base). Si falta una de las dos cifras, no hay cociente: no se rellena ni se interpola. La energía es solo la fósil (carbón, petróleo y gas, consumo aparente). ', 'Viewer computations: ratios of two dataset series for the same year (per unit of GDP: the per-person figure ÷ GDP per person, with the dataset population). If either figure is missing there is no ratio: nothing is filled or interpolated. Energy is fossil only (coal, oil and gas, apparent consumption). ')}${sinTxt}</p>`
    + `<p class="pa-pie">${botonV('int:como', t('¿Cómo se calcula?', 'How is it computed?'))}${enlace(href, t('Intensidades en análisis', 'Intensities in analysis'))}</p>`;
  const conts = [...caja.querySelectorAll('.lienzo')];
  const dibujo = () => S.forEach((s, k) => pintar(conts[k], () => lineaTiempo(conts[k], { a0, a1, unidad: s.u, series: [{ nom: s.tit, col: s.col, f: s.f }], alto: 230 })));
  dibujo();
  VENT['int:como'] = () => ventana(t('Cómo se calcula cada cociente', 'How each ratio is computed'), `<p>${t('Cada cifra es el cociente de dos series de la base del mismo año:', 'Each figure is the ratio of two dataset series for the same year:')}</p><ul>`
    + `<li><b>${INT[0].tit}</b>: ${t('el CO2 fósil por habitante ÷ el PIB por habitante (kg de CO2 por dólar internacional de 2011), la misma intensidad que usa la descomposición de Kaya.', 'fossil CO2 per person ÷ GDP per person (kg of CO2 per 2011 international dollar), the same intensity used by the Kaya decomposition.')}</li>`
    + `<li><b>${INT[1].tit}</b>: ${t('la energía fósil consumida por habitante ÷ el PIB por habitante (MJ por dólar).', 'fossil energy consumed per person ÷ GDP per person (MJ per dollar).')}</li>`
    + `<li><b>${INT[2].tit}</b>: ${t('el CO2 de los combustibles (sin antorchas ni cemento, que no están en la energía consumida) ÷ la energía fósil consumida (t de CO2 por TJ).', 'CO2 from fuels (without flaring or cement, which are not in energy consumed) ÷ fossil energy consumed (t of CO2 per TJ).')}</li></ul>`
    + `<p>${t('Si falta una de las dos cifras, ese año queda sin cociente: el visor no rellena ni interpola. La energía es solo la fósil (carbón, petróleo y gas, consumo aparente): no incluye leña, hidráulica, nuclear ni renovables, así que la energía por PIB baja también cuando entran esas fuentes.', 'If either figure is missing, that year has no ratio: the viewer never fills or interpolates. Energy is fossil only (coal, oil and gas, apparent consumption): no fuelwood, hydro, nuclear or renewables, so energy per GDP also falls when those sources come in.')}</p>`
    + `<p>${t('Si algún combustible aún no tiene cifra en la base para ese año (ni un cero: el gas en España antes de 1913, el gas en India antes de 1957), el total de energía es la suma de los que sí la tienen: una <b>cota mínima</b>. La energía por PIB es entonces una cota mínima y el CO2 por energía, una cota máxima: se dibujan punteados. La base pondrá el cero por regla antes del año de introducción de cada combustible.', 'If some fuel has no figure yet in the dataset for that year (not even a zero: gas in Spain before 1913, gas in India before 1957), the energy total is the sum of those that do: a <b>lower bound</b>. Energy per GDP is then a lower bound and CO2 per energy an upper bound: they are drawn dotted. The dataset will set a zero by rule before each fuel\'s year of introduction.')}</p>`
    + `<p>${t('El cociente por energía tampoco se calcula cuando el consumo aparente es negativo o menor del 2 % de la producción del país ese año: entonces el consumo es la resta de dos cifras grandes (producción menos exportación) y cualquier error pequeño en ellas lo cambia por completo.', 'The ratio to energy is not computed either when apparent consumption is negative or below 2 % of the country\'s production that year: consumption is then the difference of two large figures (production minus exports) and any small error in them changes it completely.')}</p>`);
  return dibujo;
}

// ═════════ 3 · Kaya y desacoplamiento (Tapio) ═════════
const q3 = (a, b, c) => (i, y) => { const [x, ex] = val(a, i, y), [p, ep] = val(b, i, y), [g, eg] = val(c, i, y); return x != null && p > 0 && g > 0 ? [x / p / g, ex | ep | eg] : nada(ex | ep | eg); };
const FAC = {
  pob: { es: t('población', 'population'), c: 'P', col: '#4b92dc', f: serie('pob') },
  renta: { es: t('PIB por habitante', 'GDP per person'), c: t('PIB/P', 'GDP/P'), col: '#ee5a24', f: serie('pib_pc') },
  // E/PIB y CO2/E: sin factor si la energía es solo una cota (algún combustible aún sin cifra en la base): el periodo pasa a
  // tres factores, con el CO2 por unidad de PIB
  ei: { es: t('energía por unidad de PIB', 'energy per unit of GDP'), c: t('E/PIB', 'E/GDP'), col: '#6f8f3a', f: (i, y) => sinCota(q3('ene_total_cons', 'pob', 'pib_pc')(i, y)) },
  // CO2/E: sin factor si el consumo es frágil, como en análisis
  ci: { es: t('CO2 por unidad de energía', 'CO2 per unit of energy'), c: 'CO2/E', col: '#e3a92f', f: (i, y) => { const [x, ex] = val('co2_fosil', i, y), [b, eb] = val('ene_total_cons', i, y); if (x == null || b == null) return nada(ex | eb); if (eb & COT) return SINP; return consFragil(i, y, b) ? SINM : [x / b, ex | eb]; } },
  cg: { es: t('CO2 por unidad de PIB', 'CO2 per unit of GDP'), c: t('CO2/PIB', 'CO2/GDP'), col: null, f: q3('co2_fosil', 'pob', 'pib_pc') },
};
const K4 = { fac: ['pob', 'renta', 'ei', 'ci'] }, K3 = { fac: ['pob', 'renta', 'cg'] };
const CRECE = ['pob', 'renta'], EFIC = ['ei', 'ci', 'cg'];
const Lm = (a, b) => (a === b ? a : (a - b) / (Math.log(a) - Math.log(b)));
function lmdi(iso, a, b, I) {
  const [c0, e0] = val('co2_fosil', iso, a), [c1, e1] = val('co2_fosil', iso, b);
  if (!(c0 > 0 && c1 > 0)) return null;
  const w = Lm(c1, c0), ef = {}, lr = {}; let e = e0 | e1;
  for (const k of I.fac) { const [f0, x0] = FAC[k].f(iso, a), [f1, x1] = FAC[k].f(iso, b); if (!(f0 > 0 && f1 > 0)) return null; lr[k] = Math.log(f1 / f0); ef[k] = w * lr[k]; e |= x0 | x1; }
  return { a, b, n: b - a, c0, c1, ef, lr, fac: I.fac, total: c1 - c0, e, kind: I.fac.length };
}
// Tapio (2005): elasticidad = variación % del CO2 ÷ variación % del PIB; ocho clases con los cortes 0,8 y 1,2
const TAPIO = {
  fuerte: { col: '#2d6ab0', es: t('desacoplamiento fuerte', 'strong decoupling'), exp: t('el PIB crece y el CO2 baja', 'GDP grows and CO2 falls') },
  debil: { col: '#8fbbe8', es: t('desacoplamiento débil', 'weak decoupling'), exp: t('los dos crecen, el CO2 a menos de 0,8 veces el ritmo del PIB', 'both grow, CO2 at less than 0.8 times the pace of GDP') },
  expansivo: { col: '#ee5a24', es: t('acoplamiento expansivo', 'expansive coupling'), exp: t('los dos crecen a un ritmo parecido (elasticidad entre 0,8 y 1,2)', 'both grow at a similar pace (elasticity between 0.8 and 1.2)') },
  neg_expansivo: { col: '#c4421a', es: t('desacoplamiento negativo expansivo', 'expansive negative decoupling'), exp: t('los dos crecen, el CO2 a más de 1,2 veces el ritmo del PIB', 'both grow, CO2 at more than 1.2 times the pace of GDP') },
  recesivo: { col: '#e3a92f', es: t('desacoplamiento recesivo', 'recessive decoupling'), exp: t('los dos caen, el CO2 más de 1,2 veces lo que cae el PIB', 'both fall, CO2 more than 1.2 times as much as GDP') },
  recesivo_aco: { col: '#d0915c', es: t('acoplamiento recesivo', 'recessive coupling'), exp: t('los dos caen a un ritmo parecido', 'both fall at a similar pace') },
  neg_debil: { col: '#a0572f', es: t('desacoplamiento negativo débil', 'weak negative decoupling'), exp: t('los dos caen, el CO2 menos de 0,8 veces lo que cae el PIB', 'both fall, CO2 less than 0.8 times as much as GDP') },
  neg_fuerte: { col: '#7a2a10', es: t('desacoplamiento negativo fuerte', 'strong negative decoupling'), exp: t('el PIB cae y el CO2 sube', 'GDP falls and CO2 rises') },
};
function tapio(dC, dG) {
  if (!Number.isFinite(dC) || !Number.isFinite(dG) || dG === 0) return null;
  const e = dC / dG;
  const k = dG > 0 ? (dC < 0 ? 'fuerte' : e < 0.8 ? 'debil' : e <= 1.2 ? 'expansivo' : 'neg_expansivo')
    : dC > 0 ? 'neg_fuerte' : e < 0.8 ? 'neg_debil' : e <= 1.2 ? 'recesivo_aco' : 'recesivo';
  return { e, k };
}
const listaTapio = () => `<ul class="pa-clases">${Object.values(TAPIO).map((c) => `<li><i style="background:${c.col}"></i><span><b>${mayus(c.es)}</b>: ${c.exp}.</span></li>`).join('')}</ul>`;
const CORTES = [1913, 1950, 1973, 2008];
// periodos clave del país: 1870–1913, 1913–1950, 1950–1973, 1973–2008 y 2008–último año, desde su primer año con todas las
// cifras; un corte sin todas las cifras pasa al año más cercano (hasta tres) que las tenga, y si no hay, se quita
function periodosClave(iso) {
  const c3 = (y) => [val('co2_fosil', iso, y), val('pob', iso, y), val('pib_pc', iso, y)].every(([v]) => v > 0);
  const c4 = (y) => c3(y) && FAC.ei.f(iso, y)[0] > 0 && FAC.ci.f(iso, y)[0] > 0;
  const anios = d3.range(1750, 2025);
  const y3 = anios.filter(c3); if (y3.length < 2) return null;
  const y4 = anios.filter(c4), f3 = y3.at(-1), f4 = y4.length ? y4.at(-1) : null;
  const fin = f4 != null && f4 >= f3 - 3 ? f4 : f3;
  const cerca = (c) => [c, c + 1, c - 1, c + 2, c - 2, c + 3, c - 3].find((y) => y >= y3[0] && y <= fin && c3(y)) ?? null;
  const ini = y3[0] <= 1870 ? cerca(1870) ?? y3[0] : y3[0];
  const cortes = [ini];
  CORTES.forEach((c) => { if (c > ini + 7 && c < fin - 4) { const y = cerca(c); if (y != null && y > cortes.at(-1) + 4) cortes.push(y); } });
  if (fin > cortes.at(-1) + 2) cortes.push(fin);
  if (cortes.length < 2) return null;
  return { cortes, ini, fin, energiaDesde: y4.length ? y4[0] : null };
}
function barrasKaya(cont, items, modo) {
  cont.innerHTML = '';
  const fs = tamLetra(), W = Math.max(260, cont.clientWidth), H = Math.round(Math.max(270, Math.min(400, W * 0.46)));
  const v = (it, k) => (modo === 'pct' ? 100 * it.r.lr[k] / it.r.n : it.r.ef[k]);
  const tot = (it) => (modo === 'pct' ? 100 * Math.log(it.r.c1 / it.r.c0) / it.r.n : it.r.total);
  let lo = 0, hi = 0;
  items.forEach((it) => { let p = 0, n = 0; it.r.fac.forEach((k) => { const x = v(it, k); if (x >= 0) p += x; else n += x; }); lo = Math.min(lo, n, tot(it)); hi = Math.max(hi, p, tot(it)); });
  const ny = nTicks(H, fs), y = d3.scaleLinear().domain([lo, hi > lo ? hi : lo + 1]).nice(ny), ty = y.ticks(ny);
  const x0 = d3.scaleBand().domain(items.map((d, i) => i)).paddingInner(0.28).paddingOuter(0.12);
  const m = { t: Math.ceil(fs.eje * 1.25 + 10), r: 6, l: Math.ceil(d3.max(ty, (q) => anchoTexto(fmt(q), fs.eje)) + 12) };
  x0.range([m.l, W - m.r]);
  const bw = x0.bandwidth(), unaLinea = d3.max(items, (it) => anchoTexto(`${it.r.a}–${it.r.b}`, fs.eje)) <= bw + x0.step() * 0.25;
  const chipH = Math.round(fs.eje * 1.6), etqH = Math.round(fs.eje * (unaLinea ? 1.5 : 2.6));
  m.b = etqH + chipH + 12;
  // si la unidad (arriba a la izquierda) pisaría el rótulo «total», este baja a una segunda fila
  const uTxt = modo === 'pct' ? t('% al año', '% per year') : 'Mt CO2';
  if (anchoTexto(uTxt, fs.eje) + 8 > x0(0) + bw / 2 - anchoTexto(t('total', 'total'), fs.eje, 'txt', 700) / 2) m.t = Math.ceil(fs.eje * 2.6 + 10);
  y.range([H - m.b, m.t]);
  const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
  const tr = tramas(svg);
  // la columna del total, con fondo y su rótulo
  const xt = x0(0) - x0.step() * x0.paddingInner() / 2;
  svg.append('rect').attr('x', xt).attr('y', m.t - 6).attr('width', x0.step()).attr('height', H - m.b - m.t + 6).attr('fill', '#f1ede4');
  ejeY(svg, y, ty, m, W);
  svg.append('text').attr('class', 'pa-rot pa-negrita').attr('x', x0(0) + bw / 2).attr('y', m.t - Math.round(fs.eje * 0.45)).attr('text-anchor', 'middle').text(t('total', 'total'));
  svg.append('text').attr('class', 'pa-u').attr('x', 0).attr('y', Math.ceil(fs.eje)).text(uTxt);
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', '#15181e');
  const fondo = H - m.b;
  items.forEach((it, i) => {
    const bx = x0(i);
    let pos = 0, neg = 0;
    it.r.fac.forEach((k) => {
      const q = v(it, k), a = q >= 0 ? pos : neg, b = a + q;
      if (q >= 0) pos = b; else neg = b;
      const alto = Math.abs(y(a) - y(b)); if (!(alto > 0)) return;
      const bar = svg.append('rect').attr('x', bx).attr('width', bw).attr('y', y(Math.max(a, b))).attr('height', alto).attr('fill', k === 'cg' ? tr.rayas : FAC[k].col)
        .on('mousemove', (ev) => tip(`<b>${it.r.a}–${it.r.b}</b>${it.total ? ` · ${t('total', 'total')}` : ''}<br>${FAC[k].c} · ${FAC[k].es}: <span class="t-num">${conSigno(100 * it.r.lr[k] / it.r.n, 2)}</span> ${t('puntos % al año', 'pp per year')} · <span class="t-num">${conSigno(it.r.ef[k])}</span> Mt CO2<br>${t('cambio del CO2', 'change in CO2')}: <span class="t-num">${conSigno(it.r.total)}</span> Mt (${conSigno(100 * Math.log(it.r.c1 / it.r.c0) / it.r.n, 2)} % ${t('al año', 'per year')})${marcaTxt(it.r.e)}`, ev))
        .on('mouseleave', () => tip(null));
      if (ESTADO.est && it.r.e & EST) svg.append('rect').attr('x', bx).attr('width', bw).attr('y', y(Math.max(a, b))).attr('height', alto).attr('fill', tr.est).attr('pointer-events', 'none');
      bar.attr('stroke', '#fff').attr('stroke-width', 0.6);
    });
    svg.append('rect').attr('x', bx + bw * 0.1).attr('width', bw * 0.8).attr('y', y(tot(it)) - 1.6).attr('height', 3.2).attr('fill', '#15181e').attr('pointer-events', 'none');
    // años del periodo debajo; en pantalla estrecha, en dos líneas
    const cx = bx + bw / 2, ty0 = fondo + Math.round(fs.eje * 1.15);
    const tx = svg.append('text').attr('class', 'pa-anio').attr('x', cx).attr('y', ty0).attr('text-anchor', 'middle');
    if (unaLinea) tx.text(`${it.r.a}–${it.r.b}`);
    else { tx.append('tspan').attr('x', cx).text(`${it.r.a}`); tx.append('tspan').attr('x', cx).attr('dy', '1.1em').text(`–${it.r.b}`); }
    // la clase de Tapio y su elasticidad
    if (it.tp) {
      const c = TAPIO[it.tp.k], cy = fondo + etqH + 4, claro = d3.lab(c.col).l > 62;
      svg.append('rect').attr('x', bx).attr('y', cy).attr('width', bw).attr('height', chipH).attr('fill', c.col)
        .on('mousemove', (ev) => tip(`<b>${it.r.a}–${it.r.b}</b><br>${mayus(c.es)}: ${c.exp}<br>${t('elasticidad', 'elasticity')} <span class="t-num">${fmt(it.tp.e, 2)}</span>`, ev)).on('mouseleave', () => tip(null));
      svg.append('text').attr('class', 'pa-chip').attr('x', cx).attr('y', cy + chipH / 2).attr('dy', '0.35em').attr('text-anchor', 'middle').attr('fill', claro ? '#15181e' : '#fff').attr('pointer-events', 'none').text(fmt(it.tp.e, bw > fs.eje * 3.6 ? 2 : 1));
    }
  });
  // separación entre el total y los periodos
  const xs = x0(1) - x0.step() * x0.paddingInner() / 2;
  if (items.length > 1) svg.append('line').attr('x1', xs).attr('x2', xs).attr('y1', m.t - 6).attr('y2', H - 2).attr('stroke', '#a9adb3').attr('stroke-dasharray', '3 3');
}
async function bloqueKaya(caja, ctx) {
  await paneles(['co2_fosil', 'ene_total_cons', 'ene_total_prod', 'pob', 'pib_pc', 'pib_total']);
  if (!ctx.vivo()) return;
  const N = ctx.nom, iso = ctx.iso, PK = periodosClave(iso);
  if (!PK) { caja.innerHTML = sinCifras(t(`Sin años con CO2, población y PIB a la vez para ${N}.`, `No years with CO2, population and GDP together for ${N}.`)); return; }
  const tramo = (a, b) => {
    const r = lmdi(iso, a, b, K4) || lmdi(iso, a, b, K3); if (!r) return null;
    const [g0] = val('pib_total', iso, a), [g1] = val('pib_total', iso, b);
    const dC = r.c1 / r.c0 - 1, dG = g0 > 0 && g1 > 0 ? g1 / g0 - 1 : null;
    return { r, dC, dG, tp: dG == null ? null : tapio(dC, dG) };
  };
  const pers = d3.pairs(PK.cortes).map(([a, b]) => tramo(a, b)).filter(Boolean);
  const total = tramo(PK.ini, PK.fin);
  if (!total || !pers.length) { caja.innerHTML = sinCifras(t(`Sin periodos con todas las cifras en sus dos extremos para ${N}.`, `No periods with every figure at both ends for ${N}.`)); return; }
  total.total = true;
  const items = [total, ...pers];
  let modo = 'pct';
  // lectura: cuánto del empuje del crecimiento (población y renta) compensó la eficiencia (energía por PIB y CO2 por energía)
  const parte = (it, ks) => d3.sum(ks.filter((k) => k in it.r.ef), (k) => it.r.ef[k]);
  const pTxt = (it) => `${it.r.a}–${it.r.b}`;
  const A = [], B = [], Cc = [], D = [];
  pers.forEach((it) => {
    const g = parte(it, CRECE), ef = parte(it, EFIC);
    if (!(g > 0)) D.push(pTxt(it)); else if (ef <= -g) A.push(pTxt(it)); else if (ef < 0) B.push(`${pTxt(it)} (${fmt(-100 * ef / g, 0)} %)`); else Cc.push(pTxt(it));
  });
  const gT = parte(total, CRECE), eT = parte(total, EFIC);
  const domina = total.r.kind === 4 ? (Math.abs(total.r.ef.ei) >= Math.abs(total.r.ef.ci) ? t('sobre todo por la energía por unidad de PIB', 'mostly through energy per unit of GDP') : t('sobre todo por el carbono de la energía', 'mostly through the carbon intensity of energy')) : '';
  const l1 = t(`De ${total.r.a} a ${total.r.b}, el CO2 fósil de ${N} pasó de ${fmt(total.r.c0)} a ${fmt(total.r.c1)} Mt. La población y la renta por habitante lo empujaron ${conSigno(gT)} Mt y la eficiencia ${eT <= 0 ? `restó ${fmt(-eT)} Mt${gT > 0 ? `: compensó el ${fmt(Math.min(999, -100 * eT / gT), 0)} % del crecimiento` : ''}${domina ? `, ${domina}` : ''}` : `sumó ${fmt(eT)} Mt más`}.`,
    `From ${total.r.a} to ${total.r.b}, ${N}'s fossil CO2 went from ${fmt(total.r.c0)} to ${fmt(total.r.c1)} Mt. Population and income per person pushed it ${conSigno(gT)} Mt and efficiency ${eT <= 0 ? `took off ${fmt(-eT)} Mt${gT > 0 ? `: it offset ${fmt(Math.min(999, -100 * eT / gT), 0)} % of growth` : ''}${domina ? `, ${domina}` : ''}` : `added ${fmt(eT)} Mt more`}.`);
  const trozos = [];
  if (A.length) trozos.push(t(`compensó todo el crecimiento en ${lista(A)} (el CO2 bajó)`, `offset all growth in ${lista(A)} (CO2 fell)`));
  if (B.length) trozos.push(A.length ? t(`una parte en ${lista(B)}`, `part of it in ${lista(B)}`) : t(`compensó una parte del crecimiento en ${lista(B)}`, `offset part of growth in ${lista(B)}`));
  if (Cc.length) trozos.push(A.length || B.length ? t(`nada en ${lista(Cc)}, cuando el CO2 por unidad de PIB subió`, `none in ${lista(Cc)}, when CO2 per unit of GDP rose`) : t(`no compensó nada en ${lista(Cc)}: el CO2 por unidad de PIB subió`, `offset nothing in ${lista(Cc)}: CO2 per unit of GDP rose`));
  const l2 = trozos.length ? `${t('Por periodos, la eficiencia', 'By period, efficiency')} ${lista(trozos)}.${D.length ? ` ${t(`En ${lista(D)} la población y la renta, juntas, no crecieron.`, `In ${lista(D)} population and income together did not grow.`)}` : ''}` : '';
  const porClase = d3.groups(pers.filter((it) => it.tp), (it) => it.tp.k);
  const l3 = porClase.length ? `${t('Según Tapio', 'By Tapio\'s classes')}: ${porClase.map(([k, l]) => `${TAPIO[k].es} ${t('en', 'in')} ${lista(l.map(pTxt))}`).join('; ')}.` : '';
  const hay3 = items.some((it) => it.r.kind === 3);
  const leyF = ['pob', 'renta', ...(items.some((it) => it.r.kind === 4) ? ['ei', 'ci'] : []), ...(hay3 ? ['cg'] : [])];
  const clases = [...new Set(items.filter((it) => it.tp).map((it) => it.tp.k))];
  const ley = () => `<div class="leyenda pa-ley-fac">${leyF.map((k) => `<span><i class="cuad${k === 'cg' ? ' pa-rayas' : ''}" style="${k === 'cg' ? '' : `background:${FAC[k].col}`}"></i>${FAC[k].c} · ${FAC[k].es}</span>`).join('')}<span><i style="border-top:3px solid #15181e"></i>${t('cambio del CO2', 'change in CO2')}</span>${ESTADO.est ? `<span><i class="cuad rayado oscuro"></i>${t('con alguna cifra estimada', 'with an estimated figure')}</span>` : ''}</div>`;
  const leyT = `<div class="leyenda pa-ley-tapio"><span class="pa-ley-t">${t('Debajo, Tapio', 'Below, Tapio')}:</span>${clases.map((k) => `<span><i class="cuad" style="background:${TAPIO[k].col}"></i>${TAPIO[k].es}</span>`).join('')}</div>`;
  const tabla = `<div class="pa-tabla-caja"><table class="che pa-t"><thead><tr><th>${t('Periodo', 'Period')}</th><th>${t('CO2 fósil, Mt', 'Fossil CO2, Mt')}</th><th>${t('Variación del CO2', 'Change in CO2')}</th><th>${t('Variación del PIB', 'Change in GDP')}</th><th>${t('Elasticidad', 'Elasticity')}</th><th>${t('Clase (Tapio)', 'Class (Tapio)')}</th></tr></thead><tbody>`
    + items.map((it) => `<tr${it.total ? ' class="pa-fila-total"' : ''}><td>${it.total ? `<b>${t('total', 'total')}</b> ` : ''}${pTxt(it)}${it.r.kind === 3 ? ' <small>*</small>' : ''}</td><td class="n">${fmt(it.r.c0)} → ${fmt(it.r.c1)}</td><td class="n">${conSigno(100 * it.dC, 0)} %</td><td class="n">${it.dG == null ? '—' : `${conSigno(100 * it.dG, 0)} %`}</td><td class="n">${it.tp ? fmt(it.tp.e, 2) : '—'}</td><td>${it.tp ? `<i class="cuad" style="background:${TAPIO[it.tp.k].col}"></i>${TAPIO[it.tp.k].es}` : '—'}</td></tr>`).join('')
    + `</tbody></table></div>${hay3 ? `<p class="nota">* ${t(`En uno de los dos años algún combustible aún no tiene cifra en la base y la energía es solo una cota mínima${PK.energiaDesde ? ` (tiene los tres combustibles desde ${PK.energiaDesde})` : ''}: separar E/PIB y CO2/E saldría deformado, así que el periodo se reparte en tres factores, con el CO2 por unidad de PIB.`, `In one of the two years some fuel has no figure yet in the dataset and energy is only a lower bound${PK.energiaDesde ? ` (all three fuels from ${PK.energiaDesde})` : ''}: splitting E/GDP and CO2/E would be distorted, so the period is split into three factors, with CO2 per unit of GDP.`)}</p>` : ''}`;
  const qa = `a0=${Math.max(1750, Math.min(2019, PK.ini))}&a1=${Math.min(2024, PK.fin)}&p=${iso}${qEst()}`;
  caja.innerHTML = `<div class="controles"><span class="pa-ctl-t">${t('Barras en', 'Bars in')}</span>${pastillas('modo', [['pct', t('% al año', '% per year')], ['mt', 'Mt CO2']], modo)}</div>`
    + `<div class="grafica"><p class="g-titulo">${t('El cambio del CO2 fósil repartido en sus factores', 'The change in fossil CO2 split into its drivers')}</p><p class="g-sub">${t('CO2 = P × PIB/P × E/PIB × CO2/E · el total y los periodos clave; debajo de cada barra, la elasticidad de Tapio (variación % del CO2 ÷ variación % del PIB)', 'CO2 = P × GDP/P × E/GDP × CO2/E · the total and the key periods; below each bar, Tapio\'s elasticity (% change in CO2 ÷ % change in GDP)')}</p>${ley()}<div class="lienzo"></div>${leyT}</div>`
    + `<div class="pa-leer"><p>${l1}</p>${l2 ? `<p>${l2}</p>` : ''}${l3 ? `<p>${l3}</p>` : ''}</div>${tabla}`
    + `<p class="nota pa-nota">${t('Cuentas del visor: descomposición LMDI (media logarítmica): las partes de los factores suman exactamente el cambio del CO2 entre los dos años del periodo; en «% al año», cada parte es el logaritmo del cociente del factor entre los dos años ÷ los años del periodo. La parte compensada es la de la eficiencia (energía por PIB y CO2 por energía) ÷ la del crecimiento (población y PIB por habitante). Elasticidad de Tapio: variación % del CO2 ÷ variación % del PIB total entre los dos años. Solo años con todas las cifras; nada se rellena.', 'Viewer computations: LMDI decomposition (logarithmic mean): the factor parts add up exactly to the change in CO2 between the two years of the period; in «% per year», each part is the log of the factor ratio between the two years ÷ the years in the period. The offset share is efficiency\'s part (energy per GDP and CO2 per energy) ÷ growth\'s part (population and GDP per person). Tapio elasticity: % change in CO2 ÷ % change in total GDP between the two years. Only years with every figure; nothing is filled.')}</p>`
    + `<p class="pa-pie">${botonV('kaya:como', t('¿Cómo se calcula y por qué estos periodos?', 'How is it computed and why these periods?'))}${enlace(`analisis.html?am=factores&kid=kaya4&vis=barras&per=decadas&${qa}`, t('Factores (Kaya) en análisis', 'Drivers (Kaya) in analysis'))}${enlace(`analisis.html?am=desacople&act=pib_total&pre=co2_fosil&dpc=0&dvis=cuad&${qa}`, t('Desacoplamiento en análisis', 'Decoupling in analysis'))}</p>`;
  const cont = caja.querySelector('.lienzo');
  const dibujo = () => {
    const l = caja.querySelector('.pa-ley-fac'); if (l) l.outerHTML = ley();
    pintar(cont, () => barrasKaya(cont, items, modo));
  };
  caja.querySelector('[data-pa="modo"]').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    modo = b.dataset.k; caja.querySelectorAll('[data-pa="modo"] button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    pintar(cont, () => barrasKaya(cont, items, modo));
  });
  pintar(cont, () => barrasKaya(cont, items, modo));
  VENT['kaya:como'] = () => ventana(t('Kaya, eficiencia y Tapio', 'Kaya, efficiency and Tapio'), `<p>${t('<b>Kaya.</b> El CO2 fósil es el producto de cuatro factores: población (P), PIB por habitante (PIB/P), energía por unidad de PIB (E/PIB) y CO2 por unidad de energía (CO2/E); el producto es exactamente el CO2. La descomposición LMDI (media logarítmica de Ang) reparte el cambio del CO2 entre dos años en la parte de cada factor, y las partes suman exactamente el cambio.', '<b>Kaya.</b> Fossil CO2 is the product of four factors: population (P), GDP per person (GDP/P), energy per unit of GDP (E/GDP) and CO2 per unit of energy (CO2/E); the product is exactly CO2. The LMDI decomposition (Ang\'s logarithmic mean) splits the change in CO2 between two years into each factor\'s part, and the parts add up exactly to the change.')}</p>`
    + `<p>${t('En <b>% al año</b>, la parte de cada factor es el logaritmo del cociente entre sus dos años dividido por los años del periodo: las partes suman la tasa media anual (logarítmica) del CO2, y los periodos largos y cortos se comparan. En <b>Mt CO2</b> es la misma descomposición en toneladas.', 'In <b>% per year</b>, each factor\'s part is the log of its ratio between the two years divided by the years in the period: the parts add up to the average (log) annual rate of CO2, and long and short periods can be compared. In <b>Mt CO2</b> it is the same decomposition in tonnes.')}</p>`
    + `<p>${t('<b>Eficiencia y crecimiento.</b> Población y PIB por habitante son el crecimiento; energía por PIB y CO2 por energía, la eficiencia. La eficiencia compensa todo el crecimiento cuando sus partes, negativas, igualan o superan las del crecimiento: entonces el CO2 baja. La parte compensada es la suma de las partes de la eficiencia ÷ la suma de las del crecimiento.', '<b>Efficiency and growth.</b> Population and GDP per person are growth; energy per GDP and CO2 per energy, efficiency. Efficiency offsets all growth when its (negative) parts equal or exceed growth\'s: CO2 then falls. The offset share is the sum of efficiency\'s parts ÷ the sum of growth\'s.')}</p>`
    + `<p>${t('<b>Energía que solo es una cota.</b> Cuando algún combustible aún no tiene cifra en la base en uno de los dos años (ni un cero), el total de energía es solo una cota mínima y separar la energía por PIB del carbono de la energía saldría deformado: el periodo se reparte en tres factores, con el CO2 por unidad de PIB (rayado verde y amarillo). La energía es solo la fósil, así que la energía por PIB baja también cuando entran leña, hidráulica, nuclear o renovables, y el CO2 por energía recoge sobre todo el paso del carbón al petróleo y al gas (el CO2 fósil incluye cemento y antorchas).', '<b>Energy that is only a bound.</b> When some fuel has no figure yet in the dataset in either year (not even a zero), the energy total is only a lower bound and separating energy per GDP from the carbon intensity of energy would be distorted: the period is split into three factors, with CO2 per unit of GDP (green and yellow hatching). Energy is fossil only, so energy per GDP also falls when fuelwood, hydro, nuclear or renewables come in, and CO2 per energy mostly reflects the shift from coal to oil and gas (fossil CO2 includes cement and flaring).')}</p>`
    + `<p>${t('<b>Periodos clave.</b> 1870–1913 (primera globalización), 1913–1950 (las dos guerras mundiales y la crisis de 1929), 1950–1973 (el crecimiento de la posguerra), 1973–2008 (de las crisis del petróleo a la gran recesión) y de 2008 al último año con todas las cifras. El primero empieza en el primer año del país con todas las cifras si es posterior a 1870; si un año de corte no tiene todas las cifras, se toma el más cercano (hasta tres años) que las tenga, y si no hay, el corte se quita.', '<b>Key periods.</b> 1870–1913 (first globalisation), 1913–1950 (the two world wars and the 1929 crisis), 1950–1973 (post-war growth), 1973–2008 (from the oil crises to the great recession) and from 2008 to the last year with every figure. The first starts in the country\'s first year with every figure if later than 1870; if a cut-off year lacks a figure, the nearest year (up to three) that has them is used, and if none, the cut is dropped.')}</p>`
    + `<p>${t('<b>Elasticidad de Tapio</b> (Tapio, 2005): la variación porcentual del CO2 ÷ la variación porcentual del PIB total entre los dos años de cada periodo. Ocho clases:', '<b>Tapio elasticity</b> (Tapio, 2005): the % change in CO2 ÷ the % change in total GDP between the two years of each period. Eight classes:')}</p>${listaTapio()}`
    + `<p class="nota">${t('El modo «desacoplamiento» de la página de análisis usa cinco clases con las tasas medias anuales; aquí se usan las ocho de Tapio, con la elasticidad del periodo.', 'The «decoupling» mode of the analysis page uses five classes with average annual rates; here Tapio\'s eight classes are used, with the elasticity of the period.')}</p>`);
  return dibujo;
}

// ═════════ 4 · recesiones: la figura 4 del artículo de green growth, para un país ═════════
const REC_EMI = {
  co2_fosil: { corto: t('CO2 fósil', 'fossil CO2'), nom: t('el CO2 fósil', 'fossil CO2'), bajo: t('bajó', 'fell'), u: 'Mt CO2', ref: 60, refC: 67, refN: 28 },
  co2e_total: { corto: t('todos los gases (CO2e)', 'all gases (CO2e)'), nom: t('las emisiones de todos los gases', 'emissions of all gases'), bajo: t('bajaron', 'fell'), u: 'Mt CO2e', ref: 40, refC: null, refN: null },
};
const REC_COL = { rec: '#15181e', cre: '#2d6ab0' };
// las cinco crisis con las ventanas del código publicado del artículo; cada caída cuenta en su segundo año
const CRISIS = [
  { k: 'guerras', es: t('guerras mundiales', 'world wars'), col: '#ee5a24', tramos: [[1914, 1921, t('I GM', 'WWI')], [1939, 1949, t('II GM', 'WWII')]] },
  { k: 'c1929', es: t('crisis de 1929', '1929 crisis'), col: '#e3a92f', tramos: [[1929, 1935, '1929']] },
  { k: 'petroleo', es: t('crisis del petróleo', 'oil crises'), col: '#6f8f3a', tramos: [[1973, 1975, t('petróleo', 'oil')], [1980, 1983, '']] },
  { k: 'c2008', es: t('crisis de 2008', '2008 crisis'), col: '#8c7aa8', tramos: [[2008, 2015, '2008']] },
  { k: 'covid', es: 'covid', col: '#a0572f', tramos: [[2020, 2021, 'covid']] },
];
const OTRAS = { k: 'otras', es: t('otras recesiones', 'other recessions'), col: '#646a73', tramos: [] };
const crisisDe = (y) => CRISIS.find((c) => c.tramos.some(([a, b]) => y >= a && y <= b)) || OTRAS;
// para cada año con las cuatro cifras (PIB y emisiones de ese año y del anterior): cambio de emisiones y si fue en recesión
function datosRec(isos, emi, pib, a0, a1) {
  const filas = [], porCrisis = new Map([...CRISIS, OTRAS].map((c) => [c.k, 0]));
  let rec = 0, cre = 0, nRec = 0, nCre = 0;
  for (const iso of isos) {
    for (let y = a0 + 1; y <= a1; y++) {
      const [g0, fg0] = val(pib, iso, y - 1), [g1, fg1] = val(pib, iso, y), [e0, fe0] = val(emi, iso, y - 1), [e1, fe1] = val(emi, iso, y);
      if (e0 == null || e1 == null || !(g0 > 0) || g1 == null) continue;
      const de = e1 - e0, dg = g1 - g0, est = (fg0 | fg1 | fe0 | fe1) & EST;
      filas.push({ iso, y, e0, e1, de, dg, pe: e0 > 0 ? 100 * (e1 / e0 - 1) : null, pg: 100 * (g1 / g0 - 1), est, c: crisisDe(y) });
      if (de < 0 && dg < 0) { rec += de; nRec++; porCrisis.set(crisisDe(y).k, porCrisis.get(crisisDe(y).k) + de); } else if (de < 0 && dg > 0) { cre += de; nCre++; }
    }
  }
  const tot = rec + cre;
  return { filas, porCrisis, rec, cre, nRec, nCre, pR: tot < 0 ? 100 * rec / tot : null, pC: rec < 0 ? 100 * (rec - porCrisis.get('otras')) / rec : null, pN: nRec + nCre ? 100 * nRec / (nRec + nCre) : null };
}
function barrasRec(cont, D, a0, a1, u) {
  cont.innerHTML = '';
  const fs = tamLetra(), W = Math.max(260, cont.clientWidth), H = Math.round(Math.max(240, Math.min(340, W * 0.36)));
  const caidas = D.filas.filter((r) => r.de < 0 && r.dg !== 0);
  const minV = Math.min(-1e-9, d3.min(caidas, (r) => r.de) || 0);
  const filaH = Math.round(fs.eje * 1.35), tr0 = [];
  CRISIS.forEach((c) => c.tramos.forEach(([a, b, l]) => { if (b >= a0 + 1 && a <= a1) tr0.push({ a: Math.max(a, a0 + 1), b: Math.min(b, a1), c, l }); }));
  // un rótulo por tramo con nombre (el segundo del petróleo va con el primero)
  const etq = [];
  tr0.forEach((o) => { if (!o.l) { const p = etq.at(-1); if (p && p.c === o.c) p.b = o.b; else etq.push({ ...o, l: o.c.tramos.find((q) => q[2])[2] }); } else etq.push({ ...o }); });
  const m = { r: Math.ceil(anchoTexto('0000', fs.eje) / 2 + 6), b: Math.ceil(fs.eje * 1.3 + 10) };
  const montaje = (nf) => {
    const y0 = nf * filaH + Math.round(fs.eje * 0.5);
    const y = d3.scaleLinear().domain([minV * 1.04, 0]).range([H - m.b, y0]).nice(nTicks(H - y0, fs));
    const ty = y.ticks(nTicks(H - y0, fs));
    m.l = Math.ceil(Math.max(d3.max(ty, (v) => anchoTexto(fmt(v), fs.eje)) + 12, anchoTexto('0000', fs.eje) / 2 + 6));
    const x = d3.scaleLinear([a0, a1], [m.l, W - m.r]);
    const puestas = [[[m.l - 2, m.l + anchoTexto(u, fs.eje, 'mono') + 10]], []]; let usadas = 1;
    const ee = etq.map((e) => {
      const cx = (x(e.a - 1) + x(e.b)) / 2, w = anchoTexto(e.l, fs.eje, 'txt', 700) + 8;
      let fila = puestas.findIndex((f) => f.every(([p0, p1]) => cx + w / 2 < p0 || cx - w / 2 > p1));
      if (fila < 0) fila = puestas.length - 1;
      puestas[fila].push([cx - w / 2, cx + w / 2]); usadas = Math.max(usadas, fila + 1);
      return { ...e, cx: Math.max(m.l + w / 2, Math.min(W - w / 2, cx)), fila };
    });
    return { y0, y, ty, x, ee, usadas };
  };
  let L = montaje(2); if (L.usadas < 2) L = montaje(1);
  const { y0, y, ty, x, ee } = L, abajo = H - m.b;
  const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
  const tr = tramas(svg);
  tr0.forEach((o) => { const xa = x(o.a - 1), xb = x(o.b); svg.append('rect').attr('x', xa).attr('width', Math.max(1, xb - xa)).attr('y', y0 - 3).attr('height', abajo - y0 + 3).attr('fill', o.c.col).attr('opacity', 0.15); });
  ee.forEach((e) => svg.append('text').attr('class', 'pa-banda').attr('x', e.cx).attr('y', e.fila * filaH + filaH * 0.74).attr('text-anchor', 'middle').attr('fill', d3.color(e.c.col).darker(0.6)).text(e.l));
  svg.append('text').attr('class', 'pa-u').attr('x', m.l).attr('y', filaH * 0.74).text(u);
  ejeY(svg, y, ty, m, W);
  caidas.forEach((r) => {
    const xa = x(r.y - 1), w = x(r.y) - xa, pad = w > 3 ? w * 0.14 : 0, bx = xa + pad / 2, bw = Math.max(0.9, w - pad);
    const top = y(0), alto = Math.max(0.6, y(r.de) - top), k = r.dg < 0 ? 'rec' : 'cre';
    svg.append('rect').attr('x', bx).attr('width', bw).attr('y', top).attr('height', alto).attr('fill', REC_COL[k]);
    if (ESTADO.est && r.est) svg.append('rect').attr('x', bx).attr('width', bw).attr('y', top).attr('height', alto).attr('fill', tr.est);
  });
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', '#15181e').attr('stroke-width', 1.3);
  ejeAnios(svg, x, abajo, fs.eje);
  const porY = new Map(D.filas.map((r) => [r.y, r]));
  const marco = svg.append('rect').attr('fill', 'none').attr('stroke', '#15181e').attr('pointer-events', 'none').style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', y0).attr('width', Math.max(1, W - m.l - m.r)).attr('height', Math.max(1, abajo - y0)).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const yr = Math.max(a0 + 1, Math.min(a1, Math.ceil(x.invert(d3.pointer(ev)[0])))), r = porY.get(yr);
      marco.attr('x', x(yr - 1)).attr('width', Math.max(1, x(yr) - x(yr - 1))).attr('y', y0).attr('height', abajo - y0).style('display', null);
      if (!r) { tip(`<b>${yr - 1} → ${yr}</b><div class="t-proc">${t('Sin las cuatro cifras', 'Not all four figures')}</div>`, ev); return; }
      const cr = crisisDe(yr);
      tip(`<b>${yr - 1} → ${yr}</b>${cr !== OTRAS ? ` <span class="t-gris">· ${cr.es}</span>` : ''}<div class="t-proc">${t('PIB', 'GDP')}: <span class="t-num">${conSigno(r.pg, 1)} %</span> · ${r.dg < 0 ? t('recesión', 'recession') : r.dg > 0 ? t('crecimiento', 'growth') : t('igual', 'flat')}</div><div class="t-proc">${t('Emisiones', 'Emissions')}: <span class="t-num">${conSigno(r.de)}</span> ${u}${r.pe != null ? ` (${conSigno(r.pe, 1)} %)` : ''}</div>${marcaTxt(r.est)}`, ev);
    })
    .on('mouseleave', () => { marco.style('display', 'none'); tip(null); });
}
// barras del reparto (100 %), en HTML para que se lean igual en el teléfono
function barraReparto(tit, partes) {
  const tot = d3.sum(partes, (p) => p.v); if (!(tot > 0)) return '';
  return `<div class="pa-rep"><p class="pa-rep-t">${tit}</p><div class="pa-rep-barra">${partes.filter((p) => p.v > 0).map((p) => { const q = 100 * p.v / tot; return `<i style="flex:${q.toFixed(3)};background:${p.col}" data-tip="${p.nom}: ${fmt(q, 0)} % · ${fmt(p.v)} ${p.u}"><span>${q >= 9 ? `${fmt(q, 0)} %` : ''}</span></i>`; }).join('')}</div>`
    + `<p class="pa-rep-ley">${partes.filter((p) => p.v > 0).map((p) => `<span><i class="cuad" style="background:${p.col}"></i>${p.nom} ${fmt(100 * p.v / tot, 0)} %</span>`).join('')}</p></div>`;
}
async function bloqueRec(caja, ctx) {
  const N = ctx.nom, iso = ctx.iso, pib = 'pib_total';
  let emi = 'co2_fosil';
  caja.innerHTML = `<div class="controles"><span class="pa-ctl-t">${t('Emisiones', 'Emissions')}</span>${pastillas('emi', Object.entries(REC_EMI).map(([k, r]) => [k, r.corto]), emi)}</div><div class="pa-zona"></div>`;
  const zona = caja.querySelector('.pa-zona');
  let dibujo = null;
  const montar = async () => {
    await paneles([emi, pib]);
    if (!ctx.vivo()) return;
    const Re = REC_EMI[emi], u = Re.u;
    const anios = d3.range(1750, 2025).filter((y) => val(emi, iso, y)[0] != null && val(pib, iso, y)[0] != null);
    if (anios.length < 3) { zona.innerHTML = sinCifras(t(`Sin años con PIB y emisiones a la vez para ${N}.`, `No years with GDP and emissions together for ${N}.`)); dibujo = null; return; }
    // el tramo del artículo empieza en 1820; aquí, desde 1820 o desde la primera cifra del país, hasta la última
    const a0 = Math.max(1820, anios[0]), a1 = anios.at(-1);
    const D = datosRec([iso], emi, pib, a0, a1), tot = D.rec + D.cre;
    const fR = D.filas.filter((r) => r.dg < 0), fC = D.filas.filter((r) => r.dg > 0);
    const med = (l) => { const v = l.map((r) => r.pe).filter((x) => x != null); return v.length ? d3.median(v) : null; };
    const mayor = d3.least(D.filas.filter((r) => r.de < 0 && r.dg < 0), (r) => r.de);
    const crisisFil = [...CRISIS, OTRAS].map((c) => ({ c, v: -D.porCrisis.get(c.k), n: D.filas.filter((r) => r.de < 0 && r.dg < 0 && r.c === c).length })).filter((q) => q.v > 0);
    const l1 = tot < 0 ? t(`Entre ${a0} y ${a1}, ${Re.nom} de ${N} ${Re.bajo} de un año al siguiente en ${D.nRec + D.nCre} de ${D.filas.length} años con las cuatro cifras. En los ${fR.length} años de recesión (el PIB cayó) ${Re.bajo} en ${D.nRec} y esas caídas suman el <b>${fmt(D.pR, 0)} %</b> de toda la caída (${fmt(-D.rec)} de ${fmt(-tot)} ${u}); en los ${fC.length} años de crecimiento ${Re.bajo} en ${D.nCre} (desacoplamiento absoluto), con el ${fmt(100 - D.pR, 0)} %.`,
      `Between ${a0} and ${a1}, ${N}'s ${Re.nom} fell from one year to the next in ${D.nRec + D.nCre} of ${D.filas.length} years with all four figures. In the ${fR.length} recession years (GDP fell) it fell in ${D.nRec}, and those falls add up to <b>${fmt(D.pR, 0)} %</b> of the whole fall (${fmt(-D.rec)} of ${fmt(-tot)} ${u}); in the ${fC.length} growth years it fell in ${D.nCre} (absolute decoupling), with ${fmt(100 - D.pR, 0)} %.`)
      : t(`Entre ${a0} y ${a1}, ${Re.nom} de ${N} no ${Re.bajo} ningún año con las cuatro cifras.`, `Between ${a0} and ${a1}, ${N}'s ${Re.nom} did not fall in any year with all four figures.`);
    const mR = med(fR), mC = med(fC);
    const l2 = mR != null && mC != null ? t(`Mediana del cambio anual de las emisiones: ${conSigno(mR, 1)} % en recesión y ${conSigno(mC, 1)} % creciendo.`, `Median annual change in emissions: ${conSigno(mR, 1)} % in recession and ${conSigno(mC, 1)} % with growth.`) : '';
    const l3 = D.pC != null ? t(`Las cinco grandes crisis suman el ${fmt(D.pC, 0)} % de la caída en recesión.${mayor ? ` La mayor caída fue de ${mayor.y - 1} a ${mayor.y}${mayor.c !== OTRAS ? ` (${mayor.c.es})` : ''}: ${conSigno(mayor.de)} ${u}${mayor.pe != null ? `, ${conSigno(mayor.pe, 1)} %` : ''}.` : ''}`,
      `The five great crises add up to ${fmt(D.pC, 0)} % of the fall in recession.${mayor ? ` The largest fall was from ${mayor.y - 1} to ${mayor.y}${mayor.c !== OTRAS ? ` (${mayor.c.es})` : ''}: ${conSigno(mayor.de)} ${u}${mayor.pe != null ? `, ${conSigno(mayor.pe, 1)} %` : ''}.` : ''}`) : '';
    const tabla = `<div class="pa-tabla-caja"><table class="che pa-t"><thead><tr><th></th><th>${t('Años', 'Years')}</th><th>${t('Con caída de emisiones', 'With falling emissions')}</th><th>${t('Suma de las caídas', 'Sum of falls')}</th><th>${t('Mediana del cambio anual', 'Median annual change')}</th></tr></thead><tbody>`
      + [[t('en recesión (cae el PIB)', 'in recession (GDP falls)'), fR, D.nRec, D.rec, mR, REC_COL.rec], [t('creciendo (sube el PIB)', 'with growth (GDP rises)'), fC, D.nCre, D.cre, mC, REC_COL.cre]]
        .map(([l, f, n, s, md, col]) => `<tr><td><i class="cuad" style="background:${col}"></i>${l}</td><td class="n">${f.length}</td><td class="n">${n}</td><td class="n">${fmt(-s)} ${u}</td><td class="n">${md == null ? '—' : `${conSigno(md, 1)} %`}</td></tr>`).join('')
      + `</tbody></table></div>`;
    const reparto = (tot < 0 ? barraReparto(t(`Toda la caída, ${a0}–${a1}`, `The whole fall, ${a0}–${a1}`), [{ nom: t('en recesión', 'in recession'), v: -D.rec, col: REC_COL.rec, u }, { nom: t('creciendo', 'with growth'), v: -D.cre, col: REC_COL.cre, u }]) : '')
      + (D.rec < 0 ? barraReparto(t('La caída en recesión, por crisis', 'The fall in recession, by crisis'), crisisFil.map((q) => ({ nom: q.c.es, v: q.v, col: q.c.col, u }))) : '');
    const cita = `<p class="pa-cita">${t('Figura 4 de', 'Fig. 4 of')} <b>Infante-Amate, Travieso ${t('y', 'and')} Aguilera (2025)</b>, <i>Nature Communications</i> 16, 3766 (<a href="https://doi.org/10.1038/s41467-025-58777-4" target="_blank" rel="noopener">doi:10.1038/s41467-025-58777-4</a>), ${t(`rehecha con los datos de CHE para ${N}.`, `remade with CHE data for ${N}.`)} ${botonV('rec:nov', t('Novedades respecto al artículo', 'Updates since the paper'))}</p>`;
    const href = `analisis.html?am=recesiones&remi=${emi}&rpib=${pib}&rpa=elegidos&a0=${Math.max(1750, Math.min(2019, a0))}&a1=${Math.min(2024, a1)}&p=${iso}${qEst()}`;
    zona.innerHTML = `<div class="grafica"><p class="g-titulo">${t('Caídas de las emisiones de un año al siguiente', 'Falls in emissions from one year to the next')}</p><p class="g-sub">${t('Cada barra es lo que bajaron las emisiones ese año; los años en que subieron no tienen barra. Bandas: las cinco grandes crisis.', 'Each bar is how much emissions fell that year; years in which they rose have no bar. Bands: the five great crises.')}</p>`
      + `<div class="leyenda"><span><i class="cuad" style="background:${REC_COL.rec}"></i>${t('con el PIB cayendo (recesión)', 'with GDP falling (recession)')}</span><span><i class="cuad" style="background:${REC_COL.cre}"></i>${t('con el PIB creciendo (desacoplamiento absoluto)', 'with GDP growing (absolute decoupling)')}</span>${ESTADO.est ? `<span><i class="cuad rayado oscuro"></i>${t('con alguna cifra estimada', 'with an estimated figure')}</span>` : ''}</div>`
      + `<div class="lienzo"></div>${cita}<div class="pa-reps">${reparto}</div></div>`
      + `<div class="pa-leer"><p>${l1}</p>${l2 || l3 ? `<p>${l2} ${l3}</p>` : ''}</div>${tabla}`
      + `<p class="nota pa-nota">${t('Cuentas del visor: cada año, el PIB total y las emisiones frente a los del año anterior, solo si hay cifra en los dos años; recesión = PIB menor que el del año anterior; la caída es la diferencia de emisiones entre los dos años; los repartos son sumas de esas caídas ÷ la caída total; la mediana es la de la variación % de las emisiones de un año al siguiente. Nada se rellena. ', 'Viewer computations: each year, total GDP and emissions against the previous year\'s, only when both years have figures; recession = GDP below the previous year\'s; the fall is the difference in emissions between the two years; the splits are sums of those falls ÷ the whole fall; the median is that of the % change in emissions from one year to the next. Nothing is filled. ')}${ESTADO.est ? t('El PIB total la base lo marca entero como estimado: con «señalar lo estimado», todas las barras salen rayadas.', 'The dataset flags total GDP as estimated throughout: with «mark estimated figures», every bar is hatched.') : ''}</p>`
      + `<p class="pa-pie">${botonV('rec:como', t('¿Cómo se hace la figura?', 'How is the figure made?'))}${enlace(href, t('Recesiones en análisis', 'Recessions in analysis'))}</p>`;
    zona.querySelectorAll('.pa-rep-barra i').forEach((el) => { el.addEventListener('mousemove', (ev) => tip(el.dataset.tip, ev)); el.addEventListener('mouseleave', () => tip(null)); });
    const cont = zona.querySelector('.lienzo');
    dibujo = () => pintar(cont, () => barrasRec(cont, D, a0, a1, u));
    dibujo();
  };
  caja.querySelector('[data-pa="emi"]').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.dataset.k === emi) return;
    emi = b.dataset.k; caja.querySelectorAll('[data-pa="emi"] button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    montar();
  });
  VENT['rec:como'] = () => ventana(t('Cómo se hace la figura', 'How the figure is made'), `<p>${t('Como en la figura 4 del artículo, pero para un solo país: cada año, el PIB total y las emisiones se comparan con los del año anterior, solo si hay cifra en los dos años. Un año es de recesión si el PIB es menor que el del año anterior. Cada barra es lo que bajaron las emisiones ese año: en negro, con el PIB cayendo; en azul, con el PIB creciendo (desacoplamiento absoluto). La barra entre dos años del eje es el cambio del uno al otro.', 'As in Fig. 4 of the paper, but for a single country: each year, total GDP and emissions are compared with the previous year\'s, only when both years have figures. A year is a recession year if GDP is below the previous year\'s. Each bar is how much emissions fell that year: black with GDP falling, blue with GDP growing (absolute decoupling). The bar between two years on the axis is the change from one to the other.')}</p>`
    + `<p>${t('Debajo, el reparto de toda la caída del periodo entre recesión y crecimiento, y el de la caída en recesión entre las cinco grandes crisis, con las ventanas de años del código publicado con el artículo: guerras mundiales 1914–1921 y 1939–1949, 1929–1935, petróleo 1973–1975 y 1980–1983, 2008–2015 y covid 2020–2021, con cada caída contada en su segundo año.', 'Below, the split of the whole fall in the period between recession and growth, and of the fall in recession between the five great crises, with the year windows of the code published with the paper: world wars 1914–1921 and 1939–1949, 1929–1935, oil 1973–1975 and 1980–1983, 2008–2015 and covid 2020–2021, each fall counted in its second year.')}</p>`
    + `<p>${t('La mediana del cambio anual es la de la variación porcentual de las emisiones de un año al siguiente, en los años de recesión y en los de crecimiento. <b>Todos los gases</b> incluye el flujo neto de usos del suelo, como el artículo, aunque oscila mucho de un año a otro. El periodo va de 1820 (el del artículo) o de la primera cifra del país hasta la última.', 'The median annual change is that of the % change in emissions from one year to the next, in recession years and in growth years. <b>All gases</b> includes the net land-use flux, as in the paper, although it swings a lot from year to year. The period runs from 1820 (the paper\'s) or the country\'s first figure to its last.')}</p>`);
  VENT['rec:nov'] = async () => {
    const tit = t('Novedades respecto al artículo', 'Updates since the paper');
    ventana(tit, `<p class="cargando">${t('Calculando…', 'Computing…')}</p>`);
    await paneles(['co2_fosil', 'co2e_total', 'pib_total']);
    if (!dlg.open) return;
    const isos = ctx.indice.map((p) => p.iso3);
    const Fm = datosRec(isos, 'co2_fosil', 'pib_total', 1820, 2022), Gm = datosRec(isos, 'co2e_total', 'pib_total', 1820, 2022);
    const Fp = datosRec([iso], emi, 'pib_total', 1820, 2022);
    const p0 = (v) => (v == null ? '—' : `${fmt(v, 0)}&nbsp;%`);
    const fila = (txt, ref, che) => `<tr><td>${txt}</td><td class="n">${p0(ref)}</td><td class="n"><b>${p0(che)}</b></td></tr>`;
    ventana(tit, `<p>${t(`La figura del artículo suma todos los países del mundo; la de esta ficha es solo la de ${N}. Con el mismo tramo (1820–2022), el PIB total y todos los países con cifra, las cifras del mundo cambian así con los datos de CHE:`, `The paper's figure adds up every country in the world; this sheet's is ${N}'s alone. With the same span (1820–2022), total GDP and all countries with figures, the world numbers change as follows with CHE data:`)}</p>`
      + `<div class="pa-tabla-caja"><table class="che pa-t"><thead><tr><th></th><th>${t('artículo', 'paper')}</th><th>CHE</th></tr></thead><tbody>`
      + fila(t('Parte de la caída del CO2 fósil ocurrida en recesión', 'Share of the fall in fossil CO2 that happened in recessions'), REC_EMI.co2_fosil.ref, Fm.pR)
      + fila(t('De esa caída en recesión, parte en las cinco grandes crisis', 'Of that fall in recessions, share in the five great crises'), REC_EMI.co2_fosil.refC, Fm.pC)
      + fila(t('Casos de caída del CO2 fósil que fueron en recesión', 'Cases of falling fossil CO2 that were in recessions'), REC_EMI.co2_fosil.refN, Fm.pN)
      + fila(t('Parte de la caída de todos los gases ocurrida en recesión', 'Share of the fall in all gases that happened in recessions'), REC_EMI.co2e_total.ref, Gm.pR)
      + `</tbody></table></div>`
      + (Fp.pR != null ? `<p>${t(`${N} en 1820–2022 (${REC_EMI[emi].corto}): el ${p0(Fp.pR)} de su caída fue en recesión, el ${p0(Fp.pC)} de esa caída en las cinco crisis y el ${p0(Fp.pN)} de sus casos de caída fueron en recesión.`, `${N} in 1820–2022 (${REC_EMI[emi].corto}): ${p0(Fp.pR)} of its fall happened in recessions, ${p0(Fp.pC)} of that fall in the five crises, and ${p0(Fp.pN)} of its cases of falling emissions were in recessions.`)}</p>` : '')
      + `<h3>${t('Por qué cambian', 'Why they change')}</h3><ul>`
      + `<li><b>${t('Emisiones nuevas', 'New emissions')}</b>: ${t('el artículo tomó el CO2 fósil del Global Carbon Project, el CO2 de usos del suelo de Jones y otros, y el metano y el óxido nitroso de PRIMAP-hist; aquí las emisiones son las reestimaciones de CHE desde los registros históricos, con otros países y años con cifra.', 'the paper took fossil CO2 from the Global Carbon Project, land-use CO2 from Jones et al., and methane and nitrous oxide from PRIMAP-hist; here emissions are CHE\'s re-estimates from historical records, with other countries and years covered.')}</li>`
      + `<li><b>${t('Otro PIB', 'Another GDP')}</b>: ${t('el artículo usó el Maddison Project; aquí, el panel de PIB de CHE construido sobre el Maddison Project 2023. Un año cambia de lado si cambia el signo del crecimiento del PIB.', 'the paper used the Maddison Project; here, CHE\'s GDP panel built on the Maddison Project 2023. A year changes side if the sign of GDP growth changes.')}</li>`
      + `<li><b>${t('Caída bruta y neta', 'Gross and net fall')}</b>: ${t('el artículo cuenta la caída neta (descontando lo que subieran a la vez otras emisiones del país) y dice que con la bruta el resultado apenas cambia; aquí se cuenta la caída bruta de la serie elegida.', 'the paper counts the net fall (net of any simultaneous rise in the country\'s other emissions) and says the gross fall barely changes the result; here the gross fall of the chosen series is counted.')}</li></ul>`
      + `<p class="nota">${t('Cifras de CHE calculadas en el momento con los datos provisionales de ahora; cambiarán cuando cambien los datos. Las cifras del artículo son las publicadas.', 'CHE figures computed on the spot with the current provisional data; they will change when the data change. The paper\'s figures are as published.')}</p>`);
  };
  await montar();
  // la leyenda y la nota dicen si se señala lo estimado: al cambiarlo se rehace el bloque (los datos ya están cargados)
  return () => dibujo && montar();
}

// ═════════ 5 · IDH (CHE) y emisiones: la trayectoria del país, con los demás países de fondo ═════════
function dispersionIDH(cont, tray, fondo, Yb, N) {
  cont.innerHTML = '';
  const fs = tamLetra(), W = Math.max(260, cont.clientWidth), H = Math.round(Math.max(280, Math.min(460, W * 0.5)));
  const xs = [...tray, ...fondo].map((d) => d.x), ys = [...tray, ...fondo].map((d) => d.y);
  const xlo = d3.min(xs) * 0.8, xhi = d3.max(xs) * 1.25;
  const ylo = Math.max(0, Math.floor((d3.min(ys) - 0.03) * 10) / 10), yhi = Math.min(1, Math.ceil((d3.max(ys) + 0.02) * 10) / 10);
  const ny = nTicks(H, fs), y = d3.scaleLinear([ylo, yhi]).nice(ny), ty = y.ticks(ny);
  const m = { t: Math.ceil(fs.eje * 1.25 + 8), r: Math.ceil(anchoTexto(fmt(xhi), fs.eje) / 2 + 6), b: Math.ceil(fs.eje * 2.6 + 12), l: Math.ceil(d3.max(ty, (v) => anchoTexto(fmt(v), fs.eje)) + 12) };
  y.range([H - m.b, m.t]);
  const x = d3.scaleLog([xlo, xhi], [m.l, W - m.r]);
  const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
  ejeY(svg, y, ty, m, W, (v) => fmt(v, 1));
  const tx = marcasLog(xlo, xhi, W - m.l - m.r, fs.eje);
  svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(tx).tickSize(-(H - m.b - m.t)).tickFormat(''));
  svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(tx).tickFormat((v) => fmt(v)).tickSizeOuter(0));
  svg.append('text').attr('class', 'pa-u').attr('x', W - m.r).attr('y', H - Math.round(fs.eje * 0.3)).attr('text-anchor', 'end').text(t('t de CO2 fósil por habitante (escala log)', 't of fossil CO2 per person (log scale)'));
  svg.append('text').attr('class', 'pa-u').attr('x', 0).attr('y', Math.ceil(fs.eje)).text(t('IDH (CHE)', 'HDI (CHE)'));
  // los demás países en el último año, tenues
  svg.append('g').selectAll('circle').data(fondo).join('circle').attr('cx', (d) => x(d.x)).attr('cy', (d) => y(d.y)).attr('r', Math.max(2.4, fs.eje * 0.22))
    .attr('fill', '#a9adb3').attr('fill-opacity', 0.45).attr('stroke', '#8a8f98').attr('stroke-opacity', 0.5);
  // la trayectoria del país, año a año; se corta donde falta un año
  const segs = []; let cur = [];
  tray.forEach((d, i) => { if (i && d.a !== tray[i - 1].a + 1) { if (cur.length) segs.push(cur); cur = []; } cur.push(d); });
  if (cur.length) segs.push(cur);
  const linea = d3.line().x((d) => x(d.x)).y((d) => y(d.y));
  segs.forEach((s) => svg.append('path').attr('d', linea(s)).attr('fill', 'none').attr('stroke', '#ee5a24').attr('stroke-width', Math.max(2, fs.eje / 6)).attr('stroke-linejoin', 'round').attr('opacity', 0.9));
  svg.append('g').selectAll('circle').data(tray).join('circle').attr('cx', (d) => x(d.x)).attr('cy', (d) => y(d.y)).attr('r', Math.max(1.8, fs.eje * 0.15))
    .attr('fill', (d) => (ESTADO.est && d.e & EST ? '#fff' : '#ee5a24')).attr('stroke', '#c4421a').attr('stroke-width', 0.8);
  // años con rótulo: el primero, el último y los de cada medio siglo, sin pisarse
  const ult = tray.at(-1), primero = tray[0];
  const marcados = tray.filter((d) => d === primero || d === ult || d.a % 50 === 0);
  const puestas = [];
  marcados.forEach((d) => {
    const txt = d === ult ? `${N} ${d.a}` : `${d.a}`, w = anchoTexto(txt, fs.eje, 'txt', 700) + 4, hh = fs.eje * 1.2, px = x(d.x), py = y(d.y);
    const cands = [[px + 7, py - hh * 0.6, 'start'], [px - 7, py - hh * 0.6, 'end'], [px + 7, py + hh * 0.7, 'start'], [px - 7, py + hh * 0.7, 'end']];
    const caja = ([cx, cy, a]) => ({ x0: a === 'start' ? cx : cx - w, x1: a === 'start' ? cx + w : cx, y0: cy - hh / 2, y1: cy + hh / 2 });
    const choca = (b) => b.x0 < m.l || b.x1 > W - 2 || b.y0 < m.t - 4 || b.y1 > H - m.b || puestas.some((q) => b.x0 < q.x1 && b.x1 > q.x0 && b.y0 < q.y1 && b.y1 > q.y0);
    const c = cands.find((q) => !choca(caja(q))); if (!c) return;
    puestas.push(caja(c));
    svg.append('circle').attr('cx', px).attr('cy', py).attr('r', Math.max(3.4, fs.eje * 0.3)).attr('fill', d === ult ? '#15181e' : '#ee5a24').attr('stroke', '#fff').attr('stroke-width', 1.2);
    svg.append('text').attr('class', `pa-etq${d === ult ? ' pa-negrita' : ''}`).attr('x', c[0]).attr('y', c[1]).attr('dy', '0.35em').attr('text-anchor', c[2]).text(txt);
  });
  // lectura al pasar el ratón: el punto más cercano
  const pts = [...fondo.map((d) => ({ ...d, f: true })), ...tray];
  const del = d3.Delaunay.from(pts, (d) => x(d.x), (d) => y(d.y));
  const aro = svg.append('circle').attr('r', 6).attr('fill', 'none').attr('stroke', '#15181e').attr('stroke-width', 1.5).style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const [px, py] = d3.pointer(ev), d = pts[del.find(px, py)];
      if (!d || Math.hypot(x(d.x) - px, y(d.y) - py) > 30) { aro.style('display', 'none'); tip(null); return; }
      aro.attr('cx', x(d.x)).attr('cy', y(d.y)).style('display', null);
      tip(`<b>${d.f ? d.nom : N}</b> · ${d.f ? Yb : d.a}<br>${t('IDH (CHE)', 'HDI (CHE)')}: <span class="t-num">${fmt(d.y, 3)}</span><br>${t('CO2 fósil por habitante', 'Fossil CO2 per person')}: <span class="t-num">${fmt(d.x)}</span> t${marcaTxt(d.e)}`, ev);
    })
    .on('mouseleave', () => { aro.style('display', 'none'); tip(null); });
}
async function bloqueIDH(caja, ctx) {
  await paneles(['idh', 'co2_fosil', 'pob']);
  if (!ctx.vivo()) return;
  const N = ctx.nom, iso = ctx.iso, pcF = porHab('co2_fosil');
  const punto = (i, y) => { const [h, eh] = val('idh', i, y), [c, ec] = pcF(i, y); return h != null && c > 0 ? { a: y, x: c, y: h, e: eh | ec } : null; };
  const tray = d3.range(1750, 2025).map((y) => punto(iso, y)).filter(Boolean);
  if (tray.length < 2) { caja.innerHTML = sinCifras(t(`Sin años con IDH (CHE) y CO2 por habitante a la vez para ${N}.`, `No years with HDI (CHE) and CO2 per person together for ${N}.`)); return; }
  const Yb = tray.at(-1).a, yo = tray.at(-1), p0 = tray[0];
  const fondo = ctx.indice.filter((p) => p.iso3 !== iso).map((p) => { const d = punto(p.iso3, Yb); return d ? { ...d, nom: nombre(p), iso: p.iso3 } : null; }).filter(Boolean);
  const mx = d3.greatest(tray, (d) => d.x);
  const mejor = fondo.filter((d) => d.y > yo.y), menos = mejor.filter((d) => d.x < yo.x);
  const l1 = t(`De ${p0.a} a ${Yb}, el IDH (CHE) de ${N} pasó de ${fmt(p0.y, 3)} a ${fmt(yo.y, 3)}, y su CO2 fósil por habitante, de ${fmt(p0.x)} a ${fmt(yo.x)} t${mx.a !== Yb ? ` (máximo en ${mx.a}: ${fmt(mx.x)} t)` : ''}.`,
    `From ${p0.a} to ${Yb}, ${N}'s HDI (CHE) went from ${fmt(p0.y, 3)} to ${fmt(yo.y, 3)}, and its fossil CO2 per person from ${fmt(p0.x)} to ${fmt(yo.x)} t${mx.a !== Yb ? ` (peak in ${mx.a}: ${fmt(mx.x)} t)` : ''}.`);
  const l2 = mejor.length ? t(`En ${Yb}, de ${fondo.length + 1} países con las dos cifras, ${mejor.length} tienen un IDH (CHE) más alto que ${N}; ${menos.length} de ellos emiten menos CO2 fósil por habitante.`, `In ${Yb}, of ${fondo.length + 1} countries with both figures, ${mejor.length} have a higher HDI (CHE) than ${N}; ${menos.length} of them emit less fossil CO2 per person.`)
    : t(`En ${Yb}, ningún país de los ${fondo.length + 1} con las dos cifras tiene un IDH (CHE) más alto que ${N}.`, `In ${Yb}, no country of the ${fondo.length + 1} with both figures has a higher HDI (CHE) than ${N}.`);
  const render = () => {
    const href = `analisis.html?am=relaciones&x=co2_fosil_pc&y=idh&lx=1&ly=0&a=${Math.max(1800, Math.min(2023, Yb))}&p=${iso}${qEst()}`;
    caja.innerHTML = `<div class="grafica"><p class="g-titulo">${t('IDH (CHE) frente a CO2 fósil por habitante', 'HDI (CHE) against fossil CO2 per person')}</p><p class="g-sub">${t(`Línea: ${N}, año a año (${p0.a}–${Yb}). Puntos grises: los demás países en ${Yb}.`, `Line: ${N}, year by year (${p0.a}–${Yb}). Grey points: the other countries in ${Yb}.`)}</p>`
      + `<div class="leyenda"><span><i style="border-top:2.5px solid #ee5a24"></i>${N}</span><span><i class="cuad" style="background:#c9cbcf"></i>${t(`otros países, ${Yb}`, `other countries, ${Yb}`)}</span>${ESTADO.est ? `<span><i class="cuad hueco"></i>${t('alguna cifra estimada', 'an estimated figure')}</span>` : ''}</div><div class="lienzo"></div></div>`
      + `<div class="pa-leer"><p>${l1}</p><p>${l2}</p></div>`
      + `<p class="nota pa-nota">${t('Cuentas del visor: CO2 fósil por habitante (÷ la población de la base del mismo año) y el recuento de países con más IDH y menos CO2 por habitante. IDH (CHE): la fórmula del PNUD aplicada a los componentes históricos de Prados de la Escosura; la base lo da entero como estimación. ', 'Viewer computations: fossil CO2 per person (÷ the dataset population of the same year) and the count of countries with higher HDI and lower CO2 per person. HDI (CHE): the UNDP formula applied to Prados de la Escosura\'s historical components; the dataset gives it as an estimate throughout. ')}${ESTADO.est ? t('Por eso, con «señalar lo estimado», todos los puntos salen huecos.', 'So with «mark estimated figures», every point is hollow.') : ''}</p>`
      + `<p class="pa-pie">${botonV('idh:como', t('¿Cómo se lee?', 'How to read it?'))}${enlace(href, t('Relaciones en análisis', 'Relationships in analysis'))}</p>`;
    const cont = caja.querySelector('.lienzo');
    pintar(cont, () => dispersionIDH(cont, tray, fondo, Yb, N));
  };
  render();
  VENT['idh:como'] = () => ventana(t('Desarrollo humano y emisiones', 'Human development and emissions'), `<p>${t(`Cada punto de la línea es un año de ${N}: su CO2 fósil por habitante (el CO2 fósil ÷ la población de la base de ese año) y su IDH (CHE). La línea se corta donde falta alguna cifra. Los puntos grises son los demás países en ${Yb}.`, `Each point on the line is a year of ${N}: its fossil CO2 per person (fossil CO2 ÷ the dataset population of that year) and its HDI (CHE). The line breaks where a figure is missing. Grey points are the other countries in ${Yb}.`)}</p>`
    + `<p>${t('El IDH (CHE) es la fórmula del PNUD aplicada a los componentes históricos de Prados de la Escosura (renta, esperanza de vida y escolarización), con los huecos rellenados por la base y marcados: la base lo da entero como estimación.', 'HDI (CHE) is the UNDP formula applied to Prados de la Escosura\'s historical components (income, life expectancy and schooling), with gaps filled by the dataset and flagged: the dataset gives it as an estimate throughout.')}</p>`
    + `<p>${t('El CO2 va en escala logarítmica: cada marca multiplica la anterior. Una línea que sube hacia la izquierda es más desarrollo humano con menos CO2 por habitante; hacia la derecha, con más.', 'CO2 is on a log scale: each tick multiplies the previous one. A line rising to the left means more human development with less CO2 per person; to the right, with more.')}</p>`);
  return render;
}

// ═════════ montaje de la sección ═════════
const BLOQUES = [
  { id: 'pa-mundo', kick: t('Su lugar en el mundo', 'Its place in the world'), preg: t('¿Emite más o menos por habitante que el mundo, su región y su grupo de renta?', 'Does it emit more or less per person than the world, its region and its income group?'), fn: bloqueMundo },
  { id: 'pa-resp',kick: t('Responsabilidad histórica', 'Historical responsibility'), preg: t('¿Ha emitido más o menos de lo que le tocaría?', 'Has it emitted more or less than its share?'), fn: bloqueResp },
  { id: 'pa-int', kick: t('Intensidad de carbono', 'Carbon intensity'), preg: t('¿Cuánto CO2 por unidad de PIB y de energía?', 'How much CO2 per unit of GDP and of energy?'), fn: bloqueInt },
  { id: 'pa-kaya', kick: t('Factores (Kaya) y desacoplamiento (Tapio)', 'Drivers (Kaya) and decoupling (Tapio)'), preg: t('¿Qué movió sus emisiones y cuándo compensó la eficiencia el crecimiento?', 'What drove its emissions, and when did efficiency offset growth?'), fn: bloqueKaya },
  { id: 'pa-rec', kick: t('Recesiones y crisis', 'Recessions and crises'), preg: t('¿Cuánto bajaron sus emisiones en recesión y cuánto creciendo?', 'How much did its emissions fall in recessions, and how much while growing?'), fn: bloqueRec },
  { id: 'pa-idh', kick: t('Desarrollo humano y emisiones', 'Human development and emissions'), preg: t('¿Cuánto CO2 por habitante ha acompañado su IDH?', 'How much CO2 per person has come with its HDI?'), fn: bloqueIDH },
];

// sec: la sección ya creada por la ficha (con su título y su entradilla); ctx: { iso, core, indice }
export function montarAnalisis(sec, { iso, core, indice }) {
  const yo = ++turno;
  if (obsSec) obsSec.disconnect();
  REDIBUJA.clear();
  const ctx = { iso, core, indice, nom: nombre(core), vivo: () => yo === turno && sec.isConnected };
  sec.classList.add('pa');
  sec.insertAdjacentHTML('beforeend', `<div class="pa-est"><label><input type="checkbox" class="pa-est-c"${ESTADO.est ? ' checked' : ''}> ${t('señalar lo estimado', 'mark estimated figures')}</label><button type="button" class="pa-info" data-v="est" aria-haspopup="dialog" aria-label="${t('¿Qué es lo estimado?', 'What are estimated figures?')}" title="${t('¿Qué es lo estimado?', 'What are estimated figures?')}">?</button></div>`
    + `<nav class="pa-indice" aria-label="${t('Análisis de la ficha', 'Analyses in this sheet')}">${BLOQUES.map((b, i) => `<a href="#${b.id}"><span class="num">${i + 1}</span>${b.kick}</a>`).join('')}</nav>`
    + BLOQUES.map((b, i) => `<article class="pa-bloque" id="${b.id}"><header class="pa-cab"><span class="pa-n">${i + 1}</span><div><p class="pa-kick">${b.kick}</p><h3>${b.preg}</h3></div></header><div class="pa-cuerpo"><p class="cargando">${t('Se carga al llegar aquí…', 'Loads when you get here…')}</p></div></article>`).join(''));
  sec.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b && VENT[b.dataset.v]) VENT[b.dataset.v](); });
  // «señalar lo estimado»: se redibujan los bloques ya dibujados y los enlaces llevan la opción a análisis
  sec.querySelector('.pa-est-c').addEventListener('change', (e) => {
    ESTADO.est = e.target.checked;
    sec.querySelectorAll('a.pa-ir').forEach((a) => { a.href = a.href.replace(/&est=1/g, '') + (ESTADO.est ? '&est=1' : ''); });
    REDIBUJA.forEach((fn) => fn());
  });
  // los datos, solo cuando la sección se acerca a la pantalla; un bloque detrás de otro
  let empezado = false;
  const cargarTodo = async () => {
    if (empezado) return; empezado = true;
    for (const b of BLOQUES) {
      if (!ctx.vivo()) return;
      const caja = sec.querySelector(`#${b.id} .pa-cuerpo`);
      caja.innerHTML = `<p class="cargando">${t('Cargando…', 'Loading…')}</p>`;
      try {
        const redibuja = await b.fn(caja, ctx);
        if (typeof redibuja === 'function' && ctx.vivo()) REDIBUJA.add(() => { redibuja(); });
      } catch (err) {
        console.error(err);
        if (ctx.vivo()) caja.innerHTML = sinCifras(t('No se pudo dibujar este análisis.', 'This analysis could not be drawn.'));
      }
    }
  };
  obsSec = new IntersectionObserver((ents) => { if (ents.some((e) => e.isIntersecting)) { obsSec.disconnect(); cargarTodo(); } }, { rootMargin: '400px 0px' });
  obsSec.observe(sec);
}
