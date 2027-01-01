import { cargar, t, fmt, IDIOMA } from './comun.js';

const [A, PARC] = await Promise.all(['avisos.json', 'parciales.json'].map((f) => cargar(f).catch(() => null)));
const PC = PARC?.hay ? PARC : null;
const EN = IDIOMA.v === 'en';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const MARCA = '<i class="av-m" aria-hidden="true">!</i>';
export const textoAviso = (i) => (typeof i === 'number' ? A.textos[i] : i[0] === 'p' ? PC.textos[+i.slice(1)] : fraseSuma(...i.slice(1).split('|').map(Number)))[EN ? 1 : 0];
function fraseSuma(n, k) {
  const c = PC.suma[n === 1 ? (k ? 'uno_todos' : 'uno') : k === n ? 'todos' : k ? 'algunos' : 'ninguno'];
  return c.map((s) => s.replace('{n}', n).replace('{k}', k));
}

const GENERAL = new Set((A?.todos || []).map((r) => r[3]));
const SOLO_T = new Set(A?.solo_total || []);
const memo = new Map();
function deCifra(sid, iso) {
  const k = `${sid}|${iso}`;
  if (memo.has(k)) return memo.get(k);
  const vistos = new Set(), out = [];
  const mete = (r) => { const c = r.join(); if (!vistos.has(c)) { vistos.add(c); out.push(r); } };
  ((sid.startsWith('comparacion|') ? A.comparacion[sid.slice(12)] : A.cifras[sid])?.[iso] || []).forEach(mete);
  const no = A.sustituye[sid] || [];
  (A.hereda[sid] || []).forEach((s) => deCifra(s, iso).forEach((r) => { if (!no.includes(r[2])) mete(r.slice(0, 3)); }));
  A.todos.forEach(([pre, a, b, i]) => { if (sid.startsWith(pre)) mete([a, b, i]); });
  memo.set(k, out);
  return out;
}

const habDe = (de, sid, iso) => {
  const k = iso === 'MUNDO' ? 'mundo|World' : iso, h = A.hab[de];
  return h?.[sid]?.[k] ?? h?.[A.familia[sid]]?.[k] ?? [];
};
const deParc = (que, sid, iso) => PC?.[que][PC.como[sid] ?? sid]?.[iso] || [];
const SUMA_CO2 = (sid) => ['co2_fosil', 'blq_co2_total', 'co2e_total'].includes(sid) || (/^acum/.test(sid) && (A?.hereda[sid] || []).includes('co2_fosil'));
function parcialesDe(c, y0, y1, vacias, pon) {
  const base = c.desde ?? A?.acumula[c.sid];
  if (!PC || !c.sid || c.justa || c.sinCuenta) return;
  if (base == null) {
    deParc('cifras', c.sid, c.iso).forEach(([a, b, i]) => { const p = Math.max(a, y0, c.min ?? -Infinity), q = Math.min(b, y1); if (p <= q) pon({ i: `p${i}`, a: p, b: q, d0: p, d1: q, pc: !!c.hab }); });
    if (vacias) deParc('vacias', c.sid, c.iso).forEach(([a, b, i]) => { const q = Math.min(b, y1); if (a <= q) pon({ i: `p${i}`, a, b: q, d0: a, d1: q, vacia: true }); });
    return;
  }
  if (!SUMA_CO2(c.sid)) return;
  let n = 0, k = 0, d0 = Infinity, d1 = -Infinity;
  deParc('cifras', 'co2_fosil', c.iso).forEach(([a, b, i]) => { const p = Math.max(a, base), q = Math.min(b, y1); if (p > q) return; n += q - p + 1; if (PC.textos[i][2]) k += q - p + 1; d0 = Math.min(d0, p); d1 = Math.max(d1, q); });
  if (n) pon({ i: `s${n}|${k}`, a: Math.max(d0, y0), b: y1, d0, d1, suma: true });
}
export const cotaAlta = (sid, iso, y) => { const r = PC?.alto[sid]?.[iso]; return r?.[1][y - r[0]] ?? null; };
export const sumaIncompleta = (iso, y0, y1) => { let s = ''; parcialesDe({ sid: 'co2_fosil', iso, desde: y0 }, y0, y1, false, (v) => { s = textoAviso(v.i); }); return s; };

export const esHab = (sid) => !!A?.familia[sid];

export function avisosDe(cifras, y0 = -Infinity, y1 = Infinity, antes = false) {
  if (!(A || PC) || !cifras?.length) return [];
  const out = [], varias = new Set(cifras.filter(Boolean).map((c) => c.nom ?? '')).size > 1;
  for (const c of cifras) {
    if (!c) continue;
    parcialesDe(c, y0, y1, antes, (v) => out.push({ ...v, nom: c.nom ?? '', iso: c.iso, sid: c.sid, parcial: true, varias }));
    if (!A) continue;
    const base = c.desde ?? A.acumula[c.sid];
    const pon = ([a, b, i, sinCifra], suma, hab = false) => {
      const falta = antes && sinCifra, min = falta ? -Infinity : c.min ?? -Infinity;
      const a0 = Math.max(a, suma ? base : min), a1 = suma ? Infinity : b, d1 = Math.min(b, y1), z0 = falta ? -Infinity : y0;
      if (a0 > b || a0 > y1 || a1 < z0) return;
      out.push({ i, a: Math.max(a0, z0), b: Math.min(a1, y1), d0: suma ? a0 : Math.max(a0, z0), d1, nom: (hab ? c.pais : null) ?? c.nom ?? '', iso: c.iso, sid: c.sid, suma, hab, varias });
    };
    if (c.sid && !c.justa) deCifra(c.sid, c.iso).forEach((r) => { if (!(GENERAL.has(r[2]) && r[0] > (c.max ?? Infinity)) && !(c.hab && base == null && SOLO_T.has(r[2]))) pon(r, base != null); });
    if (c.hab) habDe(c.hab, c.sid, c.iso).forEach(([a, b, i]) => pon([a, b, i], false, true));
    if (c.met) (A.resp?.[c.iso] || []).forEach(([a, , i, al, hue]) => { if (al.includes(c.met[0]) && hue.includes(c.met[1])) pon([a, Infinity, i], false); });
  }
  return out;
}
export function primerAnio(q, iso) {
  const k = q?.idx?.get(iso);
  if (k == null) return undefined;
  const j = (q.pri ||= {})[iso] ??= q.p.v[k].findIndex((v) => v != null);
  return j < 0 ? undefined : q.p.y0 + j;
}
export function ultimoAnio(q, iso) {
  const k = q?.idx?.get(iso);
  if (k == null) return undefined;
  let j = q.p.v[k].length - 1;
  while (j >= 0 && q.p.v[k][j] == null) j--;
  return j < 0 ? undefined : q.p.y0 + j;
}
export const conError = (lista) => lista.filter((v) => !v.parcial);
export const hayAviso = (cifras, y0, y1 = y0) => conError(avisosDe(cifras, y0, y1)).length > 0;

const rango = (a, b) => (a === b ? `${a}` : `${a}–${b}`);
function porTexto(lista, primero = []) {
  const g = new Map(), sel = new Set(primero);
  [...lista].sort((p, q) => sel.has(q.iso) - sel.has(p.iso)).forEach((v) => {
    if (!g.has(v.i)) g.set(v.i, { i: v.i, suma: v.suma, de: new Map(), o: GENERAL.has(v.i) ? 9 : (sel.has(v.iso) ? 0 : 2) + (v.hab ? 0 : 1) });
    const de = g.get(v.i).de;
    if (!de.has(v.nom)) de.set(v.nom, []);
    de.get(v.nom).push([v.d0, v.d1]);
  });
  return [...g.values()].sort((p, q) => p.o - q.o);
}
function juntaAnios(rs) {
  const out = [];
  [...rs].sort((p, q) => p[0] - q[0]).forEach(([a, b]) => { const u = out.at(-1); if (u && a <= u[1] + 1) u[1] = Math.max(u[1], b); else out.push([a, b]); });
  return out.map(([a, b]) => rango(a, b)).join(', ');
}
const MAX_NOM = 6;
function quien(de, conNombre) {
  const e = [...de.entries()];
  if (!conNombre) return juntaAnios(e.flatMap(([, r]) => r));
  const porAnios = new Map();
  e.forEach(([n, r]) => { const y = juntaAnios(r); porAnios.set(y, [...(porAnios.get(y) || []), n]); });
  if (porAnios.size > 4) {
    const ys = e.flatMap(([, r]) => r.flat()), todas = t('según la cifra', 'depending on the figure');
    porAnios.clear();
    porAnios.set(`${rango(Math.min(...ys), Math.max(...ys))} (${todas})`, e.map(([n]) => n));
  }
  return [...porAnios.entries()].map(([y, ms]) => [y, ms.filter(Boolean)]).map(([y, ns]) => `${!ns.length ? '' : ns.length > MAX_NOM ? `${ns.slice(0, MAX_NOM).join(', ')} ${t(`y ${ns.length - MAX_NOM} más`, `and ${ns.length - MAX_NOM} more`)}` : ns.join(', ')}${ns.length ? ', ' : ''}${y}`).join('; ');
}

export function cajaAvisos(todos, { visibles = 2, franja = false, extra = '', primero = [] } = {}) {
  const lista = conError(todos), hp = cajaParciales(todos.filter((v) => v.parcial), franja, primero);
  return hp + cajaErrores(lista, { visibles, franja, extra, primero });
}
function cajaParciales(lista, franja, primero) {
  if (!lista.length) return '';
  const g = porTexto(lista, primero), conNombre = lista.some((v) => v.varias) || new Set(lista.map((v) => v.nom)).size > 1;
  const con = lista.filter((v) => !v.vacia), ps = new Set(con.map((v) => v.iso)).size;
  const tit = !con.length ? t('Años sin cifra de CO2 fósil', 'Years with no fossil CO2 figure')
    : con.every((v) => v.suma) ? (ps > 1 ? t(`En la suma de ${ps} países hay años a los que les falta algún combustible: es un mínimo`, `The sum of ${ps} countries has years with a missing fuel: it is a minimum`) : t('En esta suma hay años a los que les falta algún combustible: es un mínimo', 'This sum has years with a missing fuel: it is a minimum'))
      : ps > 1 ? t(`Al total de ${ps} países le falta algún combustible: es un mínimo`, `The total of ${ps} countries is missing a fuel: it is a minimum`) : t('En algunos años, a este total le falta algún combustible: es un mínimo', 'In some years, this total is missing a fuel: it is a minimum');
  const li = (x) => `<li data-avp="${x.i}"><b>${esc(quien(x.de, conNombre))}</b>. ${esc(textoAviso(x.i))}</li>`;
  return `<details class="av-p"><summary>${tit}${franja && con.some((v) => !v.suma) ? ` <span class="av-l"><i class="av-f av-fp" aria-hidden="true"></i>${t('años incompletos', 'incomplete years')}</span>` : ''}</summary><ul>${g.map(li).join('')}</ul></details>`;
}
function cajaErrores(lista, { visibles, franja, extra, primero }) {
  if (!lista.length) return !extra ? '' : `<p class="av-t">${MARCA}<b>${t('Aviso sobre estas cifras', 'Warning about these figures')}</b></p>${extra}`;
  const g = porTexto(lista, primero), conNombre = lista.some((v) => v.varias) || new Set(lista.map((v) => v.nom)).size > 1;
  const li = (x) => `<li data-av="${x.i}"><b>${esc(quien(x.de, conNombre))}</b>${x.suma ? ` <span class="av-s">${t('(dentro de la suma)', '(within the sum)')}</span>` : ''}. ${esc(textoAviso(x.i))}</li>`;
  const ps = new Set(lista.map((x) => x.iso)), nP = [...ps].every((k) => /^[A-Z]{3}$/.test(k)) ? ps.size : 1;
  const de = nP > 1 ? t(`las cifras de ${nP} países`, `the figures of ${nP} countries`) : t('estas cifras', 'these figures');
  const v = g.length <= visibles + 1 ? g.length : visibles;
  return `<p class="av-t">${MARCA}<b>${g.length === 1 ? t('Aviso sobre', 'Warning about') : t(`${g.length} avisos sobre`, `${g.length} warnings about`)} ${de}</b>${franja ? ` <span class="av-l"><i class="av-f" aria-hidden="true"></i>${t('años con aviso', 'years with a warning')}</span>` : ''}</p>
    <ul>${g.slice(0, v).map(li).join('')}</ul>${g.length > v ? `<details><summary data-imagen="${t(`y otros ${g.length - v} avisos, en la página`, `and ${g.length - v} more warnings, on the page`)}">${t(`Ver los otros ${g.length - v} avisos`, `See the other ${g.length - v} warnings`)}</summary><ul>${g.slice(v).map(li).join('')}</ul></details>` : ''}${extra}`;
}
export function ponerCaja(cont, lista, op = {}) {
  const html = cajaAvisos(lista, op) || (op.vacia ? `<p class="av-t">${op.vacia}</p>` : '');
  let el = cont._avisos;
  if (!el || !el.isConnected) {
    if (!html) return null;
    el = cont._avisos = document.createElement('aside');
    el.className = 'avisos';
    el.setAttribute('aria-label', t('Avisos sobre estas cifras', 'Warnings about these figures'));
    (cont._periodo?.isConnected ? cont._periodo : cont).after(el);
  }
  const CUAL = ['details:not(.av-p)', 'details.av-p'], abierta = CUAL.map((q) => el.querySelector(q)?.open);
  if (el._html !== html) { el.innerHTML = html; el._html = html; }
  CUAL.forEach((q, i) => { const d = el.querySelector(q); if (abierta[i] && d) d.open = true; });
  el.classList.toggle('av-solo-p', !el.querySelector('.av-t'));
  el.hidden = !html;
  requestAnimationFrame(() => { if (el.scrollHeight > el.clientHeight + 2) el.tabIndex = 0; else el.removeAttribute('tabindex'); });
  return el;
}

export function franjaAvisos(svg, x, y, todos, x0, x1, alto = 5) {
  tira(svg, x, y, todos.filter((v) => v.parcial && !v.vacia && !v.suma), x0, x1, alto, 'av-franja-p');
  tira(svg, x, y, conError(todos), x0, x1, alto, 'av-franja');
}
function tira(svg, x, y, lista, x0, x1, alto, clase) {
  const anios = new Set();
  lista.forEach((v) => { for (let k = Math.max(x0, v.a); k <= Math.min(x1, v.b); k++) anios.add(k); });
  if (!anios.size) return;
  const g = svg.append('g').attr('class', clase).attr('pointer-events', 'none');
  const medio = (x(x0 + 1) - x(x0)) / 2, [r0, r1] = [x(x0), x(x1)];
  let a = null;
  for (let k = x0; k <= x1 + 1; k++) {
    if (anios.has(k)) { a ??= k; continue; }
    if (a == null) continue;
    const p = Math.max(r0, x(a) - medio), q = Math.min(r1, x(k - 1) + medio);
    g.append('rect').attr('x', p).attr('y', y).attr('width', Math.max(1.5, q - p)).attr('height', alto);
    a = null;
  }
}

export function marcasAviso(svg, pts, lado = 9) {
  const g = svg.append('g').attr('class', 'av-puntos').attr('pointer-events', 'none');
  pts.forEach(([x, y]) => {
    g.append('rect').attr('x', x - lado / 2).attr('y', y - lado / 2).attr('width', lado).attr('height', lado);
    g.append('text').attr('x', x).attr('y', y).attr('dy', '0.36em').attr('text-anchor', 'middle').attr('font-size', lado * 0.95).text('!');
  });
  return g;
}

export function tipAvisos(cifras, anio, { max = 2 } = {}) {
  const ys = [].concat(anio), l = ys.flatMap((y) => conError(avisosDe(cifras, y, y)));
  const par = lineaParcial(cifras, ys, max);
  if (!l.length) return par;
  const sumas = l.filter((v) => v.suma), g = porTexto(l.filter((v) => !v.suma)), conNombre = cifras.length > 1;
  const linea = (h) => `<div class="t-proc t-aviso">${MARCA}${h}</div>`;
  return g.slice(0, max).map((x) => linea(`${conNombre && [...x.de.keys()].some(Boolean) ? `<b>${esc([...x.de.keys()].slice(0, 3).join(', '))}.</b> ` : ''}${esc(textoAviso(x.i))}`)).join('')
    + (g.length > max ? linea(t(`y ${g.length - max} avisos más de este año, debajo de la gráfica`, `and ${g.length - max} more warnings for this year, below the chart`)) : '')
    + (sumas.length ? linea(t(`Esta suma incluye años con aviso${conNombre ? `: ${esc([...new Set(sumas.map((v) => v.nom))].filter(Boolean).slice(0, 4).join(', '))}` : ''}. Se detallan debajo.`, `This sum includes years with a warning${conNombre ? `: ${esc([...new Set(sumas.map((v) => v.nom))].filter(Boolean).slice(0, 4).join(', '))}` : ''}. Details below.`)) : '')
    + par;
}

function lineaParcial(cifras, ys, max) {
  if (!PC) return '';
  const l = ys.flatMap((y) => avisosDe(cifras, y, y, true).filter((v) => v.parcial && v.a <= y && v.b >= y));
  const g = porTexto(l), conNombre = cifras.length > 1, uno = l.length === 1 && !l[0].suma && !l[0].pc ? cotaAlta(l[0].sid, l[0].iso, ys[0]) : null;
  return g.slice(0, max).map((x) => `<div class="t-proc t-parcial">${conNombre && [...x.de.keys()].some(Boolean) ? `<b>${esc([...x.de.keys()].slice(0, 3).join(', '))}${x.de.size > 3 ? ` ${t(`y ${x.de.size - 3} más`, `and ${x.de.size - 3} more`)}` : ''}.</b> ` : ''}${esc(textoAviso(x.i))}${uno != null ? ` ${t('Cota alta', 'Upper bound')}: ${fmt(uno)} Mt.` : ''}</div>`).join('');
}

export const avisosComparacion = (sid, nombre) => Object.keys(A?.comparacion?.[sid] || {}).map((iso) => ({ sid: `comparacion|${sid}`, iso, nom: nombre(iso) }));

export function cifrasMetodo(m, iso, nom) {
  const al = m.alcance || '';
  const sid = m.familia === 'extraccion' ? 'co2_extraccion_total' : /gei/.test(al) ? 'co2e_total' : /suelo/.test(al) ? 'blq_co2_total' : 'co2_fosil';
  const justa = /parte_justa/.test(m.metodo_id || '');
  return [{ sid, iso, nom, justa, desde: +m.inicio || 1850, hab: m.por_habitante === 'hab' ? 'base' : null, met: justa ? null : [al, m.huecos], sinCuenta: PC?.sin_cuenta.includes(m.metodo_id) }];
}
export function notaParteJusta(metodos, isos) {
  if (!A) return '';
  const con = isos.filter(([iso]) => metodos.some((m) => /^(parte_justa|hickel)$/.test(m.familia) && habDe('base', cifrasMetodo(m, iso)[0].sid, iso).some((r) => r[1] >= (+m.inicio || 1850))));
  return !con.length ? '' : `<p class="av-x">${t(`La parte justa y el exceso reparten por la población de cada año, y la de antes de 1950 lleva aviso en ${con.map(([, n]) => esc(n)).join(', ')}: esos años también cambian el reparto.`, `The fair share and the excess are split by each year's population, and the one before 1950 carries a warning for ${con.map(([, n]) => esc(n)).join(', ')}: those years also change the split.`)}</p>`;
}
export const notaPib = () => `<p class="av-x">${t('Por unidad de PIB: el PIB total es el PIB por habitante por esa misma población, así que el aviso de «por habitante» vale también para esta cifra.', 'Per unit of GDP: total GDP is GDP per person times that same population, so the “per inhabitant” warning also applies to this figure.')}</p>`;
export const paisesHab = (sid, q, de = 'web') => Object.entries(A?.hab[de]?.[A.familia[sid]] || {}).filter(([iso, tr]) => { const y = primerAnio(q, iso); return y != null && tr.some((r) => r[1] >= y); }).map(([iso]) => iso);

export const sinAvisosEn = (y) => t(`Sin avisos sobre las cifras de ${y}. En otros años sí los hay.`, `No warnings about the ${y} figures. There are some in other years.`);
export const marcaTxt = (cifras, anio) => { const x = avisoCSV(cifras, anio, false); return x ? `<span class="av-c" title="${esc(x).replace(/"/g, '&quot;')}">!</span>` : ''; };
export const tipCuantos = (n) => (n ? `<div class="t-proc t-aviso">${MARCA}${t(`${n} ${n === 1 ? 'país' : 'países'} con aviso ese año; se detallan debajo`, `${n} ${n === 1 ? 'country' : 'countries'} with a warning that year; see below`)}</div>` : '');

export const avisoCSV = (cifras, anio, parciales = true) => [...new Set([].concat(anio).flatMap((y) => avisosDe(cifras, y, y)).filter((v) => parciales || !v.parcial).map((v) => (v.suma && !v.parcial ? t('la suma incluye años con aviso', 'the sum includes years with a warning') : textoAviso(v.i))))].join(' | ');

export const DE = Symbol('de');
const SIN_LISTA = ['Energy History Project'];
const sinBajar = (sid, iso, y) => (A ? A.sin_descarga?.[sid]?.[iso]?.find(([a, b]) => y >= a && y <= b)?.[2] : /^(ene_.*|co2_(extraccion_)?(carbon|petroleo|gas))$/.test(sid) && SIN_LISTA[0]);
export function descargable(filas) {
  return filas.map((r) => {
    let fu = null, o = r;
    for (const { cols, sids, iso, anios } of r[DE] || []) {
      const van = cols.filter((c) => typeof r[c] === 'number');
      const q = van.length && sids.flatMap((s) => [].concat(iso).flatMap((i) => anios.map((y) => sinBajar(s, i, y)))).find(Boolean);
      if (q) { o = { ...o, ...Object.fromEntries(van.map((c) => [c, null])) }; fu = q; }
    }
    return fu ? { ...o, sin_cifra: t(`${fu}: esta fuente no permite la descarga sin su permiso`, `${fu}: this source does not allow downloads without its permission`) } : r;
  });
}
export const notaSinCifra = () => t('sin_cifra: la cifra, o la que se calcula con ella, se ve en la gráfica y no va en la descarga, porque su fuente no lo permite sin su permiso.', 'sin_cifra (no figure): the figure, or the one worked out from it, is shown in the chart and is not in the download, because its source does not allow it without its permission.');

window.__avisos = { A, PC, avisosDe, textoAviso };
