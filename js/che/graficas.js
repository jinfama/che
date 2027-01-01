import { fmt, t, tip, cargar, unidadImp } from './comun.js';
import { ponerCodigos, claseDe, claseHTML, claseTexto, muestraClase, esEstimada, ORDEN_CLASES, COLOR_CLASE, TRAZO_CLASE } from './clases.js';
import { avisosDe, ponerCaja, franjaAvisos, tipAvisos } from './avisos.js';

let C = null;
export async function prepararCodigos() {
  C = await cargar('codigos.json'); ponerCodigos(C);
  return C;
}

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
  return familia === 'mono' ? Math.max(w, String(txt).length * px * 0.6) : w;
}
export function ticksAnios(x0, x1, iw, px, k = iw / Math.max(1, x1 - x0)) {
  if (!(x1 > x0)) return [x0];
  const wl = anchoTexto('0000', px);
  const lejos = (wl * 1.3) / k;
  if (x1 - x0 < lejos) return [x1];
  const n = Math.max(1, Math.floor(iw / (wl * 2.1)));
  const hueco = Math.max(lejos, d3.tickStep(x0, x1, n) * 0.6);
  const mid = d3.ticks(x0, x1, n).filter((v) => Number.isInteger(v) && v - x0 >= hueco && x1 - v >= hueco);
  return [x0, ...mid, x1];
}
export function ejeAnios(svg, x, yPos, px, clase = 'eje') {
  const [x0, x1] = x.domain(), iw = Math.abs(x.range()[1] - x.range()[0]);
  return svg.append('g').attr('class', clase).attr('transform', `translate(0,${yPos})`)
    .call(d3.axisBottom(x).tickValues(ticksAnios(x0, x1, iw, px)).tickFormat(d3.format('d')).tickSizeOuter(0));
}
const nTicksY = (H, fs) => Math.max(2, Math.min(5, Math.floor((H - fs.eje * 3.2 - 18) / (fs.eje * 2.4))));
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

export function limpiaRef(x) {
  return String(x || '').replace(/\bmo_[0-9a-f]{8,}\b/g, '').replace(/\b[a-z0-9]+(?:_[a-z0-9]+)*_v\d+(?:_\d+)*\b/g, '')
    .replace(/^.*\//, '').replace(/\.xlsx?/g, '').replace(/\|/g, ' · ').replace(/(\s*·\s*)+$/g, '').replace(/\s{2,}/g, ' ').trim();
}
const NOMBRE_FUENTE = {
  gutschow_2025_primap_hist: ['PRIMAP-hist (Gütschow y otros, 2025)', 'PRIMAP-hist (Gütschow et al., 2025)'],
  jones_2025_national_contributions: ['Jones y otros (2025)', 'Jones et al. (2025)'],
  andrew_peters_2026_gcp: ['Global Carbon Project (Andrew y Peters, 2026)', 'Global Carbon Project (Andrew & Peters, 2026)'],
  che: ['cálculo de CHE', 'CHE calculation'],
  estimated: ['cálculo de CHE', 'CHE calculation'],
  OWID_population_long_run_20251031: ['Our World in Data, población a largo plazo (2025)', 'Our World in Data, long-run population (2025)'],
};
export const idDeFuente = (s) => (C?.fuentes?.[s] ? s : (Object.entries(NOMBRE_FUENTE).find(([k, n]) => n[0] === s && k !== 'estimated') || [s])[0]);
export const cortaDe = (id) => { const x = C?.fuentes?.[id]; return x ? t(x.corta, x.corta_en || x.corta) : ''; };
const fuentesClase = (f) => (f?.fu ? String(f.fu).split('.').map((i) => C?.fuentes_clase?.[i - 1]).filter(Boolean).map((x) => t(...x)).join('; ') : '');
const conCalculo = (s) => / \+ cálculo de CHE$/.test(s || '');
export function fuenteNombre(f) {
  const s = f && f.s, fu = fuentesClase(f);
  if (f?.co2 && !(f.suma && fu) && (f.m === 'benchmark_distribution' || (s === 'che' && f.m === 'derived'))) {
    const deEntonces = f.m === 'benchmark_distribution' || f.c === 'repartido';
    if (fu) return `${fu} · ${deEntonces ? t('energía del territorio de entonces × factor de emisión', 'energy of the territory of the time × emission factor') : t('energía × factor de emisión', 'energy × emission factor')}`;
    return deEntonces ? t('nuestra energía fósil del territorio de entonces × factor de emisión', 'our fossil energy for the territory of the time × emission factor') : t('nuestra energía fósil × factor de emisión', 'our fossil energy × emission factor');
  }
  if (fu) return fu;
  if (!s || s === 'che' || s === 'estimated' || s === NOMBRE_FUENTE.che[0]) return '';
  if (NOMBRE_FUENTE[s]) return t(...NOMBRE_FUENTE[s]);
  if (C && C.fuentes[s]) return cortaDe(s);
  if (/[\s(]/.test(s)) return t(s, f.s_en || s).replace(/ \+ (cálculo de CHE|CHE calculation)$/, '');
  return '';
}
export function creditoTexto(f) {
  if (!f) return '';
  const fu = fuenteNombre(f), k = claseDe(f), propia = conCalculo(f.s);
  const pub = f.e === 'pub' || f.e === 'pub_est';
  if (fu && !propia && !f.calc && (pub || ((f.e === 'obs' || f.e === 'cero_pub') && (!f.c || f.c === 'observado' || f.c === 'cero')))) {
    const dos = /; /.test(fu);
    return `${dos ? t('Fuentes', 'Sources') : t('Fuente', 'Source')}: ${fu}${f.pj && f.v ? t('; convertido a petajulios por el equipo de esta web', '; converted to petajoules by the team of this website') : ''}`;
  }
  if (k === 'cero' || k === 'sin') return fu ? `${t('Fuente', 'Source')}: ${fu}` : '';
  const sumada = !f.c && f.e === 'est' && (f.sc || propia || (f.m || '').startsWith('derived'));
  if (k === 'estimado' && !sumada) return t('Estimación propia', 'Our own estimate') + (fu ? t(`; se apoya en ${fu}`, `; it draws on ${fu}`) : '');
  return t('Elaboración propia', 'Our own calculation') + (fu ? t(` a partir de ${fu}`, ` based on ${fu}`) : '');
}
export function procedenciaHTML(f, ficha, dicho, unidad) {
  if (!C) return '';
  const fu = fuenteNombre(f), cr = creditoTexto(f);
  const clase = claseHTML(f, dicho, unidad);
  let me = '';
  if (f.m && (!f.c || f.c === 'estimado' || f.c === 'modelo')) {
    if (f.m.startsWith('primap:')) {
      const b = f.m.slice(7);
      me = /^JONES:/i.test(b) ? t('Jones et al. 2025: media de los modelos de contabilidad de carbono del Global Carbon Budget', 'Jones et al. 2025: mean of the Global Carbon Budget bookkeeping models')
        : t(C.primap_base[b], C.primap_base_en?.[b] || C.primap_base[b]) || `PRIMAP-hist: ${b.replaceAll('_', ' ')}`;
    } else me = C.metodos[f.m] ? t(C.metodos[f.m].es, C.metodos[f.m].en) : f.m.replaceAll('_', ' ');
    me = `${t('Método', 'Method')}: ${me}`;
  }
  let h = `${clase}${cr ? `<br><span class="t-fu">${cr.replace(/ · (.*× .*)$/, ' <span class="t-cta">· $1</span>')}</span>` : ''}${me ? `<br><span class="t-met">${me}</span>` : ''}`;
  if (f.imp) {
    const u = unidadImp(ficha?.unidades?.[f.imp[2]] || '');
    const ed = ficha?.ediciones?.[f.imp[3]] || [];
    const cf = cortaDe(ed[0]);
    h += ed[2] ? `<br>${t('Impreso: no se enseña, por la licencia de la fuente', 'Printed figure not shown because of the source licence')}`
      : `<br>${t('Impreso', 'Printed')}: <b style="font:600 12.5px var(--mono)">${f.imp[1] != null ? fmt(f.imp[1]) : '—'}</b> ${u}`;
    if (cf && cf !== fu) h += ` <span style="opacity:.72">· ${cf}</span>`;
  }
  if (f.lo != null && f.hi != null && (!f.c || f.c === 'estimado') && fmt(f.lo) !== fmt(f.hi)) h += `<br><span style="opacity:.8">${t('Margen', 'Range')}: ${fmt(f.lo)} – ${fmt(f.hi)}</span>`;
  const nr = C?.nota_en_revision, n0 = f.n >= 0 && ficha?.notas?.[f.n], n1 = f.n >= 0 && ficha?.notas_en?.[f.n];
  const nota = n1 ? t(n0, n1) : nr && n0 === nr.es ? t(nr.es, nr.en) : n0;
  if (nota && (!f.c || /error(es)? conocido|known error/i.test(nota))) h += `<br><span style="opacity:.6;font-size:11.5px">${t('Detalle técnico', 'Technical detail')}: ${nota.length > 230 ? nota.slice(0, 230) + '…' : nota}</span>`;
  return h;
}

function tramos(filas, acc = (f) => f.v) {
  const out = [];
  let cur = null;
  filas.forEach((f) => {
    const v = acc(f);
    if (v == null || f.e === 'sin') { cur = null; return; }
    const d = claseDe(f);
    if (!cur || cur.d !== d) {
      const prev = cur && cur.pts[cur.pts.length - 1];
      cur = { d, pts: prev ? [prev] : [] };
      out.push(cur);
    }
    cur.pts.push([f.y, v]);
  });
  return out;
}

const FR = { alto: 8, hueco: 5, sobre: 46, rotulo: 12 };
const pasoFranja = (n) => FR.alto + FR.hueco + (n > 1 ? FR.rotulo : 0);
const altoFranja = (n) => (n ? FR.sobre + n * pasoFranja(n) : 0);
const CORTO = { observado: ['observado', 'observed'], repartido: ['repartido', 'apportioned'], empalmado: ['empalmado', 'spliced'], estimado: ['estimado', 'estimated'], modelo: ['modelo', 'model'], cero: ['cero', 'zero'] };
function franja(svg, series, x, x0, x1, y0) {
  const paso = x(x0 + 1) - x(x0), g = svg.append('g').attr('class', 'franja-clases');
  const usadas = new Set(series.flatMap((s) => s.filas.filter((f) => f.y >= x0 && f.y <= x1 && f.v != null).map(claseDe)));
  g.append('line').attr('x1', x(x0)).attr('x2', x(x1)).attr('y1', y0 + 4).attr('y2', y0 + 4).attr('stroke', '#d8d3c6');
  g.append('text').attr('class', 'fr-tit').attr('x', x(x0)).attr('y', y0 + 19).text(t('De dónde sale la cifra de cada año', 'Where each year\'s figure comes from'));
  let lx = x(x0);
  ORDEN_CLASES.filter((k) => usadas.has(k) && CORTO[k]).forEach((k) => {
    const tx = t(...CORTO[k]);
    g.append('rect').attr('x', lx).attr('y', y0 + 27).attr('width', 9).attr('height', 9).attr('fill', COLOR_CLASE[k]).attr('stroke', '#15181e').attr('stroke-width', 0.8);
    g.append('text').attr('class', 'fr-rot').attr('x', lx + 13).attr('y', y0 + 35.5).text(tx);
    lx += 13 + anchoTexto(tx, 10.5) + 11;
  });
  series.forEach((s, i) => {
    const rot = series.length > 1, yy = y0 + FR.sobre + i * pasoFranja(series.length) + (rot ? FR.rotulo : 0);
    if (rot) g.append('text').attr('class', 'fr-rot').attr('x', x(x0)).attr('y', yy - 3).text(s.label);
    let ini = null;
    const fs = s.filas.filter((f) => f.y >= x0 && f.y <= x1 && f.v != null && f.e !== 'sin');
    fs.forEach((f, k) => {
      const sig = fs[k + 1];
      if (!ini) ini = f;
      if (sig && sig.y === f.y + 1 && claseDe(sig) === claseDe(f)) return;
      const a = Math.max(x(x0), x(ini.y) - paso / 2), b = Math.min(x(x1), x(f.y) + paso / 2);
      g.append('rect').attr('x', a).attr('y', yy).attr('width', Math.max(0.8, b - a)).attr('height', FR.alto).attr('fill', COLOR_CLASE[claseDe(f)] || '#fff');
      ini = null;
    });
  });
}
const conFranja = (opts, series) => (opts.franja ? series.filter((s) => s.filas.some((f) => f.v != null && claseDe(f) !== 'total')) : []);

export function bandaCota(svg, series, x, y) {
  const g = svg.append('g').attr('class', 'banda-cota').attr('pointer-events', 'none');
  series.forEach(([color, filas]) => {
    let r = [];
    const pinta = () => {
      if (r.length > 1) g.append('path').attr('d', d3.area().x((f) => x(f.y)).y0((f) => y(f.v)).y1((f) => y(f.alto))(r)).attr('fill', color).attr('opacity', 0.2);
      else if (r.length) g.append('line').attr('x1', x(r[0].y)).attr('x2', x(r[0].y)).attr('y1', y(r[0].v)).attr('y2', y(r[0].alto)).attr('stroke', color).attr('stroke-width', 2.5).attr('opacity', 0.3);
      r = [];
    };
    filas.forEach((f) => { if (f.alto == null || f.v == null || (r.length && f.y !== r.at(-1).y + 1)) pinta(); if (f.alto != null && f.v != null) r.push(f); });
    pinta();
  });
}

export function lineas(cont, opts) {
  const dibujar = () => {
    cont.innerHTML = '';
    const W = Math.max(280, cont.clientWidth), H = opts.alto || 250;
    const fs = tamLetra(), ny = nTicksY(H, fs);
    const todas = opts.series.flatMap((s) => s.filas);
    const ref = opts.referencia || [];
    const x0 = opts.x0 ?? d3.min(todas, (f) => (f.v != null ? f.y : Infinity));
    const x1 = opts.x1 ?? d3.max(todas, (f) => (f.v != null ? f.y : -Infinity));
    const av = avisosDe(opts.avisos, x0, x1, opts.x0 == null);
    ponerCaja(cont, isFinite(x0) ? av : [], { franja: true });
    if (!isFinite(x0)) { cont.innerHTML = `<p class="nota">${t('Sin cifras para esta selección.', 'No figures for this selection.')}</p>`; return; }
    const serMax = d3.max(todas, (f) => (f.y >= x0 && f.y <= x1 ? Math.max(f.v ?? -Infinity, f.hi ?? -Infinity, f.alto ?? -Infinity) : -Infinity));
    const refMax = d3.max(ref, (r) => { const acc = r.acc || ((f) => f.p); return d3.max(r.filas, (f) => (f.y >= x0 && f.y <= x1 ? acc(f) : null)); });
    const ymax = d3.max([serMax, refMax ?? -Infinity]);
    const ymin = Math.min(0, d3.min(todas, (f) => f.v ?? 0));
    const y = d3.scaleLinear().domain([ymin, ymax > 0 ? ymax * 1.06 : 1]).nice();
    const m = margenes(y.ticks(ny), (v) => fmt(v), fs, opts.unidad);
    y.range([H - m.b, m.t]);
    const x = d3.scaleLinear().domain([x0, x1]).range([m.l, W - m.r]);
    if (opts.series.length > 1 || ref.length) {
      const ley = d3.select(cont).append('div').attr('class', 'leyenda');
      opts.series.forEach((s) => ley.append('span').html(s.id === opts.total ? `<svg width="22" height="8"><line x1="0" y1="4" x2="22" y2="4" stroke="${s.color}" stroke-width="5"/></svg>${s.label}`
        : `<${opts.total ? 'svg width="22" height="8"><line x1="0" y1="4" x2="22" y2="4" stroke="' + s.color + '" stroke-width="2"/></svg' : 'i class="cuad" style="background:' + s.color + '"></i'}>${s.label}`));
      ref.forEach((r) => ley.append('span').html(`<svg width="22" height="6"><line x1="0" y1="3" x2="22" y2="3" stroke="${r.color || '#8a8f98'}" stroke-width="1.6" stroke-dasharray="${r.dash || ''}"/></svg>${r.label}`));
    }
    const sF = conFranja(opts, opts.series), hF = altoFranja(sF.length);
    const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H + hF}`).attr('role', 'img');
    const defs = svg.append('defs');
    if (hF) franja(svg, sF, x, x0, x1, H);
    defs.append('pattern').attr('id', 'trama-est').attr('width', 6).attr('height', 6).attr('patternUnits', 'userSpaceOnUse')
      .attr('patternTransform', 'rotate(45)').append('rect').attr('width', 2).attr('height', 6).attr('fill', '#ee5a24').attr('opacity', 0.35);
    svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(ny).tickSize(-(W - m.l - m.r)).tickFormat(''));
    ejeAnios(svg, x, H - m.b, fs.eje);
    franjaAvisos(svg, x, H - m.b, av, x0, x1);
    svg.append('g').attr('class', 'eje').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(ny).tickFormat((v) => fmt(v)).tickSizeOuter(0))
      .call((g) => g.select('.domain').remove());
    if (opts.unidad) svg.append('text').attr('class', 'rotulo g-unidad').attr('x', 0).attr('y', Math.ceil(fs.eje)).text(opts.unidad);
    const linea = d3.line().x((d) => x(d[0])).y((d) => y(d[1]));
    opts.series.forEach((s) => {
      const b = s.filas.filter((f) => f.y >= x0 && f.y <= x1);
      if (b.some((f) => f.lo != null && f.hi != null)) svg.append('path').datum(b).attr('fill', s.color).attr('opacity', 0.16)
        .attr('d', d3.area().defined((f) => f.lo != null && f.hi != null).x((f) => x(f.y)).y0((f) => y(f.lo)).y1((f) => y(f.hi)));
    });
    bandaCota(svg, opts.series.map((s) => [s.color, s.filas.filter((f) => f.y >= x0 && f.y <= x1)]), x, y);
    ref.forEach((r) => {
      const acc = r.acc || ((f) => f.p);
      const pts = r.filas.filter((f) => acc(f) != null && f.y >= x0 && f.y <= x1).map((f) => [f.y, acc(f)]);
      if (pts.length) svg.append('path').attr('d', linea(pts)).attr('fill', 'none').attr('stroke', r.color || '#8a8f98')
        .attr('stroke-width', 1.4).attr('stroke-dasharray', r.dash || null).attr('opacity', 0.95);
    });
    opts.series.forEach((s) => {
      tramos(s.filas.filter((f) => f.y >= x0 && f.y <= x1)).forEach((tr) => {
        if (tr.pts.length < 2) {
          svg.append('circle').attr('cx', x(tr.pts[0][0])).attr('cy', y(tr.pts[0][1])).attr('r', 2.2).attr('fill', s.color);
          return;
        }
        svg.append('path').attr('d', linea(tr.pts)).attr('fill', 'none').attr('stroke', s.color)
          .attr('stroke-width', TRAZO_CLASE[tr.d][0] * (s.id === opts.total ? 2 : 1)).attr('stroke-dasharray', TRAZO_CLASE[tr.d][1]).attr('stroke-linejoin', 'round');
      });
    });
    const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#15181e').attr('stroke-width', 1).style('display', 'none');
    const puntos = svg.append('g');
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - (hF ? -hF : m.b))
      .attr('fill', 'transparent')
      .on('mousemove', (ev) => {
        const [px] = d3.pointer(ev);
        const yr = Math.round(x.invert(px));
        regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
        puntos.selectAll('*').remove();
        let h = `<b>${yr}</b>`;
        const dicho = new Set();
        const deAnio = opts.series.map((s) => [s, s.filas.find((q) => q.y === yr)]).filter(([, f]) => f && f.v != null);
        const tot = deAnio.find(([s]) => s.id === opts.total), suma = tot ? deAnio.filter((x) => x !== tot && x[1].v > 0) : [];
        const unico = suma.length === 1 && Math.abs(suma[0][1].v - tot[1].v) <= 1e-3 * Math.abs(tot[1].v) ? suma[0][0] : null;
        opts.series.forEach((s) => {
          const f = s.filas.find((q) => q.y === yr);
          if (!f || f.v == null) return;
          puntos.append('circle').attr('cx', x(yr)).attr('cy', y(f.v)).attr('r', 3.6)
            .attr('fill', esEstimada(f) ? '#fff' : s.color).attr('stroke', s.color).attr('stroke-width', 2);
          if (s === unico) return;
          const conRef = f.p != null && f.e === 'est' && !ref.some((r) => r.filas === s.filas);
          h += `<div class="t-proc"><i class="t-mue" style="background:${s.color}"></i>${s.label}: <b style="font:600 13px var(--mono)">${fmt(f.v)}</b> ${opts.unidad || ''}${unico && s === tot[0] ? ` <span class="t-met">(${t('ese año, todo es', 'that year, all of it is')} ${unico.label})</span>` : ''}<br>${procedenciaHTML(unico && s === tot[0] ? suma[0][1] : f, opts.ficha, dicho, opts.unidad)}`;
          if (conRef) h += `<br><span class="t-met">${opts.etiquetaP || t('Publicado por la base de referencia', 'Published by the reference dataset')}: ${fmt(f.p)}</span>`;
          h += '</div>';
        });
        ref.forEach((r) => {
          const acc = r.acc || ((f) => f.p);
          const f = r.filas.find((q) => q.y === yr);
          if (f && acc(f) != null) h += `<div class="t-proc" style="opacity:.85">${r.label}: ${fmt(acc(f))}${r.extra ? r.extra(f) || '' : ''}</div>`;
        });
        tip(h + tipAvisos(opts.avisos || [], yr), ev);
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

export function apiladas(cont, opts) {
  const dibujar = () => {
    cont.innerHTML = '';
    const W = Math.max(280, cont.clientWidth), H = opts.alto || 260;
    const fs = tamLetra(), ny = nTicksY(H, fs);
    const capas = opts.capas.filter((c) => c.filas.some((f) => f.v));
    if (!capas.length) { cont.innerHTML = `<p class="nota">${t('Sin cifras.', 'No figures.')}</p>`; return; }
    const x0 = opts.x0 ?? d3.min(capas, (c) => d3.min(c.filas, (f) => (f.v != null ? f.y : Infinity)));
    const x1 = opts.x1 ?? d3.max(capas, (c) => d3.max(c.filas, (f) => (f.v != null ? f.y : -Infinity)));
    const av = avisosDe((opts.avisos || []).filter((q) => capas.some((c) => c.id === (q.capa ?? q.sid))), x0, x1, opts.x0 == null);
    ponerCaja(cont, av, { franja: true });
    const años = d3.range(x0, x1 + 1);
    const idx = capas.map((c) => new Map(c.filas.map((f) => [f.y, f])));
    const datos = años.map((yr) => {
      const o = { y: yr };
      capas.forEach((c, i) => { const f = idx[i].get(yr); o[c.id] = f && f.v != null ? f.v * (c.factor || 1) : 0; });
      return o;
    });
    const pila = d3.stack().keys(capas.map((c) => c.id)).offset(d3.stackOffsetDiverging)(datos);
    const lo = d3.min(pila, (p) => d3.min(p, (d) => d[0])), hi = d3.max(pila, (p) => d3.max(p, (d) => d[1]));
    const y = d3.scaleLinear().domain([Math.min(0, lo * 1.05), (hi || 1) * 1.05]).nice();
    const m = margenes(y.ticks(ny), (v) => fmt(v), fs, opts.unidad);
    y.range([H - m.b, m.t]);
    const x = d3.scaleLinear().domain([x0, x1]).range([m.l, W - m.r]);
    const sF = conFranja(opts, capas), hF = altoFranja(sF.length);
    const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H + hF}`);
    if (hF) franja(svg, sF, x, x0, x1, H);
    const pid = 'tr' + Math.random().toString(36).slice(2, 7);
    svg.append('defs').append('pattern').attr('id', pid).attr('width', 5).attr('height', 5).attr('patternUnits', 'userSpaceOnUse')
      .attr('patternTransform', 'rotate(45)').append('rect').attr('width', 1.6).attr('height', 5).attr('fill', '#fff').attr('opacity', 0.85);
    svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(ny).tickSize(-(W - m.l - m.r)).tickFormat(''));
    const area = d3.area().x((d) => x(d.data.y)).y0((d) => y(d[0])).y1((d) => y(d[1]));
    pila.forEach((p, i) => {
      const c = capas[i];
      svg.append('path').datum(p).attr('fill', c.color).attr('d', area);
      const estimado = (d) => { const f = idx[i].get(d.data.y); return f && esEstimada(f); };
      svg.append('path').datum(p).attr('fill', `url(#${pid})`).attr('d', area.defined(estimado));
      area.defined(() => true);
    });
    ejeAnios(svg, x, H - m.b, fs.eje);
    franjaAvisos(svg, x, H - m.b, av, x0, x1);
    svg.append('g').attr('class', 'eje').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(ny).tickFormat((v) => fmt(v)).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
    if (opts.unidad) svg.append('text').attr('class', 'rotulo g-unidad').attr('x', 0).attr('y', Math.ceil(fs.eje)).text(opts.unidad);
    const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#15181e').style('display', 'none');
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - (hF ? -hF : m.b)).attr('fill', 'transparent')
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
          h += `<div class="t-proc"><i class="t-mue" style="background:${c.color}"></i>${c.label}: <b style="font:600 13px var(--mono)">${fmt(f.v * (c.factor || 1))}</b><br><span class="t-met">${claseDe(f) === 'total' ? '' : `${muestraClase(claseDe(f))}${claseTexto(f)}`}${fuenteNombre(f) ? `${claseDe(f) === 'total' ? '' : ' · '}${fuenteNombre(f)}` : ''}</span></div>`;
        });
        tip(h + tipAvisos(opts.avisos || [], yr), ev);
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

export function tiras(cont, filasSeries, opts = {}) {
  cont.innerHTML = '';
  const W = Math.max(300, cont.clientWidth);
  const fs = tamLetra();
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
      if (!sig || sig.e !== f.e || claseDe(sig) !== claseDe(f) || (sig.v == null) !== (f.v == null)) {
        const k = f.v == null || f.e === 'sin' ? 'sin' : claseDe(f), col = COLOR_CLASE[k];
        if (k !== 'sin') {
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
  const tk = ticksAnios(x0, x1, xr - lab, fs.eje, (xr - lab) / (x1 + 1 - x0));
  svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${filasSeries.length * paso})`)
    .call(d3.axisBottom(x).tickValues(tk).tickFormat(d3.format('d')).tickSizeOuter(0));
}

