import { arrancar, cargar, avisoProvisional, t, fmt, nombre, sinTildes, desRLE, tip, geoMundo, filas as filasFicha, avisoDescarga, lineasLegales } from './comun.js';
import { avisosDe, ponerCaja, franjaAvisos, tipAvisos, hayAviso, avisoCSV, marcasAviso, primerAnio, ultimoAnio, sinAvisosEn, cotaAlta, DE, descargable, notaSinCifra } from './avisos.js';
import { prepararCodigos, procedenciaHTML, fuenteNombre, creditoTexto, tamLetra, anchoTexto, ejeAnios, bandaCota } from './graficas.js';
import { claseTexto, esEstimada } from './clases.js';
import { sankeyEnergia, espejoEnergia, mapaFlujos, cifrasBalance } from './balance_energia.js';

arrancar('series.html');
const COD = await prepararCodigos();
const TOT_ENE = new Set(COD.ene_total_flujos || ['prod', 'imp', 'exp', 'cons']);
const [indice, mundo] = await Promise.all([cargar('indice.json'), cargar('mundo.json')]);
const porIso = new Map(indice.map((p) => [p.iso3, p]));
await avisoProvisional(document.querySelector('.se-centro'));

const ESTADO_BLQ = { 0: 'pub', 1: 'est', 2: 'mezcla', 3: 'pub_est' };
const COMB = [['carbon', 'carbón', 'coal'], ['petroleo', 'petróleo', 'oil'], ['gas', 'gas', 'gas']];
const FLU = [['prod', 'extracción', 'extraction'], ['imp', 'importación', 'imports'], ['exp', 'exportación', 'exports'], ['cons', 'consumo aparente', 'apparent consumption'], ['bunk', 'búnkeres', 'bunkers']];
const eneRef = (orden = ['carbon', 'petroleo', 'gas']) => (TOT_ENE.has(S.ene.flujo) ? `ene_total_${S.ene.flujo}` : `ene_${orden.find((c) => S.ene.sel.includes(c)) || orden[0]}_${S.ene.flujo}`);
const may = (s) => s[0].toUpperCase() + s.slice(1);
const BAL = 'balance_ene';
const VISTAS_BAL = [['tiempo', 'evolución', 'trend'], ['sankey', 'Sankey de un año', 'one-year Sankey'], ['mapa', 'mapa', 'map']];
const COMB_BAL = [['total', 'energía fósil', 'fossil energy'], ['carbon', 'carbón', 'coal'], ['petroleo', 'petróleo', 'oil'], ['gas', 'gas', 'gas']];
const MED_MAPA = [['neto', 'comercio neto', 'net trade'], ['auto', 'autosuficiencia', 'self-sufficiency'], ['co2', 'CO2 extraído − quemado', 'CO2 extracted − burnt']];
const MED_TIEMPO = [['ene', 'energía', 'energy'], ['co2', 'CO2 extraído y quemado', 'CO2 extracted and burnt']];
const SECT = [['ganado', 'ganado', 'livestock'], ['agri', 'otra agricultura', 'other agriculture'], ['energia', 'energía', 'energy'], ['ippu', 'industria', 'industry'], ['residuos', 'residuos', 'waste'], ['otros', 'otros', 'other']];

const gasSect = (g) => [[`${g}_total`, 'total (sin usos del suelo)', 'total (excl. land use)', `${g.toUpperCase()} total (sin usos del suelo)`, `Total ${g.toUpperCase()} (excl. land use)`, `Mt ${g.toUpperCase()}`, 'emi'],
  ...SECT.map(([s, es, en]) => [`${g}_${s}`, es, en, `${g.toUpperCase()}: ${es}`, `${g.toUpperCase()}: ${en}`, `Mt ${g.toUpperCase()}`, 'emi'])];
const META = [
  ['co2e_total', 'todos los gases', 'all gases', 'Gases de efecto invernadero (CO2e)', 'Greenhouse gases (CO2e)', 'Mt CO2e', 'emi'],
  ['co2e_sin_suelo', 'sin usos del suelo', 'excl. land use', 'Gases de efecto invernadero sin usos del suelo (CO2e)', 'Greenhouse gases excl. land use (CO2e)', 'Mt CO2e', 'emi'],
  ['co2_fosil', 'CO2 fósil', 'fossil CO2', 'CO2 fósil, cemento y antorchas', 'Fossil, cement and flaring CO2', 'Mt CO2', 'emi'],
  ['co2e_gas_co2', 'CO2', 'CO2', 'CO2 con usos del suelo (CO2e)', 'CO2 incl. land use (CO2e)', 'Mt CO2e', 'emi'],
  ['co2e_gas_ch4', 'CH4 (metano)', 'CH4 (methane)', 'Metano, CH4 (CO2e)', 'Methane, CH4 (CO2e)', 'Mt CO2e', 'emi'],
  ['co2e_gas_n2o', 'N2O (óxido nitroso)', 'N2O (nitrous oxide)', 'Óxido nitroso, N2O (CO2e)', 'Nitrous oxide, N2O (CO2e)', 'Mt CO2e', 'emi'],
  ['co2_carbon', 'carbón', 'coal', 'CO2 del carbón', 'CO2 from coal', 'Mt CO2', 'emi'],
  ['co2_petroleo', 'petróleo', 'oil', 'CO2 del petróleo', 'CO2 from oil', 'Mt CO2', 'emi'],
  ['co2_gas', 'gas', 'gas', 'CO2 del gas', 'CO2 from gas', 'Mt CO2', 'emi'],
  ['co2_cemento', 'cemento', 'cement', 'CO2 del cemento', 'CO2 from cement', 'Mt CO2', 'emi'],
  ['co2_antorcha', 'antorchas', 'flaring', 'CO2 de antorchas', 'CO2 from flaring', 'Mt CO2', 'emi'],
  ['co2_otros', 'otros fósiles', 'other fossil', 'CO2 de otros fósiles', 'CO2 from other fossil', 'Mt CO2', 'emi'],
  ['co2_suelo', 'usos del suelo (CO2)', 'land use (CO2)', 'CO2 de usos del suelo', 'CO2 from land use', 'Mt CO2', 'emi'],
  ['co2e_energy', 'energía', 'energy', 'CH4 y N2O de la energía (CO2e)', 'Energy CH4 and N2O (CO2e)', 'Mt CO2e', 'emi'],
  ['co2e_ippu', 'industria', 'industry', 'CH4 y N2O de la industria (CO2e)', 'Industry CH4 and N2O (CO2e)', 'Mt CO2e', 'emi'],
  ['co2e_waste', 'residuos', 'waste', 'CH4 y N2O de los residuos (CO2e)', 'Waste CH4 and N2O (CO2e)', 'Mt CO2e', 'emi'],
  ['co2e_other', 'otros', 'other', 'CH4 y N2O de otros (CO2e)', 'Other CH4 and N2O (CO2e)', 'Mt CO2e', 'emi'],
  ['co2e_agriculture_livestock', 'ganado', 'livestock', 'CH4 y N2O del ganado (CO2e)', 'Livestock CH4 and N2O (CO2e)', 'Mt CO2e', 'emi'],
  ['co2e_agriculture_other', 'otra agricultura', 'other agriculture', 'CH4 y N2O de otra agricultura (CO2e)', 'Other agriculture CH4 and N2O (CO2e)', 'Mt CO2e', 'emi'],
  ['blq_co2_fosil_otros', 'resto fósil', 'other fossil', 'CO2 del cemento, las antorchas y otros fósiles', 'CO2 from cement, flaring and other fossil', 'Mt CO2e', 'emi'],
  ['blq_otros_gases', 'otros gases (CH4 y N2O)', 'other gases (CH4 and N2O)', 'CH4 y N2O de la energía, la industria, los residuos y otros (CO2e)', 'CH4 and N2O from energy, industry, waste and other (CO2e)', 'Mt CO2e', 'emi'],
  ['blq_agricultura', 'agricultura (CH4 y N2O)', 'agriculture (CH4 and N2O)', 'CH4 y N2O de la agricultura (CO2e)', 'CH4 and N2O from agriculture (CO2e)', 'Mt CO2e', 'emi'],
  ...gasSect('ch4'), ...gasSect('n2o'),
  ...COMB.map(([c, ce, cn]) => [`co2_extraccion_${c}`, ce, cn, `CO2 de lo extraído: ${ce}`, `Extraction-based CO2: ${cn}`, 'Mt CO2', 'emi']),
  ['co2_extraccion_total', 'total extraído', 'total extracted', 'CO2 de lo extraído (carbón, petróleo y gas)', 'Extraction-based CO2 (coal, oil and gas)', 'Mt CO2', 'emi'],
  ...FLU.flatMap(([f, fe, fn]) => [[`ene_total_${f}`, 'total fósil', 'fossil total', `Total fósil: ${fe}`, `Fossil total: ${fn}`, 'PJ', 'ene'],
    ...COMB.map(([c, ce, cn]) => [`ene_${c}_${f}`, ce, cn, `${may(ce)}: ${fe}`, `${may(cn)}: ${fn}`, 'PJ', 'ene'])]),
  ['pob', 'población', 'population', 'Población', 'Population', t('personas', 'people'), 'pob'],
  ['pib_total', 'total', 'total', 'PIB total', 'Total GDP', 'int$ 2011', 'pib'],
  ['pib_pc', 'por habitante', 'per capita', 'PIB por habitante', 'GDP per capita', 'int$ 2011', 'pib'],
  ['idh', 'IDH (CHE)', 'HDI (CHE)', 'Índice de desarrollo humano (CHE)', 'Human development index (CHE)', '0-1', 'idh'],
  ['idha', 'aumentado (Prados)', 'augmented (Prados)', 'IDH aumentado (Prados de la Escosura)', 'Augmented HDI (Prados de la Escosura)', '0-1', 'idh'],
  ['idh_pnud', 'PNUD', 'UNDP', 'IDH del PNUD', 'UNDP HDI', '0-1', 'idh'],
  ['vida', 'esperanza de vida', 'life expectancy', 'Esperanza de vida al nacer', 'Life expectancy at birth', t('años', 'years'), 'idh'],
  ['escuela', 'años de escolarización', 'years of schooling', 'Años medios de escolarización', 'Mean years of schooling', t('años', 'years'), 'idh'],
  ['pila_emi', 'capas', 'layers', 'Emisiones', 'Emissions', 'Mt CO2e', 'emi'],
  ['pila_ene', 'combustibles', 'fuels', 'Energía fósil', 'Fossil energy', 'PJ', 'ene'],
  ['multi_idh', 'índices', 'indices', 'Índices de desarrollo humano', 'Human development indices', '0-1', 'idh'],
  ['balance_ene', 'balance', 'balance', 'Balance de la energía fósil', 'Fossil energy balance', 'PJ', 'ene'],
];
const CAT = new Map(META.map(([id, ce, cn, es, en, u, b]) => [id, { id, ce, cn, es, en, u, b }]));
const etq = (id) => t(CAT.get(id).es, CAT.get(id).en);
const corto = (id) => t(CAT.get(id).ce, CAT.get(id).cn);
const PANELES_CO2E = new Set(['co2e_total', 'co2e_sin_suelo', 'co2e_gas_co2', 'co2e_gas_ch4', 'co2e_gas_n2o']);
const esFichaCo2e = (id) => id.startsWith('co2e_') && !PANELES_CO2E.has(id);
const hayCapas = () => E.v.startsWith('pila_');
const esBal = () => E.v === BAL;
const IDX_IDH = ['idh', 'idha', 'idh_pnud'];
const COL_IDH = { idh: '#ee5a24', idha: '#2d6ab0', idh_pnud: '#15181e' };
const esMultiIdh = () => E.v === 'multi_idh';
const SUMABLE = (id) => ['emi', 'ene'].includes(CAT.get(id).b) || id === 'pib_total' || id === 'pob';
const PC_OK = (id) => ['emi', 'ene'].includes(CAT.get(id)?.b);
const esTotal = (id) => id.startsWith('ene_total_');
const MARCA_TOT = { corta: t('cota mínima', 'lower bound'), larga: t('cota mínima: algún combustible aún no tiene cifra en la base', 'lower bound: some fuel has no figure yet in the dataset') };
const MARCA_EST = { corta: t('estimada', 'estimated'), larga: t('cifra estimada', 'estimated figure') };
const marca = (id) => (esTotal(id) ? MARCA_TOT : MARCA_EST);
const DASH_PARCIAL = '9 4';
const marcaLey = () => (esTotal(E.v) ? MARCA_TOT.larga : t('estimada', 'estimated'));
const marcaV = () => E.marcar || esTotal(E.v);
const colMarca = () => (esTotal(E.v) ? 'total_parcial' : 'estimado');
const marcaGas = (e) => (e ? `<span class="t-est">${t('el total del país ese año lleva términos estimados', 'that year the country total carries estimated terms')}</span>` : `<span class="t-obs">${t('el total del país ese año no lleva términos estimados', 'that year the country total carries no estimated terms')}</span>`);
const creditoCo2e = (sid, h) => (PANELES_CO2E.has(sid) ? `<span class="t-fu">${t('Elaboración propia: suma de sus partes, en CO2e; la fuente de cada parte, en «detalle»', 'Our own calculation: sum of its parts, in CO2e; the source of each part is under “detail”')}</span><br>${pequeno(h)}` : h);
const marcaTip = (e) => creditoCo2e(E.v, E.v.startsWith('co2e_gas_') ? marcaGas(e) : e ? `<span class="${esTotal(E.v) ? 't-parcial' : 't-est'}">${marca(E.v).larga}</span>` : `<span class="t-obs">${esTotal(E.v) ? t('total completo: los tres combustibles con cifra', 'complete total: all three fuels have a figure') : t('cifra no estimada', 'not estimated')}</span>`);
const tipEstado = (d) => { const fx = filaFicha(FICHA_P, E.v, d.iso, E.a); return fx ? procedenciaHTML(dividida(fx, E.v)) : marcaTip(d.e); };
const MUNDO = Object.fromEntries(Object.entries({ co2_fosil: 'CO2|fossil_total', co2_suelo: 'CO2|lulucf', n2o_total: 'N2O|total_excl_lulucf' }).filter(([, k]) => mundo[k]?.v));

const CO2_PARTES = ['co2_carbon', 'co2_petroleo', 'co2_gas', 'co2_cemento', 'co2_antorcha', 'co2_otros'];
const CH4N2O_FOSIL = ['co2e_energy', 'co2e_ippu', 'co2e_waste', 'co2e_other'];
const AFOLU_DET = ['co2_suelo', 'co2e_agriculture_livestock', 'co2e_agriculture_other'];
const ORIGEN = [
  { k: 'fosiles', es: 'fósiles', en: 'fossil', nota: ['carbón, petróleo, gas y resto fósil, y el CH4 y N2O de la energía, la industria, los residuos y otros', 'coal, oil, gas and other fossil, plus CH4 and N2O from energy, industry, waste and other'],
    capas: [['co2_carbon', '#3b1a0c'], ['co2_petroleo', '#8f2d0e'], ['co2_gas', '#c4421a'], ['blq_co2_fosil_otros', '#ee7a4a'], ['blq_otros_gases', '#f5b08f']] },
  { k: 'afolu', es: 'AFOLU', en: 'AFOLU', nota: ['agricultura y usos del suelo: CO2 de usos del suelo (negativo = sumidero) y CH4 y N2O de la agricultura', 'agriculture and land use: land-use CO2 (negative = sink) and agricultural CH4 and N2O'],
    capas: [['co2_suelo', '#3f5a1a'], ['blq_agricultura', '#9bb35a']] },
];
const COLOR_ORIGEN = Object.fromEntries(ORIGEN.flatMap((o) => o.capas));
const FAMILIA = Object.fromEntries(ORIGEN.flatMap((o) => o.capas.map(([id]) => [id, o])));
const BLQ_PARTES = { blq_co2_fosil_otros: ['co2_cemento', 'co2_antorcha', 'co2_otros'], blq_otros_gases: CH4N2O_FOSIL, blq_agricultura: ['co2e_agriculture_livestock', 'co2e_agriculture_other'] };
const TOTALES_EMI = ['co2e_total', 'co2e_sin_suelo', 'co2_fosil'];
const DETALLE = [
  { es: 'fósiles · CO2', en: 'fossil · CO2', ids: CO2_PARTES,
    des: ['CO2 de quemar carbón, petróleo y gas, de fabricar cemento, de las antorchas de los pozos y de otros fósiles.', 'CO2 from burning coal, oil and gas, from cement making, from gas flaring and from other fossil sources.'] },
  { es: 'fósiles · CH4 y N2O', en: 'fossil · CH4 and N2O', ids: CH4N2O_FOSIL,
    des: ['Metano y óxido nitroso de la energía, la industria, los residuos y otros, en CO2e. La base da los dos gases juntos, sector a sector.', 'Methane and nitrous oxide from energy, industry, waste and other, as CO2e. The dataset gives both gases together, sector by sector.'] },
  { es: 'AFOLU', en: 'AFOLU', ids: AFOLU_DET,
    des: ['Agricultura y usos del suelo: el CO2 de usos del suelo (negativo cuando el suelo absorbe) y el CH4 y el N2O del ganado y de otra agricultura, en CO2e.', 'Agriculture and land use: land-use CO2 (negative when land absorbs) and CH4 and N2O from livestock and other agriculture, as CO2e.'] },
];
const DET_TODOS = DETALLE.flatMap((g) => g.ids);
const LISTAS = {
  gas: { u: 'Mt CO2e', items: ['co2e_gas_co2', 'co2e_gas_ch4', 'co2e_gas_n2o'], totales: [], cubre: [['co2e_total', ['co2e_gas_co2', 'co2e_gas_ch4', 'co2e_gas_n2o']]] },
  origen: { u: 'Mt CO2e', items: ['fosiles', 'afolu'], totales: [], cubre: [['co2e_total', ['fosiles', 'afolu']]] },
  detalle: { u: 'Mt CO2e', items: DET_TODOS, totales: [], cubre: [['co2e_total', DET_TODOS], ['co2e_sin_suelo', DET_TODOS.filter((k) => k !== 'co2_suelo')], ['co2_fosil', CO2_PARTES]] },
  ch4: { u: 'Mt CH4', items: SECT.map(([s]) => `ch4_${s}`), totales: ['ch4_total'], cubre: [['ch4_total', SECT.map(([s]) => `ch4_${s}`)]], nativa: true },
  n2o: { u: 'Mt N2O', items: SECT.map(([s]) => `n2o_${s}`), totales: ['n2o_total'], cubre: [['n2o_total', SECT.map(([s]) => `n2o_${s}`)]], nativa: true },
  extr: { u: 'Mt CO2', items: COMB.map(([c]) => `co2_extraccion_${c}`), totales: ['co2_extraccion_total'], cubre: [['co2_extraccion_total', COMB.map(([c]) => `co2_extraccion_${c}`)]], nativa: true },
};
const GRUPOS = [['gas', 'por gas', 'by gas'], ['origen', 'por origen', 'by origin'], ['detalle', 'detalle', 'detail']];
const capasDeItem = (k) => (ORIGEN.find((o) => o.k === k)?.capas.map(([id]) => id) || [k]);
const TEMAS = [
  ['emi', 'Emisiones', 'Emissions', 'gases de efecto invernadero', 'greenhouse gases', 'calido'],
  ['ene', 'Energía', 'Energy', 'energía fósil', 'fossil energy', 'calido'],
  ['pib', 'PIB', 'GDP', 'producto interior bruto', 'gross domestic product', 'frio'],
  ['idh', 'IDH', 'HDI', 'desarrollo humano', 'human development', 'frio'],
  ['pob', 'Población', 'Population', 'habitantes', 'inhabitants', 'frio'],
];
const SOC = { pib: ['pib_total', 'pib_pc'], idh: ['idh', 'idha', 'idh_pnud', 'vida', 'escuela'], pob: ['pob'] };
const esPib = () => E.tema === 'pib';
const minus = (x) => (x === x.toUpperCase() ? x : x.toLowerCase());

const COLOR = {
  co2_carbon: '#2a2a2a', co2_petroleo: '#ee5a24', co2_gas: '#4b92dc', co2_otros: '#7d7468', co2_cemento: '#9a948a', co2_antorcha: '#e3a92f', co2_suelo: '#6f8f3a',
  ch4_ganado: '#a0572f', ch4_agri: '#d0915c', ch4_energia: '#575d68', ch4_ippu: '#9aa0a8', ch4_residuos: '#8c7aa8', ch4_otros: '#b5aa98',
  n2o_ganado: '#7a5230', n2o_agri: '#9bb35a', n2o_energia: '#3f454f', n2o_ippu: '#9aa0a8', n2o_residuos: '#6d5c8a', n2o_otros: '#b5aa98',
  ene_carbon: '#2a2a2a', ene_petroleo: '#ee5a24', ene_gas: '#4b92dc',
  co2_extraccion_carbon: '#2a2a2a', co2_extraccion_petroleo: '#ee5a24', co2_extraccion_gas: '#4b92dc',
  co2e_energy: '#575d68', co2e_ippu: '#9aa0a8', co2e_agriculture_livestock: '#a0572f', co2e_agriculture_other: '#d0915c', co2e_waste: '#8c7aa8', co2e_other: '#b5aa98',
  co2e_gas_co2: '#2a2a2a', co2e_gas_ch4: '#ee5a24', co2e_gas_n2o: '#4b92dc',
  blq_co2_fosil_otros: '#9a948a', blq_agricultura: '#a0572f', blq_otros_gases: '#9aa0a8',
};
const colorComp = (id) => (listaActiva() === 'origen' && COLOR_ORIGEN[id]) || COLOR[id] || COLOR[id.split('_').slice(0, 2).join('_')] || '#575d68';
function etqComp(id) {
  if (id.startsWith('ene_')) { const k = COMB.find(([c]) => c === id.split('_')[1]); return k ? t(k[1], k[2]) : t('total fósil', 'fossil total'); }
  if (esFichaCo2e(id)) return `${corto(id)} (CH4 ${t('y', 'and')} N2O)`;
  if (CO2_PARTES.includes(id)) return `${corto(id)} (CO2)`;
  return corto(id);
}

const LS = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {  } },
};
const VISTAS = [['tiempo', t('evolución', 'trend')], ['mapa', t('mapa', 'map')], ['ranking', 'ranking'], ['tabla', t('tabla', 'table')]];
const MAPAS = [['coropletas', t('colores', 'colours')], ['circulos', t('círculos', 'circles')], ['cartograma', t('cartograma', 'cartogram')]];
const ESCALAS = ['lineal', 'log', 'indice', 'cuota'];
const Q = new URLSearchParams(location.search);
let vistaQ = Q.get('vista') || 'tiempo', agrQ = Q.get('agrupar');
if (vistaQ === 'lineas') { vistaQ = 'tiempo'; agrQ ||= 'lineas'; }
if (vistaQ === 'areas') { vistaQ = 'tiempo'; agrQ ||= Q.get('area') === 'componentes' ? 'componentes' : 'paises'; }
let apQ = Q.get('apilar'), facQ = Q.get('facetas');
if (!['no', 'paises', 'componentes'].includes(apQ)) {
  apQ = agrQ === 'paises' ? 'paises' : agrQ === 'componentes' || (agrQ === 'facetas' && Q.get('faceta') === 'componentes') ? 'componentes' : 'no';
  if (facQ == null) facQ = agrQ === 'facetas' ? '1' : '0';
}
const S = {
  emi: { grp: 'detalle', sel: [...CO2_PARTES], tot: true },
  ene: { flujo: 'cons', sel: ['carbon', 'petroleo', 'gas'], tot: false, comb: 'total', med: 'neto', medT: 'ene' },
  pib: 'pib_total', idh: 'idh', pob: 'pob',
  idhSel: ['idh'],
};
const BQ_PARTES = { carbon: ['co2_carbon'], petroleo: ['co2_petroleo'], gas: ['co2_gas'], restofos: ['co2_cemento', 'co2_antorcha', 'co2_otros'], suelo: ['co2_suelo'], agricultura: ['co2e_agriculture_livestock', 'co2e_agriculture_other'], otrosgases: CH4N2O_FOSIL };
const mismo = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
function desdeV(v) {
  const comp = Q.get('comp') != null ? Q.get('comp').split(',').filter(Boolean) : null;
  const apComp = apQ === 'componentes';
  for (const [tm, ids] of Object.entries(SOC)) if (ids.includes(v)) { S[tm] = v; return tm; }
  if (v.startsWith('ene_')) {
    const [, c, f] = v.split('_');
    S.ene.flujo = FLU.some(([k]) => k === f) ? f : 'cons';
    S.ene.sel = apComp ? (comp ? COMB.map(([k]) => k).filter((k) => comp.includes(`ene_${k}`)) : COMB.map(([k]) => k)) : [c === 'total' ? 'total' : c];
    return 'ene';
  }
  if (v === 'bloques') {
    const bq = Q.get('bq') != null ? Q.get('bq').split(',').filter((k) => k in BQ_PARTES) : Object.keys(BQ_PARTES);
    const fos = ['carbon', 'petroleo', 'gas', 'restofos', 'otrosgases'], afo = ['suelo', 'agricultura'];
    if (mismo(bq, [...fos, ...afo])) S.emi = { grp: 'origen', sel: ['fosiles', 'afolu'] };
    else if (mismo(bq, fos)) S.emi = { grp: 'origen', sel: ['fosiles'] };
    else if (mismo(bq, afo)) S.emi = { grp: 'origen', sel: ['afolu'] };
    else S.emi = { grp: 'detalle', sel: bq.flatMap((k) => BQ_PARTES[k]) };
    return 'emi';
  }
  if (/^(ch4|n2o)_/.test(v)) {
    const g = v.slice(0, 3);
    S.emi = { grp: 'detalle', sel: apComp ? (comp ? LISTAS[g].items.filter((k) => comp.includes(k)) : [...LISTAS[g].items]) : [v] };
    return 'emi';
  }
  if (v === 'co2e_total' || v === 'co2e_sin_suelo') {
    S.emi = apComp ? { grp: 'detalle', sel: v === 'co2e_total' ? [...DET_TODOS] : DET_TODOS.filter((k) => k !== 'co2_suelo') } : { grp: v === 'co2e_total' ? 'gas' : 'detalle', sel: [v] };
    return 'emi';
  }
  if (CAT.has(v) && CAT.get(v).b === 'emi') {
    const partes = comp ? [...CO2_PARTES, 'co2_suelo'].filter((k) => comp.includes(k)) : Q.get('suelo') === '1' || v === 'co2_suelo' ? [...CO2_PARTES, 'co2_suelo'] : [...CO2_PARTES];
    S.emi = { grp: 'detalle', sel: apComp ? partes : [v] };
    return 'emi';
  }
  return 'emi';
}
let temaQ = Q.get('tema');
if (TEMAS.some(([k]) => k === temaQ)) {
  const sel = (Q.get('sel') || '').split(',').filter(Boolean);
  if (temaQ === 'emi') { if (Q.has('sel')) { S.emi.grp = GRUPOS.some(([k]) => k === Q.get('grp')) ? Q.get('grp') : 'origen'; S.emi.sel = sel; S.emi.tot = Q.get('tot') === '1'; } }
  else if (temaQ === 'ene') {
    if (FLU.some(([k]) => k === Q.get('flujo')) || Q.get('flujo') === 'bal') S.ene.flujo = Q.get('flujo');
    if (COMB_BAL.some(([k]) => k === Q.get('comb'))) S.ene.comb = Q.get('comb');
    if (MED_MAPA.some(([k]) => k === Q.get('med'))) S.ene.med = Q.get('med');
    if (MED_TIEMPO.some(([k]) => k === Q.get('medt'))) S.ene.medT = Q.get('medt'); if (Q.has('sel')) S.ene.sel = sel.filter((k) => k === 'total' || COMB.some(([c]) => c === k)); S.ene.tot = Q.get('tot') === '1';
  }
  else if (temaQ === 'idh' && sel.length && sel.every((k) => IDX_IDH.includes(k))) { S.idhSel = sel; S.idh = sel[0]; }
  else if (SOC[temaQ].includes(sel[0])) { S[temaQ] = sel[0]; if (temaQ === 'idh' && IDX_IDH.includes(sel[0])) S.idhSel = [sel[0]]; }
} else temaQ = Q.get('v') ? desdeV(Q.get('v')) : 'emi';
{
  const tot = S.emi.sel.find((k) => TOTALES_EMI.includes(k));
  if (tot) {
    const g = LISTAS[S.emi.grp]?.cubre.some(([k]) => k === tot) ? S.emi.grp : 'detalle';
    S.emi = { grp: g, sel: [...LISTAS[g].cubre.find(([k]) => k === tot)[1]], tot: true };
  }
  if (S.ene.sel.includes('total')) S.ene = { ...S.ene, sel: COMB.map(([c]) => c), tot: true };
}
const E = {
  tema: temaQ,
  v: 'co2_fosil',
  vista: vistaQ === 'bolas' ? 'mapa' : VISTAS.some(([k]) => k === vistaQ) || vistaQ === 'sankey' ? vistaQ : 'tiempo',
  mapa: MAPAS.some(([k]) => k === Q.get('mapa')) ? Q.get('mapa') : vistaQ === 'bolas' ? 'circulos' : 'coropletas',
  p: (Q.get('p') ?? 'GBR,USA,DEU,CHN,IND').split(',').filter((i) => porIso.has(i) || i === 'MUNDO'),
  apilar: apQ === 'paises' ? 'paises' : 'no',
  facetas: facQ === '1',
  ejes: Q.get('ejes') === 'comun' ? 'comun' : 'propio',
  escala: ESCALAS.includes(Q.get('escala')) ? Q.get('escala') : 'lineal',
  base: +Q.get('base') || null,
  desde: +Q.get('desde') || null,
  hasta: +Q.get('hasta') || null,
  pc: Q.get('pc') === '1',
  marcar: Q.get('marcar') === '1',
  cpais: Q.get('cpais') || null,
  a: +Q.get('a') || null,
};
E.p = [...new Set(E.p)];
if (Q.get('v') && apQ === 'componentes' && Q.get('facetas') == null && E.p.filter((i) => i !== 'MUNDO').length > 1) E.facetas = true;

function listaEmi() {
  const s = S.emi.sel.find((k) => /^(ch4|n2o|co2_extraccion)_/.test(k));
  return s ? (s.startsWith('co2_extraccion') ? 'extr' : s.slice(0, 3)) : S.emi.grp;
}
const listaActiva = () => (E.tema === 'emi' ? listaEmi() : E.tema);
function sanear() {
  const ln = listaEmi(), L = LISTAS[ln];
  let sel = S.emi.sel.filter((k) => L.items.includes(k) || L.totales.includes(k));
  const tot = sel.find((k) => L.totales.includes(k));
  if (tot) sel = [tot];
  S.emi.sel = L.items.filter((k) => sel.includes(k)).concat(tot ? [tot] : []);
  if (L.nativa) S.emi.grp = 'detalle';
}
function derivar() {
  sanear();
  if (E.tema === 'emi') {
    const sel = S.emi.sel, tot = S.emi.tot ? totalFormado() : null;
    E.v = tot || (sel.length === 1 && capasDeItem(sel[0]).length === 1 ? sel[0] : 'pila_emi');
    CAT.get('pila_emi').u = LISTAS[listaEmi()].u;
  } else if (E.tema === 'ene') {
    const f = S.ene.flujo, sel = S.ene.sel;
    E.v = f === 'bal' ? BAL : S.ene.tot && totalFormado() ? `ene_total_${f}` : sel.length === 1 ? `ene_${sel[0]}_${f}` : 'pila_ene';
  } else if (E.tema === 'idh' && IDX_IDH.includes(S.idh) && S.idhSel.length > 1) E.v = 'multi_idh';
  else E.v = S[E.tema];
}
function totalFormado() {
  if (E.tema === 'ene') return S.ene.flujo !== 'bal' && TOT_ENE.has(S.ene.flujo) && COMB.every(([c]) => S.ene.sel.includes(c)) ? `ene_total_${S.ene.flujo}` : null;
  const L = LISTAS[listaEmi()]; if (L.nativa) return null;
  const items = S.emi.sel.filter((k) => L.items.includes(k));
  return (L.cubre.find(([, set]) => mismo(items, set)) || [])[0] || null;
}
function componentesDe(sid) {
  if (sid === 'pila_emi') {
    const ln = listaEmi(), L = LISTAS[ln];
    const items = S.emi.sel.filter((k) => L.items.includes(k));
    const ids = items.flatMap(capasDeItem);
    const total = (L.cubre.find(([, set]) => mismo(items, set)) || [])[0] || null;
    return { tipo: 'capas', clase: 'emi', lista: ln, items, ids, total, unidad: L.u };
  }
  if (sid === 'pila_ene') {
    const f = S.ene.flujo, sel = S.ene.sel;
    const ids = COMB.filter(([c]) => sel.includes(c)).map(([c]) => `ene_${c}_${f}`);
    return { tipo: 'capas', clase: 'ene', lista: 'ene', items: sel, ids, total: ids.length === 3 && TOT_ENE.has(f) ? `ene_total_${f}` : null, denom: TOT_ENE.has(f) ? `ene_total_${f}` : null, sinSuma: true, flujo: f };
  }
  return null;
}

function modo() {
  if (esBal() || esMultiIdh()) return 'lineas';
  if (hayCapas()) return E.facetas ? 'facetas_comp' : 'componentes';
  if (E.apilar === 'paises' && SUMABLE(E.v)) return 'paises';
  return E.facetas ? 'facetas_serie' : 'lineas';
}
const esPila = (m) => m === 'paises' || m === 'componentes' || m === 'facetas_comp';
const esFaceta = (m) => m === 'facetas_serie' || m === 'facetas_comp';
function escalasPosibles() {
  if (E.vista !== 'tiempo' || esBal()) return ['lineal'];
  if (esMultiIdh()) return ['lineal', 'log'];
  if (esPila(modo())) return E.v === 'pila_ene' && modo() !== 'paises' && !TOT_ENE.has(S.ene.flujo) ? ['lineal'] : ['lineal', 'cuota'];
  return ['lineal', 'log', 'indice'];
}
const escala = () => (escalasPosibles().includes(E.escala) ? E.escala : 'lineal');
const pcPosible = () => PC_OK(E.v) && !(E.vista === 'tiempo' && modo() === 'paises') && escala() !== 'cuota';
const pc = () => E.pc && pcPosible();

function guardar() {
  const q = { tema: E.tema };
  if (E.tema === 'emi') { q.grp = S.emi.grp; q.sel = S.emi.sel.join(','); if (S.emi.tot && totalFormado()) q.tot = 1; }
  else if (E.tema === 'ene' && esBal()) { q.flujo = 'bal'; q.comb = S.ene.comb; if (E.vista === 'mapa') q.med = S.ene.med; if (E.vista === 'tiempo') q.medt = S.ene.medT; }
  else if (E.tema === 'ene') { q.flujo = S.ene.flujo; q.sel = S.ene.sel.join(','); if (S.ene.tot && totalFormado()) q.tot = 1; }
  else q.sel = esMultiIdh() ? S.idhSel.join(',') : S[E.tema];
  Object.assign(q, { vista: E.vista, p: E.p.join(','), escala: escala(), a: E.a });
  if (E.vista === 'mapa' && !esBal() && E.mapa !== 'coropletas') q.mapa = E.mapa;
  if (modo() === 'paises') q.apilar = 'paises';
  if (E.facetas) { q.facetas = 1; q.ejes = E.ejes; }
  if (escala() === 'indice') q.base = E.base;
  if (E.desde && E.desde !== rangoV()[0]) q.desde = E.desde;
  if (E.hasta && E.hasta !== rangoV()[1]) q.hasta = E.hasta;
  if (pc()) q.pc = 1;
  if (E.marcar) q.marcar = 1;
  if ((modo() === 'componentes' || (esBal() && E.vista === 'sankey')) && E.cpais) q.cpais = E.cpais;
  history.replaceState(null, '', '?' + new URLSearchParams(q));
}

const P = {};
async function panel(sid) {
  if (!sid) return null;
  if (!(sid in P)) {
    P[sid] = cargar(`panel/${sid}.json`).then((p) => ({ p, idx: new Map(p.iso.map((i, k) => [i, k])), fl: p.f.map((r) => desRLE(r, p.y1 - p.y0 + 1)) })).catch(() => null);
  }
  P[sid] = await P[sid];
  return P[sid];
}
function crudo(sid, iso, y) {
  const q = P[sid]; if (!q || q instanceof Promise) return [null, 0];
  const k = q.idx.get(iso); if (k == null) return [null, 0];
  const j = y - q.p.y0; if (j < 0 || j >= q.p.v[k].length) return [null, 0];
  const f = q.fl[k][j];
  return [q.p.v[k][j], sid.startsWith('blq_') ? f : f === 1 ? 1 : 0];
}
const factorPC = (sid) => (['emi', 'ene'].includes(CAT.get(sid).b) ? 1e6 : 1);
function porHab(sid, iso, y, v) {
  if (v == null || !pc() || !PC_OK(sid)) return v;
  const [pb] = crudo('pob', iso, y);
  return pb ? (v * factorPC(sid)) / pb : null;
}
function valor(sid, iso, y) {
  const [v, e] = crudo(sid, iso, y);
  const w = porHab(sid, iso, y, v);
  return w == null ? [null, 0] : [w, e];
}
function unidad(sid) {
  const c = CAT.get(sid);
  if (!(pc() && PC_OK(sid))) return c.u;
  const hab = t('/hab', '/cap');
  return c.b === 'emi' ? c.u.replace(/^Mt /, 't ') + hab : c.b === 'ene' ? 'GJ' + hab : 'int$ 2011' + hab;
}
const rango = (sid) => { const q = P[sid]; return q && !(q instanceof Promise) ? [q.p.y0, Math.min(q.p.y1, 2024)] : [1750, 2024]; };
const VR = () => (E.v === 'multi_idh' ? 'idha' : E.v === BAL ? 'ene_total_cons' : E.v === 'pila_ene' ? eneRef() : E.v === 'pila_emi' ? ({ ch4: 'ch4_total', n2o: 'n2o_total', extr: 'co2_extraccion_total' }[listaEmi()] || 'co2_fosil') : esFichaCo2e(E.v) ? 'co2e_total' : E.v);
const rangoV = () => rango(VR());
function filasPanel(sid, iso, y0, y1) {
  if (iso === 'MUNDO') {
    const w = mundo[MUNDO[sid]];
    return d3.range(y0, y1 + 1).map((y) => { const j = y - (w?.y0 ?? 0); const v = w && !pc() ? w.v[j] ?? null : null; return { y, v, e: v == null ? 'sin' : 'mundo', faltan: w?.faltan?.[j] }; });
  }
  if (sid.startsWith('blq_')) {
    const q = P[sid], k = q && !(q instanceof Promise) ? q.idx.get(iso) : null;
    return d3.range(y0, y1 + 1).map((y) => { const [v, e] = valor(sid, iso, y); return { y, v, e: v == null ? 'sin' : ESTADO_BLQ[e] || 'pub', pe: k != null ? q.p.pe?.[k]?.[y - q.p.y0] : null, blq: true }; });
  }
  if (sid === 'co2_extraccion_total') return d3.range(y0, y1 + 1).map((y) => { const [v, e] = valor(sid, iso, y); return { y, v, e: v == null ? 'sin' : e === 2 ? 'parcial' : e ? 'est' : 'fuente', tot: e === 2 }; });
  const tot = esTotal(sid);
  return d3.range(y0, y1 + 1).map((y) => { const [v, e] = valor(sid, iso, y); return { y, v, e: v == null ? 'sin' : e ? (tot ? 'parcial' : 'est') : 'fuente', tot }; });
}
const FICHA = {}, FICHA_P = {};
const tieneCo2e = (iso) => ['co2e_total', 'co2e_sin_suelo'].some((s) => P[s] && !(P[s] instanceof Promise) && P[s].idx.has(iso));
async function fichaCo2e(iso) {
  if (!(iso in FICHA)) FICHA[iso] = tieneCo2e(iso) ? cargar(`paises/${iso}.co2e.json`).catch(() => null) : null;
  FICHA[iso] = await FICHA[iso];
  return FICHA[iso];
}
async function fichaPais(iso) {
  if (!(iso in FICHA_P)) FICHA_P[iso] = porIso.has(iso) ? cargar(`paises/${iso}.json`).catch(() => null) : null;
  FICHA_P[iso] = await FICHA_P[iso];
  return FICHA_P[iso];
}
const filasCo2e = (key, iso, y0, y1) => filasDeFicha(FICHA, key, iso, y0, y1);
function filasConFuente(s) {
  const fs = filasFicha(s);
  if (s.s_en) { const en = desRLE(s.s_en, s.v.length); fs.forEach((f, i) => { f.s_en = en[i]; }); }
  return fs;
}
const FILAS_F = new Map();
function filaFicha(F, sid, iso, y) {
  if (!iso || iso === 'MUNDO') return null;
  const x = F[iso];
  if (x === undefined) { if (F === FICHA_P) fichaPais(iso); return null; }
  if (!x || x instanceof Promise) return null;
  const s = x.series?.[sid]; if (!s) return null;
  const k = (F === FICHA ? 'c|' : 'p|') + iso + '|' + sid;
  if (!FILAS_F.has(k)) FILAS_F.set(k, new Map(filasConFuente(s).map((f) => [f.y, f])));
  const f = FILAS_F.get(k).get(y);
  return f && f.v != null && f.e !== 'sin' ? f : null;
}
function filasDeFicha(F, key, iso, y0, y1) {
  const s = F[iso]?.series?.[key];
  if (!s || F[iso] instanceof Promise) return null;
  const ex = new Map(filasConFuente(s).map((f) => [f.y, f]));
  return d3.range(y0, y1 + 1).map((y) => {
    const f = ex.get(y);
    if (!f || f.v == null || f.e === 'sin') return { y, v: null, e: 'sin' };
    let v = f.v;
    if (pc()) { const [pb] = crudo('pob', iso, y); v = pb ? (v * 1e6) / pb : null; }
    return v == null ? { y, v: null, e: 'sin' } : { ...f, v, ficha: true };
  });
}
function capasComponentes(iso, y0, y1) {
  const c = componentesDe(E.v);
  const capas = c.ids.map((id) => ({ id, sid: id, iso, label: etqComp(id), color: colorComp(id), filas: filasCapa(id, iso, y0, y1) }));
  return capas.filter((k) => k.filas && k.filas.some((f) => f.v != null));
}
const deFichaPais = (id) => hayCapas() && id.startsWith('co2_') && !id.startsWith('co2_extraccion_');
const filasCapa = (id, iso, y0, y1) => (esFichaCo2e(id) ? filasCo2e(id, iso, y0, y1) : deFichaPais(id) ? filasDeFicha(FICHA_P, id, iso, y0, y1) : filasPanel(id, iso, y0, y1));
const conCota = (sid, iso, fs) => { if (!pc()) fs.forEach((f) => { const a = f.v != null ? cotaAlta(sid, iso, f.y) : null; if (a != null) f.alto = a; }); return fs; };
const filasSerie = (sid, iso, y0, y1) => conCota(sid, iso, esFichaCo2e(sid) ? (filasCo2e(sid, iso, y0, y1) || d3.range(y0, y1 + 1).map((y) => ({ y, v: null, e: 'sin' }))) : filasPanel(sid, iso, y0, y1));
const totalPublicado = (iso, y0, y1) => {
  const c = componentesDe(E.v);
  if (!c.total) return null;
  const label = { co2e_total: t('total de todos los gases que publica la base', 'all-gas total published by the dataset'), co2e_sin_suelo: t('total sin usos del suelo que publica la base', 'total excl. land use published by the dataset'), co2_fosil: t('CO2 fósil total que publica la base', 'fossil CO2 total published by the dataset'), co2_extraccion_total: t('CO2 de lo extraído total que publica la base', 'extraction-based CO2 total published by the dataset') }[c.total] || t('total que publica la base', 'total published by the dataset');
  return { label, filas: filasPanel(c.total, iso, y0, y1) };
};
const denomPublicado = (iso, y0, y1) => { const c = componentesDe(E.v); return c.denom ? { label: t('total fósil que publica la base', 'fossil total published by the dataset'), filas: filasPanel(c.denom, iso, y0, y1) } : null; };

const pequeno = (h) => `<span class="t-met">${h}</span>`;
const unirFuentes = (ns) => [...new Set(ns.filter(Boolean))].join(' + ');
function estadoHTML(f, sid, iso) {
  if (f.e === 'mundo') return `<span class="t-obs">${t('total del proyecto', 'project total')}</span>${f.faltan ? pequeno(` · ${t(`faltan ${f.faltan} países ese año`, `${f.faltan} countries missing that year`)}`) : ''}`;
  if (f.ficha) return procedenciaHTML(dividida(f, sid));
  if (f.blq) {
    const tx = { pub: t('publicada por la fuente', 'published by the source'), pub_est: t('tomada de una base que la estima con su modelo', 'taken from a dataset that estimates it with its model'), est: t('calculada por CHE', 'calculated by CHE'), mezcla: t(`parte calculada por CHE${f.pe != null ? ` (${fmt(f.pe, 0)} %)` : ''}`, `partly calculated by CHE${f.pe != null ? ` (${fmt(f.pe, 0)} %)` : ''}`) }[f.e];
    const noms = [], sinF = [];
    (BLQ_PARTES[sid] || []).forEach((id) => {
      const fx = filaFicha(id.startsWith('co2e_') ? FICHA : FICHA_P, id, iso, f.y);
      if (!fx) return;
      const n = fuenteNombre(fx);
      if (n) noms.push(n);
      else if (fx.e !== 'est') { const ce = COD.estados[fx.e]; sinF.push(ce ? t(ce.es, ce.en).toLowerCase() : fx.e); }
    });
    const fu = noms.length ? unirFuentes([...noms, ...sinF]) : '';
    const clase = `<span class="${f.e === 'est' || f.e === 'mezcla' ? 't-est' : 't-obs'}">${tx || f.e}</span>`;
    const propia = f.e === 'est' || f.e === 'mezcla';
    return `<span class="t-fu">${fu ? `${propia ? t('Elaboración propia a partir de', 'Our own calculation based on') : `${t('Fuentes', 'Sources')}:`} ${fu}` : t('Estimación propia', 'Our own estimate')}</span><br>${pequeno(clase)}`;
  }
  if (sid?.startsWith('co2e_gas_')) return creditoCo2e(sid, marcaGas(f.e === 'est'));
  const fx = sid ? filaFicha(FICHA_P, sid, iso, f.y) : null;
  if (fx) return procedenciaHTML(dividida(fx, sid)) + (f.tot && f.e === 'parcial' ? `<br>${pequeno(`<span class="t-parcial">${MARCA_TOT.larga}</span>`)}` : '');
  if (f.tot) return f.e === 'parcial' ? `<span class="t-parcial">${MARCA_TOT.larga}</span>` : `<span class="t-obs">${t('total completo: los tres combustibles con cifra', 'complete total: all three fuels have a figure')}</span>`;
  return creditoCo2e(sid, f.e === 'est' ? `<span class="t-est">${t('cifra estimada', 'estimated figure')}</span>` : `<span class="t-obs">${t('cifra no estimada', 'not estimated')}</span>`);
}
function estadoBreve(f, sid, iso) {
  if (f.e === 'mundo' || f.blq || sid?.startsWith('co2e_gas_')) return pequeno(estadoHTML(f, sid, iso).replace(/<br>/g, ' · '));
  const fx = f.ficha ? f : sid ? filaFicha(FICHA_P, sid, iso, f.y) : null;
  if (!fx) return pequeno(estadoHTML(f, sid, iso));
  const fu = fuenteNombre(fx);
  return pequeno(`${fu ? `${fu} · ` : ''}<span class="${esEstimada(fx) ? 't-est' : 't-obs'}">${claseTexto(fx).toLowerCase()}</span>`);
}
const estF = (f) => (f.ficha ? esEstimada(f) : f.e === 'est');
const esEst = (f) => estF(f) || f.e === 'mezcla';
const esMarca = (f) => estF(f) || f.e === 'mezcla' || f.e === 'parcial';
const esCota = (f) => !!f.tot && f.e === 'parcial';
const dibujaMarca = (f) => esCota(f) || (E.marcar && esMarca(f));
const claseTxt = (f) => (f.ficha && COD.estados[f.e] ? claseTexto(f) : null);

function fmtEje(v, pct) {
  if (pct) return fmt(v, 0) + ' %';
  const a = Math.abs(v);
  if (a >= 1e9) return fmt(v / 1e9, 1) + t(' mil M', ' bn');
  if (a >= 1e6) return fmt(v / 1e6, 1) + ' M';
  return fmt(v);
}
const sq = (c, est) => `<i class="se-sq${est && marcaV() ? ' se-trama' : ''}" style="background-color:${c}"></i>`;
let FS = { eje: 12, ley: 13 };
function recorta(txt, w, px, peso = 600) {
  if (anchoTexto(txt, px, 'txt', peso) <= w) return txt;
  let s = txt;
  while (s.length > 2 && anchoTexto(s + '…', px, 'txt', peso) > w) s = s.slice(0, -1);
  return s + '…';
}

const PRE = [['G7', 'USA,JPN,DEU,GBR,FRA,ITA,CAN'], ['BRICS', 'BRA,RUS,IND,CHN,ZAF'], [t('pioneros', 'pioneers'), 'GBR,BEL,DEU,FRA,USA'], [t('América Latina', 'Latin America'), 'MEX,BRA,ARG,CHL,COL,PER'], [t('Europa del sur', 'Southern Europe'), 'ESP,PRT,ITA,GRC']];
const COLP = ['#ee5a24', '#2d6ab0', '#15181e', '#6f8f3a', '#e3a92f', '#a0572f', '#8c7aa8', '#4b92dc', '#c4421a', '#575d68', '#17345a', '#9bb35a'];
const colP = (iso) => (iso === 'MUNDO' ? '#8a8f98' : COLP[E.p.filter((i) => i !== 'MUNDO').indexOf(iso) % COLP.length]);
const nomP = (iso) => (iso === 'MUNDO' ? t('Mundo (total del proyecto)', 'World (project total)') : nombre(porIso.get(iso)));
const paisesSel = () => E.p.filter((i) => i !== 'MUNDO');
const paisesVar = () => E.p.filter((i) => i !== 'MUNDO' || (MUNDO[E.v] && !pc()));
const sidTop = () => (esMultiIdh() ? 'idh' : esBal() ? 'ene_total_cons' : hayCapas() || esFichaCo2e(E.v) ? (E.tema === 'ene' ? eneRef(['petroleo', 'carbon', 'gas']) : { ch4: 'ch4_total', n2o: 'n2o_total', extr: 'co2_extraccion_total' }[listaEmi()] || 'co2e_total') : E.v);
const anioTop = () => Math.min(E.a, rango(sidTop())[1]);

const ICONO = {
  emi: '<svg viewBox="0 0 64 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M4 44V27l11 7v-7l11 7v-7l11 7V14h9v30z"/><path d="M41 9c0-3 3-5 6-4 1-3 6-3 7 0 3 0 5 3 3 5"/><path d="M47 20c2-1 4-1 5 1"/><line x1="2" y1="44" x2="62" y2="44"/></g><g fill="currentColor"><rect x="9" y="37" width="4" height="4"/><rect x="20" y="37" width="4" height="4"/><rect x="31" y="37" width="4" height="4"/></g></svg>',
  ene: '<svg viewBox="0 0 64 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M31 3c2 7 11 11 11 22a11 11 0 0 1-22 0c0-6 3-8 4-12 2 3 3 5 5 6 0-6-1-10 2-16z"/><path d="M31 41a5 5 0 0 1-5-5c0-3 2-4 3-7 1 2 2 3 3 3 0-2 1-3 2-4 1 3 2 5 2 8a5 5 0 0 1-5 5z"/><line x1="10" y1="45" x2="54" y2="45"/></g></svg>',
  pib: '<svg viewBox="0 0 64 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><rect x="8" y="30" width="9" height="14"/><rect x="22" y="22" width="9" height="22"/><rect x="36" y="14" width="9" height="30"/><polyline points="6,22 20,14 32,16 50,4"/><polyline points="43,4 50,4 50,11"/><line x1="3" y1="44" x2="61" y2="44"/></g></svg>',
  idh: '<svg viewBox="0 0 64 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><circle cx="22" cy="12" r="6"/><path d="M10 44v-9a12 12 0 0 1 24 0v9"/><path d="M40 22l8-4 8 4-8 4z"/><path d="M43 24v6c3 2 7 2 10 0v-6"/><path d="M48 34c-3-3-7 0-4 3l4 4 4-4c3-3-1-6-4-3z"/></g></svg>',
  pob: '<svg viewBox="0 0 64 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><circle cx="32" cy="12" r="6"/><path d="M20 44v-8a12 12 0 0 1 24 0v8"/><circle cx="13" cy="18" r="4.5"/><path d="M3 44v-5a10 10 0 0 1 13-9"/><circle cx="51" cy="18" r="4.5"/><path d="M61 44v-5a10 10 0 0 0-13-9"/></g></svg>',
};
const cat = document.getElementById('catalogo');
function resumenTema(tm) {
  if (tm === 'emi') {
    const ln = listaEmi(), sel = S.emi.sel;
    const pre = ln === 'extr' ? t('CO2 de lo extraído', 'extraction-based CO2') : LISTAS[ln].nativa ? `${ln.toUpperCase()} ${t('en su unidad', 'in own unit')}` : t(...GRUPOS.find(([k]) => k === S.emi.grp).slice(1));
    const nom = sel.map((k) => (ORIGEN.find((o) => o.k === k) ? t(ORIGEN.find((o) => o.k === k).es, ORIGEN.find((o) => o.k === k).en) : corto(k).replace(/ \(.*\)$/, '')));
    const tot = S.emi.tot && totalFormado();
    if (tot) return `${pre} · ${t('total', 'total')}: ${corto(tot)}`;
    return sel.length ? `${pre} · ${sel.length > 3 ? t(`${sel.length} capas`, `${sel.length} layers`) : nom.join(', ')}` : `${pre} · ${t('nada marcado', 'nothing ticked')}`;
  }
  if (tm === 'ene') {
    if (S.ene.flujo === 'bal') return `${t('balance', 'balance')} · ${t(...COMB_BAL.find(([k]) => k === S.ene.comb).slice(1))}`;
    const fl = FLU.find(([k]) => k === S.ene.flujo), sel = S.ene.sel;
    const nom = S.ene.tot && totalFormado() ? [t('total fósil', 'fossil total')] : sel.map((k) => t(...COMB.find(([c]) => c === k).slice(1)));
    return `${t(fl[1], fl[2])} · ${nom.join(', ') || t('nada marcado', 'nothing ticked')}`;
  }
  if (tm === 'idh' && IDX_IDH.includes(S.idh) && S.idhSel.length > 1) return S.idhSel.map(corto).join(', ');
  return corto(S[tm]);
}
function pintarTemas() {
  const tile = ([k, es, en, des, den, tono]) => `<button type="button" class="se-tema ${tono}" data-tema="${k}" aria-pressed="${k === E.tema}" title="${t(es, en)}: ${t(des, den)}">
    <span class="se-tema-ico">${ICONO[k]}</span><span class="se-tema-tit">${t(es, en)}</span><small class="se-tema-des">${t(des, den)}</small></button>`;
  cat.innerHTML = TEMAS.map(tile).join('');
}
cat.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-tema]'); if (!b) return;
  if (b.dataset.tema === E.tema) { if (ESTRECHA.matches) abrirPanel(); abrirPaso('ind'); opc.querySelector('.se-paso[data-k="ind"]')?.scrollIntoView({ block: 'nearest' }); return; }
  await cambiarSel(() => { E.tema = b.dataset.tema; });
});
async function cambiarSel(fn) {
  const [ya, yb] = rangoV(), eraPila = hayCapas();
  if (E.desde === ya) E.desde = null;
  if (E.hasta === yb) E.hasta = null;
  if (E.a === yb) E.a = null;
  fn();
  derivar();
  if (hayCapas() && !eraPila && paisesSel().length > 1 && !E.facetas) { E.facetas = true; E.facAuto = true; }
  if (!hayCapas() && eraPila && E.facAuto) { E.facetas = false; E.facAuto = false; }
  if (hayCapas() || esFichaCo2e(E.v) || esMultiIdh()) E.vista = 'tiempo';
  vistaValida();
  pintarTemas();
  abrirPaso('ind');
  await cambiarVariable();
}

function vistaValida() {
  if (esBal() && !VISTAS_BAL.some(([k]) => k === E.vista)) E.vista = 'tiempo';
  if (!esBal() && E.vista === 'sankey') E.vista = 'tiempo';
}
const vistas = document.getElementById('vistas');
function pintarVistas() {
  const soloTiempo = hayCapas() || esFichaCo2e(E.v) || esMultiIdh();
  const porque = hayCapas() ? t('Las capas apiladas se ven en el tiempo. Para el mapa, el ranking o la tabla, marca una sola capa o un total.', 'Stacked layers are shown over time. For map, ranking or table, tick a single layer or a total.')
    : t('Esta capa solo está, país a país, en el tiempo. Para el mapa, marca un total o una capa de CO2.', 'This layer is only available over time, country by country. For the map, tick a total or a CO2 layer.');
  if (esBal()) { vistas.innerHTML = VISTAS_BAL.map(([k, es, en]) => `<button type="button" data-k="${k}" aria-pressed="${k === E.vista}">${t(es, en)}</button>`).join(''); return; }
  const subMapa = E.vista === 'mapa' && !soloTiempo ? `<span class="se-submapa" role="group" aria-label="${t('forma del mapa', 'map form')}">${MAPAS.map(([k, l]) => `<button type="button" data-mapa="${k}" aria-pressed="${E.mapa === k}">${l}</button>`).join('')}</span>` : '';
  vistas.innerHTML = subMapa + VISTAS.map(([k, l]) => `<button type="button" data-k="${k}" aria-pressed="${k === E.vista}" ${soloTiempo && k !== 'tiempo' ? `disabled title="${porque}"` : ''}>${l}</button>`).join('');
}
vistas.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.mapa) { E.mapa = b.dataset.mapa; pintarVistas(); todo(); return; }
  E.vista = b.dataset.k; pintarVistas(); todo();
});

const opc = document.getElementById('opciones');
const pasosEl = document.getElementById('pasos'), pieOpc = document.getElementById('opc-pie');
const ESTRECHA = window.matchMedia('(max-width: 760px)');
let altoBase = innerHeight;
const opcBoton = document.createElement('button');
opcBoton.type = 'button'; opcBoton.className = 'an-opc-boton se-opc-boton';
opcBoton.setAttribute('aria-controls', 'pasos'); opcBoton.setAttribute('aria-expanded', 'false');
opc.parentElement.insertBefore(opcBoton, opc);
function abrirPanel(si = true) {
  opc.parentElement.classList.toggle('opc-abierta', si); opcBoton.setAttribute('aria-expanded', String(si));
}
opcBoton.addEventListener('click', () => {
  const ab = !opc.parentElement.classList.contains('opc-abierta');
  abrirPanel(ab);
  if (!ab) opcBoton.scrollIntoView({ block: 'nearest' });
});
const PASOS_DEF = { ind: true, paises: true, escala: true };
function paso(k, n, titulo, resumen, cuerpo, apagado) {
  const pl = LS.get('che-series-pasos', PASOS_DEF);
  const ab = k in pl ? pl[k] : true;
  return `<section class="se-paso${apagado ? ' apagado' : ''}" data-k="${k}" data-abierto="${ab ? 1 : 0}">
    <button type="button" class="se-paso-cab" aria-expanded="${ab}"><span class="paso-n">${n}</span><b>${titulo}</b><small>${resumen}</small><i aria-hidden="true"></i></button>
    <div class="se-paso-cuerpo">${cuerpo}</div></section>`;
}
const casilla = (k, lista, label, on, colores, tipo = 'checkbox') => `<label class="se-comp"><input type="${tipo}" ${tipo === 'radio' ? 'name="se-soc"' : ''} data-k="${k}" data-l="${lista}" ${on ? 'checked' : ''}>${(colores || []).map((c) => sq(c)).join('')}<span>${label}</span></label>`;
const EXPLICA_GRP = {
  gas: t('CO2, CH4 y N2O en CO2e: las columnas del total de todos los gases que publica la base, con usos del suelo.', 'CO2, CH4 and N2O as CO2e: the columns of the all-gas total published by the dataset, incl. land use.'),
  origen: t('Dos familias de capas que ya publica la base: los fósiles (en tonos naranja) y la agricultura y los usos del suelo, AFOLU (en verdes).', 'Two families of layers the dataset already publishes: fossil (orange tones) and agriculture and land use, AFOLU (greens).'),
  detalle: t('Cada capa por separado, en tres familias.', 'Each layer on its own, in three families.'),
};
function htmlIndicadores() {
  if (E.tema === 'emi') {
    const ln = listaEmi(), grp = S.emi.grp, L = LISTAS[grp], nativa = LISTAS[ln].nativa;
    const on = (k, lista) => ln === lista && S.emi.sel.includes(k);
    const acc = (cat) => `<span class="se-acc"><button type="button" data-seltodo="1"${cat != null ? ` data-cat="${cat}"` : ''}>${t('todas', 'all')}</button><button type="button" data-seltodo="0"${cat != null ? ` data-cat="${cat}"` : ''}>${t('ninguna', 'none')}</button></span>`;
    let h = `<div class="pastillas se-past se-grp" role="group" aria-label="${t('agrupar', 'group')}">${GRUPOS.map(([k, es, en]) => `<button type="button" data-grp="${k}" aria-pressed="${grp === k}">${t(es, en)}</button>`).join('')}</div>
      <div class="se-cab-capas"><p class="nota se-nota-paso">${EXPLICA_GRP[grp]}</p>${acc()}</div>`;
    if (grp === 'gas') h += `<div class="se-comps se-capas">${L.items.map((k) => casilla(k, 'gas', corto(k), on(k, 'gas'), [COLOR[k]])).join('')}</div>`;
    if (grp === 'origen') {
      h += `<div class="se-bloques">${ORIGEN.map((o) => `<label class="se-bq se-bq-${o.k}"><input type="checkbox" data-k="${o.k}" data-l="origen" ${on(o.k, 'origen') ? 'checked' : ''}><span class="se-bq-sq">${o.capas.map(([, c]) => sq(c)).join('')}</span><span class="se-bq-txt"><b>${t(o.es, o.en)}</b><small>${t(...o.nota)}</small></span></label>`).join('')}</div>`;
    }
    if (grp === 'detalle') {
      h += DETALLE.map((g, n) => `<div class="se-fam"><p class="se-sub-paso se-sub-det"><span>${t(g.es, g.en)}</span>${acc(n)}</p><p class="se-fam-des">${t(...g.des)}</p>
        <div class="se-comps se-capas">${g.ids.map((k) => casilla(k, 'detalle', corto(k), on(k, 'detalle'), [COLOR[k]])).join('')}</div></div>`).join('');
    }
    const totF = totalFormado();
    if (totF) {
      const soloT = S.emi.tot;
      h += `<div class="se-tot"><p class="se-tot-txt">${t('Lo marcado forma un total que publica la base:', 'The ticked layers make up a total published by the dataset:')} <b>${corto(totF)}</b></p>
        <div class="pastillas se-past" role="group"><button type="button" data-tot="0" aria-pressed="${!soloT}">${t('capas apiladas', 'stacked layers')}</button><button type="button" data-tot="1" aria-pressed="${soloT}">${t('solo el total', 'total only')}</button></div></div>`;
    }
    if (grp === 'detalle') {
      h += `<details class="se-nativo"${ln === 'ch4' || ln === 'n2o' ? ' open' : ''}><summary>${t('CH4 y N2O en su propia unidad (Mt CH4, Mt N2O)', 'CH4 and N2O in their own unit (Mt CH4, Mt N2O)')}</summary>
        ${['ch4', 'n2o'].map((g) => `<p class="se-sub-paso se-sub-det">${g.toUpperCase()}</p><div class="se-comps se-capas">${LISTAS[g].items.map((k) => casilla(k, g, corto(k), on(k, g), [COLOR[k]])).join('')}${casilla(`${g}_total`, g, t('total', 'total'), on(`${g}_total`, g), [])}</div>`).join('')}
        <p class="nota se-nota-paso">${t('Sin pasar a CO2e: los sectores de un mismo gas se apilan entre sí; el total, solo.', 'Not converted to CO2e: sectors of the same gas stack together; the total, alone.')}</p></details>`;
      h += `<details class="se-nativo"${ln === 'extr' ? ' open' : ''}><summary>${t('CO2 de lo extraído (otra cuenta: la del país que extrae)', 'Extraction-based CO2 (another account: the extracting country\'s)')}</summary>
        <p class="se-fam-des">${t('Lo que emitiría quemar todo el carbón, el petróleo y el gas que extrae el país, se queme donde se queme: la extracción de la base de energía por los factores de la base de emisiones. No se apila con las capas de arriba, que cuentan lo que se quema en el país.', 'What burning all the coal, oil and gas the country extracts would emit, wherever it is burnt: extraction from the energy dataset times the emissions dataset factors. It does not stack with the layers above, which count what is burnt in the country.')}</p>
        <div class="se-comps se-capas">${LISTAS.extr.items.map((k) => casilla(k, 'extr', corto(k), on(k, 'extr'), [COLOR[k]])).join('')}${casilla('co2_extraccion_total', 'extr', t('total', 'total'), on('co2_extraccion_total', 'extr'), [])}</div>
        <p class="nota se-nota-paso">${t('Límites: un solo factor para todo el carbón; CO2 potencial, con lo que acaba en usos no energéticos; sin el gas quemado en antorcha.', 'Limits: a single factor for all coal; potential CO2, including what ends up in non-energy uses; without flared gas.')}</p></details>`;
    }
    const c = componentesDe(E.v);
    const nota = !hayCapas() ? (totF && S.emi.tot ? t('Solo el total, una línea por país. «Capas apiladas» lo abre en sus capas.', 'Total only, one line per country. «Stacked layers» opens it into its layers.') : t('Con una sola capa, una línea por país. Marca varias para apilarlas.', 'With a single layer, one line per country. Tick several to stack them.'))
      : c.total ? t(`Las capas forman el total que publica la base; sale como línea negra fina.`, `The layers make up the dataset's total, drawn as a thin black line.`)
        : t('Las capas se apilan sin sumarlas en el visor; la línea del total de la base solo sale si lo marcado lo forma entero.', 'Layers are stacked, never summed by the viewer; the dataset total line only appears when the ticked layers make it up entirely.');
    return h + `<p class="nota se-nota-paso">${nota}</p>`;
  }
  if (E.tema === 'ene') {
    const sel = S.ene.sel;
    const flujos = `<p class="se-sub-paso"><span>${t('flujo', 'flow')}</span><button type="button" class="se-que" data-be-info="flujos">${t('¿qué es cada uno?', 'what is each?')}</button></p><div class="pastillas se-past se-flujo">${FLU.map(([k, es, en]) => `<button type="button" data-flujo="${k}" aria-pressed="${S.ene.flujo === k}">${t(es, en)}</button>`).join('')}<button type="button" class="se-flujo-bal" data-flujo="bal" aria-pressed="${S.ene.flujo === 'bal'}">${t('balance: los cuatro', 'balance: all four')}</button></div>`;
    if (S.ene.flujo === 'bal') {
      const med = E.vista === 'mapa' ? `<p class="se-sub-paso se-sub-det">${t('qué se ve en el mapa', 'what the map shows')}</p><div class="pastillas se-past">${MED_MAPA.map(([k, es, en]) => `<button type="button" data-bmed="${k}" aria-pressed="${S.ene.med === k}">${t(es, en)}</button>`).join('')}</div>`
        : E.vista === 'tiempo' ? `<p class="se-sub-paso se-sub-det">${t('qué se ve', 'what is shown')}</p><div class="pastillas se-past">${MED_TIEMPO.map(([k, es, en]) => `<button type="button" data-bmedt="${k}" aria-pressed="${S.ene.medT === k}">${t(es, en)}</button>`).join('')}</div>` : '';
      const NOTA_V = {
        tiempo: t('Por país: la extracción y la importación hacia arriba, el consumo aparente y la exportación hacia abajo, y la línea del comercio neto. Con varios países, un panel por país.', 'By country: extraction and imports upwards, apparent consumption and exports downwards, and the net trade line. With several countries, one panel each.'),
        sankey: t('De dónde viene y a dónde va la energía de un país en el año de la barra: de la extracción y la importación al consumo aparente, la exportación y los búnkeres. No se dibuja ninguna partida para cuadrar.', 'Where a country\'s energy comes from and goes to in the year on the bar: from extraction and imports to apparent consumption, exports and bunkers. No balancing item is drawn.'),
        mapa: t('Todos los países en el año de la barra. Pulsa uno para ver su balance.', 'Every country in the year on the bar. Click one to see its balance.'),
      };
      return flujos + `<p class="se-sub-paso se-sub-det">${t('combustible', 'fuel')}</p><div class="pastillas se-past">${COMB_BAL.map(([k, es, en]) => `<button type="button" data-bcomb="${k}" aria-pressed="${S.ene.comb === k}">${t(es, en)}</button>`).join('')}</div>${med}
        <p class="nota se-nota-paso">${NOTA_V[E.vista]} <button type="button" class="se-que" data-be-info="cuadrar">${t('¿por qué no cuadra?', 'why does it not balance?')}</button></p>`;
    }
    return flujos + `
      <p class="se-sub-paso se-sub-det"><span>${t('combustibles', 'fuels')}</span><span class="se-acc"><button type="button" data-enetodo="1">${t('los tres', 'all three')}</button><button type="button" data-enetodo="0">${t('ninguno', 'none')}</button></span></p><div class="se-comps se-capas">${COMB.map(([k, es, en]) => casilla(k, 'ene', t(es, en), sel.includes(k), [COLOR[`ene_${k}`]])).join('')}</div>
      ${totalFormado() ? `<div class="se-tot"><p class="se-tot-txt">${t('Los tres forman el total fósil que publica la base.', 'All three make up the fossil total published by the dataset.')}</p>
        <div class="pastillas se-past" role="group"><button type="button" data-tot="0" aria-pressed="${!S.ene.tot}">${t('combustibles apilados', 'stacked fuels')}</button><button type="button" data-tot="1" aria-pressed="${S.ene.tot}">${t('solo el total', 'total only')}</button></div></div>` : ''}
      <p class="nota se-nota-paso">${S.ene.tot && totalFormado() ? t('El total fósil lo publica la propia base. En los años en que algún combustible aún no tiene cifra en la base, es una cota mínima y así se marca: a trazos.', 'The fossil total is published by the dataset itself. In years when some fuel has no figure yet in the dataset it is a lower bound, and is flagged as such: dashed.')
        : (TOT_ENE.has(S.ene.flujo) ? t('En petajulios. Varios combustibles se apilan sin sumarlos en el visor; con los tres, la línea negra fina es el total fósil que publica la base.', 'In petajoules. Several fuels are stacked, never summed by the viewer; with all three, the thin black line is the fossil total published by the dataset.')
          : t('En petajulios. Varios combustibles se apilan sin sumarlos en el visor. La base no publica el total fósil de los búnkeres (el combustible que cargan barcos y aviones en ruta internacional): no hay línea de total.', 'In petajoules. Several fuels are stacked, never summed by the viewer. The dataset does not publish the fossil total of bunkers (fuel loaded by ships and aircraft on international routes): there is no total line.'))}</p>`;
  }
  const tm = E.tema;
  const NOTA_SOC = {
    pib: t('Dos series que publica la base: el PIB por habitante no es una división del visor. El toque «por habitante» de la escala hace lo mismo.', 'Two series published by the dataset: GDP per capita is not a division by the viewer. The «per capita» toggle in Scale does the same.'),
    idh: t('Marca varios índices para compararlos: un panel por país, con una línea por índice. El IDH (CHE) es un índice convencional, del tipo del PNUD, con los componentes de Prados de la Escosura. La esperanza de vida y los años de escolarización van de uno en uno.', 'Tick several indices to compare them: one panel per country, one line per index. The HDI (CHE) is a conventional, UNDP-style index with Prados de la Escosura\'s components. Life expectancy and years of schooling go one at a time.'),
    pob: t('Población de la base sellada del proyecto; es también la que divide las cifras por habitante.', 'Population from the project\'s sealed dataset; also the one dividing per capita figures.'),
  };
  const grupos = tm === 'idh' ? [[t('índice', 'index'), ['idh', 'idha', 'idh_pnud']], [t('componentes', 'components'), ['vida', 'escuela']]] : [[null, SOC[tm]]];
  return grupos.map(([g, ids]) => {
    const multi = tm === 'idh' && ids.includes('idh');
    return `${g ? `<p class="se-sub-paso se-sub-det">${g}</p>` : ''}<div class="se-comps se-capas${multi ? '' : ' se-radios'}">${ids.map((k) => (multi
      ? casilla(k, 'idhx', corto(k), IDX_IDH.includes(S.idh) && S.idhSel.includes(k), [COL_IDH[k]])
      : casilla(k, tm, corto(k), S[tm] === k, [], 'radio'))).join('')}</div>`;
  }).join('')
    + `<p class="nota se-nota-paso">${NOTA_SOC[tm]}</p>`;
}
function textoComp() {
  const c = componentesDe(E.v);
  if (!c) return { titulo: '', corto: '' };
  if (c.clase === 'ene') { const fl = FLU.find(([f]) => f === c.flujo); return { titulo: t(`combustibles apilados (${fl[1]})`, `stacked fuels (${fl[2]})`), corto: t('combustibles', 'fuels') }; }
  const T = { gas: t('gases apilados', 'stacked gases'), origen: t('fósiles y AFOLU apilados', 'fossil and AFOLU stacked'), detalle: t('capas apiladas', 'stacked layers'), ch4: t('sectores de CH4 apilados', 'stacked CH4 sectors'), n2o: t('sectores de N2O apilados', 'stacked N2O sectors'), extr: t('CO2 de lo extraído por combustible', 'extraction-based CO2 by fuel') };
  return { titulo: T[c.lista], corto: t('capas', 'layers') };
}
const ETQ_MODO = () => {
  const tc = textoComp();
  return { lineas: t('una línea por país', 'one line per country'), paises: t('países apilados', 'countries stacked'), componentes: tc.titulo, facetas_serie: t('facetas por país', 'facets by country'), facetas_comp: `${tc.titulo} · ${t('facetas por país', 'facets by country')}` };
};
const NOMBRE_ESC = () => ({ lineal: t('lineal', 'linear'), log: t('logarítmica', 'logarithmic'), indice: t('índice', 'index'), cuota: t('cuota %', 'share %') });
function pintarOpciones(focoBuscar) {
  const comp = componentesDe(E.v), m = modo(), esc = escala(), tiempo = E.vista === 'tiempo';
  const [y0, y1] = rangoV();
  const sel = paisesSel();
  const TEMA = TEMAS.find(([k]) => k === E.tema);
  const p0 = htmlIndicadores();
  let p1 = `<div class="se-buscar"><div class="an-buscar buscador"><input id="pb" type="search" placeholder="${t('añadir país…', 'add country…')}" autocomplete="off" aria-label="${t('Buscar país', 'Search country')}"></div><button type="button" class="boton se-vaciar" data-pre="_" ${E.p.length ? '' : 'disabled'} title="${t('Quitar todos los países elegidos', 'Remove every selected country')}">× ${t('vaciar', 'clear')}</button></div><div class="an-sug" id="ps"></div>
    <div class="chips">${E.p.length ? E.p.map((i) => `<span class="chip${i === 'MUNDO' && !MUNDO[E.v] ? ' se-chip-off' : ''}"><i style="background:${colP(i)}"></i>${nomP(i)}<button type="button" data-q="${i}" aria-label="${t('quitar', 'remove')}">×</button></span>`).join('') : `<span class="se-ninguno">${t('Ningún país elegido. Añade alguno con el buscador o un grupo.', 'No country selected. Add some with the search box or a group.')}</span>`}</div>
    <div class="preajustes">${PRE.map(([k], n) => `<button type="button" data-pre="${n}">${k}</button>`).join('')}<button type="button" data-top="1">${t(`10 mayores en ${anioTop()}`, `top 10 in ${anioTop()}`)}</button>${MUNDO[E.v] ? `<button type="button" data-m="1" ${E.p.includes('MUNDO') ? 'disabled' : ''}>+ ${t('mundo', 'world')}</button>` : ''}</div>
    <p class="nota se-nota-paso">${esBal() ? ({ tiempo: t('Un panel por país elegido.', 'One panel per selected country.'), sankey: t('El Sankey es de un país; con varios elegidos, se elige abajo.', 'The Sankey shows one country; with several selected, choose it below.'), mapa: t('El mapa enseña todos los países; pulsa uno para ver su Sankey.', 'The map shows every country; click one to see its Sankey.') }[E.vista]) : tiempo ? (MUNDO[E.v] ? t('El mundo es el total que publica el proyecto; solo existe para el CO2 fósil, el CO2 de usos del suelo y el N2O total.', 'World is the total published by the project; it exists only for fossil CO2, land-use CO2 and total N2O.') : '') : t('En el mapa, las bolas, el ranking y la tabla salen todos los países; pulsa uno para añadirlo a la selección.', 'Map, bubbles, ranking and table show every country; click one to add it.')}</p>`;
  if (esBal()) {
    const selB = paisesSel();
    if (E.vista === 'sankey') {
      p1 += selB.length > 1 ? `<label class="an-campo">${t('país del Sankey', 'Sankey country')}<select id="o-cpais">${selB.map((i) => `<option value="${i}" ${i === E.cpais ? 'selected' : ''}>${nombre(porIso.get(i))}</option>`).join('')}</select></label>`
        : selB.length === 1 ? `<p class="nota se-nota-paso">${t('Sankey de', 'Sankey of')} <b>${nombre(porIso.get(selB[0]))}</b></p>` : '';
    }
  } else if (tiempo && !esMultiIdh()) {
    if (!hayCapas()) {
      const ok = SUMABLE(E.v);
      p1 += `<div class="an-campo">${t('cómo se ven', 'how they are drawn')}<div class="pastillas se-past se-apilar"><button type="button" data-ap="no" aria-pressed="${m !== 'paises'}">${t('una línea por país', 'one line per country')}</button><button type="button" data-ap="paises" aria-pressed="${m === 'paises'}" ${ok ? '' : `disabled title="${t('Solo para cifras que se suman entre países (totales), no para medias, índices ni cifras por habitante.', 'Only for figures that add up across countries (totals), not averages, indices or per capita figures.')}"`}>${t('países apilados', 'countries stacked')}</button></div></div>`;
      if (m === 'paises') p1 += `<p class="nota se-nota-paso">${t('Áreas una sobre otra: la altura es la suma de los países elegidos (sin el mundo).', 'Areas on top of each other: the height is the sum of the selected countries (world excluded).')}</p>`;
    }
    const facOk = m !== 'paises';
    p1 += `<label class="an-fila se-fac${facOk ? '' : ' apagado'}"><input type="checkbox" id="o-fac" ${E.facetas && facOk ? 'checked' : ''} ${facOk ? '' : 'disabled'}><b>${t('facetas por país', 'facets by country')}</b></label>`;
    if (!facOk) p1 += `<p class="nota se-nota-paso se-nota-s">${t('No con países apilados: cada panel sería un solo país.', 'Not with stacked countries: each panel would hold a single country.')}</p>`;
    if (m === 'componentes') {
      p1 += sel.length > 1
        ? `<label class="an-campo">${t('país que se desglosa (o marca las facetas)', 'country broken down (or tick facets)')}<select id="o-cpais">${sel.map((i) => `<option value="${i}" ${i === E.cpais ? 'selected' : ''}>${nombre(porIso.get(i))}</option>`).join('')}</select></label>`
        : sel.length === 1 ? `<p class="nota se-nota-paso">${t('Se desglosa', 'Broken down')}: <b>${nombre(porIso.get(sel[0]))}</b></p>` : '';
    }
  }
  const r1 = (E.p.length ? (E.p.length <= 3 ? E.p.map((i) => (i === 'MUNDO' ? t('mundo', 'world') : nombre(porIso.get(i)))).join(', ') : t(`${E.p.length} elegidos`, `${E.p.length} selected`)) : t('ninguno', 'none'))
    + (tiempo && esFaceta(m) ? ` · ${t('facetas', 'facets')}` : tiempo && m === 'paises' ? ` · ${t('apilados', 'stacked')}` : '');
  const posibles = escalasPosibles(), NE = NOMBRE_ESC();
  const POR_QUE = { log: t('Solo con líneas (una por país o facetas de la variable).', 'Lines only.'), indice: t('Solo con líneas (una por país o facetas de la variable).', 'Lines only.'), cuota: t('Solo en vistas apiladas.', 'Stacked views only.') };
  let p3 = esBal() ? '' : `<div class="pastillas se-past se-esc">${ESCALAS.map((k) => `<button type="button" data-esc="${k}" aria-pressed="${esc === k}" ${posibles.includes(k) ? '' : `disabled title="${POR_QUE[k] || ''}"`}>${NE[k]}</button>`).join('')}</div>`;
  const EXPLICA = {
    lineal: t('Cifras tal como las publica el proyecto.', 'Figures as published by the project.'),
    log: t('Cada marca del eje multiplica la anterior; ayuda a comparar ritmos de crecimiento. Ceros y negativos quedan como hueco.', 'Each axis step multiplies; useful to compare growth rates. Zeros and negatives are left as gaps.'),
    indice: t('Cada serie ÷ su propia cifra del año base × 100. Sin cifra ese año, el país no se dibuja.', 'Each series ÷ its own base-year figure × 100. Countries without a figure that year are not drawn.'),
    cuota: m === 'paises' ? t('Cada país ÷ la suma de los países elegidos con cifra positiva ese año, en %.', 'Each country ÷ the sum of the selected countries with a positive figure that year, in %.')
      : comp?.denom ? t('Cada combustible ÷ el total fósil que publica la base ese año, en %.', 'Each fuel ÷ the fossil total published by the dataset that year, in %.')
        : t('Cada capa ÷ la suma de las capas positivas con cifra ese año, en %. Los negativos (sumideros) quedan fuera.', 'Each layer ÷ the sum of positive layers with a figure that year, in %. Negatives (sinks) are left out.'),
  };
  if (!esBal()) p3 += `<p class="nota se-nota-paso">${tiempo ? EXPLICA[esc] : t('La escala se elige en la vista «en el tiempo»; el mapa usa su propia escala de color.', 'Scale applies to the «over time» view; the map has its own colour scale.')}</p>`;
  if (tiempo && esc === 'indice') {
    const años = [...new Set([...d3.range(y0, y1 + 1).filter((y) => y % 5 === 0 || y === y0), E.base])].sort(d3.ascending);
    p3 += `<label class="an-campo se-base">${t('año base (= 100)', 'base year (= 100)')}<select id="o-base">${años.map((y) => `<option ${y === E.base ? 'selected' : ''}>${y}</option>`).join('')}</select></label>`;
  }
  const conPaneles = tiempo && ((!esBal() && (esFaceta(m) || (esMultiIdh() && paisesSel().length > 1))) || (esBal() && paisesSel().filter((i) => i !== 'MUNDO').length > 1));
  if (conPaneles) p3 += `<div class="an-campo se-ejes">${t('escala de cada panel', 'scale of each panel')}<div class="pastillas se-past"><button type="button" data-ejes="comun" aria-pressed="${E.ejes === 'comun'}">${t('común', 'shared')}</button><button type="button" data-ejes="propio" aria-pressed="${E.ejes === 'propio'}">${t('libre', 'free')}</button></div></div>`;
  const pcOn = esPib() ? E.v === 'pib_pc' : pc();
  const pcOk = esPib() || pcPosible();
  const porQuePC = esPib() ? '' : !PC_OK(E.v) ? t('Esta variable ya es una media, un índice o una población: no se divide.', 'This variable is already an average, an index or a population.')
    : modo() === 'paises' && tiempo ? t('No al apilar países: sumar cifras por habitante de países distintos no tiene sentido.', 'Not when stacking countries.')
      : escala() === 'cuota' ? t('No con cuotas: la cuota no depende de la población.', 'Not with shares.') : '';
  p3 += `<div class="se-toques">
      <label class="se-toque${pcOk ? '' : ' apagado'}"${porQuePC ? ` title="${porQuePC}"` : ''}><input type="checkbox" id="o-pc" ${pcOn ? 'checked' : ''} ${pcOk ? '' : 'disabled'}><span>${t('por habitante', 'per capita')}</span></label>
      <label class="se-toque"><input type="checkbox" id="o-marcar" ${E.marcar ? 'checked' : ''}><span>${t('señalar lo estimado', 'flag estimates')}</span></label></div>`;
  const n3 = [];
  if (esPib()) n3.push(t('El PIB por habitante es la serie que publica la base, no una división del visor.', 'GDP per capita is the series published by the dataset, not a division made by the viewer.'));
  else if (pcOn && esBal()) n3.push(t('Por habitante: cada flujo ÷ población del país el mismo año, en GJ por persona.', 'Per capita: each flow ÷ the country\'s population that year, in GJ per person.'));
  else if (pcOn) n3.push(t('Por habitante: cifra ÷ población sellada del proyecto, el mismo año.', 'Per capita: figure ÷ the project\'s sealed population, same year.') + (E.p.includes('MUNDO') && MUNDO[E.v] ? ' ' + t('El mundo no se dibuja por habitante.', 'World is not drawn per capita.') : ''));
  n3.push(esTotal(E.v) ? t('A trazos o rayado: cota mínima, algún combustible aún no tiene cifra en la base (se marca siempre).', 'Dashed or hatched: lower bound, some fuel has no figure yet in the dataset (always flagged).') : E.marcar ? t('Discontinuo, rayado o hueco: cifra estimada.', 'Dashed, hatched or hollow: estimated figure.')
    : t('Todas las cifras se dibujan igual; la ficha emergente y el CSV dicen cuáles son estimadas.', 'Every figure is drawn the same; the tooltip and the CSV say which are estimated.'));
  p3 += `<p class="nota se-nota-paso se-nota-s">${n3.join(' ')}</p>`;
  const r3 = [tiempo ? `${NE[esc]}${esc === 'indice' ? ` ${E.base}` : ''}` : null, pcOn ? t('por hab.', 'per cap.') : null, E.marcar ? t('estimado señalado', 'estimates flagged') : null].filter(Boolean).join(' · ') || t('lineal', 'linear');
  opcBoton.innerHTML = `<span>${t('Opciones', 'Options')}</span><small>${t('indicadores, países y escala', 'indicators, countries and scale')} · ${E.p.length}</small><i aria-hidden="true"></i>`;
  pasosEl.innerHTML = `<p class="se-opc-tit">${t('opciones', 'options')}</p>`
    + paso('ind', 1, `${t('Indicadores', 'Indicators')} <span class="se-paso-tema ${TEMA[5]}">${minus(t(TEMA[1], TEMA[2]))}</span>`, E.tema === 'pob' ? '' : resumenTema(E.tema), p0)
    + paso('paises', 2, t('Países y facetas', 'Countries and facets'), r1, p1)
    + paso('escala', 3, t('Escala', 'Scale'), r3, p3);
  const pb = pasosEl.querySelector('#pb'), ps = pasosEl.querySelector('#ps');
  pb.addEventListener('input', () => {
    const q = sinTildes(pb.value.trim());
    ps.innerHTML = q ? indice.filter((p) => sinTildes(p.es).includes(q) || sinTildes(p.en).includes(q) || p.iso3.toLowerCase() === q).slice(0, 8).map((p) => `<button type="button" data-a="${p.iso3}">${nombre(p)}</button>`).join('') : '';
  });
  pb.addEventListener('keydown', (e) => { if (e.key === 'Enter') ps.querySelector('button')?.click(); });
  if (focoBuscar) pb.focus();
}
function abrirPaso(k) {
  const s = opc.querySelector(`.se-paso[data-k="${k}"]`);
  if (s && s.dataset.abierto !== '1') { s.dataset.abierto = 1; s.querySelector('.se-paso-cab').setAttribute('aria-expanded', true); }
}
function elegirPaises(el) {
  if (el.dataset.pre === '_') { E.p = []; E.cpais = null; return true; }
  if (el.dataset.pre != null) { E.p = PRE[+el.dataset.pre][1].split(','); return true; }
  if (el.dataset.top != null) {
    const top = valoresAnio(sidTop(), anioTop()).sort((a, b) => b.v - a.v).slice(0, 10).map((x) => x.iso);
    if (top.length) { E.p = top; return true; }
  }
  return false;
}
function marcarEmi(k, lista, on) {
  const L = LISTAS[lista];
  const cur = listaEmi() === lista ? S.emi.sel.filter((x) => L.items.includes(x)) : [];
  if (L.totales.includes(k)) S.emi.sel = on ? [k] : [];
  else S.emi.sel = on ? [...cur, k] : cur.filter((x) => x !== k);
  if (!L.nativa) S.emi.grp = lista;
  S.emi.tot = false;
}
opc.addEventListener('click', async (e) => {
  const cab = e.target.closest('.se-paso-cab');
  if (cab) {
    const s = cab.parentElement, ab = s.dataset.abierto !== '1';
    s.dataset.abierto = ab ? 1 : 0; cab.setAttribute('aria-expanded', ab);
    const pl = LS.get('che-series-pasos', PASOS_DEF); pl[s.dataset.k] = ab; LS.set('che-series-pasos', pl);
    return;
  }
  const d = (sel) => { const x = e.target.closest(sel); return x && !x.disabled ? x : null; };
  let foco = false;
  if (d('[data-grp]')) { const g = d('[data-grp]').dataset.grp; if (g === S.emi.grp && listaEmi() === g) return; await cambiarSel(() => { S.emi.grp = g; S.emi.sel = [...LISTAS[g].items]; S.emi.tot = false; }); return; }
  if (d('[data-seltodo]')) {
    const b = d('[data-seltodo]'), on = b.dataset.seltodo === '1', cat = b.dataset.cat;
    await cambiarSel(() => {
      const L = LISTAS[S.emi.grp], ids = cat != null ? DETALLE[+cat].ids : L.items;
      const cur = listaEmi() === S.emi.grp ? S.emi.sel.filter((k) => L.items.includes(k)) : [];
      S.emi.sel = on ? [...new Set([...cur, ...ids])] : cur.filter((k) => !ids.includes(k));
      S.emi.tot = false;
    });
    return;
  }
  if (d('[data-enetodo]')) { const on = d('[data-enetodo]').dataset.enetodo === '1'; await cambiarSel(() => { S.ene.sel = on ? COMB.map(([c]) => c) : []; S.ene.tot = false; }); return; }
  if (d('[data-bcomb]')) { S.ene.comb = d('[data-bcomb]').dataset.bcomb; todo(); return; }
  if (d('[data-bmed]')) { S.ene.med = d('[data-bmed]').dataset.bmed; todo(); return; }
  if (d('[data-bmedt]')) { S.ene.medT = d('[data-bmedt]').dataset.bmedt; todo(); return; }
  if (d('[data-tot]')) { const on = d('[data-tot]').dataset.tot === '1'; await cambiarSel(() => { if (E.tema === 'ene') S.ene.tot = on; else S.emi.tot = on; }); return; }
  if (d('[data-flujo]')) { const f = d('[data-flujo]').dataset.flujo; await cambiarSel(() => { S.ene.flujo = f; }); return; }
  if (d('[data-a]')) { E.p = [...new Set([...E.p, d('[data-a]').dataset.a])]; foco = true; }
  else if (d('[data-q]')) E.p = E.p.filter((i) => i !== d('[data-q]').dataset.q);
  else if (d('[data-pre]') || d('[data-top]')) { if (!elegirPaises(d('[data-pre]') || d('[data-top]'))) return; }
  else if (d('[data-m]')) E.p = [...new Set([...E.p, 'MUNDO'])];
  else if (d('[data-ap]')) { E.apilar = d('[data-ap]').dataset.ap; E.vista = 'tiempo'; }
  else if (d('[data-esc]')) E.escala = d('[data-esc]').dataset.esc;
  else if (d('[data-ejes]')) { E.ejes = d('[data-ejes]').dataset.ejes; if (!esBal()) E.vista = 'tiempo'; }
  else if (d('#o-csv')) { descargarCSV(); return; }
  else return;
  todo(foco);
});
opc.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.dataset.k && el.dataset.l) {
    const k = el.dataset.k, l = el.dataset.l, on = el.checked;
    if (LISTAS[l]) await cambiarSel(() => marcarEmi(k, l, on));
    else if (l === 'ene') await cambiarSel(() => { S.ene.sel = on ? [...S.ene.sel.filter((x) => x !== 'total'), k] : S.ene.sel.filter((x) => x !== k); S.ene.tot = false; });
    else if (l === 'idhx') await cambiarSel(() => {
      const cur = IDX_IDH.includes(S.idh) ? S.idhSel : [];
      const nuevo = on ? [...new Set([...cur, k])] : cur.filter((x) => x !== k);
      S.idhSel = IDX_IDH.filter((x) => nuevo.includes(x));
      if (!S.idhSel.length) S.idhSel = [k];
      S.idh = S.idhSel[0];
    });
    else if (SOC[l]) await cambiarSel(() => { S[l] = k; if (l === 'pib') E.pc = k === 'pib_pc'; });
    return;
  }
  if (el.id === 'o-fac') { E.facetas = el.checked; E.facAuto = false; E.vista = 'tiempo'; }
  else if (el.id === 'o-cpais') E.cpais = el.value;
  else if (el.id === 'o-base') E.base = +el.value;
  else if (el.id === 'o-marcar') E.marcar = el.checked;
  else if (el.id === 'o-pc') {
    E.pc = el.checked;
    if (esPib()) { await cambiarSel(() => { S.pib = el.checked ? 'pib_pc' : 'pib_total'; }); return; }
  }
  else return;
  todo();
});
const anadir = (iso) => { if (!E.p.includes(iso)) { E.p.push(iso); todo(); } };

const reglaEl = document.getElementById('regla'), play = document.getElementById('play'), anioTxt = document.getElementById('anio-txt'), rangoTxt = document.getElementById('rango-txt');
const reglaIn = reglaEl.querySelector('.se-regla-in');
const ASA = { desde: reglaEl.querySelector('[data-asa="desde"]'), hasta: reglaEl.querySelector('[data-asa="hasta"]'), a: reglaEl.querySelector('[data-asa="a"]') };
ASA.desde.setAttribute('aria-label', t('Primer año que se ve', 'First year shown'));
ASA.hasta.setAttribute('aria-label', t('Último año que se ve', 'Last year shown'));
ASA.a.setAttribute('aria-label', t('Año', 'Year'));
play.setAttribute('aria-label', t('Reproducir', 'Play'));
const TRAMO_MIN = 2;
let timer = null;
const minA = () => (E.vista === 'tiempo' ? Math.min(E.desde + 1, E.hasta) : E.desde);
function ponerRegla() {
  const [y0, y1] = rangoV();
  E.desde = Math.max(y0, Math.min(E.desde ?? y0, y1 - TRAMO_MIN));
  E.hasta = Math.min(y1, Math.max(E.hasta ?? y1, E.desde + TRAMO_MIN));
  E.a = Math.max(minA(), Math.min(E.a ?? E.hasta, E.hasta));
  const pos = (y) => `${((y - y0) / Math.max(1, y1 - y0)) * 100}%`;
  reglaEl.style.setProperty('--d', pos(E.desde));
  reglaEl.style.setProperty('--h', pos(E.hasta));
  reglaEl.style.setProperty('--a', pos(E.a));
  ASA.desde.querySelector('span').textContent = E.desde;
  ASA.hasta.querySelector('span').textContent = E.hasta;
  const aria = (el, min, max, v, txt) => { el.setAttribute('aria-valuemin', min); el.setAttribute('aria-valuemax', max); el.setAttribute('aria-valuenow', v); el.setAttribute('aria-valuetext', txt || v); };
  aria(ASA.desde, y0, E.hasta - TRAMO_MIN, E.desde);
  aria(ASA.hasta, E.desde + TRAMO_MIN, y1, E.hasta);
  aria(ASA.a, minA(), E.hasta, E.a);
  anioTxt.textContent = E.a;
  const acotado = E.desde !== y0 || E.hasta !== y1;
  reglaEl.classList.toggle('acotada', acotado);
  rangoTxt.innerHTML = `<button type="button" class="se-todo" ${acotado ? '' : 'disabled'} title="${acotado ? t(`Volver a todo el periodo: ${y0}–${y1}`, `Back to the whole period: ${y0}–${y1}`) : t('Todo el periodo a la vista. Arrastra los topes ▮ para acotar el primer y el último año.', 'Whole period shown. Drag the ▮ stops to narrow the first and last year.')}">↺ ${y0}–${y1}</button>`;
  ASA.desde.title = t('Arrastra para elegir el primer año', 'Drag to choose the first year');
  ASA.hasta.title = t('Arrastra para elegir el último año', 'Drag to choose the last year');
}
function moverAsa(cual, y) {
  const [y0, y1] = rangoV(), antes = [E.desde, E.hasta, E.a];
  y = Math.round(y);
  if (cual === 'desde') {
    E.desde = Math.max(y0, Math.min(y, E.hasta - TRAMO_MIN));
    E.a = Math.max(E.a, minA());
  } else if (cual === 'hasta') {
    const alFinal = E.a >= E.hasta;
    E.hasta = Math.min(y1, Math.max(y, E.desde + TRAMO_MIN));
    E.a = alFinal ? E.hasta : Math.min(E.a, E.hasta);
  } else E.a = Math.max(minA(), Math.min(y, E.hasta));
  return antes[0] !== E.desde || antes[1] !== E.hasta || antes[2] !== E.a;
}
const anioDeX = (x) => { const r = reglaIn.getBoundingClientRect(), [y0, y1] = rangoV(); return y0 + Math.max(0, Math.min(1, (x - r.left) / Math.max(1, r.width))) * (y1 - y0); };
let pend = null;
function aplicarRegla(final) {
  ponerRegla();
  if (!pend) pend = requestAnimationFrame(() => { pend = null; dibujar(true); });
  if (final) { guardar(); cabecera(); pintarOpciones(); }
}
let arrastre = null;
reglaEl.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  parar(false);
  const asa = e.target.closest('[data-asa]');
  let cual = asa?.dataset.asa;
  if (!cual) {
    const y = anioDeX(e.clientX), r = reglaIn.getBoundingClientRect(), [y0, y1] = rangoV(), px = (yy) => r.left + ((yy - y0) / Math.max(1, y1 - y0)) * r.width;
    const cerca = e.pointerType === 'mouse' ? 7 : 22;
    cual = Math.abs(px(E.desde) - e.clientX) < cerca && y < E.a ? 'desde' : Math.abs(px(E.hasta) - e.clientX) < cerca && y > E.a ? 'hasta' : 'a';
    if (moverAsa(cual, y)) aplicarRegla(false);
  }
  arrastre = { cual, id: e.pointerId };
  reglaEl.setPointerCapture(e.pointerId);
  ASA[cual].focus({ preventScroll: true });
  reglaEl.classList.add('moviendo');
  e.preventDefault();
});
reglaEl.addEventListener('pointermove', (e) => {
  if (!arrastre || e.pointerId !== arrastre.id) return;
  if (moverAsa(arrastre.cual, anioDeX(e.clientX))) aplicarRegla(false);
});
const soltar = (e) => {
  if (!arrastre || e.pointerId !== arrastre.id) return;
  arrastre = null; reglaEl.classList.remove('moviendo');
  aplicarRegla(true);
};
reglaEl.addEventListener('pointerup', soltar);
reglaEl.addEventListener('pointercancel', soltar);
reglaEl.addEventListener('keydown', (e) => {
  const cual = e.target.closest('[data-asa]')?.dataset.asa; if (!cual) return;
  const [y0, y1] = rangoV(), v = cual === 'a' ? E.a : E[cual];
  const dy = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key];
  const y = dy != null ? v + dy : e.key === 'Home' ? y0 : e.key === 'End' ? y1 : null;
  if (y == null) return;
  e.preventDefault(); parar(false);
  if (moverAsa(cual, y)) aplicarRegla(true);
});
rangoTxt.addEventListener('click', (e) => {
  if (!e.target.closest('.se-todo')) return;
  const [y0, y1] = rangoV(), alFinal = E.a >= E.hasta;
  E.desde = y0; E.hasta = y1; if (alFinal) E.a = y1;
  aplicarRegla(true);
});
function correr() {
  if (E.a >= E.hasta) E.a = minA();
  play.textContent = '❚❚'; play.setAttribute('aria-label', t('Parar', 'Pause'));
  ponerRegla(); dibujar(true);
  timer = d3.interval(() => {
    E.a++;
    ponerRegla();
    dibujar(true);
    if (E.a >= E.hasta) parar();
  }, E.vista === 'tiempo' ? 60 : 160);
}
function parar(conGuardar = true) {
  if (timer) { timer.stop(); timer = null; if (conGuardar) { guardar(); pintarOpciones(); } }
  play.textContent = '▶'; play.setAttribute('aria-label', t('Reproducir', 'Play'));
}
play.addEventListener('click', () => (timer ? parar() : correr()));

const G = document.getElementById('grafico');
let CSV = [], NOTAS = [];
let ALTO = 400;
const vacio = (a, b, extra = '') => { G.style.height = ALTO + 'px'; G.innerHTML = `<div class="vacio-an se-vacio"><b>${a}</b><span>${b}</span>${extra}</div>`; };
const vacioPaises = () => vacio(t('Ningún país elegido', 'No country selected'), t('Añade países en ① con el buscador, o empieza con un grupo:', 'Add countries in ① with the search box, or start with a group:'),
  `<div class="se-vacio-bt">${PRE.map(([k], n) => `<button type="button" class="boton" data-pre="${n}">${k}</button>`).join('')}<button type="button" class="boton" data-top="1">${t(`10 mayores en ${anioTop()}`, `top 10 in ${anioTop()}`)}</button><button type="button" class="boton lleno" data-foco="1">${t('buscar un país', 'search a country')}</button></div>`);
G.addEventListener('click', (e) => {
  const b = e.target.closest('.se-vacio button'); if (!b) return;
  if (b.dataset.foco) { if (ESTRECHA.matches) abrirPanel(); abrirPaso('paises'); opc.querySelector('#pb')?.focus(); return; }
  if (elegirPaises(b)) todo();
});
let trama = 0;
function defsTrama(svg) {
  const id = 'se-tr' + (++trama);
  svg.append('defs').append('pattern').attr('id', id).attr('width', 5).attr('height', 5).attr('patternUnits', 'userSpaceOnUse')
    .attr('patternTransform', 'rotate(45)').append('rect').attr('width', 1.7).attr('height', 5).attr('fill', '#fff').attr('opacity', 0.9);
  return id;
}
function ticksLog(y, n) {
  const tk = y.ticks();
  if (tk.length <= n + 2) return tk;
  const pot = tk.filter((v) => Math.abs(Math.log10(v) - Math.round(Math.log10(v))) < 1e-9);
  if (pot.length >= 2) return pot.length > n + 2 ? pot.filter((v, i) => i % Math.ceil(pot.length / n) === 0) : pot;
  return tk.filter((v, i) => i % Math.ceil(tk.length / n) === 0);
}
function marco(cont, W, H, o) {
  const fe = FS.eje;
  const ny = Math.max(o.log ? 3 : 2, Math.min(8, Math.floor((H - fe * 3) / (fe * (o.compacto ? 2.9 : 4.2)))));
  let y;
  if (o.log) y = d3.scaleLog().domain(o.dom).nice();
  else if (o.pct) y = d3.scaleLinear().domain(o.dom);
  else {
    const [a, b] = o.dom;
    y = d3.scaleLinear().domain([a, b + (b - a || 1) * 0.04]).nice(ny);
    if (a < 0) y.domain([a - (y.domain()[1] - a) * 0.02, y.domain()[1]]);
  }
  const ty = o.log ? ticksLog(y, ny) : y.ticks(ny);
  const largo = d3.max(ty, (v) => anchoTexto(fmtEje(v, o.pct), fe)) || fe * 2;
  const wAnio = anchoTexto('0000', fe);
  const conUnidad = o.unidad && !o.compacto;
  const m = { t: Math.ceil(conUnidad ? fe * 1.25 + 8 : fe * 0.6 + 4), r: Math.ceil(Math.max(o.mr || 0, wAnio / 2 + 4)), b: Math.ceil(fe * 1.3 + 10), l: Math.ceil(Math.max(largo + 12, wAnio / 2 + 2)) };
  y.range([H - m.b, m.t]);
  const x = d3.scaleLinear().domain([o.x0, o.x1]).range([m.l, W - m.r]);
  const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('class', 'se-svg').attr('role', 'img');
  const iw = W - m.l - m.r;
  svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(ty).tickSize(-iw).tickFormat(''));
  ejeAnios(svg, x, H - m.b, fe);
  svg.append('g').attr('class', 'eje').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(ty).tickFormat((v) => fmtEje(v, o.pct)).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
  if (!o.log && y.domain()[0] < 0) svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', '#15181e').attr('stroke-width', 1);
  if (conUnidad) svg.append('text').attr('class', 'rotulo se-unidad').attr('x', 0).attr('y', Math.ceil(fe)).text(o.unidad);
  return { svg, x, y, m };
}
function marcaAnio(svg, x, y, m, H, xa, x1, compacto) {
  if (xa >= x1) return;
  svg.append('line').attr('x1', x(xa)).attr('x2', x(xa)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#ee5a24').attr('stroke-width', 1.2).attr('stroke-dasharray', '3 3');
  if (!compacto) svg.append('text').attr('x', x(xa) + 6).attr('y', m.t + FS.ley * 1.8).attr('class', 'se-marca-anio').text(xa);
}
function tramos(filas, x0, xa, ok) {
  const out = []; let cur = null;
  filas.forEach((f) => {
    if (f.y < x0 || f.y > xa || f.v == null || !ok(f.v)) { cur = null; return; }
    const d = esCota(f) ? 'parcial' : !E.marcar ? 'obs' : estF(f) ? 'est' : f.e === 'parcial' ? 'parcial' : 'obs';
    if (!cur || cur.d !== d) { const prev = cur && cur.pts[cur.pts.length - 1]; cur = { d, pts: prev ? [prev] : [] }; out.push(cur); }
    cur.pts.push([f.y, f.v, f]);
  });
  return out;
}
function dominioLineas(series, x0, x1, log) {
  let lo = Infinity, hi = -Infinity;
  series.forEach((s) => s.filas.forEach((f) => { if (f.y < x0 || f.y > x1 || f.v == null || (log && f.v <= 0)) return; lo = Math.min(lo, f.v); hi = Math.max(hi, f.v, f.alto ?? -Infinity); }));
  if (!isFinite(lo)) return null;
  if (log) return [lo, hi > lo ? hi : lo * 10];
  return [Math.min(0, lo), hi > 0 ? hi : lo < 0 ? 0 : 1];
}
function filaDe(s, y) { const f = s.filas[y - s.filas[0]?.y]; return f && f.y === y ? f : s.filas.find((q) => q.y === y); }
function etiquetasFin(svg, series, x, y, m, H, x0, lim, ok, wMax) {
  const lh = FS.ley * 1.18;
  const pts = series.map((s) => {
    for (let yy = lim; yy >= x0; yy--) { const f = filaDe(s, yy); if (f && f.v != null && ok(f.v)) return { s, px: x(yy), py: y(f.v), fin: yy }; }
    return null;
  }).filter(Boolean).sort((a, b) => a.py - b.py);
  if (!pts.length || pts.length * lh > H - m.t - m.b) return;
  pts.forEach((p, i) => { p.ly = Math.max(p.py, i ? pts[i - 1].ly + lh : m.t + lh / 2); });
  for (let i = pts.length - 1; i >= 0; i--) { const tope = i === pts.length - 1 ? H - m.b - lh / 2 : pts[i + 1].ly - lh; if (pts[i].ly > tope) pts[i].ly = tope; }
  const xl = x(lim) + 7;
  pts.forEach((p) => {
    if (Math.abs(p.ly - p.py) > 2 && xl - p.px < 40) svg.append('path').attr('d', `M${p.px + 2},${p.py}L${xl - 2},${p.ly}`).attr('stroke', p.s.color).attr('stroke-width', 1).attr('fill', 'none');
    svg.append('text').attr('class', 'se-fin').attr('x', xl).attr('y', p.ly).attr('dy', '0.35em').attr('fill', p.s.color).text(recorta(p.s.label, wMax - 9, FS.ley));
  });
}
function grafLineas(cont, o) {
  const { W, H, series, x0, x1, xa, log, ref100, unidad, compacto } = o;
  const dom = o.dom || dominioLineas(series, x0, x1, log);
  if (!dom) { cont.insertAdjacentHTML('beforeend', `<p class="nota se-sin">${t('Sin cifras en este periodo.', 'No figures in this period.')}</p>`); return; }
  const fin = o.fin && !compacto && W >= 560 && series.length <= 14;
  const wFin = fin ? Math.ceil(Math.min(W * 0.2, d3.max(series, (s) => anchoTexto(s.label, FS.ley, 'txt', 600)) + 16)) : 0;
  const { svg, x, y, m } = marco(cont, W, H, { x0, x1, dom, log, compacto, unidad, mr: wFin });
  const cif = series.map((s) => cifra(s.sid, s.iso, s.label));
  franjaAvisos(svg, x, H - m.b, avisosDe(cif, x0, x1), x0, x1);
  if (ref100) svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(100)).attr('y2', y(100)).attr('stroke', '#15181e').attr('stroke-width', 1).attr('stroke-dasharray', '2 3');
  const ok = log ? (v) => v > 0 : () => true;
  if (!ref100) bandaCota(svg, series.map((s) => [s.color, s.filas.filter((f) => f.y >= x0 && f.y <= Math.min(xa, x1) && ok(f.v))]), x, y);
  const lin = d3.line().x((d) => x(d[0])).y((d) => y(d[1]));
  const lim = Math.min(xa, x1);
  series.forEach((s) => {
    const ancho = s.mundo ? 1.8 : compacto ? 1.9 : 2.4;
    tramos(s.filas, x0, lim, ok).forEach((tr) => {
      if (tr.pts.length === 1) {
        svg.append('circle').attr('cx', x(tr.pts[0][0])).attr('cy', y(tr.pts[0][1])).attr('r', 2.6).attr('fill', tr.d !== 'obs' ? '#fff' : s.color).attr('stroke', s.color).attr('stroke-width', 1.4);
        return;
      }
      svg.append('path').attr('d', lin(tr.pts)).attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', ancho)
        .attr('stroke-dasharray', tr.d === 'est' ? '6 3.5' : tr.d === 'parcial' ? DASH_PARCIAL : null).attr('stroke-linejoin', 'round');
    });
  });
  if (fin) etiquetasFin(svg, series, x, y, m, H, x0, lim, ok, wFin);
  marcaAnio(svg, x, y, m, H, xa, x1, compacto);
  const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#15181e').attr('stroke-width', 1).style('display', 'none');
  const pts = svg.append('g');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', Math.max(0, W - m.l - m.r)).attr('height', Math.max(0, H - m.t - m.b)).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const yr = Math.max(x0, Math.min(lim, Math.round(x.invert(d3.pointer(ev)[0]))));
      regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
      pts.selectAll('*').remove();
      const hay = series.map((s) => ({ s, f: filaDe(s, yr) })).filter((d) => d.f && d.f.v != null && ok(d.f.v)).sort((a, b) => b.f.v - a.f.v);
      let h = `${hay.length > 6 ? '<i class="t-ancho" hidden></i>' : ''}<b>${yr}</b>`;
      hay.forEach(({ s, f }, k) => {
        pts.append('circle').attr('cx', x(yr)).attr('cy', y(f.v)).attr('r', 3.6).attr('fill', dibujaMarca(f) ? '#fff' : s.color).attr('stroke', s.color).attr('stroke-width', 2);
        if (k >= 12) return;
        h += `<div class="t-proc">${sq(s.color)}${s.label}: <b class="se-num">${fmt(f.v)}</b> ${ref100 ? '' : unidad || ''}${f.crudo != null ? ` <span style="opacity:.75">(${t('cifra', 'figure')}: ${fmt(f.crudo)} ${o.unidadCruda || ''})</span>` : ''}<br>${hay.length > 6 ? estadoBreve(f, s.sid, s.iso) : estadoHTML(f, s.sid, s.iso)}</div>`;
      });
      if (hay.length > 12) h += `<div class="t-proc" style="opacity:.75">+ ${hay.length - 12} ${t('más', 'more')}</div>`;
      if (!hay.length) h += `<div class="t-proc">${t('Sin cifra ese año', 'No figure that year')}</div>`;
      tip(h + tipAvisos(cif, yr), ev);
    })
    .on('mouseleave', () => { regla.style('display', 'none'); pts.selectAll('*').remove(); tip(null); });
}
function calcPila(capas, x0, x1, cuota, denom) {
  const años = d3.range(x0, x1 + 1);
  const res = capas.map(() => []), fuera = capas.map(() => new Map());
  let excl = 0;
  const info = años.map((y, j) => {
    const fs = capas.map((c) => { const f = filaDe(c, y); return f && f.v != null ? f : null; });
    const fd = denom && filaDe(denom, y);
    const pos = denom ? (fd && fd.v > 0 ? fd.v : 0) : d3.sum(fs, (f) => (f && f.v > 0 ? f.v : 0));
    let up = 0, dn = 0;
    fs.forEach((f, i) => {
      if (!f) { res[i].push(null); return; }
      if (cuota && f.v < 0) { res[i].push(null); fuera[i].set(j, f); excl++; return; }
      const w = cuota ? (pos > 0 ? (f.v / pos) * 100 : null) : f.v;
      if (w == null) { res[i].push(null); return; }
      if (w >= 0) { res[i].push([up, up + w, w, f]); up += w; } else { res[i].push([dn + w, dn, w, f]); dn += w; }
    });
    return { y, up, dn, con: fs.filter(Boolean).length, suma: d3.sum(fs, (f) => (f ? f.v : 0)) };
  });
  return { años, res, info, fuera, excl };
}
function dominioPila(pila, total, cuota) {
  if (cuota) return [0, 100];
  let lo = d3.min(pila.info, (d) => d.dn) ?? 0, hi = d3.max(pila.info, (d) => d.up) ?? 0;
  if (total) total.filas.forEach((f) => { if (f.v != null && f.y >= pila.años[0] && f.y <= pila.años[pila.años.length - 1]) { hi = Math.max(hi, f.v); lo = Math.min(lo, f.v); } });
  return hi > lo ? [Math.min(0, lo), hi] : null;
}
function grafPila(cont, o) {
  const { W, H, capas, x0, x1, xa, cuota, unidad, compacto, sinSuma, total } = o;
  const pila = o.pila || calcPila(capas, x0, x1, cuota);
  const dom = o.dom || dominioPila(pila, total, cuota);
  if (!dom) { cont.insertAdjacentHTML('beforeend', `<p class="nota se-sin">${t('Sin cifras en este periodo.', 'No figures in this period.')}</p>`); return; }
  const uEje = cuota ? (o.porPais ? t('% de la selección (países con cifra positiva)', '% of selection (countries with a positive figure)') : sinSuma ? t('% del total fósil que publica la base', '% of the fossil total published by the dataset') : t('% de la suma de las capas positivas', '% of the sum of positive layers')) : unidad;
  const { svg, x, y, m } = marco(cont, W, H, { x0, x1, dom, pct: cuota, compacto, unidad: uEje });
  const cif = capas.map((c) => cifra(c.sid, c.iso, c.label));
  franjaAvisos(svg, x, H - m.b, avisosDe(cif, x0, x1), x0, x1);
  const tr = defsTrama(svg);
  const lim = Math.min(xa, x1), n = lim - x0 + 1;
  const area = d3.area().x((d, j) => x(x0 + j)).y0((d) => y(d[0])).y1((d) => y(d[1]));
  pila.res.forEach((r, i) => {
    const vis = r.slice(0, n);
    svg.append('path').datum(vis).attr('fill', capas[i].color).attr('d', area.defined((d) => d != null)(vis));
    if (vis.some((d) => d && dibujaMarca(d[3]))) svg.append('path').attr('fill', `url(#${tr})`).attr('d', area.defined((d) => d != null && dibujaMarca(d[3]))(vis));
  });
  if (total && !cuota) {
    const tl = tramos(total.filas, x0, lim, () => true);
    const lin = d3.line().x((d) => x(d[0])).y((d) => y(d[1]));
    tl.forEach((s) => { if (s.pts.length > 1) svg.append('path').attr('d', lin(s.pts)).attr('fill', 'none').attr('stroke', '#15181e').attr('stroke-width', 1.3).attr('stroke-dasharray', s.d === 'est' ? '5 3' : s.d === 'parcial' ? DASH_PARCIAL : null); });
  }
  marcaAnio(svg, x, y, m, H, xa, x1, compacto);
  const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#15181e').style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', Math.max(0, W - m.l - m.r)).attr('height', Math.max(0, H - m.t - m.b)).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const yr = Math.max(x0, Math.min(lim, Math.round(x.invert(d3.pointer(ev)[0]))));
      regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
      const j = yr - x0, inf = pila.info[j];
      let h = `${capas.length > 7 ? '<i class="t-ancho" hidden></i>' : ''}<b>${yr}</b>${o.titulo ? ` · ${o.titulo}` : ''}`;
      if (!sinSuma && inf.con) h += `<br>${cuota ? t(`${inf.con} de ${capas.length} con cifra`, `${inf.con} of ${capas.length} with a figure`) : `${t('altura de la pila (suma de las capas con cifra)', 'stack height (sum of layers with a figure)')}: <b class="se-num">${fmt(inf.suma)}</b> ${unidad || ''}`}`;
      if (total) { const f = filaDe(total, yr); if (f && f.v != null) h += `<br>${total.label}: <b class="se-num">${fmt(f.v)}</b> ${(cuota ? o.unidadCruda : unidad) || ''}${esMarca(f) ? ` <span class="${f.e === 'parcial' ? 't-parcial' : 't-est'}">(${f.e === 'parcial' ? MARCA_TOT.larga : t('estimado', 'estimated')})</span>` : ''}`; }
      capas.map((c, i) => ({ c, i, d: pila.res[i][j] })).reverse().forEach(({ c, i, d }) => {
        const neg = pila.fuera[i].get(j);
        if (neg) { h += `<div class="t-proc" style="opacity:.8">${sq(c.color)}${c.label}: ${fmt(neg.v)} ${o.unidadCruda || ''} · ${t('negativa (sumidero): fuera de la cuota', 'negative (sink): left out of the share')}</div>`; return; }
        if (!d) { h += `<div class="t-proc" style="opacity:.7">${sq(c.color)}${c.label}: ${t('sin cifra', 'no figure')}</div>`; return; }
        h += `<div class="t-proc">${sq(c.color, esMarca(d[3]))}${c.label}: <b class="se-num">${cuota ? fmt(d[2], 1) + ' %' : fmt(d[3].v)}</b> ${cuota ? `<span style="opacity:.75">(${fmt(d[3].v)} ${o.unidadCruda || ''})</span>` : unidad || ''}<br>${capas.length > 7 ? estadoBreve(d[3], c.sid, c.iso) : estadoHTML(d[3], c.sid, c.iso)}</div>`;
      });
      tip(h, ev);
    })
    .on('mouseleave', () => { regla.style('display', 'none'); tip(null); });
}
function leyenda(items, extra = '') {
  const div = document.createElement('div');
  div.className = 'leyenda se-leyenda';
  div.innerHTML = items.map((it) => (it.grupo
    ? `<span class="se-ley-grupo"><em>${it.grupo}</em>${it.capas.map((k) => `<span>${sq(k.color)}${k.label}</span>`).join('')}</span>`
    : it.tipo === 'linea'
      ? `<span>${lineaLey(it.dash, 2.6, it.color)}${it.label}</span>`
      : `<span>${sq(it.color, it.trama)}${it.label}</span>`)).join('') + extra
    + NOTAS.map((n) => `<span class="se-ley-nota">${n}</span>`).join('');
  G.append(div);
  return div;
}
const lineaLey = (dash, w = 2.3, color = '#15181e') => `<svg class="se-ley-lin" viewBox="0 0 24 8" preserveAspectRatio="none" aria-hidden="true"><line x1="1" y1="4" x2="23" y2="4" stroke="${color}" stroke-width="${w}" stroke-dasharray="${dash || ''}"/></svg>`;
const LEY_EST_LIN = () => (!marcaV() ? '' : esTotal(E.v)
  ? `<span class="se-ley-est">${lineaLey()}${t('total completo', 'complete total')}</span><span class="se-ley-est">${lineaLey(DASH_PARCIAL)}${MARCA_TOT.larga}</span>`
  : `<span class="se-ley-est">${lineaLey()}${t('no estimada', 'not estimated')}</span><span class="se-ley-est">${lineaLey('6 3.5')}${t('estimada', 'estimated')}</span>`);
const LEY_EST_PILA = (total, rayado = listaActiva() === 'origen' ? t('rayado: calculada por CHE', 'hatched: calculated by CHE') : t('rayado: estimada', 'hatched: estimated')) => `${marcaV() ? `<span class="se-ley-est">${sq('#575d68', true)}${rayado}</span>` : ''}${total ? `<span class="se-ley-est">${lineaLey(null, 1.4)}${total}</span>${componentesDe(E.v)?.clase === 'ene' ? `<span class="se-ley-est">${lineaLey(DASH_PARCIAL, 1.4)}${MARCA_TOT.larga}</span>` : ''}` : ''}`;
function itemsLeyenda(orden) {
  const ln = listaActiva();
  const grupos = ln === 'origen' ? ORIGEN.map((o) => [t(o.es, o.en), o.capas.map(([id]) => id)]) : ln === 'detalle' ? DETALLE.map((g) => [t(g.es, g.en), g.ids]) : null;
  if (!grupos) return orden.map((k) => ({ color: k.color, label: k.label }));
  return grupos.map(([g, ids]) => {
    const cs = orden.filter((k) => ids.includes(k.id));
    return cs.length ? { grupo: g, capas: cs.map((k) => ({ color: k.color, label: ln === 'detalle' ? corto(k.id) : k.label })) } : null;
  }).filter(Boolean);
}

function aIndice(series) {
  const sinBase = [];
  const out = series.map((s) => {
    const fb = filaDe(s, E.base);
    if (!fb || fb.v == null || fb.v <= 0) { sinBase.push(s.label); return null; }
    return { ...s, filas: s.filas.map((f) => ({ ...f, crudo: f.v, v: f.v == null ? null : (f.v / fb.v) * 100 })) };
  }).filter(Boolean);
  if (sinBase.length) NOTAS.push(t(`Sin cifra positiva en ${E.base}, no se puede indexar: ${sinBase.join(', ')}.`, `No positive figure in ${E.base}, cannot be indexed: ${sinBase.join(', ')}.`));
  return out;
}
const NOTA_NEG = (porPais) => (porPais
  ? t('En la cuota no entran los países con cifra negativa ese año (sumideros): el porcentaje es sobre los positivos dibujados.', 'Countries with a negative figure that year (sinks) are left out of the share: the percentage is over the positive ones drawn.')
  : t('En la cuota no entran las cifras negativas (sumideros de usos del suelo): el porcentaje es sobre las capas positivas dibujadas.', 'Negative figures (land-use sinks) are left out of the share: the percentage is over the positive layers drawn.'));
function rejillaFacetas(n, W, H, GAP, hMin, wMin) {
  let best = null;
  for (let c = 1; c <= n; c++) {
    const r = Math.ceil(n / c), w = (W - (c - 1) * GAP) / c, h = (H - (r - 1) * GAP) / r;
    if (w < wMin && c > 1) break;
    const score = Math.abs(Math.log(w / h / 1.7)) + (h < hMin ? 6 + (hMin - h) / 20 : 0) + (r * c - n) * 0.12;
    if (!best || score < best.score) best = { c, r, w, h, score };
  }
  best.h = Math.max(best.h, hMin);
  return best;
}

function vistaTiempo(alto) {
  const m = modo(), esc = escala(), [vy0, vy1] = rangoV();
  const x0 = E.desde, x1 = E.hasta, xa = Math.max(E.a, x0 + 1);
  const u = unidad(E.v), W = G.clientWidth;
  G.innerHTML = '';
  G.style.height = alto + 'px';
  if (!E.p.length) return vacioPaises();
  const conAviso = (filas, sid, iso) => filas.map((r) => { const a = avisoCSV([cifra(sid, iso)], r.anio), q = { ...r, [DE]: [{ cols: ['valor', 'cifra'], sids: [sid], iso, anios: [r.anio] }, ...(esc === 'indice' ? [{ cols: ['valor'], sids: [sid], iso, anios: [E.base] }] : [])] }; return a ? { ...q, aviso: a } : q; });
  const conCuota = (r, v, capas, iso) => ({ ...r, cuota_pct: v ?? null, [DE]: [...r[DE], { cols: ['cuota_pct'], sids: capas.map((k) => k.sid), iso, anios: [r.anio] }] });
  const csvFilas = (pais, comp, filas, extra = {}) => filas.filter((f) => f.v != null && f.y >= x0 && f.y <= Math.min(xa, x1)).map((f) => ({ pais, ...(comp ? { componente: comp } : {}), anio: f.y, valor: f.v, unidad: esc === 'indice' ? t(`índice ${E.base} = 100`, `index ${E.base} = 100`) : u, ...(f.crudo != null ? { cifra: f.crudo, unidad_cifra: u } : {}), ...(f.tot ? { total_parcial: f.e === 'parcial' ? t('sí', 'yes') : 'no' } : { estimado: esEst(f) ? t('sí', 'yes') : 'no' }), ...(claseTxt(f) ? { procedencia: claseTxt(f) } : {}), ...(f.blq ? { clase_bloque: f.e, pct_estimado_che: f.pe ?? null } : {}), ...extra }));
  if (esMultiIdh()) {
    const isos = paisesSel().filter((i) => i !== 'MUNDO');
    if (!isos.length) return vacioPaises();
    const log = esc === 'log';
    const porPais = isos.map((iso) => ({ iso, series: S.idhSel.map((k) => ({ id: `${iso}_${k}`, iso, sid: k, label: corto(k), color: COL_IDH[k], filas: filasPanel(k, iso, vy0, vy1) })) }));
    CSV = porPais.flatMap((pp) => pp.series.flatMap((sr) => csvFilas(nomP(pp.iso), etq(sr.sid), sr.filas)));
    if (!CSV.length) return vacio(t('Sin cifras para estos países', 'No figures for these countries'), t('Prueba otros países u otro periodo.', 'Try other countries or another period.'));
    const leyIdx = S.idhSel.map((k) => ({ tipo: 'cuad', color: COL_IDH[k], label: corto(k) }));
    if (porPais.length === 1) {
      const ley = leyenda(leyIdx, `<span class="se-ley-u">${nomP(isos[0])}</span>` + LEY_EST_LIN());
      grafLineas(G, { W, H: alto - ley.offsetHeight - 6, series: porPais[0].series, x0, x1, xa, log, unidad: u, unidadCruda: u, fin: true });
      return;
    }
    const ley = leyenda(leyIdx, `<span class="se-ley-u">${E.ejes === 'comun' ? t('misma escala en todos los paneles', 'same scale in every panel') : t('cada panel con su escala', 'each panel with its own scale')}</span>` + LEY_EST_LIN());
    const dom = E.ejes === 'comun' ? dominioLineas(porPais.flatMap((pp) => pp.series), x0, x1, log) : null;
    facetas(porPais.length, alto - ley.offsetHeight - 6, W, (k, cel, w, h) => {
      const pp = porPais[k];
      cel.querySelector('h4').innerHTML = `${sq(colP(pp.iso))}${nomP(pp.iso)}`;
      grafLineas(cel.querySelector('.se-fac-g'), { W: w, H: h, series: pp.series, x0, x1, xa, log, unidad: u, unidadCruda: u, compacto: true, dom });
    });
    return;
  }
  if (m === 'lineas' || m === 'facetas_serie') {
    const isos = paisesVar();
    if (E.p.includes('MUNDO') && MUNDO[E.v] && pc()) NOTAS.push(t('El mundo no se dibuja por habitante: el proyecto no publica una población mundial.', 'World is not drawn per capita: the project publishes no world population.'));
    if (!isos.length) return vacio(t('El mundo no tiene cifra para esta variable', 'World has no figure for this variable'), t('El proyecto solo publica el total mundial del CO2 fósil, el CO2 de usos del suelo y el N2O total. Añade países en ①.', 'The project only publishes world totals for fossil CO2, land-use CO2 and total N2O. Add countries in ①.'));
    let series = isos.map((iso) => ({ id: iso, iso, sid: E.v, label: nomP(iso), color: colP(iso), mundo: iso === 'MUNDO', filas: iso === 'MUNDO' ? filasPanel(E.v, iso, vy0, vy1) : filasSerie(E.v, iso, vy0, vy1) }));
    if (esc === 'indice') series = aIndice(series);
    const sinCifra = series.filter((s) => !s.filas.some((f) => f.v != null && f.y >= x0 && f.y <= x1)).map((s) => s.label);
    if (sinCifra.length) NOTAS.push(t(`Sin cifras en el periodo: ${sinCifra.join(', ')}.`, `No figures in the period: ${sinCifra.join(', ')}.`));
    CSV = series.flatMap((s) => conAviso(csvFilas(s.label, null, s.filas), s.sid, s.iso));
    if (!CSV.length) return vacio(t('Sin cifras para estos países', 'No figures for these countries'), t('Prueba otros países, otra variable u otro periodo.', 'Try other countries, another variable or period.'));
    const log = esc === 'log', ref100 = esc === 'indice', uEje = ref100 ? t(`índice (${E.base} = 100)`, `index (${E.base} = 100)`) : u;
    if (m === 'lineas') {
      const ley = leyenda(series.map((s) => ({ tipo: 'cuad', color: s.color, label: s.label })), LEY_EST_LIN());
      grafLineas(G, { W, H: alto - ley.offsetHeight - 6, series, x0, x1, xa, log, ref100, unidad: uEje, unidadCruda: u, fin: true });
      return;
    }
    const ley = leyenda([], `<span class="se-ley-u">${uEje}${E.ejes === 'comun' ? ' · ' + t('misma escala en todos los paneles', 'same scale in every panel') : ' · ' + t('cada panel con su escala', 'each panel with its own scale')}</span>` + LEY_EST_LIN());
    const dom = E.ejes === 'comun' ? dominioLineas(series, x0, x1, log) : null;
    facetas(series.length, alto - ley.offsetHeight - 6, W, (k, cel, w, h) => {
      const s = series[k];
      cel.querySelector('h4').innerHTML = `${sq(s.color)}${s.label}`;
      grafLineas(cel.querySelector('.se-fac-g'), { W: w, H: h, series: [s], x0, x1, xa, log, ref100, unidad: uEje, unidadCruda: u, compacto: true, dom });
    });
    return;
  }
  if (m === 'paises') {
    const isos = paisesSel();
    if (E.p.includes('MUNDO')) NOTAS.push(t('El mundo no se apila con los países (se contaría dos veces).', 'World is not stacked with countries (double counting).'));
    if (!isos.length) return vacio(t('Con países apilados, el mundo no cuenta', 'With stacked countries, world does not count'), t('Añade países en ①.', 'Add countries in ①.'));
    const capas = isos.map((iso) => ({ id: iso, iso, sid: E.v, label: nomP(iso), color: colP(iso), filas: filasSerie(E.v, iso, vy0, vy1) }));
    const cuota = esc === 'cuota';
    const pila = calcPila(capas, x0, x1, cuota);
    if (cuota && pila.excl) NOTAS.push(NOTA_NEG(true));
    CSV = capas.flatMap((c, i) => conAviso(csvFilas(c.label, null, c.filas, {}), c.sid, c.iso).map((r) => (cuota ? { ...conCuota(r, pila.res[i][r.anio - x0]?.[2], capas, isos), ...(pila.fuera[i].has(r.anio - x0) ? { fuera_de_cuota: t('sí: negativa', 'yes: negative') } : {}) } : r)));
    if (!CSV.length) return vacio(t('Sin cifras para estos países', 'No figures for these countries'), '');
    const ley = leyenda(capas.map((c) => ({ color: c.color, label: c.label })), LEY_EST_PILA(false, esTotal(E.v) ? `${t('rayado', 'hatched')}: ${MARCA_TOT.larga}` : undefined));
    grafPila(G, { W, H: alto - ley.offsetHeight - 6, capas, pila, x0, x1, xa, cuota, unidad: u, unidadCruda: u, porPais: true });
    return;
  }
  const c = componentesDe(E.v), cuota = esc === 'cuota';
  if (!c.ids.length) return vacio(t('Ningún indicador marcado', 'No indicator ticked'), t('Marca al menos una capa o un total en ①, a la derecha.', 'Tick at least one layer or a total in ①, on the right.'));
  const isos = m === 'componentes' ? (E.cpais ? [E.cpais] : []) : E.p;
  if (!isos.length) return vacio(t('El mundo no se publica por componentes', 'World is not published by component'), t('Añade países en ①.', 'Add countries in ①.'));
  const datos = isos.map((iso) => {
    if (iso === 'MUNDO') return { iso, label: nomP(iso), aviso: t('El total mundial del proyecto no se publica por componentes.', 'The project world total is not published by component.') };
    const capas = capasComponentes(iso, vy0, vy1);
    if (!capas.length) return { iso, label: nomP(iso), aviso: c.ids.some(esFichaCo2e) && !tieneCo2e(iso) ? t('Sin desglose por sectores en CO2e para este país.', 'No CO2e sector breakdown for this country.') : t('Sin cifras de las capas marcadas.', 'No figures for the ticked layers.') };
    const total = totalPublicado(iso, vy0, vy1);
    return { iso, label: nomP(iso), capas, total, pila: calcPila(capas, x0, x1, cuota, c.denom ? denomPublicado(iso, vy0, vy1) : null) };
  });
  if (cuota && datos.some((d) => d.pila?.excl)) NOTAS.push(NOTA_NEG(false));
  const uBq = c.ids.some((id) => id.startsWith('co2_')) && c.unidad === 'Mt CO2e' ? ` · ${t('CO2: 1 t = 1 t CO2e', 'CO2: 1 t = 1 t CO2e')}` : '';
  const familiaDe = (id) => (FAMILIA[id] && c.lista === 'origen' ? t(FAMILIA[id].es, FAMILIA[id].en) : null);
  CSV = datos.filter((d) => d.capas).flatMap((d) => [...d.capas.flatMap((k, i) => conAviso(csvFilas(d.label, k.label, k.filas, { serie_base: k.id, ...(familiaDe(k.id) ? { familia: familiaDe(k.id) } : {}) }), k.sid, d.iso).map((r) => (cuota ? { ...conCuota(r, d.pila.res[i][r.anio - x0]?.[2], d.capas, d.iso), ...(d.pila.fuera[i].has(r.anio - x0) ? { fuera_de_cuota: t('sí: negativa', 'yes: negative') } : {}) } : r))), ...(d.total ? conAviso(csvFilas(d.label, d.total.label, d.total.filas), c.total, d.iso) : [])]);
  const vistos = new Map();
  datos.forEach((d) => d.capas?.forEach((k) => vistos.set(k.id, k)));
  const orden = c.ids.filter((id) => vistos.has(id)).map((id) => vistos.get(id));
  const conTotal = !cuota && (datos.find((d) => d.total)?.total.label || false);
  if (m === 'componentes') {
    const d = datos[0];
    if (!d.capas) return vacio(d.label, d.aviso);
    const ley = leyenda(itemsLeyenda(orden), `<span class="se-ley-u">${d.label} · ${cuota ? t('% del país', '% of the country') : u}${uBq}</span>` + LEY_EST_PILA(conTotal));
    grafPila(G, { W, H: alto - ley.offsetHeight - 6, capas: d.capas, pila: d.pila, total: d.total, x0, x1, xa, cuota, unidad: u, unidadCruda: u, sinSuma: c.sinSuma, titulo: d.label });
    return;
  }
  const ley = leyenda(itemsLeyenda(orden), `<span class="se-ley-u">${cuota ? t('% de cada país', '% of each country') : u}${E.ejes === 'comun' ? ' · ' + t('mismo eje', 'same axis') : ' · ' + t('eje propio', 'own axis')}${uBq}</span>` + LEY_EST_PILA(conTotal));
  let dom = null;
  if (E.ejes === 'comun') {
    const doms = datos.filter((d) => d.pila).map((d) => dominioPila(d.pila, d.total, cuota)).filter(Boolean);
    if (doms.length) dom = [d3.min(doms, (q) => q[0]), d3.max(doms, (q) => q[1])];
  }
  facetas(datos.length, alto - ley.offsetHeight - 6, W, (k, cel, w, h) => {
    const d = datos[k];
    cel.querySelector('h4').innerHTML = d.iso === 'MUNDO' ? d.label : `${sq(colP(d.iso))}${d.label}`;
    if (!d.capas) { cel.querySelector('.se-fac-g').innerHTML = `<p class="nota se-sin">${d.aviso}</p>`; return; }
    grafPila(cel.querySelector('.se-fac-g'), { W: w, H: h, capas: d.capas, pila: d.pila, total: d.total, x0, x1, xa, cuota, unidad: u, unidadCruda: u, sinSuma: c.sinSuma, compacto: true, dom, titulo: d.label });
  });
}
function facetas(n, Hdisp, W, pintar) {
  const GAP = Math.round(Math.max(10, FS.eje * 0.7));
  const hMin = Math.round(FS.eje * 7 + 56), wMin = Math.round(FS.eje * 13 + 60);
  const g = rejillaFacetas(n, W, Hdisp, GAP, hMin, wMin);
  const caja = document.createElement('div');
  caja.className = 'se-facetas';
  caja.style.gridTemplateColumns = `repeat(${g.c}, minmax(0, 1fr))`;
  caja.style.gap = GAP + 'px';
  G.append(caja);
  if (g.r * (g.h + GAP) - GAP > Hdisp + 2) G.style.height = '';
  for (let k = 0; k < n; k++) {
    const cel = document.createElement('div');
    cel.className = 'se-faceta';
    cel.innerHTML = '<h4></h4><div class="se-fac-g"></div>';
    cel.style.height = Math.floor(g.h) + 'px';
    caja.append(cel);
    const cab = cel.querySelector('h4').offsetHeight;
    pintar(k, cel, Math.floor(cel.clientWidth - 8), Math.floor(g.h - cab - 6));
  }
}

function valoresAnio(sid = E.v, y = E.a) {
  return indice.map((p) => { const [v, e] = valor(sid, p.iso3, y); return { p, iso: p.iso3, v, e }; }).filter((d) => d.v != null);
}
let GEO = null;
function vistaMapa(forma, alto) {
  const bolas = forma !== 'coropletas', carto = forma === 'cartograma';
  const { fc } = GEO;
  const datos = valoresAnio(), porI = new Map(datos.map((d) => [d.iso, d]));
  const u = unidad(E.v);
  CSV = datos.map((d) => ({ pais: d.p.es, iso3: d.iso, anio: E.a, valor: d.v, unidad: u, [colMarca()]: d.e ? t('sí', 'yes') : 'no', ...avCol(d.iso, E.a) }));
  G.innerHTML = '';
  G.style.height = alto + 'px';
  const fl = FS.ley, W = Math.max(300, G.clientWidth), estrecho = W < 660 + fl * 20;
  const partir = estrecho && W < 440 && SUMABLE(E.v) && !pc();
  const hLey = Math.ceil(estrecho ? fl * (partir ? 6.4 : 5) : fl * 3);
  const H = estrecho ? Math.min(alto, Math.round((W - 4) / 2.05) + hLey + 30) : alto, Hm = H - hLey;
  G.style.height = H + 'px';
  const proj = d3.geoEqualEarth().fitExtent([[2, 2], [W - 2, Hm - 2]], { type: 'Sphere' }), path = d3.geoPath(proj);
  const svg = d3.select(G).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('class', 'se-svg');
  const tr = defsTrama(svg);
  svg.append('path').attr('d', path({ type: 'Sphere' })).attr('fill', '#d6e7f8').attr('stroke', '#15181e').attr('stroke-width', 1.5);
  const pos = datos.map((d) => d.v).filter((v) => v > 0).sort(d3.ascending);
  const hayNeg = datos.some((d) => d.v < 0);
  const extensiva = SUMABLE(E.v) && !pc();
  const interp = d3.interpolateRgb('#fbe6da', '#9e2f0e');
  const esc = extensiva && pos.length
    ? d3.scaleSequentialLog([Math.max(d3.quantile(pos, 0.03) || pos[0], 1e-9), d3.max(pos)], interp).clamp(true)
    : d3.scaleSequential(d3.extent(datos, (d) => d.v).map((v, i) => v ?? i), interp);
  const textoTip = (d, f) => `<b>${d ? nombre(d.p) : f?.properties?.name || ''}</b> · ${E.a}<br>${d ? `<b class="se-num">${fmt(d.v)}</b> ${u}<br>${tipEstado(d)}` : t('sin cifra', 'no figure')}${tipAvisos([cifra(E.v, d?.iso || f?.iso3)], E.a)}`;
  svg.append('g').selectAll('path').data(GEO.fc.features).join('path').attr('class', 'mapa-pais').attr('d', path)
    .attr('fill', (f) => { if (bolas) return '#f3efe7'; const d = porI.get(f.iso3); if (!d) return '#ece8df'; return d.v > 0 || !extensiva ? esc(d.v) : '#8fb8e3'; })
    .on('mousemove', (ev, f) => tip(textoTip(porI.get(f.iso3), f), ev)).on('mouseleave', () => tip(null))
    .on('click', (ev, f) => f.iso3 && porIso.has(f.iso3) && anadir(f.iso3));
  const lg = svg.append('g').attr('transform', `translate(10,${Hm + 8})`);
  const cs = Math.round(fl * 1.15), ch = Math.round(fl * 0.85), fila = Math.round(fl * 1.35);
  const rot = (g, x, y, txt) => g.append('text').attr('class', 'rotulo se-rot').attr('x', x).attr('y', y).attr('dy', '0.8em').text(txt);
  if (!bolas) {
    if (marcaV()) svg.append('g').selectAll('path').data(fc.features.filter((f) => porI.get(f.iso3)?.e)).join('path').attr('d', path).attr('fill', `url(#${tr})`).attr('pointer-events', 'none');
    const gid = 'se-gr' + (++trama);
    const grad = svg.append('defs').append('linearGradient').attr('id', gid);
    d3.range(0, 1.01, 0.1).forEach((k) => grad.append('stop').attr('offset', k).attr('stop-color', interp(k)));
    const wg = Math.round(fl * 13);
    lg.append('rect').attr('width', wg).attr('height', ch).attr('fill', `url(#${gid})`).attr('stroke', '#15181e');
    const dom = esc.domain();
    const sufLog = t('color en escala logarítmica', 'log colour scale');
    const txt1 = `${fmtEje(dom[0])} – ${fmtEje(dom[dom.length - 1])} ${u}${extensiva && !partir ? ' · ' + sufLog : ''}`;
    rot(lg, 0, ch + 3, txt1);
    if (partir) rot(lg, 0, ch + 3 + fila, sufLog);
    const x2 = Math.max(wg, anchoTexto(txt1, fl, 'txt', 500)) + fl * 2;
    const g2 = lg.append('g').attr('transform', estrecho ? `translate(0,${ch + 3 + fila * (partir ? 2 : 1)})` : `translate(${Math.round(x2)},0)`);
    let x3 = 0;
    if (marcaV()) {
      g2.append('rect').attr('width', cs).attr('height', ch).attr('fill', '#9e2f0e').attr('stroke', '#15181e');
      g2.append('rect').attr('width', cs).attr('height', ch).attr('fill', `url(#${tr})`);
      const t1 = `${t('rayado', 'hatched')}: ${marcaLey()}`;
      rot(g2, cs + 5, -fl * 0.12, t1);
      x3 = cs + 5 + anchoTexto(t1, fl, 'txt', 500) + fl * 1.5;
    }
    g2.append('rect').attr('x', x3).attr('width', cs).attr('height', ch).attr('fill', '#ece8df').attr('stroke', '#15181e');
    const t2 = t('sin cifra', 'no figure');
    rot(g2, x3 + cs + 5, -fl * 0.12, t2);
    if (hayNeg && extensiva) {
      const x4 = x3 + cs + 5 + anchoTexto(t2, fl, 'txt', 500) + fl * 1.5;
      g2.append('rect').attr('x', x4).attr('width', cs).attr('height', ch).attr('fill', '#8fb8e3').attr('stroke', '#15181e');
      rot(g2, x4 + cs + 5, -fl * 0.12, t('negativa (sumidero)', 'negative (sink)'));
    }
  } else {
    const cen = new Map(fc.features.filter((f) => f.iso3).map((f) => [f.iso3, proj(d3.geoCentroid(f))]));
    const r = d3.scaleSqrt().domain([0, d3.max(datos, (d) => Math.abs(d.v)) || 1]).range([0, Math.min(W, Hm * 1.9) / (carto ? 15 : 22)]);
    if (carto) {
      svg.selectAll('.mapa-pais').attr('opacity', 0.35);
      const nodos = datos.filter((d) => cen.get(d.iso)).map((d) => ({ d, x: cen.get(d.iso)[0], y: cen.get(d.iso)[1], x0: cen.get(d.iso)[0], y0: cen.get(d.iso)[1], r: Math.max(1.2, r(Math.abs(d.v))) }));
      const sim = d3.forceSimulation(nodos).force('x', d3.forceX((n) => n.x0).strength(0.12)).force('y', d3.forceY((n) => n.y0).strength(0.12))
        .force('c', d3.forceCollide((n) => n.r + 0.8).iterations(3)).stop();
      for (let k = 0; k < 160; k++) sim.tick();
      nodos.forEach((n) => { n.x = Math.max(n.r, Math.min(W - n.r, n.x)); n.y = Math.max(n.r, Math.min(Hm - n.r, n.y)); cen.set(n.d.iso, [n.x, n.y]); });
    }
    svg.append('g').selectAll('circle').data(datos.filter((d) => cen.get(d.iso)).sort((a, b) => Math.abs(b.v) - Math.abs(a.v))).join('circle').attr('class', 'bola')
      .attr('cx', (d) => cen.get(d.iso)[0]).attr('cy', (d) => cen.get(d.iso)[1]).attr('r', (d) => r(Math.abs(d.v)))
      .attr('fill', (d) => (d.e && marcaV() ? '#fff' : d.v < 0 ? '#4b92dc' : '#ee5a24')).attr('fill-opacity', (d) => (d.e && marcaV() ? 0.92 : 0.74))
      .attr('stroke', (d) => (d.v < 0 ? '#2d6ab0' : '#c4421a')).attr('stroke-width', (d) => (E.p.includes(d.iso) ? 2.6 : 1.2))
      .on('mousemove', (ev, d) => tip(textoTip(d), ev)).on('mouseleave', () => tip(null)).on('click', (ev, d) => anadir(d.iso));
    if (carto) svg.append('g').attr('pointer-events', 'none').selectAll('text').data(datos.filter((d) => cen.get(d.iso) && r(Math.abs(d.v)) > fl * 1.15)).join('text')
      .attr('class', 'rotulo se-rot').attr('x', (d) => cen.get(d.iso)[0]).attr('y', (d) => cen.get(d.iso)[1]).attr('dy', '0.35em').attr('text-anchor', 'middle').style('font-size', `${Math.round(fl * 0.8)}px`).text((d) => d.iso);
    const l1 = carto ? t('Cartograma: área del círculo proporcional a la cifra; cada círculo se aparta de su sitio lo justo para no tapar a otros.', 'Cartogram: circle area proportional to the figure; each circle moves just enough not to cover others.') : marcaV() ? `${t('Área de la bola proporcional a la cifra. Bola blanca', 'Bubble area proportional to the figure. White')}: ${marcaLey()}.` : t('Área de la bola proporcional a la cifra.', 'Bubble area proportional to the figure.');
    const l2 = t('Azul: negativa (sumidero). Borde grueso: país elegido.', 'Blue: negative (sink). Thick border: selected country.');
    if (estrecho) { rot(lg, 0, 0, l1); rot(lg, 0, fila, l2); } else rot(lg, 0, 0, `${l1} ${l2}`);
  }
  const conAv = fc.features.filter((f) => f.iso3 && porI.has(f.iso3) && avisosDe([cifra(E.v, f.iso3)], E.a, E.a).some((v) => !v.suma && !v.parcial));
  if (conAv.length) marcasAviso(svg, conAv.map((f) => path.centroid(f)).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b)), Math.max(7, Math.round(fl * 0.72)));
  svg.append('g').selectAll('path').data(fc.features.filter((f) => E.p.includes(f.iso3))).join('path').attr('d', path)
    .attr('fill', 'none').attr('stroke', '#15181e').attr('stroke-width', 1.6).attr('pointer-events', 'none');
  svg.append('text').attr('x', W - 12).attr('y', Hm - 8).attr('text-anchor', 'end').attr('class', 'se-anio-agua').style('font-size', estrecho ? `${Math.round(fl * 2.8)}px` : null).text(E.a);
}
function vistaRanking(alto) {
  const u = unidad(E.v), fl = FS.ley;
  const nMax = Math.max(8, Math.min(40, Math.floor((alto - fl * 3.5) / (fl * 1.55))));
  const todos = valoresAnio().sort((a, b) => b.v - a.v);
  const datos = todos.slice(0, nMax);
  CSV = todos.map((d, k) => ({ puesto: k + 1, pais: d.p.es, iso3: d.iso, anio: E.a, valor: d.v, unidad: u, [colMarca()]: d.e ? t('sí', 'yes') : 'no', ...avCol(d.iso, E.a) }));
  if (!datos.length) return vacio(t('Sin cifras ese año', 'No figures that year'), t('Mueve el año.', 'Move the year.'));
  G.innerHTML = '';
  G.style.height = alto + 'px';
  const W = Math.max(300, G.clientWidth), H = alto;
  const lab = Math.ceil(Math.min(W * 0.34, d3.max(datos, (d, k) => anchoTexto(`${k + 1}. ${nombre(d.p)}`, fl, 'txt', 700)) + 14));
  const rDer = Math.ceil(d3.max(datos, (d) => anchoTexto(fmt(d.v), fl, 'txt', 500)) + 12 + fl);
  const m = { t: 4, r: rDer, b: Math.ceil(FS.eje * 1.3 + 10), l: lab };
  const svg = d3.select(G).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('class', 'se-svg');
  const tr = defsTrama(svg);
  const x = d3.scaleLinear().domain([Math.min(0, d3.min(datos, (d) => d.v)), d3.max(datos, (d) => d.v)]).nice().range([m.l, W - m.r]);
  const y = d3.scaleBand().domain(datos.map((d) => d.iso)).range([m.t, H - m.b - fl * 1.6]).padding(0.18);
  const nTk = Math.max(2, Math.floor((W - lab - m.r) / (FS.eje * 7)));
  svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(nTk).tickSize(-(H - m.t - m.b)).tickFormat(''));
  svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(nTk).tickFormat((v) => fmtEje(v)));
  datos.forEach((d, k) => {
    const yy = y(d.iso), h = y.bandwidth(), x0 = x(Math.min(0, d.v)), w = Math.abs(x(d.v) - x(0));
    const elegido = E.p.includes(d.iso);
    svg.append('rect').attr('x', x0).attr('y', yy).attr('width', w).attr('height', h).attr('fill', elegido ? '#15181e' : '#ee5a24');
    if (d.e && marcaV()) svg.append('rect').attr('x', x0).attr('y', yy).attr('width', w).attr('height', h).attr('fill', `url(#${tr})`);
    svg.append('text').attr('class', 'rk-nombre').attr('x', m.l - 8).attr('y', yy + h / 2).attr('dy', '0.35em').attr('text-anchor', 'end').style('font-weight', elegido ? 700 : 500).text(`${k + 1}. ${nombre(d.p)}`);
    svg.append('text').attr('class', 'rotulo se-rot').attr('x', x(Math.max(0, d.v)) + 5).attr('y', yy + h / 2).attr('dy', '0.35em').text(fmt(d.v));
    if (hayAviso([cifra(E.v, d.iso)], E.a)) marcasAviso(svg, [[x(Math.max(0, d.v)) + 10 + anchoTexto(fmt(d.v), fl, 'txt', 500) + fl * 0.35, yy + h / 2]], Math.round(fl * 0.72));
    svg.append('rect').attr('x', 0).attr('y', yy).attr('width', W).attr('height', h).attr('fill', 'transparent').style('cursor', 'pointer')
      .on('mousemove', (ev) => tip(`<b>${nombre(d.p)}</b> · ${E.a}<br><b class="se-num">${fmt(d.v)}</b> ${u}<br>${tipEstado(d)}${tipAvisos([cifra(E.v, d.iso)], E.a)}`, ev))
      .on('mouseleave', () => tip(null)).on('click', () => anadir(d.iso));
  });
  svg.append('text').attr('class', 'rotulo se-rot').attr('x', W - 6).attr('y', H - m.b - 6).attr('text-anchor', 'end').text(`${u} · ${E.a} · ${t('negro: elegido', 'black: selected')}${marcaV() ? ` · ${t('rayado', 'hatched')}: ${marcaLey()}` : ''}`);
}
function vistaTabla(alto) {
  const u = unidad(E.v);
  const años = añosTabla();
  const filasT = indice.map((p) => ({ p, c: años.map((y) => valor(E.v, p.iso3, y)), sel: E.p.includes(p.iso3) })).filter((r) => r.c.some(([v]) => v != null))
    .sort((a, b) => (b.sel - a.sel) || ((b.c[b.c.length - 1][0] ?? -Infinity) - (a.c[a.c.length - 1][0] ?? -Infinity)));
  CSV = filasT.flatMap((r) => años.map((y, k) => ({ pais: r.p.es, iso3: r.p.iso3, anio: y, valor: r.c[k][0], unidad: u, [colMarca()]: r.c[k][1] ? t('sí', 'yes') : 'no', ...avCol(r.p.iso3, y) })).filter((x) => x.valor != null));
  G.style.height = alto + 'px';
  G.innerHTML = `<div class="se-tabla-caja" style="height:${alto - 30}px"><table class="che se-tabla"><thead><tr><th>${t('País', 'Country')}</th>${años.map((y) => `<th class="n">${y}</th>`).join('')}</tr></thead><tbody>
    ${filasT.map((r) => `<tr class="${r.sel ? 'sel' : ''}"><td>${nombre(r.p)}</td>${r.c.map(([v, e], k) => `<td class="n ${e && marcaV() ? (esTotal(E.v) ? 'parcial' : 'est') : ''}">${v != null ? fmt(v) : '—'}${v != null && hayAviso([cifra(E.v, r.p.iso3)], años[k]) ? `<span class="av-c" title="${avisoCSV([cifra(E.v, r.p.iso3)], años[k]).replace(/"/g, '&quot;')}">!</span>` : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="nota se-tabla-nota">${u}. ${t('Primero los países elegidos.', 'Selected countries first.')} ${!marcaV() ? '' : esTotal(E.v) ? t('En cursiva azul subrayada: cota mínima, algún combustible aún no tiene cifra en la base (no se completa con ceros).', 'Italic blue underlined: lower bound, some fuel has no figure yet in the dataset (never completed with zeros).') : t('En cursiva y naranja: cifra estimada.', 'Italic orange: estimated figure.')} ${t('Raya: sin cifra (no es un cero).', 'Dash: no figure (not a zero).')}</p>`;
  const caja = G.querySelector('.se-tabla-caja'), nota = G.querySelector('.se-tabla-nota');
  caja.style.height = Math.max(200, alto - nota.offsetHeight - 8) + 'px';
}

const VER_EMI = (() => {
  const e = COD.entradas?.emisiones_v1 || {};
  const n = (String(e.version || '').match(/^v?(\d+(?:\.\d+)*)/) || [])[1];
  const est = { fijada_sin_sello: ['fijada; sin sello', 'frozen; unsealed'], sellada: ['sellada', 'sealed'] }[e.estado];
  return n && est ? [`versión ${n}, ${est[0]}`, `version ${n}, ${est[1]}`] : ['versión de trabajo sin sellar', 'unsealed working version'];
})();
const VER_ENE = (String(COD.entradas?.fosiles_fronteras_actuales?.version || '').match(/^v?(\d+(?:\.\d+)*)/) || [])[1];
const FUENTE = {
  emi: t(`CHE, base de emisiones históricas por país, ${VER_EMI[0]}`, `CHE historical emissions by country, ${VER_EMI[1]}`),
  co2e: t(`CHE, base de emisiones históricas por país, ${VER_EMI[0]}; el CO2e (potenciales de calentamiento a 100 años del IPCC, AR6) lo publica la propia base`, `CHE historical emissions by country, ${VER_EMI[1]}; CO2e (IPCC AR6 100-year warming potentials) is published by the dataset itself`),
  bloques: t(`CHE, base de emisiones históricas por país, ${VER_EMI[0]}: CO2 por combustible y de usos del suelo (Mt CO2 = Mt CO2e) y CH4 y N2O en CO2e (potenciales de calentamiento a 100 años del IPCC, AR6) tal como los publica la propia base, que reúne cifras publicadas (Global Carbon Project, Jones et al. 2025, PRIMAP-hist v2.6.1) y reestimaciones de CHE; la columna «procedencia» o «estimado» dice la clase de cada cifra`, `CHE historical emissions by country, ${VER_EMI[1]}: CO2 by fuel and from land use (Mt CO2 = Mt CO2e) and CH4 and N2O as CO2e (IPCC AR6 100-year warming potentials) as published by the dataset itself, which brings together published figures (Global Carbon Project, Jones et al. 2025, PRIMAP-hist v2.6.1) and CHE re-estimates; the «procedencia» or «estimado» column gives the class of each figure`),
  ene: t(`CHE, base histórica de energía fósil, copia pública de la versión ${VER_ENE}, en petajulios de poder calorífico inferior`, `CHE historical fossil energy, public copy of version ${VER_ENE}, in petajoules (net calorific value)`),
  soc: t('PIB e índices de desarrollo humano: versiones de trabajo sin sellar; población: base sellada del proyecto', 'GDP and human development indices: unsealed working versions; population: the project\'s sealed dataset'),
};
const fuenteDe = (sid) => (sid === 'pila_emi' && ['origen', 'detalle'].includes(listaEmi()) ? FUENTE.bloques : sid === 'pila_emi' && listaEmi() === 'gas' ? FUENTE.co2e : sid.startsWith('co2e_') ? FUENTE.co2e : ['pib', 'idh', 'pob'].includes(CAT.get(sid).b) ? FUENTE.soc : FUENTE[CAT.get(sid).b]);
function titulo() {
  if (E.v === 'pila_emi') return { gas: t('Emisiones por gas (CO2e)', 'Emissions by gas (CO2e)'), origen: t('Emisiones por origen: fósiles y AFOLU (CO2e)', 'Emissions by origin: fossil and AFOLU (CO2e)'), detalle: t('Emisiones capa a capa (CO2e)', 'Emissions layer by layer (CO2e)'), ch4: t('CH4 por sector', 'CH4 by sector'), n2o: t('N2O por sector', 'N2O by sector'), extr: t('CO2 de lo extraído por combustible', 'Extraction-based CO2 by fuel') }[listaEmi()];
  if (esBal()) return S.ene.comb === 'total' ? t('Balance de la energía fósil', 'Fossil energy balance') : `${t('Balance de la energía fósil', 'Fossil energy balance')}: ${t(...COMB_BAL.find(([k]) => k === S.ene.comb).slice(1))}`;
  if (E.v === 'pila_ene') { const fl = FLU.find(([k]) => k === S.ene.flujo); return t(`Energía fósil por combustible: ${fl[1]}`, `Fossil energy by fuel: ${fl[2]}`); }
  return etq(E.v);
}
function cabecera() {
  const TEMA = TEMAS.find(([k]) => k === E.tema);
  document.getElementById('se-bloque').textContent = minus(t(TEMA[1], TEMA[2]));
  document.getElementById('se-titulo').innerHTML = `<b>${titulo()}</b>${pc() ? ` ${t('por habitante', 'per capita')}` : ''}`;
  const m = modo(), esc = escala();
  const partes = [esc === 'indice' && E.vista === 'tiempo' ? t(`índice, ${E.base} = 100`, `index, ${E.base} = 100`) : esc === 'cuota' ? (m === 'paises' ? t('% de la selección', '% of selection') : t('% del total de cada país', '% of each country total')) : unidad(E.v)];
  if (esBal()) {
    if (E.vista === 'mapa' && S.ene.med === 'auto') partes[0] = t('% (extracción ÷ consumo aparente)', '% (extraction ÷ apparent consumption)');
    if ((E.vista === 'mapa' && S.ene.med === 'co2') || (E.vista === 'tiempo' && S.ene.medT === 'co2')) partes[0] = pc() ? t('t CO2/hab', 't CO2/cap') : 'Mt CO2';
    partes.push(t(...VISTAS_BAL.find(([k]) => k === E.vista).slice(1)));
    if (E.vista === 'sankey' && E.cpais) partes.push(nombre(porIso.get(E.cpais)));
    if (E.vista === 'mapa') partes.push(t(...MED_MAPA.find(([k]) => k === S.ene.med).slice(1)));
    partes.push(E.vista === 'tiempo' ? `${E.desde}–${E.hasta}` : String(E.a));
  } else if (E.vista === 'tiempo' && esMultiIdh()) {
    partes.push(paisesSel().filter((i) => i !== 'MUNDO').length > 1 ? t('un panel por país, una línea por índice', 'one panel per country, one line per index') : t('una línea por índice', 'one line per index'));
    partes.push(`${E.desde}–${E.hasta}`);
  } else if (E.vista === 'tiempo') {
    partes.push(ETQ_MODO()[m]);
    if (m === 'componentes' && E.cpais) partes.push(nombre(porIso.get(E.cpais)));
    if (esc === 'log') partes.push(t('escala logarítmica', 'log scale'));
    partes.push(`${E.desde}–${E.hasta}`);
  } else partes.push(String(E.a));
  document.getElementById('se-sub').textContent = partes.join(' · ');
}
function operaciones() {
  const ops = [], m = modo(), esc = escala(), tiempo = E.vista === 'tiempo';
  if (pc()) ops.push(t('por habitante = cifra del país ÷ población de la base sellada del proyecto, el mismo año', 'per capita = country figure ÷ population from the project\'s sealed dataset, same year'));
  if (tiempo && esc === 'indice') ops.push(t(`índice = cifra ÷ cifra del propio país en ${E.base} × 100`, `index = figure ÷ the country's own ${E.base} figure × 100`));
  if (tiempo && esc === 'cuota') ops.push(m === 'paises' ? t('cuota = cifra del país ÷ suma de las cifras positivas de los países elegidos con cifra ese año × 100; los países con cifra negativa quedan fuera', 'share = country figure ÷ sum of positive figures of the selected countries with a figure that year × 100; countries with a negative figure are left out') : componentesDe(E.v)?.clase === 'ene' ? t('cuota = combustible ÷ total fósil que publica la base ese año × 100 (si el total es una cota mínima, sobre los combustibles que tienen cifra)', 'share = fuel ÷ fossil total published by the dataset that year × 100 (if the total is a lower bound, over the fuels with a figure)') : t('cuota = cifra de la capa ÷ suma de las capas positivas del país con cifra ese año × 100; las capas negativas (sumideros de usos del suelo) quedan fuera', 'share = layer figure ÷ sum of the country\'s positive layers with a figure that year × 100; negative layers (land-use sinks) are left out'));
  if (tiempo && esc === 'log') ops.push(t('escala logarítmica: ceros y negativos no se dibujan', 'log scale: zeros and negatives are not drawn'));
  if (tiempo && esPila(m) && esc !== 'cuota') {
    if (componentesDe(E.v)?.clase === 'ene' && m !== 'paises') ops.push(t('los combustibles se apilan; la línea negra fina es el total fósil que publica la base, no una suma del visor', 'fuels are stacked; the thin black line is the fossil total published by the dataset, not a sum made by the viewer'));
    else ops.push(t('la altura de la pila es la suma de lo apilado; si un país o componente no tiene cifra ese año, falta en la pila (no se rellena)', 'stack height is the sum of the stacked layers; a country or component without a figure that year is missing from the stack (not filled)'));
  }
  const cs = componentesDe(E.v);
  if (tiempo && cs && (m === 'componentes' || m === 'facetas_comp')) {
    const lista = cs.ids.map(etqComp).join(', ') || t('ninguna', 'none');
    ops.push(t(`capas apiladas, marcadas por el lector: ${lista}; cada capa es una serie de la base, sin sumas del visor${cs.total ? `; forman el total que publica la base (${corto(cs.total)}), dibujado como línea` : '; no forman un total de la base, así que no se dibuja línea de total'}`,
      `stacked layers, ticked by the reader: ${lista}; each layer is a dataset series, no sums by the viewer${cs.total ? `; they make up the dataset total (${corto(cs.total)}), drawn as a line` : '; they do not make up a dataset total, so no total line is drawn'}`));
    if (cs.ids.some((id) => id.startsWith('co2_')) && cs.unidad === 'Mt CO2e') ops.push(t('el CO2 en Mt es igual en Mt CO2e', 'CO2 in Mt equals Mt CO2e'));
  }
  if (tiempo && E.p.includes('MUNDO') && MUNDO[E.v] && !pc() && (m === 'lineas' || m === 'facetas_serie')) ops.push(t('mundo = total que publica el proyecto, suma de los países con cifra (la ficha emergente dice cuántos faltan cada año)', 'world = total published by the project, sum of countries with a figure (the tooltip says how many are missing each year)'));
  return ops;
}
function parteMetodo(sid) {
  const c = CAT.get(sid);
  if (c.b === 'ene' || sid === 'co2_fosil' || CO2_PARTES.includes(sid) || (sid === 'pila_emi' && componentesDe(sid).ids.every((id) => CO2_PARTES.includes(id)))) return 'energia';
  if (sid === 'co2_suelo' || /^(ch4|n2o)_(ganado|agri)$/.test(sid)) return 'afolu';
  if (sid.startsWith('pib_')) return 'pib';
  if (['idh', 'idha', 'idh_pnud', 'vida', 'escuela'].includes(sid)) return 'idh';
  return 'general';
}
function pie() {
  const iso = modo() === 'componentes' && E.cpais ? E.cpais : paisesSel()[0];
  const q = new URLSearchParams();
  if (iso) q.set('pais', iso);
  q.set('parte', parteMetodo(E.v));
  pieOpc.innerHTML = `<div class="se-pie-bt">${enRevision() ? `<button class="boton" type="button" disabled>${t('Descarga en revisión', 'Download under review')}</button>` : `<button class="boton" type="button" id="o-csv">↓ ${t('Descargar CSV', 'Download CSV')}</button>`}<a class="boton" href="metodologia.html?${q}">${t('Metodología', 'Methodology')} →</a></div>
    <p class="se-pie-nota">${avisoDescarga()}</p>`;
}
function altoGrafica() {
  if (innerWidth < 760) return Math.round(Math.max(320, Math.min(altoBase * 0.66, 560)));
  const graf = document.querySelector('.se-graf');
  const top = graf.getBoundingClientRect().top + scrollY;
  const cajaAv = G._avisos && !G._avisos.hidden ? G._avisos.offsetHeight + 8 : 0;
  const bajo = document.querySelector('.se-bajo').offsetHeight + 8 + 12 + cajaAv;
  return Math.round(Math.max(330, innerHeight - top - bajo - 18));
}
async function vistaBalance(alto, turno) {
  G.innerHTML = ''; G.style.height = innerWidth < 760 && E.vista !== 'tiempo' ? 'auto' : alto + 'px';
  const isos = paisesSel().filter((i) => i !== 'MUNDO');
  if (!isos.length && E.vista !== 'mapa') return vacioPaises();
  const comun = { comb: S.ene.comb, porHab: pc(), est: E.marcar };
  const armarBal = (arriba, abajo, clase) => {
    if (turno !== TURNO) return null;
    G.innerHTML = `<div class="se-be ${clase}">${arriba ? `<div class="se-be-arriba">${arriba}</div>` : ''}<div class="se-be-plot"></div>${abajo ? `<div class="se-be-abajo">${abajo}</div>` : ''}</div>`;
    return G.querySelector('.se-be-plot');
  };
  const sinCifra = (res) => { if (res.vacio) { vacio(res.vacio.titulo, res.vacio.texto); return true; } return false; };
  let r = null;
  if (E.vista === 'sankey') {
    r = await sankeyEnergia((res) => {
      if (sinCifra(res)) return null;
      const plot = armarBal('', res.nota, 'se-be-sankey'); if (!plot) return null;
      plot.innerHTML = '<div class="se-be-split"><div class="se-be-lienzo"></div><div class="se-be-lado"></div></div>';
      plot.querySelector('.se-be-lado').innerHTML = res.co2Html || '';
      return plot.querySelector('.se-be-lienzo');
    }, { iso: E.cpais || isos[0], anio: E.a, ...comun });
  } else if (E.vista === 'tiempo') {
    r = await espejoEnergia((res) => {
      if (sinCifra(res)) return null;
      const plot = armarBal(res.leyenda, res.nota, 'se-be-tiempo'); if (!plot) return null;
      plot.innerHTML = '<div class="se-be-lienzo se-be-lleno"></div>';
      return plot.querySelector('.se-be-lienzo');
    }, { isos, a0: E.desde, a1: E.hasta, anio: E.a, ejes: E.ejes, medida: S.ene.medT, ...comun });
  } else {
    r = await mapaFlujos((res) => {
      const plot = armarBal('', (res.leyenda || '') + (res.nota || ''), 'se-be-mapa'); if (!plot) return null;
      plot.innerHTML = '<div class="se-be-split se-be-msplit"><div class="se-be-lienzo"></div><div class="se-be-lado"></div></div>';
      return { cont: plot.querySelector('.se-be-lienzo'), ranking: plot.querySelector('.se-be-lado') };
    }, { anio: E.a, medida: S.ene.med, iso: E.cpais, ...comun, alPulsar: (iso) => { if (!E.p.includes(iso)) E.p.push(iso); E.cpais = iso; E.vista = 'sankey'; todo(); } });
  }
  if (turno !== TURNO) return;
  CSV = (r?.filas || []).map((g) => {
    const f = { ...g, [DE]: deBalance(g) };
    const cs = f.flujo && f.combustible === 'total' ? [cifra(`ene_total_${f.flujo}`, f.iso3)] : cifrasBalance({ vista: E.vista, comb: f.combustible && f.combustible !== 'total' ? f.combustible : S.ene.comb, porHab: pc(), medida: E.vista === 'mapa' ? S.ene.med : S.ene.medT, isos: [f.iso3] })
      .filter((c) => (f.flujo ? f.combustible === 'total' || c.sid === `ene_${f.combustible}_${f.flujo}` : E.vista !== 'mapa' || !c.sid.endsWith('_bunk')));
    const a = avisoCSV(cs, f.anio);
    return a ? { ...f, aviso: a } : f;
  });
}
const cifra = (sid, iso, nom) => { const hab = iso !== 'MUNDO' && pc() && PC_OK(sid) ? 'web' : null; return { sid, iso, nom, hab, max: ultimoAnio(P[sid], iso), ...(hab ? { min: primerAnio(P[sid], iso) } : {}) }; };
const avCol = (iso, y) => { const a = avisoCSV([cifra(E.v, iso)], y); return { ...(a ? { aviso: a } : {}), [DE]: [{ cols: ['valor'], sids: [E.v], iso, anios: [y] }] }; };
const COL_BAL = { extraccion: ['prod'], importacion: ['imp'], exportacion: ['exp'], consumo_aparente: ['cons'], comercio_neto: ['imp', 'exp'], autosuficiencia_pct: ['prod', 'cons'], co2_extraido: ['x'], co2_quemado: ['q'], co2_extraido_menos_quemado: ['x', 'q'] };
const deBalance = (f) => {
  const sid = (c, k) => (k === 'x' ? `co2_extraccion_${c}` : k === 'q' ? `co2_${c}` : `ene_${c}_${k}`), una = (col, c) => ({ cols: [].concat(col), sids: COL_BAL[[].concat(col)[0].replace(`_${c}`, '')].map((k) => sid(c, k)), iso: f.iso3, anios: [f.anio] });
  if (f[DE]) return f[DE];
  if (f.flujo) return [{ cols: ['pj', 'valor'], sids: [sid(f.combustible, f.flujo)], iso: f.iso3, anios: [f.anio] }];
  if ('consumo_aparente' in f) return Object.keys(COL_BAL).map((k) => una(k, f.combustible));
  return Object.keys(f).flatMap((k) => { const m = k.match(/^(extraccion|consumo_aparente|co2_extraido|co2_quemado)_([a-z]+)$/); return m ? [una(k, m[2])] : k === 'comercio_neto' ? [una(k, S.ene.comb)] : []; });
};
function cifrasVista() {
  if (esMultiIdh()) return [];
  const deMapa = () => indice.map((p) => p.iso3);
  if (esBal()) {
    const isos = E.vista === 'mapa' ? deMapa() : E.vista === 'sankey' ? [E.cpais || paisesSel()[0]].filter(Boolean) : paisesSel().filter((i) => i !== 'MUNDO');
    return isos.length ? cifrasBalance({ vista: E.vista, comb: S.ene.comb, porHab: pc(), medida: E.vista === 'mapa' ? S.ene.med : E.vista === 'tiempo' ? S.ene.medT : null, isos }) : [];
  }
  if (E.vista !== 'tiempo') return deMapa().map((iso) => cifra(E.v, iso, nombre(porIso.get(iso))));
  const m = modo(), cs = componentesDe(E.v);
  if (cs && (m === 'componentes' || m === 'facetas_comp')) {
    const isos = (m === 'componentes' ? [E.cpais] : E.p).filter((i) => i && i !== 'MUNDO');
    return isos.flatMap((iso) => [...cs.ids, ...(cs.total ? [cs.total] : [])].map((id) => cifra(id, iso, `${isos.length > 1 ? `${nomP(iso)}, ` : ''}${etqComp(id)}`)).map((c) => ({ ...c, pais: isos.length > 1 ? nomP(iso) : '' })));
  }
  return paisesVar().map((iso) => cifra(E.v, iso, nomP(iso)));
}
function avisosVista() {
  const cs = cifrasVista(), deUnAnio = E.vista !== 'tiempo' && E.vista !== 'tabla';
  const l = E.vista === 'tiempo' ? avisosDe(cs, E.desde, E.hasta, E.desde === rangoV()[0]) : E.vista === 'tabla' ? añosTabla().flatMap((y) => avisosDe(cs, y, y)) : avisosDe(cs, E.a, E.a);
  const vacia = deUnAnio && !l.length && hayAviso(cs, ...rangoV()) ? sinAvisosEn(E.a) : '';
  const el = ponerCaja(G, l, { visibles: deUnAnio ? 3 : 1, franja: E.vista === 'tiempo', vacia, primero: E.vista === 'tiempo' ? [] : E.p });
  el?.classList.toggle('av-fija', deUnAnio);
}
const añosTabla = () => [...new Set([E.desde, ...d3.range(Math.ceil(E.desde / 25) * 25, E.a, 25), E.a])].filter((y) => y <= E.a);
const VISTA_FN = { tiempo: vistaTiempo, mapa: (a) => vistaMapa(E.mapa, a), ranking: vistaRanking, tabla: vistaTabla };
async function prepararDatos() {
  const tareas = [panel(VR()), panel('pob'), panel(sidTop()), ...(esMultiIdh() ? S.idhSel.map(panel) : [])];
  const c = componentesDe(E.v), m = modo();
  if (E.vista === 'tiempo' && c && (m === 'componentes' || m === 'facetas_comp')) {
    const isos = (m === 'componentes' ? [E.cpais] : E.p).filter((i) => i && i !== 'MUNDO');
    tareas.push(...c.ids.filter((id) => !esFichaCo2e(id) && !deFichaPais(id)).map(panel));
    if (c.total) tareas.push(panel(c.total));
    if (c.denom) tareas.push(panel(c.denom));
    if (c.ids.some(deFichaPais) || c.ids.some((id) => BLQ_PARTES[id])) tareas.push(...isos.map(fichaPais));
    if (c.ids.some(esFichaCo2e) || c.ids.some((id) => BLQ_PARTES[id])) {
      await Promise.all([panel('co2e_total'), panel('co2e_sin_suelo')]);
      tareas.push(...isos.map(fichaCo2e));
    }
  }
  if (E.vista === 'tiempo' && esFichaCo2e(E.v)) {
    await Promise.all([panel('co2e_total'), panel('co2e_sin_suelo')]);
    tareas.push(...paisesSel().map(fichaCo2e));
  }
  if (E.vista === 'tiempo') paisesSel().slice(0, 16).forEach((iso) => { if (!(iso in FICHA_P)) fichaPais(iso); });
  if (E.vista === 'mapa' && !GEO) tareas.push(geoMundo().then((g) => { GEO = g; }));
  await Promise.all(tareas);
}
let TURNO = 0;
async function dibujar(rapido) {
  const turno = ++TURNO;
  if (!rapido) await prepararDatos();
  if (turno !== TURNO) return;
  NOTAS = [];
  (COD.en_revision || []).forEach((r) => {
    const d0 = E.desde ?? rangoV()[0], d1 = E.hasta ?? rangoV()[1];
    if (!paisesSel().includes(r.iso) || d1 < r.y0 || d0 > r.y1) return;
    if ((E.tema === 'emi' && !r.flujo) || (E.tema === 'ene' && (!r.comb || S.ene.sel.includes(r.comb)) && (!r.flujo || S.ene.flujo === r.flujo))) NOTAS.push(t(r.es, r.en));
  });
  tip(null);
  FS = tamLetra();
  if (!rapido) { cabecera(); pie(); }
  avisosVista();
  ALTO = altoGrafica();
  if (esBal()) await vistaBalance(ALTO, turno); else VISTA_FN[E.vista](ALTO);
}
function normalizar() {
  const [y0, y1] = rangoV();
  if (!E.desde || E.desde < y0 || E.desde > y1 - TRAMO_MIN) E.desde = y0;
  if (!E.hasta || E.hasta > y1 || E.hasta < E.desde + TRAMO_MIN) E.hasta = y1;
  if (!E.base || E.base < y0 || E.base > y1) E.base = Math.max(y0, Math.min(1950, y1));
  if (!E.a || E.a > E.hasta) E.a = E.hasta;
  if (E.a < E.desde) E.a = E.desde;
  const sel = paisesSel();
  if (!E.cpais || !sel.includes(E.cpais)) E.cpais = sel[0] || null;
}
async function todo(foco) {
  parar(false);
  derivar();
  if (hayCapas() || esFichaCo2e(E.v) || esMultiIdh()) E.vista = 'tiempo';
  vistaValida();
  pintarVistas();
  await prepararDatos();
  normalizar();
  ponerRegla();
  guardar();
  pintarOpciones(foco);
  await dibujar();
}
async function cambiarVariable() { await panel(VR()); await todo(); }

async function conFuente(filas) {
  const de = (r) => { const q = r[DE]?.find((x) => x.cols.includes('valor')); return q && q.sids.length === 1 && q.anios.length === 1 && q.iso && q.iso !== 'MUNDO' ? q : null; };
  const isos = [...new Set(filas.map((r) => de(r)?.iso).filter(Boolean))];
  if (!isos.length || isos.length > 40) return filas;
  await Promise.all(isos.flatMap((i) => [fichaPais(i), ...(filas.some((r) => de(r)?.iso === i && de(r).sids[0].startsWith('co2e_')) ? [fichaCo2e(i)] : [])]));
  return filas.map((r) => {
    const q = de(r), fx = q && filaFicha(q.sids[0].startsWith('co2e_') ? FICHA : FICHA_P, q.sids[0], q.iso, r.anio);
    return fx ? { ...r, fuente: creditoTexto(dividida(fx, q.sids[0])) } : r;
  });
}
const dividida = (f, sid) => (f && sid && pc() && PC_OK(sid) ? { ...f, calc: true } : f);

const enRevision = () => !(E.tema in SOC);
async function descargarCSV() {
  if (!CSV.length || enRevision()) return;
  const filas = descargable(await conFuente(CSV)), cols = [...new Set(filas.flatMap((r) => Object.keys(r)))];
  const ops = operaciones();
  const cabCSV = [
    `# CHE data · ${titulo()}${pc() ? ' ' + t('por habitante', 'per capita') : ''} · ${document.getElementById('se-sub').textContent}`,
    `# ${t('Fuente', 'Source')}: ${fuenteDe(E.v)}.`,
    ...lineasLegales(),
    `# ${t('estimado = sí: cifra estimada. Un año sin fila es un año sin cifra, no un cero: el visor no rellena ni estima.', 'estimated = yes: estimated figure. A missing year is a year without a figure, not a zero: the viewer neither fills nor estimates.')}`,
    ...(cols.includes('total_parcial') ? [`# ${t('total_parcial = sí: cota mínima, algún combustible aún no tiene cifra en la base ese año; el total es el que publica la base y nunca se completa con ceros.', 'total_parcial = yes: lower bound, some fuel has no figure yet in the dataset that year; the total is the dataset\'s own and is never completed with zeros.')}`] : []),
    ...(cols.includes('aviso') ? [`# ${t('aviso: error conocido que declara la base sobre esa cifra, o cifra por habitante poco fiable; la cifra va como la publica la base.', 'aviso (warning): known error declared by the dataset for that figure, or an unreliable per-person figure; the figure is given as the dataset publishes it.')}`] : []),
    ...(cols.includes('sin_cifra') ? [`# ${notaSinCifra()}`] : []),
    ...(ops.length ? [`# ${t('Operaciones de presentación', 'Presentation operations')}: ${ops.join('; ')}.`] : []),
    ...(NOTAS.length ? [`# ${t('Notas', 'Notes')}: ${NOTAS.join(' ')}`] : []),
    `# ${location.href}`,
  ];
  const txt = [...cabCSV, cols.join(','), ...filas.map((r) => cols.map((c) => (typeof r[c] === 'number' ? +r[c].toPrecision(6) : r[c] == null ? '' : `"${String(r[c]).replace(/"/g, '""')}"`)).join(','))].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
  a.download = `che_${E.v === 'pila_emi' ? `emisiones_${listaEmi()}` : E.v === 'pila_ene' ? `energia_${S.ene.flujo}` : E.v}_${E.vista}${E.vista === 'tiempo' ? '_' + modo() : ''}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

let espera = null, anchoPrevio = innerWidth, altoPrevio = innerHeight;
addEventListener('resize', () => {
  clearTimeout(espera);
  espera = setTimeout(() => {
    if (Math.abs(innerWidth - anchoPrevio) < 8 && (ESTRECHA.matches || Math.abs(innerHeight - altoPrevio) < 8)) return;
    anchoPrevio = innerWidth; altoPrevio = innerHeight; altoBase = innerHeight;
    dibujar(true);
  }, 160);
});

derivar();
pintarTemas();
pintarVistas();
await panel(VR());
await todo();
window.__che = { listo: true, E };
