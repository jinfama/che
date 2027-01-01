import { arrancar, cargar, avisoProvisional, t, fmt, nombre, sinTildes, filas, tip, desRLE, IDIOMA, unidadImp } from './comun.js';
import { prepararCodigos, cortaDe } from './graficas.js';
import { avisosDe, ponerCaja, franjaAvisos, tipAvisos, avisosComparacion } from './avisos.js';
import { mandoPeriodo } from './periodo.js';
import { claseDe, claseHTML, detalleEstado, nombreClase, textoClase, esEstimada, parteFuente, barraClases, leyendaClases, muestraClase, COLOR_CLASE, TRAZO_CLASE, ORDEN_CLASES } from './clases.js';

arrancar('metodologia.html');
const C = await prepararCodigos();
const [indice, mundo, ganado, wikiF, wikiM, wikiI, respM] = await Promise.all([
  cargar('indice.json'), cargar('mundo.json'), cargar('ganado.json'),
  cargar('wiki/fuentes.json').catch(() => ({ fuentes: {} })),
  cargar('wiki/metodos.json').catch(() => ({ metodos: {} })),
  cargar('wiki/indice.json').catch(() => ({ paises: [], estados: {} })),
  cargar('resp/metodos.json').catch(() => []),
]);
const EN = IDIOMA.v === 'en';
const R = C.recuentos || {}, CIF = C.cifras || {};
const WF = wikiF.fuentes || {}, WM = wikiM.metodos || {}, WE = wikiI.estados || {};
const enWiki = new Map((wikiI.paises || []).map((p) => [p.iso3, p]));
const porIso = new Map(indice.map((p) => [p.iso3, p]));
const raiz = document.getElementById('contenido');
raiz.innerHTML = '';
await avisoProvisional(raiz);

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pc = (a, b, d = 1) => (b ? fmt((100 * a) / b, d) : '—') + ' %';
const suma = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
const mayus = (s) => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
const COL = {
  tinta: '#15181e', azul: '#4b92dc', azulH: '#2d6ab0', noche: '#17345a', naranja: '#ee5a24', naranjaH: '#c4421a',
  antorcha: '#e3a92f', suelo: '#6f8f3a', ganado: '#a0572f', cemento: '#9a948a', gris: '#8a8f98', cero: '#c9c4b8',
};
const fmtImp = (v) => (v == null || !isFinite(v) ? '—' : Math.abs(v) >= 1000 ? fmt(v, 0) : v.toLocaleString(EN ? 'en-GB' : 'es-ES', { maximumSignificantDigits: 6 }));
const nombrePais = (iso) => (porIso.get(iso) ? nombre(porIso.get(iso)) : iso);
function vivo(cont, dibujar) {
  dibujar();
  let w = cont.clientWidth;
  new ResizeObserver(() => { if (cont.isConnected && Math.abs(cont.clientWidth - w) > 24) { w = cont.clientWidth; dibujar(); } }).observe(cont);
}
const figura = ({ id, titulo, sub, pie, controles = '', clase = '' }) => `<figure class="grafica ${clase}">
  ${titulo ? `<p class="g-titulo">${titulo}</p>` : ''}${sub ? `<p class="g-sub">${sub}</p>` : ''}${controles}
  <div class="lienzo" id="${id}"></div>${pie ? `<figcaption class="g-pie">${pie}</figcaption>` : ''}</figure>`;
const leyendaCuad = (capas) => `<div class="leyenda">${capas.map((c) => `<span><i class="cuad${c.rayado ? ' rayado' : ''}" style="background-color:${c.color}"></i>${c.label}</span>`).join('')}</div>`;
const leyendaLinea = (items) => `<div class="leyenda">${items.map((c) => `<span><svg width="26" height="8" aria-hidden="true"><line x1="0" y1="4" x2="26" y2="4" stroke="${c.color}" stroke-width="${c.ancho || 2}" stroke-dasharray="${c.dash || ''}"/></svg>${c.label}</span>`).join('')}</div>`;
function patron(svg, id, color = '#fff', op = 0.85) {
  svg.append('defs').append('pattern').attr('id', id).attr('width', 5).attr('height', 5).attr('patternUnits', 'userSpaceOnUse')
    .attr('patternTransform', 'rotate(45)').append('rect').attr('width', 1.6).attr('height', 5).attr('fill', color).attr('opacity', op);
}
const pid = () => 'p' + Math.random().toString(36).slice(2, 8);
const span = ([a, b]) => (a === b ? `${a}` : `${a}-${b}`);
const spanN = (sp) => `<span class="nw">${span(sp)}</span>`;
const tramosDe = (ys) => { const out = []; [...ys].sort((a, b) => a - b).forEach((y) => { const u = out[out.length - 1]; if (u && y === u[1] + 1) u[1] = y; else out.push([y, y]); }); return out; };
const LOCAL = !/github\.io$/.test(location.hostname);
const spansTxt = (sp, max = 7) => (sp.length > max ? `${sp.slice(0, max).map(spanN).join(', ')} ${sp.length - max === 1 ? t('y 1 tramo más', 'and 1 more span') : t(`y ${sp.length - max} tramos más`, `and ${sp.length - max} more spans`)}` : sp.map(spanN).join(', '));
let tipHtml = false;
document.addEventListener('mousemove', (e) => {
  const el = e.target.closest && e.target.closest('[data-tip]');
  if (el) { tip(el.dataset.tip, e); tipHtml = true; } else if (tipHtml) { tip(null); tipHtml = false; }
});

const pareceId = (s) => !s || /^[a-z0-9_]+$/.test(s) || /\(serie_v\d+\)/.test(s);
const repetidas = new Set([...d3.group(Object.entries(WF), ([, w]) => w.etiqueta_es).values()].filter((g) => g.length > 1).flat().map(([id]) => id));
function etiquetaFuente(id) {
  if (!id) return '';
  const w = WF[id];
  if (w) return repetidas.has(id) && C.fuentes[id] && !pareceId(C.fuentes[id].corta) ? cortaDe(id) : t(w.etiqueta_es, w.etiqueta_en);
  const c = C.fuentes[id];
  if (c && !pareceId(c.corta)) return cortaDe(id);
  return t('otra fuente', 'another source');
}
function etiquetaMetodo(m) {
  if (!m) return '';
  if (WM[m] && WM[m].texto_es) return t(WM[m].texto_es, WM[m].texto_en);
  if (C.metodos[m]) return t(C.metodos[m].es, C.metodos[m].en);
  if (m.startsWith('primap:')) return primapTxt(m);
  return t('método por documentar', 'method to be documented');
}
const etiquetaEstado = (e) => (C.estados[e] ? t(C.estados[e].es, C.estados[e].en) : e);
const etiquetaEstadoEne = (k) => (WE[k] ? t(WE[k].es, WE[k].en) : k);
const SUB = {
  'Southern Asia': 'Asia meridional', 'South-eastern Asia': 'Sudeste asiático', 'Eastern Asia': 'Asia oriental', 'Central Asia': 'Asia central',
  'Western Asia': 'Asia occidental', 'Latin America and the Caribbean': 'América Latina y el Caribe', 'Sub-Saharan Africa': 'África subsahariana',
  'Northern Africa': 'norte de África', 'Western Europe': 'Europa occidental', 'Southern Europe': 'Europa meridional', 'Northern Europe': 'Europa septentrional',
  'Eastern Europe': 'Europa oriental', 'Northern America': 'América del Norte', 'Australia and New Zealand': 'Australia y Nueva Zelanda',
  Melanesia: 'Melanesia', Micronesia: 'Micronesia', Polynesia: 'Polinesia',
};
const subTxt = (s) => (EN ? s : SUB[s] || s);
const REGM = {
  'Sub-Saharan Africa': ['África subsahariana', 'Sub-Saharan Africa'], 'Latin America & Caribbean': ['América Latina y el Caribe', 'Latin America & Caribbean'],
  'Europe & Central Asia': ['Europa oriental y Asia central', 'Europe & Central Asia'], 'East Asia & Pacific': ['Asia oriental y Pacífico', 'East Asia & Pacific'],
  'Western Europe': ['Europa occidental', 'Western Europe'], 'Middle East & North Africa': ['Oriente Medio y norte de África', 'Middle East & North Africa'],
  'South Asia': ['Asia meridional', 'South Asia'], 'North America': ['América del Norte', 'North America'],
};

const quitaUrl = (s) => String(s || '').replace(/\s*https?:\/\/\S+(\s*\([^)]*\))?/g, '').replace(/\s+\./g, '.').trim();
const primeraUrl = (s) => {
  const x = String(s || '');
  const doi = x.match(/doi\.org\/(?:DOI\s+)?(10\.\S+)/i);
  if (doi) return `https://doi.org/${doi[1].replace(/[).,]+$/, '')}`;
  return (x.match(/https?:\/\/[^\s)]+/) || [])[0] || '';
};
const limpiaCita = (s) => quitaUrl(s).replace(/:\s*captura de API anterior a la limpieza local/gi, '')
  .replace(/\s*API repaquetada[^.]*\./gi, '.').replace(/\bv2,\s*$/, '').replace(/\s{2,}/g, ' ').trim();
const GRUPO = { energia: t('energía', 'energy'), emisiones: t('emisiones', 'emissions'), ganado: t('ganado', 'livestock'), pib: t('PIB', 'GDP'), idh: t('IDH', 'HDI'), metodo: t('método', 'method') };
const REFES = C.referencias || {};
const urlRef = (id) => REFES[id]?.url || C.fuentes[id]?.url;
const REFS = {
  gcp: { g: 'emisiones', txt: t('Andrew, R. M. y Peters, G. P. (2026). <i>The Global Carbon Project\'s fossil CO2 emissions dataset</i>, versión 2026v11. Zenodo.', 'Andrew, R. M. and Peters, G. P. (2026). <i>The Global Carbon Project\'s fossil CO2 emissions dataset</i>, version 2026v11. Zenodo.'), url: urlRef('andrew_peters_2026_gcp') || 'https://doi.org/10.5281/zenodo.23667912' },
  primap: { g: 'emisiones', txt: t('Gütschow, J., Busch, D. y Pflüger, M. (2025). <i>The PRIMAP-hist national historical emissions time series (1750-2023)</i>, versión 2.6.1. Zenodo.', 'Gütschow, J., Busch, D. and Pflüger, M. (2025). <i>The PRIMAP-hist national historical emissions time series (1750-2023)</i>, version 2.6.1. Zenodo.'), url: urlRef('gutschow_2025_primap_hist') },
  jones25: { g: 'emisiones', txt: t('Jones, M. W., Peters, G. P., Gasser, T., Andrew, R. M. y otros (2025). <i>National contributions to climate change due to historical emissions of carbon dioxide, methane and nitrous oxide</i>, datos versión 2025.1. Zenodo.', 'Jones, M. W., Peters, G. P., Gasser, T., Andrew, R. M. et al. (2025). <i>National contributions to climate change due to historical emissions of carbon dioxide, methane and nitrous oxide</i>, data version 2025.1. Zenodo.'), url: urlRef('jones_2025_national_contributions') },
  jones23: { g: 'metodo', txt: t('Jones, M. W. y otros (2023). National contributions to climate change due to historical emissions of carbon dioxide, methane, and nitrous oxide since 1850. <i>Scientific Data</i> 10, 155.', 'Jones, M. W. et al. (2023). National contributions to climate change due to historical emissions of carbon dioxide, methane, and nitrous oxide since 1850. <i>Scientific Data</i> 10, 155.'), url: 'https://doi.org/10.1038/s41597-023-02041-1' },
  gcb25: { g: 'emisiones', txt: t('Friedlingstein, P. y otros (2025). <i>Global Carbon Budget 2025</i>: emisiones nacionales por cambio de uso del suelo de los modelos de contabilidad BLUE, LUCE y OSCAR, versión 1.0. ICOS Carbon Portal.', 'Friedlingstein, P. et al. (2025). <i>Global Carbon Budget 2025</i>: national land-use change emissions from the BLUE, LUCE and OSCAR bookkeeping models, version 1.0. ICOS Carbon Portal.'), url: 'https://doi.org/10.18160/GCP-2025' },
  gcb26: { g: 'emisiones', txt: t('Friedlingstein, P. y otros (2026). Global Carbon Budget 2025. <i>Earth System Science Data</i> 18, 3211-3288.', 'Friedlingstein, P. et al. (2026). Global Carbon Budget 2025. <i>Earth System Science Data</i> 18, 3211-3288.'), url: 'https://doi.org/10.5194/essd-18-3211-2026' },
  andres99: { g: 'emisiones', txt: t('Andres, R. J. y otros (1999). Carbon dioxide emissions from fossil-fuel use, 1751-1950. <i>Tellus B</i> 51 (4), 759-765.', 'Andres, R. J. et al. (1999). Carbon dioxide emissions from fossil-fuel use, 1751-1950. <i>Tellus B</i> 51 (4), 759-765.'), url: 'https://doi.org/10.3402/tellusb.v51i4.16483' },
  andres12: { g: 'emisiones', txt: t('Andres, R. J. y otros (2012). A synthesis of carbon dioxide emissions from fossil-fuel combustion. <i>Biogeosciences</i> 9, 1845-1871.', 'Andres, R. J. et al. (2012). A synthesis of carbon dioxide emissions from fossil-fuel combustion. <i>Biogeosciences</i> 9, 1845-1871.'), url: 'https://doi.org/10.5194/bg-9-1845-2012' },
  gilfillan21: { g: 'emisiones', txt: t('Gilfillan, D. y Marland, G. (2021). CDIAC-FF: global and national CO2 emissions from fossil fuel combustion and cement manufacture: 1751-2017. <i>Earth System Science Data</i> 13 (4), 1667-1680.', 'Gilfillan, D. and Marland, G. (2021). CDIAC-FF: global and national CO2 emissions from fossil fuel combustion and cement manufacture: 1751-2017. <i>Earth System Science Data</i> 13 (4), 1667-1680.'), url: 'https://doi.org/10.5194/essd-13-1667-2021' },
  ceds: { g: 'emisiones', txt: t('Hoesly, R., Smith, S. J. y otros (2025). <i>CEDS v_2025_03_18 Aggregate Data</i> (Community Emissions Data System). Zenodo.', 'Hoesly, R., Smith, S. J. et al. (2025). <i>CEDS v_2025_03_18 Aggregate Data</i> (Community Emissions Data System). Zenodo.'), url: 'https://doi.org/10.5281/zenodo.15059443' },
  oconnor: { g: 'energia', txt: t('O\'Connor, P. A. y Cleveland, C. J. (2014). U.S. Energy Transitions 1780-2010. <i>Energies</i> 7 (12), 7955-7993.', 'O\'Connor, P. A. and Cleveland, C. J. (2014). U.S. Energy Transitions 1780-2010. <i>Energies</i> 7 (12), 7955-7993.'), url: 'https://doi.org/10.3390/en7127955' },
  hunt: { g: 'energia', txt: t('Hunt, R. (1855-1879). <i>Mineral Statistics of the United Kingdom of Great Britain and Ireland</i>. Memoirs of the Geological Survey, Mining Record Office. Londres: HMSO.', 'Hunt, R. (1855-1879). <i>Mineral Statistics of the United Kingdom of Great Britain and Ireland</i>. Memoirs of the Geological Survey, Mining Record Office. London: HMSO.') },
  ehp: { g: 'energia', txt: t('<i>Energy History Project</i>: series nacionales de energía. Joint Center for History and Economics, Universidad de Harvard.', '<i>Energy History Project</i>: national energy series. Joint Center for History and Economics, Harvard University.'), url: 'https://histecon.fas.harvard.edu/energyhistory/' },
  ipcc: { g: 'metodo', txt: t('IPCC (2006). <i>2006 IPCC Guidelines for National Greenhouse Gas Inventories</i>. Vol. 2, Energía, cap. 1, cuadro 1.4 (factores de emisión de CO2 por defecto); vol. 4, Agricultura, silvicultura y otros usos del suelo, cap. 10, cuadros 10.10, 10.11, 10.14 a 10.16 y 10.19 y anexo 10A (ganado); cap. 11, cuadros 11.1 a 11.3 (N2O de los suelos). IGES, Japón.', 'IPCC (2006). <i>2006 IPCC Guidelines for National Greenhouse Gas Inventories</i>. Vol. 2, Energy, ch. 1, table 1.4 (default CO2 emission factors); vol. 4, Agriculture, Forestry and Other Land Use, ch. 10, tables 10.10, 10.11, 10.14 to 10.16 and 10.19 and annex 10A (livestock); ch. 11, tables 11.1 to 11.3 (N2O from soils). IGES, Japan.'), url: 'https://www.ipcc-nggip.iges.or.jp/public/2006gl/' },
  ar6: { g: 'metodo', txt: t('Forster, P. y otros (2021). The Earth\'s energy budget, climate feedbacks, and climate sensitivity. En <i>Climate Change 2021: The Physical Science Basis</i>, contribución del Grupo de Trabajo I al Sexto Informe de Evaluación del IPCC, cap. 7. Cambridge University Press.', 'Forster, P. et al. (2021). The Earth\'s energy budget, climate feedbacks, and climate sensitivity. In <i>Climate Change 2021: The Physical Science Basis</i>, Working Group I contribution to the IPCC Sixth Assessment Report, ch. 7. Cambridge University Press.'), url: 'https://doi.org/10.1017/9781009157896.009' },
  luh2: { g: 'metodo', txt: t('Hurtt, G. C. y otros (2020). Harmonization of global land use change and management for the period 850-2100 (LUH2) for CMIP6. <i>Geoscientific Model Development</i> 13, 5425-5464.', 'Hurtt, G. C. et al. (2020). Harmonization of global land use change and management for the period 850-2100 (LUH2) for CMIP6. <i>Geoscientific Model Development</i> 13, 5425-5464.'), url: 'https://doi.org/10.5194/gmd-13-5425-2020' },
  mad_db: { g: 'pib', txt: t('Bolt, J. y van Zanden, J. L. (2024). <i>Maddison Project Database 2023</i>. Groningen Growth and Development Centre.', 'Bolt, J. and van Zanden, J. L. (2024). <i>Maddison Project Database 2023</i>. Groningen Growth and Development Centre.'), url: urlRef('Maddison_Project_Database_2023') },
  mad_art: { g: 'pib', txt: t('Bolt, J. y van Zanden, J. L. (2025). Maddison-style estimates of the evolution of the world economy: a new 2023 update. <i>Journal of Economic Surveys</i> 39 (2), 631-671 (en línea desde 2024).', 'Bolt, J. and van Zanden, J. L. (2025). Maddison-style estimates of the evolution of the world economy: a new 2023 update. <i>Journal of Economic Surveys</i> 39 (2), 631-671 (online since 2024).'), url: 'https://doi.org/10.1111/joes.12618' },
  mad2001: { g: 'pib', txt: t('Maddison, A. (2001). <i>The World Economy: A Millennial Perspective</i>, apéndice B, tabla B-21. París: OCDE.', 'Maddison, A. (2001). <i>The World Economy: A Millennial Perspective</i>, Appendix B, table B-21. Paris: OECD.') },
  wb: { g: 'pib', txt: t('Banco Mundial (2026). <i>World Development Indicators</i>: series de PIB por habitante (en dólares corrientes y constantes, y en paridad de poder adquisitivo), consulta del 9 de septiembre de 2026.', 'World Bank (2026). <i>World Development Indicators</i>: GDP per capita series (current and constant US$, and purchasing power parity), accessed 9 September 2026.'), url: urlRef('World_Bank_WDI_2026-09-09') },
  prados_db: { g: 'idh', txt: t('Prados de la Escosura, L. (2023). <i>Augmented Human Development Index (AHDI), base de datos por países, 1870-2020</i>. Universidad Carlos III de Madrid.', 'Prados de la Escosura, L. (2023). <i>Augmented Human Development Index (AHDI), country database, 1870-2020</i>. Universidad Carlos III de Madrid.'), url: urlRef('Prados_de_la_Escosura_AHDI_2023') },
  prados_ehr: { g: 'idh', txt: t('Prados de la Escosura, L. (2021). Augmented human development in the age of globalization. <i>Economic History Review</i> 74 (4), 946-975.', 'Prados de la Escosura, L. (2021). Augmented human development in the age of globalization. <i>Economic History Review</i> 74 (4), 946-975.'), url: 'https://doi.org/10.1111/ehr.13064' },
  prados_libro: { g: 'idh', txt: 'Prados de la Escosura, L. (2022). <i>Human Development and the Path to Freedom: 1870 to the Present</i>. Cambridge University Press.', url: 'https://doi.org/10.1017/9781108769655' },
  infante: { g: 'idh', txt: t('Infante-Amate, J., Travieso, E. y Aguilera, E. (2024). Unsustainable prosperity? Decoupling wellbeing, economic growth, and greenhouse gas emissions over the past 150 years. <i>World Development</i> 184, 106754.', 'Infante-Amate, J., Travieso, E. and Aguilera, E. (2024). Unsustainable prosperity? Decoupling wellbeing, economic growth, and greenhouse gas emissions over the past 150 years. <i>World Development</i> 184, 106754.'), url: 'https://doi.org/10.1016/j.worlddev.2024.106754' },
  undp: { g: 'idh', txt: t('PNUD, Oficina del Informe sobre Desarrollo Humano (2025). <i>Human Development Report 2025</i>: series completas de los índices compuestos (1990-2023).', 'UNDP Human Development Report Office (2025). <i>Human Development Report 2025</i>: composite indices complete time series (1990-2023).'), url: urlRef('UNDP_HDR_2025') },
  vdem: { g: 'idh', txt: t('Coppedge, M., Gerring, J., Knutsen, C. H., Lindberg, S. I. y otros (2025). <i>V-Dem Country-Year Dataset</i>, versión 15 (índices de democracia liberal).', 'Coppedge, M., Gerring, J., Knutsen, C. H., Lindberg, S. I. et al. (2025). <i>V-Dem Country-Year Dataset</i>, version 15 (liberal democracy indices).'), url: urlRef('VDem_v15_2025') },
};
const ALIAS = {};
const vistas = new Map();
[...new Set([...Object.keys(WF), ...Object.keys(C.fuentes).filter((k) => C.fuentes[k].bloque === 'energia')])]
  .sort((a, b) => etiquetaFuente(a).localeCompare(etiquetaFuente(b), EN ? 'en' : 'es')).forEach((id) => {
    const w = WF[id], c = C.fuentes[id];
    const ref = REFES[id];
    const bruto = ref ? t(ref.es, ref.en) : w ? t(w.cita_es, w.cita_en) : c?.cita;
    if (!bruto) return;
    const txt = ref ? bruto : limpiaCita(bruto);
    if (vistas.has(txt)) { ALIAS['f:' + id] = vistas.get(txt); return; }
    vistas.set(txt, 'f:' + id);
    REFS['f:' + id] = { g: 'energia', txt: esc(txt), url: ref?.url || primeraUrl(w?.url) || primeraUrl(c?.url), via: w && !/por completar/i.test(w.via_lectura_es || '') ? t(w.via_lectura_es, w.via_lectura_en) : '' };
  });
const GAN_REF = {
  IIA: [t('Instituto Internacional de Agricultura (Roma): anuarios internacionales de estadística agrícola', 'International Institute of Agriculture (Rome): international yearbooks of agricultural statistics'),
    t('Instituto Internacional de Agricultura. <i>Annuaire international de statistique agricole / International Yearbook of Agricultural Statistics</i>, ediciones de 1909-21 a 1941-42-1945-46. Roma.', 'International Institute of Agriculture. <i>Annuaire international de statistique agricole / International Yearbook of Agricultural Statistics</i>, editions of 1909-21 to 1941-42-1945-46. Rome.'), 'https://catalog.hathitrust.org/Record/000051374'],
  'FAO Production Yearbook': [t('FAO: <i>Production Yearbook</i> (Anuario de producción)', 'FAO: <i>Production Yearbook</i>'),
    t('FAO. <i>Yearbook of Food and Agricultural Statistics: Production</i> y su sucesor, <i>Production Yearbook</i>, volúmenes de 1949, 1952, 1953, 1955, 1958 y 1961.', 'FAO. <i>Yearbook of Food and Agricultural Statistics: Production</i> and its successor, <i>Production Yearbook</i>, volumes of 1949, 1952, 1953, 1955, 1958 and 1961.')],
  'Statistical Abstract British Commonwealth': [t('<i>Statistical Abstract</i> de las colonias y otras posesiones británicas', '<i>Statistical Abstract</i> of the British colonies and other possessions'),
    t('Board of Trade. <i>Statistical Abstract for the several Colonial and other Possessions of the United Kingdom</i> (después, <i>British Empire</i> y <i>British Commonwealth</i>). Londres: HMSO.', 'Board of Trade. <i>Statistical Abstract for the several Colonial and other Possessions of the United Kingdom</i> (later, <i>British Empire</i> and <i>British Commonwealth</i>). London: HMSO.')],
  'CZSO Czech agriculture 1918-2024': [t('Oficina de Estadística de la República Checa: agricultura checa, 1918-2024', 'Czech Statistical Office: Czech agriculture, 1918-2024'),
    t('Český statistický úřad (2025). <i>Czech Agriculture through Statistics, 1918-2024</i>.', 'Czech Statistical Office (2025). <i>Czech Agriculture through Statistics, 1918-2024</i>.')],
  'KSH Hungary agricultural time series': [t('Oficina Central de Estadística de Hungría: series históricas agrarias', 'Hungarian Central Statistical Office: agricultural time series'),
    t('Központi Statisztikai Hivatal (2008). <i>Agrár idősorok és cenzusok</i> (series y censos agrarios).', 'Hungarian Central Statistical Office (2008). <i>Agrár idősorok és cenzusok</i> (agricultural time series and censuses).'), 'https://www.ksh.hu/docs/hun/agrar/html/'],
  'Destatis Länderbericht Mongolei 1962': [t('Oficina Federal de Estadística de Alemania: <i>Länderbericht Mongolei</i>, 1962', 'Federal Statistical Office of Germany: <i>Länderbericht Mongolei</i>, 1962'),
    t('Statistisches Bundesamt (1962). <i>Allgemeine Statistik des Auslandes. Länderberichte: Mongolei 1962</i>. Stuttgart y Maguncia: W. Kohlhammer.', 'Statistisches Bundesamt (1962). <i>Allgemeine Statistik des Auslandes. Länderberichte: Mongolei 1962</i>. Stuttgart and Mainz: W. Kohlhammer.'), 'https://www.statistischebibliothek.de'],
  'TUIK Turkey Statistical Indicators': [t('Instituto de Estadística de Turquía (TÜİK): <i>Statistical Indicators</i>', 'Turkish Statistical Institute (TÜİK): <i>Statistical Indicators</i>'),
    t('Türkiye İstatistik Kurumu, TÜİK (2012). <i>İstatistik Göstergeler / Statistical Indicators, 1923-2011</i>.', 'Turkish Statistical Institute, TÜİK (2012). <i>İstatistik Göstergeler / Statistical Indicators, 1923-2011</i>.'), 'https://kutuphane.tuik.gov.tr/pdf/0021660.pdf'],
  'Kalmanovitz Colombia 1915-1950': [t('Kalmanovitz, López y Romero: Colombia, 1915-1950', 'Kalmanovitz, López and Romero: Colombia, 1915-1950'),
    t('Kalmanovitz, S., López, E. y Romero, C. A. (1999). <i>La producción agropecuaria colombiana 1915-1950</i>. Borradores de Economía 116. Banco de la República.', 'Kalmanovitz, S., López, E. and Romero, C. A. (1999). <i>La producción agropecuaria colombiana 1915-1950</i>. Borradores de Economía 116. Banco de la República.'), 'https://doi.org/10.32468/be.116'],
};
const GAN = Object.fromEntries(Object.entries(GAN_REF).map(([k, x]) => [k, x[0]]));
Object.entries(GAN_REF).forEach(([k, [, txt, url]]) => { REFS['g:' + k] = { g: 'ganado', txt, url }; });
ALIAS['g:Mitchell IHS (xls edition)'] = 'f:mitchell_ihs';
const nombreGanado = (k) => (k === 'Mitchell IHS (xls edition)' ? t('Mitchell, International Historical Statistics (edición en Excel)', 'Mitchell, International Historical Statistics (Excel edition)') : GAN[k] || esc(k));
const NUM = new Map();
Object.keys(REFS).forEach((k, i) => NUM.set(k, i + 1));
function cita(...claves) {
  const ns = [...new Set(claves.map((k) => NUM.get(ALIAS[k] || k)).filter(Boolean))].sort((a, b) => a - b);
  return ns.length ? `<span class="cita">[${ns.map((n) => `<a href="#ref-${n}">${n}</a>`).join(', ')}]</span>` : '';
}
const citaF = (id) => cita('f:' + id);

const PRIMAP_TXT = {
  ceds_population_engine_unscaled: t('PRIMAP-hist extiende hacia atrás con la población (motor de CEDS), sin escalar.', 'PRIMAP-hist extends backwards with population (CEDS engine), unscaled.'),
  inventory_country_reported_or_gap_filled_1990_on: t('Inventario nacional informado a la ONU (o su relleno) desde 1990.', 'National inventory reported to the UN (or its gap filling) from 1990.'),
  proxy_ch4_growth_1750_1849: t('Antes de 1850, PRIMAP-hist sigue la tasa del CH4 de su misma categoría.', 'Before 1850, PRIMAP-hist follows the CH4 growth rate of the same category.'),
  'JONES:bookkeeping_models_mean_gcb2025': t('Jones y otros: media de los tres modelos de contabilidad del Global Carbon Budget (BLUE, LUCE y OSCAR).', 'Jones and others: mean of the three Global Carbon Budget bookkeeping models (BLUE, LUCE and OSCAR).'),
  inventory_faostat_or_edgar_scaled_pre1990: t('Antes de 1990, PRIMAP-hist usa el inventario, FAOSTAT o EDGAR, reescalados.', 'Before 1990, PRIMAP-hist uses the inventory, FAOSTAT or EDGAR, rescaled.'),
  ceds_population_engine_scaled_transition_25y: t('PRIMAP-hist extiende hacia atrás con la población (motor de CEDS), escalado con una transición de 25 años.', 'PRIMAP-hist extends backwards with population (CEDS engine), scaled with a 25-year transition.'),
  rcp_global_growth_1850_1889: t('De 1850 a 1889, PRIMAP-hist sigue el crecimiento mundial de los escenarios RCP.', 'From 1850 to 1889, PRIMAP-hist follows the global growth of the RCP scenarios.'),
  edgar_hyde_regional_growth_1890_1960_joint_agri_series: t('De 1890 a 1960, PRIMAP-hist sigue el crecimiento regional de EDGAR-HYDE para la agricultura.', 'From 1890 to 1960, PRIMAP-hist follows EDGAR-HYDE regional growth for agriculture.'),
  proxy_ch4_growth_1750_1849_zero_by_proxy: t('Antes de 1850, PRIMAP-hist sigue la tasa de un indicador (aquí, cero).', 'Before 1850, PRIMAP-hist follows the rate of a proxy (here, zero).'),
  proxy_co2_cat1_1750_1849: t('Antes de 1850, PRIMAP-hist sigue la tasa del CO2 de la energía.', 'Before 1850, PRIMAP-hist follows the rate of energy CO2.'),
};
function primapTxt(m) {
  const k = String(m || '').replace(/^primap:/, '');
  return PRIMAP_TXT[k] || (C.primap_base?.[k] ? t(C.primap_base[k], C.primap_base_en?.[k] || C.primap_base[k]) : '')
    || t('PRIMAP-hist lo reconstruye con su propio método: antes de 1990 prolonga, reescala o rellena a partir de otras series.', 'PRIMAP-hist reconstructs it with its own method: before 1990 it extends, rescales or fills from other series.');
}
function notaPIB(x) {
  let m;
  if ((m = x.match(/^Maddison (\d{4}) level carried with the World Bank PPP growth/))) return t(`El nivel de Maddison de ${m[1]} se prolonga con el crecimiento del PIB por habitante en paridad de poder adquisitivo del Banco Mundial.`, `The ${m[1]} Maddison level is carried forward with World Bank purchasing-power-parity GDP per capita growth.`);
  if ((m = x.match(/growth pattern, population-weighted.*growth_gdp_pc_(region_un_sub|region_maddison|world)_w(?:_(backfill|bridge))?/))) {
    const donde = { region_un_sub: t('de su subregión de las Naciones Unidas', 'of its United Nations subregion'), region_maddison: t('de su región de Maddison', 'of its Maddison region'), world: t('del mundo', 'of the world') }[m[1]];
    const cuando = m[2] === 'backfill' ? t(', antes de la primera cifra de Maddison', ', before the first Maddison figure') : m[2] === 'bridge' ? t(', en un hueco entre dos cifras de Maddison', ', in a gap between two Maddison figures') : '';
    return t(`Sigue el crecimiento, ponderado por la población, ${donde}${cuando}.`, `Follows the population-weighted growth ${donde}${cuando}.`);
  }
  if (/within-country linear interpolation/.test(x)) return t('Interpolación lineal entre dos cifras de Maddison del propio país.', 'Linear interpolation between two Maddison figures of the country itself.');
  if ((m = x.match(/World Bank PPP level .*x ([\d.]+), median Maddison\/WB ratio/))) return t(`Nivel del Banco Mundial en paridad de poder adquisitivo multiplicado por ${fmt(+m[1], 4)}, la razón mediana entre Maddison y el Banco Mundial en su subregión (o en el mundo).`, `World Bank purchasing-power-parity level multiplied by ${fmt(+m[1], 4)}, the median Maddison to World Bank ratio in its subregion (or the world).`);
  if ((m = x.match(/^Neighbours' path \(sub:([^)]+)\) from the (\d{4}) neighbour anchor, closed on the country's converted World Bank levels/))) return t(`Sigue la trayectoria de sus vecinos (${subTxt(m[1])}) desde ${m[2]} y enlaza con sus propios niveles del Banco Mundial, convertidos.`, `Follows its neighbours' path (${m[1]}) from ${m[2]} and joins its own converted World Bank levels.`);
  if ((m = x.match(/^Resource-wealth state before its first Maddison year \((\d{4})\): neighbours' path \(sub:([^)]+)\) from the (\d{4}) anchor/))) return t(`País con gran riqueza de recursos, antes de su primer año en Maddison (${m[1]}): sigue la trayectoria de sus vecinos (${subTxt(m[2])}) desde ${m[3]}.`, `Resource-rich state before its first Maddison year (${m[1]}): follows its neighbours' path (${m[2]}) from ${m[3]}.`);
  if ((m = x.match(/^Oil state without Maddison data before its first World Bank year \((\d{4})\): neighbours' path \(sub:([^)]+)\) from the (\d{4}) anchor/))) return t(`País petrolero sin cifras de Maddison, antes de su primer año en el Banco Mundial (${m[1]}): sigue la trayectoria de sus vecinos (${subTxt(m[2])}) desde ${m[3]}.`, `Oil state without Maddison figures, before its first World Bank year (${m[1]}): follows its neighbours' path (${m[2]}) from ${m[3]}.`);
  if ((m = x.match(/^No Maddison or World Bank value: population-weighted mean of the neighbours \(sub:([^)]+)\)/))) return t(`Sin cifra de Maddison ni del Banco Mundial: media de sus vecinos (${subTxt(m[1])}), ponderada por la población.`, `No Maddison or World Bank figure: population-weighted mean of its neighbours (${m[1]}).`);
  if (/^Interior gap bridged with the country's own World Bank PPP growth/.test(x)) return t('Hueco interior cubierto con el crecimiento del propio país según el Banco Mundial, cerrado en las dos cifras de Maddison que lo rodean.', 'Interior gap bridged with the country\'s own World Bank growth, closed on the two surrounding Maddison figures.');
  return '';
}
const COMP = { gdp: t('renta', 'income'), le: t('esperanza de vida', 'life expectancy'), mys: t('escolarización', 'schooling'), ldi: t('democracia liberal', 'liberal democracy') };
const VIA = { obs: t('cifra de fuente', 'source figure'), proxy: t('indicador', 'proxy'), linear: t('interpolación lineal', 'linear interpolation'), loglinear: t('interpolación a tasa constante', 'constant-rate interpolation'), trend: t('tendencia', 'trend'), regional: t('media regional', 'regional mean') };
function notaIDH(x) {
  let m;
  if ((m = x.match(/^(UN-style|Prados') formula on (components|source figures) \(([^)]*)\)/))) {
    const partes = m[3].split(',').map((s) => s.trim().split(/\s+/)).map(([c, v]) => `${COMP[c] || c} (${VIA[v] || v})`).join(', ');
    const quien = m[1] === 'UN-style' ? t('Fórmula convencional, del tipo de la del PNUD', 'Conventional, UNDP-style formula') : t('Fórmula de Prados de la Escosura', 'Prados de la Escosura\'s formula');
    return `${quien} ${t('con', 'with')} ${partes}${/weakest decides/.test(x) ? t('; la etiqueta del año la da el componente más débil', '; the year\'s label is set by the weakest component') : ''}.`;
  }
  if (/^between benchmarks: linear/.test(x)) return t('Entre dos años de referencia de Prados: interpolación lineal.', 'Between two Prados benchmark years: linear interpolation.');
  if ((m = x.match(/^(\d{4})-(\d{4}): UNDP growth from Prados (\d{4})/))) return t(`${m[1]}-${m[2]}: crecimiento del PNUD a partir de la cifra de Prados de ${m[3]}.`, `${m[1]}-${m[2]}: UNDP growth from Prados's ${m[3]} figure.`);
  if ((m = x.match(/^(\d{4}): (\d{4}) \+ mean annual change (\d{4})-(\d{4})/))) return t(`${m[1]}: cifra de ${m[2]} más el cambio medio anual de ${m[3]}-${m[4]}.`, `${m[1]}: ${m[2]} figure plus the mean annual change of ${m[3]}-${m[4]}.`);
  if ((m = x.match(/regional growth, population-weighted \((?:minerva: growth_\w+?_region_)?(un_sub|minerva|UN subregion|own region)(?:_w)?(?:(?:_|, )(backfill|bridge|before the first figure|in a gap between two figures))?\)/))) {
    const donde = /^un/i.test(m[1]) ? t('de su subregión de las Naciones Unidas', 'of its United Nations subregion') : t('de su región', 'of its region');
    const cuando = /^b.*(fill|figure)$/.test(m[2]) ? t(', antes de la primera cifra', ', before the first figure') : m[2] ? t(', en un hueco entre dos cifras', ', in a gap between two figures') : '';
    return t(`Sigue el crecimiento, ponderado por la población, ${donde}${cuando}.`, `Follows the population-weighted growth ${donde}${cuando}.`);
  }
  if ((m = x.match(/proxy state \(predecessor_([A-Z]{3})/))) return t(`Sigue al estado del que formaba parte (${nombrePais(m[1])}).`, `Follows the state it was part of (${nombrePais(m[1])}).`);
  if (/no own value: population-weighted regional mean/.test(x)) return t('Sin cifra propia: media de su subregión, ponderada por la población.', 'No figure of its own: population-weighted mean of its subregion.');
  if ((m = x.match(/^(\d{4}(?:-\d{4})?): year without UNDP HDI, linear between neighbours/))) return t(`${m[1]}: año sin IDH del PNUD; interpolación lineal entre los años vecinos.`, `${m[1]}: year without a UNDP HDI; linear interpolation between neighbouring years.`);
  if (/regional growth of years above 20, chain-linked/.test(x)) return t('Crecimiento, en su subregión o región, de los años de vida por encima de 20, encadenado.', 'Growth, in its subregion or region, of life years above 20, chain-linked.');
  if (/UNDP figure not used \(below 25 years/.test(x)) return t('Cifra del PNUD no usada (por debajo de 25 años y sin IDH del PNUD ese año): interpolación lineal.', 'UNDP figure not used (below 25 years and no UNDP HDI that year): linear interpolation.');
  return '';
}
const REGLA_GAN = {
  heads_observed: t('cabezas contadas en fuente', 'heads counted at source'),
  heads_interpolated: t('cabezas interpoladas entre años con cifra', 'heads interpolated between years with figures'),
  primap_shape_before_first: t('antes de la primera cifra de cabezas, sigue la forma de PRIMAP-hist', 'before the first head figure, it follows the PRIMAP-hist shape'),
  primap_shape_bridged_gap: t('en un hueco entre cifras de cabezas, sigue la forma de PRIMAP-hist', 'in a gap between head figures, it follows the PRIMAP-hist shape'),
  anchor_1961_from_heads_growth: t('el nivel de 1961 se enlaza con el crecimiento de las cabezas', 'the 1961 level is linked with head growth'),
};
const REGLA_GAN_EN = {
  'livestock heads observed': 'heads_observed', 'livestock heads interpolated': 'heads_interpolated',
  'PRIMAP shape before the first year': 'primap_shape_before_first', 'PRIMAP shape bridged over a gap': 'primap_shape_bridged_gap',
  'anchor of 1961 from the growth of the heads': 'anchor_1961_from_heads_growth',
};
function reglaGanado(x) {
  const r = REGLA_GAN_EN[(x.match(/rule: ([^;.]+)/) || [])[1]?.trim()] || (x.match(/rule (\w+)/) || [])[1];
  let s = REGLA_GAN[r] || '';
  const m = x.match(/observed heads: (\d+) species, (\d+) % of the 1961 CH4 weights/);
  if (s && m && r === 'heads_observed') s += t(` (${m[1]} especies con cifra, que pesan el ${m[2]} % del CH4 de 1961)`, ` (${m[1]} species with figures, weighing ${m[2]} % of 1961 CH4)`);
  return s ? ` ${mayus(s)}.` : '';
}
const BASE_AFOLU = {
  ch4_ganado: t('Cabezas de ganado por los factores de nivel 1 del IPCC 2006 (fermentación entérica y estiércol), con el nivel de PRIMAP-hist en 1961.', 'Livestock heads times IPCC 2006 Tier 1 factors (enteric fermentation and manure), with the PRIMAP-hist level in 1961.'),
  n2o_agri: t('Cabezas de ganado y cultivos por los factores de nivel 1 del IPCC 2006 (pastoreo, estiércol aplicado, términos indirectos y residuos de cosecha; el fertilizante sintético da la banda), con el nivel de PRIMAP-hist en 1961.', 'Livestock heads and crops times IPCC 2006 Tier 1 factors (grazing, applied manure, indirect terms and crop residues; synthetic fertiliser gives the band), with the PRIMAP-hist level in 1961.'),
};
const SIN_CABEZAS = [
  [/^Proxy: before 1850, the shape of PRIMAP-hist's own livestock CH4/, t('Antes de 1850 no hay cabezas contadas: sigue la forma del CH4 del ganado de PRIMAP-hist, que hacia atrás va con la población, llevada al nivel de CHE en 1850.', 'Before 1850 there are no counted heads: it follows the shape of PRIMAP-hist livestock CH4, which moves back in time with population, brought to the CHE level in 1850.')],
  [/^Proxy: PRIMAP's own criterion before 1850/, t('Antes de 1850 sigue el criterio de PRIMAP-hist: el N2O va con la variación del CH4 de su misma categoría, desde la cifra de CHE de 1850.', 'Before 1850 it follows the PRIMAP-hist criterion: N2O moves with the growth of the CH4 of the same category, from the CHE figure of 1850.')],
  [/^Proxy: PRIMAP's N2O of this category is 0 .*population of our base/, t('Antes de 1850, la guía que usa PRIMAP-hist es cero en este país: la cifra de 1850 va hacia atrás con la población.', 'Before 1850, the guide PRIMAP-hist uses is zero in this country: the 1850 figure moves back with population.')],
  [/^Proxy: PRIMAP's N2O of this category is 0/, t('Antes de 1850, la guía que usa PRIMAP-hist es cero en este país: la cifra de 1850 va hacia atrás con la forma de su CH4 del ganado.', 'Before 1850, the guide PRIMAP-hist uses is zero in this country: the 1850 figure moves back with the shape of its livestock CH4.')],
  [/^Proxy: PRIMAP's livestock CH4 .*is 0 up to its first level/, t('PRIMAP-hist da cero en este país hasta su primer nivel: ese nivel va hacia atrás con la forma de su región.', 'PRIMAP-hist gives zero in this country up to its first level: that level moves back with the shape of its region.')],
  [/^Proxy: where the livestock heads repeat one figure/, t('Donde la fuente repite la misma cifra de cabezas, sigue la forma del CH4 del ganado de PRIMAP-hist.', 'Where the source repeats the same head figure, it follows the shape of PRIMAP-hist livestock CH4.')],
];
function notaAFOLU(clave, f, x) {
  if (f.e === 'pub_est') return primapTxt(f.m);
  if (f.e === 'pub') return f.s === 'jones_2025_national_contributions' ? t('Jones y otros, tal como se publica.', 'Jones and others, as published.')
    : String(f.s).startsWith('andrew_peters') ? t('Global Carbon Project, tal como se publica.', 'Global Carbon Project, as published.')
      : t('PRIMAP-hist con el inventario nacional, tal como se publica.', 'PRIMAP-hist with the national inventory, as published.');
  if (f.e !== 'est') return C.estados[f.e] ? t(C.estados[f.e].x, C.estados[f.e].xn) : '';
  if (BASE_AFOLU[clave]) return (SIN_CABEZAS.find(([re]) => re.test(x)) || [])[1] || BASE_AFOLU[clave] + reglaGanado(x);
  if (clave === 'co2_suelo') return t('Cambio del carbono de la vegetación de LUH2 (media de 20 años), anclado en 1850 al nivel de Jones y otros, con la banda de tres modelos de contabilidad.', 'LUH2 vegetation carbon change (20-year mean), anchored in 1850 to the Jones and others level, with the band of three bookkeeping models.');
  if (clave === 'ch4_energia') return t('Metano de la energía de PRIMAP-hist con el fugitivo sustituido: el de las minas de carbón, donde se sustituye (en los demás países queda el de PRIMAP-hist), sigue la energía de CHE, y el del petróleo y el gas, el petróleo y el gas de CHE, por lo general con el nivel de PRIMAP-hist en 1970.', 'PRIMAP-hist energy methane with fugitive emissions replaced: coal-mining fugitives, where replaced (elsewhere the PRIMAP-hist figure stays), follow CHE energy, and oil and gas fugitives follow CHE oil and gas, generally at the PRIMAP-hist level of 1970.');
  if (clave === 'co2_fosil' && f.m === 'growth_proxy') return t('Consumo aparente de energía por los factores del IPCC, enlazado con el GCP.', 'Apparent energy consumption times IPCC factors, linked to GCP.');
  if (/_total$/.test(clave) || /^derived/.test(f.m || '')) return t('Suma de sus componentes, con la parte que reconstruye CHE.', 'Sum of its components, including the part rebuilt by CHE.');
  return etiquetaMetodo(f.m);
}
function notaPublica(clave, f, det) {
  const x = f.n >= 0 ? det?.notas_en?.[f.n] || det?.notas?.[f.n] || '' : '';
  if (clave === 'pib_pc') return x ? notaPIB(x) : '';
  if (['idh', 'idha', 'vida', 'escuela'].includes(clave)) return x ? notaIDH(x) : '';
  if (/^(co2|ch4|n2o)_/.test(clave)) return notaAFOLU(clave, f, x);
  return '';
}
function grupos(fs, clave, det) {
  const out = new Map();
  fs.forEach((f) => {
    if (f.v == null || f.e === 'sin') return;
    const nota = notaPublica(clave, f, det);
    const k = `${claseDe(f)}|${f.e}|${f.s}|${f.m}|${nota}`;
    let g = out.get(k);
    if (!g) { g = { f, nota, spans: [], n: 0 }; out.set(k, g); }
    const ult = g.spans[g.spans.length - 1];
    if (ult && ult[1] === f.y - 1) ult[1] = f.y; else g.spans.push([f.y, f.y]);
    g.n++;
  });
  return [...out.values()].sort((a, b) => a.spans[0][0] - b.spans[0][0]);
}
const chipClase = (k, e) => `<span class="chip ${e === 'cero_regla' ? 'rayado-gris' : k === 'sin' ? 'vacio' : ''}" style="background-color:${COLOR_CLASE[k] || '#fff'}"></span>`;
const claseYDetalle = (f) => { const d = detalleEstado(f); return esc(nombreClase(claseDe(f))) + (d ? `<small class="nota"> · ${esc(d)}</small>` : ''); };
const comoTxt = (g, base) => { const n = g.nota || ''; if (base && n.startsWith(base)) return esc(n.slice(base.length).trim()) || t('Sin regla añadida.', 'No added rule.'); return esc(n) || (g.f.m ? esc(etiquetaMetodo(g.f.m)) : '—'); };
const tablaGrupos = (gs, { conFuente = true, base = '' } = {}) => `${base && gs.some((g) => (g.nota || '').startsWith(base)) ? `<p class="base-met"><b>${t('Calculado por CHE', 'Computed by CHE')}:</b> ${esc(base)} ${t('Cada fila dice qué se hizo en esos años.', 'Each row says what was done in those years.')}</p>` : ''}<div class="tabla-desliza"><table class="che grupos"><thead><tr><th>${t('Años', 'Years')}</th><th>${t('Etiqueta', 'Label')}</th>${conFuente ? `<th>${t('Fuente o método', 'Source or method')}</th>` : ''}<th>${t('Cómo', 'How')}</th></tr></thead><tbody>
  ${gs.map((g) => `<tr><td class="anios">${spansTxt(g.spans)}<small>${g.n} ${g.n === 1 ? t('año', 'year') : t('años', 'years')}</small></td><td>${chipClase(claseDe(g.f), g.f.e)}${claseYDetalle(g.f)}</td>${conFuente ? `<td>${g.f.s ? esc(etiquetaFuente(g.f.s)) : esc(etiquetaMetodo(g.f.m))}</td>` : ''}<td>${comoTxt(g, base)}</td></tr>`).join('')}
  </tbody></table></div>`;

function grafSerie(cont, o) {
  const serieT = o.capas.flatMap((c) => c.filas.filter((f) => f.v != null && f.e !== 'sin'));
  if (!serieT.length) { cont.innerHTML = `<p class="nota">${t('Sin cifras.', 'No figures.')}</p>`; return; }
  const dibuja = () => {
    cont.innerHTML = '';
    const W = Math.max(300, cont.clientWidth), H = o.alto || 270, m = { t: 26, r: 14, b: 26, l: 58 };
    const x0 = per.a, x1 = per.b, dentro = (f) => f.y >= x0 && f.y <= x1;
    const todas = serieT.filter(dentro);
    const vals = [...todas.map((f) => f.v), ...todas.map((f) => f.hi).filter((v) => v != null), ...todas.map((f) => f.lo).filter((v) => v != null),
      ...(o.refs || []).flatMap((r) => r.filas.filter((f) => !per.acotado || dentro(f)).map(r.acc).filter((v) => v != null))];
    if (!vals.length) { cont.innerHTML = `<p class="nota">${t('Sin cifras en estos años.', 'No figures in these years.')}</p>`; return; }
    const x = d3.scaleLinear().domain([x0, x1]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([Math.min(0, d3.min(vals)), d3.max(vals) * 1.05 || 1]).nice().range([H - m.b, m.t]);
    const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
    svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat(''));
    svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Math.min(10, Math.round(W / 85))).tickFormat(d3.format('d')).tickSizeOuter(0));
    svg.append('g').attr('class', 'eje').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => fmt(v)).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
    svg.append('text').attr('class', 'rotulo').attr('x', m.l + 6).attr('y', 12).text(o.unidad || '');
    const av = avisosDe(o.avisos || [], x0, x1);
    franjaAvisos(svg, x, H - m.b, av, x0, x1);
    ponerCaja(cont, av, { franja: true });
    const linea = d3.line().x((d) => x(d[0])).y((d) => y(d[1]));
    const princ = o.capas.find((c) => c.principal);
    if (princ && princ.filas.some((f) => f.lo != null && f.hi != null && f.lo !== f.hi)) {
      svg.append('path').datum(princ.filas.filter((f) => f.y >= x0 && f.y <= x1)).attr('fill', princ.color).attr('opacity', 0.17)
        .attr('d', d3.area().defined((f) => f.lo != null && f.hi != null).x((f) => x(f.y)).y0((f) => y(f.lo)).y1((f) => y(f.hi)));
    }
    (o.refs || []).forEach((r) => {
      const pts = r.filas.filter((f) => r.acc(f) != null && f.y >= x0 && f.y <= x1).map((f) => [f.y, r.acc(f)]);
      if (pts.length > 1) svg.append('path').attr('d', linea(pts)).attr('fill', 'none').attr('stroke', r.color || COL.gris).attr('stroke-width', r.ancho || 1.6).attr('stroke-dasharray', r.dash || null);
    });
    o.capas.forEach((c) => {
      const fs = c.filas.filter((f) => f.y >= x0 && f.y <= x1);
      if (c.principal) {
        let cur = null;
        const trs = [];
        fs.forEach((f) => {
          if (f.v == null || f.e === 'sin') { cur = null; return; }
          const d = claseDe(f);
          if (!cur || cur.d !== d) { const prev = cur && cur.pts[cur.pts.length - 1]; cur = { d, pts: prev ? [prev] : [] }; trs.push(cur); }
          cur.pts.push([f.y, f.v]);
        });
        trs.forEach((tr) => {
          if (tr.pts.length < 2) { svg.append('circle').attr('cx', x(tr.pts[0][0])).attr('cy', y(tr.pts[0][1])).attr('r', 2.4).attr('fill', c.color); return; }
          svg.append('path').attr('d', linea(tr.pts)).attr('fill', 'none').attr('stroke', c.color).attr('stroke-width', TRAZO_CLASE[tr.d][0]).attr('stroke-dasharray', TRAZO_CLASE[tr.d][1]).attr('stroke-linejoin', 'round');
        });
      } else {
        const ok = fs.filter((f) => f.v != null && f.e !== 'sin');
        svg.append('path').attr('d', d3.line().defined((f) => f.v != null && f.e !== 'sin').x((f) => x(f.y)).y((f) => y(f.v))(fs)).attr('fill', 'none').attr('stroke', c.color).attr('stroke-width', c.ancho || 1.6).attr('stroke-dasharray', c.dash || null);
        if (c.marcaObs) ok.filter((f) => f.e === 'obs').forEach((f) => svg.append('circle').attr('cx', x(f.y)).attr('cy', y(f.v)).attr('r', 3.4).attr('fill', c.color).attr('stroke', '#fff').attr('stroke-width', 1.2));
      }
    });
    const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', COL.tinta).style('display', 'none');
    const pts = svg.append('g');
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('mousemove', (ev) => {
        const yr = Math.round(x.invert(d3.pointer(ev)[0]));
        regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
        pts.selectAll('*').remove();
        let h = `<b>${yr}</b>`;
        o.capas.forEach((c) => {
          const f = c.filas.find((q) => q.y === yr);
          if (!f || f.v == null || f.e === 'sin') return;
          pts.append('circle').attr('cx', x(yr)).attr('cy', y(f.v)).attr('r', 3.8).attr('fill', esEstimada(f) ? '#fff' : c.color).attr('stroke', c.color).attr('stroke-width', 2);
          h += `<div class="t-proc"><span class="t-cuad" style="background:${c.color}"></span>${c.label}: <b class="t-num">${fmt(f.v)}</b><br>${claseHTML(f)}${f.s ? ` · ${esc(etiquetaFuente(f.s))}` : ''}${o.desc && c.principal ? `<br><span class="t-det">${esc(o.desc(f))}</span>` : ''}${f.lo != null && f.hi != null && f.lo !== f.hi ? `<br><span class="t-det">${t('Banda', 'Band')}: ${fmt(f.lo)} – ${fmt(f.hi)}</span>` : ''}</div>`;
        });
        (o.refs || []).forEach((r) => { const f = r.filas.find((q) => q.y === yr); if (f && r.acc(f) != null) h += `<div class="t-proc" style="opacity:.85">${r.label}: ${fmt(r.acc(f))}</div>`; });
        tip(h + tipAvisos(o.avisos || [], yr), ev);
      })
      .on('mouseleave', () => { regla.style('display', 'none'); pts.selectAll('*').remove(); tip(null); });
  };
  const per = mandoPeriodo(cont, { min: d3.min(serieT, (f) => f.y), max: d3.max(serieT, (f) => f.y), alCambiar: dibuja });
  vivo(cont, dibuja);
}

function tiras(cont, series) {
  vivo(cont, () => {
    cont.innerHTML = '';
    const W = Math.max(300, cont.clientWidth), fila = 14, gap = 6, lab = Math.min(200, W * 0.34);
    const x0 = d3.min(series, (s) => s.filas.find((f) => f.e !== 'sin')?.y ?? Infinity);
    const x1 = d3.max(series, (s) => s.filas[s.filas.length - 1].y);
    if (!isFinite(x0)) { cont.innerHTML = `<p class="nota">${t('Sin cifras.', 'No figures.')}</p>`; return; }
    const H = series.length * (fila + gap) + 24;
    const x = d3.scaleLinear().domain([x0, x1 + 1]).range([lab, W - 8]);
    const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
    const id = pid();
    patron(svg, id, '#a9a397', 1);
    series.forEach((s, i) => {
      const g = svg.append('g').attr('transform', `translate(0,${i * (fila + gap)})`);
      g.append('text').attr('x', lab - 8).attr('y', fila - 3).attr('text-anchor', 'end').attr('class', 'rotulo').text(s.label);
      g.append('rect').attr('x', lab).attr('y', 0).attr('width', W - 8 - lab).attr('height', fila).attr('fill', '#fff').attr('stroke', COL.tinta).attr('stroke-width', 0.8);
      const fs = s.filas.filter((f) => f.y >= x0);
      let ini = null;
      fs.forEach((f, k) => {
        const sig = fs[k + 1];
        if (ini == null) ini = f;
        if (!sig || sig.e !== f.e || claseDe(sig) !== claseDe(f) || sig.s !== f.s || sig.m !== f.m) {
          if (f.e !== 'sin') {
            const h = `<b>${esc(s.label)}</b><br>${ini.y}${f.y !== ini.y ? '–' + f.y : ''}<br>${claseHTML(f)}${f.s ? `<br>${esc(etiquetaFuente(f.s))}` : ''}${f.m ? `<br>${t('Método', 'Method')}: ${esc(etiquetaMetodo(f.m))}` : ''}`;
            g.append('rect').attr('x', x(ini.y)).attr('y', 0.5).attr('width', Math.max(0.7, x(f.y + 1) - x(ini.y))).attr('height', fila - 1)
              .attr('fill', f.e === 'cero_regla' ? `url(#${id})` : COLOR_CLASE[claseDe(f)] || COL.gris)
              .on('mousemove', (ev) => tip(h, ev)).on('mouseleave', () => tip(null));
          }
          ini = null;
        }
      });
    });
    svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${series.length * (fila + gap)})`).call(d3.axisBottom(x).ticks(Math.min(10, Math.round((W - lab) / 70))).tickFormat(d3.format('d')).tickSizeOuter(0));
  });
}
function barra100(segs, titulo) {
  const tot = d3.sum(segs, (s) => s.v);
  const ss = segs.filter((s) => s.v > 0);
  return `<div class="b100">${titulo ? `<p class="b100-t">${titulo}</p>` : ''}<div class="b100-barra">${ss.map((s) => `<i class="${s.rayado ? 'rayado' : ''}${s.vacio ? ' vacio' : ''}" style="flex:${s.v} 0 0;background-color:${s.color}" data-tip="${esc(`<b>${s.label}</b><br>${fmt(s.v, 0)} · ${pc(s.v, tot)}`)}"></i>`).join('')}</div>
    <ul class="b100-ley">${ss.map((s) => `<li><i class="cuad${s.rayado ? ' rayado' : ''}${s.vacio ? ' vacio' : ''}" style="background-color:${s.color}"></i><span>${s.label}</span><b>${pc(s.v, tot)}</b><small>${fmt(s.v, 0)}</small></li>`).join('')}</ul></div>`;
}

function abrirPagina(src, pie) {
  const m = document.createElement('div');
  m.className = 'visor';
  m.setAttribute('role', 'dialog');
  m.innerHTML = `<div class="visor-caja"><button type="button" class="visor-x" aria-label="${t('Cerrar', 'Close')}">×</button><img src="${esc(src)}" alt="${esc(pie)}"><p>${pie}</p></div>`;
  const cerrar = () => { m.remove(); document.removeEventListener('keydown', teclas); };
  const teclas = (e) => { if (e.key === 'Escape') cerrar(); };
  m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('.visor-x')) cerrar(); });
  document.addEventListener('keydown', teclas);
  document.body.append(m);
}

const CITAS_FICHA = Object.entries(WF).flatMap(([id, w]) => (REFES[id] ? [[w.cita_es, REFES[id].es], [w.cita_en, REFES[id].en]] : []))
  .filter(([a]) => /por completar|to be completed/i.test(a || '')).sort((a, b) => b[0].length - a[0].length);
function limpiaFicha(md) {
  return CITAS_FICHA.reduce((x, [a, b]) => x.replaceAll(a, b), md)
    .replace(/ (?:y, si falta una, se escribe «por completar»|and, where one is missing, «to be completed» is written)/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/\bF\d+:[A-Z0-9+-]+/g, '').replace(/\S*\.(parquet|csv|py|xlsx?)\b/g, '')
    .replace(/sha256[=:]?\s*[0-9a-f]*/gi, '')
    .replace(/\bserie sellada de\b/g, 'serie de').replace(/\bsealed series of\b/g, 'series of');
}
function fichaHTML(md) {
  const inl = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,;:]|$)/g, '$1<i>$2</i>')
    .replace(/(https?:\/\/[^\s<]+[^\s<.,;)])/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  const tabla = (rows) => {
    const celdas = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    const [cab, , ...cuerpo] = rows;
    const num = (c) => (/^[−+-]?[\d.,\s]+(?:\s*[-–]\s*[\d.,]+)?$/.test(c) && !/^\d{4}\s*[-–]\s*\d{4}$/.test(c)) || c === '-' || c === '—';
    return `<div class="tabla-desliza"><table class="che"><thead><tr>${celdas(cab).map((c) => `<th>${inl(c)}</th>`).join('')}</tr></thead><tbody>${cuerpo.map((r) => `<tr>${celdas(r).map((c) => `<td${num(c) ? ' class="n"' : ''}>${inl(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  };
  const out = [];
  let abierto = false, lista = false, tab = null;
  const cierra = () => { if (lista) { out.push('</ul>'); lista = false; } if (tab) { out.push(tabla(tab)); tab = null; } };
  md.split(/\r?\n/).forEach((l) => {
    const s = l.trim();
    let m;
    if (s.startsWith('|')) { if (lista) { out.push('</ul>'); lista = false; } (tab ||= []).push(s); return; }
    if (tab) { out.push(tabla(tab)); tab = null; }
    if ((m = s.match(/^#\s+(.*)/))) { cierra(); return; }
    if ((m = s.match(/^##\s+(.*)/))) { cierra(); if (abierto) out.push('</div></details>'); out.push(`<details><summary>${inl(m[1])}</summary><div class="cuerpo">`); abierto = true; return; }
    if ((m = s.match(/^###\s+(.*)/))) { cierra(); out.push(`<h5>${inl(m[1])}</h5>`); return; }
    if ((m = s.match(/^#{4,}\s+(.*)/))) { cierra(); out.push(`<h6>${inl(m[1])}</h6>`); return; }
    if ((m = s.match(/^[-*]\s+(.*)/))) { if (!lista) { out.push('<ul>'); lista = true; } out.push(`<li>${inl(m[1])}</li>`); return; }
    if (!s) { if (lista) { out.push('</ul>'); lista = false; } return; }
    if (lista) { out.push('</ul>'); lista = false; }
    out.push(`<p>${inl(s)}</p>`);
  });
  cierra();
  if (abierto) out.push('</div></details>');
  return out.join('');
}

function resumenDoble(md) {
  const parrafo = (re) => {
    const m = md.match(re);
    const p = m ? (md.slice(m.index + m[0].length).trimStart().split(/\n\s*\n/)[0] || '').trim() : '';
    return /^[#|-]/.test(p) ? '' : p.replace(/\s*\n\s*/g, ' ');
  };
  const intro = parrafo(/^###\s+(?:Correcciones que hacemos|Corrections we make)\b.*$/m);
  const cifras = parrafo(/^####\s+(?:Cuánto pesa|How much it weighs)\b.*$/m);
  const titular = (intro.match(/^.*?[.)](?:\.)?(?=\s|$)/) || [''])[0].replace(/\)$/, ').');
  return titular && cifras ? { titular: /\.$/.test(titular) ? titular : `${titular}.`, cifras } : null;
}

const PARTES = [
  ['energia', t('Energía fósil', 'Fossil energy')], ['afolu', 'AFOLU'], ['pib', t('PIB', 'GDP')], ['idh', t('IDH', 'HDI')], ['general', t('General', 'General')],
];
const Q = new URLSearchParams(location.search);
const ANCLA0 = location.hash.slice(1);
const ST = {
  iso: porIso.has(Q.get('pais')) ? Q.get('pais') : 'ESP',
  parte: PARTES.some(([k]) => k === Q.get('parte')) ? Q.get('parte') : 'energia',
  serie: Q.get('serie') || null,
  vs: Q.get('vs') === 'usadas' ? 'usadas' : 'completas',
  desde: /^\d{4}$/.test(Q.get('desde') || '') ? +Q.get('desde') : null,
  hasta: /^\d{4}$/.test(Q.get('hasta') || '') ? +Q.get('hasta') : null,
};
function guardaURL() {
  const q = new URLSearchParams({ pais: ST.iso, parte: ST.parte });
  if (ST.parte === 'energia' && ST.serie) q.set('serie', ST.serie);
  if (ST.parte === 'energia' && ST.vs === 'usadas') q.set('vs', 'usadas');
  if (ST.parte === 'energia' && ST.desde != null) q.set('desde', ST.desde);
  if (ST.parte === 'energia' && ST.hasta != null) q.set('hasta', ST.hasta);
  if (ST.parte === 'energia') {
    if (GCPV.ventana === 'todo') q.set('gcp', 'todo');
    if (GCPV.dif === 'mt') q.set('gcpd', 'mt');
  }
  history.replaceState(null, '', `?${q}`);
}
const regiones = d3.groups(indice.slice().sort((a, b) => nombre(a).localeCompare(nombre(b), EN ? 'en' : 'es')), (p) => p.regm || '')
  .sort((a, b) => (a[0] ? 0 : 1) - (b[0] ? 0 : 1) || a[0].localeCompare(b[0]));
raiz.insertAdjacentHTML('beforeend', `
  <section class="intro">
    <div class="intro-txt">
      <p class="lede">${t(`Esta página cuenta, país a país, de dónde sale cada cifra de CHE. Elija un país y, arriba de su ficha, una parte: la <b>energía fósil</b> (las fuentes una a una, las series de todas las fuentes comparadas, cuál se eligió en cada tramo y por qué, cómo se rellenaron los huecos y ejemplos en la página impresa), la <b>agricultura, el ganado y el suelo</b> (AFOLU) frente a PRIMAP-hist, el <b>PIB</b>, que es esencialmente Maddison completado, y el <b>IDH</b>, reestimado desde los componentes de Prados de la Escosura. La pestaña «General» reúne lo que vale para todos los países.`,
        `This page tells, country by country, where every CHE figure comes from. Choose a country and, at the top of its sheet, a part: <b>fossil energy</b> (sources one by one, all candidates compared, which one was chosen in each span and why, how gaps were filled and examples on the printed page), <b>agriculture, livestock and land</b> (AFOLU) against PRIMAP-hist, <b>GDP</b>, which is essentially Maddison completed, and the <b>HDI</b>, re-estimated from Prados de la Escosura's components. The "General" tab gathers what applies to every country.`)}</p>
      <p class="nota">${t('Todas las cifras de emisiones son una versión de trabajo: todavía no se han revisado ni publicado.', 'All emissions figures are a working version: they have not yet been reviewed or published.')}</p>
    </div>
    <div class="selector">
      <div class="buscador"><span class="lupa">${t('PAÍS', 'COUNTRY')}</span><input id="m-buscar" type="search" placeholder="${t('España, Japón, Argentina…', 'Spain, Japan, Argentina…')}" autocomplete="off" aria-label="${t('Buscar país', 'Search country')}"></div>
      <div class="sugerencias" id="m-sug"></div>
      <details class="todos"><summary>${t(`Todos los países y territorios (${indice.length})`, `All countries and territories (${indice.length})`)}</summary>
        <div class="todos-rej">${regiones.map(([r, ps]) => `<div><h4>${r ? (REGM[r] ? t(REGM[r][0], REGM[r][1]) : esc(r)) : t('Otros territorios', 'Other territories')}</h4>${ps.map((p) => `<button type="button" data-iso="${p.iso3}">${esc(nombre(p))}</button>`).join('')}</div>`).join('')}</div>
      </details>
    </div>
  </section>
  <section id="ficha" class="ficha"></section>
  <details id="refs" class="refs"><summary>${t(`Referencias (${NUM.size})`, `References (${NUM.size})`)}</summary>
    <p class="nota">${t('Todas las fuentes y trabajos citados en las fichas, con números fijos.', 'All sources and works cited in the sheets, with fixed numbers.')}</p>
    <ol class="biblio">${[...NUM.entries()].map(([k, n]) => {
      const r = REFS[k];
      return `<li id="ref-${n}"><span class="bn">${n}</span><div><span class="tema">${GRUPO[r.g] || ''}</span> ${r.txt}${r.url ? ` <a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.url.replace(/^https?:\/\//, ''))}</a>` : ''}${r.via ? `<br><small>${t('Cómo se leyó', 'How it was read')}: ${esc(r.via)}</small>` : ''}</div></li>`;
    }).join('')}</ol>
  </details>`);
const inp = document.getElementById('m-buscar'), sug = document.getElementById('m-sug');
function sugerir() {
  const q = sinTildes(inp.value.trim());
  const ps = q ? indice.filter((p) => sinTildes(p.es).includes(q) || sinTildes(p.en).includes(q) || p.iso3.toLowerCase() === q).slice(0, 8) : [];
  sug.innerHTML = ps.map((p) => `<button type="button" data-iso="${p.iso3}">${esc(nombre(p))}</button>`).join('');
  return ps;
}
inp.addEventListener('input', sugerir);
inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const ps = sugerir(); if (ps[0]) elegirPais(ps[0].iso3); } });
raiz.querySelector('.intro').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-iso]');
  if (!b) return;
  raiz.querySelector('.todos').open = false;
  elegirPais(b.dataset.iso);
});
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#ref-"]');
  if (!a) return;
  e.preventDefault();
  const refs = document.getElementById('refs');
  refs.open = true;
  const li = document.querySelector(a.getAttribute('href'));
  li?.scrollIntoView({ block: 'center' });
  li?.classList.add('marcada');
  setTimeout(() => li?.classList.remove('marcada'), 1800);
});
function elegirPais(iso) {
  ST.iso = iso;
  ST.serie = null;
  ST.desde = ST.hasta = null;
  inp.value = '';
  sug.innerHTML = '';
  pintaFicha().then(() => document.getElementById('ficha').scrollIntoView({ block: 'start' }));
}

let DOC = null;
async function pintaFicha() {
  const iso = ST.iso;
  const ficha = document.getElementById('ficha');
  ficha.innerHTML = `<p class="cargando">${t('Cargando…', 'Loading…')}</p>`;
  const [core, det, tab] = await Promise.all([
    cargar(`paises/${iso}.json`).catch(() => null),
    cargar(`paises/${iso}.det.json`).catch(() => null),
    enWiki.has(iso) ? cargar(`wiki/tablas/${iso}.json`).catch(() => null) : null,
  ]);
  DOC = { iso, core, det, tab };
  const S = core?.series || {};
  const fs = (k) => (S[k] ? filas(S[k]) : []);
  const nFuentes = tab ? new Set(tab.fuentes_por_pais.map((r) => r.fuente_id)).size : 0;
  const pp = tab?.paises?.[0];
  const gan = fs('ch4_ganado').filter((f) => f.e === 'est');
  const pib = fs('pib_pc').filter((f) => f.v != null);
  const pibObs = pib.filter((f) => f.e === 'obs').length;
  const bench = fs('idha').filter((f) => f.e === 'obs').length;
  const clave = {
    energia: nFuentes ? t(`${nFuentes} fuentes · ${pp.anio_desde}-${pp.anio_hasta}`, `${nFuentes} sources · ${pp.anio_desde}-${pp.anio_hasta}`) : t('sin ficha de energía', 'no energy sheet'),
    afolu: gan.length ? t(`CH4 del ganado calculado por CHE ${gan[0].y}-${gan[gan.length - 1].y}`, `livestock CH4 computed by CHE ${gan[0].y}-${gan[gan.length - 1].y}`) : t('tomado de PRIMAP-hist', 'taken from PRIMAP-hist'),
    pib: pib.length ? t(`${pc(pibObs, pib.length, 0)} de los años, de Maddison`, `${pc(pibObs, pib.length, 0)} of years from Maddison`) : t('sin PIB', 'no GDP'),
    idh: bench ? t(`${bench} años de referencia de Prados`, `${bench} Prados benchmark years`) : t('IDH (CHE)', 'HDI (CHE)'),
    general: t('leer una cifra, unidades, responsabilidad', 'reading a figure, units, responsibility'),
  };
  ficha.innerHTML = `<header class="ficha-cab">
      <p class="etiqueta">${t('Metodología · país a país', 'Methods · country by country')}</p>
      <div class="ficha-tit"><h2>${esc(nombrePais(iso))}</h2><a class="boton" href="pais.html?iso=${iso}">${t('ver sus series', 'see its series')} →</a></div>
      <nav class="partes" aria-label="${t('Partes de la ficha', 'Parts of the sheet')}">${PARTES.map(([k, l]) => `<button type="button" data-parte="${k}" aria-pressed="${k === ST.parte}"><b>${l}</b><small>${clave[k]}</small></button>`).join('')}</nav>
    </header>
    <div id="parte" class="parte"></div>`;
  ficha.querySelector('.partes').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-parte]');
    if (!b) return;
    ST.parte = b.dataset.parte;
    ficha.querySelectorAll('.partes button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    pintaParte();
  });
  await pintaParte();
}
async function pintaParte() {
  guardaURL();
  const cont = document.getElementById('parte');
  cont.innerHTML = '';
  const f = { energia: parteEnergia, afolu: parteAfolu, pib: partePib, idh: parteIdh, general: parteGeneral }[ST.parte];
  await f(cont);
}
const cabParte = (titulo, lede, secs) => { let n = 0; return `<h3 class="parte-tit">${titulo}</h3>${lede ? `<p class="lede">${lede}</p>` : ''}
  ${secs?.length ? `<nav class="indice-parte">${secs.map(([id, l, extra]) => { if (extra) return `<a href="#${id}" class="rev">${l}</a>`; n += 1; return `<a href="#${id}"><i>${n}</i>${l}</a>`; }).join('')}</nav>` : ''}`; };
const secH = (id, n, titulo) => `<h4 class="sec${n ? '' : ' rev'}" id="${id}">${n ? `<span>${n}</span>` : ''}${titulo}</h4>`;
function enlazaIndice(cont) {
  cont.querySelectorAll('.indice-parte a, a.salta').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); cont.querySelector(a.getAttribute('href'))?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }));
}

const COMB = [['carbon', 'coal', t('carbón', 'coal')], ['petroleo', 'oil', t('petróleo', 'oil')], ['gas', 'gas', t('gas natural', 'natural gas')]];
const LIC = { redistribuible_citando: [t('publicable citando', 'publishable with citation'), 'si'], citar_sin_redistribuir: [t('citar sin redistribuir', 'cite, do not redistribute'), 'medio'], serie_citando: [t('citar, sin su tabla completa', 'cite, full table not offered'), 'medio'], solo_grafica: [t('solo en la gráfica', 'chart only'), 'no'], solo_interno: [t('solo uso interno', 'internal use only'), 'no'], sin_decidir: [t('licencia sin decidir', 'licence not decided'), 'pend'] };
const hecho = (x) => (/por completar|to be completed/i.test(x || '') ? t('sin documentar todavía', 'not documented yet') : x || '');
const lecturaFuente = (id) => { const w = WF[id], c = C.fuentes[id] || {}; return { via: hecho(w ? t(w.via_lectura_es, w.via_lectura_en) : c.lectura), error: w ? t(w.tasa_error_es, w.tasa_error_en) : c.error || '', lic: c.licencia || w?.licencia_clase || '', licTxt: w ? t(w.licencia_es, w.licencia_en) : '' }; };
const badgeLic = (id) => { const l = lecturaFuente(id); const b = LIC[l.lic]; return b ? `<span class="lic ${b[1]}" title="${esc(l.licTxt || b[0])}">${b[0]}</span>` : ''; };
const FLUJO = [['prod', 'production', t('producción', 'production')], ['imp', 'imports', t('importaciones', 'imports')], ['exp', 'exports', t('exportaciones', 'exports')], ['cons', 'apparent_consumption', t('consumo aparente', 'apparent consumption')], ['bunk', 'bunkers', t('búnkeres', 'bunkers')]];
const segsClase = (fs) => { const n = d3.rollup(fs.filter((f) => f.v != null && f.e !== 'sin'), (v) => v.length, claseDe); return ORDEN_CLASES.filter((k) => n.get(k)).map((k) => ({ label: esc(nombreClase(k)), v: n.get(k), color: COLOR_CLASE[k] })); };
const detalleClases = (fs) => { const n = d3.rollups(fs.filter((f) => f.v != null && f.e !== 'sin' && detalleEstado(f)), (v) => v.length, (f) => detalleEstado(f)).sort((a, z) => z[1] - a[1]); return n.length ? `<p class="nota">${t('Por dentro', 'In detail')}: ${n.map(([d, k]) => `${esc(d)}, ${fmt(k, 0)}`).join('; ')}.</p>` : ''; };
const PAL_F = [COL.naranja, COL.azul, COL.antorcha, COL.suelo, COL.ganado, COL.noche, COL.naranjaH];
const DETALLE_PAISES = new Set(['CAN', 'DEU', 'ESP', 'FRA', 'GBR', 'ITA', 'NLD', 'PRT', 'SWE', 'URY', 'USA']);
const hayDetalle = (iso, tab) => DETALLE_PAISES.has(iso) || !!enWiki.get(iso)?.detalle || Object.entries(tab || {}).some(([k, v]) => k.startsWith('detalle_ehp_comparacion') && Array.isArray(v) && v.length > 0);
const cargarDetalle = (iso, tab) => (hayDetalle(iso, tab) ? cargar(`wiki/detalle/${iso}.json`).catch(() => null) : Promise.resolve(null));
const numL = (v, d = 3) => (v == null || !isFinite(v) ? '—' : v.toLocaleString(EN ? 'en-GB' : 'es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }));
const numImp = (v) => v.toLocaleString(EN ? 'en-GB' : 'es-ES', { maximumSignificantDigits: 12 });
const porUnidad = ([lo, hi]) => {
  const [k, u] = hi * 1e6 < 1000 ? [1e6, 'GJ'] : hi * 1e3 < 1000 ? [1e3, 'TJ'] : hi < 1000 ? [1, 'PJ'] : [1e-3, 'EJ'];
  const n = (v) => (v * k).toLocaleString(EN ? 'en-GB' : 'es-ES', { maximumSignificantDigits: 4 });
  return n(lo) === n(hi) ? `${n(lo)} ${u}` : `${n(lo)}–${n(hi)} ${u}`;
};
const RAZ_MIN = 0.5, RAZ_MAX = 2;
const COL_EHP = { coal: COL.tinta, oil: COL.naranja, gas: COL.azul };
const ETQ_EHP = { coal: t('carbón', 'coal'), oil: t('petróleo', 'oil'), gas: t('gas natural', 'natural gas') };
const ORD_EHP = ['coal', 'oil', 'gas'];
const CLASE_EHP = { cuadra: [t('cuadra', 'matches'), 'si'], moderada: [t('difiere menos del 15 %', 'differs by less than 15 %'), 'medio'], no: [t('no cuadra', 'does not match'), 'no'], pocos: [t('menos de cinco años comparados', 'fewer than five years compared'), 'pend'] };
const conArranque = (s) => { const i = s.indexOf(':'); return i > 0 && i <= 72 && !s.slice(0, i).includes('.') ? `<b>${esc(s.slice(0, i + 1))}</b>${esc(s.slice(i + 1))}` : esc(s); };

function rangoSVG(r) {
  const W = 150, H = 18, x = d3.scaleLog().domain([RAZ_MIN, RAZ_MAX]).range([5, W - 5]);
  const c = (v) => x(Math.min(RAZ_MAX, Math.max(RAZ_MIN, v)));
  const col = 'var(--azul)';
  return `<svg class="rango" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${numL(r.razon_min, 2)} – ${numL(r.razon_max, 2)}`)}">
    <line x1="${x(1)}" x2="${x(1)}" y1="1" y2="${H - 1}" stroke="${COL.tinta}" stroke-width="1" stroke-dasharray="3 2"/>
    <rect x="${c(r.razon_min)}" y="6" width="${Math.max(2, c(r.razon_max) - c(r.razon_min))}" height="6" fill="${col}" opacity=".35"/>
    ${r.razon_max > RAZ_MAX ? `<path d="M${W - 1},9L${W - 7},4L${W - 7},14Z" fill="${col}"/>` : ''}${r.razon_min < RAZ_MIN ? `<path d="M1,9L7,4L7,14Z" fill="${col}"/>` : ''}
    <rect x="${c(r.razon_mediana) - 1.5}" y="2" width="3" height="14" fill="${COL.tinta}"/></svg>`;
}

function tablaPeriodosEhp(per, dec) {
  const filasP = per.filter((r) => r.n_anios > 0 && r.razon_mediana != null);
  if (!filasP.length) return '';
  const hayCero = filasP.some((r) => r.anios_ehp_cero_con_che > 0);
  const haySin = filasP.some((r) => r.anios_sin_cifra_che != null);
  const hayClase = filasP.some((r) => CLASE_EHP[r.clase]);
  return `<div class="tabla-desliza"><table class="che"><thead><tr><th>${t('Combustible', 'Fuel')}</th><th>${t('Periodo', 'Period')}</th><th>${t('Años comparados', 'Years compared')}</th><th>${t('Razón mediana', 'Median ratio')}</th><th>${t('Mínima', 'Minimum')}</th><th>${t('Máxima', 'Maximum')}</th><th title="${t('Escala logarítmica de 0,5 a 2; la línea de trazos es 1; la marca gruesa, la mediana', 'Logarithmic scale from 0.5 to 2; the dashed line is 1; the thick mark is the median')}">${t('Rango', 'Range')}</th>${hayClase ? `<th>${t('Lectura', 'Reading')}</th>` : ''}${haySin ? `<th>${t('Años sin cifra de CHE', 'Years with no CHE figure')}</th>` : ''}${hayCero ? `<th>${t('Años con cero en el EHP', 'Years with zero in the EHP')}</th>` : ''}</tr></thead><tbody>
    ${filasP.map((r) => `<tr><td><i class="cuad" style="background:${COL_EHP[r.combustible] || COL.gris}"></i>${esc(ETQ_EHP[r.combustible] || r.combustible)}</td><td class="anios">${span([r.desde, r.hasta])}</td><td class="n">${fmt(r.n_anios, 0)}</td><td class="n"><b>${numL(r.razon_mediana, dec)}</b></td><td class="n">${numL(r.razon_min, dec)}</td><td class="n">${numL(r.razon_max, dec)}</td><td class="rango-c">${rangoSVG(r)}</td>${hayClase ? `<td>${CLASE_EHP[r.clase] ? `<span class="lic ${CLASE_EHP[r.clase][1]}">${CLASE_EHP[r.clase][0]}</span>` : ''}</td>` : ''}${haySin ? `<td class="n">${r.anios_sin_cifra_che ? fmt(r.anios_sin_cifra_che, 0) : '—'}</td>` : ''}${hayCero ? `<td class="n">${r.anios_ehp_cero_con_che ? fmt(r.anios_ehp_cero_con_che, 0) : '—'}</td>` : ''}</tr>`).join('')}
    </tbody></table></div>`;
}

function grafPeriodosEhp(el, per) {
  const filasP = per.filter((r) => r.n_anios > 0 && r.razon_mediana != null);
  const combs = ORD_EHP.filter((k) => filasP.some((r) => r.combustible === k));
  if (!combs.length) return;
  const x0 = d3.min(filasP, (r) => r.desde), x1 = d3.max(filasP, (r) => r.hasta) + 1;
  const tv = [0.5, 0.67, 0.8, 1, 1.25, 1.5, 2];
  const pct = (v) => { const p = Math.round(100 * (v - 1)); return p === 0 ? '0 %' : `${p > 0 ? '+' : '−'}${Math.abs(p)} %`; };
  el.innerHTML = combs.map((k) => `<div class="ehp-panel" data-c="${k}"><p class="ehp-panel-t"><i class="cuad" style="background:${COL_EHP[k]}"></i>${esc(mayus(ETQ_EHP[k]))}</p><div class="ehp-svg"></div></div>`).join('');
  const dibuja = () => combs.forEach((k) => {
    const caja = el.querySelector(`.ehp-panel[data-c="${k}"] .ehp-svg`);
    caja.innerHTML = '';
    const W = Math.max(220, caja.clientWidth), H = 190, m = { t: 20, r: 10, b: 24, l: 40 };
    const x = d3.scaleLinear().domain([x0, x1]).range([m.l, W - m.r]);
    const y = d3.scaleLog().domain([RAZ_MIN, RAZ_MAX]).range([H - m.b, m.t]);
    const yc = (v) => y(Math.min(RAZ_MAX, Math.max(RAZ_MIN, v)));
    const svg = d3.select(caja).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img')
      .attr('aria-label', t(`${ETQ_EHP[k]}: razón entre CHE y el Energy History Project por periodo`, `${ETQ_EHP[k]}: ratio between CHE and the Energy History Project by period`));
    svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(tv).tickSize(-(W - m.l - m.r)).tickFormat(''));
    svg.append('g').attr('class', 'eje').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(tv).tickFormat((v) => numL(v, v === 1 || v === 2 ? 0 : 2)).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
    const xt = [...new Set([x0, ...d3.ticks(x0, x1, Math.max(2, Math.round((W - m.l) / 70))).filter((v) => v > x0 + 15 && v < x1 - 15), x1 - 1])];
    svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(xt).tickFormat(d3.format('d')).tickSizeOuter(0));
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(1)).attr('y2', y(1)).attr('stroke', COL.tinta).attr('stroke-width', 1.1).attr('stroke-dasharray', '5 4');
    const col = COL_EHP[k] === COL.tinta ? '#3d4450' : COL_EHP[k];
    const d0 = d3.min(filasP.filter((r) => r.combustible === k), (r) => r.desde);
    if (x(d0) - x(x0) >= 125) svg.append('text').attr('class', 'rotulo').attr('x', (x(x0) + x(d0)) / 2).attr('y', y(1) - 8).attr('text-anchor', 'middle').attr('fill', '#9aa0a8').text(t('sin años comparados', 'no years compared'));
    filasP.filter((r) => r.combustible === k).forEach((r) => {
      const xa = x(r.desde) + 1, xb = x(r.hasta + 1) - 1;
      const g = svg.append('g');
      g.append('rect').attr('x', xa).attr('width', Math.max(2, xb - xa)).attr('y', yc(r.razon_max)).attr('height', Math.max(2, yc(r.razon_min) - yc(r.razon_max))).attr('fill', col).attr('opacity', 0.16);
      if (r.razon_max > RAZ_MAX) g.append('path').attr('d', `M${(xa + xb) / 2 - 5},${m.t + 7}L${(xa + xb) / 2 + 5},${m.t + 7}L${(xa + xb) / 2},${m.t - 1}Z`).attr('fill', col);
      if (r.razon_min < RAZ_MIN) g.append('path').attr('d', `M${(xa + xb) / 2 - 5},${H - m.b - 7}L${(xa + xb) / 2 + 5},${H - m.b - 7}L${(xa + xb) / 2},${H - m.b + 1}Z`).attr('fill', col);
      g.append('line').attr('x1', xa).attr('x2', xb).attr('y1', yc(r.razon_mediana)).attr('y2', yc(r.razon_mediana)).attr('stroke', col).attr('stroke-width', 3.2);
      const yt = yc(r.razon_mediana) + (r.razon_mediana >= 1 ? -6 : 13);
      g.append('text').attr('class', 'rotulo ehp-pct').attr('x', (xa + xb) / 2).attr('y', Math.max(m.t + 8, Math.min(H - m.b - 3, yt))).attr('text-anchor', 'middle').text(pct(r.razon_mediana));
      const h = `<b>${esc(mayus(ETQ_EHP[k]))} · ${span([r.desde, r.hasta])}</b><br>${t('Razón mediana CHE ÷ proyecto', 'Median ratio CHE ÷ project')}: <b class="t-num">${numL(r.razon_mediana, 2)}</b> (${pct(r.razon_mediana)})<br><span class="t-det">${t('Mínima', 'Minimum')} ${numL(r.razon_min, 2)} · ${t('máxima', 'maximum')} ${numL(r.razon_max, 2)} · ${fmt(r.n_anios, 0)} ${t('años comparados', 'years compared')}</span>${CLASE_EHP[r.clase] ? `<br>${CLASE_EHP[r.clase][0]}` : ''}`;
      g.append('rect').attr('x', xa).attr('width', Math.max(4, xb - xa)).attr('y', m.t).attr('height', H - m.t - m.b).attr('fill', 'transparent')
        .on('mousemove', (ev) => tip(h, ev)).on('mouseleave', () => tip(null));
    });
  });
  dibuja();
  let w = el.clientWidth;
  new ResizeObserver(() => { if (el.isConnected && Math.abs(el.clientWidth - w) > 24) { w = el.clientWidth; dibuja(); } }).observe(el);
}
const PER_EHP = [[1850, '#c6d9ee', t('antes de 1850', 'before 1850')], [1900, '#8ab4e0', '1850-1899'], [1950, '#3f7fc4', '1900-1949'], [Infinity, '#17345a', t('desde 1950', 'from 1950')]];
function grafEhpGeneral(el, ley, filasE) {
  const combs = ORD_EHP.filter((k) => filasE.some((r) => r.combustible === k));
  const isos = [...new Set(filasE.map((r) => r.iso))].sort((a, z) => nombrePais(a).localeCompare(nombrePais(z), EN ? 'en' : 'es'));
  const perDe = (r) => PER_EHP.findIndex(([lim]) => r.desde < lim);
  ley.innerHTML = `${PER_EHP.filter((p, i) => filasE.some((r) => perDe(r) === i)).map(([, c, l]) => `<span><i class="cuad" style="background:${c}"></i>${l}</span>`).join('')}<span><svg width="20" height="10" aria-hidden="true"><line x1="10" y1="0" x2="10" y2="10" stroke="${COL.tinta}" stroke-width="1.2" stroke-dasharray="3 2"/></svg>${t('1 = iguales', '1 = equal')}</span>`;
  el.innerHTML = combs.map((k) => `<div class="ehp-panel" data-c="${k}"><p class="ehp-panel-t"><i class="cuad" style="background:${COL_EHP[k]}"></i>${esc(mayus(ETQ_EHP[k]))}</p><div class="ehp-svg"></div></div>`).join('');
  const tv = [0.5, 0.67, 0.8, 1, 1.25, 1.5, 2];
  const dibuja = () => combs.forEach((k) => {
    const caja = el.querySelector(`.ehp-panel[data-c="${k}"] .ehp-svg`);
    caja.innerHTML = '';
    const fila = 21, W = Math.max(260, caja.clientWidth), lab = Math.min(118, W * 0.36), m = { t: 6, r: 10, b: 24 };
    const H = m.t + isos.length * fila + m.b;
    const x = d3.scaleLog().domain([RAZ_MIN, RAZ_MAX]).range([lab + 6, W - m.r]);
    const xc = (v) => x(Math.min(RAZ_MAX, Math.max(RAZ_MIN, v)));
    const svg = d3.select(caja).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img')
      .attr('aria-label', t(`${ETQ_EHP[k]}: razón mediana entre CHE y el Energy History Project por país y periodo`, `${ETQ_EHP[k]}: median ratio between CHE and the Energy History Project by country and period`));
    svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(tv).tickSize(-(H - m.b - m.t)).tickFormat(''));
    svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues([0.5, 0.8, 1, 1.25, 2]).tickFormat((v) => numL(v, v === 1 || v === 2 ? 0 : 2)).tickSizeOuter(0));
    svg.append('line').attr('x1', x(1)).attr('x2', x(1)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', COL.tinta).attr('stroke-width', 1.1).attr('stroke-dasharray', '4 3');
    isos.forEach((iso, i) => {
      const yy = m.t + i * fila + fila / 2;
      const a = svg.append('a').attr('href', `metodologia.html?pais=${iso}&parte=energia#cmp-ehp`);
      a.append('text').attr('class', 'rotulo ehp-pais').attr('x', lab).attr('y', yy + 4).attr('text-anchor', 'end').text(nombrePais(iso));
      if (i % 2 === 0) svg.insert('rect', ':first-child').attr('x', 0).attr('y', yy - fila / 2).attr('width', W).attr('height', fila).attr('fill', '#f7f5ef');
      const mios = filasE.filter((r) => r.iso === iso && r.combustible === k).sort((p, q) => p.desde - q.desde);
      if (mios.length > 1) svg.append('line').attr('x1', d3.min(mios, (r) => xc(r.razon_mediana))).attr('x2', d3.max(mios, (r) => xc(r.razon_mediana))).attr('y1', yy).attr('y2', yy).attr('stroke', '#a9b4c2').attr('stroke-width', 1.2);
      if (!mios.length) svg.append('text').attr('class', 'rotulo').attr('x', lab + 10).attr('y', yy + 4).attr('fill', '#9aa0a8').text(t('sin comparación', 'no comparison'));
      mios.forEach((r) => {
        const fuera = r.razon_mediana > RAZ_MAX || r.razon_mediana < RAZ_MIN;
        const c = PER_EHP[perDe(r)][1];
        const h = `<b>${esc(nombrePais(iso))} · ${esc(ETQ_EHP[k])} · ${span([r.desde, r.hasta])}</b><br>${t('Razón mediana CHE ÷ proyecto', 'Median ratio CHE ÷ project')}: <b class="t-num">${numL(r.razon_mediana, 2)}</b><br><span class="t-det">${t('Mínima', 'Minimum')} ${numL(r.razon_min, 2)} · ${t('máxima', 'maximum')} ${numL(r.razon_max, 2)} · ${fmt(r.n_anios, 0)} ${t('años comparados', 'years compared')}</span>${CLASE_EHP[r.clase] ? `<br>${CLASE_EHP[r.clase][0]}` : ''}`;
        const sh = fuera
          ? svg.append('path').attr('d', r.razon_mediana > RAZ_MAX ? `M${W - m.r},${yy}L${W - m.r - 8},${yy - 5}L${W - m.r - 8},${yy + 5}Z` : `M${lab + 6},${yy}L${lab + 14},${yy - 5}L${lab + 14},${yy + 5}Z`)
          : svg.append('circle').attr('cx', xc(r.razon_mediana)).attr('cy', yy).attr('r', 5);
        sh.attr('fill', c).attr('stroke', '#fff').attr('stroke-width', 1.2).style('cursor', 'default').on('mousemove', (ev) => tip(h, ev)).on('mouseleave', () => tip(null));
      });
    });
  });
  dibuja();
  let w = el.clientWidth;
  new ResizeObserver(() => { if (el.isConnected && Math.abs(el.clientWidth - w) > 24) { w = el.clientWidth; dibuja(); } }).observe(el);
}
const presentaEhp = () => `<p class="ehp-quien">${t('<b>Una referencia más sólida.</b> El Energy History Project reúne series de consumo de energía reconstruidas país a país por historiadores económicos, a partir de las estadísticas nacionales y de la literatura histórica de cada país (la autoría de cada serie se cita abajo). Son series hechas por especialistas de cada país, más finas que las compilaciones internacionales de las que parte CHE: por eso son el contraste más exigente que tiene la base y se comparan aquí combustible a combustible y por periodos.', '<b>A stronger reference.</b> The Energy History Project gathers energy consumption series rebuilt country by country by economic historians, from each country\'s national statistics and historical literature (the authors of each series are cited below). They are series built by specialists on each country, finer than the international compilations CHE starts from: that makes them the most demanding check on the dataset, and they are compared here fuel by fuel and by period.')}</p>`;
const EHPL_ORD = ['coal', 'oil', 'gas', 'total_fosil'];
const EHPL_COL = { che: COL.tinta, ext: COL.naranja, cota: '#8a8f98' };
async function cargarEhpL(iso) {
  const tx = await cargar('ehp_lineas/textos.json').catch(() => null);
  if (!tx || !(tx.paises || []).includes(iso)) return null;
  const d = await cargar(`ehp_lineas/${iso}.json`).catch(() => null);
  return d ? { tx, d } : null;
}
function filasEhpL(o) {
  if (!o) return [];
  const n = o.n, cod = (k) => (o[k] ? desRLE(o[k], n) : null);
  const [cl, falt, mv, calc] = ['cl', 'falt', 'mv', 'calc'].map(cod);
  return d3.range(n).map((i) => ({ y: o.y0 + i, v: o.v?.[i] ?? null, cota: o.cota?.[i] ?? null, cl: cl?.[i] || '', mv: mv?.[i] || '', calc: calc?.[i] || '',
    falt: falt?.[i] ? String(falt[i]).split(';').map((q) => q.trim()).filter(Boolean) : [] }));
}
const EHPL_NOM = { coal: t('carbón', 'coal'), oil: t('petróleo', 'oil'), gas: t('gas', 'gas') };
function grafEhpL(caja, k, F, o) {
  caja.innerHTML = '';
  const W = Math.max(250, caja.clientWidth), H = 214, m = { t: 22, r: 12, b: 24, l: 54 };
  const vis = (s) => (F[s] || []).filter((f) => f.y >= o.x0 && f.y <= o.x1);
  const che = vis('che'), ext = vis('ext');
  const vals = [...che.flatMap((f) => [f.v, f.cota]), ...ext.map((f) => f.v)].filter((v) => v != null);
  const svg = d3.select(caja).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img')
    .attr('aria-label', t(`${o.nomC(k)}: consumo aparente de CHE y ${o.nomExt}`, `${o.nomC(k)}: apparent consumption of CHE and ${o.nomExt}`));
  const x = d3.scaleLinear().domain([o.x0, o.x1]).range([m.l, W - m.r]);
  if (!vals.length) {
    svg.append('text').attr('class', 'rotulo').attr('x', (m.l + W - m.r) / 2).attr('y', H / 2).attr('text-anchor', 'middle').attr('fill', '#7a7f87').text(t('Sin cifras', 'No figures'));
    return;
  }
  const y = d3.scaleLinear().domain([0, d3.max(vals) * 1.06 || 1]).nice(4).range([H - m.b, m.t]);
  svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat(''));
  svg.append('g').attr('class', 'eje').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((v) => fmt(v)).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
  const xt = d3.ticks(o.x0, o.x1, Math.max(2, Math.min(8, Math.round((W - m.l) / 72)))).filter((v) => Number.isInteger(v));
  svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(xt).tickFormat(d3.format('d')).tickSizeOuter(0));
  svg.append('text').attr('class', 'rotulo').attr('x', m.l + 4).attr('y', m.t - 8).text('PJ');
  const pinta = (fs, acc, color, ancho, dash) => {
    svg.append('path').attr('d', d3.line().defined((f) => acc(f) != null).x((f) => x(f.y)).y((f) => y(acc(f)))(fs)).attr('fill', 'none').attr('stroke', color).attr('stroke-width', ancho).attr('stroke-dasharray', dash).attr('stroke-linejoin', 'round');
    fs.forEach((f, i) => { if (acc(f) != null && acc(fs[i - 1] || {}) == null && acc(fs[i + 1] || {}) == null) svg.append('circle').attr('cx', x(f.y)).attr('cy', y(acc(f))).attr('r', 2).attr('fill', color); });
  };
  franjaAvisos(svg, x, H - m.b, avisosDe(o.cif(k), o.x0, o.x1), o.x0, o.x1);
  pinta(ext, (f) => f.v, EHPL_COL.ext, 2, '6 3');
  pinta(che, (f) => (f.v == null && f.cota != null ? f.cota : null), EHPL_COL.cota, 1.8, '1.5 2.6');
  pinta(che, (f) => f.v, EHPL_COL.che, 2.2, null);
  const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', COL.tinta).style('display', 'none');
  const marcas = svg.append('g');
  const porA = (fs) => new Map(fs.map((f) => [f.y, f]));
  const mChe = porA(che), mExt = porA(ext);
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const yr = Math.round(x.invert(d3.pointer(ev)[0]));
      const c = mChe.get(yr), e = mExt.get(yr);
      marcas.selectAll('*').remove();
      if (!c && !e) { regla.style('display', 'none'); tip(null); return; }
      regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
      [[c?.v ?? c?.cota, c?.v != null ? EHPL_COL.che : EHPL_COL.cota], [e?.v, EHPL_COL.ext]].forEach(([v, col]) => { if (v != null) marcas.append('circle').attr('cx', x(yr)).attr('cy', y(v)).attr('r', 3.6).attr('fill', col).attr('stroke', '#fff').attr('stroke-width', 1.2); });
      tip(tipEhpL(yr, k, c, e, o), ev);
    })
    .on('mouseleave', () => { regla.style('display', 'none'); marcas.selectAll('*').remove(); tip(null); });
}
function tipEhpL(yr, k, c, e, o) {
  const tx = o.tx, clase = (cl) => (cl === 'fuente_externa' || !cl ? '' : tx.clases?.[cl] ? t(tx.clases[cl].es, tx.clases[cl].en) : etiquetaEstadoEne(cl));
  const falta = (xs) => xs.map((q) => EHPL_NOM[q] || q).join(t(' y ', ' and '));
  const linea = (f, nom, col, propia) => {
    let h = `<div class="t-proc"><span class="t-cuad" style="background:${col}"></span>${esc(nom)}: `;
    if (f?.v != null) h += `<b class="t-num">${fmt(f.v)}</b> PJ${propia && clase(f.cl) ? `<br><span class="t-det">${esc(clase(f.cl))}</span>` : ''}`;
    else if (f?.cota != null) h += `<span class="t-parcial">${t('cota mínima', 'lower bound')} <b class="t-num">${fmt(f.cota)}</b> PJ: ${t('falta', 'missing')} ${falta(f.falt)}</span>`;
    else if (f?.mv) h += `<span class="t-det">${esc(t(tx.vacio_es, tx.vacio_en))}${f.falt.length ? ` (${t('falta', 'missing')} ${falta(f.falt)})` : ''}</span>`;
    else h += `<span class="t-det">${t('sin cifra ese año', 'no figure that year')}</span>`;
    return `${h}</div>`;
  };
  return `<b>${yr}</b> · ${esc(o.nomC(k))}${linea(c, o.nomChe, EHPL_COL.che, true)}${linea(e, o.nomExt, EHPL_COL.ext, false)}${c?.v != null || c?.cota != null ? tipAvisos(o.cif(k), yr) : ''}`;
}
function lineasEhp(L, iso) {
  if (!L) return null;
  const { tx, d } = L;
  const che = d.series.find((s) => s.serie === 'che') || {}, ext = d.series.find((s) => s.serie !== 'che');
  if (!ext) return null;
  const porC = Object.fromEntries(EHPL_ORD.filter((k) => d.comb[k]).map((k) => [k, { che: filasEhpL(d.comb[k].che), ext: filasEhpL(d.comb[k][ext.serie]) }]));
  const ys = Object.values(porC).flatMap((p) => [...p.che.filter((f) => f.v != null || f.cota != null), ...p.ext.filter((f) => f.v != null)].map((f) => f.y));
  if (!ys.length) return null;
  const x0 = d3.min(ys), x1 = d3.max(ys);
  const nomChe = t(che.nombre_es, che.nombre_en) || 'CHE', nomExt = t(ext.nombre_es, ext.nombre_en) || ext.serie;
  const nomC = (k) => (tx.combustibles?.[k] ? t(tx.combustibles[k].es, tx.combustibles[k].en) : k);
  const esEhp = ext.serie === 'ehp';
  const frente = t(`CHE frente ${esEhp ? 'al' : 'a'} ${nomExt}`, `CHE against ${esEhp ? 'the ' : ''}${nomExt}`);
  const cita = (s) => `${esc(t(s.linea_es, s.linea_en))}${s.licencia_texto_es ? ` ${esc(t(s.licencia_texto_es, s.licencia_texto_en))}` : ''}`;
  const html = `<figure class="grafica ehp-lin" data-sin-serie="1"${ext.descargable ? '' : ' data-sin-descarga="1"'}>
      <p class="g-titulo">${t(`Consumo aparente de carbón, petróleo y gas, año a año: ${frente}`, `Apparent consumption of coal, oil and gas, year by year: ${frente}`)}</p>
      <p class="g-sub">${t(`Petajulios. Línea continua: ${esc(nomChe)}; a trazos: ${esc(nomExt)}. Punteado gris: el total de esta base cuando le falta algún combustible, una cota mínima que no se compara con un total completo. Los años sin cifra quedan en blanco: no se interpola. Cada gráfica tiene su escala.`, `Petajoules. Solid line: ${esc(nomChe)}; dashed: ${esc(nomExt)}. Dotted grey: this database's total when a fuel is missing, a lower bound not compared with a complete total. Years with no figure are left blank: nothing is interpolated. Each chart has its own scale.`)}</p>
      ${leyendaLinea([{ label: esc(nomChe), color: EHPL_COL.che, ancho: 2.2 }, { label: esc(nomExt), color: EHPL_COL.ext, ancho: 2, dash: '6 3' }, { label: t('cota mínima del total de esta base', "lower bound of this database's total"), color: EHPL_COL.cota, ancho: 2, dash: '1.5 2.6' }])}
      <div class="gcp-paneles ehp-lin-paneles">${EHPL_ORD.map((k) => `<div class="gcp-panel" data-c="${k}"><p class="gcp-panel-t">${esc(nomC(k))}</p><div class="gcp-svg"></div></div>`).join('')}</div>
      <figcaption class="g-pie">${cita(che)} ${cita(ext)}</figcaption>
      ${ext.descargable ? '' : `<p class="g-pie nota-licencia">${t('Esta figura no se ofrece como imagen para descargar: las cifras del proyecto solo se enseñan en gráfica, con su cita.', 'This figure is not offered as a downloadable image: the project figures are only shown in charts, with their citation.')}</p>`}
    </figure>
    ${tx.total_es ? `<p class="nota">${esc(t(tx.total_es, tx.total_en))}</p>` : ''}`;
  return {
    html, frente, esEhp, nomExt, descargable: !!ext.descargable, licencia: t(ext.licencia_texto_es, ext.licencia_texto_en),
    pinta(cont) {
      const el = cont.querySelector('.ehp-lin-paneles');
      if (!el) return;
      const cif = (k) => { const q = (porC[k]?.che || []).filter((f) => f.v != null || f.cota != null); return q.length ? [{ sid: `ene_${COMB_SID[k] || 'total'}_cons`, iso, nom: nomC(k), min: q[0].y, max: q[q.length - 1].y }] : []; };
      const dibuja = () => {
        const o = { x0: per.a, x1: per.b, tx, nomC, nomChe, nomExt, cif };
        EHPL_ORD.forEach((k) => grafEhpL(el.querySelector(`.gcp-panel[data-c="${k}"] .gcp-svg`), k, porC[k] || {}, o));
        ponerCaja(el, avisosDe(EHPL_ORD.flatMap(cif), o.x0, o.x1), { franja: true });
      };
      const per = mandoPeriodo(el, { min: x0, max: x1, alCambiar: dibuja });
      vivo(el, dibuja);
    },
  };
}
function ehpHTML(dt, cita, lin) {
  const ce = dt.comparacion_ehp || {};
  const terr = t(ce.territorio_es, ce.territorio_en) || '';
  const per = ce.periodos || [];
  const lic = lin ? (lin.descargable ? esc(lin.licencia) : t('Las cifras del proyecto se enseñan solo en gráfica, con su cita, y no van a ningún fichero de descarga.', 'The project figures are shown only in charts, with their citation, and go to no download file.'))
    : t('Las cifras del proyecto se citan y no se redistribuyen.', 'The project figures are cited and not redistributed.');
  const nomP = lin && !lin.esEhp ? esc(lin.nomExt) : 'Energy History Project';
  const fuente = `${t('Serie comparada', 'Series compared')}: ${nomP}${terr ? `, ${t('territorio', 'territory')}: ${esc(terr)}` : ''}. ${cita ? `${esc(cita)}${/[.!?]$/.test(cita.trim()) ? '' : '.'}` : ''}`;
  const figPer = `<figure class="grafica ehp-per" data-sin-serie="1"><p class="g-titulo">${t(`Razón CHE ÷ ${nomP}, por periodo`, `Ratio CHE ÷ ${nomP}, by period`)}</p>
      <p class="g-sub">${t('Consumo aparente de CHE dividido por la serie del proyecto. Cada tramo es un periodo: la raya gruesa es la razón mediana de sus años, con su diferencia en %, y la banda va de la razón mínima a la máxima. La línea de trazos, 1, es «iguales»; por debajo, CHE queda por debajo del proyecto. Escala logarítmica de 0,5 a 2: un triángulo marca la banda que se sale.', 'CHE apparent consumption divided by the project series. Each span is a period: the thick bar is the median ratio of its years, with its difference in %, and the band runs from the minimum to the maximum ratio. The dashed line, 1, means "equal"; below it, CHE is below the project. Logarithmic scale from 0.5 to 2: a triangle marks a band that goes off the scale.')}</p>
      <div class="ehp-paneles"></div></figure>`;
  return `${lin ? lin.html : ''}
    ${figPer}
    ${tablaPeriodosEhp(per, 2)}
    <p class="g-pie">${t('Por periodos se resume la razón de cada combustible.', 'By period, the ratio of each fuel is summarised.')} ${fuente} ${lic}</p>`;
}

const RE_EXT = /Energy History Project|Visualizing Energy/;
const RE_CMP = /^(Comparaci[oó]n con|Comparison with)\s/i;
const RE_LEE_PER = /^(Carb[oó]n|Petr[oó]leo|Gas|Coal|Oil): \d{4}[-–]\d{4}: /;
const RE_CITA_LIC = /^(Las cifras del proyecto se citan|The project'?s? figures are cited|Fuente del proyecto:|Source of the project:|Para el Reino Unido se dibujan las dos series|For the United Kingdom,? both series)/;
const RE_CAUSA = /^(Causa probable de las diferencias|Likely cause of the differences|Probable cause of the differences)\s*:/i;
const RE_SIN_CAUSA = /sin explicar|unexplained|not explained/i;
const RE_OFICIAL = /^(Petr[oó]leo y gas frente a la serie oficial|Oil and gas against the official series)/i;
const sinCmp = (s) => mayus(String(s || '').replace(/^(Comparaci[oó]n con (el |la |los |las )?|Comparison with (the )?)/i, '').trim());
function seccionDetalle(dt, tab, iso, L) {
  const bl = (EN ? dt.bloques_en : dt.bloques_es) || [];
  const clave = EN ? 'contenido_en' : 'contenido_es';
  const ce = dt.comparacion_ehp || {};
  const citaF = t(ce.cita_es, ce.cita_en) || '';
  const refWarde = bl.filter((b) => b.tipo === 'lista').flatMap((b) => b.filas || []).find((f) => /Warde/.test(f));
  const cita = citaF.replace(/^[^:]*:\s*/, '').trim().length > 12 ? citaF : (refWarde || citaF);
  const lin = lineasEhp(L, iso);
  const conPer = (ce.periodos || []).some((r) => r.n_anios > 0);
  const tituloH = (bl.find((b) => b.tipo === 'h') || {})[clave] || '';
  const todoExt = RE_EXT.test(tituloH);
  const grupos = [];
  bl.forEach((b) => {
    if (b.tipo === 'h') return;
    if (b.tipo === 'h3' || !grupos.length) grupos.push({ tit: b.tipo === 'h3' ? b[clave] || '' : '', bs: [] });
    if (b.tipo !== 'h3') grupos[grupos.length - 1].bs.push(b);
  });
  const esExt = (g) => todoExt || RE_EXT.test(g.tit);
  const esOtra = (g) => !esExt(g) && RE_CMP.test(g.tit);
  const tablaSinDif = (b) => {
    const [cab, cuerpo] = b.filas || [[], []];
    const keep = cab.map((h, j) => (/diferencia|difference/i.test(h) ? -1 : j)).filter((j) => j >= 0);
    return `<div class="tabla-desliza"><table class="che"><thead><tr>${keep.map((j) => `<th>${esc(cab[j])}</th>`).join('')}</tr></thead><tbody>${cuerpo.map((r) => `<tr>${keep.map((j) => `<td${j > 1 ? ' class="n"' : ''}>${esc(r[j])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  };
  const prosa = (b) => {
    const c = b[clave];
    if (b.tipo === 'p') return c ? `<p>${conArranque(c)}</p>` : '';
    if (b.tipo === 'lista') {
      const fs = b.filas || [];
      const conAnios = fs.length && fs.every((f) => /^\d{4}([-–]\d{4})?: /.test(f));
      return conAnios
        ? `<ul class="fronteras det-per">${fs.map((f) => { const k = f.indexOf(': '); return `<li><span class="anios">${esc(f.slice(0, k))}</span><div>${esc(f.slice(k + 2))}</div></li>`; }).join('')}</ul>`
        : `<ul class="det-refs">${fs.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>`;
    }
    return b.tipo === 'tabla' ? tablaSinDif(b) : '';
  };
  const ext = { antes: [], causa: [], despues: [] };
  const oficial = [];
  let tabla = null, pasada = false;
  grupos.filter(esExt).forEach((g) => g.bs.forEach((b) => {
    const c = b[clave] || '';
    if (b.tipo === 'tabla') { tabla = b; pasada = true; return; }
    if (b.tipo === 'p') {
      if ((conPer || lin) && RE_LEE_PER.test(c)) return;
      if (conPer && RE_CITA_LIC.test(c)) return;
      if (RE_OFICIAL.test(c)) { oficial.push(prosa(b)); return; }
      if (RE_CAUSA.test(c)) { if (!RE_SIN_CAUSA.test(c.replace(RE_CAUSA, ''))) ext.causa.push(prosa(b)); return; }
    }
    (pasada ? ext.despues : ext.antes).push(prosa(b));
  }));
  const hayExt = !!lin || conPer || grupos.some(esExt);
  const graf = conPer ? ehpHTML(dt, cita, lin) : `${lin ? lin.html : ''}${tabla ? tablaSinDif(tabla) : ''}`;
  const tituloExt = sinCmp(todoExt ? tituloH : (grupos.find((g) => RE_EXT.test(g.tit))?.tit || '')) || lin?.nomExt || 'Energy History Project';
  const esEhp = RE_EXT.test(tituloExt) ? /Energy History Project/.test(tituloExt) : (lin ? lin.esEhp : true);
  const otrasG = grupos.filter(esOtra);
  const otrasHtml = [...otrasG.map((g) => `${otrasG.length > 1 ? `<h6 class="cmp-h6">${esc(sinCmp(g.tit))}</h6>` : ''}${g.bs.map(prosa).join('')}`), ...oficial].join('');
  let rev = null;
  if (grupos.some((g) => !esExt(g) && !esOtra(g) && g.bs.length)) {
    let aviso = false;
    const out = [];
    grupos.forEach((g) => {
      if (esExt(g) || esOtra(g)) {
        if (!aviso) out.push(`<p class="nota cmp-aviso">${t('Las comparaciones con otras series están al final de esta parte, en <a href="#cmp" class="salta">«Comparaciones con series existentes»</a>.', 'The comparisons with other series are at the end of this part, under <a href="#cmp" class="salta">"Comparisons with existing series"</a>.')}</p>`);
        aviso = true;
        return;
      }
      if (g.tit) out.push(`<h5 class="sub">${esc(g.tit)}</h5>`);
      g.bs.forEach((b) => out.push(prosa(b)));
    });
    const tituloBl = tituloH || t('Revisión detallada', 'Detailed review');
    const corta = grupos.some((g) => g.tit) ? t('Revisión detallada', 'Detailed review') : tituloBl;
    rev = { corta, html: `<section class="detalle">${secH('rev', 0, esc(tituloBl))}${out.join('\n')}</section>`, pinta() {} };
  }
  return {
    rev,
    ext: hayExt ? {
      titulo: tituloExt, esEhp, antes: ext.antes.join(''), graf, causa: ext.causa.join(''), despues: ext.despues.join(''),
      pinta(cont) {
        const ep = cont.querySelector('#cmp-ehp .ehp-paneles');
        if (ep) grafPeriodosEhp(ep, ce.periodos || []);
        lin?.pinta(cont);
      },
    } : null,
    otras: otrasHtml ? { titulo: otrasG.length === 1 ? sinCmp(otrasG[0].tit) : t('Otras series del país', 'Other series for the country'), html: otrasHtml } : null,
  };
}

const cabGcp = () =>`<p>${t(`<b>La referencia.</b> El CO2 fósil de CHE toma como referencia el Global Carbon Project ${cita('gcp')}, cuyas cifras vienen, hasta 1989, sobre todo del CDIAC (estadísticas de energía de la ONU) y, desde 1990, también de los inventarios nacionales. Desde 1950 es una referencia muy fiable: el CO2 de carbón, petróleo, gas y cemento de CHE es su cifra tal cual. Hay tres excepciones: las antorchas de los años en que el GCP no las da o imprime cero, que se estiman; el término «otros fósiles» desde 1970, que se estima con CEDS en los países donde el GCP no lo da; y una corrección a mano (Argentina, gas, 1950).`,
    `<b>The reference.</b> CHE's fossil CO2 takes the Global Carbon Project as its reference ${cita('gcp')}; its figures come, to 1989, mostly from CDIAC (UN energy statistics) and, from 1990, also from national inventories. From 1950 it is a very reliable reference: CHE's CO2 from coal, oil, gas and cement is its figure as is. There are three exceptions: flaring in the years when the GCP does not give it or prints zero, which is estimated; the "other fossil" term from 1970, estimated with CEDS in the countries where the GCP does not give it; and one manual correction (Argentina, gas, 1950).`)}</p>
  <p>${t('<b>Antes de 1950.</b> El GCP se apoya en series históricas limitadas: la producción de cada país y el comercio solo donde lo hay. Donde falta el comercio, un país que importa mucho sale por debajo y uno que exporta mucho, por encima. CHE construye su propia cifra con su energía (el consumo aparente: producción y comercio, con búnkeres y existencias) por factores de emisión del mismo tipo; en 1940-1949 el factor se acerca al del GCP para que 1950 empalme sin salto. Ahí está la diferencia entre las dos series, y por eso la comparación se centra en 1960 y antes.',
    '<b>Before 1950.</b> The GCP relies on limited historical series: each country\'s production, and trade only where it is available. Where trade is missing, a country that imports a lot comes out lower and one that exports a lot, higher. CHE builds its own figure from its own energy (apparent consumption: production and trade, with bunkers and stocks) times emission factors of the same kind; in 1940-1949 the factor converges on the GCP\'s so that 1950 joins without a jump. That is where the two series differ, and why the comparison focuses on 1960 and earlier.')}</p>`;
const cabExt = (x) => (x.esEhp
  ? t('<b>Series de historiadores.</b> El Energy History Project reúne series de consumo de energía reconstruidas país a país por historiadores de la energía, a partir de las estadísticas nacionales y de la literatura histórica de cada país; la autoría de la serie de este país se cita al pie de las gráficas. Son series hechas por especialistas de cada país, más finas que las compilaciones internacionales de las que parte CHE, y por eso su contraste más exigente. Las diferencias de este país se explican abajo.',
    '<b>Historians\' series.</b> The Energy History Project gathers energy consumption series rebuilt country by country by energy historians, from each country\'s national statistics and historical literature; the authors of this country\'s series are cited under the charts. They are series built by specialists on each country, finer than the international compilations CHE starts from, and therefore its most demanding check. This country\'s differences are explained below.')
  : /Visualizing Energy/.test(x.titulo)
    ? t('<b>La serie de referencia.</b> Visualizing Energy publica el consumo de energía primaria por fuente de los Estados Unidos de O\'Connor y Cleveland (2014), revisado por el propio proyecto; la cita completa va al pie de las gráficas. En los Estados Unidos hace el papel del Energy History Project. Las diferencias se explican abajo.',
      '<b>The reference series.</b> Visualizing Energy publishes O\'Connor and Cleveland\'s (2014) primary energy consumption by source for the United States, revised by the project itself; the full citation is under the charts. For the United States it plays the role of the Energy History Project. The differences are explained below.')
    : t(`<b>La serie de referencia.</b> ${esc(x.titulo)}; la cita completa va al pie de las gráficas. Las diferencias se explican abajo.`, `<b>The reference series.</b> ${esc(x.titulo)}; the full citation is under the charts. The differences are explained below.`));

const difComun = () => cargar('wiki/diferencias_comun.json').catch(() => null);
async function diferenciasRelevantes(iso, cual) {
  const tx = await cargar('gcp_lineas/textos.json').catch(() => null);
  if (!(tx?.paises || []).includes(iso)) return null;
  const [d, comun] = await Promise.all([cargar(`wiki/diferencias/${iso}.json`).catch(() => null), difComun()]);
  if (!d) return null;
  if (cual === 'gcp') return d.gcp ? { gcp: d.gcp, comun, cab: t(comun?.cabecera_comun_es || d.cabecera_es, comun?.cabecera_comun_en || d.cabecera_en), pais: t(d.cabecera_pais_es, d.cabecera_pais_en) || '' } : null;
  if (cual === 'ehp') return d.ehp || d.atlas_nadal ? { ehp: d.ehp || null, atlas: d.atlas_nadal || null } : null;
  return null;
}
const pendienteDif = () => `<p class="cmp-pend">${t('La explicación de las diferencias de este país la está preparando la base de energía.', "The explanation of this country's differences is being prepared by the energy dataset.")}</p>`;
const parrafos = (xs) => xs.map((x) => t(x.texto_es, x.texto_en)).filter(Boolean).map((s) => `<p>${conArranque(s)}</p>`).join('');
const RE_EXCEPCION = /antorchas|flaring|otros fósiles|other fossil|corrección a mano|manual correction/i;
const frases = (s) => String(s || '').replace(/\.\s+(?=[A-ZÁÉÍÓÚÑ«])/g, '.\u0001').split('\u0001').filter(Boolean);
function cabGcpBase(D) {
  const pais = frases(D.pais).filter((f) => !RE_EXCEPCION.test(f)).join(' ');
  const tipos = D.comun?.tipos || {};
  const orden = ['igual', 'pequenas', 'grandes_comercio', 'grandes_otra'].filter((k) => tipos[k]);
  const tipoTxt = t(D.gcp.tipo_es, D.gcp.tipo_en) || (tipos[D.gcp.tipo] ? t(tipos[D.gcp.tipo].es, tipos[D.gcp.tipo].en) : '');
  return `<div class="cmp-cab"><p>${esc(D.cab)} ${cita('gcp', 'gilfillan21', 'andres99', 'andres12', 'gcb26')}</p>${pais ? `<p>${conArranque(pais)}</p>` : ''}</div>
    <div class="cmp-tipo">
      <p class="cmp-tipo-t">${t('Tipo de país', 'Type of country')}: <b>${esc(tipoTxt)}</b></p>
      ${orden.length ? `<ol class="cmp-tipos" aria-label="${t('Los cuatro tipos de país', 'The four types of country')}">${orden.map((k) => `<li${k === D.gcp.tipo ? ' class="este" aria-current="true"' : ''}>${esc(t(tipos[k].es, tipos[k].en))}</li>`).join('')}</ol>` : ''}
      ${t(D.gcp.tipo_porque_es, D.gcp.tipo_porque_en) ? `<p class="cmp-tipo-p">${esc(t(D.gcp.tipo_porque_es, D.gcp.tipo_porque_en))}</p>` : ''}
    </div>`;
}
function difGcpHTML(D) {
  const g = D.gcp, C = D.comun || {};
  const menores = Array.isArray(g.partidas_menores) ? g.partidas_menores : [];
  const nMenores = Array.isArray(g.partidas_menores) ? 0 : +g.partidas_menores || 0;
  const excep = frases(D.pais).filter((f) => RE_EXCEPCION.test(f)).join(' ');
  const emp = [...(g.empalme_1950 || []), ...(g.empalme_che_1950 || [])];
  const d50 = g.desde_1950 || [];
  const mas = (resumen, cuerpo) => `<details class="cmp-mas"><summary>${resumen}</summary>${cuerpo}</details>`;
  let h = `<div class="cmp-dif"><p class="cmp-dif-t">${t('Diferencias relevantes', 'Relevant differences')}</p>
    ${(g.partidas || []).length ? parrafos(g.partidas) : `<p>${t('La base no señala diferencias relevantes por combustible y periodo en este país.', 'The dataset flags no relevant differences by fuel and period for this country.')}</p>`}
    ${menores.length ? mas(t('Diferencias menores', 'Minor differences'), parrafos(menores)) : nMenores ? `<p class="nota">${nMenores === 1 ? t('Además hay 1 diferencia menor por combustible y periodo (de al menos 0,001 Mt) que no se comenta.', 'There is also 1 minor difference by fuel and period (of at least 0.001 Mt) that is not discussed.') : t(`Además hay ${nMenores} diferencias menores por combustible y periodo (de al menos 0,001 Mt) que no se comentan.`, `There are also ${nMenores} minor differences by fuel and period (of at least 0.001 Mt) that are not discussed.`)}</p>` : ''}</div>`;
  if (emp.length) h += `<div class="cmp-sub"><p class="cmp-sub-t">${t('El empalme de 1950', 'The join at 1950')}</p>${parrafos(emp)}</div>`;
  if (excep || d50.length) {
    h += `<div class="cmp-sub"><p class="cmp-sub-t">${t('Desde 1950', 'From 1950')}</p>${excep ? `<p>${esc(excep)}</p>` : ''}
      ${d50.length ? mas(t('Por qué nuestra energía, por el factor del IPCC, no da la misma cifra que el GCP (no cambia nuestras emisiones)', 'Why our energy, times the IPCC factor, does not give the GCP figure (it does not change our emissions)'), parrafos(d50)) : ''}</div>`;
  }
  const eds = C.ediciones_revisadas || [];
  if (eds.length || C.ediciones_es) {
    const nc = t(C.ediciones_no_conseguidas_es, C.ediciones_no_conseguidas_en) || '';
    let ed = t(C.ediciones_es, C.ediciones_en) || '';
    if (nc && ed.endsWith(nc)) ed = ed.slice(0, -nc.length).trim();
    const FAM = { cdiac: 'CDIAC', gcp: 'Global Carbon Project', gcb_nacional: t('Global Carbon Budget, ficheros nacionales', 'Global Carbon Budget, national files') };
    const doi = (s) => { const m = String(s || '').match(/10\.\d{4,}\/[^\s)]+/); return m ? esc(s).replace(esc(m[0]), `<a href="https://doi.org/${esc(m[0])}" target="_blank" rel="noopener">${esc(m[0])}</a>`) : esc(s); };
    const li = (e) => `<li><b>${esc(t(e.nombre, e.nombre_en))}</b>. ${esc(t(e.cita, e.cita_en))}${e.doi ? ` ${doi(t(e.doi, e.doi_en))}.` : ''}${e.publicada ? ` <span class="nw">${t('Publicada', 'Published')} ${esc(e.publicada)}</span>.` : ''}</li>`;
    const grupos = d3.groups(eds, (e) => e.familia || '');
    h += `<details class="cmp-ediciones"><summary>${t('Ediciones del CDIAC y del GCP revisadas', 'CDIAC and GCP editions reviewed')}</summary>
      ${ed ? `<p>${esc(ed)}</p>` : ''}${t(C.hallazgo_ediciones_es, C.hallazgo_ediciones_en) ? `<p>${conArranque(t(C.hallazgo_ediciones_es, C.hallazgo_ediciones_en))}</p>` : ''}
      ${grupos.map(([f, es]) => `<p class="cmp-ed-t">${esc(FAM[f] || f)}</p><ul class="cmp-ed">${es.map(li).join('')}</ul>`).join('')}
      ${nc ? `<p class="nota">${esc(nc)}</p>` : ''}</details>`;
  }
  return h;
}
function difExtHTML(E, causa) {
  const e = E?.ehp;
  if (!e) return causa ? `<div class="cmp-dif"><p class="cmp-dif-t">${t('Diferencias relevantes', 'Relevant differences')}</p>${causa}</div>` : pendienteDif();
  return `<div class="cmp-dif"><p class="cmp-dif-t">${esc(t(e.titulo_es, e.titulo_en) || t('Diferencias relevantes', 'Relevant differences'))}</p>
    ${t(e.intro_es, e.intro_en) ? `<p class="cmp-intro">${esc(t(e.intro_es, e.intro_en))}</p>` : ''}${parrafos(e.partidas || [])}</div>`;
}
const atlasHTML = (A) => `<section class="cmp-bloque" id="cmp-atlas">
    <h5 class="sub">${esc(t(A.titulo_es, A.titulo_en))}</h5>
    ${t(A.intro_es, A.intro_en) ? `<div class="cmp-cab"><p>${esc(t(A.intro_es, A.intro_en))}</p></div>` : ''}
    <div class="cmp-lista">${parrafos([...(A.partidas || [])].sort((a, z) => (a.orden ?? 0) - (z.orden ?? 0)))}</div>
  </section>`;
async function seccionComparaciones(iso, det, gcpL) {
  const ext = det?.ext || null, otras = det?.otras || null;
  const secG = seccionGcp(gcpL, iso);
  const [difE, difG] = await Promise.all([diferenciasRelevantes(iso, 'ehp'), diferenciasRelevantes(iso, 'gcp')]);
  const html = `<p class="lede cmp-lede">${t('CHE frente a las series que ya existían para este país. Cada comparación dice primero qué es la serie de referencia y de dónde sale; luego vienen las gráficas y, debajo, a qué se deben las diferencias que importan.', 'CHE against the series that already existed for this country. Each comparison first says what the reference series is and where it comes from; then come the charts and, below them, what the differences that matter are due to.')}</p>
    ${ext ? `<section class="cmp-bloque" id="cmp-ehp">
      <h5 class="sub">${esc(ext.titulo)}</h5>
      <div class="cmp-cab"><p>${cabExt(ext)}</p></div>
      ${ext.antes}
      ${ext.graf}
      ${difExtHTML(difE, ext.causa)}
      ${ext.despues}
    </section>` : `<p class="nota cmp-sin" id="cmp-ehp"><b>Energy History Project.</b> ${t('Para este país no hay comparación con las series de los historiadores de la energía.', 'For this country there is no comparison with the energy historians\' series.')}</p>`}
    ${difE?.atlas ? atlasHTML(difE.atlas) : ''}
    <section class="cmp-bloque" id="cmp-gcp">
      <h5 class="sub">Global Carbon Project</h5>
      ${difG ? cabGcpBase(difG) : `<div class="cmp-cab">${cabGcp()}</div>`}
      ${secG.html}
      ${difG ? difGcpHTML(difG) : pendienteDif()}
    </section>
    ${otras ? `<section class="cmp-bloque detalle" id="cmp-otras"><h5 class="sub">${esc(otras.titulo)}</h5>${otras.html}</section>` : ''}`;
  return { html, pinta(cont) { ext?.pinta(cont); secG.pinta(cont); } };
}

const GCP_ORD = ['coal', 'oil', 'gas', 'coal_oil_gas'];
const COMB_SID = { coal: 'carbon', oil: 'petroleo', gas: 'gas' };
const GCP_CORTE = 1960;
const GCP_DE = { coal: t('del carbón', 'coal'), oil: t('del petróleo', 'oil'), gas: t('del gas', 'gas'), coal_oil_gas: t('del total de carbón, petróleo y gas', 'total coal, oil and gas') };
const GCP_NOM = { coal: t('carbón', 'coal'), oil: t('petróleo', 'oil'), gas: t('gas', 'gas'), coal_oil_gas: t('total', 'total') };
const GCP_COL = { che: COL.tinta, gcp: '#9aa0a8', mas: COL.naranja, menos: COL.azul };
const GCPV = { ventana: Q.get('gcp') === 'todo' ? 'todo' : '1960', dif: Q.get('gcpd') === 'mt' ? 'mt' : 'pct' };
const conSigno = (v, d) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v), d)}`);
async function cargarGcp(iso) {
  const tx = await cargar('gcp_lineas/textos.json').catch(() => null);
  if (!tx || !(tx.paises || []).includes(iso)) return { tx, d: null };
  return { tx, d: await cargar(`gcp_lineas/${iso}.json`).catch(() => null) };
}
function filasGcp(o) {
  const n = o.n, cod = (k) => (o[k] ? desRLE(o[k], n) : null);
  const [cl, mche, mgcp, mdif, chef, gcpf] = ['cl', 'mche', 'mgcp', 'mdif', 'chef', 'gcpf'].map(cod);
  const tipos = {}, xs = {};
  Object.entries(o.x || {}).forEach(([k, v]) => { const txt = v.some((q) => typeof q === 'string'); tipos[k] = txt ? 'txt' : 'num'; xs[k] = txt ? desRLE(v, n) : v; });
  const lista = (s) => (s ? String(s).split(';').map((q) => q.trim()).filter(Boolean) : []);
  const filasF = d3.range(n).map((i) => ({
    y: o.y0 + i, che: o.che?.[i] ?? null, gcp: o.gcp?.[i] ?? null, dif: o.dif?.[i] ?? null, pct: o.pct?.[i] ?? null,
    cl: cl?.[i] || '', mche: mche?.[i] || '', mgcp: mgcp?.[i] || '', mdif: mdif?.[i] || '', chef: lista(chef?.[i]), gcpf: lista(gcpf?.[i]),
    x: Object.fromEntries(Object.keys(xs).map((k) => [k, xs[k][i] === '' ? null : xs[k][i] ?? null])),
  }));
  return { filas: filasF, tipos };
}
function extrasGcp(tipos) {
  const ks = Object.keys(tipos), de = (re, tp) => ks.filter((k) => re.test(k) && tipos[k] === tp);
  const sNum = de(/^salto/i, 'num');
  return { salto: de(/^salto/i, 'txt')[0] || null, tipo: de(/tipo.*salto|salto.*tipo/i, 'txt')[0] || null,
    saltoMt: sNum.find((k) => /mt/i.test(k)) || sNum.find((k) => !/pct|porc/i.test(k)) || null,
    saltoPct: sNum.find((k) => /pct|porc/i.test(k)) || null, origen: de(/^origen/i, 'txt')[0] || null, etiqueta: de(/^etiqueta/i, 'txt')[0] || null };
}
const haySalto = (f, ex) => (ex.salto && f.x[ex.salto]) || (ex.tipo && f.x[ex.tipo]) || (!ex.salto && !ex.tipo && ex.saltoMt && f.x[ex.saltoMt] != null) || false;
const tiposSalto = (f, ex) => (ex.tipo && f.x[ex.tipo] ? String(f.x[ex.tipo]).split(';').map((q) => q.trim()).filter(Boolean) : []);
function textoCodGcp(tx, cod, pref) {
  const dics = Object.entries(tx || {}).filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v));
  for (const [, v] of [...dics.filter(([k]) => k.includes(pref)), ...dics.filter(([k]) => !k.includes(pref))]) {
    const e = v[cod];
    if (e && typeof e === 'object' && (e.es || e.en)) return { larga: t(e.es, e.en), corta: t(e.corta_es || e.breve_es, e.corta_en || e.breve_en) || '' };
  }
  return null;
}
const SALTO_CORTO = {
  cambio_fuente_1950: t('cambio de fuente (1950)', 'source change (1950)'),
  mitchell_comercio: t('entra o sale el comercio de Mitchell', 'Mitchell trade enters or leaves'),
  doble_computo_europa_central: t('doble cómputo', 'double counting'),
  otro: '',
};
const ORIGEN_CORTO = {
  cdiac_produccion_sin_comercio: [t('GCP: producción, sin comercio', 'GCP: production, no trade'), '#f6d5c0'],
  cdiac_comercio_parcial: [t('GCP: producción y parte del comercio', 'GCP: production and part of trade'), '#fae6d8'],
  cdiac_comercio_mitchell: [t('GCP: producción y comercio de Mitchell', 'GCP: production and Mitchell trade'), '#dde8f5'],
  cdiac_sin_determinar: [t('GCP: no se sabe si lleva comercio', 'GCP: unknown whether trade is included'), '#ece9e2'],
  onu_desde_1950: [t('GCP: estadísticas de energía de la ONU', 'GCP: United Nations energy statistics'), null],
  otro: [t('GCP: otra fuente', 'GCP: another source'), '#e6eedc'],
  mixto: [t('GCP: varios orígenes', 'GCP: several origins'), '#efe8f4'],
};
function etqSalto(tx, cod) {
  const d = textoCodGcp(tx, cod, 'salto');
  const corta = cod in SALTO_CORTO ? SALTO_CORTO[cod] : d?.corta || '';
  return { larga: d?.larga || mayus(corta) || t('Cambio brusco en la serie del GCP', 'Sharp change in the GCP series'), corta };
}
function etqOrigen(tx, cod) {
  const d = textoCodGcp(tx, cod, 'origen');
  const corta = ORIGEN_CORTO[cod]?.[0] || (d ? `GCP: ${d.corta || d.larga}` : t('GCP: otra fuente', 'GCP: another source'));
  return { corta, larga: d?.larga || corta };
}
function porQueFalta(lado, comb, y, lims) {
  const L = lims[lado][comb], quien = lado === 'che' ? 'CHE' : t('el GCP', 'the GCP'), deQ = lado === 'che' ? t('de CHE', "CHE's") : t('del GCP', "the GCP's");
  const nom = GCP_NOM[comb];
  if (!L) return t(`${quien} no tiene serie de ${nom} para este país`, `${mayus(quien)} has no ${nom} series for this country`);
  if (y < L[0]) return t(`la serie de ${nom} ${deQ} empieza en ${L[0]}`, `${deQ} ${nom} series starts in ${L[0]}`);
  if (y > L[1]) return t(`la serie de ${nom} ${deQ} acaba en ${L[1]}`, `${deQ} ${nom} series ends in ${L[1]}`);
  return t(`${quien} no tiene cifra de ${nom} ese año`, `${mayus(quien)} has no ${nom} figure that year`);
}
function grafGcp(caja, k, F, o) {
  caja.innerHTML = '';
  const W = Math.max(250, caja.clientWidth);
  const m = { t: 22, r: 12, l: 50 }, hP = 132, sep = 16, hD = 48, pie = 24;
  const yP0 = m.t + hP, yD0 = yP0 + sep, yD1 = yD0 + hD, H = yD1 + pie;
  const vis = F.filter((f) => f.y >= o.x0 && f.y <= o.x1);
  const svg = d3.select(caja).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img')
    .attr('aria-label', t(`CO2 ${GCP_DE[k]}: CHE y el Global Carbon Project, y su diferencia`, `${mayus(GCP_DE[k])} CO2: CHE and the Global Carbon Project, and their difference`));
  const x = d3.scaleLinear().domain([o.x0, o.x1]).range([m.l, W - m.r]);
  const vals = vis.flatMap((f) => [f.che, f.gcp]).filter((v) => v != null);
  const paso = Math.max(0.8, x(o.x0 + 1) - x(o.x0));
  if (!vals.length) {
    svg.append('text').attr('class', 'rotulo').attr('x', (m.l + W - m.r) / 2).attr('y', (m.t + yD1) / 2).attr('text-anchor', 'middle').attr('fill', '#7a7f87')
      .text(F.length ? t('Sin cifras en estos años', 'No figures in these years') : t('Sin cifras de este combustible', 'No figures for this fuel'));
    return;
  }
  const y = d3.scaleLinear().domain([Math.min(0, d3.min(vals)), d3.max(vals) * 1.06 || 1]).nice(4).range([yP0, m.t]);
  const acc = o.dif === 'mt' ? (f) => f.dif : (f) => f.pct;
  const maxAbs = d3.max(vis, (f) => (acc(f) == null ? null : Math.abs(acc(f)))) || 0;
  const L = o.dif === 'mt' ? (d3.scaleLinear().domain([0, maxAbs || 1]).nice(2).domain()[1]) : ([10, 25, 50, 100].find((q) => maxAbs <= q) || 100);
  const yd = d3.scaleLinear().domain([-L, L]).range([yD1, yD0]);
  const idp = pid();
  patron(svg, idp, '#b9b4a8', 1);
  if (o.ex.origen) {
    const trs = [];
    vis.forEach((f) => { const c = f.x[o.ex.origen]; const u = trs[trs.length - 1]; if (c && u && u.c === c && u.b === f.y - 1) u.b = f.y; else if (c) trs.push({ c, a: f.y, b: f.y }); });
    trs.forEach((r) => {
      const col = o.colOrigen(r.c);
      if (!col) return;
      const xa = x(Math.max(o.x0, r.a - 0.5)), xb = x(Math.min(o.x1, r.b + 0.5));
      svg.append('rect').attr('x', xa).attr('width', Math.max(1, xb - xa)).attr('y', m.t).attr('height', hP).attr('fill', col);
      const l = etqOrigen(o.tx, r.c).corta;
      if (xb - xa >= l.length * 5.3 + 8) svg.append('text').attr('class', 'rotulo gcp-origen').attr('x', xa + 4).attr('y', m.t + 10).text(l);
    });
  }
  svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat(''));
  svg.append('g').attr('class', 'eje').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((v) => fmt(v)).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
  svg.append('text').attr('class', 'rotulo').attr('x', m.l + 4).attr('y', m.t - 8).text('Mt CO2');
  vis.forEach((f, i) => {
    if (f.cl !== 'observed' || i === 0 || vis[i - 1].cl === 'observed' || !vis[i - 1].cl) return;
    svg.append('line').attr('x1', x(f.y)).attr('x2', x(f.y)).attr('y1', m.t).attr('y2', yD1).attr('stroke', '#a39e93').attr('stroke-width', 1).attr('stroke-dasharray', '3 3');
    if (W - m.r - x(f.y) > 70) svg.append('text').attr('class', 'rotulo gcp-toma').attr('x', x(f.y) + 4).attr('y', yP0 - 6).text(t('CHE = GCP →', 'CHE = GCP →'));
  });
  svg.append('rect').attr('x', m.l).attr('y', yD0).attr('width', W - m.l - m.r).attr('height', hD).attr('fill', '#f7f5ef');
  vis.filter((f) => acc(f) == null && (f.che != null || f.gcp != null)).forEach((f) => svg.append('rect').attr('x', x(f.y - 0.5)).attr('width', paso).attr('y', yD0).attr('height', hD).attr('fill', `url(#${idp})`));
  vis.filter((f) => acc(f) != null).forEach((f) => {
    const v = acc(f), vc = Math.max(-L, Math.min(L, v));
    if (v === 0) return;
    svg.append('rect').attr('x', x(f.y) - paso / 2).attr('width', Math.max(0.8, paso - (paso > 3 ? 0.6 : 0))).attr('y', Math.min(yd(0), yd(vc))).attr('height', Math.max(0.6, Math.abs(yd(vc) - yd(0))))
      .attr('fill', v > 0 ? GCP_COL.mas : GCP_COL.menos).attr('opacity', 0.85);
    if (Math.abs(v) > L) { const arr = v > 0, cy = arr ? yD0 : yD1, s = arr ? 1 : -1; svg.append('path').attr('d', `M${x(f.y) - 3.5},${cy + 6 * s}L${x(f.y) + 3.5},${cy + 6 * s}L${x(f.y)},${cy}Z`).attr('fill', COL.tinta); }
  });
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', yd(0)).attr('y2', yd(0)).attr('stroke', COL.tinta).attr('stroke-width', 1);
  const etD = (v) => (o.dif === 'mt' ? conSigno(v) : `${conSigno(v, 0)} %`);
  [[L, yD0 + 8], [0, yd(0) + 3.5], [-L, yD1 - 1]].forEach(([v, yy]) => svg.append('text').attr('class', 'gcp-dif-eje').attr('x', m.l - 5).attr('y', yy).attr('text-anchor', 'end').text(v === 0 ? '0' : etD(v)));
  svg.append('text').attr('class', 'rotulo gcp-dif-t').attr('x', m.l + 4).attr('y', yD0 - 4).text(o.dif === 'mt' ? t('CHE − GCP, Mt', 'CHE − GCP, Mt') : t('CHE − GCP, % del GCP', 'CHE − GCP, % of GCP'));
  const xt = d3.ticks(o.x0, o.x1, Math.max(2, Math.min(8, Math.round((W - m.l) / 72)))).filter((v) => Number.isInteger(v));
  svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${yD1})`).call(d3.axisBottom(x).tickValues(xt).tickFormat(d3.format('d')).tickSizeOuter(0));
  franjaAvisos(svg, x, yD1, avisosDe(o.cif(k), o.x0, o.x1), o.x0, o.x1);
  const tramos = (val, parcial) => {
    const out = [];
    let cur = null;
    vis.forEach((f) => {
      const v = val(f);
      if (v == null) { cur = null; return; }
      const p = parcial(f);
      if (!cur || cur.p !== p) { const prev = cur && cur.pts[cur.pts.length - 1]; cur = { p, pts: prev ? [prev] : [] }; out.push(cur); }
      cur.pts.push([f.y, v]);
    });
    return out;
  };
  const linea = d3.line().x((d) => x(d[0])).y((d) => y(d[1]));
  [['gcp', (f) => f.gcp, (f) => f.gcpf.length > 0, 1.7], ['che', (f) => f.che, (f) => f.chef.length > 0, 2.1]].forEach(([lado, val, parc, ancho]) => {
    tramos(val, parc).forEach((tr) => {
      if (tr.pts.length > 1) svg.append('path').attr('d', linea(tr.pts)).attr('fill', 'none').attr('stroke', GCP_COL[lado]).attr('stroke-width', ancho).attr('stroke-dasharray', tr.p ? '1.5 2.6' : null).attr('stroke-linejoin', 'round');
      else svg.append('circle').attr('cx', x(tr.pts[0][0])).attr('cy', y(tr.pts[0][1])).attr('r', 1.9).attr('fill', GCP_COL[lado]);
    });
  });
  if (o.ex.salto || o.ex.tipo || o.ex.saltoMt) {
    let ultX = -Infinity;
    vis.filter((f) => haySalto(f, o.ex)).forEach((f) => {
      const v = f.gcp ?? f.che;
      if (v == null) return;
      const cx = x(f.y), cy = y(v);
      const l = [...new Set(tiposSalto(f, o.ex).map((c) => etqSalto(o.tx, c).corta).filter(Boolean))].join(' · ');
      const s = l ? 4.5 : 3.4;
      svg.append('path').attr('d', `M${cx - s},${cy - 3 - 1.5 * s}L${cx + s},${cy - 3 - 1.5 * s}L${cx},${cy - 3}Z`).attr('fill', l ? COL.tinta : '#8a8f98').attr('stroke', '#fff').attr('stroke-width', 0.8);
      if (!l) return;
      const ancho = l.length * 5.5;
      const lx = Math.max(m.l + ancho / 2, Math.min(W - m.r - ancho / 2, cx));
      if (lx - ancho / 2 > ultX + 4) { svg.append('text').attr('class', 'rotulo gcp-salto').attr('x', lx).attr('y', Math.max(m.t + 2, cy - 14)).attr('text-anchor', 'middle').text(l); ultX = lx + ancho / 2; }
    });
  }
  const regla = svg.append('line').attr('y1', m.t).attr('y2', yD1).attr('stroke', COL.tinta).style('display', 'none');
  const marcas = svg.append('g');
  const porAnio = new Map(F.map((f) => [f.y, f]));
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', yD1 - m.t).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const yr = Math.round(x.invert(d3.pointer(ev)[0]));
      const f = porAnio.get(yr);
      marcas.selectAll('*').remove();
      if (!f || yr < o.x0 || yr > o.x1) { regla.style('display', 'none'); tip(null); return; }
      regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
      [['gcp', f.gcp], ['che', f.che]].forEach(([lado, v]) => { if (v != null) marcas.append('circle').attr('cx', x(yr)).attr('cy', y(v)).attr('r', 3.6).attr('fill', GCP_COL[lado]).attr('stroke', '#fff').attr('stroke-width', 1.2); });
      tip(tipGcp(f, k, o), ev);
    })
    .on('mouseleave', () => { regla.style('display', 'none'); marcas.selectAll('*').remove(); tip(null); });
}
function tipGcp(f, k, o) {
  const tx = o.tx, mot = (c) => (c && tx.motivos?.[c] ? t(tx.motivos[c].es, tx.motivos[c].en) : '');
  const clase = (c) => (tx.clases?.[c] ? t(tx.clases[c].es, tx.clases[c].en) : '');
  const nomC = tx.combustibles?.[k] ? t(tx.combustibles[k].es, tx.combustibles[k].en) : k;
  const total = k === 'coal_oil_gas';
  const sinCifra = (lado) => {
    const v = lado === 'che' ? f.che : f.gcp;
    if (v != null) return '';
    let s = mot(lado === 'che' ? f.mche : f.mgcp) || (lado === 'che' ? t('CHE no tiene cifra ese año', 'CHE has no figure that year') : t('El GCP no da cifra ese año', 'The GCP gives no figure that year'));
    if (!total) { const p = porQueFalta(lado, k, f.y, o.lims); if (/empieza|acaba|starts|ends|no tiene serie|has no .* series/.test(p)) s += `: ${p}`; }
    return s;
  };
  const faltan = (lado) => {
    const xs = lado === 'che' ? f.chef : f.gcpf;
    if (!xs.length) return '';
    return `<br><span class="t-parcial">${t('Total parcial, cota mínima', 'Partial total, lower bound')}: ${xs.map((c) => `${t('falta', 'missing')} ${GCP_NOM[c] || c} (${porQueFalta(lado, c, f.y, o.lims)})`).join('; ')}</span>`;
  };
  let h = `<b>${f.y}</b> · ${esc(nomC)}`;
  h += `<div class="t-proc"><span class="t-cuad" style="background:${GCP_COL.che}"></span>CHE: ${f.che != null ? `<b class="t-num">${fmt(f.che)}</b> Mt${f.cl ? `<br><span class="t-det">${esc(clase(f.cl))}</span>` : ''}` : `<span class="t-det">${esc(sinCifra('che'))}</span>`}${faltan('che')}</div>`;
  h += `<div class="t-proc"><span class="t-cuad" style="background:${GCP_COL.gcp}"></span>Global Carbon Project: ${f.gcp != null ? `<b class="t-num">${fmt(f.gcp)}</b> Mt` : `<span class="t-det">${esc(sinCifra('gcp'))}</span>`}${faltan('gcp')}`;
  if (o.ex.origen && f.x[o.ex.origen]) h += `<br><span class="t-det">${t('De dónde sale', 'Where it comes from')}: ${esc(etqOrigen(tx, f.x[o.ex.origen]).larga)}</span>`;
  if (o.ex.etiqueta && f.x[o.ex.etiqueta]) h += `<br><span class="t-det">${t('Etiqueta de fuente en el fichero del GCP', 'Source label in the GCP file')}: ${esc(f.x[o.ex.etiqueta])}</span>`;
  h += '</div>';
  h += `<div class="t-proc">${t('Diferencia', 'Difference')} CHE − GCP: ${f.dif != null ? `<b class="t-num">${conSigno(f.dif)} Mt</b>${f.pct != null ? ` · <b class="t-num">${conSigno(f.pct, 1)} %</b>` : ''}` : ''}${f.mdif ? `${f.dif != null ? '<br>' : ''}<span class="t-det">${esc(mot(f.mdif))}</span>` : ''}</div>`;
  if (haySalto(f, o.ex)) {
    const tps = tiposSalto(f, o.ex);
    const tam = [o.ex.saltoMt && f.x[o.ex.saltoMt] != null ? `${conSigno(f.x[o.ex.saltoMt])} Mt` : '', o.ex.saltoPct && f.x[o.ex.saltoPct] != null ? `${conSigno(f.x[o.ex.saltoPct], 1)} %` : ''].filter(Boolean).join(', ');
    h += `<div class="t-proc"><b>${t('Salto en la serie del GCP', 'Jump in the GCP series')}</b>${tam ? ` ${t('frente al año anterior', 'from the previous year')}: <b class="t-num">${tam}</b>` : ''}${tps.map((c) => `<br><span class="t-det">${esc(etqSalto(tx, c).larga)}</span>`).join('')}</div>`;
  }
  return h + (f.che != null ? tipAvisos(o.cif(k), f.y) : '');
}
function seccionGcp(G, iso) {
  const { tx, d } = G || {};
  if (!tx || !d) return { html: `<p class="nota">${t('Este país no está en la tabla que compara el CO2 de CHE con el del Global Carbon Project.', 'This country is not in the table comparing CHE\'s CO2 with the Global Carbon Project\'s.')}</p>`, pinta: () => {} };
  const porC = Object.fromEntries(GCP_ORD.filter((k) => d.comb[k]).map((k) => [k, filasGcp(d.comb[k])]));
  const tipos = Object.assign({}, ...Object.values(porC).map((p) => p.tipos));
  const ex = extrasGcp(tipos);
  const lims = { che: {}, gcp: {} };
  Object.entries(porC).forEach(([k, p]) => ['che', 'gcp'].forEach((lado) => { const ys = p.filas.filter((f) => f[lado] != null).map((f) => f.y); if (ys.length) lims[lado][k] = [ys[0], ys[ys.length - 1]]; }));
  const conCifra = Object.values(porC).flatMap((p) => p.filas.filter((f) => f.che != null || f.gcp != null).map((f) => f.y));
  const a0 = d3.min(conCifra), a1 = d3.max(conCifra);
  const sin1960 = a0 == null || a0 > GCP_CORTE - 5;
  const colOrigen = (c) => (c in ORIGEN_CORTO ? ORIGEN_CORTO[c][1] : '#eeeae0');
  const serie = (s) => (tx.series || []).find((q) => q.serie === s) || {};
  const nomC = (k) => (tx.combustibles?.[k] ? t(tx.combustibles[k].es, tx.combustibles[k].en) : k);
  const haySaltos = !!(ex.salto || ex.tipo || ex.saltoMt);
  const tri = (col, s) => `<svg width="12" height="10" aria-hidden="true"><path d="M${6 - s},1L${6 + s},1L6,${1 + 1.5 * s}Z" fill="${col}"/></svg>`;
  const leyExtra = haySaltos ? [`<span class="larga">${tri(COL.tinta, 4.5)}<b class="ley-t">${t('salto del GCP que coincide con un cambio de fuente, el comercio de Mitchell o el doble cómputo', 'GCP jump coinciding with a source change, Mitchell trade or double counting')}</b></span>`,
    `<span>${tri('#8a8f98', 3.4)}${t('otro salto del GCP', 'other GCP jump')}</span>`] : [];
  const leyOrigen = (x0, x1) => {
    if (!ex.origen) return '';
    const vistos = new Set(Object.values(porC).flatMap((p) => p.filas.filter((f) => f.y >= x0 && f.y <= x1).map((f) => f.x[ex.origen]).filter(Boolean)));
    const orden = [...Object.keys(ORIGEN_CORTO), ...[...vistos].filter((c) => !(c in ORIGEN_CORTO)).sort()];
    return orden.filter((c) => vistos.has(c) && colOrigen(c)).map((c) => `<span><i class="cuad" style="background-color:${colOrigen(c)};border:1px solid #c9c4b8"></i>${esc(etqOrigen(tx, c).corta)}</span>`).join('')
      + (vistos.has('onu_desde_1950') ? `<span><i class="cuad" style="background-color:#fff;border:1px solid #c9c4b8"></i>${esc(etqOrigen(tx, 'onu_desde_1950').corta)}</span>` : '');
  };
  const cita2 = (s) => `${esc(t(s.linea_es, s.linea_en))}${s.licencia_es ? ` ${esc(t(s.licencia_es, s.licencia_en))}` : ''}`;
  const html = `<p>${t('Las gráficas comparan lo mismo en las dos series: el CO2 de quemar carbón, petróleo y gas en el país, sin cemento ni antorchas. Cada panel es un combustible; debajo de cada uno, la diferencia año a año.', 'The charts compare the same thing in both series: CO2 from burning coal, oil and gas in the country, without cement or flaring. Each panel is one fuel; under each one, the difference year by year.')}</p>
    <div class="cand-ctl" id="gcp-ctl">
      <div class="pastillas g-modo${sin1960 ? ' apagado' : ''}" data-g="ventana" role="group"><button type="button" data-v="1960" aria-pressed="${!sin1960 && GCPV.ventana === '1960'}" ${sin1960 ? 'disabled' : ''}>${t(`hasta ${GCP_CORTE}`, `up to ${GCP_CORTE}`)}</button><button type="button" data-v="todo" aria-pressed="${sin1960 || GCPV.ventana === 'todo'}">${t('serie entera', 'whole series')}</button></div>
      <div class="pastillas g-modo" data-g="dif" role="group"><button type="button" data-v="pct" aria-pressed="${GCPV.dif === 'pct'}">${t('diferencia en %', 'difference in %')}</button><button type="button" data-v="mt" aria-pressed="${GCPV.dif === 'mt'}">${t('en Mt', 'in Mt')}</button></div>
      ${sin1960 ? `<p class="nota g-modo-nota">${t(`Las dos series empiezan después de ${GCP_CORTE - 5}: se ve la serie entera.`, `Both series start after ${GCP_CORTE - 5}: the whole series is shown.`)}</p>` : ''}
    </div>
    <figure class="grafica gcp-fig" data-sin-serie="1">
      <p class="g-titulo">${t(`El CO2 de CHE frente al Global Carbon Project: ${esc(nombrePais(iso))}`, `CHE's CO2 against the Global Carbon Project: ${esc(nombrePais(iso))}`)}</p>
      <p class="g-sub">${esc(t(tx.nota_es, tx.nota_en))} ${t('Línea punteada: total parcial, cota mínima. En la franja de abajo, naranja si CHE queda por encima del GCP y azul si queda por debajo; rayado, los años sin diferencia (el motivo, al pasar el ratón); un triángulo marca la barra que se sale de la escala. El trazo vertical marca dónde empieza CHE a tomar la cifra del GCP.', 'Dotted line: partial total, lower bound. In the strip below, orange when CHE is above the GCP and blue when below; hatched, years without a difference (hover for the reason); a triangle marks a bar off the scale. The vertical dash marks where CHE starts taking the GCP figure.')}${ex.origen ? ` ${t('Las franjas de color dicen de dónde sale la cifra del GCP en cada tramo, según la base.', 'The coloured bands say where the GCP figure comes from in each span, according to the dataset.')}` : ''}${haySaltos ? ` ${t('Los triángulos marcan los saltos bruscos de la serie del GCP.', 'Triangles mark sharp jumps in the GCP series.')}` : ''}</p>
      ${leyendaLinea([{ label: 'CHE', color: GCP_COL.che, ancho: 2.2 }, { label: 'Global Carbon Project', color: GCP_COL.gcp, ancho: 2 }, { label: t('total parcial (cota mínima)', 'partial total (lower bound)'), color: '#5b6068', ancho: 2, dash: '1.5 2.6' }]).replace('</div>', `${leyExtra.join('')}</div>`)}
      ${leyendaCuad([{ label: t('CHE por encima del GCP', 'CHE above the GCP'), color: GCP_COL.mas }, { label: t('CHE por debajo', 'CHE below'), color: GCP_COL.menos }, { label: t('sin diferencia', 'no difference'), color: '#b9b4a8', rayado: true }])}
      ${ex.origen ? '<div class="leyenda gcp-ley-origen" id="gcp-ley-origen"></div>' : ''}
      <div class="gcp-paneles" id="g-gcp">${GCP_ORD.map((k) => `<div class="gcp-panel" data-c="${k}"><p class="gcp-panel-t">${esc(nomC(k))}</p><div class="gcp-svg"></div></div>`).join('')}</div>
      <figcaption class="g-pie">${cita2(serie('che'))} ${cita2(serie('gcp'))} ${cita('gcp')}</figcaption>
    </figure>
    ${tx.total_es ? `<p class="nota">${esc(t(tx.total_es, tx.total_en))}</p>` : ''}
    ${haySaltos && tx.salto_es ? `<p class="nota">${esc(t(tx.salto_es, tx.salto_en))}</p>` : ''}`;
  const pinta = (cont) => {
    const el = cont.querySelector('#g-gcp');
    if (!el) return;
    const cif = (k) => { const q = (porC[k]?.filas || []).filter((f) => f.che != null); return q.length ? [{ sid: COMB_SID[k] ? `co2_${COMB_SID[k]}` : 'co2_combustion', iso, nom: nomC(k), min: q[0].y, max: q[q.length - 1].y }] : []; };
    const atajo = () => (sin1960 || GCPV.ventana === 'todo' ? [a0, a1] : [a0, Math.min(GCP_CORTE, a1)]);
    const marcaAtajo = () => cont.querySelectorAll('#gcp-ctl [data-g="ventana"] button').forEach((b) => b.setAttribute('aria-pressed', per.a === a0 && per.b === (b.dataset.v === 'todo' ? a1 : Math.min(GCP_CORTE, a1))));
    const dibuja = () => {
      const o = { x0: per.a, x1: per.b, dif: GCPV.dif, ex, tx, lims, colOrigen, cif };
      marcaAtajo();
      const lo = cont.querySelector('#gcp-ley-origen');
      if (lo) lo.innerHTML = leyOrigen(o.x0, o.x1);
      ponerCaja(el, avisosDe(GCP_ORD.flatMap(cif), o.x0, o.x1), { franja: true });
      GCP_ORD.forEach((k) => grafGcp(el.querySelector(`.gcp-panel[data-c="${k}"] .gcp-svg`), k, porC[k]?.filas || [], o));
    };
    const per = mandoPeriodo(el, { min: a0, max: a1, a: atajo()[0], b: atajo()[1], alCambiar: dibuja });
    vivo(el, dibuja);
    cont.querySelector('#gcp-ctl')?.addEventListener('click', (e) => {
      const bt = e.target.closest('button[data-v]:not([disabled])');
      if (!bt) return;
      const g = bt.parentElement.dataset.g;
      GCPV[g] = bt.dataset.v;
      if (g === 'ventana') per.poner(...atajo());
      else bt.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === bt));
      guardaURL();
      dibuja();
    });
  };
  return { html, pinta };
}
async function parteEnergia(cont) {
  const { iso, core, det, tab } = DOC;
  if (!tab) {
    cont.innerHTML = `${cabParte(t('energía fósil', 'fossil energy'))}<div class="caja-pendiente">${t('Este país o territorio no tiene ficha de energía fósil: la base no le asigna cifras propias en sus fronteras de hoy.', 'This country or territory has no fossil-energy sheet: the base assigns it no figures of its own within present-day borders.')}</div>`;
    return;
  }
  const bloques = tab.bloques || [];
  const clave = (c, f) => `${c}_${f}`;
  const [wp, dt, gcpL, ehpL, comun] = await Promise.all([cargar(`wiki/paises/${iso}.json`).catch(() => null), cargarDetalle(iso, tab), cargarGcp(iso), cargarEhpL(iso), difComun()]);
  const metodoCO2 = (() => {
    const s = t(comun?.metodo_energia_a_co2_es, comun?.metodo_energia_a_co2_en);
    if (!s) return '';
    const [f0, ...resto] = frases(s);
    return `${f0.length < 80 ? `<b>${esc(f0)}</b> ${esc(resto.join(' '))}` : esc(s)} ${cita('gcp', 'ipcc')}`;
  })();
  const detalle = dt || ehpL ? seccionDetalle(dt || {}, tab, iso, ehpL) : null;
  const rev = detalle?.rev || null;
  const cmp = await seccionComparaciones(iso, detalle, gcpL);
  const flujosTot = wp?.total_fosil?.flujos || [];
  const disponibles = [...COMB.flatMap(([c, ce]) => FLUJO.map(([f, fe]) => [clave(c, f), bloques.find((b) => b.combustible === ce && b.flujo === fe)])).filter(([, b]) => b),
    ...FLUJO.map(([f, fe]) => [clave('total', f), flujosTot.find((x) => x.flujo === fe)]).filter(([, b]) => b)];
  if (!disponibles.some(([k]) => k === ST.serie)) ST.serie = (disponibles.find(([k]) => k === 'carbon_prod') || disponibles[0])?.[0];
  guardaURL();
  const [c, fl] = ST.serie.split('_');
  if (c === 'total') return parteTotal(cont, { wp, fl, disponibles, resumen: enWiki.get(iso), rev, cmp });
  const ce = COMB.find((x) => x[0] === c)[1], fe = FLUJO.find((x) => x[0] === fl)[1];
  const b = bloques.find((x) => x.combustible === ce && x.flujo === fe);
  const nomSerie = `${COMB.find((x) => x[0] === c)[2]} · ${FLUJO.find((x) => x[0] === fl)[2]}`;
  const nomComb = COMB.find((x) => x[0] === c)[2];
  const tituloSerie = `${nomComb.charAt(0).toUpperCase()}${nomComb.slice(1)} — ${FLUJO.find((x) => x[0] === fl)[2]}, ${nombrePais(iso)} (PJ)`;
  const delBloque = (arr) => (arr || []).filter((r) => r.combustible === ce && r.flujo === fe);
  const fuentes = delBloque(tab.fuentes_por_pais).sort((a, z) => a.desde - z.desde);
  const totPJ = d3.sum(fuentes, (r) => r.pj);
  const cands = delBloque(tab.candidatas).sort((a, z) => a.desde - z.desde);
  const rell = delBloque(tab.relleno).sort((a, z) => a.desde - z.desde);
  const front = delBloque(tab.fronteras).sort((a, z) => a.desde - z.desde);
  const [cand, ejemplos, md] = await Promise.all([
    cargar(`cand/${iso}.json`).catch(() => ({})).then(async (pub) => {
      if (!LOCAL || C.copia_publica) return pub;
      const int = await cargar(`cand_interno/${iso}.json`).catch(() => null);
      return int ? { ...int, _recorte: pub._recorte, _anios: pub._anios, _aviso: pub._aviso, _interno: true } : pub;
    }),
    (tab.ejemplos_fuente || []).length ? cargar(`wiki/ejemplos/${iso}.json`).catch(() => []) : [],
    fetch(`data/che/wiki/fichas/${iso}.${EN ? 'en' : 'es'}.md`).then((r) => (r.ok ? r.text() : null)).catch(() => null),
  ]);
  const candS = cand[`${ce}|${fe}`] || {};
  const interno = !!cand._interno;
  const aniosRec = (cand._anios || {})[`${ce}|${fe}`] || {};
  const parcialY = (cand._parcial || {})[`${ce}|${fe}`] || [];
  const cuotaS = (cand._cuota || {})[`${ce}|${fe}`] || null;
  const cuotaY = cuotaS?.anios || [];
  const enTramo = (lista, y) => (lista || []).find(([a, z]) => y >= a && y <= z)?.[2] ?? null;
  const cuotaO = cuotaY.length ? { anios: new Set(cuotaY), de: (y) => enTramo(cuotaS.cuota, y), terr: (y) => enTramo(cuotaS.territorio, y) } : null;
  const terrs = cuotaS ? [...new Set(cuotaS.territorio.map((r) => r[2]))] : [];
  const sinFechas = (n) => String(n).replace(/\s*\([^)]*\)\s*$/, '');
  const terrCorto = terrs.length ? `${sinFechas(terrs[0])}${new Set(terrs.map(sinFechas)).size > 1 ? '…' : ''}` : '';
  const LEY_CUOTA = cuotaO ? t(`a trazos, sobre azul: fuente de ${terrCorto} × cuota de ${nombrePais(iso)}`, `dashed, on blue: source for ${terrCorto} × share of ${nombrePais(iso)}`) : '';
  const avisoS = (cand._aviso || {})[`${ce}|${fe}`] || {};
  const conAviso = (id, y) => avisoS[id]?.anios.includes(y);
  const notaS = (cand._nota || {})[`${ce}|${fe}`] || {};
  const uniS = (cand._unidad || {})[`${ce}|${fe}`] || {};
  const celdaUnidad = (id) => {
    const un = uniS[id];
    if (!un?.u?.length) return '—';
    const lin = un.u.map((u, i) => `${t(`«${esc(u)}»`, `“${esc(unidadImp(u))}”`)}${un.f?.[i] ? ` (1 = ${porUnidad(un.f[i])})` : ''}`);
    const b = un.b?.length ? `<br><small class="nota">${t(`con el paso de poder calorífico superior a inferior de la base (× ${un.b.map((v) => numL(v, 2)).join(' o × ')})`, `with the dataset's step from gross to net calorific value (× ${un.b.map((v) => numL(v, 2)).join(' or × ')})`)}</small>` : '';
    return lin.join('<br>') + b;
  };
  const parcialTxt = parcialY.length ? ` ${t(`En ${spansTxt(tramosDe(parcialY), 6)} la serie final suma varios territorios del país de hoy; las fuentes se dibujan para el territorio principal (franja clara).`, `In ${spansTxt(tramosDe(parcialY), 6)} the final series adds up several territories of the present-day country; sources are drawn for the main territory (light band).`)}` : '';
  const final = core?.series?.[`ene_${c}_${fl}`] ? filas(core.series[`ene_${c}_${fl}`]) : [];
  const ejB = ejemplos.filter((e) => e.combustible === ce && e.flujo === fe);
  const ejImg = ejemplos.filter((e) => e.img);
  const secs = [['e1', t('Fuentes', 'Sources')], ['e2', t('Series comparadas', 'Series compared')], ...(rev ? [['rev', rev.corta, true]] : []), ['e3', t('Deduplicación', 'Deduplication')], ['e4', t('Relleno de huecos', 'Gap filling')], ['e5', t('Fronteras', 'Borders')], ['e6', t('Ver en la fuente', 'See it in the source')], ['e7', t('Del petajulio al CO2', 'From petajoule to CO2')], ['e8', t('Ficha escrita', 'Written sheet')], ['cmp', t('Comparaciones', 'Comparisons')]];
  const resumen = enWiki.get(iso);
  const idsC = Object.keys(candS).sort((a, z) => (candS[a][0]?.[0] ?? 9999) - (candS[z][0]?.[0] ?? 9999));
  const conCifra = new Set(fuentes.map((r) => r.fuente_id));
  const elegidas = [...new Set([...idsC.filter((id) => candS[id].some((p) => p[2]) || conCifra.has(id)), ...fuentes.map((r) => r.fuente_id)])];
  const sinCand = fuentes.filter((r) => !candS[r.fuente_id]).map((r) => t(r.etiqueta_publica, r.etiqueta_publica_en) || etiquetaFuente(r.fuente_id));
  const colorF = (id) => (elegidas.includes(id) ? PAL_F[elegidas.indexOf(id) % PAL_F.length] : '#b5b0a5');
  const recortadas = (cand._recorte || {})[`${ce}|${fe}`] || [];
  const pubRec = (id) => !interno && recortadas.includes(id);
  const recSin = recortadas.filter((id) => !(candS[id] || []).length);
  const finalY = new Map(final.filter((f) => f.v != null && f.e !== 'sin').map((f) => [f.y, f.v]));
  const finalE = new Map(final.filter((f) => f.v != null && f.e !== 'sin').map((f) => [f.y, f.e]));
  const repY = [...new Set(front.filter((r) => /^reparto/.test(r.metodo_fronteras || '')).flatMap((r) => d3.range(r.desde, r.hasta + 1)))].filter((y) => finalY.has(y) && !cuotaO?.anios.has(y));
  const igualF = (a, b) => b != null && a != null && (b === 0 ? a === 0 : Math.abs(a / b - 1) <= 0.005);
  const lectura = (() => {
    let nPts = 0, nEl = 0, nReesc = 0, nNoIg = 0;
    const razObs = [], razReesc = [];
    idsC.forEach((id) => candS[id].forEach(([y, v, el]) => {
      nPts++;
      const fv = finalY.get(y), fe = finalE.get(y);
      if (el) {
        nEl++;
        if (fe === 'obs_reesc') { nReesc++; if (fv > 0 && v > 0) razReesc.push(fv / v - 1); }
        else if (fe === 'obs' && fv > 0 && !parcialY.includes(y)) razObs.push(v / fv);
      } else if (igualF(v, fv)) nNoIg++;
    }));
    const pares = [];
    idsC.forEach((a, i) => idsC.slice(i + 1).forEach((z) => {
      const B = new Map(candS[z].map((p) => [p[0], p[1]]));
      const com = candS[a].filter((p) => B.has(p[0]) && !(p[2] && candS[z].find((q) => q[0] === p[0])?.[2]));
      if (com.length < 10) return;
      const n = com.filter((p) => igualF(p[1], B.get(p[0]))).length;
      if (n / com.length >= 0.9) pares.push({ a, z, n, m: com.length });
    }));
    pares.sort((p, q) => q.n - p.n);
    const distintas = razObs.filter((r) => Math.abs(r - 1) > 0.005);
    const visRec = idsC.filter(pubRec);
    const lista = (ids) => esc(ids.map(etiquetaFuente).join('; '));
    const otroFactor = razObs.length >= 10 && distintas.length > razObs.length / 2;
    const cuantoReesc = (() => {
      if (!razReesc.length) return t('y se separa un poco', 'and moves slightly apart');
      const lo = 100 * d3.min(razReesc), hi = 100 * d3.max(razReesc), me = 100 * d3.median(razReesc), p = (x) => `${numL(Math.abs(x), 1)} %`;
      if (numL(lo, 1) === numL(hi, 1)) return lo < 0 ? t(`y queda un ${p(lo)} por debajo de la cifra elegida`, `and lies ${p(lo)} below the chosen figure`)
        : t(`y queda un ${p(hi)} por encima de la cifra elegida`, `and lies ${p(hi)} above the chosen figure`);
      if (hi <= 0) return t(`y queda por debajo de la cifra elegida: un ${p(me)} en la mediana, entre un ${p(hi)} y un ${p(lo)}`, `and lies below the chosen figure: ${p(me)} at the median, between ${p(hi)} and ${p(lo)}`);
      if (lo >= 0) return t(`y queda por encima de la cifra elegida: un ${p(me)} en la mediana, entre un ${p(lo)} y un ${p(hi)}`, `and lies above the chosen figure: ${p(me)} at the median, between ${p(lo)} and ${p(hi)}`);
      return t(`y queda entre un ${p(lo)} por debajo y un ${p(hi)} por encima de la cifra elegida`, `and lies between ${p(lo)} below and ${p(hi)} above the chosen figure`);
    })();
    let s = `<b>${t('Qué se ve.', 'What you see.')}</b> ${t(`${fmt(nPts, 0)} cifras de ${idsC.length} fuentes, cada una tal como la publica su fuente, pasada a petajulios y sin reescalar: si varias líneas coinciden, es porque sus cifras impresas coinciden. Al pasar el ratón por un año sale la cifra de cada fuente tal como se imprime, con su unidad (de las fuentes cuya licencia no permite reproducir sus cifras, solo la unidad); en la tabla de abajo, la unidad de cada fuente y lo que vale una unidad en energía.`, `${fmt(nPts, 0)} figures from ${idsC.length} sources, each as published by its source, converted to petajoules and not rescaled: if several lines coincide, it is because their printed figures coincide. Hovering over a year shows each source's figure as printed, with its unit (for sources whose licence does not allow reproducing their figures, only the unit); the table below gives each source's unit and what one unit is worth in energy.`)}`;
    if (cuotaO) s += ` ${t(`En los años sobre azul, la cifra es la del territorio mayor multiplicada por la cuota de ${nombrePais(iso)} que declara la base: es lo que entra en la serie final.`, `In the years on blue, the figure is the larger territory's, multiplied by the share of ${nombrePais(iso)} declared by the dataset: that is what enters the final series.`)}`;
    if (nEl && otroFactor) s += ` ${t(`En ${fmt(nEl, 0)} de ellas la fuente es la elegida (punto grande): es la cifra que entra en la serie final.`, `In ${fmt(nEl, 0)} of them the source is the chosen one (large dot): it is the figure that enters the final series.`)}`;
    else if (nEl) s += ` ${t(`En ${fmt(nEl, 0)} de ellas la fuente es la elegida (punto grande): esa cifra es la de la serie final, así que coincide con la línea negra por construcción${nReesc ? `, salvo en ${nReesc === 1 ? 'un año' : `${fmt(nReesc, 0)} años`} en que la serie final está reescalada para empalmar fuentes ${cuantoReesc}` : ''}.`, `In ${fmt(nEl, 0)} of them the source is the chosen one (large dot): that figure is the final series' figure, so it matches the black line by construction${nReesc ? `, except in ${nReesc === 1 ? 'one year' : `${fmt(nReesc, 0)} years`} in which the final series is rescaled to splice sources ${cuantoReesc}` : ''}.`)}`;
    if (nNoIg) s += ` ${t(`Otras ${fmt(nNoIg, 0)} cifras de fuentes no elegidas coinciden con la serie final a menos del 0,5 %: hay fuentes que copian a otras o que salen de la misma estadística`, `Another ${fmt(nNoIg, 0)} figures from sources not chosen match the final series within 0.5 %: some sources copy others or come from the same statistics`)}${pares.length ? t(` (por ejemplo, ${esc(etiquetaFuente(pares[0].a))} y ${esc(etiquetaFuente(pares[0].z))} dan la misma cifra en ${pares[0].n} de ${pares[0].m} años comunes)`, ` (for example, ${esc(etiquetaFuente(pares[0].a))} and ${esc(etiquetaFuente(pares[0].z))} give the same figure in ${pares[0].n} of ${pares[0].m} common years)`) : ''}.`;
    if (otroFactor) s += ` ${t(`En ${distintas.length} de ${razObs.length} años elegidos sin reescalar, la cifra de la fuente elegida y la serie final no coinciden (razón mediana ${numL(d3.median(razObs), 3)}): la base pasa esa cifra a petajulios con otro factor que la serie final; está por aclarar.`, `In ${distintas.length} of ${razObs.length} chosen years without rescaling, the chosen source's figure and the final series differ (median ratio ${numL(d3.median(razObs), 3)}): the dataset converts that figure to petajoules with a different factor from the final series; this is to be clarified.`)}`;
    if (visRec.length) s += ` ${t(`En la web, ${visRec.length === 1 ? 'una fuente (marcada en la leyenda) solo trae' : `${visRec.length} fuentes (marcadas en la leyenda) solo traen`} los años en que CHE la${visRec.length === 1 ? '' : 's'} usa, porque su licencia no permite reproducir la serie completa: ${visRec.length === 1 ? 'esa línea es' : 'esas líneas son'} la serie final.`, `On the website, ${visRec.length === 1 ? 'one source (marked in the legend) only carries' : `${visRec.length} sources (marked in the legend) only carry`} the years in which CHE uses ${visRec.length === 1 ? 'it' : 'them'}, because their licence does not allow reproducing the full series: ${visRec.length === 1 ? 'that line is' : 'those lines are'} the final series.`)}`;
    if (!interno && recSin.length) s += ` ${t(`No se dibuja${recSin.length === 1 ? '' : 'n'} ${lista(recSin)}: CHE no usa ninguna de sus cifras en esta serie y su licencia no permite reproducirlas (sus años con cifra salen en la matriz de la sección 3).`, `Not drawn: ${lista(recSin)}. CHE uses none of ${recSin.length === 1 ? 'its' : 'their'} figures in this series and the licence does not allow reproducing them (their years with a figure appear in the matrix of section 3).`)}`;
    if (interno && recortadas.length) s += ` ${t('Copia local: se dibujan completas también las fuentes cuya licencia no permite publicarlas (marcadas en la leyenda); en la web solo salen los años que usa CHE.', 'Local copy: sources whose licence does not allow publishing them are drawn in full too (marked in the legend); on the website only the years CHE uses are shown.')}`;
    return s;
  })();
  const partes = (txt) => String(txt || '').split(/;\s*/).map((x) => x.trim()).filter(Boolean);
  const tablaFrente = idsC.map((id) => {
    const pts = candS[id], lab = etiquetaFuente(id), labs = [lab, t(...[lab, lab])];
    const dif = pts.filter((q) => finalY.get(q[0]) > 0 && !conAviso(id, q[0])).map((q) => q[1] / finalY.get(q[0]) - 1);
    const med = dif.length ? d3.median(dif) : null;
    const nEl = pts.filter((q) => q[2]).length;
    const filasEl = cands.filter((r) => partes(t(r.elegida, r.elegida_en)).some((x) => labs.includes(x)));
    const filasCon = cands.filter((r) => partes(t(r.fuentes_candidatas, r.fuentes_candidatas_en)).some((x) => labs.includes(x)));
    let porque;
    const DE_ELEGIDA = { 'Había otra fuente antes en el orden de fuentes.': t('Es la primera, en el orden de fuentes firmado, de las que tienen cifra en esos años.', 'It is the first, in the signed ranking of sources, of those with a figure in those years.'),
      'There was another source earlier in the ranking.': t('Es la primera, en el orden de fuentes firmado, de las que tienen cifra en esos años.', 'It is the first, in the signed ranking of sources, of those with a figure in those years.'),
      'Una sola fuente con cifra.': t('Única fuente con cifra en esos años.', 'Only source with a figure in those years.') };
    if (filasEl.length) porque = [...new Set(filasEl.map((r) => { const mo = t(r.motivo_publico_es, r.motivo_publico_en); return DE_ELEGIDA[r.motivo_publico_es] || DE_ELEGIDA[mo] || mo; }).filter(Boolean))].slice(0, 3).map(esc).join(' · ');
    else if (filasCon.length) {
      const manda = [...new Set(filasCon.flatMap((r) => partes(t(r.elegida, r.elegida_en))))].filter((x) => !labs.includes(x));
      porque = manda.length ? t(`No se elige: en sus años manda ${esc(manda.slice(0, 3).join('; '))}, por el orden de fuentes firmado.`, `Not chosen: in its years ${esc(manda.slice(0, 3).join('; '))} prevails, by the signed ranking of sources.`) : t('No se elige.', 'Not chosen.');
    } else porque = nEl ? t('Única fuente con cifra en esos años.', 'Only source with a figure in those years.') : t('No se elige: sus años los cubre otra fuente o quedan fuera de la serie.', 'Not chosen: its years are covered by another source or fall outside the series.');
    const ys = pubRec(id) && aniosRec[id]?.length ? aniosRec[id] : pts.map((p) => p[0]);
    const a0 = ys[0], a1 = ys[ys.length - 1];
    const restr = (recortadas.includes(id) ? `<br><small class="nota">${interno ? t('en la web, solo los años que usa CHE (licencia)', 'on the website, only the years CHE uses (licence)') : t('solo los años que usa CHE (licencia)', 'only the years CHE uses (licence)')}</small>` : '')
      + (/^bgs_/.test(id) ? `<br><small class="nota">${t('elaborado a partir de BGS: la serie de la base en PJ, con sus factores y agregaciones; de los volúmenes posteriores a 1975 y de la API no se reproduce la cifra impresa', 'based on BGS: the dataset series in PJ, with its factors and aggregations; for the volumes after 1975 and the API the printed figure is not reproduced')}</small>` : '');
    const partesAv = avisoS[id] ? (avisoS[id].partes || [avisoS[id]]) : [];
    const av = partesAv.length ? `<br><small class="nota">${partesAv.map((p) => `${t('Aviso de la base', 'Dataset warning')} (${spansTxt(tramosDe(p.anios), 3)}): ${esc(t(p.texto, p.texto_en || p.texto))}.`).join(' ')} ${t('Esos años se dibujan huecos y quedan fuera de la diferencia.', 'Those years are drawn hollow and left out of the difference.')}</small>` : '';
    const nt = (notaS[id] || []).map((p) => `<br><small class="nota">${spansTxt(tramosDe(p.anios), 3)}: ${esc(t(p.texto, p.texto_en))}.</small>`).join('');
    const difTxt = pubRec(id) ? `<small class="nota">${t('sin comparar: aquí solo están los años en que es la serie final', 'not compared: only the years in which it is the final series are here')}</small>` : med == null ? '—' : `${med >= 0 ? '+' : '−'}${fmt(Math.abs(100 * med), 1)} %`;
    return `<tr><td><i class="cuad" style="background:${colorF(id)}"></i>${esc(lab)}${restr}${nt}${av}</td><td class="n">${a0 === a1 ? a0 : `${a0}-${a1}`} · ${ys.length}</td><td>${celdaUnidad(id)}</td><td class="n">${nEl || '—'}</td><td class="n">${difTxt}</td><td>${porque}</td></tr>`;
  }).join('');
  const repartoTxt = repY.length ? ` ${t(`En ${spansTxt(tramosDe(repY), 4)} la serie final es la parte de este país en un territorio histórico mayor, repartida con una cuota (sección «Fronteras»), y no hay cifras de fuente de ese territorio que dibujar con la cuota (franja rayada).`, `In ${spansTxt(tramosDe(repY), 4)} the final series is this country's share of a larger historical territory, split with a share (see "Borders"), and there are no source figures for that territory to draw with the share (hatched band).`)}` : '';
  const cuotaTxt = cuotaO ? (() => {
    const cs = cuotaS.cuota.map((r) => r[2]), lo = d3.min(cs), hi = d3.max(cs);
    const rango = lo === hi ? `${numL(100 * lo, 1)} %` : `${numL(100 * lo, 1)}–${numL(100 * hi, 1)} %`;
    return ` <b>${esc(LEY_CUOTA)}.</b> ${t(`En ${spansTxt(tramosDe(cuotaY), 4)} la serie final de ${nombrePais(iso)} es su parte de un territorio histórico mayor (${esc(terrs.join('; '))}): cada fuente de ese territorio se dibuja a trazos, multiplicada por la cuota de ${nombrePais(iso)} que declara la base para ese año (${rango}; sección «Fronteras»). Así se ve de dónde sale la cifra.`, `In ${spansTxt(tramosDe(cuotaY), 4)} the final series of ${nombrePais(iso)} is its share of a larger historical territory (${esc(terrs.join('; '))}): each source for that territory is drawn dashed, multiplied by the share of ${nombrePais(iso)} declared by the dataset for that year (${rango}; see "Borders"). This shows where the figure comes from.`)}`;
  })() : '';
  cont.innerHTML =`${cabParte(t('energía fósil', 'fossil energy'), resumen ? esc(t(resumen.resumen_es, resumen.resumen_en)) : '', secs)}
    ${selectorHTML(c, fl, disponibles)}
    <div class="serie-cab"><h3>${nomSerie}</h3><span class="nota">${b.anio_desde}-${b.anio_hasta} · ${fmt(b.n_anios_serie, 0)} ${t('años', 'years')}</span></div>
    ${(C.en_revision || []).filter((r) => r.iso === iso && r.flujo && (ST.serie === `${r.comb}_${r.flujo}` || ST.serie === `total_${r.flujo}`)).map((r) => `<p class="aviso-rev"><b>${t('En revisión', 'Under review')}</b> ${t(r.es, r.en).replace(/^(En revisión|Under review): /, '')}</p>`).join('')}
    ${barra100(segsClase(final), t('Años de la serie según la clase de su cifra', 'Years of the series by class of figure'))}${detalleClases(final)}

    ${secH('e1', 1, t('Las fuentes, una a una', 'The sources, one by one'))}
    <p>${esc(t(b.frase_fuentes_es, b.frase_fuentes_en))}</p>
    ${fuentes.length ? `<div class="tabla-desliza"><table class="che fuentes"><thead><tr><th>${t('Fuente', 'Source')}</th><th>${t('Años', 'Years')}</th><th>${t('Años con cifra elegida', 'Years with chosen figure')}</th><th>PJ</th><th>${t('Parte de los PJ', 'Share of PJ')}</th><th>${t('Licencia', 'Licence')}</th></tr></thead><tbody>
      ${fuentes.map((r) => { const l = lecturaFuente(r.fuente_id); return `<tr class="f-fila"><td><i class="cuad" style="background:${colorF(r.fuente_id)}"></i>${esc(t(r.etiqueta_publica, r.etiqueta_publica_en) || etiquetaFuente(r.fuente_id))} ${citaF(r.fuente_id)}${r.nota_es ? `<br><small class="nota">${esc(t(r.nota_es, r.nota_en))}</small>` : ''}</td><td class="n">${r.desde === r.hasta ? r.desde : `${r.desde}-${r.hasta}`}</td><td class="n">${r.n_anios}</td><td class="n">${fmt(r.pj)}</td><td class="n">${pc(r.pj, totPJ)}</td><td>${badgeLic(r.fuente_id)}</td></tr>${l.via || l.error ? `<tr class="f-det"><td colspan="6">${l.via ? `<b>${t('Cómo se leyó', 'How it was read')}:</b> ${esc(l.via)}` : ''}${l.error ? `<br><b>${t('Error de lectura', 'Reading error')}:</b> ${esc(l.error)}` : ''}</td></tr>` : ''}`; }).join('')}
      </tbody></table></div>` : `<p class="nota">${fl === 'cons' ? t('El consumo aparente no se lee en ninguna fuente: se calcula con la producción, el comercio, los búnkeres y las existencias de las demás series.', 'Apparent consumption is not read in any source: it is computed from production, trade, bunkers and stock changes in the other series.') : t('Ninguna fuente aporta cifras a esta serie.', 'No source contributes figures to this series.')}</p>`}

    ${secH('e2', 2, t('Series comparadas: todas las fuentes y la serie final', 'Series compared: all candidate sources and the final series'))}
    ${idsC.length ? `<p>${t('Cada línea de color es la serie de una fuente, ya pasada a petajulios; los puntos marcan los años en que esa fuente es la elegida. La línea negra es nuestra estimación: la serie final de CHE, con empalmes, relleno de huecos y fronteras de hoy. Con los botones de la gráfica se ven todas las series, ninguna, solo nuestra estimación o solo las fuentes; pulse una fuente en la leyenda, o nuestra estimación, para ocultarla o volver a verla. Debajo de la gráfica se eligen el primer y el último año.', 'Each coloured line is one source\'s series, already in petajoules; dots mark the years in which that source is chosen. The black line is our estimate: the final CHE series, with splices, gap filling and present-day borders. The buttons in the chart show all the series, none, only our estimate or only the sources; click a source in the legend, or our estimate, to hide it or show it again. The first and last year are chosen below the chart.')}</p>
      <div class="cand-ctl"><div class="pastillas g-modo" id="cand-modo" role="group"><button type="button" data-vs="completas" aria-pressed="${ST.vs !== 'usadas'}">${t('series completas', 'full series')}</button><button type="button" data-vs="usadas" aria-pressed="${ST.vs === 'usadas'}">${t('solo los años en que se usan', 'only the years they are used')}</button></div>
        <div class="pastillas g-modo" id="cand-escala" role="group"><button type="button" data-esc="lineal" aria-pressed="true">${t('escala lineal', 'linear scale')}</button><button type="button" data-esc="log" aria-pressed="false">${t('logarítmica', 'logarithmic')}</button></div>
        <p class="nota g-modo-nota" id="cand-modo-nota" hidden></p></div>
      ${(C.en_revision || []).filter((r) => r.iso === iso && !r.flujo && (ST.serie.startsWith(`${r.comb}_`) || ST.serie.startsWith('total_'))).map((r) => `<p class="aviso-rev"><b>${t('En revisión', 'Under review')}</b> ${t(r.es, r.en).replace(/^(En revisión|Under review): /, '')}</p>`).join('')}
      <figure class="grafica"><p class="g-titulo">${esc(tituloSerie)}</p>
      <div class="cand-ver-fila"><div class="pastillas g-modo" id="cand-ver" role="group" aria-label="${t('Qué series se ven', 'Which series are shown')}"><button type="button" data-ver="todas" aria-pressed="true">${t('todas las series', 'all series')}</button><button type="button" data-ver="ninguna" aria-pressed="false">${t('ninguna', 'none')}</button><button type="button" data-ver="final" aria-pressed="false">${t('solo nuestra estimación', 'only our estimate')}</button><button type="button" data-ver="fuentes" aria-pressed="false">${t('solo las fuentes', 'only the sources')}</button></div></div>
      <div class="leyenda leyenda-fuentes" id="ley-cand"></div><div class="lienzo" id="g-cand"></div>
      <figcaption class="g-pie">${t(`${idsC.length} fuentes con cifra en estas fronteras; ${idsC.filter((id) => elegidas.includes(id)).length} aportan cifras a la serie. En gris, las que nunca se eligen.`, `${idsC.length} sources with figures within these borders; ${idsC.filter((id) => elegidas.includes(id)).length} contribute figures to the series. In grey, those never chosen.`)}${sinCand.length ? ` ${t(`Aportan cifras pero no tienen aquí una serie propia que comparar: ${esc(sinCand.join('; '))}. Véase la sección «Fronteras».`, `They contribute figures but have no candidates drawn here: ${esc(sinCand.join('; '))}. See the "Borders" section.`)}` : ''}${parcialTxt}${cuotaTxt}${repartoTxt}</figcaption>
      <p class="g-pie lectura">${lectura}</p></figure>
      <h5 class="sub">${t('Cada fuente frente a la serie final, y por qué se elige o no', 'Each source against the final series, and why it is chosen or not')}</h5>
      <div class="tabla-desliza"><table class="che frente"><thead><tr><th>${t('Fuente', 'Source')}</th><th>${t('Años con cifra', 'Years with a figure')}</th><th>${t('Impresa en (y una unidad en energía)', 'Printed in (and one unit in energy)')}</th><th>${t('Años elegida', 'Years chosen')}</th><th>${t('Diferencia con la serie final', 'Difference from the final series')}</th><th>${t('Por qué', 'Why')}</th></tr></thead><tbody>${tablaFrente}</tbody></table></div>
      <p class="nota">${t('Impresa en: la unidad tal como la imprime la fuente. «1 = …»: lo que vale una unidad impresa en la serie de la base, PJ ÷ cifra impresa, del año más bajo al más alto. Cambia de un año a otro porque la base multiplica cada cantidad física por el poder calorífico de la propia fuente o, si no lo da, por el de la ONU de ese combustible, ese país y ese año (el gas en volumen, con el factor de la EIA o del Energy Institute). Las cifras en unidades de energía cambian de unidad y, si vienen en poder calorífico superior, se pasan al inferior (× 0,90 en el gas; × 0,95 en el carbón y el petróleo de la EIA). Diferencia: la mediana, en los años en que la fuente y la serie final tienen cifra, de (fuente ÷ serie final − 1), en %. Las dos son cuentas del visor sobre cifras de la base, como los recuentos de «Qué se ve». El porqué sale de la tabla de deduplicación de la base (sección 3).', 'Printed in: the unit as the source prints it. “1 = …”: what one printed unit is worth in the dataset series, PJ ÷ printed figure, from the lowest to the highest year. It changes from year to year because the dataset multiplies each physical quantity by the source\'s own calorific value or, if it gives none, by the UN value for that fuel, that country and that year (gas by volume, with the EIA or Energy Institute factor). Figures in energy units change unit and, if gross, are moved to net calorific value (× 0.90 for gas; × 0.95 for EIA coal and oil). Difference: the median, over the years in which both the source and the final series have a figure, of (source ÷ final series − 1), in %. Both are viewer calculations on dataset figures, like the counts under "What you see". The reason comes from the dataset deduplication table (section 3).')}</p>`
    : `<p class="nota">${t('Esta serie no tiene series por fuente que comparar: ', 'This series has no candidates by source: ')}${fl === 'cons' ? t('el consumo aparente se calcula. Abajo, nuestra estimación (la serie final de CHE).', 'apparent consumption is computed. Below, our estimate (the final CHE series).') : t('abajo, nuestra estimación (la serie final de CHE).', 'below, our estimate (the final CHE series).')}</p>${figura({ id: 'g-cand', titulo: esc(tituloSerie) })}`}
    ${rev ? rev.html : ''}

    ${secH('e3', 3, t('Deduplicación: qué fuente se elige en cada tramo y por qué', 'Deduplication: which source is chosen in each span and why'))}
    <p>${t('Cuando varias fuentes dan cifra para el mismo año, manda la primera de un orden de fuentes firmado; las demás quedan como contraste. En la matriz, cada fila es una fuente: el color marca los años en que es la elegida y el gris, los años en que tiene cifra pero no se usa.', 'When several sources give a figure for the same year, the first in a signed ranking of sources prevails; the others remain as cross-checks. In the matrix, each row is a source: colour marks the years in which it is chosen and grey the years in which it has a figure that is not used.')}</p>
    ${idsC.length || Object.keys(aniosRec).length ? figura({ id: 'g-matriz' }) : ''}
    ${cands.length ? `<div class="tabla-desliza alto"><table class="che"><thead><tr><th>${t('Años', 'Years')}</th><th>${t('Fuentes con cifra', 'Sources with a figure')}</th><th>${t('Elegida', 'Chosen')}</th><th>${t('Motivo', 'Reason')}</th></tr></thead><tbody>
      ${cands.map((r) => `<tr><td class="anios">${span([r.desde, r.hasta])}</td><td>${esc(t(r.fuentes_candidatas, r.fuentes_candidatas_en)).replace(/;\s*/g, '<br>')}</td><td><b>${esc(t(r.elegida, r.elegida_en) || '—')}</b></td><td>${esc(t(r.motivo_publico_es, r.motivo_publico_en))}</td></tr>`).join('')}
      </tbody></table></div>` : `<p class="nota">${t('Sin tramos con varias fuentes.', 'No spans with candidate sources.')}</p>`}

    ${secH('e4', 4, t('Relleno de huecos', 'Gap filling'))}
    <p>${t('Un hueco solo se rellena con un método declarado. Los rellenos por tendencia, interpolación o extrapolación llevan una banda entre los percentiles 10 y 90, calibrada con una prueba hacia atrás; los ceros por regla y las cifras repartidas entre territorios no llevan banda. La franja muestra, año a año, la clase de cifra de la serie final.', 'A gap is filled only with a declared method. Fills by trend, interpolation or extrapolation carry a band between the 10th and 90th percentiles, calibrated by back-testing; rule-based zeros and figures split among territories carry no band. The strip shows, year by year, the kind of figure in the final series.')}</p>
    ${final.length ? figura({ id: 'g-tira' }) : ''}
    ${rell.length ? `<div class="tabla-desliza"><table class="che"><thead><tr><th>${t('Años', 'Years')}</th><th>${t('Etiqueta', 'Label')}</th><th>${t('Cómo se rellena', 'How it is filled')}</th><th>PJ</th></tr></thead><tbody>
      ${rell.map((r) => `<tr><td class="anios">${span([r.desde, r.hasta])}</td><td>${esc(t(r.estado_es, r.estado_en))}<br><small>${esc(etiquetaMetodo(r.metodo))}</small></td><td>${esc(t(r.explicacion_publica_es, r.explicacion_publica_en))}</td><td class="n">${fmt(r.pj)}</td></tr>`).join('')}
      </tbody></table></div>` : `<p class="nota">${t('Esta serie no tiene años rellenados.', 'This series has no filled years.')}</p>`}

    ${secH('e5', 5, t('Fronteras de hoy', 'Present-day borders'))}
    <p>${t('La base publica cada territorio tal como existía; aquí se lleva a las fronteras de hoy por identidad, suma de partes o reparto con una cuota.', 'The base publishes each territory as it existed; here it is brought to present-day borders by identity, sum of parts or share-based splitting.')}</p>
    <ul class="fronteras">${front.map((r) => `<li><span class="anios">${span([r.desde, r.hasta])}</span><div>${esc(t(r.frase_es, r.frase_en))} <small>(${esc(t(r.metodo_fronteras_es, r.metodo_fronteras_en) || etiquetaMetodo(r.metodo_fronteras))})</small>${r.identidad_con_cambio_territorial ? `<span class="aviso-f">${t('El territorio histórico cambió de fronteras y se asigna entero al país de hoy, sin repartir.', 'The historical territory changed borders and is assigned whole to the present-day country, without splitting.')}</span>` : ''}${r.cuota_lejana ? `<span class="aviso-f">${t('La cuota del reparto se toma de un año lejano.', 'The splitting share is taken from a distant year.')}</span>` : ''}${r.nota_publica_es ? `<br><small>${esc(t(r.nota_publica_es, r.nota_publica_en))}</small>` : ''}</div></li>`).join('') || `<li>${t('Sin tramos de fronteras para esta serie.', 'No border spans for this series.')}</li>`}</ul>

    ${secH('e6', 6, t('Ver en la fuente', 'See it in the source'))}
    ${ejImg.length ? `<p>${t('Páginas del original de las que salen cifras de este país. Pulse para ampliar.', 'Pages of the original from which figures for this country come. Click to enlarge.')}</p><div class="paginas">${ejImg.map((e) => tarjetaEj(e, true)).join('')}</div>` : ''}
    ${ejB.length ? `<p>${t(`Cifras de esta serie y dónde se leen (${ejB.length}):`, `Figures of this series and where they are read (${ejB.length}):`)}</p><div class="ejs">${ejB.map((e) => tarjetaEj(e)).join('')}</div>`
    : `<p class="nota">${ejemplos.length ? t('Esta serie no tiene ejemplos con página; los de arriba son de otras series del país.', 'This series has no examples with a page; those above are from other series of the country.') : t('La base todavía no tiene ejemplos con página para este país.', 'The base does not yet have examples with a page for this country.')}</p>`}

    ${secH('e7', 7, t('Del petajulio al CO2', 'From petajoule to CO2'))}
    <p>${metodoCO2 || t(`Desde 1950, el CO2 del carbón, el petróleo, el gas y el cemento de CHE es el del Global Carbon Project (GCP, edición 2026v11) tal como se publica ${cita('gcp')}, y el de las antorchas también donde el GCP lo da. El GCP parte del CDIAC (estadísticas de energía de la ONU) y, desde 1990, usa los inventarios nacionales donde los hay. Antes de 1950, CHE lo reconstruye con su propia energía, salvo unas pocas cifras, casi todas de gas, que son las del GCP: el consumo aparente de cada combustible por el factor de emisión por defecto del IPCC 2006 ${cita('ipcc')} (carbón 94,6, petróleo 73,3 y gas natural 56,1 t de CO2 por TJ; un solo factor para todo el carbón, y para el crudo y sus productos), multiplicado por un factor de enlace propio de cada país y combustible. En 1950 ese factor es la razón entre la cifra del GCP y la nuestra, de modo que el empalme no tiene salto; si esa razón cae fuera de 0,5-2, se prueba la de los años 1950-1954 o 1950-1959 y, si tampoco es estable, se usa la mundial de 1950, que puede dejar un pequeño escalón. Hacia atrás, en diez años (1949 a 1940), el factor se acerca a la fracción oxidada que mejor reproduce el GCP de antes de 1950 (1 en el carbón, 0,985 en el petróleo y 0,98 en el gas; solo la del gas la imprime el CDIAC), y antes de 1940 se queda en ella. Los huecos dentro de una serie se rellenan entre años con dato o con la forma de la serie del GCP, y las unidades que el GCP agrupa se reparten con sus cuotas nacionales. El cemento es el del GCP en todos los años. Las antorchas son las del GCP; donde no las da, se estiman con CEDS ${cita('ceds')} desde 1970 y, en unos pocos países petroleros, con su producción de crudo por la razón entre antorchas y crudo de sus primeros años con dato, con confianza baja. El término «otros» es el del GCP donde existe; desde 1970, en los países donde el GCP no lo da, se estima con CEDS ${cita('ceds')} (procesos industriales) al nivel de nuestra serie, con confianza baja, y entra en el total. Hay una corrección a mano: el gas de Argentina en 1950, un error claro del GCP, se calcula con nuestra energía y el factor de 1949 y 1951.`, `From 1950, CHE's CO2 from coal, oil, gas and cement is the Global Carbon Project's (GCP, edition 2026v11) as published ${cita('gcp')}, and so is flaring where the GCP gives it. The GCP starts from CDIAC (UN energy statistics) and, from 1990, uses national inventories where available. Before 1950, CHE rebuilds it from its own energy, except for a few figures, almost all gas, that are the GCP's: the apparent consumption of each fuel times the IPCC 2006 default emission factor ${cita('ipcc')} (coal 94.6, oil 73.3 and natural gas 56.1 t CO2 per TJ; one factor for all coal, and for crude oil and its products), times a linking factor specific to each country and fuel. In 1950 that factor is the ratio between the GCP figure and ours, so the splice has no step; if that ratio falls outside 0.5-2, that of 1950-1954 or 1950-1959 is tried and, if it is not stable either, the 1950 world ratio is used, which may leave a small step. Going back over ten years (1949 to 1940), the factor moves towards the oxidised fraction that best reproduces the pre-1950 GCP (1 for coal, 0.985 for oil and 0.98 for gas; only the gas one is printed by CDIAC), and before 1940 it stays there. Gaps inside a series are filled between years with data or with the shape of the GCP series, and units the GCP groups together are split with its national shares. Cement is the GCP's in every year. Flaring is the GCP's; where it gives none, it is estimated with CEDS ${cita('ceds')} from 1970 and, in a few oil countries, from their crude production times the flaring-to-crude ratio of their first years with data, with low confidence. The “other” term is the GCP's where it exists; from 1970, in countries where the GCP does not give it, it is estimated with CEDS ${cita('ceds')} (industrial processes) at the level of our series, with low confidence, and it enters the total. There is one manual correction: Argentina's gas in 1950, a clear GCP error, is computed from our energy with the factor of 1949 and 1951.`)}</p>
    ${core?.series?.co2_fosil ? figura({ id: 'g-co2', titulo: t(`CO2 fósil de ${nombrePais(iso)}`, `Fossil CO2 of ${nombrePais(iso)}`), sub: t('Millones de toneladas de CO2. Antes de 1950, calculado por CHE con la energía; discontinuo: estimado; gris: lo que publica el GCP.', 'Million tonnes of CO2. Before 1950, computed by CHE from energy; dashed: estimated; grey: what GCP publishes.') }) : ''}

    ${secH('e8', 8, t('La ficha escrita del país', 'The written country sheet'))}
    ${md ? `<details class="wiki-pais"><summary>${t('Abrir la ficha escrita por el equipo de datos de energía fósil', 'Open the sheet written by the fossil-energy data team')}</summary>${fichaHTML(limpiaFicha(md))}</details>` : `<div class="caja-pendiente">${t('La ficha escrita de este país está por completar.', 'The written sheet for this country is still to be completed.')}</div>`}

    ${secH('cmp', 9, t('Comparaciones con series existentes', 'Comparisons with existing series'))}
    ${cmp.html}`;
  enlazaIndice(cont);
  enlazaSelector(cont, c, fl, disponibles);
  rev?.pinta(cont);
  cmp.pinta(cont);
  cont.querySelectorAll('[data-pagina]').forEach((el) => el.addEventListener('click', () => abrirPagina(el.dataset.pagina, el.dataset.pie)));
  const ocultas = new Set();
  const vista = () => (!ocultas.size ? 'todas' : ocultas.has('_final') ? (ocultas.size === 1 ? 'fuentes' : ocultas.size === idsC.length + 1 ? 'ninguna' : '')
    : idsC.every((id) => ocultas.has(id)) ? 'final' : '');
  const marcaVista = () => {
    const v = vista();
    document.querySelectorAll('#cand-ver [data-ver]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.ver === v));
    document.querySelectorAll('#ley-cand button[data-id]').forEach((b) => b.setAttribute('aria-pressed', !ocultas.has(b.dataset.id)));
  };
  let escalaLog = false;
  const setRec = new Set(recortadas);
  const ctlModo = document.getElementById('cand-modo'), notaModo = document.getElementById('cand-modo-nota');
  const actualizaModo = () => {
    if (!ctlModo) return;
    const vis = idsC.filter((id) => !ocultas.has(id));
    const cambia = vis.some((id) => candS[id].some((p) => !p[2]));
    ctlModo.querySelectorAll('button').forEach((b) => { b.disabled = !cambia; });
    ctlModo.classList.toggle('apagado', !cambia);
    notaModo.hidden = cambia;
    notaModo.textContent = cambia ? '' : !vis.length ? t('No hay ninguna fuente visible: las dos vistas son iguales.', 'No source is visible: both views are the same.')
      : vis.every(pubRec) ? t('Las fuentes que se ven solo traen los años en que CHE las usa: las dos vistas son iguales.', 'The sources shown only carry the years in which CHE uses them: both views are the same.')
        : t('Las fuentes que se ven solo tienen cifra en los años en que se usan: las dos vistas son iguales.', 'The sources shown only have figures in the years they are used: both views are the same.');
  };
  const aniosC = [...idsC.flatMap((id) => candS[id].filter((p) => p[1] != null).map((p) => p[0])), ...final.filter((f) => f.v != null && f.e !== 'sin').map((f) => f.y)];
  const gCand = document.getElementById('g-cand');
  const perC = mandoPeriodoST(gCand, d3.min(aniosC), d3.max(aniosC), () => pintaCand());
  const pintaCand = () => {
    const capas = idsC.filter((id) => !ocultas.has(id));
    grafCand(gCand, capas.map((id) => ({ id, label: etiquetaFuente(id), color: colorF(id), elegida: elegidas.includes(id), pts: candS[id], aviso: new Set(avisoS[id]?.anios || []), uni: uniS[id]?.u || [], nota: new Map((notaS[id] || []).flatMap((q) => q.anios.map((y) => [y, t(q.texto, q.texto_en)]))) })), final,
      { soloUsadas: ST.vs === 'usadas', parcial: parcialY, reparto: repY, cuota: cuotaO, pais: nombrePais(iso), verFinal: !ocultas.has('_final'), anios: () => [perC.a, perC.b], log: escalaLog, recorte: setRec, avisos: [{ sid: `ene_${c}_${fl}`, iso }] });
    actualizaModo();
  };
  ctlModo?.addEventListener('click', (e) => {
    const bt = e.target.closest('[data-vs]:not([disabled])'); if (!bt) return;
    ST.vs = bt.dataset.vs;
    bt.parentElement.querySelectorAll('[data-vs]').forEach((b) => b.setAttribute('aria-pressed', b === bt));
    guardaURL(); pintaCand();
  });
  document.getElementById('cand-escala')?.addEventListener('click', (e) => {
    const bt = e.target.closest('[data-esc]'); if (!bt) return;
    escalaLog = bt.dataset.esc === 'log';
    bt.parentElement.querySelectorAll('[data-esc]').forEach((b) => b.setAttribute('aria-pressed', b === bt));
    pintaCand();
  });
  const ley = document.getElementById('ley-cand');
  if (ley) {
    const marcaRec = (id) => (setRec.has(id) ? `<small class="ley-rec">${interno ? t('en la web, solo los años que usa CHE', 'on the website, only the years CHE uses') : t('solo los años que usa CHE', 'only the years CHE uses')}</small>` : '')
      + (/^bgs_/.test(id) ? `<small class="ley-rec">${t('elaborado a partir de BGS', 'based on BGS')}</small>` : '');
    ley.innerHTML = `<button type="button" class="ley-final" data-id="_final" aria-pressed="true"><svg width="26" height="8" aria-hidden="true"><line x1="0" y1="4" x2="26" y2="4" stroke="${COL.tinta}" stroke-width="2"/></svg><span class="ley-txt">${t('Nuestra estimación (serie final de CHE)', 'Our estimate (final CHE series)')}</span></button>${idsC.map((id) => `<button type="button" data-id="${id}" aria-pressed="true"><i class="cuad" style="background:${colorF(id)}"></i><span class="ley-txt">${esc(etiquetaFuente(id))}${marcaRec(id)}</span></button>`).join('')}${cuotaO ? `<span class="ley-cuota"><svg width="26" height="10" aria-hidden="true"><rect x="0" y="0" width="26" height="10" fill="#dbe8f6"/><line x1="0" y1="5" x2="26" y2="5" stroke="${COL.tinta}" stroke-width="1.8" stroke-dasharray="4 2.5"/></svg><span class="ley-txt">${esc(LEY_CUOTA)}</span></span>` : ''}`;
    ley.addEventListener('click', (e) => {
      const bt = e.target.closest('button[data-id]');
      if (!bt) return;
      if (ocultas.has(bt.dataset.id)) ocultas.delete(bt.dataset.id); else ocultas.add(bt.dataset.id);
      marcaVista();
      pintaCand();
    });
  }
  const ctlVer = document.getElementById('cand-ver');
  ctlVer?.addEventListener('click', (e) => {
    const bt = e.target.closest('[data-ver]'); if (!bt) return;
    ocultas.clear();
    if (['final', 'ninguna'].includes(bt.dataset.ver)) idsC.forEach((id) => ocultas.add(id));
    if (['fuentes', 'ninguna'].includes(bt.dataset.ver)) ocultas.add('_final');
    marcaVista(); pintaCand();
  });
  pintaCand();
  if (idsC.length || Object.keys(aniosRec).length) {
    const idsM = [...new Set([...idsC, ...Object.keys(aniosRec)])].sort((a, z) => (((candS[a] || [])[0]?.[0] ?? aniosRec[a]?.[0]) ?? 9999) - (((candS[z] || [])[0]?.[0] ?? aniosRec[z]?.[0]) ?? 9999));
    matrizElegidas(document.getElementById('g-matriz'), idsM.map((id) => {
      const con = new Map((candS[id] || []).map((q) => [q[0], q]));
      (aniosRec[id] || []).forEach((y) => { if (!con.has(y)) con.set(y, [y, null, 0]); });
      return { id, label: etiquetaFuente(id), color: colorF(id), pts: [...con.values()].sort((a, z) => a[0] - z[0]) };
    }));
  }
  if (final.length) tiras(document.getElementById('g-tira'), [{ label: nomSerie, filas: final }]);
  if (core?.series?.co2_fosil) {
    const fc = filas(core.series.co2_fosil);
    const gco = document.getElementById('g-co2');
    gco.insertAdjacentHTML('beforebegin', leyendaLinea([{ label: 'CHE', color: COL.tinta, ancho: 2.4 }, { label: t('Global Carbon Project (publicado)', 'Global Carbon Project (published)'), color: COL.gris, dash: '4 3' }]));
    grafSerie(gco, { capas: [{ label: 'CHE', color: COL.tinta, filas: fc, principal: true }], refs: [{ label: 'GCP', color: COL.gris, dash: '4 3', acc: (f) => (f.p ?? null), filas: fc }], unidad: 'Mt CO2', desc: (f) => notaAFOLU('co2_fosil', f, ''), avisos: [{ sid: 'co2_fosil', iso }] });
  }
}
const COMB_SEL = [...COMB, ['total', 'total', t('total fósil', 'fossil total')]];
function enlazaSelector(cont, c, fl, disponibles) {
  const clave = (a, b) => `${a}_${b}`;
  cont.querySelector('[data-grupo="comb"]').addEventListener('click', (e) => {
    const bt = e.target.closest('button:not([disabled])');
    if (!bt) return;
    const nuevo = disponibles.find(([k]) => k === clave(bt.dataset.v, fl)) || disponibles.find(([k]) => k.startsWith(bt.dataset.v + '_'));
    if (nuevo) { ST.serie = nuevo[0]; parteEnergia(cont); }
  });
  cont.querySelector('[data-grupo="flujo"]').addEventListener('click', (e) => {
    const bt = e.target.closest('button:not([disabled])');
    if (bt) { ST.serie = clave(c, bt.dataset.v); parteEnergia(cont); }
  });
}
const SIN_BUNK = t('Búnkeres: las tablas de método de la base (cobertura, tramos, fronteras y bloques) no los traen. Sus cifras, con su clase y su fuente año a año, salen en la ficha del país y en Series › Energía.', 'Bunkers: the method tables of the dataset (coverage, spans, borders and blocks) do not include them. Their figures, with their class and source year by year, are in the country sheet and in Series › Energy.');
const selectorHTML = (c, fl, disponibles) => `<div class="series-sel">
  <div class="pastillas" data-grupo="comb">${COMB_SEL.map(([k, , l]) => `<button type="button" data-v="${k}" aria-pressed="${k === c}" ${disponibles.some(([d]) => d.startsWith(k + '_')) ? '' : 'disabled'}>${l}</button>`).join('')}</div>
  <div class="pastillas" data-grupo="flujo">${FLUJO.map(([k, , l]) => `<button type="button" data-v="${k}" aria-pressed="${k === fl}" ${disponibles.some(([d]) => d === `${c}_${k}`) ? '' : `disabled${k === 'bunk' ? ` title="${SIN_BUNK}"` : ''}`}>${l}</button>`).join('')}</div>
</div>${disponibles.some(([d]) => d.endsWith('_bunk')) ? '' : `<p class="nota">${SIN_BUNK}</p>`}`;
const PARTE_COMB = { coal: [t('carbón', 'coal'), '#2a2a2a'], oil: [t('petróleo', 'oil'), COL.naranja], gas: [t('gas natural', 'natural gas'), COL.azul] };
function parteTotal(cont, { wp, fl, disponibles, resumen, rev, cmp }) {
  const tf = wp.total_fosil;
  const fe = FLUJO.find((x) => x[0] === fl)[1];
  const F = tf.flujos.find((x) => x.flujo === fe);
  const comb = Object.keys(F.partes || {}).filter((k) => PARTE_COMB[k]);
  const filasT = F.anios.map((y, i) => ({ y, v: F.pj_total[i], parcial: !!F.total_parcial[i], faltan: F.faltan?.[i] || [], e: F.estado_total[i], partes: Object.fromEntries(comb.map((k) => [k, F.partes[k][i]])) }));
  const conDato = filasT.filter((f) => f.v != null);
  const nParc = conDato.filter((f) => f.parcial).length;
  const falta = (xs) => xs.map((k) => PARTE_COMB[k]?.[0] || k).join(t(' y ', ' and '));
  const plantilla = t(tf.texto_parcial_es, tf.texto_parcial_en) || '';
  const tramosP = [];
  conDato.forEach((f) => {
    if (!f.parcial) return;
    const k = f.faltan.join('|');
    const u = tramosP[tramosP.length - 1];
    if (u && u.k === k && u.b === f.y - 1) u.b = f.y; else tramosP.push({ k, a: f.y, b: f.y, faltan: f.faltan });
  });
  const CB = { coal: 'carbon', oil: 'petroleo', gas: 'gas' };
  const primerAnio = (k) => { const s = DOC.core?.series?.[`ene_${CB[k]}_${fl}`]; if (!s) return null; const f = filas(s).find((q) => q.v != null && q.e !== 'sin'); return f ? f.y : null; };
  const empieza = (xs, hasta) => xs.map((k) => { const y = primerAnio(k); return y == null ? t(`la base no tiene serie de ${PARTE_COMB[k]?.[0] || k} para este país`, `the dataset has no ${PARTE_COMB[k]?.[0] || k} series for this country`) : y > hasta ? t(`la serie de ${PARTE_COMB[k]?.[0] || k} de la base empieza en ${y}: antes no tiene cifra, ni un cero`, `the dataset's ${PARTE_COMB[k]?.[0] || k} series starts in ${y}: before that it has no figure, not even a zero`) : ''; }).filter(Boolean).join('; ');
  const ctT = DOC.core?.clases_total?.[`ene_total_${fl}`], clT = ctT ? desRLE(ctT.c, ctT.n) : [], pfT = ctT ? desRLE(ctT.pf, ctT.n) : [], mzT = ctT?.mz ? desRLE(ctT.mz, ctT.n) : [];
  conDato.forEach((f) => { const k = ctT ? clT[f.y - ctT.y0] : null; if (k) { f.c = k; f.pf = pfT[f.y - ctT.y0] ?? undefined; f.mz = mzT[f.y - ctT.y0] || undefined; } else f.sc = true; });
  const segs = segsClase(conDato.filter((f) => f.c));
  const flTxt = FLUJO.find((x) => x[0] === fl)[2];
  cont.innerHTML = `${cabParte(t('energía fósil', 'fossil energy'), resumen ? esc(t(resumen.resumen_es, resumen.resumen_en)) : '')}
    ${rev ? rev.html : ''}
    ${selectorHTML('total', fl, disponibles)}
    <div class="serie-cab"><h3>${t('total fósil', 'fossil total')} · ${flTxt}</h3><span class="nota">${conDato.length ? `${conDato[0].y}-${conDato[conDato.length - 1].y} · ` : ''}${fmt(conDato.length, 0)} ${t('años', 'years')}</span></div>
    <p>${esc(t(tf.nota_es, tf.nota_en))}</p>
    <div class="caja-aviso azul"><b>${t('Cota mínima: algún combustible aún no tiene cifra en la base.', 'Lower bound: some fuel has no figure yet in the dataset.')}</b> ${t(`En esta serie, ${fmt(nParc, 0)} de ${fmt(conDato.length, 0)} años son una cota mínima: la base no tiene cifra (ni un cero) de algún combustible, el total es la suma de los que sí la tienen y la energía de verdad es igual o mayor. Se dibujan en gris punteado y nunca se completan con ceros.`, `In this series, ${fmt(nParc, 0)} of ${fmt(conDato.length, 0)} years are a lower bound: the dataset has no figure (not even a zero) for some fuel, the total is the sum of those that do and true energy is equal or higher. They are drawn dotted grey and never completed with zeros.`)}</div>
    ${segs.length ? barra100(segs, t('Años del total según la clase que más pesa en él', 'Years of the total by the class that weighs most in it')) : ''}
    ${figura({ id: 'g-total', titulo: t('El total y sus partes', 'The total and its parts'), sub: t('Petajulios. Áreas: carbón, petróleo y gas; línea: el total, continua si está completo y punteada gris si es una cota mínima. La franja rayada bajo el eje marca los años con cota mínima.', 'Petajoules. Areas: coal, oil and gas; line: the total, solid when complete and dotted grey when a lower bound. The hatched band under the axis marks lower-bound years.') })}
    ${tramosP.length ? `<h5 class="sub">${t('Años con cota mínima', 'Lower-bound years')}</h5><div class="tabla-desliza"><table class="che"><thead><tr><th>${t('Años', 'Years')}</th><th>${t('Qué falta', 'What is missing')}</th></tr></thead><tbody>
      ${tramosP.map((r) => { const em = empieza(r.faltan, r.b); return `<tr><td class="anios">${span([r.a, r.b])}</td><td>${esc(plantilla.replace('{falta}', falta(r.faltan)))}${em ? `<br><small class="nota">${esc(mayus(em))}.</small>` : ''}</td></tr>`; }).join('')}</tbody></table></div>` : `<p class="nota">${t('Ningún año de esta serie es una cota mínima: todos tienen cifra de los tres combustibles.', 'No year of this series is a lower bound: all have figures for the three fuels.')}</p>`}
    ${cmp ? `<h4 class="sec" id="cmp">${t('Comparaciones con series existentes', 'Comparisons with existing series')}</h4>${cmp.html}` : ''}`;
  enlazaSelector(cont, 'total', fl, disponibles);
  enlazaIndice(cont);
  rev?.pinta(cont);
  cmp?.pinta(cont);
  const el = document.getElementById('g-total');
  if (!conDato.length) { el.innerHTML = `<p class="nota">${t('Sin cifras.', 'No figures.')}</p>`; return; }
  el.insertAdjacentHTML('beforebegin', `${leyendaCuad(comb.map((k) => ({ label: PARTE_COMB[k][0], color: PARTE_COMB[k][1] })))}${leyendaLinea([{ label: t('total completo', 'complete total'), color: COL.tinta, ancho: 2.2 }, { label: t('cota mínima: algún combustible aún no tiene cifra en la base', 'lower bound: some fuel has no figure yet in the dataset'), color: COL.gris, ancho: 2, dash: '2 3' }])}`);
  const conDatoT = conDato;
  const dibujaT = () => {
    const conDato = conDatoT.filter((f) => f.y >= perT.a && f.y <= perT.b);
    el.innerHTML = '';
    if (!conDato.length) { el.innerHTML = `<p class="nota">${t('Sin cifras en estos años.', 'No figures in these years.')}</p>`; return; }
    const W = Math.max(300, el.clientWidth), H = 300, m = { t: 26, r: 14, b: 44, l: 60 };
    const x0 = perT.a, x1 = perT.b;
    const x = d3.scaleLinear().domain([x0, x1]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, d3.max(conDato, (f) => f.v) * 1.05 || 1]).nice().range([H - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
    const id = pid();
    patron(svg, id, '#8a8f98', 1);
    svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat(''));
    const datos = conDato.map((f) => { const o = { y: f.y }; comb.forEach((k) => { o[k] = f.partes[k] > 0 ? f.partes[k] : 0; }); return o; });
    d3.stack().keys(comb)(datos).forEach((capa, i) => {
      svg.append('path').datum(capa).attr('fill', PARTE_COMB[comb[i]][1]).attr('opacity', 0.75).attr('stroke', '#fff').attr('stroke-width', 0.6)
        .attr('d', d3.area().x((d) => x(d.data.y)).y0((d) => y(d[0])).y1((d) => y(d[1])));
    });
    const tramos = [];
    conDato.forEach((f) => {
      const u = tramos[tramos.length - 1];
      const ult = u && u.pts[u.pts.length - 1];
      if (u && u.p === f.parcial && ult[0] === f.y - 1) u.pts.push([f.y, f.v]);
      else tramos.push({ p: f.parcial, pts: (ult && ult[0] === f.y - 1 ? [ult] : []).concat([[f.y, f.v]]) });
    });
    const linea = d3.line().x((d) => x(d[0])).y((d) => y(d[1]));
    tramos.forEach((tr) => {
      if (tr.pts.length > 1) svg.append('path').attr('d', linea(tr.pts)).attr('fill', 'none').attr('stroke', tr.p ? COL.gris : COL.tinta).attr('stroke-width', tr.p ? 2 : 2.2).attr('stroke-dasharray', tr.p ? '2 3' : null);
      else svg.append('circle').attr('cx', x(tr.pts[0][0])).attr('cy', y(tr.pts[0][1])).attr('r', 2).attr('fill', tr.p ? COL.gris : COL.tinta);
    });
    conDato.filter((f) => f.parcial).forEach((f) => svg.append('rect').attr('x', x(f.y)).attr('y', H - m.b + 22).attr('width', Math.max(1, x(f.y + 1) - x(f.y))).attr('height', 9).attr('fill', `url(#${id})`));
    svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Math.min(10, Math.round(W / 85))).tickFormat(d3.format('d')).tickSizeOuter(0));
    svg.append('g').attr('class', 'eje').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => fmt(v)).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
    svg.append('text').attr('class', 'rotulo').attr('x', m.l + 6).attr('y', 12).text('PJ');
    svg.append('text').attr('class', 'rotulo').attr('x', m.l - 6).attr('y', H - m.b + 30).attr('text-anchor', 'end').text(t('cota', 'bound'));
    const cifT = [`ene_total_${fl}`].map((sid) => ({ sid, iso: ST.iso })), av = avisosDe(cifT, x0, x1);
    franjaAvisos(svg, x, H - m.b, av, x0, x1);
    ponerCaja(el, av, { franja: true });
    const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', COL.tinta).style('display', 'none');
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('mousemove', (ev) => {
        const yr = Math.round(x.invert(d3.pointer(ev)[0]));
        const f = conDato.find((q) => q.y === yr);
        if (!f) return;
        regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
        let h = `<b>${yr}</b> · ${t('total', 'total')} <b class="t-num">${fmt(f.v)}</b> PJ<br>${f.c ? claseHTML({ c: f.c, pf: f.pf, mz: f.mz }) : `<span class="t-det">${esc(etiquetaEstadoEne(f.e))}</span>`}`;
        if (f.parcial) h += `<br><span class="t-parcial">${t('Cota mínima', 'Lower bound')}: ${esc(plantilla.replace('{falta}', falta(f.faltan)))}</span>`;
        comb.forEach((k) => { if (f.partes[k] != null) h += `<div class="t-proc"><span class="t-cuad" style="background:${PARTE_COMB[k][1]}"></span>${PARTE_COMB[k][0]}: <b class="t-num">${fmt(f.partes[k])}</b></div>`; });
        tip(h + tipAvisos(cifT, yr), ev);
      })
      .on('mouseleave', () => { regla.style('display', 'none'); tip(null); });
  };
  const perT = mandoPeriodoST(el, conDato[0].y, conDato[conDato.length - 1].y, dibujaT);
  vivo(el, dibujaT);
}
function mandoPeriodoST(el, min, max, dibuja) {
  const vale = (ST.desde ?? min) < max && (ST.hasta ?? max) > min;
  return mandoPeriodo(el, { min, max, a: vale ? ST.desde : null, b: vale ? ST.hasta : null, alCambiar: (a, b) => {
    ST.desde = a === min ? null : a;
    ST.hasta = b === max ? null : b;
    guardaURL();
    dibuja();
  } });
}
function tarjetaEj(e, grande = false) {
  const fuente = etiquetaFuente(e.fuente_id);
  const serie = `${COMB.find((x) => x[1] === e.combustible)?.[2] || ''} · ${FLUJO.find((x) => x[1] === e.flujo)?.[2] || ''}`;
  const lugar = e.pdf_pagina ? t(`p. ${e.pdf_pagina} del PDF`, `PDF p. ${e.pdf_pagina}`) : '';
  const via = hecho(t(e.via_lectura_es, e.via_lectura_en));
  const pie = `${esc(fuente)}${lugar ? ' · ' + lugar : ''} · ${serie} · ${e.anio}: ${t('cifra impresa', 'printed figure')} ${fmtImp(e.cifra_impresa)} ${esc(unidadImp(e.unidad_impresa || ''))}${via ? ` (${esc(via)})` : ''}`;
  const cuerpo = `<span class="ej-v">${fmtImp(e.cifra_impresa)}</span><span class="ej-u">«${esc(unidadImp(e.unidad_impresa || ''))}»</span>
    <span class="ej-p">${serie} · ${e.anio}</span><span class="ej-f">${esc(fuente)} ${citaF(e.fuente_id)}${lugar ? ` · ${lugar}` : ''}</span>${via ? `<span class="ej-r">${esc(via)}</span>` : ''}`;
  if (e.img) return `<button type="button" class="ej con-img${grande ? ' grande' : ''}" data-pagina="data/che/${esc(e.img)}" data-pie="${esc(pie)}"><img src="data/che/${esc(e.img)}" alt="${esc(pie)}">${cuerpo}<span class="ej-ver">${e.recorte ? t('ver el fragmento', 'see the excerpt') : t('ver la página', 'see the page')}</span></button>`;
  return `<div class="ej">${cuerpo}</div>`;
}
function ticksLog(y) {
  const [a, b] = y.domain(), out = [];
  for (let e = Math.floor(Math.log10(a)); e <= Math.ceil(Math.log10(b)); e++) [1, 2, 5].forEach((k) => { const v = k * 10 ** e; if (v >= a && v <= b) out.push(v); });
  return out.length > 7 ? out.filter((v) => Math.abs(Math.log10(v) % 1) < 1e-9) : out;
}
function grafCand(cont, fuentes0, final0, o = {}) {
  const dibuja = () => {
    cont.innerHTML = '';
    const [a, b] = o.anios(), fuentes = fuentes0.map((s) => ({ ...s, pts: s.pts.filter((p) => p[0] >= a && p[0] <= b) })), final = final0.filter((f) => f.y >= a && f.y <= b);
    const W = Math.max(300, cont.clientWidth), H = 340, m = { t: 26, r: 14, b: 26, l: 58 };
    const verF = o.verFinal !== false;
    const vale = (v) => v != null && (!o.log || v > 0);
    const fin = verF ? final.filter((f) => vale(f.v) && f.e !== 'sin') : [];
    const todos = [...fuentes.flatMap((s) => s.pts.filter((p) => vale(p[1])).map((p) => [p[0], p[1]])), ...fin.map((f) => [f.y, f.v])];
    if (!todos.length) {
      cont.innerHTML = `<p class="nota g-vacia" style="height:${H}px">${!verF && !fuentes.length ? t('No hay ninguna serie a la vista. Pulse en la leyenda la que quiera ver.', 'No series is shown. Click the one you want in the legend.') : t('Lo que está a la vista no tiene cifras en estos años.', 'What is shown has no figures in these years.')}</p>`;
      ponerCaja(cont, [], { franja: true });
      return;
    }
    const x = d3.scaleLinear().domain([a, b]).range([m.l, W - m.r]);
    const yMax = d3.max(todos, (p) => p[1]);
    const y = o.log
      ? d3.scaleLog().domain([d3.min(todos, (p) => p[1]) * 0.8, yMax * 1.25]).range([H - m.b, m.t])
      : d3.scaleLinear().domain([Math.min(0, d3.min(todos, (p) => p[1])), yMax * 1.05 || 1]).nice().range([H - m.b, m.t]);
    const tv = o.log ? ticksLog(y) : y.ticks(5);
    const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
    const id = pid();
    patron(svg, id, '#cfc6b3', 1);
    svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(tv).tickSize(-(W - m.l - m.r)).tickFormat(''));
    svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Math.min(10, Math.round(W / 85))).tickFormat(d3.format('d')).tickSizeOuter(0));
    svg.append('g').attr('class', 'eje').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(tv).tickFormat((v) => fmt(v)).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
    const [x0, x1] = x.domain(), av = verF ? avisosDe(o.avisos || [], x0, x1) : [];
    franjaAvisos(svg, x, H - m.b, av, x0, x1);
    ponerCaja(cont, av, { franja: true });
    svg.append('text').attr('class', 'rotulo').attr('x', m.l + 6).attr('y', 12).text(o.log ? t('PJ (escala logarítmica)', 'PJ (logarithmic scale)') : 'PJ');
    const franja = (ys, fill, op) => tramosDe((ys || []).filter((q) => q >= a && q <= b)).forEach(([p, q]) => {
      const xa = x(Math.max(p - 0.5, a)), xb = x(Math.min(q + 0.5, b));
      svg.append('rect').attr('x', xa).attr('width', Math.max(1, xb - xa)).attr('y', m.t).attr('height', H - m.t - m.b).attr('fill', fill).attr('opacity', op);
    });
    franja(o.parcial, '#efe9dc', 0.75);
    franja(o.reparto, `url(#${id})`, 0.55);
    if (o.cuota) franja([...o.cuota.anios], '#dbe8f6', 0.8);
    const linea = d3.line().x((d) => x(d[0])).y((d) => y(d[1]));
    if (!o.soloUsadas) {
      fuentes.slice().sort((a, z) => a.elegida - z.elegida).forEach((s) => {
        const segs = [];
        const ok = s.pts.filter((p) => !s.aviso?.has(p[0]) && vale(p[1]));
        ok.forEach((p, i) => {
          const c = !!o.cuota?.anios.has(p[0]), q = ok[i - 1], sg = segs[segs.length - 1];
          if (i && p[0] === q[0] + 1 && sg.c === c) sg.pts.push(p);
          else {
            if (i && p[0] === q[0] + 1) segs.push({ c: true, pts: [q, p], union: true });
            segs.push({ c, pts: [p] });
          }
        });
        segs.forEach((sg, k) => {
          if (sg.pts.length > 1) svg.append('path').attr('d', linea(sg.pts.map((p) => [p[0], p[1]]))).attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', s.elegida ? 1.8 : 1.3).attr('stroke-opacity', (s.elegida ? 0.95 : 0.85) * (verF ? 0.7 : 1)).attr('stroke-dasharray', sg.c ? '4 2.5' : null);
          else if (!segs[k - 1]?.union) svg.append('circle').attr('cx', x(sg.pts[0][0])).attr('cy', y(sg.pts[0][1])).attr('r', 2.2).attr('fill', 'none').attr('stroke', s.color);
        });
        s.pts.filter((p) => s.aviso?.has(p[0]) && vale(p[1])).forEach((p) => svg.append('circle').attr('cx', x(p[0])).attr('cy', y(p[1])).attr('r', 2).attr('fill', '#fff').attr('stroke', s.color).attr('stroke-dasharray', '1.5 1.2'));
      });
    }
    const trs = [];
    if (verF) {
      let cur = null;
      final.forEach((f) => {
        if (!vale(f.v) || f.e === 'sin') { cur = null; return; }
        const d = claseDe(f);
        if (!cur || cur.d !== d) { const prev = cur && cur.pts[cur.pts.length - 1]; cur = { d, pts: prev ? [prev] : [] }; trs.push(cur); }
        cur.pts.push([f.y, f.v]);
      });
    }
    const trazo = (tr, color, ancho, dash) => svg.append('path').attr('d', linea(tr.pts)).attr('fill', 'none').attr('stroke', color).attr('stroke-width', ancho).attr('stroke-dasharray', dash).attr('stroke-linejoin', 'round');
    if (fuentes.length) trs.forEach((tr) => trazo(tr, '#fff', 6, null).attr('class', 'borde-final'));
    fuentes.forEach((s) => s.pts.filter((p) => p[2] && vale(p[1])).forEach((p) => svg.append('circle').attr('cx', x(p[0])).attr('cy', y(p[1])).attr('r', verF ? 4.4 : 3.8).attr('fill', s.color).attr('stroke', '#fff').attr('stroke-width', 0.9)));
    trs.forEach((tr) => trazo(tr, COL.tinta, 2.4, TRAZO_CLASE[tr.d][1]).attr('class', 'linea-final'));
    const regla = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', COL.tinta).style('display', 'none');
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('mousemove', (ev) => {
        const yr = Math.round(x.invert(d3.pointer(ev)[0]));
        regla.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
        const f = final.find((q) => q.y === yr);
        let h = `<b>${yr}</b>`;
        if (verF && f && f.v != null && f.e !== 'sin') h += `<div class="t-proc"><span class="t-cuad" style="background:${COL.tinta}"></span>${t('Nuestra estimación', 'Our estimate')}: <b class="t-num">${fmt(f.v)}</b> PJ<br>${claseHTML(f, null, 'PJ')}</div>`;
        if (o.reparto?.includes(yr)) h += `<div class="t-det">${t('Serie final repartida desde un territorio mayor, sin cifras de fuente de ese territorio que dibujar con la cuota', 'Final series split from a larger territory, with no source figures for that territory to draw with the share')}</div>`;
        if (o.cuota?.anios.has(yr)) h += `<div class="t-det">${t(`Fuentes de ${esc(o.cuota.terr(yr) || 'el territorio mayor')} × ${numL(100 * o.cuota.de(yr), 1)} % (cuota de ${o.pais} que declara la base)`, `Sources for ${esc(o.cuota.terr(yr) || 'the larger territory')} × ${numL(100 * o.cuota.de(yr), 1)} % (share of ${o.pais} declared by the dataset)`)}</div>`;
        fuentes.map((s) => [s, s.pts.find((p) => p[0] === yr)]).filter(([, p]) => p).sort((a, z) => z[1][2] - a[1][2])
          .forEach(([s, p]) => { const u = p[4] != null ? unidadImp(s.uni?.[p[4]]) : null; h += `<div class="t-proc"><span class="t-cuad" style="background:${s.color}"></span>${esc(s.label)}: <b class="t-num">${fmt(p[1])}</b> PJ${p[2] ? ` · <b>${t('elegida', 'chosen')}</b>` : ''}${u ? `<br><span class="t-det">${p[3] != null ? `${t('impresa', 'printed')}: ${numImp(p[3])} ${esc(u)}` : `${t('impresa en', 'printed in')} ${esc(u)}`}</span>` : ''}${s.nota?.has(yr) ? `<br><span class="t-det">${esc(s.nota.get(yr))}</span>` : ''}${o.recorte?.has(s.id) ? `<br><span class="t-det">${t('en la web, solo los años que usa CHE', 'on the website, only the years CHE uses')}</span>` : ''}</div>`; });
        tip(h, ev);
      })
      .on('mouseleave', () => { regla.style('display', 'none'); tip(null); });
  };
  if (cont._cand) cont._cand.dibuja = dibuja; else { cont._cand = { dibuja }; vivo(cont, () => cont._cand.dibuja()); return; }
  dibuja();
}
function barrasDif(cont, o, filtro, comps) {
  const idx = o.y.map((_, i) => i).filter((i) => (filtro ? filtro(i) : true));
  const ley = comps.filter(([k]) => idx.some((i) => Math.abs(o[k]?.[i] || 0) > 0.0005));
  cont.insertAdjacentHTML('beforebegin', `<div class="leyenda">${ley.map(([, l, c]) => `<span><i class="cuad" style="background:${c}"></i>${l}</span>`).join('')}<span><svg width="16" height="8"><line x1="0" y1="4" x2="16" y2="4" stroke="${COL.tinta}" stroke-width="2.5"/></svg>${t('diferencia total', 'total gap')}</span></div>`);
  vivo(cont, () => {
    cont.innerHTML = '';
    const W = Math.max(300, cont.clientWidth), H = 260, m = { t: 12, r: 12, b: 26, l: 52 };
    const filas = idx.map((i) => {
      let pos = 0, neg = 0;
      const segs = comps.map(([k, , c]) => { const v = o[k]?.[i] || 0; const a = v >= 0 ? pos : neg; if (v >= 0) pos += v; else neg += v; return { k, c, a, b: a + v }; });
      return { y: o.y[i], gap: o.gap[i], segs, pos, neg, i };
    });
    const lim = d3.max(filas, (f) => Math.max(f.pos, -f.neg)) || 0.01;
    const y = d3.scaleLinear().domain([Math.min(0, d3.min(filas, (f) => f.neg)), Math.max(0, d3.max(filas, (f) => f.pos))]).nice().range([H - m.b, m.t]);
    const x = d3.scaleBand().domain(filas.map((f) => f.y)).range([m.l, W - m.r]).padding(filas.length > 40 ? 0.12 : 0.25);
    const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
    svg.append('g').attr('class', 'rejilla-g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat(''));
    svg.append('g').attr('class', 'eje').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => fmt(v, 2)).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
    const paso = Math.max(1, Math.ceil(filas.length / Math.max(4, Math.floor((W - m.l) / 46))));
    svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(filas.map((f) => f.y).filter((v, k, arr) => k % paso === 0 || k === arr.length - 1)).tickSizeOuter(0));
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', COL.tinta).attr('stroke-width', 1);
    filas.forEach((f) => {
      const g = svg.append('g');
      f.segs.forEach((sg) => { if (Math.abs(sg.b - sg.a) > 1e-6) g.append('rect').attr('x', x(f.y)).attr('width', x.bandwidth()).attr('y', y(Math.max(sg.a, sg.b))).attr('height', Math.max(0.5, Math.abs(y(sg.a) - y(sg.b)))).attr('fill', sg.c); });
      g.append('line').attr('x1', x(f.y) - 1).attr('x2', x(f.y) + x.bandwidth() + 1).attr('y1', y(f.gap)).attr('y2', y(f.gap)).attr('stroke', COL.tinta).attr('stroke-width', 2.2);
      g.append('rect').attr('x', x(f.y)).attr('width', x.bandwidth()).attr('y', m.t).attr('height', H - m.t - m.b).attr('fill', 'transparent')
        .on('mousemove', (ev) => tip(`<b>${f.y}</b> · ${t('IDH de CHE', 'CHE HDI')} ${fmt(o.propio[f.i], 3)} · ${t('el otro', 'the other')} ${fmt(o.otro[f.i], 3)}<br>${t('diferencia', 'gap')}: <b class="t-num">${fmt(f.gap, 3)}</b>${comps.filter(([k]) => Math.abs(o[k]?.[f.i] || 0) > 0.0005).map(([k, l, c]) => `<br><span class="t-cuad" style="background:${c}"></span>${l}: <span class="t-num">${fmt(o[k][f.i], 3)}</span>`).join('')}`, ev))
        .on('mouseleave', () => tip(null));
    });
    void lim;
  });
}
function matrizElegidas(cont, fuentes) {
  vivo(cont, () => {
    cont.innerHTML = '';
    const W = Math.max(300, cont.clientWidth), fila = 15, gap = 5, lab = Math.min(270, W * 0.4);
    const maxC = Math.floor((lab - 10) / 6.1);
    const anios = fuentes.flatMap((s) => s.pts.map((p) => p[0]));
    const x0 = d3.min(anios), x1 = d3.max(anios);
    const H = fuentes.length * (fila + gap) + 24;
    const x = d3.scaleLinear().domain([x0, x1 + 1]).range([lab, W - 8]);
    const svg = d3.select(cont).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
    fuentes.forEach((s, i) => {
      const g = svg.append('g').attr('transform', `translate(0,${i * (fila + gap)})`);
      const txt = s.label.length > maxC ? s.label.slice(0, maxC - 1) + '…' : s.label;
      g.append('text').attr('x', lab - 8).attr('y', fila - 3).attr('text-anchor', 'end').attr('class', 'rotulo').text(txt);
      g.append('rect').attr('x', lab).attr('y', 0).attr('width', W - 8 - lab).attr('height', fila).attr('fill', '#faf8f3');
      s.pts.forEach((p) => {
        g.append('rect').attr('x', x(p[0])).attr('y', 1).attr('width', Math.max(0.8, x(p[0] + 1) - x(p[0]) - 0.3)).attr('height', fila - 2)
          .attr('fill', p[2] ? s.color : '#d3cec3')
          .on('mousemove', (ev) => tip(`<b>${esc(s.label)}</b><br>${p[0]}${p[1] != null ? ` · ${fmt(p[1])} PJ` : ''}<br>${p[2] ? t('cifra elegida', 'chosen figure') : p[1] == null ? t('tiene cifra, no se usa (su licencia no permite reproducirla)', 'has a figure, not used (its licence does not allow reproducing it)') : t('tiene cifra, no se usa', 'has a figure, not used')}`, ev))
          .on('mouseleave', () => tip(null));
      });
    });
    svg.append('g').attr('class', 'eje').attr('transform', `translate(0,${fuentes.length * (fila + gap)})`).call(d3.axisBottom(x).ticks(Math.min(10, Math.round((W - lab) / 70))).tickFormat(d3.format('d')).tickSizeOuter(0));
  });
}

const AFOLU_SERIES = ['co2_suelo', 'ch4_ganado', 'ch4_agri', 'n2o_ganado', 'n2o_agri', 'ch4_energia', 'n2o_energia', 'ch4_ippu', 'n2o_ippu', 'ch4_residuos', 'n2o_residuos', 'ch4_otros', 'n2o_otros'];
async function parteAfolu(cont) {
  const { iso, core, det } = DOC;
  const S = core?.series || {};
  const lista = AFOLU_SERIES.filter((k) => S[k]);
  const tramosES = (fs) => {
    const out = [];
    fs.forEach((f) => {
      if (f.v == null || f.e === 'sin') return;
      const u = out[out.length - 1];
      if (u && claseDe(u) === claseDe(f) && u.e === f.e && u.s === f.s && u.b === f.y - 1) u.b = f.y; else out.push({ c: f.c, e: f.e, s: f.s, a: f.y, b: f.y });
    });
    return out;
  };
  const secs = [['a1', t('Qué es de CHE y qué se toma', 'What is CHE\'s and what is taken')], ['a2', t('CH4 del ganado', 'Livestock CH4')], ['a3', t('CO2 de usos del suelo', 'Land-use CO2')], ['a4', t('N2O de los suelos', 'Soil N2O')], ['a5', t('Todos los gases juntos', 'All gases together')]];
  const GW = C.gwp || {};
  const gp = ganado.paises?.[iso];
  const bloqueSerie = (k, id, titulo, sub) => (S[k] ? `${figura({ id, titulo, sub })}${tablaGrupos(grupos(filas(S[k]), k, det), { base: BASE_AFOLU[k] })}` : `<p class="nota">${t('Sin esta serie para el país.', 'No such series for this country.')}</p>`);
  cont.innerHTML = `${cabParte('AFOLU', t(`Agricultura, silvicultura y otros usos del suelo, y el resto de gases. CHE parte de dos bases publicadas, PRIMAP-hist ${cita('primap')} y Jones y otros ${cita('jones25', 'jones23')}, y las sustituye donde hay registros mejores que el atajo que usan: el ganado contado, la vegetación de LUH2 ${cita('luh2')} y el metano que escapa de minas, petróleo y gas antes de 1970. Cada año dice si la cifra es de CHE («calculado por CHE»), de una base que la publica o de una base que la reconstruye con su propio método.`, `Agriculture, forestry and other land use, and the remaining gases. CHE starts from two published datasets, PRIMAP-hist ${cita('primap')} and Jones and others ${cita('jones25', 'jones23')}, and replaces them where there are records better than the shortcut they use: counted livestock, LUH2 vegetation ${cita('luh2')} and the methane that escapes from mines, oil and gas before 1970. Each year says whether the figure is CHE's ("computed by CHE"), from a dataset that publishes it or from a dataset that reconstructs it with its own method.`), secs)}
    ${secH('a1', 1, t(`Componente a componente en ${nombrePais(iso)}`, `Component by component in ${nombrePais(iso)}`))}
    <div class="tabla-desliza"><table class="che componentes"><thead><tr><th>${t('Componente', 'Component')}</th><th>${t('De dónde sale cada tramo de años', 'Where each span of years comes from')}</th></tr></thead><tbody>
      ${lista.map((k) => `<tr><td><b>${esc(t(S[k].es, S[k].en))}</b></td><td>${tramosES(filas(S[k])).map((r) => `<span class="tramo ${r.e === 'est' ? 'che' : ''}">${chipClase(claseDe(r), r.e)}<b>${span([r.a, r.b])}</b> ${claseYDetalle(r)}${r.s ? ` · ${esc(etiquetaFuente(r.s))}` : ''}</span>`).join('')}</td></tr>`).join('')}
    </tbody></table></div>
    ${secH('a2', 2, t('CH4 del ganado: CHE frente a PRIMAP-hist', 'Livestock CH4: CHE against PRIMAP-hist'))}
    <p>${t(`Antes de 1936, PRIMAP-hist extiende hacia atrás las emisiones de la agricultura con la población, y entre 1936 y 1960 pasa a FAOSTAT. CHE cuenta las cabezas de cada especie en los anuarios y les aplica los factores de nivel 1 del IPCC ${cita('ipcc')}; toma el nivel de PRIMAP-hist en 1961 y, hacia atrás, sigue la variación de las cabezas hasta la primera cifra de cada país. Antes de esa cifra, y siempre en 1750-1849, sigue la forma de PRIMAP-hist. Los países sin cabezas en la base quedan como los publica PRIMAP-hist.`, `Before 1936, PRIMAP-hist extends agricultural emissions backwards with population, and between 1936 and 1960 it moves to FAOSTAT. CHE counts the heads of each species in the yearbooks and applies the IPCC Tier 1 factors ${cita('ipcc')}; it takes the PRIMAP-hist level in 1961 and, backwards, follows the variation of the heads to each country's first figure. Before that figure, and always in 1750-1849, it follows the PRIMAP-hist shape. Countries without heads in the dataset stay as PRIMAP-hist publishes them.`)}</p>
    ${bloqueSerie('ch4_ganado', 'g-ch4g', t('CH4 del ganado', 'Livestock CH4'), t('Millones de toneladas de CH4. Discontinuo: estimado por CHE; punteado: reconstruido por PRIMAP-hist; gris fino: lo que publica PRIMAP-hist.', 'Million tonnes of CH4. Dashed: estimated by CHE; dotted: reconstructed by PRIMAP-hist; thin grey: what PRIMAP-hist publishes.'))}
    ${gp ? `<h5 class="sub">${t('De dónde salen las cabezas', 'Where the heads come from')}</h5>
      <p>${t(`${fmt(gp.observadas, 0)} de ${fmt(gp.celdas, 0)} cifras de cabezas (especie y año, 1850-1960) son de fuente (${pc(gp.observadas, gp.celdas)}); el resto se estiman con métodos declarados.`, `${fmt(gp.observadas, 0)} of ${fmt(gp.celdas, 0)} head figures (species and year, 1850-1960) are from source (${pc(gp.observadas, gp.celdas)}); the rest are estimated with declared methods.`)}</p>
      <div class="tabla-desliza"><table class="che"><thead><tr><th>${t('Fuente original', 'Original source')}</th><th>${t('Años', 'Years')}</th><th>${t('Cifras', 'Figures')}</th></tr></thead><tbody>
      ${gp.fuentes.length ? gp.fuentes.map(([f, a, b2, n]) => `<tr><td>${nombreGanado(f)} ${cita('g:' + f)}</td><td class="n">${span([a, b2])}</td><td class="n">${fmt(n, 0)}</td></tr>`).join('') : `<tr><td colspan="3">${t('Ninguna cifra de fuente: todo estimado.', 'No source figures: all estimated.')}</td></tr>`}
      </tbody></table></div>` : ''}
    ${secH('a3', 3, t('CO2 de usos del suelo', 'Land-use CO2'))}
    <p>${t(`De 1750 a 1849, CHE sigue la tendencia del carbono de la vegetación de LUH2, anclada en 1850 al nivel de Jones y otros, con la banda que dan tres modelos de contabilidad del carbono ${cita('gcb25')}. Desde 1850 usa Jones y otros tal cual, como media de esos tres modelos (BLUE, LUCE y OSCAR).`, `From 1750 to 1849, CHE follows the LUH2 vegetation carbon trend, anchored in 1850 to the Jones and others level, with the band given by three carbon bookkeeping models ${cita('gcb25')}. From 1850 it uses Jones and others as published, as the mean of those three models (BLUE, LUCE and OSCAR).`)}</p>
    <p class="caja-aviso azul">${t(`<b>Por qué la banda acaba en 1850.</b> De 1750 a 1849 la cifra es de CHE y lleva su banda. Desde 1850 es la que publican Jones y otros: la media de los tres modelos del Global Carbon Budget 2025, sin banda en esa publicación. El Global Carbon Budget da además la cifra de cada modelo por país ${cita('gcb25')}; ese rango no se dibuja aquí.`, `<b>Why the band stops in 1850.</b> From 1750 to 1849 the figure is CHE's and carries its band. From 1850 it is the one published by Jones and others: the mean of the three models of the Global Carbon Budget 2025, with no band in that publication. The Global Carbon Budget also gives each model's figure by country ${cita('gcb25')}; that range is not drawn here.`)}</p>
    ${bloqueSerie('co2_suelo', 'g-suelo', t('CO2 de usos del suelo', 'Land-use CO2'), t('Millones de toneladas de CO2. La sombra es la banda entre modelos de 1750 a 1849, los años que estima CHE; desde 1850, cifra publicada sin rango (véase arriba).', 'Million tonnes of CO2. The shading is the band between models from 1750 to 1849, the years CHE estimates; from 1850, published figure with no range (see above).'))}
    ${secH('a4', 4, t('N2O de los suelos y otra agricultura', 'N2O from soils and other agriculture'))}
    ${bloqueSerie('n2o_agri', 'g-n2o', t('N2O de los suelos y otra agricultura', 'N2O from soils and other agriculture'), t('Millones de toneladas de N2O. La sombra es la banda; gris fino: lo que publica PRIMAP-hist.', 'Million tonnes of N2O. The shading is the band; thin grey: what PRIMAP-hist publishes.'))}
    ${secH('a5', 5, t('Todos los gases juntos', 'All gases together'))}
    <p>${t(`Para sumar gases distintos se usa el CO2 equivalente con los potenciales de calentamiento a cien años del sexto informe del IPCC ${cita('ar6')}: ${fmt(GW.CH4_fosil)} para el metano de la energía y la industria, ${fmt(GW.CH4_no_fosil)} para el resto del metano y ${fmt(GW.N2O)} para el óxido nitroso. Ese CO2 equivalente lo publica la base de emisiones; esta web no lo calcula.`, `To add different gases, CO2 equivalent is used with the 100-year global warming potentials of the IPCC Sixth Assessment Report ${cita('ar6')}: ${fmt(GW.CH4_fosil)} for methane from energy and industry, ${fmt(GW.CH4_no_fosil)} for other methane and ${fmt(GW.N2O)} for nitrous oxide. That CO2 equivalent is published by the emissions base; this site does not compute it.`)}</p>`;
  enlazaIndice(cont);
  const dib = (id, k, color, refLabel) => {
    const el = document.getElementById(id);
    if (!el || !S[k]) return;
    const fs = filas(S[k]);
    const conRef = fs.some((f) => f.p != null && f.p !== f.v);
    el.insertAdjacentHTML('beforebegin', leyendaLinea([{ label: 'CHE', color, ancho: 2.4 }, ...(conRef ? [{ label: refLabel, color: COL.gris, ancho: 1.2 }] : [])]));
    grafSerie(el, { capas: [{ label: 'CHE', color, filas: fs, principal: true }], refs: conRef ? [{ label: refLabel, color: COL.gris, ancho: 1.2, acc: (f) => (f.p ?? null), filas: fs }] : [], unidad: S[k].u, desc: (f) => notaPublica(k, f, det), avisos: [{ sid: k, iso: ST.iso }] });
  };
  dib('g-ch4g', 'ch4_ganado', COL.ganado, t('PRIMAP-hist (publicado)', 'PRIMAP-hist (published)'));
  dib('g-suelo', 'co2_suelo', COL.suelo, t('Jones y otros (publicado)', 'Jones and others (published)'));
  dib('g-n2o', 'n2o_agri', COL.azulH, t('PRIMAP-hist (publicado)', 'PRIMAP-hist (published)'));
}

const negrita = (x) => esc(x.trim().replace(/\s*\n\s*/g, ' ')).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const mdHTML = (md) => md.split(/\n\s*\n/).map((b) => (b.trim().startsWith('- ')
  ? `<ul>${b.trim().slice(2).split(/\n- /).map((x) => `<li>${negrita(x)}</li>`).join('')}</ul>`
  : `<p>${negrita(b)}</p>`)).join('');

async function partePib(cont) {
  const { iso, core, det } = DOC;
  const anclas = await cargar('pib_anclas.json').catch(() => null);
  const s = core?.series?.pib_pc;
  if (!s) { cont.innerHTML = `${cabParte(t('PIB', 'GDP'))}<div class="caja-pendiente">${t('Sin PIB para este país.', 'No GDP for this country.')}</div>`; return; }
  const fs = filas(s);
  const ok = fs.filter((f) => f.v != null);
  const obs = ok.filter((f) => f.e === 'obs');
  const gs = grupos(fs, 'pib_pc', det);
  const secs = [['p1', t('La serie', 'The series')], ['p2', t('Tramo a tramo', 'Span by span')], ['p3', t('Las reglas', 'The rules')]];
  cont.innerHTML = `${cabParte(t('PIB: esencialmente Maddison, completado', 'GDP: essentially Maddison, completed'), t(`El PIB por habitante de CHE es el del Maddison Project Database 2023 ${cita('mad_db', 'mad_art')}, en dólares internacionales de 2011. CHE lo completa para que cada país tenga cifra cada año y solo cambia dos series de Maddison: la de Rusia de 1860 a 1972, que sigue el crecimiento de la URSS, y la del Reino Unido antes de 1921, llevada a sus fronteras de hoy. En 1750-1799, 45 países se completan con las reglas que se explican abajo. En ${nombrePais(iso)}, <b>${fmt(obs.length, 0)} de ${fmt(ok.length, 0)} años (${pc(obs.length, ok.length)})</b> son cifras de Maddison sin cambios; el resto se rellena con las reglas de abajo.`, `CHE's GDP per capita is that of the Maddison Project Database 2023 ${cita('mad_db', 'mad_art')}, in 2011 international dollars. CHE completes it so that every country has a figure every year and changes only two Maddison series: Russia from 1860 to 1972, which follows USSR growth, and the United Kingdom before 1921, moved to its present-day borders. In 1750-1799, 45 countries are filled with the rules explained below. In ${nombrePais(iso)}, <b>${fmt(obs.length, 0)} of ${fmt(ok.length, 0)} years (${pc(obs.length, ok.length)})</b> are unchanged Maddison figures; the rest is filled with the rules below.`), secs)}
    ${secH('p1', 1, t(`PIB por habitante de ${nombrePais(iso)}`, `GDP per capita of ${nombrePais(iso)}`))}
    ${figura({ id: 'g-pib', sub: t('Dólares internacionales de 2011 por habitante. Continuo: Maddison; discontinuo: relleno con método.', '2011 international dollars per head. Solid: Maddison; dashed: filled with a method.') })}
    ${secH('p2', 2, t('Tramo a tramo: dónde publica Maddison y cómo se rellena el resto', 'Span by span: where Maddison publishes and how the rest is filled'))}
    ${tablaGrupos(gs)}
    ${secH('p3', 3, t('Las reglas de relleno, para todos los países', 'The filling rules, for every country'))}
    <p>${t(`Desde la primera cifra propia de cada país, un hueco de cinco años o menos entre dos cifras propias se llena en línea recta. Uno más largo sigue el crecimiento, ponderado por la población, de su subregión de las Naciones Unidas; si no lo hay, el de su región de Maddison y, si tampoco, el del mundo. De la región se toma el crecimiento, no el nivel medio (salvo en San Bartolomé y el Vaticano). Después del último año de Maddison, el país sigue el crecimiento del PIB por habitante en PPA del Banco Mundial ${cita('wb')}. Los países que Maddison no publica toman el nivel del Banco Mundial, convertido con el cociente Maddison/Banco Mundial de su subregión (Brunéi, con el de cada año de los otros petroleros de Maddison). Hacia atrás siguen la senda de sus vecinos hasta 1950 y, antes, el crecimiento de su región en Maddison (2001) ${cita('mad2001')}; Brunéi sigue a sus vecinos también antes de 1950. Cinco de ellos no tienen la serie del Banco Mundial en paridad a precios constantes y toman otra del mismo fichero: Eritrea y Sudán del Sur, la paridad a precios corrientes; Liechtenstein, Mónaco y San Martín, los dólares corrientes con el nivel de precios de Suiza o Francia, que comparten su moneda (confianza baja). Su puente hacia ese nivel empieza en 1950, no en 1800. El PIB por habitante de Liechtenstein, Mónaco y San Martín cuenta lo que producen quienes cruzan la frontera a trabajar, pero su población solo a los residentes. San Bartolomé y el Vaticano, sin ninguna cifra, siguen con la media de sus vecinos.`, `From each country's first own figure on, a gap of five years or less between two own figures is filled in a straight line. A longer one follows the population-weighted growth of its United Nations subregion; failing that, that of its Maddison region and, failing that, that of the world. What is taken from the region is its growth, not its mean level (except in Saint Barthélemy and the Vatican). After Maddison's last year, the country follows the growth of World Bank PPP GDP per capita ${cita('wb')}. Countries that Maddison does not publish take the World Bank level, converted with the Maddison/World Bank ratio of their subregion (Brunei, with that of Maddison's other oil states in each year). Backwards they follow the path of their neighbours to 1950 and, before that, the growth of their region in Maddison (2001) ${cita('mad2001')}; Brunei follows its neighbours before 1950 too. Five of them lack the World Bank series in parity at constant prices and take another from the same file: Eritrea and South Sudan, parity at current prices; Liechtenstein, Monaco and Saint Martin, current dollars with the price level of Switzerland or France, which share their currency (low confidence). Their bridge to that level starts in 1950, not 1800. The GDP per capita of Liechtenstein, Monaco and Saint Martin counts what cross-border workers produce, while their population counts only residents. Saint Barthélemy and the Vatican, with no figure at all, keep the average of their neighbours.`)}</p>
    <p>${t('Emiratos, Kuwait y Catar siguen, antes de su primera cifra de Maddison (1950), la senda de sus vecinos de Asia occidental desde el ancla de 1800; en 1750-1799 llevan el crecimiento de una edición anterior de Maddison, apoyado en esa cifra de 1800. Los tres saltan al llegar a su primera cifra propia. Brunéi sigue la senda de sus vecinos del Sudeste asiático desde 1800 hasta 1931, su primer año con producción de crudo (Mitchell); de 1931 a 1989 sube sobre ella, sin saltos, hasta su primera cifra del Banco Mundial (1990). En 1750-1799 sigue hacia atrás, desde su cifra de 1800, el crecimiento de sus vecinos del Sudeste asiático: 688 dólares de 2011 por habitante en 1750 y 731 en 1799. Ninguno de los cuatro se usa como vecino de nadie.', 'The United Arab Emirates, Kuwait and Qatar follow, before their first Maddison figure (1950), the path of their Western Asian neighbours from the 1800 anchor; in 1750-1799 they carry the growth of an earlier Maddison edition, resting on that 1800 figure. All three jump when they reach their first own figure. Brunei follows the path of its Southeast Asian neighbours from 1800 to 1931, its first year of crude oil production (Mitchell); from 1931 to 1989 it rises above that path, without jumps, to its first World Bank figure (1990). In 1750-1799 it follows its South-East Asian neighbours\' growth back from its 1800 figure: 688 dollars of 2011 per head in 1750 and 731 in 1799. None of the four is used as anyone\'s neighbour.')}</p>
    <p>${t('Antes de 1921, el Reino Unido se pasa a sus fronteras de hoy: el total de Maddison menos la Irlanda de 26 condados. El PIB total es el PIB por habitante por la población.', 'Before 1921, the United Kingdom is moved to its present-day borders: Maddison\'s total minus the 26-county Ireland. Total GDP is GDP per capita times population.')}</p>
    ${anclas ? `<h4>${t('Antes de la primera cifra propia: las anclas del principio', 'Before the first own figure: the start anchors')}</h4><div class="texto-base">${mdHTML(t(anclas.es, anclas.en))}</div>` : ''}
    <h4>${t('1750-1799: cómo se completan', '1750-1799: how the gaps are filled')}</h4>
    <p>${t('En 1750-1799 los 199 países tienen cifra todos los años. 154 ya la tenían: las cifras propias de Maddison, la interpolación a tasa constante entre dos de ellas y, para los demás, la regla de las dos anclas desde 1750 o el crecimiento de una edición anterior de Maddison, apoyado en su cifra de 1800. Las 2.115 casillas que quedaban vacías, en 45 países, se completan así. En nueve países con cifras a los dos lados del hueco (Bélgica, China, Cuba, Finlandia, India, Italia, Japón, Turquía y Estados Unidos), una línea a tasa constante entre ellas. Italia y Estados Unidos no tienen cifra en 1750, así que su línea parte de la última cifra de Maddison anterior a 1750 (1701 y 1720); esa cifra solo se usa si está a 60 años o menos. Sudáfrica tiene la misma cifra en 1793 y en 1800, una meseta de Maddison; entre las dos sigue el ritmo de sus vecinos, que casi no se mueve. Los 35 países sin ninguna cifra en esos años (microestados, islas del Pacífico y del Caribe, Eritrea, Somalia, Sudán del Sur, Brunéi, Bután…) siguen hacia atrás, desde su cifra de 1800, el crecimiento de sus vecinos: su subregión de la ONU o, si falta, su región de Maddison, ponderadas por población. Las casillas a más de 60 años de una cifra propia del país van marcadas como fuera de lo medido. Con todo completo, hay mundo y agregados desde 1750: 1.092 dólares de 2011 por habitante en el mundo en 1750 y 1.076 en 1800.', 'In 1750-1799 all 199 countries have a figure in every year. 154 already had one: Maddison\'s own figures, constant-rate interpolation between two of them and, for the rest, the two-anchor rule from 1750 or the growth of an earlier Maddison edition, resting on its 1800 figure. The 2,115 cells that were still empty, in 45 countries, are filled as follows. In nine countries with figures on both sides of the gap (Belgium, China, Cuba, Finland, India, Italy, Japan, Turkey and the United States), a constant-rate line between them. Italy and the United States have no figure in 1750, so their line starts from Maddison\'s last figure before 1750 (1701 and 1720); that figure is used only if it lies 60 years or less away. South Africa has the same figure in 1793 and 1800, a Maddison plateau; between the two it follows its neighbours\' rhythm, which barely moves. The 35 countries with no figure at all in those years (microstates, Pacific and Caribbean islands, Eritrea, Somalia, South Sudan, Brunei, Bhutan…) follow their neighbours\' growth back from their 1800 figure: their UN subregion or, failing that, their Maddison region, weighted by population. Cells more than 60 years from one of the country\'s own figures are flagged as outside what was measured. With everything filled, there are world and aggregate figures from 1750: 1,092 dollars of 2011 per head for the world in 1750 and 1,076 in 1800.')}</p>`;
  enlazaIndice(cont);
  grafSerie(document.getElementById('g-pib'), { capas: [{ label: t('PIB por habitante', 'GDP per capita'), color: COL.tinta, filas: fs, principal: true }], unidad: t('$ int. 2011', '2011 int. $'), desc: (f) => notaPublica('pib_pc', f, det) });
}

async function parteIdh(cont) {
  const { iso, core, det } = DOC;
  const S = core?.series || {};
  if (!S.idh) { cont.innerHTML = `${cabParte(t('IDH', 'HDI'))}<div class="caja-pendiente">${t('Sin IDH para este país.', 'No HDI for this country.')}</div>`; return; }
  const fI = filas(S.idh), fA = S.idha ? filas(S.idha) : [], fP = S.idh_pnud ? filas(S.idh_pnud) : [];
  const bench = fA.filter((f) => f.e === 'obs').map((f) => f.y);
  const secs = [['i1', t('Las tres series', 'The three series')], ['i5', t('Por qué difieren', 'Why they differ')], ['i2', t('Los componentes', 'The components')], ['i3', t('Tramo a tramo', 'Span by span')], ['i4', t('Cómo se construye', 'How it is built')]];
  const [difTxt, dif] = await Promise.all([cargar('idh_dif.json').catch(() => null), cargar(`idh_dif/${iso}.json`).catch(() => null)]);
  const media = (o, k, filtro = () => true) => { const v = o.y.map((_, i) => i).filter(filtro).map((i) => o[k][i]).filter((x) => x != null); return v.length ? d3.mean(v) : null; };
  const f3 = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(3).replace('.', EN ? '.' : ',')}`;
  let difPais = '';
  if (dif?.pnud?.y.length) {
    const u = dif.pnud;
    difPais += `<p>${t(`En ${nombrePais(iso)}, de media en ${u.y[0]}-${u.y[u.y.length - 1]}, el IDH de CHE queda ${f3(media(u, 'gap'))} frente al del PNUD: renta ${f3(media(u, 'income'))}, años esperados de escuela ${f3(media(u, 'education_expected_years'))}, años medios de escuela ${f3(media(u, 'education_schooling_data'))} y salud ${f3(media(u, 'health'))}.`, `In ${nombrePais(iso)}, on average in ${u.y[0]}-${u.y[u.y.length - 1]}, the CHE HDI is ${f3(media(u, 'gap'))} against UNDP's: income ${f3(media(u, 'income'))}, expected years of schooling ${f3(media(u, 'education_expected_years'))}, mean years of schooling ${f3(media(u, 'education_schooling_data'))} and health ${f3(media(u, 'health'))}.`)}</p>`;
  }
  if (dif?.ahdi?.y.length && dif.ahdi.prados.some(Boolean)) {
    const a = dif.ahdi, fp = (i) => a.prados[i];
    difPais += `<p>${t(`Frente al AHDI de Prados, en sus ${a.prados.filter(Boolean).length} años de referencia, la diferencia media es ${f3(media(a, 'gap', fp))}: democracia liberal ${f3(media(a, 'liberal_democracy', fp))}, salud ${f3(media(a, 'health', fp))}, educación ${f3(media(a, 'education', fp))} y renta ${f3(media(a, 'income', fp))}.`, `Against Prados' AHDI, in his ${a.prados.filter(Boolean).length} benchmark years, the average gap is ${f3(media(a, 'gap', fp))}: liberal democracy ${f3(media(a, 'liberal_democracy', fp))}, health ${f3(media(a, 'health', fp))}, education ${f3(media(a, 'education', fp))} and income ${f3(media(a, 'income', fp))}.`)}</p>`;
  }
  cont.innerHTML = `${cabParte(t('IDH (CHE): calculado desde sus componentes', 'HDI (CHE): computed from its components'), t(`El IDH de CHE sí se reestima. Es un índice convencional, del tipo del PNUD: la media geométrica de la renta (en logaritmos), la esperanza de vida y los años de escolarización, con los componentes históricos y los límites de Leandro Prados de la Escosura ${cita('prados_db', 'prados_ehr', 'prados_libro')}, como en Infante-Amate, Travieso y Aguilera (2024) ${cita('infante')}. En ${nombrePais(iso)}, Prados publica ${bench.length} años de referencia${bench.length ? ` (${spansTxt(bench.map((y) => [y, y]), 30)})` : ''}; entre ellos, cada año sale de los métodos que se detallan abajo.`, `The CHE HDI is re-estimated. It is a conventional, UNDP-style index: the geometric mean of income (in logs), life expectancy and years of schooling, with the historical components and goalposts of Leandro Prados de la Escosura ${cita('prados_db', 'prados_ehr', 'prados_libro')}, as in Infante-Amate, Travieso and Aguilera (2024) ${cita('infante')}. For ${nombrePais(iso)}, Prados publishes ${bench.length} benchmark years${bench.length ? ` (${spansTxt(bench.map((y) => [y, y]), 30)})` : ''}; between them, each year comes from the methods detailed below.`), secs)}
    ${secH('i1', 1, t('IDH de CHE, IDH aumentado de Prados e IDH del PNUD', 'CHE HDI, Prados augmented HDI and UNDP HDI'))}
    ${figura({ id: 'g-idh', sub: t('Índice de 0 a 1. Los puntos son los años de referencia de Prados; el IDH del PNUD (1990-2023) se muestra como referencia y nunca se rellena.', 'Index from 0 to 1. Dots are Prados benchmark years; the UNDP HDI (1990-2023) is shown as a reference and never filled.') })}
    ${secH('i5', 2, t('Por qué difieren el IDH de CHE, el del PNUD y el AHDI de Prados', 'Why the CHE HDI, UNDP\'s HDI and Prados\' AHDI differ'))}
    ${difTxt ? `<div class="texto-base">${mdHTML(t(difTxt.es, difTxt.en))}</div>` : ''}
    ${difPais}
    ${dif?.pnud?.y.length ? figura({ id: 'g-dif-pnud', titulo: t('IDH de CHE menos IDH del PNUD, por dimensión', 'CHE HDI minus UNDP HDI, by dimension'), sub: t('Puntos de índice. Cada barra reparte la diferencia de un año; la raya negra es la diferencia total. Por debajo de cero, esa dimensión deja el IDH de CHE por debajo del PNUD.', 'Index points. Each bar splits one year\'s gap; the black tick is the total gap. Below zero, that dimension leaves the CHE HDI below UNDP\'s.') }) : ''}
    ${dif?.ahdi?.prados?.some(Boolean) ? figura({ id: 'g-dif-ahdi', titulo: t('IDH de CHE menos AHDI de Prados, en sus años de referencia', 'CHE HDI minus Prados AHDI, in his benchmark years'), sub: t('Puntos de índice. Por encima de cero, esa dimensión deja el IDH de CHE por encima del AHDI (sobre todo la democracia liberal, que el AHDI añade).', 'Index points. Above zero, that dimension leaves the CHE HDI above the AHDI (above all liberal democracy, which the AHDI adds).') }) : ''}
    <p class="nota">${t('Texto y reparto de la base del IDH del proyecto (descomposición logarítmica: las partes suman exactamente la diferencia). El visor solo saca las medias del país.', 'Text and split from the project HDI dataset (logarithmic decomposition: the parts add up exactly to the gap). The viewer only takes the country averages.')}</p>
    ${secH('i2', 3, t('Los componentes: esperanza de vida y escolarización', 'The components: life expectancy and schooling'))}
    <div class="dos-col">${S.vida ? figura({ id: 'g-vida', titulo: t('Esperanza de vida', 'Life expectancy'), sub: t('Años. Puntos: cifras de Prados.', 'Years. Dots: Prados figures.') }) : ''}${S.escuela ? figura({ id: 'g-escuela', titulo: t('Años de escolarización', 'Years of schooling'), sub: t('Años. Puntos: cifras de Prados.', 'Years. Dots: Prados figures.') }) : ''}</div>
    ${secH('i3', 4, t('Tramo a tramo', 'Span by span'))}
    <h5 class="sub">${t('IDH de CHE', 'CHE HDI')}</h5>${tablaGrupos(grupos(fI, 'idh', det), { conFuente: false })}
    ${S.vida ? `<h5 class="sub">${t('Esperanza de vida', 'Life expectancy')}</h5>${tablaGrupos(grupos(filas(S.vida), 'vida', det))}` : ''}
    ${S.escuela ? `<h5 class="sub">${t('Años de escolarización', 'Years of schooling')}</h5>${tablaGrupos(grupos(filas(S.escuela), 'escuela', det))}` : ''}
    ${secH('i4', 5, t('Cómo se construye, para todos los países', 'How it is built, for every country'))}
    <p>${t(`Prados publica 24 cortes: 1870, 1880, 1890, 1900, 1913, 1925, 1929, 1933, 1938, 1950 y cada cinco años hasta 2020 ${cita('prados_db', 'prados_ehr')}. Entre ellos, la renta sigue la pauta anual del PIB por habitante, anclada a las cifras de Prados, y la esperanza de vida y la escolarización van en línea recta de un corte al siguiente. La democracia liberal, que solo entra en el índice aumentado, sigue la pauta anual de V-Dem ${cita('vdem')}. Prados cubre 160 países; los otros 39 se completan con el PIB, las cifras del PNUD, el Estado del que formaban parte o los países de su subregión.`, `Prados publishes 24 benchmarks: 1870, 1880, 1890, 1900, 1913, 1925, 1929, 1933, 1938, 1950 and every five years to 2020 ${cita('prados_db', 'prados_ehr')}. Between them, income follows the yearly pattern of GDP per capita, anchored to Prados's figures, while life expectancy and schooling run in a straight line from one benchmark to the next. Liberal democracy, which enters only the augmented index, follows the yearly pattern of V-Dem ${cita('vdem')}. Prados covers 160 countries; the other 39 are completed with GDP, UNDP figures, the state they were part of or the countries of their subregion.`)}</p>
    <p>${t(`No es el IDH del PNUD ${cita('undp')}: queda de media unos 0,06 puntos por debajo, aunque ordena a los países casi igual (correlación de rangos de 0,97).`, `It is not UNDP's HDI ${cita('undp')}: on average it is about 0.06 points lower, although it ranks countries almost identically (rank correlation of 0.97).`)}</p>`;
  enlazaIndice(cont);
  const gi = document.getElementById('g-idh');
  gi.insertAdjacentHTML('beforebegin', leyendaLinea([{ label: t('IDH de CHE', 'CHE HDI'), color: COL.naranja, ancho: 2.4 }, { label: t('IDH aumentado de Prados', 'Prados augmented HDI'), color: COL.azul, ancho: 1.6 }, { label: t('IDH del PNUD', 'UNDP HDI'), color: COL.tinta, ancho: 1.2, dash: '4 3' }]));
  grafSerie(gi, {
    capas: [{ label: t('IDH de CHE', 'CHE HDI'), color: COL.naranja, filas: fI, principal: true }, ...(fA.length ? [{ label: t('IDH aumentado de Prados', 'Prados augmented HDI'), color: COL.azul, filas: fA, marcaObs: true }] : []), ...(fP.length ? [{ label: t('IDH del PNUD', 'UNDP HDI'), color: COL.tinta, filas: fP, ancho: 1.2, dash: '4 3' }] : [])],
    unidad: t('índice', 'index'), desc: (f) => notaPublica('idh', f, det),
  });
  if (dif?.pnud?.y.length) barrasDif(document.getElementById('g-dif-pnud'), dif.pnud, null, [['income', t('renta', 'income'), COL.azul], ['education_expected_years', t('años esperados de escuela (solo PNUD)', 'expected years of schooling (UNDP only)'), COL.naranja], ['education_schooling_data', t('años medios de escuela', 'mean years of schooling'), COL.antorcha], ['health', t('salud', 'health'), COL.suelo], ['rounding_residual', t('redondeo del PNUD', 'UNDP rounding'), '#b5b0a5']]);
  if (dif?.ahdi?.prados?.some(Boolean)) barrasDif(document.getElementById('g-dif-ahdi'), dif.ahdi, (i) => dif.ahdi.prados[i], [['liberal_democracy', t('democracia liberal (solo AHDI)', 'liberal democracy (AHDI only)'), COL.naranja], ['health', t('salud', 'health'), COL.suelo], ['education', t('educación', 'education'), COL.antorcha], ['income', t('renta', 'income'), COL.azul], ['published_minus_formula', t('publicado menos fórmula', 'published minus formula'), '#b5b0a5']]);
  [['g-vida', 'vida', COL.suelo], ['g-escuela', 'escuela', COL.azulH]].forEach(([id, k, color]) => {
    if (!S[k]) return;
    grafSerie(document.getElementById(id), { capas: [{ label: t(S[k].es, S[k].en), color, filas: filas(S[k]), ancho: 1.8, marcaObs: true }], unidad: t('años', 'years'), alto: 220 });
  });
}

function tablaErrores(lista) {
  const COMB_N = { carbon: t('carbón', 'coal'), petroleo: t('petróleo', 'oil'), gas: t('gas natural', 'natural gas'), CO2: 'CO2', CH4: 'CH4', N2O: 'N2O' };
  const FLUJO_N = { prod: t('producción', 'production'), imp: t('importación', 'imports'), exp: t('exportación', 'exports'), cons: t('consumo aparente', 'apparent consumption'), bunkers: t('combustible de barcos', 'bunkers'),
    net_imports: t('comercio neto', 'net imports'), reported_consumption: t('consumo publicado por la fuente', 'consumption reported by the source'), stock_changes: t('cambio de existencias', 'stock changes'),
    fossil_total: t('total fósil', 'fossil total'), fossil_coal: t('carbón', 'coal'), fossil_oil: t('petróleo', 'oil'), fossil_gas: t('gas', 'gas'), energy: t('energía', 'energy'), non_agriculture: t('todo menos la agricultura', 'everything except agriculture'), total_excl_lulucf: t('total sin usos del suelo', 'total without land use') };
  const MAXP = 8;
  const donde = (r) => {
    if (r.todos) return t('todos los países', 'every country');
    const ps = r.paises.map(nombrePais);
    const lst = ps.length > MAXP ? `${ps.slice(0, MAXP).join(', ')} ${t(`y ${ps.length - MAXP} más`, `and ${ps.length - MAXP} more`)}` : ps.join(', ');
    const partes = [r.mundo ? t('total mundial', 'world total') : '', lst,
      r.territorios_de_epoca === 1 ? t('un territorio de época (sus cifras van a sus países de hoy)', 'one territory of the time (its figures go to today\'s countries)')
        : r.territorios_de_epoca > 1 ? t(`${fmt(r.territorios_de_epoca, 0)} territorios de época (sus cifras van a sus países de hoy)`, `${fmt(r.territorios_de_epoca, 0)} territories of the time (their figures go to today's countries)`) : '',
      r.barcos ? t('combustible de barcos y aviones internacionales', 'international bunkers') : '',
      r.sin_asignar ? t('lo que la base no asigna a ningún país de hoy', 'what the dataset assigns to no country of today') : ''].filter(Boolean);
    return esc(partes.join('; '));
  };
  const que = (r) => [r.comb.map((c) => COMB_N[c] || c).join(', '), r.flujo.map((f) => FLUJO_N[f] || f).join(', ')].filter(Boolean).join(' · ');
  const anios = (r) => (r.y0 == null ? '—' : r.y0 === r.y1 ? `${r.y0}` : `${r.y0}-${r.y1}`);
  const textos = (r) => (EN ? r.en : r.es).map((x, i) => (i ? `<p class="nota">${esc(x)}</p>` : `<p>${esc(x)}</p>`)).join('');
  return `<div class="tabla-desliza"><table class="che errores-ene"><thead><tr><th>${t('Nº', 'No.')}</th><th>${t('Aviso de la base', 'Dataset warning')}</th><th>${t('Qué cifra', 'Which figure')}</th><th>${t('Dónde', 'Where')}</th><th>${t('Años', 'Years')}</th><th>${t('Cifras', 'Figures')}</th></tr></thead><tbody>
    ${lista.map((r) => `<tr><td class="n">${r.n}</td><td>${textos(r)}</td><td>${esc(que(r)) || '—'}</td><td>${donde(r)}</td><td class="n">${anios(r)}</td><td class="n">${fmt(r.filas, 0)}</td></tr>`).join('')}
    </tbody></table></div>`;
}
function seccionAvisos(errE, errM, hab, ind) {
  const E = errE.lista, M = errM?.lista || [];
  const ver = (x) => String(x || '').replace(/^v/, '').split(/[ ,]/)[0];
  const que = { web: t('con la población que usa esta web', 'with the population this website uses'), base: t('con la población publicada, con la que llega dividida de la base', 'with the published population, already divided in the dataset') };
  const VAR_N = { co2_fosil: t('CO2 fósil', 'fossil CO2'), co2_fosil_suelo: t('CO2 fósil y del suelo', 'fossil and land-use CO2'), gei_co2e: t('todos los gases', 'all gases'), energia_fosil: t('energía fósil', 'fossil energy') };
  const PARTE_N = { fossil_coal: t('CO2 del carbón', 'CO2 from coal'), fossil_oil: t('CO2 del petróleo', 'CO2 from oil'), cement: t('CO2 del cemento', 'CO2 from cement'), fossil_total: t('CO2 fósil total', 'total fossil CO2'), coal: t('carbón', 'coal'), oil: t('petróleo', 'oil'), gas: t('gas', 'gas'), total: t('total fósil', 'fossil total') };
  const FLU_N = { production: t('producción', 'production'), imports: t('importación', 'imports'), exports: t('exportación', 'exports'), apparent_consumption: t('consumo', 'consumption'), huecos_estimados: t('métodos con huecos estimados', 'methods with estimated gaps') };
  const queInd = (r) => `${r.tabla === 'extraccion' ? t('CO2 de lo extraído, ', 'extraction-based CO2, ') : r.tabla === 'responsabilidad' ? t('responsabilidad, ', 'responsibility, ') : ''}${r.partes.map((p) => PARTE_N[p] || VAR_N[p] || p).join(', ')}${r.flujos.length ? ` · ${r.flujos.map((f) => FLU_N[f] || f).join(', ')}` : ''}: ${r.medida === 'por_habitante' ? t('solo por habitante', 'only per person') : r.medida === 'total' ? t('solo en total', 'total only') : t('en total y por habitante', 'total and per person')}`;
  const porTx = new Map(), tramo = (r) => (r.y0 === r.y1 ? `${r.y0}` : `${r.y0}-${r.y1}`);
  ind.forEach((r) => { const k = [r.k, r.es, queInd(r)].join('|'); if (!porTx.has(k)) porTx.set(k, { ...r, anios: [] }); porTx.get(k).anios.push(tramo(r)); });
  const juntas = [...porTx.values()];
  return `${secH('g6', 4, t('Avisos sobre las cifras', 'Warnings about the figures'))}
    <p>${t(`Algunas cifras llevan un aviso porque la base sabe que están mal o que son poco fiables. Se publican tal como la base las da y el aviso va al lado: una marca negra con «!», una franja negra en los años de la gráfica y el texto en una caja debajo. Aquí están las listas enteras, también lo que no se ve en ninguna gráfica (fronteras de época, lo que no se asigna a ningún país y los barcos). Los textos son los de las bases.`, `Some figures carry a warning because the dataset knows that they are wrong or unreliable. They are published as the dataset gives them, with the warning next to them: a black mark with “!”, a black band over the years in the chart, and the text in a box below. These are the full lists, including what no chart shows (borders of the time, what is assigned to no country, and ships). The texts are the datasets' own.`)}</p>
    ${hab.length ? `<h5 class="sub" id="av-hab">${t('Por habitante antes de 1950', 'Per person before 1950')}</h5>
    <p>${t('Antes de 1950 la población con que se divide en estos países y grupos es poco fiable, o no cubre las mismas fronteras que las emisiones, y la cifra por habitante hereda ese error. La web maneja dos: la que divide ella misma y la que ya llega dividida de la base (las medias del mundo, de las regiones y de los grupos de renta, y la responsabilidad por habitante). Cada una usa su propia población, y la tabla dice con cuál vale cada aviso.', 'Before 1950 the population used for these countries and groups is unreliable, or does not match the borders of the emissions, and the per-person figure inherits that error. The website handles two: the one it divides itself and the one that comes already divided from the dataset (averages for the world, regions and income groups, and per-person responsibility). Each uses its own population, and the table says which one each warning applies to.')}</p>
    <div class="tabla-desliza"><table class="che errores-ene" data-lista="hab"><thead><tr><th>${t('Dónde', 'Where')}</th><th>${t('Aviso', 'Warning')}</th><th>${t('Años', 'Years')}</th><th>${t('Qué cifra por habitante', 'Which per-person figure')}</th></tr></thead><tbody>
    ${hab.map((r) => `<tr data-clave="${esc(r.k)}" data-de="${r.de}"><td>${esc(EN ? r.nom[1] : r.nom[0])}</td><td>${esc(EN ? r.en : r.es)}</td><td class="n">${r.y0}-${r.y1}</td><td>${r.vars.length === 4 ? t('todas', 'all') : r.vars.map((v) => VAR_N[v] || v).join(', ')}: ${esc(que[r.de])}</td></tr>`).join('')}
    </tbody></table></div>` : ''}
    ${ind.length ? `<h5 class="sub" id="av-ind">${t('Por partes y por tramos de años', 'By part and by period')}</h5>
    <p>${t('La mayoría son de antes de 1950. Vienen de cuatro sitios: países cuya cifra no corresponde a sus fronteras de hoy (la India y sus vecinos, Alemania, Polonia y Francia), países que salieron de un imperio y reciben una parte aproximada de lo que emitió, las repúblicas de la antigua Yugoslavia, cuya energía de 1947 a 1990 se repartió entre ellas con proporciones de 1991 y 1992, y fallos sueltos de una fuente. Cada aviso vale para lo que dice la última columna. En la India de antes de 1948 el error por habitante no es el mismo en cada parte del CO2, así que cada una lleva el suyo y el del total no se les aplica. El de Andorra es de la responsabilidad histórica, y solo de los métodos que estiman los años sin cifra.', 'Most are from before 1950. They come from four causes: countries whose figure does not match their present borders (India and its neighbours, Germany, Poland and France), countries that emerged from an empire and receive an approximate share of its emissions, the republics of the former Yugoslavia, whose energy from 1947 to 1990 was divided among them using 1991 and 1992 shares, and isolated faults in a source. Each warning applies to what the last column says. In India before 1948 the per-person error is not the same for each part of CO2, so each part has its own warning and the one for the total is not applied to them. The one for Andorra is about historical responsibility, and only the methods that estimate the years without a figure.')}</p>
    <div class="tabla-desliza alto"><table class="che errores-ene" data-lista="ind"><thead><tr><th>${t('Dónde', 'Where')}</th><th>${t('Aviso', 'Warning')}</th><th>${t('Años', 'Years')}</th><th>${t('Qué cifra', 'Which figure')}</th></tr></thead><tbody>
    ${juntas.map((r) => `<tr><td>${esc(EN ? r.nom[1] : r.nom[0])}</td><td>${esc(EN ? r.en : r.es)}</td><td class="n tramos">${r.anios.map((a) => `<span>${a}</span>`).join(', ')}</td><td>${esc(queInd(r))}</td></tr>`).join('')}
    </tbody></table></div>` : ''}
    ${M.length ? `<h5 class="sub" id="av-emi">${t('Emisiones', 'Emissions')}</h5>
    <p>${t(`${M.length} errores conocidos de la base de emisiones, versión ${ver(errM.version)}. Lo que se calcula con esas cifras (el CO2 equivalente, los acumulados, la responsabilidad) lleva el mismo aviso. El CO2 de lo extraído sale de la producción de energía y lleva los de la energía.`, `${M.length} known errors in the emissions dataset, version ${ver(errM.version)}. What is computed from those figures (CO2 equivalent, cumulative sums, responsibility) carries the same warning. Extraction-based CO2 comes from energy production and carries the energy warnings.`)}</p>
    <div data-lista="emi">${tablaErrores(M)}</div>` : ''}
    ${E.length ? `<h5 class="sub" id="av-ene">${t('Energía', 'Energy')}</h5>
    <p>${t(`${E.length} errores conocidos de la base de energía, versión ${ver(errE.version)}.`, `${E.length} known errors in the energy dataset, version ${ver(errE.version)}.`)}${errE.fe_de_erratas ? ` ${t('Los textos ya recogen la fe de erratas de la nota de esa versión.', 'The texts already include the corrections to that version\'s note.')}` : ''}</p>
    <div data-lista="ene">${tablaErrores(E)}</div>` : ''}`;
}

function seccionClases() {
  const M = C.clases_mundo, EJ = C.clases_ejemplos || {};
  const ks = ['observado', 'repartido', 'empalmado', 'estimado', 'modelo', 'cero', 'sin'];
  const ejemplo = (k) => {
    const e = EJ[k];
    if (!e) return '—';
    const f = { c: k, e: e.e, pf: e.pf, cu: e.cu };
    const det = [detalleEstado(f), parteFuente(f), e.s ? etiquetaFuente(e.s) : ''].filter(Boolean).join('; ');
    return `<a href="${esc(e.url)}">${esc(nombrePais(e.iso))}, ${esc(t(e.es, e.en))}, ${e.y}</a>: <b class="mono">${fmt(e.v)}</b> ${esc(e.u)}${det ? `<br><small class="nota">${esc(det)}</small>` : ''}`;
  };
  const bloque = (b, tit, cant) => (!b?.length ? '' : `<div class="cl-mundo"><h5 class="sub">${tit}</h5>
    ${b.map((p) => `<div class="cl-per"><b>${p.y0}-${p.y1}</b><div>${barraClases(p.cantidad, { rotulo: cant })}${barraClases(p.casillas, { rotulo: t(`en número de cifras (${fmt(p.n, 0)})`, `in number of figures (${fmt(p.n, 0)})`) })}</div></div>`).join('')}</div>`);
  return `${secH('g0', 1, t('Qué es observado, qué es ajustado y qué es estimado', 'What is observed, what is adjusted and what is estimated'))}
    <p>${t('Cada cifra de energía y de emisiones lleva una clase, con el mismo nombre y el mismo color en todo el visor. Manda la energía de la que sale la cifra: si la da una fuente, la emisión que se calcula con ella también es observada. Cuando una cifra mezcla una parte de fuente y otra que no, la clase es la de la mitad que más pesa y al lado va el porcentaje de fuente.', 'Every energy and emissions figure carries a class, with the same name and colour across the viewer. What counts is the energy behind the figure: if a source gives it, the emission computed from it is observed too. When a figure mixes a part from sources and a part that is not, its class is that of the larger half, and the percentage from sources is shown next to it.')}</p>
    <div class="tabla-desliza"><table class="che estados clases"><thead><tr><th>${t('Clase', 'Class')}</th><th>${t('Qué quiere decir', 'What it means')}</th><th>${t('Un ejemplo', 'An example')}</th></tr></thead><tbody>
    ${ks.map((k) => `<tr><td>${chipClase(k)}<b>${esc(nombreClase(k))}</b></td><td>${esc(textoClase(k))}</td><td>${ejemplo(k)}</td></tr>`).join('')}
    </tbody></table></div>
    ${M ? `<figure class="grafica"><p class="g-titulo">${t('El mundo por periodos', 'The world by period')}</p>
      <p class="g-sub">${t('Siempre dos porcentajes, porque uno solo engaña: los países con más cantidad son los que tienen mejores fuentes, y lo estimado pesa poco en toneladas y mucho en número de cifras.', 'Always two percentages, because one alone misleads: the countries with the largest amounts have the best sources, so estimates weigh little in tonnes and a lot in number of figures.')}</p>
      ${leyendaClases(ks.filter((k) => [...(M.energia || []), ...(M.co2 || [])].some((p) => p.cantidad[k] > 0 || p.casillas[k] > 0)))}
      <div class="dos-col">${bloque(M.energia, t('Energía fósil (consumo aparente)', 'Fossil energy (apparent consumption)'), t('en energía', 'in energy'))}${bloque(M.co2, t('CO2 fósil y cemento', 'Fossil CO2 and cement'), t('en toneladas', 'in tonnes'))}</div></figure>` : ''}
    <p>${t('Dos casos cuentan como observados aunque la cifra no venga impresa tal cual. Cuando un país de hoy recibe el 95 % o más del total de un territorio de entonces, no se considera un reparto: la nota de la cifra dice qué porcentaje del total es. Y cuando hay consumo y producción publicados pero no comercio, el comercio que falta sale de restar una cifra de la otra.', 'Two cases count as observed even though the figure is not printed as such. When a country of today receives 95 % or more of the total of a territory of the time, this is not treated as apportioning: the note on the figure says what percentage of the total it is. And when there are published figures for consumption and production but not for trade, the missing trade comes from subtracting one from the other.')}</p>
    <p class="nota">${t('Estas clases sirven para contar y explicar; no cambian ninguna cifra. Las bases llevan además una medida de cobertura más estricta, en la que una cifra repartida entre países, o movida más de un 5 %, cuenta como estimada: son dos medidas distintas y aquí siempre se usa la primera.', 'These classes are for counting and explaining; they change no figure. The datasets also keep a stricter coverage measure, in which a figure split among countries, or moved by more than 5 %, counts as estimated: they are two different measures, and this page always uses the first.')}</p>`;
}

async function parteGeneral(cont) {
  const ORDEN0 = ['obs', 'obs_esp', 'obs_reesc', 'pub', 'der', 'cuota', 'tot_est', 'pub_est', 'relleno', 'conv', 'reparto', 'est', 'cero_pub', 'cero_regla', 'sin'];
  const ORDEN = [...ORDEN0.filter((k) => C.estados[k]), ...Object.keys(C.estados).filter((k) => !ORDEN0.includes(k))];
  const kE = (e) => C.estados[e]?.clase;
  const trazo = (e) => (e === 'cero_regla' ? [1.2, '2 2'] : TRAZO_CLASE[kE(e)] || TRAZO_CLASE.observado);
  const muestra = (e) => (e === 'sin'
    ? `<svg width="44" height="10" aria-hidden="true"><line x1="0" y1="5" x2="12" y2="5" stroke="${COL.tinta}" stroke-width="2"/><line x1="32" y1="5" x2="44" y2="5" stroke="${COL.tinta}" stroke-width="2"/></svg>`
    : `<svg width="44" height="10" aria-hidden="true"><line x1="0" y1="5" x2="44" y2="5" stroke="${e.startsWith('cero') ? '#a9a397' : COLOR_CLASE[kE(e)] || COL.gris}" stroke-width="${trazo(e)[0]}" stroke-dasharray="${trazo(e)[1] || ''}"/></svg>`);
  const uds = (C.unidades_impresas_fosiles || []).slice(0, 10);
  const totU = d3.sum(C.unidades_impresas_fosiles || [], (u) => u.celdas);
  const maxU = d3.max(uds, (u) => u.celdas) || 1;
  const rotulo = (u) => {
    if (/^\(?sin unidad en la fila\)?$/i.test(u)) return `<i>${t('sin unidad impresa en la fila', 'no unit printed on the row')}</i>`;
    if (/unidad no explicitada/i.test(u)) return `<i>${t('unidad no indicada en el apéndice de la fuente', 'unit not stated in the source appendix')}</i>`;
    const her = u.match(/^(.*?)\s*\(heredada de la tabla madre\)$/i);
    return her ? `«${esc(her[1])}» <i>${t('(rótulo del encabezado del cuadro)', '(label from the table heading)')}</i>` : `«${esc(u)}»`;
  };
  const cmpF = mundo.comparaciones?.co2_fosil || {}, cmpG = mundo.comparaciones?.ch4_ganado || {};
  const aniosF = Object.keys(cmpF).map(Number).filter((y) => y < 1950 && cmpF[y][2] >= 5).sort((a, b) => a - b);
  const aniosG = Object.keys(cmpG).map(Number).filter((y) => cmpG[y][2] >= 5).sort((a, b) => a - b);
  const verFos = String(C.errores_conocidos_ene?.version || C.entradas?.fosiles_fronteras_actuales?.version || '').replace(/^v/, '').split(/[ ,]/)[0];
  const errE = C.errores_conocidos_ene?.lista || [];
  const secs = [['g0', t('Observado, ajustado o estimado', 'Observed, adjusted or estimated')], ['g1', t('Leer una cifra', 'Reading a figure')], ['g2', t('Unidades', 'Units')], ...(errE.length ? [['g6', t('Avisos', 'Warnings')]] : []), ['g3', t('El mundo frente a las bases de referencia', 'The world against the reference datasets')], ['g5', t('Frente a los historiadores', 'Against the historians')], ['g4', t('Responsabilidad histórica', 'Historical responsibility')]];
  const docsEhp = await Promise.all([...DETALLE_PAISES].map((iso) => cargar(`wiki/detalle/${iso}.json`).then((d) => [iso, d]).catch(() => [iso, null])));
  const detEhp = docsEhp.flatMap(([iso, d]) => (d?.comparacion_ehp?.periodos || []).filter((r) => r.n_anios > 0 && r.razon_mediana != null).map((r) => ({ ...r, iso })));
  const noIndep = docsEhp.filter(([, d]) => (d?.bloques_es || []).some((b) => /no son independientes/.test(b.contenido_es || ''))).map(([iso]) => nombrePais(iso));
  const mdMundo = await fetch(`data/che/wiki/fichas/WLD.${EN ? 'en' : 'es'}.md`).then((r) => (r.ok ? r.text() : null)).catch(() => null);
  const wldMD = mdMundo ? limpiaFicha(mdMundo) : null;
  const doble = wldMD ? resumenDoble(wldMD) : null;
  const tituloMundo = (wldMD?.match(/^#\s+(.+)$/m) || [])[1] || t('Ficha del mundo', 'World sheet');
  cont.innerHTML = `${cabParte(t('general: lo que vale para todos los países', 'general: what applies to every country'), t(`Una regla gobierna todo el proyecto: cada cifra dice de dónde sale. Si se leyó en una fuente, se dice en cuál; si se estimó, con qué método; si no hay dato, queda un hueco, nunca un cero inventado. La energía fósil sale de la base de combustibles fósiles históricos del proyecto (versión ${verFos}), con ${fmt(CIF.fuentes, 0)} fuentes y ${fmt(CIF.celdas_fuente_fosiles, 0)} cifras de fuente, todas en petajulios de poder calorífico inferior.`, `One rule governs the whole project: every figure says where it comes from. If it was read in a source, the source is named; if it was estimated, the method is given; if there is no figure, a gap is left, never an invented zero. Fossil energy comes from the project's historical fossil fuels dataset (version ${verFos}), with ${fmt(CIF.fuentes, 0)} sources and ${fmt(CIF.celdas_fuente_fosiles, 0)} source figures, all in petajoules of net calorific value.`), secs)}
    ${seccionClases()}
    ${secH('g1', 2, t('El detalle: cómo se hizo cada cifra', 'In detail: how each figure was made'))}
    <div class="tabla-desliza"><table class="che estados"><thead><tr><th>${t('Etiqueta', 'Label')}</th><th>${t('Dibujo', 'Drawing')}</th><th>${t('Qué quiere decir', 'What it means')}</th></tr></thead><tbody>
    ${ORDEN.map((k) => `<tr><td>${k === 'est' ? '<span class="chip" style="background:linear-gradient(135deg,' + COLOR_CLASE.observado + ' 50%,' + COLOR_CLASE.estimado + ' 50%)"></span>' : chipClase(kE(k), k)}<b>${esc(etiquetaEstado(k))}</b></td><td>${k === 'est' ? `<small class="nota">${t('el de su clase', 'that of its class')}</small>` : muestra(k)}</td><td>${esc(t(C.estados[k].x, C.estados[k].xn))}</td></tr>`).join('')}
    </tbody></table></div>
    <p>${t('«Observado» no es «medido»: es la cifra trasladada sin cambios desde la fuente que se cita, después de pasarla a la unidad común. Hay dos ceros que nunca se mezclan: el que imprime la fuente y el que sale de una regla documentada. Lo que otra base reconstruye con su propio método sale punteado y nunca se presenta como cifra de CHE.', '"Observed" is not "measured": it is the figure carried unchanged from the cited source, after conversion to the common unit. There are two zeros that are never mixed: the one printed by the source and the one that comes from a documented rule. What another dataset reconstructs with its own method is drawn dotted and never presented as a CHE figure.')}</p>
    <p>${t('En algunos años la base usa una cifra de la Agencia Internacional de la Energía, que no permite publicarla. En esta web, esa casilla lleva la cifra de otra fuente o se queda vacía, y se dice al lado. En la comparación de fuentes, del Energy Institute, de World Mining Data y de Mohr y colaboradores (2015), cuya licencia está por aclarar, solo salen los años en que la serie del país los usa; de la Agencia, de la energía de Our World in Data y de seis fuentes históricas con la licencia sin comprobar no sale ninguna línea. Las demás se dibujan enteras, pasadas a petajulios y sin descarga, también las que no permiten redistribuir sus datos (entre ellas Mitchell, UN Comtrade y el British Geological Survey desde 1975).', 'In some years the dataset uses a figure from the International Energy Agency, which does not allow it to be published. On this website, that cell carries the figure of another source or is left empty, and a note next to it says so. In the comparison of sources, only the years used by the country series are shown for the Energy Institute, World Mining Data and Mohr et al. (2015), whose licence is still unclear; no line is shown for the Agency, for the energy data of Our World in Data or for six historical sources whose licence is unchecked. The others are drawn in full, converted to petajoules and with no download, including those that do not allow their data to be redistributed (among them Mitchell, UN Comtrade and the British Geological Survey from 1975 on).')}</p>
    ${secH('g2', 3, t('De la unidad impresa al petajulio', 'From the printed unit to the petajoule'))}
    <p>${t(`Las fuentes imprimen toneladas métricas o largas, barriles, pies cúbicos, galones, toneladas equivalentes de carbón, miles de billones de BTU o terajulios: hay ${fmt(CIF.unidades_impresas_distintas, 0)} rótulos de unidad distintos. La cantidad física se multiplica por el poder calorífico que da la propia fuente o, si no lo da, por el de las Naciones Unidas de ese combustible, país y año (el del año más cercano si falta); el gas en volumen, por el factor de la EIA o el del Energy Institute (40 MJ/m³). Después, todo se pasa a poder calorífico inferior: por ejemplo, el gas medido en volumen se multiplica por 0,90 y el carbón y el petróleo de la EIA por 0,95. Para el carbón anterior a 1950, cada país recibe el poder calorífico de la ONU de su año más cercano, también para el que importa; 29,3 GJ por tonelada queda como prueba de sensibilidad. Las cifras del Imperial Institute y sus sucesores (hoy, el British Geological Survey) de 1913 a 1969 se leyeron de los anuarios con dos lectores automáticos. En una comprobación a ciegas de 2.515 casillas frente a la página no apareció ningún error; en dos no se pudo decidir (límite superior del intervalo del 95 %: 0,4 %).`, `Sources print metric or long tons, barrels, cubic feet, gallons, tonnes of coal equivalent, quadrillion BTU or terajoules: there are ${fmt(CIF.unidades_impresas_distintas, 0)} distinct unit labels. The physical quantity is multiplied by the source's own calorific value or, if it gives none, by the United Nations value for that fuel, country and year (the nearest year when missing); gas by volume, by the EIA factor or that of the Energy Institute (40 MJ/m³). Everything is then moved to net calorific value: for example, gas measured by volume is multiplied by 0.90 and EIA coal and oil by 0.95. For coal before 1950, each country receives the UN calorific value of its nearest year, also for the coal it imports; 29.3 GJ per tonne remains as a sensitivity test. The figures for 1913 to 1969 of the Imperial Institute and its successors (today, the British Geological Survey) were read from the yearbooks by two automatic readers. A blind check of 2,515 cells against the printed page found no errors; two could not be decided (upper limit of the 95% interval: 0.4%).`)}</p>
    <figure class="grafica"><p class="g-titulo">${t('Las diez unidades impresas más frecuentes', 'The ten most frequent printed units')}</p><p class="g-sub">${t(`Cifras de fuente según la unidad impresa, tal cual (de ${fmt(totU, 0)} en las 60 más frecuentes).`, `Source figures by printed unit, as printed (of ${fmt(totU, 0)} in the 60 most frequent).`)}</p>
      <div class="barras-h">${uds.map((u) => `<div class="bh"><div class="bh-l"><span class="mono">${rotulo(u.unidad)}</span><small>${esc([...new Set(u.fuentes.filter(([f]) => WF[f] || (C.fuentes[f] && !pareceId(C.fuentes[f].corta))).map(([f]) => etiquetaFuente(f)))].join(' · ') || t('fuente por documentar', 'source to be documented'))}</small></div><div class="bh-b"><i style="width:${((100 * u.celdas) / maxU).toFixed(2)}%;background-color:${COL.azul}"></i></div><div class="bh-n">${fmt(u.celdas, 0)}<small>${pc(u.celdas, totU)}</small></div></div>`).join('')}</div></figure>
    ${errE.length ? seccionAvisos(C.errores_conocidos_ene, C.errores_conocidos_emi, C.avisos_por_habitante || [], C.avisos_india_partes || []) : ''}
    ${secH('g3', 4 + (errE.length ? 1 : 0), t('El mundo frente a las bases de referencia', 'The world against the reference datasets'))}
    <div class="dos-col">
      ${figura({ id: 'g-mco2', titulo: t('CO2 fósil antes de 1950: CHE y el GCP', 'Fossil CO2 before 1950: CHE and GCP'), sub: t('Suma de los países con cifra en las dos bases ese año (al menos cinco). Mt CO2.', 'Sum of countries with a figure in both datasets that year (at least five). Mt CO2.') })}
      ${figura({ id: 'g-mch4', titulo: t('CH4 del ganado: CHE y PRIMAP-hist', 'Livestock CH4: CHE and PRIMAP-hist'), sub: t(`Suma de los países con cifra nueva de CHE, ${aniosG[0]}-${aniosG[aniosG.length - 1]}. Antes de 1850, CHE sigue la forma de PRIMAP-hist. Mt CH4.`, `Sum of countries with a new CHE figure, ${aniosG[0]}-${aniosG[aniosG.length - 1]}. Before 1850, CHE follows the PRIMAP-hist shape. Mt CH4.`) })}
    </div>
    ${doble ? `<div class="caja-hallazgo"><p><b>${esc(doble.titular)}</b></p>
      <p>${esc(doble.cifras)} <a href="#wld-doble" class="a-wld">${t('Lo explica la ficha del mundo, abajo.', 'The world sheet below explains it.')}</a></p></div>` : ''}
    ${wldMD ? `<details class="wiki-pais" id="wld" open><summary>${esc(tituloMundo)}</summary>${fichaHTML(wldMD)}</details>`
    : `<div class="caja-pendiente">${t('La ficha del mundo no está disponible.', 'The world sheet is not available.')}</div>`}
    ${secH('g5', 5 + (errE.length ? 1 : 0), t('CHE frente a las series de los historiadores de la energía', 'CHE against the energy historians\' series'))}
    ${presentaEhp()}
    ${detEhp.length ? `<figure class="grafica"><p class="g-titulo">${t(`Razón mediana CHE ÷ Energy History Project, en ${new Set(detEhp.map((r) => r.iso)).size} países`, `Median ratio CHE ÷ Energy History Project, in ${new Set(detEhp.map((r) => r.iso)).size} countries`)}</p>
      <p class="g-sub">${t('Consumo aparente. Cada punto es un periodo de un país: su razón mediana (1 = iguales; a la izquierda, CHE queda por debajo del proyecto). Escala logarítmica de 0,5 a 2; los puntos fuera se marcan en el borde. Pulse un país para ver su comparación completa.', 'Apparent consumption. Each dot is one period of one country: its median ratio (1 = equal; to the left, CHE is below the project). Logarithmic scale from 0.5 to 2; dots outside are marked on the edge. Click a country to see its full comparison.')}</p>
      <div class="leyenda" id="ley-ehp-gen"></div><div class="ehp-gen" id="g-ehp-gen"></div>
      <figcaption class="g-pie">${t('Solo resúmenes por periodo: las cifras del proyecto se citan y no se redistribuyen.', 'Period summaries only: the project figures are cited and not redistributed.')}${noIndep.length ? ` ${t(`En ${esc(noIndep.join(', '))}, el consumo publicado del proyecto entra en algunas cifras de CHE: allí la comparación no es del todo independiente (la ficha de cada país dice en cuántas).`, `In ${esc(noIndep.join(', '))}, the project's published consumption enters some CHE figures: there the comparison is not fully independent (each country sheet says in how many).`)}` : ''}</figcaption></figure>` : ''}
    ${secH('g4', 6 + (errE.length ? 1 : 0), t('Responsabilidad histórica: muchas medidas', 'Historical responsibility: many measures'))}
    <div id="g-resp"></div>`;
  enlazaIndice(cont);
  const wld = cont.querySelector('#wld');
  wld?.querySelector('details')?.setAttribute('open', '');
  const hDoble = wld && [...wld.querySelectorAll('h5')].find((h) => /^(Correcciones|Corrections)\b/.test(h.textContent));
  if (hDoble) hDoble.id = 'wld-doble';
  cont.querySelector('.a-wld')?.addEventListener('click', (e) => {
    e.preventDefault();
    if (!hDoble) return wld?.scrollIntoView({ block: 'start' });
    wld.open = true;
    hDoble.closest('details').open = true;
    hDoble.scrollIntoView({ block: 'start' });
  });
  if (detEhp.length) grafEhpGeneral(document.getElementById('g-ehp-gen'), document.getElementById('ley-ehp-gen'), detEhp);
  const cmpCapa = (cmp, ys, i) => ys.map((y) => ({ y, v: cmp[y][i], e: i === 0 ? 'est' : 'pub', s: '', m: '' }));
  const dibM = (id, cmp, ys, refLabel, unidad, avisos = []) => {
    const el = document.getElementById(id);
    el.insertAdjacentHTML('beforebegin', leyendaLinea([{ label: 'CHE', color: COL.naranja, dash: '6 3.5', ancho: 2.4 }, { label: refLabel, color: COL.tinta, ancho: 1.4 }]));
    grafSerie(el, { capas: [{ label: 'CHE', color: COL.naranja, filas: cmpCapa(cmp, ys, 0), principal: true }, { label: refLabel, color: COL.tinta, filas: cmpCapa(cmp, ys, 1), ancho: 1.4 }], unidad, alto: 240, avisos });
  };
  dibM('g-mco2', cmpF, aniosF, 'Global Carbon Project', 'Mt CO2', avisosComparacion('co2_fosil', nombrePais));
  dibM('g-mch4', cmpG, aniosG, 'PRIMAP-hist', 'Mt CH4');
  pintaResp(document.getElementById('g-resp'));
}
function pintaResp(cont) {
  const RS = (respM || []).map((m) => {
    const texto = t(m.texto_es, m.texto_en).replace(/\bde el\b/g, 'del');
    return { ...m, texto, label: t(m.label_es, m.label_en) };
  });
  if (!RS.length) return;
  const ALC = [...new Set(RS.map((m) => m.alcance))];
  const HUE = [...new Set(RS.map((m) => m.huecos))];
  const INI = [...new Set(RS.map((m) => m.inicio))].sort();
  const nombreAlc = (a) => { const m = RS.find((x) => x.alcance === a); return m ? m.label.split(' · ')[0].replace(/\s+(desde|from|respecto a|relative to)\s+\d{4}$/i, '') : a; };
  const nombreHue = (h) => RS.find((m) => m.huecos === h)?.label.split(' · ')[1] || h;
  const busca = (a, i, h, ph) => RS.find((m) => m.alcance === a && m.inicio === i && m.huecos === h && m.por_habitante === ph);
  const cols = INI.flatMap((i) => HUE.map((h) => ({ i, h })));
  cont.innerHTML = `<p>${t(`No hay una sola manera de repartir la responsabilidad histórica del cambio climático: depende de qué se suma, desde cuándo, qué se hace con los años sin cifra y si se mira el país entero o a cada habitante. CHE ofrece ${RS.length} medidas; cada una lleva su explicación. Los acumulados los calcula la base de emisiones; esta web solo los lee.`, `There is no single way of sharing out historical responsibility for climate change: it depends on what is added up, from when, what is done with years without a figure and whether one looks at the whole country or at each inhabitant. CHE offers ${RS.length} measures, each with its explanation. The running totals are computed by the emissions base; this site only reads them.`)}</p>
    <div class="caja-pendiente"><b>${t('Por decidir.', 'To be decided.')}</b> ${t(`Para los años sin cifra no hay una regla elegida: se enseñan las ${HUE.length}.`, `No rule has been chosen for years without a figure: all ${HUE.length} are shown.`)}</div>
    <figure class="grafica"><p class="g-sub">${t('Pulse una casilla para leer la explicación completa de esa medida. Rayado: combinación que no existe.', 'Click a cell to read the full explanation of that measure. Hatched: combination that does not exist.')}</p>
    <div class="tabla-desliza"><table class="matriz"><thead><tr><th></th>${INI.map((i) => `<th colspan="${HUE.length}" class="grupo">${t('desde', 'from')} ${i}</th>`).join('')}</tr>
      <tr><th></th>${cols.map((c) => `<th>${esc(nombreHue(c.h))}</th>`).join('')}</tr></thead><tbody>
      ${ALC.map((a) => `<tr><th class="fila">${esc(nombreAlc(a))}</th>${cols.map((c) => {
        const tot = busca(a, c.i, c.h, 'total'), hab = busca(a, c.i, c.h, 'hab');
        if (!tot && !hab) return '<td class="vacia"></td>';
        return `<td>${[[tot, t('total', 'total')], [hab, t('por hab.', 'per cap.')]].map(([m, l]) => (m ? `<button type="button" data-id="${RS.indexOf(m)}">${l}</button>` : '')).join('')}</td>`;
      }).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="m-texto"></div></figure>`;
  const muestraM = (idx) => {
    const m = RS[idx];
    cont.querySelectorAll('.matriz button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === String(idx)));
    cont.querySelector('.m-texto').innerHTML = `<h4>${esc(m.label)}</h4><p class="nota">${t('Unidad', 'Unit')}: ${esc(m.unidad || '—')}</p><p>${esc(m.texto)}</p>`;
  };
  cont.querySelector('.matriz').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) muestraM(+b.dataset.id); });
  muestraM(0);
}

await pintaFicha();
const ancla = ANCLA0 ? document.getElementById(ANCLA0) : null;
if (ancla && document.getElementById('ficha').contains(ancla)) ancla.scrollIntoView({ block: 'start' });
else if (Q.get('pais')) document.getElementById('ficha').scrollIntoView({ block: 'start' });
window.__che = { listo: true };
