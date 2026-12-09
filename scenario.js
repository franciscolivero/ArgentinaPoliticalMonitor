/* Argentina 2027 monitor: "Build your 2027 scenario".
   Runs a port of the Simulation model (forecast_sim.py) in the browser, plus the Blend model
   (forecast_ar.py) as a second opinion. Every default comes from forecast_sim.json, forecast_ar.json
   and forecast_latam_model.json at load time, so the page follows the daily updates.
   All user-facing text is in STRS below, in Spanish and English; window.LANG (set by i18n.js) picks
   one, English if it is missing. {name} marks a value filled in at run time. */

var STRS = {};
STRS.en = {
  byline: 'Political monitor by Francisco M. Olivero',
  railSubscribe: 'Weekly newsletter',
  railSubscribeNote: 'A weekly update of the monitor in your inbox, free.',
  navRace: 'The race',
  navBack: '← Back to the monitor',
  navForecast: 'Forecast 2027',
  navScenario: 'Build your scenario',
  navHow: 'How this works',
  navForecastPage: 'Explore the model',
  navPollsters: 'Pollster ratings',
  railFoot: 'Official forecast updated',
  h1: 'Build your 2027 scenario',
  stand: 'Change the polls, confidence in the government and the Peronist nominee, and see what the monitor’s forecast model says about <b>Milei’s chance of winning</b>. Then share your take.',

  presets: {
    official: 'Official forecast today',
    econUp: 'Economy improves',
    econDown: 'Economy worsens',
    oppUnites: 'Opposition unites',
    rightUnites: 'LLA and PRO together',
    massa: 'Massa is the nominee'
  },
  presetNotes: {
    official: 'All inputs as they stand in today’s official forecast.',
    econUp: 'Confidence in the government (ICG) +0.4, approval +5, Milei 2 points better in the polls (runoff margin +4, LLA +2, Peronismo −2).',
    econDown: 'Confidence in the government (ICG) −0.4, approval −5, Milei 2 points worse in the polls (runoff margin −4, LLA −2, Peronismo +2).',
    oppUnites: 'Half of the first-round vote for parties other than LLA, Peronismo and PRO ({x} points) goes to the Peronist candidate. The runoff is unchanged: the model already assumes the anti-Milei vote gathers there.',
    rightUnites: 'LLA and PRO run on one ticket: PRO’s {x}% is added to LLA in the first round, as in the model’s “joint ticket” scenario.',
    massa: 'Sergio Massa, not Kicillof, is the Peronist candidate.'
  },

  groupRunoff: 'The runoff',
  groupFirst: 'The first round',
  groupFund: 'The economy',
  groupBlend: 'Second model (Blend) only',

  ctl: {
    m: { label: 'Runoff: Milei’s margin over Kicillof',
         hint: 'Milei <b>{a}%</b> – Kicillof <b>{b}%</b> of the two-way vote. Official poll average: {off}.' },
    opp: { label: 'Peronist nominee',
           hint: 'The official model does not know who it will be: Kicillof 60% of the time, otherwise another Peronist. Against Massa, same-sample polls put Milei {nom} points better in two-way share.',
           options: { mix: 'Undecided (model)', kicillof: 'Kicillof', massa: 'Massa' } },
    lla: { label: 'First round: La Libertad Avanza',
           hint: 'Share of the decided vote. Official poll average: {off}.' },
    pj: { label: 'First round: Peronismo',
          hint: 'Share of the decided vote. Official poll average: {off}.' },
    pro: { label: 'LLA and PRO on one ticket',
           hint: 'Adds PRO’s {x}% to LLA in the first round. The runoff is unchanged: PRO voters already back Milei there.',
           options: { '0': 'Separate', '1': 'One ticket' } },
    icg: { label: 'Confidence in the government (ICG, Di Tella)',
           hint: 'Scale 0–5. Official: {off}. Since 2005 the governing party’s vote has tracked it: each +0.1 adds about {per} points to LLA’s expected share, which the model blends with the polls.' },
    appr: { label: 'Milei’s approval',
            hint: 'Approval average. Official: {off}. Moves only the Blend model, through its Latin American approval model.' },
    pm: { label: 'Polymarket price for Milei',
          hint: 'Official: {off}. Moves only the Blend model, where the market has a fixed 20% weight.' }
  },

  resultLabel: 'Chance that Milei wins in your scenario',
  deltaSame: 'same as official',
  deltaUp: '+{d} {u} vs official',
  deltaDown: '−{d} {u} vs official',
  pt: 'pt',
  pts: 'pts',
  official: 'Official forecast: <b>{p}%</b> (Simulation model, {date}).',
  paths: 'Wins in the first round <b>{a}%</b> · runoff held <b>{b}%</b> · wins the runoff if held <b>{c}%</b>',
  blend: 'The monitor’s second model (Blend) in your scenario: <b>{p}%</b> (official {o}%).',
  blendMissing: '',
  chartRows: ['Official', 'Your scenario'],
  chartSegs: ['Milei wins 1st round', 'Milei wins runoff', 'Milei loses runoff', 'Milei loses 1st round'],

  share: 'Share my scenario',
  image: 'Download image',
  imageWorking: 'Drawing…',
  shareLead: 'Share:',
  copy: 'Copy link',
  copied: 'Link copied',
  copyPrompt: 'Copy this link:',
  shareText: 'In my scenario Milei has a {p}% chance of winning in 2027 (official forecast: {o}%). Build yours:',
  shareTitle: 'My 2027 scenario',

  ctaTitle: 'Get the official forecast every week',
  ctaText: 'The forecast, the new polls and what moved, in one short email from La Gente Pide. Free.',
  ctaButton: 'Subscribe to La Gente Pide',

  mbarLabel: 'Milei',
  mbarShare: 'Share',

  card: {
    kicker: 'MY 2027 SCENARIO',
    title: 'Chance that Milei wins the 2027 election',
    official: 'Official forecast: {o}%  ·  {d}',
    rows: { m: 'Runoff margin vs Kicillof', opp: 'Peronist nominee', lla: 'First round, LLA', pj: 'First round, Peronismo',
            pro: 'LLA + PRO ticket', icg: 'Confidence index (ICG)', appr: 'Approval (Blend model)', pm: 'Polymarket (Blend model)' },
    url: 'franciscolivero.github.io/ArgentinaPoliticalMonitor/scenario',
    newsletter: 'Newsletter: ',
    newsletterName: 'La Gente Pide',
    filename: 'my-2027-scenario.png'
  },

  how: '<h2>How this works</h2>' +
    '<p>This page runs the monitor’s <b>Simulation model</b>, the headline forecast on the <a href="index.html#forecast">main page</a>, in your browser. Each time you move an input it replays <b>{n}</b> simulated elections under Argentina’s rules: a candidate wins outright with 45% of the valid vote, or with 40% and a 10-point lead; otherwise the top two meet in a runoff.</p>' +
    '<ul>' +
    '<li><b>Polls.</b> The starting values are the official poll averages as of {date} (house effects removed, weighted by pollster rating and recency). Here you replace them with your own.</li>' +
    '<li><b>Confidence in the government.</b> Across the eleven national elections of 2005–2025, the governing party’s vote tracks the Di Tella ICG: LLA’s expected share = {a} + {b} × ICG. That expectation is blended with the first-round polls by precision (today the polls weigh {w}%), and the shift carries into the runoff.</li>' +
    '<li><b>Uncertainty.</b> The same error sizes as the official model, with {days} days to go: first-round margin ±{sdm} points and runoff ±{sdr} points (one standard deviation, fat-tailed Student t), correlated 0.6 between rounds.</li>' +
    '<li><b>The nominee.</b> By default Kicillof is the Peronist candidate in 60% of simulations. Against Massa, Milei’s runoff share is the Kicillof figure plus {nom} points, with ±{nomsd} points of extra uncertainty ({npairs} polls asked both matchups).</li>' +
    '<li><b>The Blend model</b> (second number) averages, on the log-odds scale, the runoff polls, a Latin American model of approval and re-election, and Polymarket. Approval moves it little today: few past elections look like Milei’s, so that piece gets a small weight.</li>' +
    '</ul>' +
    '<p><b>How faithful is it?</b> With today’s inputs this port gives <b>{raw}%</b> against the published <b>{off}%</b> (Blend: {braw}% against {boff}%). The gap is simulation noise and the rounding of inputs in the published files. The page closes it by shifting every result by the same small amount on the log-odds scale, so the default matches the official number exactly.</p>' +
    '<p><b>What it leaves out.</b> The time to the election stays at today’s {days} days; you set poll averages directly rather than adding polls; parties other than LLA and Peronismo never reach the runoff, as in the official model; the Blend model ignores the nominee choice. The presets are illustrations, not forecasts: their exact changes are listed when you pick one.</p>',

  sourcesTitle: 'Source',
  sources: [
    'The model and its inputs: <code>forecast_sim.py</code> and <code>forecast_ar.py</code>, with the daily outputs <code>forecast_sim.json</code>, <code>forecast_ar.json</code> and <code>forecast_latam_model.json</code>. The method is described in full on the <a href="index.html#sources">main page</a>.',
    'Polls: EncuestAR aggregator and press releases of national pollsters. ICG: Universidad Torcuato Di Tella. Market: Polymarket.'
  ],
  loadError: 'The forecast files could not be loaded. Reload the page to try again.'
};

STRS.es = {
  byline: 'Monitor político de Francisco M. Olivero',
  railSubscribe: 'Newsletter semanal',
  railSubscribeNote: 'Una actualización semanal del monitor en tu correo, gratis.',
  navRace: 'La carrera',
  navBack: '← Volver al monitor',
  navForecast: 'Pronóstico 2027',
  navScenario: 'Armá tu escenario',
  navHow: 'Cómo funciona',
  navForecastPage: 'Explorá el modelo',
  navPollsters: 'Ranking de encuestadoras',
  railFoot: 'Pronóstico oficial actualizado el',
  h1: 'Armá tu escenario 2027',
  stand: 'Cambiá las encuestas, la confianza en el gobierno y el candidato peronista, y mirá qué dice el modelo de pronóstico del monitor sobre <b>la chance de que gane Milei</b>. Después, compartí tu escenario.',

  presets: {
    official: 'Pronóstico oficial de hoy',
    econUp: 'Mejora la economía',
    econDown: 'Empeora la economía',
    oppUnites: 'Se une la oposición',
    rightUnites: 'LLA y PRO juntos',
    massa: 'Massa es el candidato'
  },
  presetNotes: {
    official: 'Todos los valores tal como están en el pronóstico oficial de hoy.',
    econUp: 'Confianza en el gobierno (ICG) +0,4, aprobación +5, Milei 2 puntos mejor en las encuestas (margen en el balotaje +4, LLA +2, peronismo −2).',
    econDown: 'Confianza en el gobierno (ICG) −0,4, aprobación −5, Milei 2 puntos peor en las encuestas (margen en el balotaje −4, LLA −2, peronismo +2).',
    oppUnites: 'La mitad del voto de primera vuelta de los partidos que no son LLA, peronismo ni PRO ({x} puntos) va al candidato peronista. El balotaje no cambia: el modelo ya supone que el voto anti-Milei se concentra ahí.',
    rightUnites: 'LLA y PRO van en una misma boleta: el {x}% del PRO se suma a LLA en la primera vuelta, como en el escenario de “boleta conjunta” del modelo.',
    massa: 'El candidato peronista es Sergio Massa, no Kicillof.'
  },

  groupRunoff: 'El balotaje',
  groupFirst: 'La primera vuelta',
  groupFund: 'La economía',
  groupBlend: 'Solo el segundo modelo (combinado)',

  ctl: {
    m: { label: 'Balotaje: ventaja de Milei sobre Kicillof',
         hint: 'Milei <b>{a}%</b> – Kicillof <b>{b}%</b> del voto entre los dos. Promedio oficial de encuestas: {off}.' },
    opp: { label: 'Candidato peronista',
           hint: 'El modelo oficial no sabe quién será: Kicillof en el 60% de los casos; si no, otro peronista. Contra Massa, las encuestas que midieron los dos cruces con la misma muestra ponen a Milei {nom} puntos mejor en el voto entre dos.',
           options: { mix: 'Indefinido (modelo)', kicillof: 'Kicillof', massa: 'Massa' } },
    lla: { label: 'Primera vuelta: La Libertad Avanza',
           hint: 'Porcentaje del voto decidido. Promedio oficial de encuestas: {off}.' },
    pj: { label: 'Primera vuelta: peronismo',
          hint: 'Porcentaje del voto decidido. Promedio oficial de encuestas: {off}.' },
    pro: { label: 'LLA y PRO en una misma boleta',
           hint: 'Suma el {x}% del PRO a LLA en la primera vuelta. El balotaje no cambia: los votantes del PRO ya apoyan a Milei ahí.',
           options: { '0': 'Por separado', '1': 'Boleta conjunta' } },
    icg: { label: 'Confianza en el gobierno (ICG, Di Tella)',
           hint: 'Escala de 0 a 5. Oficial: {off}. Desde 2005, el voto del oficialismo acompaña al índice: cada +0,1 suma unos {per} puntos al voto esperado de LLA, que el modelo combina con las encuestas.' },
    appr: { label: 'Aprobación de Milei',
            hint: 'Promedio de aprobación. Oficial: {off}. Solo mueve el modelo combinado, a través de su modelo latinoamericano de aprobación y reelección.' },
    pm: { label: 'Precio de Milei en Polymarket',
          hint: 'Oficial: {off}. Solo mueve el modelo combinado, donde el mercado tiene un peso fijo del 20%.' }
  },

  resultLabel: 'Chance de que gane Milei en tu escenario',
  deltaSame: 'igual que el oficial',
  deltaUp: '+{d} {u} vs. el oficial',
  deltaDown: '−{d} {u} vs. el oficial',
  pt: 'punto',
  pts: 'puntos',
  official: 'Pronóstico oficial: <b>{p}%</b> (modelo de simulación, {date}).',
  paths: 'Gana en primera vuelta <b>{a}%</b> · hay balotaje <b>{b}%</b> · gana el balotaje, si lo hay, <b>{c}%</b>',
  blend: 'El segundo modelo del monitor (combinado) en tu escenario: <b>{p}%</b> (oficial: {o}%).',
  blendMissing: '',
  chartRows: ['Oficial', 'Tu escenario'],
  chartSegs: ['Milei gana en 1.ª vuelta', 'Milei gana el balotaje', 'Milei pierde el balotaje', 'Milei pierde en 1.ª vuelta'],

  share: 'Compartir mi escenario',
  image: 'Descargar imagen',
  imageWorking: 'Dibujando…',
  shareLead: 'Compartir:',
  copy: 'Copiar enlace',
  copied: 'Enlace copiado',
  copyPrompt: 'Copiá este enlace:',
  shareText: 'En mi escenario, Milei tiene un {p}% de chances de ganar en 2027 (pronóstico oficial: {o}%). Armá el tuyo:',
  shareTitle: 'Mi escenario 2027',

  ctaTitle: 'Recibí el pronóstico oficial cada semana',
  ctaText: 'El pronóstico, las encuestas nuevas y qué se movió, en un correo breve de La Gente Pide. Gratis.',
  ctaButton: 'Suscribite a La Gente Pide',

  mbarLabel: 'Milei',
  mbarShare: 'Compartir',

  card: {
    kicker: 'MI ESCENARIO 2027',
    title: 'Chance de que Milei gane la elección de 2027',
    official: 'Pronóstico oficial: {o}%  ·  {d}',
    rows: { m: 'Ventaja en el balotaje vs. Kicillof', opp: 'Candidato peronista', lla: 'Primera vuelta, LLA', pj: 'Primera vuelta, peronismo',
            pro: 'Boleta LLA + PRO', icg: 'Índice de confianza (ICG)', appr: 'Aprobación (modelo combinado)', pm: 'Polymarket (modelo combinado)' },
    url: 'franciscolivero.github.io/ArgentinaPoliticalMonitor/scenario',
    newsletter: 'Newsletter: ',
    newsletterName: 'La Gente Pide',
    filename: 'mi-escenario-2027.png'
  },

  how: '<h2>Cómo funciona</h2>' +
    '<p>Esta página corre en tu navegador el <b>modelo de simulación</b> del monitor, el pronóstico principal de la <a href="index.html#forecast">página de inicio</a>. Cada vez que movés un valor, repite <b>{n}</b> elecciones simuladas con las reglas argentinas: un candidato gana en primera vuelta con el 45% de los votos válidos, o con el 40% y 10 puntos de ventaja; si no, los dos primeros van al balotaje.</p>' +
    '<ul>' +
    '<li><b>Encuestas.</b> Los valores iniciales son los promedios oficiales de encuestas al {date} (sin el sesgo propio de cada encuestadora, ponderados por su calificación y por qué tan recientes son). Acá los reemplazás por los tuyos.</li>' +
    '<li><b>Confianza en el gobierno.</b> En las once elecciones nacionales de 2005 a 2025, el voto del oficialismo acompaña al ICG de la Di Tella: voto esperado de LLA = {a} + {b} × ICG. Esa expectativa se combina con las encuestas de primera vuelta según su precisión (hoy las encuestas pesan un {w}%), y el desplazamiento se traslada al balotaje.</li>' +
    '<li><b>Incertidumbre.</b> Los mismos tamaños de error que el modelo oficial, a {days} días de la elección: ±{sdm} puntos en el margen de primera vuelta y ±{sdr} puntos en el balotaje (un desvío estándar, t de Student de colas pesadas), con una correlación de 0,6 entre vueltas.</li>' +
    '<li><b>El candidato.</b> Por defecto, Kicillof es el candidato peronista en el 60% de las simulaciones. Contra Massa, el porcentaje de Milei en el balotaje es el del cruce con Kicillof más {nom} puntos, con ±{nomsd} puntos de incertidumbre adicional ({npairs} encuestas midieron los dos cruces).</li>' +
    '<li><b>El modelo combinado</b> (segundo número) promedia, en escala de log-odds, las encuestas de balotaje, un modelo latinoamericano de aprobación y reelección, y Polymarket. Hoy la aprobación lo mueve poco: hay pocas elecciones pasadas parecidas a la situación de Milei, así que esa parte recibe un peso bajo.</li>' +
    '</ul>' +
    '<p><b>¿Qué tan fiel es?</b> Con los valores de hoy, esta versión da <b>{raw}%</b> contra el <b>{off}%</b> publicado (combinado: {braw}% contra {boff}%). La diferencia es ruido de simulación y redondeo de los valores en los archivos publicados. La página la corrige desplazando todos los resultados en la misma pequeña cantidad en escala de log-odds, para que el valor por defecto coincida exactamente con el número oficial.</p>' +
    '<p><b>Qué deja afuera.</b> El tiempo hasta la elección queda fijo en los {days} días de hoy; los promedios de encuestas se fijan directamente, en lugar de sumar encuestas; los partidos que no son LLA ni el peronismo nunca llegan al balotaje, como en el modelo oficial; el modelo combinado ignora la elección del candidato. Los escenarios predefinidos son ilustraciones, no pronósticos: sus cambios exactos se detallan cuando elegís uno.</p>',

  sourcesTitle: 'Fuente',
  sources: [
    'El modelo y sus datos: <code>forecast_sim.py</code> y <code>forecast_ar.py</code>, con los resultados diarios <code>forecast_sim.json</code>, <code>forecast_ar.json</code> y <code>forecast_latam_model.json</code>. El método se explica completo en la <a href="index.html#sources">página principal</a>.',
    'Encuestas: agregador EncuestAR y comunicados de las encuestadoras nacionales. ICG: Universidad Torcuato Di Tella. Mercado: Polymarket.'
  ],
  loadError: 'No se pudieron cargar los archivos del pronóstico. Recargá la página para intentar de nuevo.'
};
var STR = STRS[window.LANG] || STRS.en;

(function () {
  'use strict';

  var PAGE = 'https://franciscolivero.github.io/ArgentinaPoliticalMonitor/scenario.html';
  var LANGQ = 'lang=' + (window.LANG === 'es' ? 'es' : 'en');   // shared links open in the same language
  var N = 100000;                // simulated elections per update
  // Constants of forecast_sim.py that are not written to forecast_sim.json. MUST match the Python.
  var BLOC_SD = 1.5, ICG_DRIFT_MONTH = 0.172, T_DF = 5;
  var PLOTLY = ['https://cdn.plot.ly/plotly-2.35.2.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/plotly.js/2.35.2/plotly.min.js',
    'https://unpkg.com/plotly.js-dist-min@2.35.2/plotly.min.js'];
  var COL = { m1: '#4B2A9E', m2: '#8E6BE8', o2: '#8FC0E8', o1: '#2A8BD0', ink: '#0F2238', muted: '#5B6B7C', rule: '#DDE3EA' };
  var I = window.I18N || null, ES = window.LANG === 'es';

  function fmt(s, o) { return s.replace(/\{(\w+)\}/g, function (_, k) { return o[k] != null ? o[k] : ''; }); }
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function logit(p) { p = clamp(p, 1e-4, 1 - 1e-4); return Math.log(p / (1 - p)); }
  function inv(z) { return 1 / (1 + Math.exp(-z)); }
  function pct(p) { return Math.round(p * 100); }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function day(iso) { if (I) return I.day(iso); var p = iso.slice(0, 10).split('-'); return (+p[2]) + ' ' + MONTHS[+p[1] - 1] + ' ' + p[0]; }
  // v.toFixed(d) with the local decimal mark
  function fx(v, d) { var t = (+v).toFixed(d); return ES ? t.replace('.', ',') : t; }

  // ---------- static text ----------
  [].forEach.call(document.querySelectorAll('[data-s]'), function (el) { el.innerHTML = STR[el.getAttribute('data-s')]; });

  function get(u) { return fetch(u, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }

  Promise.all([get('forecast_sim.json'), get('forecast_ar.json'), get('forecast_latam_model.json')]).then(function (res) {
    if (!res[0]) { $('scenario').innerHTML = '<p class="sc-err">' + STR.loadError + '</p>'; return; }
    start(res[0], res[1], res[2]);
  });

  // ---------- random numbers: one fixed set of draws (common random numbers) ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function makeDraws(n, seed) {
    var u = mulberry32(seed), spare = null;
    function norm() {
      if (spare !== null) { var s = spare; spare = null; return s; }
      var a = u() || 1e-12, b = u(), r = Math.sqrt(-2 * Math.log(a));
      spare = r * Math.sin(2 * Math.PI * b); return r * Math.cos(2 * Math.PI * b);
    }
    var tScale = Math.sqrt((T_DF - 2) / T_DF);
    function tUnit() {                      // Student t with T_DF degrees of freedom, scaled to SD 1
      var v = 0; for (var k = 0; k < T_DF; k++) { var z = norm(); v += z * z; }
      return norm() / Math.sqrt(v / T_DF) * tScale;
    }
    var D = {}; ['zm', 'zr', 'eL', 'eP', 'ePro', 'eRest', 'u', 'eNom'].forEach(function (k) { D[k] = new Float64Array(n); });
    for (var i = 0; i < n; i++) {
      D.zm[i] = tUnit(); D.zr[i] = tUnit();
      D.eL[i] = norm(); D.eP[i] = norm(); D.ePro[i] = norm(); D.eRest[i] = norm();
      D.u[i] = u(); D.eNom[i] = norm();
    }
    return D;
  }

  function start(S, B, LM) {
    var M = S.method, Lt = S.latest;
    var days = Math.max(0, Math.round((Date.parse(S.election) - Date.parse(Lt.date)) / 864e5));
    var months = days / 30.4;
    var FA = M.fundamentals.a, FB = M.fundamentals.b, FERR = M.fundamentals.loo_rmse;
    var NOM = M.other_nominee_effect;
    var DR = makeDraws(N, 2027);

    // ---------- Simulation model (forecast_sim.py: main() fundamentals step + simulate()) ----------
    function simulate(x) {
      var Lp = x.lla, Pp = x.pj, Rp = 50 + x.m / 2, PRO = DEF.proShare;
      // fundamentals: expected LLA share from the ICG, blended with the polls by precision
      var Lf = FA + FB * x.icg;
      var varF = FERR * FERR + Math.pow(FB * ICG_DRIFT_MONTH, 2) * months;
      var varP = Math.pow(M.margin_sd_final / 2, 2) + Math.pow(M.margin_drift_30d / 2, 2) * months;
      var wPoll = (1 / varP) / (1 / varP + 1 / varF);
      var L = wPoll * Lp + (1 - wPoll) * Lf;
      var P = Pp * (100 - L) / (100 - Lp);
      var R = Rp + 100 * (L / (L + P) - Lp / (Lp + Pp));
      var sdM = Math.sqrt(M.margin_sd_final * M.margin_sd_final + M.margin_drift_30d * M.margin_drift_30d * months);
      var sdR = Math.sqrt(M.runoff_sd_final * M.runoff_sd_final + M.runoff_drift_30d * M.runoff_drift_30d * months);
      var pK = x.opp === 'kicillof' ? 1 : x.opp === 'massa' ? 0 : M.p_kicillof_nominee;
      var rho = M.rho, rho2 = Math.sqrt(1 - rho * rho), rest0 = Math.max(100 - L - P, 1);
      var win = 0, out1 = 0, lose1 = 0, runoffWin = 0;
      for (var i = 0; i < N; i++) {
        var mErr = DR.zm[i] * sdM;
        var l = Math.max(L + mErr / 2 + BLOC_SD * DR.eL[i], 0.1);
        var p = Math.max(P - mErr / 2 + BLOC_SD * DR.eP[i], 0.1);
        var pro = Math.max(PRO + BLOC_SD / 2 * DR.ePro[i], 0.1);
        var rest = Math.max(rest0 + BLOC_SD * DR.eRest[i], 0.1);
        if (x.pro) { l = l + pro; rest = Math.max(rest - pro, 0.1); }
        var runoff = R + (rho * DR.zm[i] + rho2 * DR.zr[i]) * sdR +
          (DR.u[i] < pK ? 0 : NOM.mean + NOM.sd * DR.eNom[i]);
        var tot = l + p + rest, ls = 100 * l / tot, ps = 100 * p / tot;
        var lOut = ls >= 45 || (ls >= 40 && ls - ps >= 10);
        var pOut = ps >= 45 || (ps >= 40 && ps - ls >= 10);
        if (lOut) { win++; out1++; }
        else if (pOut) lose1++;
        else if (runoff > 50) { win++; runoffWin++; }
      }
      return { p: win / N, p1: out1 / N, lose1: lose1 / N, runoff: (N - out1 - lose1) / N,
        winRunoff: runoffWin / Math.max(N - out1 - lose1, 1), wPoll: wPoll, sdM: sdM, sdR: sdR };
    }

    // ---------- Blend model (forecast_ar.py) ----------
    var boot = LM && LM.bootstrap && LM.bootstrap.coefs, ref = LM && LM.bootstrap && LM.bootstrap.ref_logit_sd;
    var BM = B && B.method;
    function normCdf(z) {                    // Abramowitz-Stegun 7.1.26 erf, error < 1.5e-7
      var t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2), x = Math.abs(z) / Math.SQRT2;
      var e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
      return 0.5 * (1 + (z < 0 ? -e : e));
    }
    function fund(appr) {
      if (!boot || !ref) return null;
      var feats = LM.features, xs = { approval: appr, running: 1, approval_x_running: appr };
      var zs = boot.map(function (c) {
        var z = c[0]; for (var k = 0; k < feats.length; k++) z += c[k + 1] * xs[feats[k]];
        return clamp(z, -7, 7);
      });
      var mean = 0, pm = 0; zs.forEach(function (z) { mean += z; pm += inv(z); });
      mean /= zs.length; pm /= zs.length;
      var sd = Math.sqrt(zs.reduce(function (s, z) { return s + (z - mean) * (z - mean); }, 0) / zs.length);
      return { p: clamp(pm, 0.03, 0.97), rel: Math.min(1, Math.pow(ref / Math.max(sd, 1e-6), 2)) };
    }
    function blend(x) {
      if (!B || !BM) return null;
      var share = 50 + x.m / 2;
      var sd = Math.sqrt(BM.poll_sd_final * BM.poll_sd_final + BM.drift_sd_30d * BM.drift_sd_30d * days / 30);
      var pp = 1 - normCdf((50 - share) / sd);
      var f = fund(x.appr);
      var wPollShare = 1 - days / (days + BM.half_life_days);
      var wFund = f ? (1 - BM.w_market) * (1 - wPollShare) * f.rel : 0;
      var comps = [[pp, (1 - BM.w_market) - wFund]];
      if (f) comps.push([f.p, wFund]);
      if (x.pm != null) comps.push([x.pm / 100, BM.w_market]);
      var ws = 0, z = 0; comps.forEach(function (c) { ws += c[1]; z += c[1] * logit(c[0]); });
      return inv(z / ws);
    }

    // ---------- defaults, calibration ----------
    var DEF = {
      m: Math.round((2 * Lt.runoff_poll - 100) * 10) / 10, opp: 'mix', lla: Lt.lla_poll, pj: Lt.pj_poll, pro: 0,
      icg: Lt.icg, appr: B && B.latest.approval != null ? Math.round(B.latest.approval * 10) / 10 : 40,
      pm: B && B.latest.p_market != null ? Math.round(B.latest.p_market * 1000) / 10 : 50,
      proShare: Lt.pro_poll || 0
    };
    var raw0 = simulate(DEF), rawA = simulate(Object.assign({}, DEF, { pro: 1 }));
    var CAL = logit(Lt.p) - logit(raw0.p);
    var CAL_A = Lt.p_alliance != null ? logit(Lt.p_alliance) - logit(rawA.p) : CAL;
    var bRaw0 = blend(DEF), CAL_B = bRaw0 != null ? logit(B.latest.p) - logit(bRaw0) : 0;
    window.__scenarioFidelity = { sim_raw: raw0.p, sim_official: Lt.p, alliance_raw: rawA.p, alliance_official: Lt.p_alliance,
      blend_raw: bRaw0, blend_official: B && B.latest.p };

    function run(x) {
      var r = simulate(x), pc = inv(logit(r.p) + (x.pro ? CAL_A : CAL));
      // rescale the paths so they add up to the calibrated total
      var kw = r.p > 0 ? pc / r.p : 1, kl = r.p < 1 ? (1 - pc) / (1 - r.p) : 1;
      r.p1c = r.p1 * kw; r.rwc = (r.p - r.p1) * kw; r.lose1c = r.lose1 * kl; r.rlc = (1 - r.p - r.lose1) * kl;
      r.pc = pc;
      var b = blend(x); r.blend = b == null ? null : inv(logit(b) + CAL_B);
      return r;
    }

    // ---------- controls ----------
    var CTL = [
      { k: 'm', g: 'groupRunoff', min: -20, max: 20, step: 0.1, btn: 1,
        show: function (v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + fx(Math.abs(v), 1) + ' pts'; },
        hint: function (v) { var a = 50 + v / 2; return { a: fx(a, 1), b: fx(100 - a, 1), off: this.show(DEF.m) }; } },
      { k: 'opp', g: 'groupRunoff', seg: ['mix', 'kicillof', 'massa'],
        hint: function () { return { nom: (NOM.mean >= 0 ? '+' : '') + fx(NOM.mean, 1) }; } },
      { k: 'lla', g: 'groupFirst', min: 20, max: 60, step: 0.1, btn: 1, show: function (v) { return fx(v, 1) + '%'; },
        hint: function () { return { off: fx(DEF.lla, 1) + '%' }; } },
      { k: 'pj', g: 'groupFirst', min: 20, max: 60, step: 0.1, btn: 1, show: function (v) { return fx(v, 1) + '%'; },
        hint: function () { return { off: fx(DEF.pj, 1) + '%' }; } },
      { k: 'pro', g: 'groupFirst', seg: ['0', '1'], hint: function () { return { x: fx(DEF.proShare, 1) }; } },
      { k: 'icg', g: 'groupFund', min: 1, max: 3.2, step: 0.01, btn: 0.1, show: function (v) { return fx(v, 2); },
        hint: function () { return { off: fx(DEF.icg, 2), per: fx(FB * 0.1, 1) }; } }
    ];
    if (B) CTL.push(
      { k: 'appr', g: 'groupBlend', min: 20, max: 65, step: 0.1, btn: 1, show: function (v) { return fx(v, 1) + '%'; },
        hint: function () { return { off: fx(DEF.appr, 1) + '%' }; } },
      { k: 'pm', g: 'groupBlend', min: 2, max: 98, step: 0.5, btn: 2, show: function (v) { return fx(v, 1) + '¢'; },
        hint: function () { return { off: fx(DEF.pm, 1) + '¢' }; } });
    var BY = {}; CTL.forEach(function (c) { BY[c.k] = c; });

    var KEYS = ['m', 'opp', 'lla', 'pj', 'pro', 'icg', 'appr', 'pm'];   // URL parameters
    var state = Object.assign({}, DEF);
    readURL();

    var host = $('controls'), groups = {};
    CTL.forEach(function (c) {
      if (!groups[c.g]) {
        var g = document.createElement('div'); g.className = 'sc-group';
        g.innerHTML = '<h3>' + STR[c.g] + '</h3>'; host.appendChild(g); groups[c.g] = g;
      }
      var s = STR.ctl[c.k], el = document.createElement('div'); el.className = 'ctl'; el.id = 'ctl-' + c.k;
      if (c.seg) {
        el.innerHTML = '<div class="ctl-top"><label id="lb-' + c.k + '">' + s.label + '</label></div>' +
          '<div class="seg" role="group" aria-labelledby="lb-' + c.k + '">' + c.seg.map(function (o) {
            return '<button type="button" data-v="' + o + '">' + s.options[o] + '</button>'; }).join('') + '</div>' +
          '<p class="hint"></p>';
        [].forEach.call(el.querySelectorAll('button'), function (b) {
          b.addEventListener('click', function () {
            var v = b.getAttribute('data-v'); state[c.k] = c.k === 'pro' ? +v : v; clearPreset(); update();
          });
        });
      } else {
        el.innerHTML = '<div class="ctl-top"><label for="in-' + c.k + '">' + s.label + '</label><span class="val"></span></div>' +
          '<div class="ctl-row"><button type="button" class="step" data-d="-1" aria-label="−">−</button>' +
          '<input type="range" id="in-' + c.k + '" min="' + c.min + '" max="' + c.max + '" step="' + c.step + '">' +
          '<button type="button" class="step" data-d="1" aria-label="+">+</button></div><p class="hint"></p>';
        var inp = el.querySelector('input');
        inp.addEventListener('input', function () { set(c.k, +inp.value); clearPreset(); schedule(); });
        [].forEach.call(el.querySelectorAll('.step'), function (b) {
          b.addEventListener('click', function () { set(c.k, state[c.k] + c.btn * +b.getAttribute('data-d')); clearPreset(); update(); });
        });
      }
      groups[c.g].appendChild(el); c.el = el;
    });

    function round(k, v) { return k === 'icg' ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10; }
    function set(k, v) {
      var c = BY[k]; v = round(k, clamp(v, c.min, c.max)); state[k] = v;
      // the two first-round blocs cannot take more than 99% of the vote between them
      if (k === 'lla' && state.lla + state.pj > 99) state.pj = round('pj', 99 - state.lla);
      if (k === 'pj' && state.lla + state.pj > 99) state.lla = round('lla', 99 - state.pj);
    }

    // ---------- presets ----------
    var others = Math.max(100 - DEF.lla - DEF.pj - DEF.proShare, 0);
    var PRESETS = {
      official: {},
      econUp: { icg: DEF.icg + 0.4, appr: DEF.appr + 5, m: DEF.m + 4, lla: DEF.lla + 2, pj: DEF.pj - 2 },
      econDown: { icg: DEF.icg - 0.4, appr: DEF.appr - 5, m: DEF.m - 4, lla: DEF.lla - 2, pj: DEF.pj + 2 },
      oppUnites: { pj: DEF.pj + others / 2 },
      rightUnites: { pro: 1 },
      massa: { opp: 'massa' }
    };
    var presetOn = null;
    var ph = $('presets');
    Object.keys(PRESETS).forEach(function (k) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = STR.presets[k]; b.setAttribute('data-p', k);
      b.addEventListener('click', function () {
        state = Object.assign({}, DEF);
        var p = PRESETS[k];
        Object.keys(p).forEach(function (kk) { if (BY[kk] && !BY[kk].seg) set(kk, p[kk]); else state[kk] = p[kk]; });
        presetOn = k; update();
      });
      ph.appendChild(b);
    });
    function clearPreset() { presetOn = null; }

    // ---------- URL ----------
    function readURL() {
      var q = new URLSearchParams(location.search);
      KEYS.forEach(function (k) {
        if (!q.has(k)) return;
        var v = q.get(k);
        if (k === 'opp') { if (/^(mix|kicillof|massa)$/.test(v)) state.opp = v; return; }
        if (k === 'pro') { state.pro = v === '1' ? 1 : 0; return; }
        var c = BY[k], n = parseFloat(v);
        if (c && isFinite(n)) set(k, n);
      });
    }
    function query() {
      var q = new URLSearchParams(LANGQ);
      KEYS.forEach(function (k) { if (state[k] != null && (BY[k] || k === 'opp' || k === 'pro')) q.set(k, state[k]); });
      return q.toString();
    }
    function shareURL() { return PAGE + '?' + query(); }
    var urlTimer;
    function writeURL() {
      clearTimeout(urlTimer);
      urlTimer = setTimeout(function () { history.replaceState(null, '', location.pathname + '?' + query() + location.hash); }, 150);
    }

    // ---------- render ----------
    var last = null;
    function deltaText(p, o) {
      var d = pct(p) - pct(o);
      return { cls: d > 0 ? 'delta up' : d < 0 ? 'delta down' : 'delta', txt: d === 0 ? STR.deltaSame : fmt(d > 0 ? STR.deltaUp : STR.deltaDown, { d: Math.abs(d), u: Math.abs(d) === 1 ? STR.pt : STR.pts }) };
    }
    var frame = 0;      // coalesce slider events to one model run per animation frame
    function schedule() { if (!frame) frame = requestAnimationFrame(function () { frame = 0; update(); }); }
    function update() {
      // controls
      CTL.forEach(function (c) {
        var s = STR.ctl[c.k], v = state[c.k];
        if (c.seg) {
          [].forEach.call(c.el.querySelectorAll('button'), function (b) {
            var on = b.getAttribute('data-v') === String(v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
          });
        } else {
          var inp = c.el.querySelector('input'); if (+inp.value !== v) inp.value = v;
          c.el.querySelector('.val').textContent = c.show(v);
        }
        c.el.querySelector('.hint').innerHTML = fmt(s.hint, c.hint.call(c, v));
      });
      [].forEach.call(ph.querySelectorAll('button'), function (b) {
        var on = b.getAttribute('data-p') === presetOn; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      });
      $('preset-note').textContent = presetOn ? fmt(STR.presetNotes[presetOn], { x: presetOn === 'rightUnites' ? fx(DEF.proShare, 1) : fx(others / 2, 1) }) : '';

      // result
      var r = run(state); last = r;
      $('res-p').textContent = pct(r.pc) + '%';
      var dt = deltaText(r.pc, Lt.p);
      $('res-delta').className = dt.cls; $('res-delta').textContent = dt.txt;
      $('mbar-p').textContent = pct(r.pc) + '%'; $('mbar-delta').className = dt.cls; $('mbar-delta').textContent = dt.txt;
      $('res-official').innerHTML = fmt(STR.official, { p: pct(Lt.p), date: day(Lt.date) });
      $('res-paths').innerHTML = fmt(STR.paths, { a: pct(r.p1c), b: pct(r.runoff), c: pct(r.winRunoff) });
      $('res-blend').innerHTML = r.blend == null ? STR.blendMissing : fmt(STR.blend, { p: pct(r.blend), o: pct(B.latest.p) });
      drawChart(r);
      renderShareLinks();
      writeURL();
    }

    // ---------- chart: how the election ends, official vs scenario ----------
    var plotReady = false;
    function drawChart(r) {
      if (!plotReady) return;
      var off = [Lt.p_first_round_win, Lt.p - Lt.p_first_round_win, 1 - Lt.p - Lt.p_lose_first_round, Lt.p_lose_first_round];
      var you = [r.p1c, r.rwc, r.rlc, r.lose1c];
      var cols = [COL.m1, COL.m2, COL.o2, COL.o1], txt = ['#fff', '#fff', COL.ink, '#fff'];
      $('paths-key').innerHTML = STR.chartSegs.map(function (n, i) { return '<span><i style="background:' + cols[i] + '"></i>' + n + '</span>'; }).join('');
      var data = STR.chartSegs.map(function (name, i) {
        var xs = [off[i] * 100, you[i] * 100];
        return { type: 'bar', orientation: 'h', y: STR.chartRows, x: xs, name: name, marker: { color: cols[i] },
          text: xs.map(function (v) { return v >= 7 ? Math.round(v) + '%' : ''; }), textposition: 'inside', insidetextanchor: 'middle',
          textfont: { family: 'Archivo, sans-serif', size: 13, color: txt[i] },
          hovertemplate: name + ': %{x:.0f}%<extra></extra>' };
      });
      var L = {
        barmode: 'stack', bargap: 0.32, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
        margin: { l: 102, r: 8, t: 2, b: 2 }, font: { family: 'Archivo, sans-serif', size: 12, color: COL.ink },
        xaxis: { range: [0, 100], visible: false, fixedrange: true },
        yaxis: { fixedrange: true, tickfont: { size: 12.5, color: COL.ink } },
        shapes: [{ type: 'line', x0: 50, x1: 50, y0: -0.5, y1: 1.5, line: { color: COL.ink, width: 1, dash: 'dot' } }],
        showlegend: false,
        hoverlabel: { bgcolor: '#fff', bordercolor: COL.rule, font: { family: 'Archivo, sans-serif', size: 13, color: COL.ink } }
      };
      var CFG = { displayModeBar: false, responsive: true, staticPlot: false };
      if (I) { L = I.plotLayout(L); CFG = I.plotCfg(CFG); CFG.displayModeBar = false; }
      Plotly.react('chart-paths', data, L, CFG);
    }
    (function loadPlotly(i) {
      if (window.Plotly) { plotReady = true; if (last) drawChart(last); return; }
      if (i >= PLOTLY.length) { $('chart-paths').style.display = 'none'; return; }
      var s = document.createElement('script'); s.src = PLOTLY[i]; s.async = true;
      s.onload = function () { loadPlotly(window.Plotly ? i : i + 1); };
      s.onerror = function () { loadPlotly(i + 1); };
      document.head.appendChild(s);
    })(0);

    // ---------- sharing ----------
    function shareText() { return fmt(STR.shareText, { p: pct(last.pc), o: pct(Lt.p) }); }
    function renderShareLinks() {
      var url = shareURL(), text = shareText();
      $('sharelinks').innerHTML = '<span>' + STR.shareLead + '</span>' +
        '<a target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url) + '">X</a>' +
        '<a target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(text + ' ' + url) + '">WhatsApp</a>' +
        '<a target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(url) + '">LinkedIn</a>' +
        '<button type="button" id="btn-copy">' + STR.copy + '</button>';
      $('btn-copy').addEventListener('click', copyLink);
    }
    function copyLink() {
      var url = shareURL(), btn = $('btn-copy');
      var done = function () { if (btn) { btn.textContent = STR.copied; setTimeout(function () { btn.textContent = STR.copy; }, 1800); } };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { prompt(STR.copyPrompt, url); });
      else prompt(STR.copyPrompt, url);
    }
    function nativeShare() {
      var data = { title: STR.shareTitle, text: shareText(), url: shareURL() };
      if (navigator.share) {
        // where the browser can share files (mostly phones), attach the image card too
        drawCard().then(function (blob) {
          var file = blob && window.File ? new File([blob], STR.card.filename, { type: 'image/png' }) : null;
          var withFile = file && navigator.canShare && navigator.canShare({ files: [file] }) ? Object.assign({ files: [file] }, data) : data;
          return navigator.share(withFile);
        }).catch(function () {});
      } else copyLink();
    }
    $('btn-share').textContent = STR.share;
    $('btn-image').textContent = STR.image;
    $('mbar-share').textContent = STR.mbarShare;
    $('btn-share').addEventListener('click', nativeShare);
    $('mbar-share').addEventListener('click', nativeShare);
    $('btn-image').addEventListener('click', function () {
      var b = $('btn-image'); b.textContent = STR.imageWorking; b.disabled = true;
      drawCard().then(function (blob) {
        b.textContent = STR.image; b.disabled = false;
        if (!blob) return;
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = STR.card.filename;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      });
    });

    // ---------- the image card, 1200 x 675 ----------
    function drawCard() {
      var fonts = document.fonts ? Promise.all(['800 100px Archivo', '600 30px Archivo', '400 26px Archivo'].map(function (f) {
        return document.fonts.load(f).catch(function () {}); })) : Promise.resolve();
      return fonts.then(function () {
        var W = 1200, H = 675, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        var c = cv.getContext('2d'), F = 'Archivo, "Helvetica Neue", Arial, sans-serif';
        function font(w, s, cond) { c.font = w + ' ' + s + 'px ' + F; if ('fontStretch' in c) c.fontStretch = cond ? 'condensed' : 'normal'; }
        function spacing(v) { if ('letterSpacing' in c) c.letterSpacing = v; }
        c.fillStyle = '#0F2238'; c.fillRect(0, 0, W, H);
        c.fillStyle = '#75AADB'; c.fillRect(72, 60, 84, 10);
        c.textBaseline = 'alphabetic';
        font(600, 22); spacing('4px'); c.fillStyle = '#75AADB'; c.fillText(STR.card.kicker, 72, 116); spacing('0px');
        font(700, 40, true); c.fillStyle = '#FFFFFF'; c.fillText(STR.card.title, 72, 168);

        // big number and probability bar
        var p = pct(last.pc), o = pct(Lt.p), d = p - o;
        font(800, 210, true); c.fillStyle = '#FFFFFF'; c.fillText(p + '%', 64, 388);
        var bx = 72, by = 418, bw = 470, bh = 16;
        c.fillStyle = '#2A3E57'; c.fillRect(bx, by, bw, bh);
        c.fillStyle = '#8E6BE8'; c.fillRect(bx, by, bw * last.pc, bh);
        c.fillStyle = '#FFFFFF'; c.fillRect(bx + bw * Lt.p - 1.5, by - 8, 3, bh + 16);
        font(400, 24); c.fillStyle = '#C9D4E0';
        var dTxt = deltaText(last.pc, Lt.p).txt;
        c.fillText(fmt(STR.card.official, { o: o, d: dTxt }), 72, 476);

        // inputs
        var rows = ['m', 'opp', 'lla', 'pj', 'pro', 'icg'].concat(B ? ['appr', 'pm'] : []);
        var x0 = 640, y = 236, lh = 38;
        c.fillStyle = '#2A3E57'; c.fillRect(x0 - 32, 206, 2, lh * rows.length + 10);
        rows.forEach(function (k) {
          var C2 = BY[k], v = state[k];
          var val = C2.seg ? STR.ctl[k].options[String(v)] : C2.show(v);
          var changed = String(v) !== String(DEF[k]);
          font(400, 22); c.fillStyle = '#A9B6C4'; c.fillText(STR.card.rows[k], x0, y);
          font(changed ? 700 : 500, 24); c.fillStyle = changed ? '#FFFFFF' : '#D5DEE8';
          c.textAlign = 'right'; c.fillText(val, W - 72, y); c.textAlign = 'left';
          y += lh;
        });

        // footer
        c.fillStyle = '#2A3E57'; c.fillRect(72, 560, W - 144, 1);
        font(400, 24); c.fillStyle = '#C9D4E0'; c.fillText(STR.card.url, 72, 610);
        c.textAlign = 'right';
        font(700, 24); c.fillStyle = '#FFFFFF'; var nw = c.measureText(STR.card.newsletterName).width;
        c.fillText(STR.card.newsletterName, W - 72, 610);
        font(400, 24); c.fillStyle = '#C9D4E0'; c.fillText(STR.card.newsletter, W - 72 - nw, 610);
        c.textAlign = 'left';
        return new Promise(function (res) { cv.toBlob(res, 'image/png'); });
      });
    }
    window.__scenarioCard = drawCard;

    // ---------- method box, sources, rail ----------
    var bRawTxt = bRaw0 == null ? '—' : fx(bRaw0 * 100, 1);
    $('how-body').innerHTML = fmt(STR.how, {
      n: N.toLocaleString(ES ? 'es-AR' : 'en-US'), date: day(Lt.date), a: fx(FA, 1), b: fx(FB, 1), w: Math.round(raw0.wPoll * 100),
      days: days, sdm: fx(raw0.sdM, 1), sdr: fx(raw0.sdR, 1), nom: (NOM.mean >= 0 ? '+' : '') + fx(NOM.mean, 1),
      nomsd: fx(NOM.sd, 1), npairs: NOM.n_pairs, raw: fx(raw0.p * 100, 1), off: fx(Lt.p * 100, 1),
      braw: bRawTxt, boff: B ? fx(B.latest.p * 100, 1) : '—'
    });
    $('sources-list').innerHTML = STR.sources.map(function (s) { return '<li>' + s + '</li>'; }).join('');
    $('updated').textContent = day(S.updated);

    // mobile: a bar with the result when the result card is off screen
    if ('IntersectionObserver' in window) {
      var mbar = $('mbar');
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { mbar.classList.toggle('show', !e.isIntersecting && e.boundingClientRect.top < 0); });
      }).observe($('result'));
    }

    update();
  }
})();
