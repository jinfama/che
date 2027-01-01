
const RESERVA = { azul: '#4b92dc', naranja: '#ee5a24', blanco: '#ffffff', slab: "Rokkitt, Rockwell, 'Roboto Slab', Georgia, serif" };

export const VARIANTES = {
  a: { corte: 40, linea: 4, lineas: [{ x: 50, y: 85, tam: 41, ancla: 'middle', tramos: [['CHE', 900]] }] },
  'a-data': { corte: 40, linea: 4, lineas: [{ x: 50, y: 79, tam: 21.5, ancla: 'middle', tramos: [['CHE', 900], [' data', 300]] }] },
  c: {
    corte: 58, linea: 3, lineas: [
      { x: 50, y: 45, tam: 41, ancla: 'middle', tramos: [['CHE', 900]] },
      { x: 50, y: 88, tam: 27, ancla: 'middle', tramos: [['data', 300]] },
    ],
  },
  b: {
    corte: 66, linea: 4, lineas: [
      { x: 6, y: 19, tam: 16.5, tramos: [['C', 900], ['omparative', 400]] },
      { x: 6, y: 38, tam: 16.5, tramos: [['H', 900], ['istorical', 400]] },
      { x: 6, y: 57, tam: 16.5, tramos: [['E', 900], ['missions', 400]] },
    ],
  },
};

export function coloresCHE() {
  if (typeof document === 'undefined') return { ...RESERVA };
  const cs = getComputedStyle(document.documentElement);
  const v = (k, d) => cs.getPropertyValue(k).trim() || d;
  return { azul: v('--azul', RESERVA.azul), naranja: v('--naranja', RESERVA.naranja), blanco: v('--blanco', RESERVA.blanco), slab: v('--slab', RESERVA.slab) };
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

export function logoSVG(variante = 'a', { tam = 56, etiqueta = 'CHE · Comparative Historical Emissions', clase = '' } = {}) {
  const g = VARIANTES[variante] || VARIANTES.a;
  const fin = g.corte + g.linea;
  const txt = g.lineas.map((l) => `<text x="${l.x}" y="${l.y}" font-size="${l.tam}" text-anchor="${l.ancla === 'middle' ? 'middle' : 'start'}">${l.tramos
    .map(([s, p]) => `<tspan font-weight="${p}">${esc(s)}</tspan>`).join('')}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${tam}" height="${tam}" role="img" aria-label="${esc(etiqueta)}"${clase ? ` class="${clase}"` : ''}>`
    + `<rect width="100" height="${g.corte}" style="fill:var(--azul, ${RESERVA.azul})"/>`
    + `<rect y="${g.corte}" width="100" height="${g.linea}" style="fill:var(--blanco, ${RESERVA.blanco})"/>`
    + `<rect y="${fin}" width="100" height="${100 - fin}" style="fill:var(--naranja, ${RESERVA.naranja})"/>`
    + `<g style="fill:var(--blanco, ${RESERVA.blanco});font-family:var(--slab, ${RESERVA.slab});white-space:pre">${txt}</g></svg>`;
}

export async function prepararLogo(variante = 'a') {
  if (typeof document === 'undefined' || !document.fonts) return;
  const { slab } = coloresCHE();
  const g = VARIANTES[variante] || VARIANTES.a;
  const pesos = new Set(g.lineas.flatMap((l) => l.tramos.map(([, p]) => p)));
  await Promise.all([...pesos].map((p) => document.fonts.load(`${p} 40px ${slab}`, 'CHEdataomparativeistoricalmissions').catch(() => null)));
}

export function dibujarLogo(ctx, x, y, tam, variante = 'a') {
  const g = VARIANTES[variante] || VARIANTES.a;
  const c = coloresCHE();
  const u = tam / 100;
  ctx.save();
  ctx.fillStyle = c.azul; ctx.fillRect(x, y, tam, g.corte * u);
  ctx.fillStyle = c.blanco; ctx.fillRect(x, y + g.corte * u, tam, g.linea * u);
  ctx.fillStyle = c.naranja; ctx.fillRect(x, y + (g.corte + g.linea) * u, tam, (100 - g.corte - g.linea) * u);
  ctx.fillStyle = c.blanco;
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  for (const l of g.lineas) {
    const fuentes = l.tramos.map(([, p]) => `${p} ${l.tam * u}px ${c.slab}`);
    const anchos = l.tramos.map(([s], i) => { ctx.font = fuentes[i]; return ctx.measureText(s).width; });
    let px = x + l.x * u - (l.ancla === 'middle' ? anchos.reduce((a, b) => a + b, 0) / 2 : 0);
    l.tramos.forEach(([s], i) => { ctx.font = fuentes[i]; ctx.fillText(s, px, y + l.y * u); px += anchos[i]; });
  }
  ctx.restore();
}
