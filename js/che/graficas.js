// CHE · gráficas con procedencia por año. Regla de dibujo (docs/DISENO.md):
//   observado o tomado de base publicada: trazo continuo · derivado: continuo fino
//   tomado de una base que lo estima (PRIMAP): punteado · estimado aquí: discontinuo
//   sin dato: hueco, nunca una recta ni un cero.
import { ESTILO, COLOR_ESTADO, fmt, t, tip, cargar } from './comun.js';

let C = null;
export async function prepararCodigos() { C = await cargar('codigos.json'); return C; }

// ───────── letra de las gráficas y eje de años ─────────
// Juan, 2-dic-2026: «en pantallas gigantes se ve muy pequeño todo» y «eje x siempre primer y último año abajo».
// La letra sale de --fs-eje y --fs-ley (css/che.css, crecen con la pantalla); los márgenes se calculan con el ancho
// real del texto para que ninguna etiqueta se corte.
let sonda = null;
export function tamLetra() {
  if (!sonda) {
    sonda = document.createElement('span');
    sonda.setAttribute('aria-hidden', 'true');
    sonda.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;pointer-events:none';
    document.body.append(sonda);
  }
  sonda.style.fontSize = 'var(--fs-eje)';
  const eje = parseFloat(getComputedStyle(sonda).fontSize) || 12;
  sonda.style.fontSize = 'var(--fs-ley)';
  const ley = parseFloat(getComputedStyle(sonda).fontSize) || 13;
  return { eje, ley };
}
const FAMILIA = { mono: '"IBM Plex Mono", ui-monospace, Consolas, monospace', txt: '"IBM Plex Sans", system-ui, "Segoe UI", sans-serif', slab: 'Rokkitt, Rockwell, Georgia, serif' };
let lienzoMedida = null;
export function anchoTexto(txt, px, familia = 'mono', peso = 400) {
  lienzoMedida ||= document.createElement('canvas').getContext('2d');
  lienzoMedida.font = `${peso} ${px}px ${FAMILIA[familia] || familia}`;
  const w = lienzoMedida.measureText(String(txt)).width;
  // la mono de CHE (IBM Plex Mono) mide 0,6 em por letra; si aún no ha cargado, no se mide de menos
  return familia === 'mono' ? Math.max(w, String(txt).length * px * 0.6) : w;
}
// marcas del eje de años: siempre el primero y el último; fuera las intermedias que los pisarían
export function ticksAnios(x0, x1, iw, px, k = iw / Math.max(1, x1 - x0)) {
  if (!(x1 > x0)) return [x0];
  const wl = anchoTexto('0000', px);
  const lejos = (wl * 1.3) / k;                      // años de distancia para que dos etiquetas no se toquen
  if (x1 - x0 < lejos) return [x1];
  const n = Math.max(1, Math.floor(iw / (wl * 2.1)));
  // tampoco se deja una marca a menos de medio paso de los extremos: el eje no se aprieta en las puntas
  const hueco = Math.max(lejos, d3.tickStep(x0, x1, n) * 0.6);
  const mid = d3.ticks(x0, x1, n).filter((v) => Number.isInteger(v) && v - x0 >= hueco && x1 - v >= hueco);
  return [x0, ...mid, x1];
}
// eje de años abajo con ticksAnios; devuelve el grupo
export function ejeAnios(svg, x, yPos, px, clase = 'eje') {
  const [x0, x1] = x.domain(), iw = Math.abs(x.range()[1] - x.range()[0]);
  return svg.append('g').attr('class', clase).attr('transform', `translate(0,${yPos})`)
    .call(d3.axisBottom(x).tickValues(ticksAnios(x0, x1, iw, px)).tickFormat(d3.format('d')).tickSizeOuter(0));
}
// cuántas marcas caben en el eje vertical con esta letra (hasta 5): en las gráficas bajas no se pisan
const nTicksY = (H, fs) => Math.max(2, Math.min(5, Math.floor((H - fs.eje * 3.2 - 18) / (fs.eje * 2.4))));
// márgenes de una gráfica con eje de años abajo y cifras a la izquierda
function margenes(ty, fmtY, fs, unidad) {
  const largo = d3.max(ty, (v) => anchoTexto(fmtY(v), fs.eje)) || 20;
  const wAnio = anchoTexto('0000', fs.eje);
  return {
    t: unidad ? Math.ceil(fs.eje * 1.25 + 8) : Math.ceil(fs.eje * 0.6 + 4),
    r: Math.ceil(wAnio / 2 + 4),
    b: Math.ceil(fs.eje * 1.3 + 10),
    l: Math.ceil(Math.max(largo + 12, wAnio / 2 + 2)),
  };
}

const DIBUJO = (e) => (e === 'est' ? 'est' : ['pub_est', 'relleno', 'reparto'].includes(e) ? 'pubest' : ['der', 'tot_est', 'cuota'].includes(e) ? 'der' : e === 'sin' ? 'sin' : 'obs');
const DASH = { obs: null, der: null, pubest: '1.5 3.2', est: '6 3.5' };
const ANCHO = { obs: 2.4, der: 1.5, pubest: 2.3, est: 2.2 };

// quita del localizador y de la edición lo que es lenguaje interno (rutas, hojas de cálculo, huellas, versiones)
export function limpiaRef(x) {
  return String(x || '').replace(/\bmo_[0-9a-f]{8,}\b/g, '').replace(/\b[a-z0-9]+(?:_[a-z0-9]+)*_v\d+(?:_\d+)*\b/g, '')
    .replace(/^.*\//, '').replace(/\.xlsx?/g, '').replace(/\|/g, ' · ').replace(/(\s*·\s*)+$/g, '').replace(/\s{2,}/g, ' ').trim();
}
// Nombre público de la fuente de una cifra. En las fichas por país, «s» es la clave de la fuente (codigos.json >
// fuentes); en las fichas CO2e es ya la etiqueta escrita por la base, con «s_en» en inglés (vacías hasta que la base
// las rellene: entonces no se pone fuente y manda la clase). Las claves de las bases de emisiones llevan el mismo
// nombre que da la base en sus etiquetas (Juan, 2-dic-2026: «¿de qué fuente?»).
const NOMBRE_FUENTE = {
  gutschow_2025_primap_hist: ['PRIMAP-hist (Gütschow y otros, 2025)', 'PRIMAP-hist (Gütschow et al., 2025)'],
  jones_2025_national_contributions: ['Jones y otros (2025)', 'Jones et al. (2025)'],
  andrew_peters_2026_gcp: ['Global Carbon Project (Andrew y Peters, 2026)', 'Global Carbon Project (Andrew & Peters, 2026)'],
  andrew_peters_2025_gcp: ['Global Carbon Project (Andrew y Peters, 2025)', 'Global Carbon Project (Andrew & Peters, 2025)'],
  che: ['reestimación de CHE', 'CHE re-estimate'],
  estimated: ['reestimación de CHE', 'CHE re-estimate'],
  OWID_population_long_run_20251031: ['Our World in Data, población a largo plazo (2025)', 'Our World in Data, long-run population (2025)'],
};
export function fuenteNombre(f) {
  const s = f && f.s;
  if (!s) return '';
  if (NOMBRE_FUENTE[s]) return t(...NOMBRE_FUENTE[s]);
  if (C && C.fuentes[s]) return C.fuentes[s].corta;
  if (/[\s(]/.test(s)) return t(s, f.s_en || s);
  return '';
}
// fuente arriba, en letra normal; la clase de la cifra y el método debajo, en letra pequeña (t-met). Sin fuente, la
// clase va arriba.
export function procedenciaHTML(f, ficha) {
  if (!C) return '';
  const est = C.estados[f.e] || { es: f.e };
  const fu = fuenteNombre(f);
  const clase = `<span class="${f.e === 'est' || f.e === 'cuota' ? 't-est' : 't-obs'}">${t(est.es, est.en)}</span>`;
  let me = '';
  if (f.m) {
    if (f.m.startsWith('primap:')) {
      // «primap:» marca el método de la base publicada; el CO2 del suelo de Jones et al. llega con el mismo prefijo
      const b = f.m.slice(7);
      me = /^JONES:/i.test(b) ? t('Jones et al. 2025: media de los modelos de contabilidad de carbono del Global Carbon Budget', 'Jones et al. 2025: mean of the Global Carbon Budget bookkeeping models')
        : C.primap_base[b] || `PRIMAP-hist: ${b.replaceAll('_', ' ')}`;
    } else me = C.metodos[f.m] ? t(C.metodos[f.m].es, C.metodos[f.m].en) : f.m.replaceAll('_', ' ');
    me = `${t('Método', 'Method')}: ${me}`;
  }
  let h = fu ? `<span class="t-fu">${t('Fuente', 'Source')}: ${fu}</span><br><span class="t-met">${clase}${me ? ` · ${me}` : ''}</span>`
    : `${clase}${me ? `<br><span class="t-met">${me}</span>` : ''}`;
  if (f.imp) {
    const u = ficha?.unidades?.[f.imp[2]] || '';
    const ed = ficha?.ediciones?.[f.imp[3]] || [];
    const cf = C.fuentes[ed[0]];
    h += `<br>${t('Impreso', 'Printed')}: <b style="font:600 12.5px var(--mono)">${f.imp[1] != null ? fmt(f.imp[1]) : '—'}</b> ${u}`;
    h += `<br><span style="opacity:.72">${cf ? cf.corta : ed[0] || ''}${ed[1] ? ' · ' + limpiaRef(ed[1]) : ''}${f.imp[4] ? ' · ' + limpiaRef(f.imp[4]) : ''}</span>`;
  }
  if (f.lo != null && f.hi != null) h += `<br><span style="opacity:.8">${t('Margen', 'Range')}: ${fmt(f.lo)} – ${fmt(f.hi)}</span>`;
  // notas públicas de las bases, en el idioma de la página: la construcción deja la española en «notas» y la inglesa en
  // «notas_en», con el mismo índice. Sin «notas_en» (datos viejos), la línea neutra en español se traduce aquí.
  const nr = C?.nota_en_revision, n0 = f.n >= 0 && ficha?.notas?.[f.n], n1 = f.n >= 0 && ficha?.notas_en?.[f.n];
  const nota = n1 ? t(n0, n1) : nr && n0 === nr.es ? t(nr.es, nr.en) : n0;
  if (nota) h += `<br><span style="opacity:.6;font-size:11.5px">${t('Detalle técnico', 'Technical detail')}: ${nota.length > 230 ? nota.slice(0, 230) + '…' : nota}</span>`;
  return h;
}

function tramos(filas, acc = (f) => f.v) {
  // corta la serie en tramos con el mismo dibujo; repite el punto de unión para que no queden huecos visuales
  const out = [];
  let cur = null;
  filas.forEach((f) => {
    const v = acc(f);
    if (v == null || f.e === 'sin') { cur = null; return; }
    const d = DIBUJO(f.e);
    if (!cur || cur.d !== d) {
      const prev = cur && cur.pts[cur.pts.length - 1];
      cur = { d, pts: prev ? [prev] : [] };
      out.push(cur);
    }
    cur.pts.push([f.y, v]);
  });
  return out;
}

/**
 * Gráfica de líneas con procedencia.
 * opts: { series:[{id,label,color,filas}], unidad, alto, x0, x1, ficha, referencia:[{label,color,filas,acc,extra}], cero:true, log }
 * (extra(f), si está, añade texto a la lectura de esa referencia en ese año)
 */
export function lineas(cont, opts) {
  const dibujar = () => {
    cont.innerHTML = '';
    const W = Math.max(280, cont.clientWidth), H = opts.alto || 250;
    const fs = tamLetra(), ny = nTicksY(H, fs);
    const todas = opts.series.flatMap((s) => s.filas);
    const ref = opts.referencia || [];
    const x0 = opts.x0 ?? d3.min(todas, (f) => (f.v != null ? f.y : Infinity));
    const x1 = opts.x1 ?? d3.max(todas, (f) => (f.v != null ? f.y : -Infinity));
    if (!isFinite(x0)) { cont.innerHTML = `<p class="nota">${t('Sin cifras para esta selección.', 'No figures for this selection.')}</p>`; return; }
    const serMax = d3.max(todas, (f) => (f.y >= x0 && f.y <= x1 ? Math.max(f.v ?? -Infinity, f.hi ?? -Infinity) : -Infinity));
    const refMax = d3.max(ref, (r) => { const acc = r.acc || ((f) => f.p); return d3.max(r.filas, (f) => (f.y >= x0 && f.y <= x1 ? acc(f) : null)); });
    const ymax = d3.max([serMax, refMax ?? -Infinity]);
    const ymin = Math.min(0, d3.min(todas, (f) => f.v ?? 0));
    const y = d3.scaleLinear().domain([ymin, ymax > 0 ? ymax * 1.06 : 1]).nice();
    const m = margenes(y.ticks(ny), (v) => fmt(v), fs, opts.unidad);
    y.range([H - m.b, m.t]);
    const x = d3.scaleLinear().domain([x0, x1]).range([m.l, W - m.r]);
    if (opts.series.length > 1 || ref.length) {
      const ley = d3.select(cont).append('div').attr('class', 'leyenda');
      opts.series.forEach((s) => ley.append('span').html(`<i class="cuad" style="background:${s.color}"></i>${s.label}`));
      ref.forEach((r) => ley.append('span').html(`<svg width="22" height="6"><line x1="0" y1="3" x2="22" y2="3" stroke="${r.color || '#8a8f98'}" stroke-width="1.6" stroke-dasharray="${r.dash || ''}"/></svg>${r.label}`));
    }
    const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
    const defs = svg.append('defs');
    defs.append('pattern').attr('id', 'trama-est').attr('width', 6).attr('height', 6).attr('patternUnits', 'userSpaceOnUse')
      .attr('patternTransform', 'rotate(45)').append('rect').attr('width', 2).attr('height', 6).attr('fill', '#ee5a24').attr('opacity', 0.35);
    svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(ny).tickSize(-(W - m.l - m.r)).tickFormat(''));
    ejeAnios(svg, x, H - m.b, fs.eje);
    svg.append('g').attr('class', 'eje').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(ny).tickFormat((v) => fmt(v)).tickSizeOuter(0))
      .call((g) => g.select('.domain').remove());
    if (opts.unidad) svg.append('text').attr('class', 'rotulo g-unidad').attr('x', 0).attr('y', Math.ceil(fs.eje)).text(opts.unidad);
    const linea = d3.line().x((d) => x(d[0])).y((d) => y(d[1]));
    // bandas
    opts.series.forEach((s) => {
      const b = s.filas.filter((f) => f.y >= x0 && f.y <= x1);
      if (b.some((f) => f.lo != null && f.hi != null)) svg.append('path').datum(b).attr('fill', s.color).attr('opacity', 0.16)
        .attr('d', d3.area().defined((f) => f.lo != null && f.hi != null).x((f) => x(f.y)).y0((f) => y(f.lo)).y1((f) => y(f.hi)));
    });
    // referencias (cifra publicada por otra base)
    ref.forEach((r) => {
      const acc = r.acc || ((f) => f.p);
      const pts = r.filas.filter((f) => acc(f) != null && f.y >= x0 && f.y <= x1).map((f) => [f.y, acc(f)]);
      if (pts.length) svg.append('path').attr('d', linea(pts)).attr('fill', 'none').attr('stroke', r.color || '#8a8f98')
        .attr('stroke-width', 1.4).attr('stroke-dasharray', r.dash || null).attr('opacity', 0.95);
    });
    // series
    opts.series.forEach((s) => {
      tramos(s.filas.filter((f) => f.y >= x0 && f.y <= x1)).forEach((tr) => {
        if (tr.pts.length < 2) {
          svg.append('circle').attr('cx', x(tr.pts[0][0])).attr('cy', y(tr.pts[0][1])).attr('r', 2.2).attr('fill', s.color);
          return;
        }
        svg.append('path').attr('d', linea(tr.pts)).attr('fill', 'none').attr('stroke', s.color)
          .attr('stroke-width', ANCHO[tr.d]).attr('stroke-dasharray', DASH[tr.d]).attr('stroke-linejoin', 'round');
      });
    });
    // lectura
    const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#15181e').attr('stroke-width', 1).style('display', 'none');
    const puntos = svg.append('g');
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b)
      .attr('fill', 'transparent')
      .on('mousemove', (ev) => {
        const [px] = d3.pointer(ev);
        const yr = Math.round(x.invert(px));
        regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
        puntos.selectAll('*').remove();
        let h = `<b>${yr}</b>`;
        opts.series.forEach((s) => {
          const f = s.filas.find((q) => q.y === yr);
          if (!f || f.v == null) return;
          puntos.append('circle').attr('cx', x(yr)).attr('cy', y(f.v)).attr('r', 3.6)
            .attr('fill', f.e === 'est' ? '#fff' : s.color).attr('stroke', s.color).attr('stroke-width', 2);
          h += `<div class="t-proc"><span style="display:inline-block;width:10px;height:10px;background:${s.color};margin-right:6px"></span>${s.label}: <b style="font:600 13px var(--mono)">${fmt(f.v)}</b> ${opts.unidad || ''}<br>${procedenciaHTML(f, opts.ficha)}`;
          if (f.p != null && f.e === 'est') h += `<br><span style="opacity:.8">${opts.etiquetaP || t('Publicado por la base de referencia', 'Published by the reference dataset')}: ${fmt(f.p)}</span>`;
          h += '</div>';
        });
        ref.forEach((r) => {
          const acc = r.acc || ((f) => f.p);
          const f = r.filas.find((q) => q.y === yr);
          if (f && acc(f) != null) h += `<div class="t-proc" style="opacity:.85">${r.label}: ${fmt(acc(f))}${r.extra ? r.extra(f) || '' : ''}</div>`;
        });
        tip(h, ev);
      })
      .on('mouseleave', () => { regla.style('display', 'none'); puntos.selectAll('*').remove(); tip(null); });
  };
  dibujar();
  if (!cont._ro) {
    let w = cont.clientWidth;
    cont._ro = new ResizeObserver(() => { if (Math.abs(cont.clientWidth - w) > 20) { w = cont.clientWidth; dibujar(); } });
    cont._ro.observe(cont);
  }
  cont._redibujar = dibujar;
}

/** Áreas apiladas: capas [{id,label,color,filas}] con la parte estimada rayada encima. */
export function apiladas(cont, opts) {
  const dibujar = () => {
    cont.innerHTML = '';
    const W = Math.max(280, cont.clientWidth), H = opts.alto || 260;
    const fs = tamLetra(), ny = nTicksY(H, fs);
    const capas = opts.capas.filter((c) => c.filas.some((f) => f.v));
    if (!capas.length) { cont.innerHTML = `<p class="nota">${t('Sin cifras.', 'No figures.')}</p>`; return; }
    const x0 = opts.x0 ?? d3.min(capas, (c) => d3.min(c.filas, (f) => (f.v != null ? f.y : Infinity)));
    const x1 = opts.x1 ?? d3.max(capas, (c) => d3.max(c.filas, (f) => (f.v != null ? f.y : -Infinity)));
    const años = d3.range(x0, x1 + 1);
    const idx = capas.map((c) => new Map(c.filas.map((f) => [f.y, f])));
    const datos = años.map((yr) => {
      const o = { y: yr };
      capas.forEach((c, i) => { const f = idx[i].get(yr); o[c.id] = f && f.v != null ? f.v * (c.factor || 1) : 0; });
      return o;
    });
    // negativos (sumideros de usos del suelo) por debajo del cero, sin recortarlos
    const pila = d3.stack().keys(capas.map((c) => c.id)).offset(d3.stackOffsetDiverging)(datos);
    const lo = d3.min(pila, (p) => d3.min(p, (d) => d[0])), hi = d3.max(pila, (p) => d3.max(p, (d) => d[1]));
    const y = d3.scaleLinear().domain([Math.min(0, lo * 1.05), (hi || 1) * 1.05]).nice();
    const m = margenes(y.ticks(ny), (v) => fmt(v), fs, opts.unidad);
    y.range([H - m.b, m.t]);
    const x = d3.scaleLinear().domain([x0, x1]).range([m.l, W - m.r]);
    const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`);
    const pid = 'tr' + Math.random().toString(36).slice(2, 7);
    svg.append('defs').append('pattern').attr('id', pid).attr('width', 5).attr('height', 5).attr('patternUnits', 'userSpaceOnUse')
      .attr('patternTransform', 'rotate(45)').append('rect').attr('width', 1.6).attr('height', 5).attr('fill', '#fff').attr('opacity', 0.85);
    svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(ny).tickSize(-(W - m.l - m.r)).tickFormat(''));
    const area = d3.area().x((d) => x(d.data.y)).y0((d) => y(d[0])).y1((d) => y(d[1]));
    pila.forEach((p, i) => {
      const c = capas[i];
      svg.append('path').datum(p).attr('fill', c.color).attr('d', area);
      const estimado = (d) => { const f = idx[i].get(d.data.y); return f && f.e === 'est'; };
      svg.append('path').datum(p).attr('fill', `url(#${pid})`).attr('d', area.defined(estimado));
      area.defined(() => true);
    });
    ejeAnios(svg, x, H - m.b, fs.eje);
    svg.append('g').attr('class', 'eje').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(ny).tickFormat((v) => fmt(v)).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
    if (opts.unidad) svg.append('text').attr('class', 'rotulo g-unidad').attr('x', 0).attr('y', Math.ceil(fs.eje)).text(opts.unidad);
    const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#15181e').style('display', 'none');
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('mousemove', (ev) => {
        const yr = Math.round(x.invert(d3.pointer(ev)[0]));
        regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
        const d = datos[yr - x0];
        if (!d) return;
        const tot = capas.reduce((a, c) => a + d[c.id], 0);
        let h = `<b>${yr}</b> · ${t('total', 'total')} ${fmt(tot)} ${opts.unidad || ''}`;
        capas.slice().reverse().forEach((c) => {
          const f = idx[capas.indexOf(c)].get(yr);
          if (!f || f.v == null) return;
          h += `<div class="t-proc"><span style="display:inline-block;width:10px;height:10px;background:${c.color};margin-right:6px"></span>${c.label}: <b style="font:600 13px var(--mono)">${fmt(f.v * (c.factor || 1))}</b><br>${procedenciaHTML(f, opts.ficha)}</div>`;
        });
        tip(h, ev);
      })
      .on('mouseleave', () => { regla.style('display', 'none'); tip(null); });
  };
  dibujar();
  if (!cont._ro) {
    let w = cont.clientWidth;
    cont._ro = new ResizeObserver(() => { if (Math.abs(cont.clientWidth - w) > 20) { w = cont.clientWidth; dibujar(); } });
    cont._ro.observe(cont);
  }
}

/** Tiras de procedencia: una fila por serie, un rectángulo por año, en un eje de años común. */
export function tiras(cont, filasSeries, opts = {}) {
  cont.innerHTML = '';
  const W = Math.max(300, cont.clientWidth);
  const fs = tamLetra();
  // estrecha (teléfono, 2-dic-2026): el rótulo de cada serie va encima de su tira, que ocupa todo el ancho
  const estrecha = W < 520;
  const fila = Math.max(15, Math.round(fs.eje * 1.2)), gap = 7, lab = estrecha ? Math.ceil(anchoTexto('0000', fs.eje) / 2) + 2 : Math.min(Math.max(230, fs.eje * 18), W * 0.34);
  const encima = estrecha ? Math.round(fs.eje * 1.45) : 0, paso = fila + gap + encima;
  const x0 = opts.x0 ?? d3.min(filasSeries, (s) => s.filas[0]?.y);
  const x1 = opts.x1 ?? d3.max(filasSeries, (s) => s.filas[s.filas.length - 1]?.y);
  const H = filasSeries.length * paso + Math.ceil(fs.eje * 1.3 + 12);
  const xr = W - 8 - Math.ceil(anchoTexto('0000', fs.eje) / 2);
  const x = d3.scaleLinear().domain([x0, x1 + 1]).range([lab, xr]);
  const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`);
  filasSeries.forEach((s, i) => {
    const g0 = svg.append('g').attr('transform', `translate(0,${i * paso})`);
    if (estrecha) g0.append('text').attr('x', lab).attr('y', encima - 4).attr('class', 'rotulo').text(s.label);
    else g0.append('text').attr('x', lab - 8).attr('y', fila - 3).attr('text-anchor', 'end').attr('class', 'rotulo').text(s.label);
    const g = estrecha ? g0.append('g').attr('transform', `translate(0,${encima})`) : g0;
    g.append('rect').attr('x', lab).attr('y', 0).attr('width', xr - lab).attr('height', fila).attr('fill', '#fff').attr('stroke', '#15181e').attr('stroke-width', 0.8);
    let ini = null;
    s.filas.forEach((f, k) => {
      const sig = s.filas[k + 1];
      if (ini == null) ini = f;
      if (!sig || sig.e !== f.e) {
        const col = COLOR_ESTADO[f.e];
        if (col && col !== 'transparent') {
          g.append('rect').attr('x', x(ini.y)).attr('y', 0.5).attr('width', Math.max(0.6, x(f.y + 1) - x(ini.y))).attr('height', fila - 1)
            .attr('fill', f.e === 'cero_regla' ? 'url(#trama-cero)' : col)
            .on('mousemove', (ev) => tip(`<b>${s.label}</b><br>${ini.y}${f.y !== ini.y ? '–' + f.y : ''}<br>${procedenciaHTML(f, opts.ficha)}`, ev))
            .on('mouseleave', () => tip(null));
        }
        ini = null;
      }
    });
  });
  svg.append('defs').append('pattern').attr('id', 'trama-cero').attr('width', 4).attr('height', 4).attr('patternUnits', 'userSpaceOnUse')
    .attr('patternTransform', 'rotate(45)').append('rect').attr('width', 1.6).attr('height', 4).attr('fill', '#a9a397');
  // primer y último año siempre rotulados (la marca va al comienzo de cada año)
  const tk = ticksAnios(x0, x1, xr - lab, fs.eje, (xr - lab) / (x1 + 1 - x0));
  svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${filasSeries.length * paso})`)
    .call(d3.axisBottom(x).tickValues(tk).tickFormat(d3.format('d')).tickSizeOuter(0));
}

export function leyendaProcedencia(estados = ['obs', 'der', 'pub_est', 'est']) {
  const txt = {
    obs: [t('Observado o tomado de fuente', 'Observed or taken from source'), ''],
    der: [t('Derivado de cifras de fuente o parte de un territorio mayor', 'Derived from source figures or share of a larger territory'), 'der'],
    pub_est: [t('Estimado por la base publicada', 'Estimated by the published dataset'), 'pubest'],
    est: [t('Estimado aquí (CHE)', 'Estimated here (CHE)'), 'est'],
  };
  return `<div class="leyenda">${estados.map((e) => `<span><svg width="26" height="8"><line x1="0" y1="4" x2="26" y2="4" stroke="#15181e" stroke-width="${ANCHO[DIBUJO(e)]}" stroke-dasharray="${DASH[DIBUJO(e)] || ''}"/></svg>${txt[e][0]}</span>`).join('')}</div>`;
}
