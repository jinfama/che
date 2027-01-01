import { t, fmt } from './comun.js';

export const ORDEN_CLASES = ['observado', 'repartido', 'empalmado', 'estimado', 'modelo', 'cero', 'sin'];
export const COLOR_CLASE = {
  observado: '#15181e', repartido: '#2d6ab0', empalmado: '#8fc0ee', estimado: '#ee5a24', modelo: '#8a8f98', cero: '#c9c4b8', sin: '#ffffff',
};
export const TRAZO_CLASE = {
  observado: [2.5, null], repartido: [1.6, null], empalmado: [1.8, '7 2.5 1.5 2.5'], estimado: [2.2, '6 3.5'], modelo: [2.3, '1.5 3.2'], cero: [1.2, null], sin: [0, null],
  total: [2, null],
};

let C = null;
export function ponerCodigos(c) { C = c; }

export const claseDe = (f) => (!f ? 'sin' : f.c || (f.sc ? 'total' : C?.estados?.[f.e]?.clase || 'sin'));
export const sinClase = (fs) => (fs || []).map((f) => ({ ...f, sc: true }));
export const nombreClase = (k) => { const c = C?.clases?.[k]; return c ? t(c.es, c.en) : k; };
export const textoClase = (k) => { const c = C?.clases?.[k]; return c ? t(c.x, c.xn) : ''; };
export const esEstimada = (f) => claseDe(f) === 'estimado';
export const trazo = (f) => TRAZO_CLASE[claseDe(f)] || TRAZO_CLASE.observado;

const CUOTA_DE = {
  gcp: ['el Global Carbon Project', 'the Global Carbon Project'],
  primap: ['PRIMAP-hist', 'PRIMAP-hist'],
  paises_sucesores: ['los propios países sucesores, en un año de referencia', 'the successor countries themselves, in a reference year'],
  fuente_por_republicas: ['una fuente con cifras por repúblicas', 'a source with figures by republic'],
  fuente_por_republicas_todos_los_combustibles: ['una fuente con cifras por repúblicas, con todos los combustibles juntos', 'a source with figures by republic, all fuels together'],
  fuente_por_distritos: ['una fuente con cifras por distritos', 'a source with figures by district'],
};
const DOBLE = { paises_sucesores_y_fuente_por_republicas: ['paises_sucesores', 'fuente_por_republicas'] };
function cuotaTxt(cu) {
  if (!cu) return '';
  const ks = [...new Set(cu.split(';').flatMap((k) => DOBLE[k] || [k]))];
  const n = ks.filter((k) => CUOTA_DE[k] && !(k === 'fuente_por_republicas' && ks.includes('fuente_por_republicas_todos_los_combustibles'))).map((k) => t(...CUOTA_DE[k]));
  if (n.length) return t(`cuota según ${n.join(' y ')}`, `share from ${n.join(' and ')}`);
  return ks.includes('entre_flujos') ? t('repartido entre flujos de una misma fuente', 'split between flows of one source') : '';
}

const frase = (i) => (C?.frases_clases?.[i - 1] ? t(...C.frases_clases[i - 1]) : '');
function incluyeTxt(i) {
  const n = frase(i).split(', ');
  return n.length > 4 ? t(`otros ${n.length} países de hoy`, `${n.length} other countries of today`) : n.join(', ');
}
function incluyeOParte(f) {
  const quien = incluyeTxt(f.inc);
  if (!f.iq) return t(`incluye ${quien}`, `includes ${quien}`) + salvoRepartido(f.mz);
  const terr = t(`un territorio de entonces que abarcaba también ${quien}`, `a territory of the time that also covered ${quien}`);
  return f.iq > 0 ? t(`es el ${fmt(f.iq, 1)} % del total de ${terr}`, `it is ${fmt(f.iq, 1)} % of the total for ${terr}`)
    : t(`es una parte del total de ${terr}`, `it is a share of the total for ${terr}`);
}
const movida = (r, v, u) => {
  const p = Math.abs(r - 1) * 100, n = r >= 2 ? t(`multiplicada por ${fmt(r, 1)}`, `multiplied by ${fmt(r, 1)}`) : `${r > 1 ? t('subida', 'raised') : t('bajada', 'lowered')} ${t('un', 'by')} ${fmt(p, 1)} %`;
  if (v != null && u && r > 0) return t(`la fuente da ${fmt(v / r)} ${u}; aquí, ${n} para empalmar`, `the source gives ${fmt(v / r)} ${u}; here, ${n} to splice`);
  return t(`cifra de la fuente ${n} para empalmar`, `source figure ${n} to splice`);
};
const TERMINO = { production: ['producción', 'production'], imports: ['importaciones', 'imports'], exports: ['exportaciones', 'exports'], bunkers: ['búnkeres', 'bunkers'], stock_change: ['existencias', 'stocks'] };
const supuestos = (tz) => { const n = [...new Set(tz.split(';'))].map((k) => t(...(TERMINO[k] || [k, k]))).join(', '); return t(`sin cifra, y cuenta como cero: ${n}`, `no figure, counted as zero: ${n}`); };

export function parteFuente(f) {
  if (f?.pf == null || !(f.pf > 0 && f.pf < 100)) return '';
  const n = f.pf < 1 ? t('menos del 1 %', 'less than 1 %') : f.pf > 99 ? t('más del 99 %', 'more than 99 %') : `${fmt(f.pf, 0)} %`;
  return t(`${n} de fuente`, `${n} from sources`);
}
const LETRA = { o: ['observado', 'observed'], r: ['repartido', 'apportioned'], e: ['empalmado', 'spliced'], t: ['estimado', 'estimated'], m: ['de un modelo', 'from a model'] };
export function composicion(mz) {
  const p = [...(mz || '').matchAll(/([oretm])([\d.]+)/g)].map(([, l, v]) => [l, +v]).sort((a, b) => b[1] - a[1]);
  if (!p.length) return '';
  const n = (v) => (v < 1 ? t('menos del 1 %', 'less than 1 %') : v > 99 ? t('más del 99 %', 'more than 99 %') : `${fmt(v, 0)} %`);
  if (p.length > 1 && p.every(([, v]) => v >= 1)) p[0][1] = 100 - p.slice(1).reduce((s, [, v]) => s + Math.round(v), 0);
  return t('del total: ', 'of the total: ') + p.map(([l, v]) => `${n(v)} ${t(...LETRA[l])}`).join(', ');
}
function salvoRepartido(mz) {
  const r = +((mz || '').match(/r([\d.]+)/)?.[1] || 0);
  if (!(r > 0)) return '';
  const n = r < 1 ? t('menos del 1 %', 'less than 1 %') : `${fmt(r, 0)} %`;
  return t(`, salvo en la parte repartida (${n})`, `, except in the apportioned part (${n})`);
}
export function tablaClases(columnas, grupos = []) {
  const ks = ORDEN_CLASES.filter((k) => columnas.some(([, p]) => p[k] > 0));
  return `<table class="cl-tab"><thead>${grupos.length > 1 ? `<tr><th></th>${grupos.map((g) => `<th colspan="2">${g}</th>`).join('')}</tr>` : ''}<tr><th></th>${columnas.map(([r]) => `<th>${r}</th>`).join('')}</tr></thead><tbody>
    ${ks.map((k) => `<tr title="${textoClase(k).replaceAll('"', '&quot;')}"><td>${muestraClase(k)}${nombreClase(k)}</td>${columnas.map(([, p]) => `<td class="n">${pctClase(p[k])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
export const muestraClase = (k, clase = 'cl-i') => `<i class="${clase}${k === 'sin' ? ' vacio' : ''}" style="background:${COLOR_CLASE[k] || '#fff'}"></i>`;

export function detalleEstado(f, k = claseDe(f)) {
  const est = C?.estados?.[f.e] || {};
  return est.clase === k || (f.e === 'est' && k !== 'modelo') ? t(est.det || '', est.detn || '') : '';
}
const DICE_MAS = new Set(['obs_esp', 'der', 'tot_est', 'relleno', 'cero_pub', 'cero_regla']);
export function claseHTML(f, dicho, unidad) {
  const k = claseDe(f), est = C?.estados?.[f.e] || {};
  if (k === 'total') return `<span class="t-cla"><b>${t(est.es || '', est.en || '')}</b></span>`;
  const l1 = [f.mz ? composicion(f.mz) : parteFuente(f), DICE_MAS.has(f.e) ? detalleEstado(f, k) : '', f.rz && k === 'empalmado' ? movida(f.rz, f.v, unidad) : ''].filter(Boolean);
  let l2 = [f.av && f.cu === 'entre_flujos' ? '' : cuotaTxt(f.cu), f.inc ? incluyeOParte(f) : '',
    f.tm ? t(`cubre solo una parte del país de hoy: ${frase(f.tm)}`, `covers only part of today's country: ${frase(f.tm)}`) : '',
    f.tz ? supuestos(f.tz) : '', f.av ? frase(f.av).replace(/\.$/, '') : ''].filter((x) => x && !dicho?.has(x));
  l2.forEach((x) => dicho?.add(x)); l2 = l2.join('; ');
  return `<span class="t-cla">${muestraClase(k)}<b>${nombreClase(k)}</b></span>${l1.length ? ` · ${l1.join(' · ')}` : ''}${l2 ? `<br><span class="t-cuo">${l2.charAt(0).toUpperCase()}${l2.slice(1)}</span>` : ''}`;
}
export const claseTexto = (f) => [nombreClase(claseDe(f)), f.mz ? composicion(f.mz) : parteFuente(f)].filter(Boolean).join(', ');

export function leyendaTrazo(claves = ['observado', 'repartido', 'empalmado', 'estimado', 'modelo']) {
  const nom = nombreClase;
  return `<div class="leyenda ley-clases">${claves.map((k) => `<span><svg width="30" height="8" aria-hidden="true"><line x1="0" y1="4" x2="30" y2="4" stroke="#15181e" stroke-width="${TRAZO_CLASE[k][0]}" stroke-dasharray="${TRAZO_CLASE[k][1] || ''}"/></svg>${nom(k)}</span>`).join('')}</div>`;
}
export function leyendaClases(claves) {
  return `<div class="leyenda ley-clases">${claves.map((k) => {
    return `<span title="${textoClase(k).replaceAll('"', '&quot;')}">${muestraClase(k, 'cuad')}${nombreClase(k)}</span>`;
  }).join('')}</div>`;
}

export const pctClase = (v) => (!(v > 0) ? '—' : v < 1 ? '<1 %' : v > 99 && v < 100 ? '>99 %' : `${fmt(v, 0)} %`);
export function barraClases(partes, { rotulo = '' } = {}) {
  const ks = ORDEN_CLASES.filter((k) => partes[k] > 0), pct = pctClase;
  const claro = (k) => ['empalmado', 'cero', 'sin'].includes(k);
  return `<div class="cl-fila">${rotulo ? `<div class="cl-rot">${rotulo}</div>` : ''}
    <div class="cl-barra" role="img" aria-label="${ks.map((k) => `${nombreClase(k)} ${pct(partes[k])}`).join('; ')}">
    ${ks.map((k) => `<span class="${claro(k) ? 'claro' : ''}" style="flex-grow:${partes[k]};background:${COLOR_CLASE[k]}" title="${nombreClase(k)}: ${pct(partes[k])}">${partes[k] >= 7 ? pct(partes[k]) : ''}</span>`).join('')}</div></div>`;
}
