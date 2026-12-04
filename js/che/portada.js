// CHE · portada «abundancia y humo» (Juan, 2-dic; tercera ronda el mismo día). Arriba, en el cielo, la abundancia como
// luz: cada país es un resplandor del tamaño de su economía (PIB total) y con el brillo de su desarrollo (IDH
// reestimado o PIB por habitante). Abajo, el mismo mundo en espejo, boca abajo como un reflejo: humo que sale de cada
// país en proporción a su CO2 fósil, claros de bosque que arden en proporción a su CO2 de usos del suelo y fábricas de
// ladrillo (también boca abajo) en los diez mayores emisores. Humo y quemas van en una misma escala, fija en el tiempo
// para que se vea el crecimiento: una quema vale lo que diez bocanadas. De fondo, la línea histórica de cada mitad.
// La mitad sin el ratón queda apagada. Todo sale del proyecto (data/che); por habitante = ÷ población sellada.
import { arrancar, cargar, t, fmt, nombre, desRLE, tip, geoMundo } from './comun.js';

arrancar('index.html');
const [co2, suelo, pob, idh, pib, pibT, indice, geo, mundo, eC, eP, eG, agrCO2] = await Promise.all([
  cargar('panel/co2_fosil.json'), cargar('panel/co2_suelo.json'), cargar('panel/pob.json'), cargar('panel/idh.json'), cargar('panel/pib_pc.json'),
  cargar('panel/pib_total.json'), cargar('indice.json'), geoMundo(), cargar('mundo.json'),
  cargar('panel/ene_carbon_cons.json'), cargar('panel/ene_petroleo_cons.json'), cargar('panel/ene_gas_cons.json'),
  cargar('agregados/co2_fosil.json').catch(() => null),   // el mundo por habitante es el agregado de la base, no una cuenta del visor
]);
const meta = new Map(indice.map((p) => [p.iso3, p]));
const Y0 = 1870, Y1 = 2023, FR = 7;   // FR: grosor de la franja blanca entre los dos mundos (el «paralelo 38»)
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
const featDe = new Map(feats.filter((f) => f.iso3).map((f) => [f.iso3, f]));
const proj = d3.geoEqualEarth();
let W, H, HOR, K = 1, BOCANADAS = 3600, rotLon = 10, caminos = [], cen = new Map(), fabs = [];
let MANDOS_Y = 0, PANEL = null, TOPE = 1;   // móvil: dónde empiezan los mandos, caja de la historia abierta y tope de partículas
const BASE = document.createElement('canvas');   // cielo, tierra, franja, líneas históricas y siluetas: se pinta al girar
const espejo = (y) => 2 * HOR + FR - y;          // reflejo respecto a la franja blanca

function medir() {
  W = maqueta.clientWidth; H = maqueta.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  HOR = Math.floor((H - FR) / 2);
  K = Math.max(0.62, Math.min(1.15, HOR / 470));   // tamaño de humo, árboles y fábricas según la pantalla
  const movil = W < 760, x0 = W >= 1100 ? W * 0.24 : W * 0.02;
  // en el teléfono, menos bocanadas, quemas y ascuas: la pantalla es pequeña y el aparato, más lento (≥ 30 fps)
  BOCANADAS = 3600 * Math.max(movil ? 0.28 : 0.45, Math.min(1, (W * H) / (1920 * 950)));
  TOPE = movil ? 0.5 : 1;
  maqueta.style.setProperty('--hor', HOR + 'px');
  if (movil) {
    // el mapa deja libres la banda del título y el año (arriba) y la de las leyendas junto a la franja; su espejo deja
    // libre, abajo, la banda de los mandos (css/portada.css)
    const cab = maqueta.querySelector('.cabeza'), arriba = Math.min(HOR * 0.45, cab.offsetTop + cab.offsetHeight + 10);
    proj.rotate([rotLon, 0]).fitExtent([[W * 0.02, arriba], [W * 0.98, HOR - 44]], { type: 'Sphere' });
    // la historia de abajo llega hasta la fila de reproducir (la de IDH/PIB y CO2 se esconde mientras está abierta)
    const mandos = maqueta.querySelector('.mandos');
    MANDOS_Y = mandos.offsetTop + mandos.querySelector('#play').offsetTop;
  } else proj.rotate([rotLon, 0]).fitExtent([[x0, 12], [W * 0.985, HOR - 6]], { type: 'Sphere' });
  construir();
}
function construir() {
  proj.rotate([rotLon, 0]);
  const path = d3.geoPath(proj);
  caminos = feats.map((f) => ({ iso: f.iso3, p: new Path2D(path(f) || '') }));
  cen = new Map(feats.filter((f) => f.iso3).map((f) => { const c = path.centroid(f); return [f.iso3, Number.isFinite(c[0]) ? c : null]; }));
  pintarBase();
}
const escX = () => d3.scaleLinear([Y0, Y1], [W * 0.04, W * 0.96]);
const escP = () => d3.scaleLinear([0, d3.max(LP, (d) => d[1]) || 1], [HOR - 16, HOR * 0.18]);
const escE = () => d3.scaleLinear([0, d3.max(LE, (d) => d[1]) || 1], [HOR + 22, H - 60]);
function pintarBase() {
  BASE.width = W * dpr; BASE.height = H * dpr;
  const g = BASE.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cielo = g.createLinearGradient(0, 0, 0, HOR); cielo.addColorStop(0, '#1d4a84'); cielo.addColorStop(1, '#4b92dc');
  g.fillStyle = cielo; g.fillRect(0, 0, W, HOR);
  const tierra = g.createLinearGradient(0, HOR + FR, 0, H); tierra.addColorStop(0, '#ee5a24'); tierra.addColorStop(1, '#a8320f');
  g.fillStyle = tierra; g.fillRect(0, HOR + FR, W, H - HOR - FR);
  g.fillStyle = '#fff'; g.fillRect(0, HOR, W, FR);
  const xs = escX(), linea = (L, ys, col, y0, y1) => {
    g.save(); g.beginPath(); g.rect(0, y0, W, y1 - y0); g.clip();
    g.beginPath(); L.forEach((d, i) => { if (d[1] == null) return; i && L[i - 1][1] != null ? g.lineTo(xs(d[0]), ys(d[1])) : g.moveTo(xs(d[0]), ys(d[1])); });
    g.strokeStyle = col; g.lineWidth = 2.5; g.stroke(); g.restore();
  };
  linea(LP, escP(), 'rgba(255,251,232,.28)', 0, HOR);
  linea(LE, escE(), 'rgba(21,24,30,.3)', HOR + FR, H);
  g.fillStyle = 'rgba(255,255,255,.09)'; caminos.forEach((c) => g.fill(c.p));
  g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 0.5; caminos.forEach((c) => g.stroke(c.p));
  g.setTransform(dpr, 0, 0, -dpr, 0, dpr * (2 * HOR + FR));
  g.fillStyle = 'rgba(21,24,30,.14)'; caminos.forEach((c) => g.fill(c.p));
  g.strokeStyle = 'rgba(21,24,30,.22)'; g.lineWidth = 0.5; caminos.forEach((c) => g.stroke(c.p));
}

// ───────── dibujos hechos una sola vez y reutilizados (rendimiento) ─────────
const lienzo = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); return c; };
const radial = (n, paradas) => lienzo(n, n, (g) => { const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); paradas.forEach(([o, c]) => r.addColorStop(o, c)); g.fillStyle = r; g.fillRect(0, 0, n, n); });
const SPRITE = radial(128, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,236,160,.85)'], [0.6, 'rgba(255,190,70,.35)'], [1, 'rgba(255,170,40,0)']]);
const HUMO = radial(64, [[0, 'rgba(21,24,30,.9)'], [0.45, 'rgba(21,24,30,.5)'], [1, 'rgba(21,24,30,0)']]);
const HUMO_R = radial(64, [[0, 'rgba(72,12,0,.95)'], [0.45, 'rgba(72,12,0,.5)'], [1, 'rgba(72,12,0,0)']]);
const BRILLO = radial(64, [[0, 'rgba(255,220,130,.95)'], [0.3, 'rgba(255,150,50,.55)'], [1, 'rgba(255,90,10,0)']]);
const CICATRIZ = radial(64, [[0, 'rgba(24,18,16,.75)'], [0.55, 'rgba(36,20,14,.4)'], [1, 'rgba(36,20,14,0)']]);
// llama en espejo: el cuerpo redondo arriba, junto a la copa, y la punta hacia abajo (hacia el cielo del reflejo)
const LLAMA = lienzo(24, 48, (g) => {
  const r = g.createRadialGradient(12, 13, 1, 12, 18, 24);
  r.addColorStop(0, 'rgba(255,250,215,1)'); r.addColorStop(0.3, 'rgba(255,200,80,.95)'); r.addColorStop(0.65, 'rgba(255,100,20,.7)'); r.addColorStop(1, 'rgba(210,40,0,0)');
  g.fillStyle = r; g.beginPath(); g.moveTo(12, 47); g.bezierCurveTo(5, 32, 1, 19, 4, 10); g.bezierCurveTo(6, 2, 18, 2, 20, 10); g.bezierCurveTo(23, 19, 19, 32, 12, 47); g.fill();
});
// árboles en espejo (6 px por unidad; la base del tronco en y = 0 y la copa colgando hacia el cielo del reflejo):
// 0 = árbol de selva de copa ancha (trópicos), 1 = conífera (fuera de los trópicos)
const PXA = 6, AW = 52, AH = 64, AOX = 26, AOY = 3;
const ARBOL = [0, 1].map((tipo) => lienzo(AW, AH, (g) => {
  g.translate(AOX, AOY); g.scale(PXA, PXA);
  const elipses = (l, col) => { g.fillStyle = col; g.beginPath(); l.forEach(([x, y, rx, ry]) => { g.moveTo(x + rx, y); g.ellipse(x, y, rx, ry, 0, 0, 7); }); g.fill(); };
  g.fillStyle = '#1c2e16';
  if (tipo === 0) {
    g.fillRect(-0.32, 0, 0.64, 3.4);
    elipses([[0, 6, 2.9, 2.5], [-2, 4.9, 1.8, 1.6], [2, 5, 1.8, 1.6], [-1.1, 7.6, 1.7, 1.4], [1.1, 7.5, 1.7, 1.4]], '#1c2e16');
    elipses([[-0.8, 7.9, 1.1, 0.7], [1.5, 7.2, 0.9, 0.6], [-2.3, 5.9, 0.7, 0.5], [0.4, 6.4, 0.8, 0.55]], '#34522a');   // luz del cielo en la copa
  } else {
    g.fillRect(-0.28, 0, 0.56, 2.2);
    g.beginPath(); [[1.6, 2.5, 6.3], [4.3, 1.9, 8.1], [6.5, 1.3, 9.5]].forEach(([y, a, p]) => { g.moveTo(-a, y); g.lineTo(a, y); g.lineTo(0, p); g.closePath(); }); g.fill();
    g.fillStyle = '#34522a'; g.beginPath(); g.moveTo(0.3, 2); g.lineTo(2.1, 2); g.lineTo(0.4, 5.5); g.closePath(); g.fill();
  }
}));

// Fábricas de ladrillo: tres modelos (nave de dientes de sierra con casa de calderas, fábrica de pisos con nave aneja,
// central de tres chimeneas), dibujados en unidades con la base en y = 0 y el mundo derecho hacia y < 0, de atrás
// adelante, y guardados ya en espejo: cuelgan de su país con las chimeneas hacia abajo, como el resto del reflejo.
const PXU = 4, FX0 = -20, FX1 = 18, FY0 = -30, FY1 = 2;
const C = { ladrillo: '#5c2012', sombra: '#3e130a', pizarra: '#1f2127', vidrio: 'rgba(244,217,178,.92)', luz: '#ffd27a', apagada: '#24140e', tinta: '#15181e', halo: 'rgba(253,227,200,.45)', junta: 'rgba(255,196,160,.17)' };
function dibujarFabrica(g, v, puntas) {
  const capas = [];   // [camino, color, detalles] de atrás adelante
  const pieza = (pts, col, det) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); capas.push([p, col, det]); };
  const caja = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const hiladas = (x0, x1, y0, y1) => { g.strokeStyle = C.junta; g.lineWidth = 0.16; g.beginPath(); for (let y = y1 - 0.9; y > y0; y -= 0.9) { g.moveTo(x0, y); g.lineTo(x1, y); } g.stroke(); };
  // muro de ladrillo con sus ventanas: [x, y, ancho, alto, 1 encendida | 0 apagada | 'p' puerta]
  const muro = (x, y, w, h, vanos = []) => pieza(caja(x, y, w, h), C.ladrillo, () => { hiladas(x, x + w, y, y + h); vanos.forEach(([vx, vy, vw, vh, k]) => { g.fillStyle = k === 'p' ? C.tinta : k ? C.luz : C.apagada; g.fillRect(vx, vy, vw, vh); }); });
  const tejado = (pts, det) => pieza(pts, C.pizarra, det);
  const chimenea = (x, alto, ancho) => {
    const a = ancho / 2, b = ancho * 0.36;
    pieza([[x - a, 0], [x - b, -alto], [x + b, -alto], [x + a, 0]], C.ladrillo, () => {
      hiladas(x - a, x + a, -alto, 0);
      g.fillStyle = C.sombra; g.beginPath(); g.moveTo(x + a * 0.2, 0); g.lineTo(x + b * 0.2, -alto); g.lineTo(x + b, -alto); g.lineTo(x + a, 0); g.closePath(); g.fill();
      g.fillStyle = 'rgba(253,227,200,.55)'; g.fillRect(x - a, -alto + 2.6, 2 * a, 0.45); g.fillRect(x - a, -alto * 0.5, 2 * a, 0.35);   // aros de hierro
    });
    pieza(caja(x - b - 0.5, -alto - 0.4, 2 * b + 1, 1.4), C.tinta);   // remate
    puntas.push([x, -alto - 0.6]);
  };
  const dientes = (x0, y, n, w, h) => { for (let i = 0; i < n; i++) { const x = x0 + i * w; tejado([[x, y], [x, y - h], [x + w, y]], () => { g.fillStyle = C.vidrio; g.fillRect(x + 0.12, y - h + 0.6, 0.75, h - 0.8); }); } };
  if (v === 0) {        // nave textil de dientes de sierra con su casa de calderas
    chimenea(-15, 25, 3.2);
    muro(-18.2, -6.2, 6.6, 6.2, [[-17.2, -4.6, 1.3, 2.2, 1], [-14.4, -4.6, 1.3, 2.2, 0]]); tejado([[-18.6, -6.2], [-14.9, -8.8], [-11.2, -6.2]]);
    const vs = [[-1.2, -3.4, 2.3, 3.4, 'p']]; for (let i = 0, x = -10.6; x < 8.8; x += 2.35, i++) if (x < -1.9 || x > 1.3) vs.push([x, -5.5, 1.15, 2.5, i % 4 !== 2 ? 1 : 0]);
    muro(-11.6, -7.2, 21.4, 7.2, vs); dientes(-11.6, -7.2, 4, 5.35, 4.2);
    chimenea(13, 17, 2.6);
  } else if (v === 1) { // fábrica de pisos con nave aneja
    chimenea(-16, 28, 3.4);
    const vs = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) vs.push([-12.2 + 3.05 * j, -14 + 3.4 * i, 1.35, 2.2, (i * 7 + j * 3) % 5 !== 0 ? 1 : 0]);
    muro(-13.2, -15.5, 13.2, 15.5, vs); pieza(caja(-13.7, -16.4, 14.2, 1.1), C.tinta); tejado([[-13.2, -16.4], [-6.6, -19.2], [0, -16.4]]);
    const va = []; for (let x = 1; x < 12; x += 2.4) va.push([x, -4.9, 1.15, 2.4, 1]);
    muro(0, -6.8, 12.8, 6.8, va); dientes(0, -6.8, 3, 4.27, 3.8);
    chimenea(15.2, 15, 2.5);
  } else {              // central o acería: tres chimeneas de alturas distintas tras una nave larga
    chimenea(-8, 22, 3); chimenea(-2.2, 26.5, 3.2); chimenea(3.8, 19, 3);
    const vs = []; for (let i = 0, x = -13.6; x < 9.5; x += 2.75, i++) vs.push([x, -7.7, 1.35, 3.8, i % 3 !== 1 ? 1 : 0]);
    muro(-14.6, -9.4, 25, 9.4, vs);
    tejado([[-15, -9.4], [-12.6, -12.4], [8, -12.4], [10.8, -9.4]], () => { g.fillStyle = C.vidrio; g.fillRect(-11.4, -11.9, 18, 0.8); });
    muro(10.4, -5.8, 5.4, 5.8, [[12, -3.8, 2.1, 3.8, 'p']]); tejado([[10.4, -5.8], [10.4, -7.9], [16.2, -5.8]]);
  }
  g.lineJoin = 'round';
  g.strokeStyle = C.halo; g.lineWidth = 1; capas.forEach(([p]) => g.stroke(p));   // filo claro para leerse sobre el humo
  capas.forEach(([p, col, det]) => { g.fillStyle = col; g.fill(p); if (det) { g.save(); g.clip(p); det(); g.restore(); } g.strokeStyle = C.tinta; g.lineWidth = 0.4; g.stroke(p); });
}
const FABRICAS = [0, 1, 2].map((v) => {
  const puntas = [];
  const c = lienzo((FX1 - FX0) * PXU, (FY1 - FY0) * PXU, (g) => { g.translate(-FX0 * PXU, FY1 * PXU); g.scale(PXU, -PXU); dibujarFabrica(g, v, puntas); });
  return { c, puntas };
});
const modeloDe = (iso) => (iso.charCodeAt(0) + 3 * iso.charCodeAt(1) + 7 * iso.charCodeAt(2)) % 3;
// iconos de la leyenda, con los mismos dibujos que el mapa (también en espejo)
const ICO = {
  humo: lienzo(32, 22, (g) => { [[6, 3, 2.4, 0.95], [8.5, 6, 3.2, 0.85], [12, 9.5, 4, 0.72], [17, 13, 5, 0.58], [23, 16, 5.6, 0.42], [28, 18, 5.4, 0.28]].forEach(([x, y, r, a]) => { g.globalAlpha = a; g.drawImage(HUMO, x - r, y - r, 2 * r, 2 * r); }); }).toDataURL(),
  quema: lienzo(32, 22, (g) => {
    const u = 1.05, arbol = (x, a) => { g.globalAlpha = a; g.drawImage(ARBOL[0], x - (AOX / PXA) * u, 1 - (AOY / PXA) * u, (AW / PXA) * u, (AH / PXA) * u); };
    g.globalAlpha = 0.55; g.drawImage(CICATRIZ, 10, 0, 24, 14);
    arbol(6, 1); arbol(15.5, 0.6); g.globalAlpha = 0.9; g.fillStyle = '#15181e'; g.fillRect(25, 1, 0.9, 3); g.fillRect(28.5, 2, 0.9, 2.6);
    g.globalAlpha = 0.9; g.drawImage(BRILLO, 6, -4, 20, 20); g.globalAlpha = 1; g.drawImage(LLAMA, 12.6, 4.5, 6.4, 13);
    g.fillStyle = '#ffe28a'; g.fillRect(19.5, 16, 1.3, 1.3); g.fillStyle = '#ff7a2a'; g.fillRect(22.5, 19, 1.3, 1.3); g.fillStyle = '#ff5a1a'; g.fillRect(25, 5, 1.2, 1.2);
  }).toDataURL(),
};

// ───────── valores ─────────
const LUZ = { idh: [0.2, 0.95], pib: [500, 60000] };   // extremos de la escala de brillo (se rotulan en la leyenda)
const brillo = (iso, y = anio) => {
  if (modoProg === 'idh') { const [v] = vIDH(iso, y); return v == null ? null : Math.max(0, Math.min(1, (v - LUZ.idh[0]) / (LUZ.idh[1] - LUZ.idh[0]))); }
  const [g] = vPIB(iso, y); return g == null ? null : Math.max(0, Math.min(1, Math.log(g / LUZ.pib[0]) / Math.log(LUZ.pib[1] / LUZ.pib[0])));
};
const tamano = (iso, y = anio) => { const [g] = vPIBT(iso, y); return g == null ? null : g; };
const porHab = (v, iso, y) => { if (v == null) return null; if (modoEmi === 'total') return v; const [p] = vPOB(iso, y); return p ? v * 1e6 / p : null; };
function emision(iso, y = anio) { const [c, e] = vCO2(iso, y); const v = porHab(c, iso, y); return v == null ? [null, 0] : [v, e]; }
const usoSuelo = (iso, y = anio) => porHab(vSUE(iso, y)[0], iso, y);
// líneas históricas de fondo: arriba, la mediana del progreso de los países; abajo, el CO2 fósil del mundo (total del proyecto)
function lineaProgreso() { return d3.range(Y0, Y1 + 1).map((y) => { const v = indice.map((p) => (modoProg === 'idh' ? vIDH(p.iso3, y)[0] : vPIB(p.iso3, y)[0])).filter((x) => x != null); return [y, v.length ? d3.median(v) : null]; }); }
let LP = lineaProgreso();
const wf = mundo['CO2|fossil_total'];
// Total: el CO2 fósil del mundo del proyecto (Mt). Por habitante: el agregado «mundo|World» de la base (t/hab), solo en los años
// en que cubre al menos el 80 % de la población (cob va en %); antes, la línea no se dibuja. Se recalcula al cambiar el modo.
const COB_MIN = 80, kMundo = agrCO2 ? agrCO2.agr.indexOf('mundo|World') : -1;
const mundoPH = (y) => { if (kMundo < 0) return null; const j = y - agrCO2.y0, v = agrCO2.ph[kMundo][j], c = agrCO2.cob[kMundo][j]; return v != null && c != null && c >= COB_MIN ? v : null; };
const lineaEmision = () => d3.range(Y0, Y1 + 1).map((y) => [y, modoEmi === 'total' ? (wf ? wf.v[y - wf.y0] ?? null : null) : mundoPH(y)]);
let LE = lineaEmision();
const anioMundoPH = d3.range(Y0, Y1 + 1).find((y) => mundoPH(y) != null) ?? null;   // primer año con cobertura ≥ 80 %
// Escala del humo: el año de más CO2 fósil de la serie (suma de los países del mapa, en cada modo) llena la pantalla
// con BOCANADAS bocanadas a la vez; cada país tiene en pantalla bocanadas en proporción a su CO2.
const isoMapa = [...featDe.keys()];
const PICO = (() => {
  const r = { total: 0, pc: 0 };
  for (let y = Y0; y <= Y1; y++) {
    let a = 0, b = 0;
    isoMapa.forEach((iso) => { const [c] = vCO2(iso, y); if (!(c > 0)) return; a += c; const [p] = vPOB(iso, y); if (p) b += c * 1e6 / p; });
    r.total = Math.max(r.total, a); r.pc = Math.max(r.pc, b);
  }
  return r;
})();
const QUEMA = 15, T_QUEMA = 5.5, VIENTO = 26;   // una quema = 15 bocanadas; dura unos 5,5 s; viento del oeste que dobla los penachos
const UA = () => 1.2 * K;                       // unidad de los árboles, en píxeles

// ───────── humo (CO2 fósil), quemas y ascuas (CO2 de usos del suelo) ─────────
const humo = [], quemas = [], ascuas = [], accH = new Map(), accQ = new Map(), puntos = new Map(), cajas = new Map();
const limpiar = () => { humo.length = 0; quemas.length = 0; ascuas.length = 0; };
// punto al azar dentro del país (para repartir las quemas por su territorio); se guardan hasta 16 por país
function puntoEn(iso) {
  let l = puntos.get(iso); if (!l) { l = []; puntos.set(iso, l); }
  const f = featDe.get(iso);
  if (f && l.length < 16) {
    let b = cajas.get(iso); if (!b) { b = d3.geoBounds(f); cajas.set(iso, b); }
    let [[x0, y0], [x1, y1]] = b; if (x1 < x0) x1 += 360;
    for (let k = 0; k < 25; k++) { let lon = x0 + Math.random() * (x1 - x0); if (lon > 180) lon -= 360; const la = y0 + Math.random() * (y1 - y0); if (d3.geoContains(f, [lon, la])) { l.push([lon, la]); break; } }
    if (!l.length) l.push(d3.geoCentroid(f));
  }
  return l.length ? l[Math.floor(Math.random() * l.length)] : null;
}
function prenderQuema(iso) {
  const p = puntoEn(iso); if (!p) return;
  const xy = proj(p); if (!xy || !Number.isFinite(xy[0])) return;
  const n = 5 + Math.floor(Math.random() * 4), dir = Math.random() < 0.5 ? -1 : 1;   // un rodal de 5 a 8 árboles
  const arb = d3.range(n).map(() => { const r = Math.sqrt(Math.random()), a = Math.random() * 6.283; return { dx: Math.cos(a) * r * 6.5, dy: Math.sin(a) * r * 3.6, fl: Math.random() * 6 }; }).sort((a, b) => a.dy - b.dy);
  [...arb].sort((a, b) => dir * (a.dx - b.dx)).forEach((a, i) => { a.ign = 0.08 + 0.42 * (i / (n - 1)) + Math.random() * 0.05; });
  quemas.push({ iso, x: xy[0], y: espejo(xy[1]), t: 0, T: T_QUEMA * (0.85 + Math.random() * 0.3), arb, tipo: Math.abs(p[1]) < 23.5 ? 0 : 1 });
}
function emitir(dt) {
  const porU = BOCANADAS / (PICO[modoEmi] || 1), ref = (PICO[modoEmi] || 1) / 90;
  const deFab = new Map(fabs.map((d) => [d.iso, d]));
  cen.forEach((c, iso) => {
    if (!c) return;
    const [e] = emision(iso);
    if (e > 0) {
      const f = Math.max(0.5, Math.min(2.4, Math.pow(e / ref, 0.3)));   // penacho: más alto y ancho cuanto más CO2
      const L = 2.2 + 1.2 * f;
      let a = (accH.get(iso) ?? Math.random()) + (porU * e / L) * dt;
      const fb = deFab.get(iso);
      while (a >= 1) {
        a -= 1;
        let x = c[0], y = espejo(c[1]);
        if (fb) { const q = fb.m.puntas[Math.floor(Math.random() * fb.m.puntas.length)]; x += q[0] * fb.s; y -= q[1] * fb.s; }
        if (humo.length < 5000 * TOPE) humo.push({ iso, x: x + (Math.random() - 0.5) * 2 * K, y, vx: (Math.random() - 0.5) * 8 * K, vy: (15 + 11 * f) * K * (0.8 + Math.random() * 0.4), t: 0, L: L * (0.85 + Math.random() * 0.3), r0: 1.5 * K, r1: (3.4 + 3.8 * f) * K * (0.8 + Math.random() * 0.4) });
      }
      accH.set(iso, a);
    }
    const s = usoSuelo(iso);
    if (s > 0) {
      let a = (accQ.get(iso) ?? Math.random()) + (porU * s / QUEMA / T_QUEMA) * dt;
      while (a >= 1) { a -= 1; if (quemas.length < 600 * TOPE) prenderQuema(iso); }
      accQ.set(iso, a);
    }
  });
}
const suave = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const QUEMA_ARDE = 0.2;   // fracción de la vida de la quema que tarda en arder cada árbol
function mover(dt) {
  for (let i = humo.length - 1; i >= 0; i--) {
    const q = humo[i]; q.t += dt;
    if (q.t >= q.L || q.y > H + 20) { humo[i] = humo[humo.length - 1]; humo.pop(); continue; }
    q.vy *= Math.exp(-0.85 * dt); q.vx += (Math.random() - 0.5) * 10 * K * dt;   // sube (baja, en el reflejo) y el viento lo tumba
    q.x += (q.vx + VIENTO * K * Math.min(1, 1.6 * q.t / q.L)) * dt; q.y += q.vy * dt;
  }
  const u = UA();
  for (let i = quemas.length - 1; i >= 0; i--) {
    const q = quemas[i]; q.t += dt; const v = q.t / q.T;
    if (v >= 1) { quemas.splice(i, 1); continue; }
    q.arb.forEach((a) => {
      const p = (v - a.ign) / QUEMA_ARDE;
      if (p > 0 && p < 1 && ascuas.length < 1500 * TOPE && Math.random() < 7 * Math.sin(Math.PI * p) * dt)
        ascuas.push({ iso: q.iso, x: q.x + a.dx * u + (Math.random() - 0.5) * 3 * u, y: q.y + a.dy * u + 4 * u, vx: (Math.random() - 0.5) * 8 * K, vy: (9 + Math.random() * 10) * K, t: 0, L: 0.6 + Math.random() * 0.7, r: (1 + Math.random() * 0.7) * Math.max(1, K) });
    });
  }
  for (let i = ascuas.length - 1; i >= 0; i--) {
    const q = ascuas[i]; q.t += dt;
    if (q.t >= q.L) { ascuas[i] = ascuas[ascuas.length - 1]; ascuas.pop(); continue; }
    q.x += (q.vx + VIENTO * 0.5 * K) * dt; q.y += q.vy * dt; q.vx += (Math.random() - 0.5) * 30 * K * dt;
  }
}
function fabricasDelAnio(fo) {
  const lista = [];
  cen.forEach((c, iso) => { if (!c) return; const v = vCO2(iso, anio)[0]; if (v > 0) lista.push({ iso, c, v }); });
  lista.sort((a, b) => b.v - a.v);
  return lista.slice(0, W < 760 ? 5 : 10).map((d, i) => ({ ...d, y: espejo(d.c[1]), m: FABRICAS[modeloDe(d.iso)], s: (1 - i * 0.03) * K * (fo === 'abajo' ? 1.25 : 1) * (d.iso === encima ? 1.3 : 1) }));
}

// ───────── dibujo ─────────
// la mitad de abajo es el reflejo del cielo: sus rótulos se leen en espejo (Emiliano, 3-dic), volteados en vertical como el
// mapa y sobre su propia línea media (y, la línea base; fs, el cuerpo de la letra), así que no se mueven de sitio
function enEspejo(y, fs, dibujar) { const m = y - 0.36 * fs; ctx.save(); ctx.translate(0, 2 * m); ctx.scale(1, -1); dibujar(); ctx.restore(); }
function pintar() {
  const fo = foco || (sel ? selMitad : null), hay = !!(encima || sel);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(BASE, 0, 0);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const xs = escX();
  // ── arriba: punto del año en la línea histórica y luces de abundancia
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, HOR); ctx.clip();
  const pa = LP[anio - Y0]; if (pa && pa[1] != null) { ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(xs(anio), escP()(pa[1]), 4, 0, 7); ctx.fill(); }
  const apagadoArriba = fo === 'abajo' ? 0.14 : fo === 'arriba' ? 1 : 0.6, crece = fo === 'arriba' ? 1.3 : 1;
  const maxT = d3.max(indice, (p) => tamano(p.iso3)) || 1;
  const rMax = Math.min(W, H) * 0.1;
  ctx.globalCompositeOperation = 'lighter';
  const luces = [];
  cen.forEach((c, iso) => {
    if (!c) return; const b = brillo(iso), g = tamano(iso); if (b == null || g == null) return;
    const marcado = iso === encima || iso === sel, otro = hay && !marcado && fo === 'arriba';
    const r = (4 + Math.sqrt(g / maxT) * rMax) * crece * (marcado ? 1.8 : 1);
    ctx.globalAlpha = Math.min(1, (0.16 + 0.84 * Math.pow(b, 1.4)) * apagadoArriba * (marcado ? 1.6 : otro ? 0.55 : 1));
    ctx.drawImage(SPRITE, c[0] - r, c[1] - r, 2 * r, 2 * r);
    luces.push({ iso, c, b, r, peso: b * Math.sqrt(g) });
  });
  ctx.globalAlpha = 1;
  if (fo === 'arriba') {
    ctx.lineWidth = 1; ctx.beginPath();
    const k = 0.5 + 0.5 * Math.sin(performance.now() / 260);
    luces.filter((l) => l.b > 0.75).forEach((l) => { const kk = 0.5 + 0.5 * Math.sin(performance.now() / 260 + l.c[0]), L = 5 + 6 * kk; ctx.moveTo(l.c[0] - L, l.c[1]); ctx.lineTo(l.c[0] + L, l.c[1]); ctx.moveTo(l.c[0], l.c[1] - L); ctx.lineTo(l.c[0], l.c[1] + L); });
    ctx.strokeStyle = `rgba(255,255,255,${0.45 + 0.4 * k})`; ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  if (fo === 'abajo') { ctx.fillStyle = 'rgba(10,18,32,.45)'; ctx.fillRect(0, 0, W, HOR); }
  if (fo === 'arriba') {
    ctx.font = '600 11px "IBM Plex Sans", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(29,74,132,.85)'; ctx.fillStyle = '#fffbe8';
    luces.sort((a, b) => b.peso - a.peso).slice(0, W < 760 ? 4 : 9).forEach((l) => { const tx = nombre(meta.get(l.iso)); ctx.strokeText(tx, l.c[0], l.c[1] - 8); ctx.fillText(tx, l.c[0], l.c[1] - 8); });
  }
  anillo(false);
  ctx.restore();
  // ── abajo: punto del año, quemas, humo, fábricas boca abajo y ascuas
  ctx.save(); ctx.beginPath(); ctx.rect(0, HOR + FR, W, H - HOR - FR); ctx.clip();
  const ea = LE[anio - Y0]; if (ea && ea[1] != null) { ctx.fillStyle = '#15181e'; ctx.beginPath(); ctx.arc(xs(anio), escE()(ea[1]), 4, 0, 7); ctx.fill(); }
  const ap = fo === 'arriba' ? 0.18 : fo === 'abajo' ? 1 : 0.6;
  const realce = (iso) => (fo === 'abajo' ? (iso === encima || iso === sel ? 1.6 : hay ? 0.45 : 1.15) : 1);
  const luzQ = pintarQuemas(ap, realce);
  for (const q of humo) {
    const fr = q.t / q.L, marc = fo === 'abajo' && (q.iso === encima || q.iso === sel);
    const a = 0.55 * Math.min(1, fr * 8) * Math.pow(1 - fr, 1.15) * ap * realce(q.iso);
    if (a < 0.008) continue;
    const r = q.r0 + (q.r1 - q.r0) * Math.sqrt(fr);
    ctx.globalAlpha = Math.min(1, a); ctx.drawImage(marc ? HUMO_R : HUMO, q.x - r, q.y - r, 2 * r, 2 * r);
  }
  if (fo === 'abajo') {   // resplandor de horno tras las fábricas
    ctx.globalCompositeOperation = 'lighter';
    fabs.forEach((d) => { const R = 22 * d.s; ctx.globalAlpha = 0.55; ctx.drawImage(BRILLO, d.c[0] - R, d.y + 12 * d.s - R, 2 * R, 2 * R); });
    ctx.globalCompositeOperation = 'source-over';
  }
  fabs.forEach((d) => { ctx.globalAlpha = Math.min(1, ap * (fo === 'abajo' && hay && d.iso !== encima && d.iso !== sel ? 0.6 : 1)); ctx.drawImage(d.m.c, d.c[0] + FX0 * d.s, d.y - FY1 * d.s, (FX1 - FX0) * d.s, (FY1 - FY0) * d.s); });
  luzQ();
  ctx.globalAlpha = 1;
  if (fo === 'arriba') { ctx.fillStyle = 'rgba(40,10,0,.4)'; ctx.fillRect(0, HOR + FR, W, H - HOR - FR); }
  if (fo === 'abajo') {
    ctx.font = '600 11px "IBM Plex Sans", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3;
    const nombres = fabs.slice(0, W < 760 ? 3 : 7).map((d) => [d.iso, d.c[0], d.y - 6, '#fff']);
    // y los tres que más queman (CO2 de usos del suelo, en el modo elegido), si no tienen ya nombre
    [...cen.entries()].filter(([iso, c]) => c && usoSuelo(iso) > 0 && !nombres.some((n) => n[0] === iso)).sort((a, b) => usoSuelo(b[0]) - usoSuelo(a[0])).slice(0, W < 760 ? 1 : 3)
      .forEach(([iso, c]) => nombres.push([iso, c[0], espejo(c[1]) - 6, '#ffe2a6']));
    nombres.forEach(([iso, x, y, col]) => { const tx = nombre(meta.get(iso)); enEspejo(y, 11, () => { ctx.strokeStyle = 'rgba(21,24,30,.85)'; ctx.strokeText(tx, x, y); ctx.fillStyle = col; ctx.fillText(tx, x, y); }); });
  }
  anillo(true);
  ctx.restore();
  ctx.font = 'italic 500 9.5px "IBM Plex Mono", monospace'; ctx.fillStyle = 'rgba(21,24,30,.7)'; ctx.textAlign = 'right';
  ctx.fillText(t('paralelo 38', '38th parallel'), W - 10, HOR + 5.5);
  ctx.font = '800 15px Rokkitt, serif'; ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
  const xr = W >= 1100 ? W * 0.25 : W * 0.04, tapa = sel && W >= 1100 && xr < 22 + Math.min(420, W * 0.36) + 8;   // la historia abierta tapa el título de su mitad
  if (W >= 760 && !(tapa && selMitad === 'arriba')) ctx.fillText(modoProg === 'idh' ? t('desarrollo humano', 'human development') : t('PIB por habitante', 'GDP per capita'), xr, HOR - 14);
  if (W >= 760 && !(tapa && selMitad === 'abajo')) enEspejo(HOR + 28, 15, () => ctx.fillText(modoEmi === 'pc' ? t('CO2 por habitante', 'CO2 per person') : t('CO2 total', 'total CO2'), xr, HOR + 28));
  if (modoEmi === 'pc' && anioMundoPH && W >= 760 && !(tapa && selMitad === 'abajo')) {   // de dónde sale la línea de fondo
    ctx.font = '400 10.5px "IBM Plex Sans", sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.8)';
    enEspejo(HOR + 44, 10.5, () => ctx.fillText(t(`línea: media mundial de la base, desde ${anioMundoPH} (cobertura ≥ 80 % de la población)`, `line: world average of the dataset, from ${anioMundoPH} (≥ 80 % population coverage)`), xr, HOR + 44));
  }
  document.body.classList.toggle('con-historia', !!sel);
  const hm = sel ? selMitad : '';
  if (document.body.dataset.historia !== hm) document.body.dataset.historia = hm;
  PANEL = null;
  if (sel) historia();
}
// quemas: claro, árboles en pie, tocones y, en una segunda pasada aditiva, resplandor, llamas y ascuas
function pintarQuemas(ap, realce) {
  const u = UA(), aw = (AW / PXA) * u, ah = (AH / PXA) * u, ox = (AOX / PXA) * u, oy = (AOY / PXA) * u, ahora = performance.now() / 1000;
  const brillos = [], llamas = [], rescoldos = [];   // para la pasada aditiva, de atrás adelante
  ctx.fillStyle = '#15181e';
  for (const q of quemas) {
    const v = q.t / q.T, al = ap * realce(q.iso);
    if (al < 0.02) continue;
    const ac = 0.75 * suave(0.08, 0.5, v) * (1 - suave(0.75, 1, v)) * al;
    if (ac > 0.01) { const R = 9.5 * u; ctx.globalAlpha = Math.min(1, ac); ctx.drawImage(CICATRIZ, q.x - R, q.y - 0.3 * R, 2 * R, 1.25 * R); }
    let arde = 0, rescoldo = 0;
    q.arb.forEach((a, i) => {
      const X = q.x + a.dx * u, Y = q.y + a.dy * u, p = (v - a.ign) / QUEMA_ARDE, nace = Math.min(1, v / 0.06);
      if (p < 1) {   // árbol en pie o ardiendo
        const vivo = p <= 0 ? 1 : Math.pow(1 - p, 0.8), enc = p <= 0 ? 1 : 1 - 0.35 * p;
        ctx.globalAlpha = Math.min(1, 0.92 * nace * vivo * al);
        ctx.drawImage(ARBOL[q.tipo], X - ox * enc, Y - oy * enc, aw * enc, ah * enc);
      }
      if (p > 0) {   // tocón carbonizado
        const fin = 1 - suave(0.78, 1, v);
        ctx.globalAlpha = Math.min(1, 0.85 * Math.min(1, p) * fin * al); ctx.fillRect(X - 0.4 * u, Y, 0.8 * u, 2.4 * u);
        if (p > 0 && p < 1) { const fi = Math.sin(Math.PI * p); arde += fi; llamas.push([X, Y + 3.2 * u, fi * (0.8 + 0.25 * Math.sin(ahora * 23 + a.fl) + 0.1 * Math.random()), al]); }
        else rescoldo += fin * (0.6 + 0.4 * Math.sin(ahora * 3 + a.fl + i));
      }
    });
    const n = q.arb.length, int = arde / n + 0.22 * rescoldo / n;
    if (int > 0.02) brillos.push([q.x, q.y + 4 * u, int, al]);
    if (rescoldo > 0) q.arb.forEach((a) => { if (v > a.ign + QUEMA_ARDE) rescoldos.push([q.x + a.dx * u, q.y + a.dy * u + 0.6 * u, rescoldo / n, al]); });
  }
  return () => {
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y, k, al] of brillos) { const R = (7 + 9 * Math.min(1, k)) * u; ctx.globalAlpha = Math.min(1, 1.1 * k * al); ctx.drawImage(BRILLO, x - R, y - R, 2 * R, 2 * R); }
    for (const [x, y, k, al] of llamas) { const h = (4.5 + 4.5 * k) * u, w = h * 0.5; ctx.globalAlpha = Math.min(1, (0.55 + 0.45 * k) * al); ctx.drawImage(LLAMA, x - w / 2, y - 0.2 * h, w, h); }
    ctx.fillStyle = '#ff5a1a';
    for (const [x, y, k, al] of rescoldos) { ctx.globalAlpha = Math.min(1, 0.7 * k * al); ctx.fillRect(x - 0.6, y, 1.3, 1.3); }
    const cols = ['#fff1a8', '#ffb347', '#ff6a1f', '#c8300a'];
    for (const q of ascuas) {
      const fr = q.t / q.L, al = ap * realce(q.iso);
      ctx.globalAlpha = Math.min(1, (1 - fr) * al); ctx.fillStyle = cols[Math.min(3, Math.floor(fr * 4))]; ctx.fillRect(q.x, q.y, q.r, q.r);
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  };
}
function anillo(abajo) {
  [sel, encima].filter(Boolean).forEach((iso) => {
    const c = caminos.find((q) => q.iso === iso); if (!c) return;
    ctx.save();
    if (abajo) ctx.setTransform(dpr, 0, 0, -dpr, 0, dpr * (2 * HOR + FR));
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6; ctx.strokeStyle = abajo ? 'rgba(21,24,30,.35)' : 'rgba(255,214,110,.4)'; ctx.stroke(c.p);
    ctx.lineWidth = iso === sel ? 2.4 : 1.6; ctx.strokeStyle = abajo ? '#fde3c8' : '#fffbe8'; ctx.stroke(c.p);
    ctx.restore();
  });
}
// historia de un país: arriba, cómo crecieron su IDH y su PIB; abajo, sus emisiones y su energía (en espejo)
function historia() {
  const arriba = selMitad === 'arriba', movil = W < 760, toque = movil || tipoPuntero !== 'mouse';
  // en el teléfono la historia ocupa su mitad a lo ancho, sin tapar los mandos; con tacto lleva cierre (×) y botón a la ficha
  const w = movil ? W - 24 : Math.min(420, W * 0.36), x0 = movil ? 12 : W >= 1100 ? 22 : W - w - 14;
  const y0p = arriba ? (movil ? 10 : 14) : HOR + FR + 10;
  const hP = movil ? (arriba ? HOR - 20 : Math.max(140, MANDOS_Y - 10 - y0p)) : HOR - 24, pie = toque ? 36 : 0;
  const xs = d3.scaleLinear([1800, Y1], [x0 + 46, x0 + w - 12]);
  ctx.globalAlpha = 1;
  ctx.fillStyle = movil ? 'rgba(21,24,30,.95)' : 'rgba(21,24,30,.88)'; ctx.fillRect(x0, y0p, w, hP);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = '800 19px Rokkitt, serif';
  ctx.fillText(nombre(meta.get(sel)), x0 + 10, y0p + 22);
  if (toque) {
    PANEL = { x: x0, y: y0p, w, h: hP, ficha: { x: x0 + 8, y: y0p + hP - pie, w: w - 16, h: pie - 6 } };
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.strokeRect(x0 + w - 36, y0p + 6, 28, 28);
    ctx.beginPath(); ctx.moveTo(x0 + w - 29, y0p + 13); ctx.lineTo(x0 + w - 15, y0p + 27); ctx.moveTo(x0 + w - 15, y0p + 13); ctx.lineTo(x0 + w - 29, y0p + 27); ctx.stroke();
    const f = PANEL.ficha;
    ctx.fillStyle = '#ee5a24'; ctx.fillRect(f.x, f.y, f.w, f.h);
    ctx.fillStyle = '#fff'; ctx.font = '700 15px Rokkitt, serif'; ctx.textAlign = 'center';
    ctx.fillText(`${t('ficha de', 'country sheet:')} ${nombre(meta.get(sel))} →`, f.x + f.w / 2, f.y + f.h / 2 + 5);
  } else {
    ctx.font = '500 10.5px "IBM Plex Sans", sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.7)';
    ctx.fillText(t('pulsa fuera para cerrar · doble clic: ficha', 'click outside to close · double click: sheet'), x0 + w - 8, y0p + 22);
  }
  const panel = (k, titulo, series, unidad) => {
    const alto = (hP - 40 - pie) / 2, top = y0p + 34 + k * alto, bot = top + alto - 22;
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
    panel(0, t('IDH (CHE)', 'HDI (CHE)'), [{ col: '#fffbe8', pts: serie((y) => vIDH(sel, y)) }], '0-1');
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
  const w = wf ? wf.v[anio - wf.y0] : null, ph = mundoPH(anio);
  const mundoTxt = modoEmi === 'total' ? `<b style="margin-top:6px">${w != null ? fmt(w / 1000, 2) + ' Gt' : '—'}</b>${t('CO2 fósil del mundo', 'world fossil CO2')}`
    : `<b style="margin-top:6px">${ph != null ? fmt(ph, 2) + ' t' : '—'}</b>${t('CO2 fósil por habitante, mundo', 'world fossil CO2 per person')}`;
  document.getElementById('anio').textContent = anio;
  document.getElementById('contador').innerHTML = `<b>${conP.length ? fmt(d3.median(conP), modoProg === 'idh' ? 2 : 0) : '—'}</b>${modoProg === 'idh' ? t('IDH mediano de los países', 'median HDI of countries') : t('PIB por habitante mediano', 'median GDP per capita')}<br>${mundoTxt}`;
}
// leyendas junto a la franja, en espejo: la de la luz encima y la del humo debajo, cada una con su selector debajo. Los
// textos de la mitad de abajo van volteados (.espejo, css/portada.css); su versión legible, en aria-label y #abajo-lector
function leyendas() {
  document.getElementById('lema').innerHTML = '';
  const esIdh = modoProg === 'idh', corta = W < 760;   // en el teléfono, rótulos cortos que caben junto al título de la mitad
  const luz = corta ? (esIdh ? t('luz: IDH · tamaño: PIB', 'light: HDI · size: GDP') : t('luz: PIB por hab. · tamaño: PIB', 'light: GDP p.c. · size: GDP'))
    : esIdh ? t('luz: desarrollo humano · tamaño: PIB', 'light: human development · size: GDP') : t('luz: PIB por habitante · tamaño: PIB', 'light: GDP per capita · size: GDP');
  document.getElementById('ley-arriba-txt').innerHTML = `<div>${luz}</div>
    <div class="escala"><span>${esIdh ? fmt(LUZ.idh[0], 2) : fmt(LUZ.pib[0], 0)}</span><i class="grad"></i><span>${esIdh ? fmt(LUZ.idh[1], 2) : fmt(LUZ.pib[1], 0) + ' int$'}</span></div>`;
  document.getElementById('altura').title = t('Línea de fondo: media mundial por habitante de los agregados de la base (cobertura de población ≥ 80 %)', 'Background line: world per-person average from the dataset aggregates (population coverage ≥ 80 %)');
  document.getElementById('ley-abajo-txt').innerHTML = `<span><img src="${ICO.humo}" alt=""><span class="espejo">${t('humo: CO2 fósil', 'smoke: fossil CO2')}</span></span><span><img src="${ICO.quema}" alt=""><span class="espejo">${corta ? t('llamas: usos del suelo', 'flames: land use') : t('bosque en llamas: usos del suelo', 'burning forest: land use')}</span></span>`;
  document.querySelectorAll('#altura button').forEach((b) => b.setAttribute('aria-label', b.dataset.k === 'pc' ? t('CO2 por habitante', 'CO2 per person') : t('CO2 total', 'total CO2')));
  document.getElementById('abajo-lector').textContent = modoEmi !== 'pc' ? t('CO2 total.', 'Total CO2.') : t('CO2 por habitante.', 'CO2 per person.')
    + (anioMundoPH ? ' ' + t(`Línea: media mundial de la base, desde ${anioMundoPH} (cobertura ≥ 80 % de la población).`, `Line: world average of the dataset, from ${anioMundoPH} (≥ 80 % population coverage).`) : '');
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
let arrastre = null, tipoPuntero = 'mouse';
const dentro = (ev, c) => { const r = canvas.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top; return x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h; };
canvas.addEventListener('pointerdown', (ev) => { tipoPuntero = ev.pointerType; arrastre = { x: ev.clientX, rot: rotLon, movido: false }; canvas.setPointerCapture(ev.pointerId); });
canvas.addEventListener('pointermove', (ev) => {
  if (arrastre) { const d = ev.clientX - arrastre.x; if (Math.abs(d) > (tipoPuntero === 'mouse' ? 3 : 8)) arrastre.movido = true; if (arrastre.movido) { rotLon = arrastre.rot + d * 0.25; construir(); limpiar(); } return; }
  const [iso, arriba] = bajo(ev);
  encima = iso; foco = arriba ? 'arriba' : 'abajo';
  canvas.style.cursor = iso ? 'pointer' : 'grab';
  const m = iso && meta.get(iso);
  if (!m) return tip(null);
  const [h] = vIDH(iso, anio), [g] = vPIB(iso, anio), [gt] = vPIBT(iso, anio), [e, est] = emision(iso), s = usoSuelo(iso);
  const ud = modoEmi === 'pc' ? ' t/' + t('hab', 'person') : ' Mt';
  tip(arriba
    ? `<b>${nombre(m)}</b> · ${anio}<br>${t('IDH (CHE)', 'HDI (CHE)')}: <b style="font:600 13px var(--mono)">${h != null ? fmt(h, 3) : '—'}</b><br>${t('PIB por habitante', 'GDP per capita')}: <b style="font:600 13px var(--mono)">${g != null ? fmt(g, 0) : '—'}</b> int$<br>${t('PIB total', 'Total GDP')}: <b style="font:600 13px var(--mono)">${gt != null ? fmt(gt / 1e9, 0) : '—'}</b> ${t('mil millones', 'bn')} int$`
    : `<b>${nombre(m)}</b> · ${anio}<br>${t('CO2 fósil', 'Fossil CO2')}: <b style="font:600 13px var(--mono)">${e != null ? fmt(e) + ud : '—'}</b>${est ? ` <span class="t-est">${t('reestimado por CHE', 're-estimated by CHE')}</span>` : ''}<br>${t('CO2 de usos del suelo', 'Land-use CO2')}: <b style="font:600 13px var(--mono)">${s != null ? fmt(s) + ud : '—'}</b>`, ev);
});
canvas.addEventListener('pointerup', (ev) => {
  const a = arrastre; arrastre = null;
  if (!a || a.movido) return;
  // tacto (móvil): el toque hace de ratón. La historia abierta se cierra al tocarla y su botón lleva a la ficha; tocar un
  // país abre su historia y enfoca su mitad; tocar el fondo de una mitad la enfoca y, otra vez, la suelta.
  const toque = ev.pointerType !== 'mouse';
  if (toque && sel && PANEL && dentro(ev, PANEL)) {
    if (dentro(ev, PANEL.ficha)) location.href = `pais.html?iso=${sel}`;
    else sel = null;
    return;
  }
  const [iso, arriba] = bajo(ev);
  if (iso && meta.get(iso)) { sel = iso; selMitad = arriba ? 'arriba' : 'abajo'; if (toque) foco = selMitad; return; }
  if (sel) { sel = null; return; }
  if (toque) { const m = arriba ? 'arriba' : 'abajo'; foco = foco === m ? null : m; return; }
  const g = document.getElementById(arriba ? 'color' : 'altura');
  const bs = [...g.querySelectorAll('button')], i = bs.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
  bs[(i + 1) % bs.length].click();
});
canvas.addEventListener('dblclick', (ev) => { if (tipoPuntero !== 'mouse') return; const [iso] = bajo(ev); if (iso && meta.get(iso)) location.href = `pais.html?iso=${iso}`; });
canvas.addEventListener('pointerleave', (ev) => { if (ev.pointerType !== 'mouse') return; encima = null; foco = null; tip(null); });

// ───────── tiempo y bucle de animación ─────────
const regla = document.getElementById('regla'), play = document.getElementById('play');
let corriendo = false, tAnt = 0, acc = 0;
function bucle(ts) {
  const dt = Math.min(0.05, Math.max(0, ts - tAnt) / 1000); tAnt = ts;
  if (corriendo) { acc += dt * 7; while (acc >= 1 && anio < Y1) { anio++; acc -= 1; regla.value = anio; contador(); } if (anio >= Y1) parar(); }
  fabs = fabricasDelAnio(foco || (sel ? selMitad : null));
  emitir(dt);
  mover(dt);
  pintar();
  requestAnimationFrame(bucle);
}
function arrancarAnim() { if (anio >= Y1) anio = Y0; corriendo = true; play.textContent = '❚❚'; }
function parar() { corriendo = false; play.textContent = '▶'; }
play.addEventListener('click', () => (corriendo ? parar() : arrancarAnim()));
regla.addEventListener('input', () => { parar(); anio = +regla.value; contador(); });
[['altura', (k) => { modoEmi = k === 'total' ? 'total' : 'pc'; LE = lineaEmision(); pintarBase(); }], ['color', (k) => { modoProg = k; LP = lineaProgreso(); pintarBase(); }]].forEach(([id, fn]) => {
  const g = document.getElementById(id);
  g.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; fn(b.dataset.k); g.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); leyendas(); contador(); });
});
medir(); leyendas(); contador();
new ResizeObserver(() => { medir(); limpiar(); leyendas(); }).observe(maqueta);
document.fonts?.ready.then(() => { if (W < 760) medir(); });   // el alto del título (Rokkitt) decide dónde empieza el mapa
requestAnimationFrame((ts) => { tAnt = ts; bucle(ts); });
setTimeout(arrancarAnim, 600);
// para las pruebas: posición en pantalla del centro de un país, arriba o en el espejo
window.__che = { listo: true, estado: () => ({ modoEmi, LE, pico: { ...PICO }, ph: mundoPH(anio), anioMundoPH, humo: humo.length }), emision: (iso) => emision(iso)[0],centro: (iso, abajo) => { const c = cen.get(iso), r = canvas.getBoundingClientRect(); return c ? [r.left + c[0], r.top + (abajo ? espejo(c[1]) : c[1])] : null; } };
