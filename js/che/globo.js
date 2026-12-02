// CHE · globo en canvas (d3.geoOrthographic): océano azul de la foto, tierra en papel, países coloreados por una
// cifra y el elegido en naranja. Se arrastra, gira solo hasta que alguien lo toca y vuela al país elegido.
import { geoMundo, tip, nombre, fmt, t } from './comun.js';

export async function globo(canvas, { valor, alSeleccionar, alPasar, rotar = true } = {}) {
  const { fc, borde } = await geoMundo();
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let W, R;
  const proj = d3.geoOrthographic().clipAngle(90).precision(0.4);
  const path = d3.geoPath(proj, ctx);
  const gratic = d3.geoGraticule10();
  let rot = [-10, -25, 0], sel = null, encima = null, girando = rotar, colorDe = () => '#fff';

  function medir() {
    W = canvas.clientWidth;
    canvas.width = W * dpr; canvas.height = W * dpr;
    canvas.style.height = W + 'px';
    R = W / 2 - 6;
    proj.translate([W / 2, W / 2]).scale(R);
  }
  function pintar() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, W);
    proj.rotate(rot);
    // sombra dura desplazada (como las tarjetas)
    ctx.beginPath(); ctx.arc(W / 2 + 7, W / 2 + 7, R, 0, 2 * Math.PI); ctx.fillStyle = '#15181e'; ctx.fill();
    ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = '#4b92dc'; ctx.fill();
    ctx.beginPath(); path(gratic); ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 0.6; ctx.stroke();
    fc.features.forEach((f) => {
      ctx.beginPath(); path(f);
      ctx.fillStyle = f.iso3 && f.iso3 === sel ? '#ee5a24' : colorDe(f.iso3);
      ctx.fill();
    });
    ctx.beginPath(); path(borde); ctx.strokeStyle = 'rgba(21,24,30,.35)'; ctx.lineWidth = 0.5; ctx.stroke();
    if (encima && encima !== sel) {
      const f = fc.features.find((q) => q.iso3 === encima);
      if (f) { ctx.beginPath(); path(f); ctx.strokeStyle = '#15181e'; ctx.lineWidth = 1.6; ctx.stroke(); }
    }
    if (sel) {
      const f = fc.features.find((q) => q.iso3 === sel);
      if (f) { ctx.beginPath(); path(f); ctx.strokeStyle = '#15181e'; ctx.lineWidth = 2; ctx.stroke(); }
    }
    ctx.beginPath(); path({ type: 'Sphere' }); ctx.strokeStyle = '#15181e'; ctx.lineWidth = 2; ctx.stroke();
  }
  function enPunto(ev) {
    const r = canvas.getBoundingClientRect();
    const p = proj.invert([ev.clientX - r.left, ev.clientY - r.top]);
    if (!p || d3.geoDistance(p, [-rot[0], -rot[1]]) > Math.PI / 2) return null;
    return fc.features.find((f) => f.iso3 && d3.geoContains(f, p)) || null;
  }
  medir();
  new ResizeObserver(() => { medir(); pintar(); }).observe(canvas);
  let t0 = performance.now();
  (function bucle(ts) {
    if (girando) { rot[0] += (ts - t0) * 0.006; pintar(); }
    t0 = ts;
    requestAnimationFrame(bucle);
  })(t0);
  // Tacto (teléfono o tableta, 2-dic-2026): d3.drag no recibe los toques (bloquearía el desplazamiento de la página);
  // arrastrar en horizontal gira el globo y en vertical se desplaza la página (touch-action: pan-y).
  const tactil = window.matchMedia('(pointer: coarse)').matches;
  d3.select(canvas).call(d3.drag()
    .filter((ev) => (tactil ? ev.type === 'mousedown' : !ev.ctrlKey) && !ev.button)
    .on('start', () => { girando = false; })
    .on('drag', (ev) => {
      const k = 75 / proj.scale();
      rot = [rot[0] + ev.dx * k, Math.max(-80, Math.min(80, rot[1] - ev.dy * k)), 0];
      pintar();
    }));
  if (tactil) {
    canvas.style.touchAction = 'pan-y';
    let p0 = null;
    canvas.addEventListener('pointerdown', (ev) => { if (ev.pointerType !== 'mouse') { p0 = { x: ev.clientX, r: rot[0] }; girando = false; } });
    canvas.addEventListener('pointermove', (ev) => {
      if (!p0 || ev.pointerType === 'mouse') return;
      rot = [p0.r + (ev.clientX - p0.x) * (75 / proj.scale()), rot[1], 0];
      pintar();
    });
    const soltar = () => { p0 = null; };
    canvas.addEventListener('pointerup', soltar);
    canvas.addEventListener('pointercancel', soltar);
  }
  canvas.addEventListener('mousemove', (ev) => {
    const f = enPunto(ev);
    const iso = f?.iso3 || null;
    if (iso !== encima) { encima = iso; pintar(); }
    canvas.style.cursor = iso ? 'pointer' : 'grab';
    if (alPasar) alPasar(iso, ev); else tip(null);
  });
  canvas.addEventListener('mouseleave', () => { encima = null; pintar(); tip(null); });
  canvas.addEventListener('click', (ev) => { const f = enPunto(ev); if (f && alSeleccionar) alSeleccionar(f.iso3); });

  const api = {
    colorear(fn) { colorDe = fn; pintar(); },
    elegir(iso, volar = true) {
      sel = iso;
      girando = false;
      const f = fc.features.find((q) => q.iso3 === iso);
      if (!f || !volar) { pintar(); return; }
      const c = d3.geoCentroid(f);
      const fin = [-c[0], -c[1] * 0.8, 0], ini = rot.slice();
      const it = d3.interpolate(ini, fin);
      const tm = d3.timer((el) => {
        const k = Math.min(1, el / 900);
        rot = it(d3.easeCubicInOut(k));
        pintar();
        if (k >= 1) tm.stop();
      });
    },
    pintar,
  };
  return api;
}
