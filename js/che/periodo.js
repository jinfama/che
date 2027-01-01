import { t } from './comun.js';

const MIN_ANIOS = 2;

export function mandoPeriodo(cont, { min, max, a = null, b = null, alCambiar }) {
  const E = { a: min, b: max, get acotado() { return E.a !== min || E.b !== max; }, poner: () => {} };
  if (!(max - min > MIN_ANIOS)) return E;
  cont._periodo?.remove();
  const el = cont._periodo = document.createElement('div');
  el.className = 'g-per';
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', t('Periodo que se ve', 'Period shown'));
  const casilla = (k, rot) => `<label class="g-per-n">${rot}<input type="number" inputmode="numeric" data-n="${k}" min="${min}" max="${max}" step="1"></label>`;
  const tope = (k, rot) => `<input type="range" data-r="${k}" min="${min}" max="${max}" step="1" aria-label="${rot}">`;
  el.innerHTML = `${casilla('a', t('desde', 'from'))}
    <div class="g-per-pista"><span class="g-per-tramo"></span>${tope('a', t('Primer año que se ve', 'First year shown'))}${tope('b', t('Último año que se ve', 'Last year shown'))}</div>
    ${casilla('b', t('hasta', 'to'))}
    <button type="button" class="g-per-todo" title="${t('Volver a ver todos los años', 'Show all years again')}">↺ ${min}–${max}</button>`;
  cont.after(el);
  const q = (s) => el.querySelector(s);
  const rA = q('[data-r="a"]'), rB = q('[data-r="b"]'), nA = q('[data-n="a"]'), nB = q('[data-n="b"]'), todo = q('.g-per-todo'), pista = q('.g-per-pista');
  const pinta = () => {
    rA.value = nA.value = E.a;
    rB.value = nB.value = E.b;
    pista.style.setProperty('--a', (E.a - min) / (max - min));
    pista.style.setProperty('--b', (E.b - min) / (max - min));
    rA.style.zIndex = E.a > (min + max) / 2 ? 3 : 2;
    rB.style.zIndex = E.a > (min + max) / 2 ? 2 : 3;
    todo.disabled = !E.acotado;
    el.classList.toggle('acotado', E.acotado);
  };
  const cabeA = (v) => Math.max(min, Math.min(Math.round(v), E.b - MIN_ANIOS));
  const cabeB = (v) => Math.min(max, Math.max(Math.round(v), E.a + MIN_ANIOS));
  E.poner = (na, nb) => {
    E.a = min; E.b = max;
    if (nb != null && isFinite(nb)) E.b = cabeB(nb);
    if (na != null && isFinite(na)) E.a = cabeA(na);
    pinta();
  };
  let pend = 0;
  const cambia = (na, nb) => {
    if (na === E.a && nb === E.b) { pinta(); return; }
    E.a = na; E.b = nb;
    pinta();
    if (!pend) pend = requestAnimationFrame(() => { pend = 0; if (cont.isConnected) alCambiar(E.a, E.b); });
  };
  rA.addEventListener('input', () => cambia(cabeA(+rA.value), E.b));
  rB.addEventListener('input', () => cambia(E.a, cabeB(+rB.value)));
  nA.addEventListener('change', () => cambia(nA.value === '' ? E.a : cabeA(+nA.value), E.b));
  nB.addEventListener('change', () => cambia(E.a, nB.value === '' ? E.b : cabeB(+nB.value)));
  todo.addEventListener('click', () => cambia(min, max));
  E.poner(a, b);
  return E;
}
