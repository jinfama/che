// CHE · portada «abundancia y humo» (Juan, 2-dic). Arriba, en el cielo, la abundancia como luz: cada país es un
// resplandor del tamaño de su economía (PIB total) y con el brillo de su desarrollo (IDH reestimado o PIB por
// habitante). Abajo, el mismo mundo en espejo: humo que sale de cada país según su CO2 fósil, brasas donde hay CO2 de
// usos del suelo (deforestación) y fábricas en los mayores emisores. De fondo, la línea histórica de cada mitad.
// La mitad sin el ratón queda apagada. Todo sale del proyecto (data/che); por habitante = ÷ población sellada.
import { arrancar, cargar, t, fmt, nombre, desRLE, tip, geoMundo } from './comun.js';

arrancar('index.html');
const [co2, suelo, pob, idh, pib, pibT, indice, geo, mundo, eC, eP, eG] = await Promise.all([
  cargar('panel/co2_fosil.json'), cargar('panel/co2_suelo.json'), cargar('panel/pob.json'), cargar('panel/idh.json'), cargar('panel/pib_pc.json'),
  cargar('panel/pib_total.json'), cargar('indice.json'), geoMundo(), cargar('mundo.json'),
  cargar('panel/ene_carbon_cons.json'), cargar('panel/ene_petroleo_cons.json'), cargar('panel/ene_gas_cons.json'),
]);
const meta = new Map(indice.map((p) => [p.iso3, p]));
const Y0 = 1870, Y1 = 2023;
function acceso(panel) {
  const idx = new Map(panel.iso.map((i, k) => [i, k])), fl = panel.f ? panel.f.map((r) => desRLE(r, panel.y1 - panel.y0 + 1)) : null;
  return (iso, y) => { const k = idx.get(iso); if (k == null) return [null, 0]; const j = y - panel.y0; if (j < 0 || j >= panel.v[k].length) return [null, 0]; return [panel.v[k][j], fl && fl[k][j] === 1 ? 1 : 0]; };
}
const vCO2 = acceso(co2), vSUE = acceso(suelo), vPOB = acceso(pob), vIDH = acceso(idh), vPIB = acceso(pib), vPIBT = acceso(pibT);
const vENE = { carbon: acceso(eC), petroleo: acceso(eP), gas: acceso(eG) };
let modoProg = 'idh', modoEmi = 'pc', anio = Y0, sel = null, selMitad = 'arriba', encima = null, foco = null;

const maqueta = document.getElementById('maqueta'), canvas = document.getElementById('lienzo'), ctx = canvas.getContext('2d');
const dpr = Math.min(2, window.devicePixelRatio || 1);
const feats = geo.fc.features.filter((f) => f.iso3 !== 'ATA');
const proj = d3.geoEqualEarth();
let W, H, HOR, rotLon = 10, caminos = [], cen = new Map(), esfera;

function medir() {
  W = maqueta.clientWidth; H = maqueta.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  HOR = Math.floor((H - 7) / 2);
  const movil = W < 760, x0 = W >= 1100 ? W * 0.24 : W * 0.02;
  proj.rotate([rotLon, 0]).fitExtent([[x0, movil ? HOR * 0.34 : 12], [W * 0.985, HOR - 6]], { type: 'Sphere' });
  construir();
}
function construir() {
  proj.rotate([rotLon, 0]);
  const path = d3.geoPath(proj);
  caminos = feats.map((f) => ({ iso: f.iso3, p: new Path2D(path(f) || '') }));
  cen = new Map(feats.filter((f) => f.iso3).map((f) => { const c = path.centroid(f); return [f.iso3, Number.isFinite(c[0]) ? c : null]; }));
  esfera = new Path2D(path({ type: 'Sphere' }));
  // siluetas fijas (no cambian con el año): se dibujan una vez por giro en una capa aparte
  FONDO.width = W * dpr; FONDO.height = H * dpr;
  const g = FONDO.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = 'rgba(255,255,255,.09)'; caminos.forEach((c) => g.fill(c.p));
  g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 0.5; caminos.forEach((c) => g.stroke(c.p));
  g.setTransform(dpr, 0, 0, -dpr, 0, dpr * (2 * HOR + 7));
  g.fillStyle = 'rgba(21,24,30,.14)'; caminos.forEach((c) => g.fill(c.p));
  g.strokeStyle = 'rgba(21,24,30,.22)'; g.lineWidth = 0.5; caminos.forEach((c) => g.stroke(c.p));
}
const FONDO = document.createElement('canvas');
const espejo = (y) => 2 * HOR + 7 - y;
// resplandor dibujado una sola vez y reutilizado (rendimiento)
const SPRITE = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,236,160,.85)'); r.addColorStop(0.6, 'rgba(255,190,70,.35)'); r.addColorStop(1, 'rgba(255,170,40,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); return c; })();   // reflejo respecto a la franja blanca

// ───────── valores ─────────
const brillo = (iso, y = anio) => {
  if (modoProg === 'idh') { const [v] = vIDH(iso, y); return v == null ? null : Math.max(0, Math.min(1, (v - 0.2) / 0.75)); }
  const [g] = vPIB(iso, y); return g == null ? null : Math.max(0, Math.min(1, (Math.log10(g) - 2.7) / (4.8 - 2.7)));
};
const tamano = (iso, y = anio) => { const [g] = vPIBT(iso, y); return g == null ? null : g; };
function emision(iso, y = anio) {
  const [c, e] = vCO2(iso, y); if (c == null) return [null, 0];
  if (modoEmi === 'total') return [c, e];
  const [p] = vPOB(iso, y); return p ? [c * 1e6 / p, e] : [null, 0];
}
// líneas históricas de fondo: arriba, la mediana del progreso de los países; abajo, el CO2 fósil del mundo (total del proyecto)
function lineaProgreso() { return d3.range(Y0, Y1 + 1).map((y) => { const v = indice.map((p) => (modoProg === 'idh' ? vIDH(p.iso3, y)[0] : vPIB(p.iso3, y)[0])).filter((x) => x != null); return [y, v.length ? d3.median(v) : null]; }); }
let LP = lineaProgreso();
const wf = mundo['CO2|fossil_total'];
const LE = d3.range(Y0, Y1 + 1).map((y) => [y, wf ? wf.v[y - wf.y0] ?? null : null]);

// ───────── partículas: humo (CO2 fósil) y brasas (CO2 de usos del suelo) ─────────
const parts = [];
function emitir() {
  const fac = (modoEmi === 'total' ? 1 / 260 : 1 / 26) * (foco === 'abajo' ? 1.7 : 1);
  cen.forEach((c, iso) => {
    if (!c) return;
    const [e] = emision(iso); const [s] = vSUE(iso, anio);
    const yb = espejo(c[1]);
    if (e > 0) { let n = e * fac; while (n > 0) { if (Math.random() < Math.min(1, n)) parts.push({ x: c[0] + (Math.random() - 0.5) * 4, y: yb, vx: (Math.random() - 0.5) * 0.25, vy: 0.35 + Math.random() * 0.5, r: 1.5, vida: 1, tipo: 'humo', iso }); n -= 1; } }
    if (s > 0) { let n = s / 90; while (n > 0) { if (Math.random() < Math.min(1, n)) parts.push({ x: c[0] + (Math.random() - 0.5) * 10, y: yb + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 0.3, vy: 0.15 + Math.random() * 0.3, r: 1 + Math.random() * 1.6, vida: 1, tipo: 'fuego', iso }); n -= 1; } }
  });
  if (parts.length > 2600) parts.splice(0, parts.length - 2600);
}

// ───────── dibujo ─────────
function pintar() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cielo = ctx.createLinearGradient(0, 0, 0, HOR); cielo.addColorStop(0, '#1d4a84'); cielo.addColorStop(1, '#4b92dc');
  ctx.fillStyle = cielo; ctx.fillRect(0, 0, W, HOR);
  const tierra = ctx.createLinearGradient(0, HOR + 7, 0, H); tierra.addColorStop(0, '#ee5a24'); tierra.addColorStop(1, '#a8320f');
  ctx.fillStyle = tierra; ctx.fillRect(0, HOR + 7, W, H - HOR - 7);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, HOR, W, 7);
  const xs = d3.scaleLinear([Y0, Y1], [W * 0.04, W * 0.96]);
  // ── arriba: línea histórica, silueta y luces de abundancia
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, HOR); ctx.clip();
  const maxP = d3.max(LP, (d) => d[1]) || 1;
  const yP = d3.scaleLinear([0, maxP], [HOR - 16, HOR * 0.18]);
  ctx.beginPath(); LP.forEach((d, i) => { if (d[1] == null) return; i && LP[i - 1][1] != null ? ctx.lineTo(xs(d[0]), yP(d[1])) : ctx.moveTo(xs(d[0]), yP(d[1])); });
  ctx.strokeStyle = 'rgba(255,251,232,.28)'; ctx.lineWidth = 2.5; ctx.stroke();
  const pa = LP.find((d) => d[0] === anio); if (pa && pa[1] != null) { ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(xs(anio), yP(pa[1]), 4, 0, 7); ctx.fill(); }
  ctx.drawImage(FONDO, 0, 0, W, H);
  const apagadoArriba = foco === 'abajo' ? 0.14 : foco === 'arriba' ? 1 : 0.6, crece = foco === 'arriba' ? 1.3 : 1;
  const maxT = d3.max(indice, (p) => tamano(p.iso3)) || 1;
  const rMax = Math.min(W, H) * 0.1;
  ctx.globalCompositeOperation = 'lighter';
  const luces = [];
  cen.forEach((c, iso) => {
    if (!c) return; const b = brillo(iso), g = tamano(iso); if (b == null || g == null) return;
    const marcado = iso === encima || iso === sel, otro = (encima || sel) && !marcado && foco === 'arriba';
    const r = (4 + Math.sqrt(g / maxT) * rMax) * crece * (marcado ? 1.8 : 1);
    const a = Math.min(1, (0.16 + 0.84 * Math.pow(b, 1.4)) * apagadoArriba * (marcado ? 1.6 : otro ? 0.55 : 1));
    ctx.globalAlpha = a; ctx.drawImage(SPRITE, c[0] - r, c[1] - r, 2 * r, 2 * r); ctx.globalAlpha = 1;
    luces.push({ iso, c, b, r, peso: b * Math.sqrt(g) });
  });
  if (foco === 'arriba') {
    luces.filter((l) => l.b > 0.75).forEach((l) => { const k = 0.5 + 0.5 * Math.sin(performance.now() / 260 + l.c[0]); ctx.strokeStyle = `rgba(255,255,255,${0.35 + 0.5 * k})`; ctx.lineWidth = 1; const L = 5 + 6 * k; ctx.beginPath(); ctx.moveTo(l.c[0] - L, l.c[1]); ctx.lineTo(l.c[0] + L, l.c[1]); ctx.moveTo(l.c[0], l.c[1] - L); ctx.lineTo(l.c[0], l.c[1] + L); ctx.stroke(); });
  }
  ctx.globalCompositeOperation = 'source-over';
  if (foco === 'abajo') { ctx.fillStyle = 'rgba(10,18,32,.45)'; ctx.fillRect(0, 0, W, HOR); }
  if (foco === 'arriba') {
    ctx.font = '600 11px "IBM Plex Sans", sans-serif'; ctx.textAlign = 'center';
    luces.sort((a, b) => b.peso - a.peso).slice(0, W < 760 ? 4 : 9).forEach((l) => { ctx.fillStyle = 'rgba(29,74,132,.85)'; const tx = nombre(meta.get(l.iso)); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(29,74,132,.85)'; ctx.strokeText(tx, l.c[0], l.c[1] - 8); ctx.fillStyle = '#fffbe8'; ctx.fillText(tx, l.c[0], l.c[1] - 8); });
  }
  anillo(false);
  ctx.restore();
  // ── abajo: línea histórica del CO2 del mundo, silueta en espejo, fábricas, humo y brasas
  ctx.save(); ctx.beginPath(); ctx.rect(0, HOR + 7, W, H - HOR - 7); ctx.clip();
  const maxE = d3.max(LE, (d) => d[1]) || 1;
  const yE = d3.scaleLinear([0, maxE], [HOR + 22, H - 60]);
  ctx.beginPath(); LE.forEach((d, i) => { if (d[1] == null) return; i && LE[i - 1][1] != null ? ctx.lineTo(xs(d[0]), yE(d[1])) : ctx.moveTo(xs(d[0]), yE(d[1])); });
  ctx.strokeStyle = 'rgba(21,24,30,.3)'; ctx.lineWidth = 2.5; ctx.stroke();
  const ea = LE.find((d) => d[0] === anio); if (ea && ea[1] != null) { ctx.fillStyle = '#15181e'; ctx.beginPath(); ctx.arc(xs(anio), yE(ea[1]), 4, 0, 7); ctx.fill(); }
  ctx.drawImage(FONDO, 0, 0, W, H);
  const apagadoAbajo = foco === 'arriba' ? 0.18 : foco === 'abajo' ? 1 : 0.6;
  parts.forEach((q) => {
    const marcado = q.iso === encima || q.iso === sel, refuerzo = foco === 'abajo' ? (marcado ? 1.5 : (encima || sel) ? 0.5 : 1.15) : 1;
    if (q.tipo === 'humo') { ctx.fillStyle = `rgba(${marcado && foco === 'abajo' ? '60,10,0' : '21,24,30'},${Math.min(0.9, 0.45 * q.vida * apagadoAbajo * refuerzo)})`; const rr2 = q.r * (foco === 'abajo' ? 1.15 : 1); ctx.fillRect(q.x - rr2, q.y - rr2, rr2 * 2, rr2 * 2); }
    else { const k = Math.random(), aa = Math.min(1, q.vida * apagadoAbajo * refuerzo); ctx.fillStyle = k < 0.33 ? `rgba(255,240,150,${aa})` : k < 0.66 ? `rgba(255,110,30,${aa})` : `rgba(200,30,0,${aa})`; const rr = q.r * (foco === 'abajo' ? 1.5 : 1); ctx.fillRect(q.x, q.y, rr, rr); }
  });
  // fábricas en los mayores emisores del año (CO2 fósil total)
  const mayores = [...cen.entries()].filter(([, c]) => c).map(([iso, c]) => ({ iso, c, v: vCO2(iso, anio)[0] })).filter((d) => d.v > 0).sort((a, b) => b.v - a.v).slice(0, W < 760 ? 5 : 10);
  if (foco === 'abajo') { ctx.shadowColor = '#ff6a1a'; ctx.shadowBlur = 14; }
  mayores.forEach((d, i) => { const s = (1.25 - i * 0.05) * (foco === 'abajo' ? 1.35 : 1) * (d.iso === encima ? 1.4 : 1); fabrica(d.c[0], espejo(d.c[1]), s, apagadoAbajo); });
  ctx.shadowBlur = 0;
  if (foco === 'arriba') { ctx.fillStyle = 'rgba(40,10,0,.4)'; ctx.fillRect(0, HOR + 7, W, H - HOR - 7); }
  if (foco === 'abajo') {
    ctx.font = '600 11px "IBM Plex Sans", sans-serif'; ctx.textAlign = 'center';
    mayores.slice(0, W < 760 ? 3 : 7).forEach((d) => { const tx = nombre(meta.get(d.iso)); const y = espejo(d.c[1]) - 16; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(21,24,30,.85)'; ctx.strokeText(tx, d.c[0], y); ctx.fillStyle = '#fff'; ctx.fillText(tx, d.c[0], y); });
  }
  anillo(true);
  ctx.restore();
  ctx.font = 'italic 500 9.5px "IBM Plex Mono", monospace'; ctx.fillStyle = 'rgba(21,24,30,.55)'; ctx.textAlign = 'right';
  ctx.fillText(t('paralelo 38', '38th parallel'), W - 10, HOR + 5.5);
  ctx.font = '800 15px Rokkitt, serif'; ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
  const xr = W >= 1100 ? W * 0.25 : W * 0.04;
  ctx.fillText(modoProg === 'idh' ? t('desarrollo humano', 'human development') : t('PIB por habitante', 'GDP per capita'), xr, HOR - 14);
  ctx.fillText(modoEmi === 'pc' ? t('CO2 fósil por habitante', 'fossil CO2 per person') : t('CO2 fósil', 'fossil CO2'), xr, HOR + 28);
  document.body.classList.toggle('con-historia', !!sel);
  if (sel) historia();
}
function fabrica(x, y, s, a) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, -s);   // en espejo: el tejado mira hacia la tierra
  ctx.globalAlpha = a; ctx.fillStyle = '#15181e'; ctx.strokeStyle = '#fde3c8'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-8, 6); ctx.lineTo(-4, 9); ctx.lineTo(-4, 6); ctx.lineTo(0, 9); ctx.lineTo(0, 6); ctx.lineTo(4, 9); ctx.lineTo(4, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillRect(5, 0, 2.6, 15); ctx.strokeRect(5, 0, 2.6, 15);
  ctx.restore();
}
function anillo(abajo) {
  [sel, encima].filter(Boolean).forEach((iso) => {
    const c = caminos.find((q) => q.iso === iso); if (!c) return;
    ctx.save();
    if (abajo) ctx.setTransform(dpr, 0, 0, -dpr, 0, dpr * (2 * HOR + 7));
    ctx.lineWidth = iso === sel ? 2.4 : 1.6; ctx.strokeStyle = abajo ? '#fde3c8' : '#fffbe8';
    ctx.shadowColor = abajo ? '#15181e' : '#ffd66e'; ctx.shadowBlur = 16; ctx.stroke(c.p);
    ctx.restore();
  });
}
// historia de un país: arriba, cómo crecieron su IDH y su PIB; abajo, sus emisiones y su energía (en espejo)
function historia() {
  const arriba = selMitad === 'arriba';
  const w = Math.min(420, W * 0.36), x0 = W >= 1100 ? 22 : W - w - 14;
  const y0p = arriba ? 14 : HOR + 7 + 10, hP = HOR - 24;
  const xs = d3.scaleLinear([1800, Y1], [x0 + 46, x0 + w - 12]);
  ctx.fillStyle = 'rgba(21,24,30,.88)'; ctx.fillRect(x0, y0p, w, hP);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = '800 19px Rokkitt, serif';
  ctx.fillText(nombre(meta.get(sel)), x0 + 10, y0p + 22);
  ctx.font = '500 10.5px "IBM Plex Sans", sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.7)';
  ctx.fillText(t('pulsa fuera para cerrar · doble clic: ficha', 'click outside to close · double click: sheet'), x0 + w - 8, y0p + 22);
  const panel = (k, titulo, series, unidad) => {
    const alto = (hP - 40) / 2, top = y0p + 34 + k * alto, bot = top + alto - 22;
    const todos = series.flatMap((s) => s.pts.map((d) => d[1])).filter((v) => v != null);
    const max = d3.max(todos) || 1;
    const ys = arriba ? d3.scaleLinear([0, max], [bot, top + 14]) : d3.scaleLinear([0, max], [top + 14, bot]);
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.textAlign = 'left'; ctx.font = '700 12px "IBM Plex Sans", sans-serif';
    ctx.fillText(`${titulo} (${unidad})`, x0 + 10, top + 8);
    ctx.font = '500 10px "IBM Plex Mono", monospace'; ctx.fillStyle = 'rgba(255,255,255,.6)';
    ctx.fillText(fmt(max), x0 + 8, arriba ? top + 20 : bot);
    series.forEach((s) => {
      let act = [], estAct = null;
      const trazar = () => { if (act.length > 1) { ctx.beginPath(); act.forEach((d, i) => (i ? ctx.lineTo(xs(d[0]), ys(d[1])) : ctx.moveTo(xs(d[0]), ys(d[1])))); ctx.strokeStyle = s.col; ctx.lineWidth = 2.2; ctx.setLineDash(estAct ? [5, 3] : []); ctx.stroke(); ctx.setLineDash([]); } };
      s.pts.forEach((d) => { if (d[1] == null) { trazar(); act = []; estAct = null; return; } const e = !!d[2]; if (estAct !== null && e !== estAct) { trazar(); act = [act[act.length - 1]]; } estAct = e; act.push(d); });
      trazar();
      const u = [...s.pts].reverse().find((d) => d[1] != null);
      if (u && series.length > 1) { ctx.fillStyle = s.col; ctx.textAlign = 'left'; ctx.font = '600 10.5px "IBM Plex Sans", sans-serif'; ctx.fillText(s.nom, Math.min(xs(u[0]) + 4, x0 + w - 60), ys(u[1]) + 3); }
    });
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xs(anio), top + 12); ctx.lineTo(xs(anio), bot); ctx.stroke();
  };
  const serie = (fn) => d3.range(1800, Y1 + 1).map((y) => { const r = fn(y); return [y, r[0], r[1]]; });
  if (arriba) {
    panel(0, t('IDH reestimado', 'Re-estimated HDI'), [{ col: '#fffbe8', pts: serie((y) => vIDH(sel, y)) }], '0-1');
    panel(1, t('PIB por habitante', 'GDP per capita'), [{ col: '#ffd66e', pts: serie((y) => vPIB(sel, y)) }], 'int$ 2011');
  } else {
    panel(0, t('CO2 fósil', 'Fossil CO2'), [{ col: '#ff8a5c', pts: serie((y) => vCO2(sel, y)) }], 'Mt');
    panel(1, t('Consumo aparente de energía fósil', 'Apparent fossil energy use'), [
      { nom: t('carbón', 'coal'), col: '#cfcfcf', pts: serie((y) => vENE.carbon(sel, y)) },
      { nom: t('petróleo', 'oil'), col: '#ffb08a', pts: serie((y) => vENE.petroleo(sel, y)) },
      { nom: 'gas', col: '#9fd0ff', pts: serie((y) => vENE.gas(sel, y)) }], 'PJ');
  }
}
function contador() {
  const conP = indice.map((p) => (modoProg === 'idh' ? vIDH(p.iso3, anio)[0] : vPIB(p.iso3, anio)[0])).filter((v) => v != null);
  const w = wf ? wf.v[anio - wf.y0] : null;
  document.getElementById('anio').textContent = anio;
  document.getElementById('contador').innerHTML = `<b>${conP.length ? fmt(d3.median(conP), modoProg === 'idh' ? 2 : 0) : '—'}</b>${modoProg === 'idh' ? t('IDH mediano de los países', 'median HDI of countries') : t('PIB por habitante mediano', 'median GDP per capita')}<br><b style="margin-top:6px">${w != null ? fmt(w / 1000, 2) + ' Gt' : '—'}</b>${t('CO2 fósil del mundo', 'world fossil CO2')}`;
}
function leyendas() {
  document.getElementById('lema').innerHTML = '';
  document.getElementById('leyendas').innerHTML = `<div>${modoProg === 'idh' ? t('luz: desarrollo humano · tamaño: PIB', 'light: human development · size: GDP') : t('luz: PIB por habitante · tamaño: PIB', 'light: GDP per capita · size: GDP')}<div class="grad" style="background:linear-gradient(90deg,#1d4a84,#ffd66e,#fffbe8)"></div></div>
    <div>${t('humo: CO2 fósil · brasas: usos del suelo', 'smoke: fossil CO2 · embers: land use')}</div>`;
}
// ───────── interacción ─────────
function bajo(ev) {
  const r = canvas.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top;
  const arriba = my < HOR, py = arriba ? my : espejo(my);
  const p = proj.invert([mx, py]);
  if (!p || !Number.isFinite(p[0])) return [null, arriba];
  const f = feats.find((q) => q.iso3 && d3.geoContains(q, p));
  return [f ? f.iso3 : null, arriba];
}
let arrastre = null;
canvas.addEventListener('pointerdown', (ev) => { arrastre = { x: ev.clientX, rot: rotLon, movido: false }; canvas.setPointerCapture(ev.pointerId); });
canvas.addEventListener('pointermove', (ev) => {
  if (arrastre) { const d = ev.clientX - arrastre.x; if (Math.abs(d) > 3) arrastre.movido = true; if (arrastre.movido) { rotLon = arrastre.rot + d * 0.25; construir(); parts.length = 0; } return; }
  const [iso, arriba] = bajo(ev);
  encima = iso; foco = arriba ? 'arriba' : 'abajo';
  canvas.style.cursor = iso ? 'pointer' : 'grab';
  const m = iso && meta.get(iso);
  if (!m) return tip(null);
  const [h] = vIDH(iso, anio), [g] = vPIB(iso, anio), [gt] = vPIBT(iso, anio), [e, est] = emision(iso), [s] = vSUE(iso, anio);
  tip(arriba
    ? `<b>${nombre(m)}</b> · ${anio}<br>${t('IDH reestimado', 'Re-estimated HDI')}: <b style="font:600 13px var(--mono)">${h != null ? fmt(h, 3) : '—'}</b><br>${t('PIB por habitante', 'GDP per capita')}: <b style="font:600 13px var(--mono)">${g != null ? fmt(g, 0) : '—'}</b> int$<br>${t('PIB total', 'Total GDP')}: <b style="font:600 13px var(--mono)">${gt != null ? fmt(gt / 1e9, 0) : '—'}</b> ${t('mil millones', 'bn')} int$`
    : `<b>${nombre(m)}</b> · ${anio}<br>${t('CO2 fósil', 'Fossil CO2')}: <b style="font:600 13px var(--mono)">${e != null ? fmt(e) + (modoEmi === 'pc' ? ' t/' + t('hab', 'person') : ' Mt') : '—'}</b>${est ? ` <span class="t-est">${t('reestimado por CHE', 're-estimated by CHE')}</span>` : ''}<br>${t('CO2 de usos del suelo', 'Land-use CO2')}: <b style="font:600 13px var(--mono)">${s != null ? fmt(s) + ' Mt' : '—'}</b>`, ev);
});
canvas.addEventListener('pointerup', (ev) => {
  const a = arrastre; arrastre = null;
  if (!a || a.movido) return;
  const [iso, arriba] = bajo(ev);
  if (iso && meta.get(iso)) { sel = iso; selMitad = arriba ? 'arriba' : 'abajo'; return; }
  if (sel) { sel = null; return; }
  const g = document.getElementById(arriba ? 'color' : 'altura');
  const bs = [...g.querySelectorAll('button')], i = bs.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
  bs[(i + 1) % bs.length].click();
});
canvas.addEventListener('dblclick', (ev) => { const [iso] = bajo(ev); if (iso && meta.get(iso)) location.href = `pais.html?iso=${iso}`; });
canvas.addEventListener('pointerleave', () => { encima = null; foco = null; tip(null); });

// ───────── tiempo y bucle de animación ─────────
const regla = document.getElementById('regla'), play = document.getElementById('play');
let corriendo = false, tAnt = 0, acc = 0;
function bucle(ts) {
  const dt = Math.min(50, ts - tAnt); tAnt = ts;
  if (corriendo) { acc += (dt / 1000) * 7; while (acc >= 1 && anio < Y1) { anio++; acc -= 1; regla.value = anio; contador(); } if (anio >= Y1) parar(); }
  emitir();
  for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.x += q.vx; q.y += q.vy; if (q.tipo === 'humo') { q.r += 0.12; q.vida -= 0.009; } else q.vida -= 0.03; if (q.vida <= 0 || q.y > H) parts.splice(i, 1); }
  pintar();
  requestAnimationFrame(bucle);
}
function arrancarAnim() { if (anio >= Y1) anio = Y0; corriendo = true; play.textContent = '❚❚'; }
function parar() { corriendo = false; play.textContent = '▶'; }
play.addEventListener('click', () => (corriendo ? parar() : arrancarAnim()));
regla.addEventListener('input', () => { parar(); anio = +regla.value; contador(); });
[['altura', (k) => { modoEmi = k === 'total' ? 'total' : 'pc'; }], ['color', (k) => { modoProg = k; LP = lineaProgreso(); }]].forEach(([id, fn]) => {
  const g = document.getElementById(id);
  g.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; fn(b.dataset.k); g.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); leyendas(); contador(); });
});
medir(); leyendas(); contador();
new ResizeObserver(() => { medir(); parts.length = 0; }).observe(maqueta);
requestAnimationFrame((ts) => { tAnt = ts; bucle(ts); });
setTimeout(arrancarAnim, 600);
window.__che = { listo: true };
