/* Argentina 2027 monitor: language layer (Spanish / English).
   Loaded first, synchronously, in the <head> of every page (before share.js / engage.js).

   - Picks the language: ?lang=es|en in the URL > the choice made with the ES | EN switch
     (localStorage) > browser language (es* -> es) > Spanish.
   - Sets <html lang>, exposes window.LANG, window.T(key, vars) and window.I18N (number and
     date formatting, Plotly locale/touch helpers, country names).
   - Translates static markup:
       data-i18n="key"                 -> textContent
       data-i18n-html="key"            -> innerHTML (only for trusted strings written here)
       data-i18n-attr="attr:key;..."   -> attributes (content, aria-label, title...)
     The static HTML is written in Spanish, so most static keys only need an English entry;
     a Spanish entry, when present, wins in Spanish.
   - The ES | EN switch: any element with [data-lang] inside .lang-switch. Switching stores the
     choice, puts ?lang= in the URL (history.replaceState) and reloads, which redraws the charts.

   Dictionary: D.es / D.en, filled by add() below, one block per page. {name} is replaced by vars.name. */
(function(){
  'use strict';

  var SUPPORTED = { es: 1, en: 1 };
  var KEY = 'am-lang', SKEY = 'am-lang-session';
  function ls(k, v){ try{ if(v === undefined) return localStorage.getItem(k); if(v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); }catch(e){ return null; } }
  function ss(k, v){ try{ if(v === undefined) return sessionStorage.getItem(k); if(v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); }catch(e){ return null; } }

  function pick(){
    var q = null;
    try{ q = new URLSearchParams(location.search).get('lang'); }catch(e){}
    q = q && q.toLowerCase().slice(0, 2);
    // A ?lang= link (shared, or from hreflang) holds for the rest of this visit, so internal
    // links without the parameter keep the language; it does not change the stored choice.
    if(q && SUPPORTED[q]){ ss(SKEY, q); return q; }
    var s = ss(SKEY); if(s && SUPPORTED[s]) return s;
    var l = ls(KEY); if(l && SUPPORTED[l]) return l;
    var langs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || navigator.userLanguage || ''];
    for(var i = 0; i < langs.length; i++){
      var c = String(langs[i] || '').toLowerCase();
      if(c.indexOf('es') === 0) return 'es';
      if(c.indexOf('en') === 0) return 'en';
    }
    return 'es';
  }

  var LANG = pick();
  document.documentElement.lang = LANG;
  document.documentElement.setAttribute('data-lang', LANG);
  window.LANG = LANG;

  var D = { es: {}, en: {} };
  function add(dict){
    ['es', 'en'].forEach(function(l){
      var src = dict[l] || {};
      Object.keys(src).forEach(function(k){ D[l][k] = src[k]; });
    });
  }
  function fill(s, vars){
    if(!vars) return s;
    return s.replace(/\{(\w+)\}/g, function(m, k){ return vars[k] != null ? vars[k] : m; });
  }
  function has(key){ return D[LANG][key] != null || D.en[key] != null; }
  function T(key, vars){
    var s = D[LANG][key];
    if(s == null) s = D.en[key];
    if(s == null) return key;
    if(typeof s === 'function') return s(vars || {});
    return fill(String(s), vars);
  }

  // ------------------------------------------------------------------ formatting
  var LOCALE = LANG === 'es' ? 'es-AR' : 'en-US';
  var MON = {
    es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  };
  var MONTH = {
    es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  };
  // v.toFixed(d) with the local decimal mark (and a true minus sign when asked)
  function num(v, d, minus){
    if(v == null || !isFinite(v)) return '—';
    var s = (+v).toFixed(d == null ? 1 : d);
    if(LANG === 'es') s = s.replace('.', ',');
    if(minus) s = s.replace(/^-/, '−');
    return s;
  }
  // integers with the local thousands separator: 40,000 / 40.000
  function int(n){ return (+n).toLocaleString(LOCALE, { maximumFractionDigits: 0 }); }
  // "2026-12-08" -> "8 dic 2026" / "8 Dec 2026"
  function day(iso){
    if(!iso) return '';
    var p = String(iso).slice(0, 10).split('-');
    if(p.length < 3) return String(iso);
    return (+p[2]) + ' ' + MON[LANG][+p[1] - 1] + ' ' + p[0];
  }
  // "2026-12" -> "dic 2026" / "Dec 2026"
  function month(iso){
    var p = String(iso).split('-');
    return MON[LANG][+p[1] - 1] + ' ' + p[0];
  }
  function monShort(i){ return MON[LANG][i]; }
  function monLong(i){ return MONTH[LANG][i]; }
  // Swap English month names and number marks in strings that arrive from data files in
  // English ("8–13 November 2026", "24,625 cases", "±2.9–3.3%"). No-op in English.
  function dataText(s){
    if(LANG !== 'es' || s == null) return s;
    s = String(s);
    MONTH.en.forEach(function(m, i){ s = s.replace(new RegExp('\\b' + m + '\\b', 'g'), MONTH.es[i]); });
    s = s.replace(new RegExp('(\\d)\\s+(' + MONTH.es.join('|') + ')\\s+(\\d{4})', 'g'), '$1 de $2 de $3');
    s = s.replace(/(\d)([.,])(\d)/g, function(m, a, sep, b){ return a + (sep === '.' ? ',' : '.') + b; });
    s = s.replace(/\bcases\b/g, 'casos').replace(/\bper province\b/g, 'por provincia');
    return s;
  }

  // ------------------------------------------------------------------ country names (data files are in English)
  var COUNTRY_ES = {
    'Argentina': 'Argentina', 'Bolivia': 'Bolivia', 'Brazil': 'Brasil', 'Chile': 'Chile', 'Colombia': 'Colombia',
    'Costa Rica': 'Costa Rica', 'Dominican Republic': 'República Dominicana', 'Ecuador': 'Ecuador',
    'El Salvador': 'El Salvador', 'Guatemala': 'Guatemala', 'Honduras': 'Honduras', 'Mexico': 'México',
    'Nicaragua': 'Nicaragua', 'Panama': 'Panamá', 'Paraguay': 'Paraguay', 'Peru': 'Perú', 'Uruguay': 'Uruguay',
    'Venezuela': 'Venezuela', 'Cuba': 'Cuba', 'Haiti': 'Haití',
    'United Kingdom': 'Reino Unido', 'France': 'Francia', 'Germany': 'Alemania', 'Italy': 'Italia', 'Spain': 'España',
    'Poland': 'Polonia', 'Portugal': 'Portugal', 'Norway': 'Noruega', 'Finland': 'Finlandia', 'Iceland': 'Islandia',
    'Switzerland': 'Suiza', 'Croatia': 'Croacia', 'Sweden': 'Suecia', 'Denmark': 'Dinamarca', 'Netherlands': 'Países Bajos',
    'Belgium': 'Bélgica', 'Austria': 'Austria', 'Ireland': 'Irlanda', 'Greece': 'Grecia', 'Czech Republic': 'República Checa',
    'Hungary': 'Hungría', 'Romania': 'Rumania'
  };
  function country(name){ return LANG === 'es' ? (COUNTRY_ES[name] || name) : name; }
  var FEMALE = /Meloni|Frostadóttir|Frederiksen|Sheinbaum|Fernández$/;
  function office(o, leader){
    if(!o) return '';
    if(LANG !== 'es') return o.toLowerCase();
    var f = FEMALE.test(leader || '');
    var map = {
      'prime minister': f ? 'primera ministra' : 'primer ministro',
      'president': f ? 'presidenta' : 'presidente',
      'chancellor': f ? 'canciller' : 'canciller',
      'president of the confederation': f ? 'presidenta de la Confederación' : 'presidente de la Confederación'
    };
    return map[o.toLowerCase()] || o.toLowerCase();
  }

  // ------------------------------------------------------------------ Plotly: locale and touch behaviour
  var TOUCH = !!(window.matchMedia && matchMedia('(hover: none)').matches);
  var ES_LOCALE = {
    moduleType: 'locale', name: 'es',
    dictionary: {
      'Autoscale': 'Autoescalar', 'Box Select': 'Seleccionar con caja', 'Click to enter Colorscale title': 'Clic para el título de la escala',
      'Double-click to zoom back out': 'Doble clic para volver', 'Download plot as a png': 'Descargar gráfico como PNG',
      'Download plot': 'Descargar gráfico', 'Lasso Select': 'Seleccionar con lazo', 'Pan': 'Desplazar',
      'Produced with Plotly.js': 'Hecho con Plotly.js', 'Reset axes': 'Restablecer ejes', 'Reset view': 'Restablecer vista',
      'Toggle Spike Lines': 'Líneas de referencia', 'Toggle show closest data on hover': 'Mostrar el dato más cercano',
      'Show closest data on hover': 'Mostrar el dato más cercano', 'Compare data on hover': 'Comparar datos',
      'Zoom': 'Zoom', 'Zoom in': 'Acercar', 'Zoom out': 'Alejar', 'Taking snapshot - this may take a few seconds': 'Generando imagen…',
      'Snapshot succeeded': 'Imagen lista', 'Sorry, there was a problem downloading your snapshot!': 'No se pudo descargar la imagen.'
    },
    format: {
      days: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
      shortDays: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'],
      months: MONTH.es, shortMonths: MON.es,
      date: '%d/%m/%Y', decimal: ',', thousands: '.'
    }
  };
  var registered = false;
  function register(){
    if(registered || LANG !== 'es' || !window.Plotly || !window.Plotly.register) return;
    try{ window.Plotly.register(ES_LOCALE); registered = true; }catch(e){}
  }
  // Plotly config: locale + no mode bar on touch screens. Call it once Plotly has loaded.
  function plotCfg(c){
    c = c || {};
    if(LANG === 'es'){ register(); if(registered) c.locale = 'es'; }
    if(TOUCH) c.displayModeBar = false;
    else if(c.displayModeBar !== false) c.displayModeBar = 'hover';
    return c;
  }
  // Plotly layout: on touch screens no drag-to-zoom, fixed axes (scrolling the page must not zoom a chart).
  function plotLayout(o){
    o = o || {};
    if(LANG === 'es' && !o.separators) o.separators = ',.';
    if(!TOUCH) return o;
    o.dragmode = false;
    if(!o.xaxis) o.xaxis = {};
    if(!o.yaxis) o.yaxis = {};
    Object.keys(o).forEach(function(k){ if(/^[xy]axis\d*$/.test(k) && o[k] && typeof o[k] === 'object') o[k].fixedrange = true; });
    return o;
  }

  // ------------------------------------------------------------------ links that keep the language
  function withLang(href){
    try{
      var u = new URL(href, location.href);
      u.searchParams.set('lang', LANG);
      return u.toString();
    }catch(e){ return href; }
  }
  function setLang(l){
    if(!SUPPORTED[l]) return;
    ls(KEY, l); ss(SKEY, l);
    try{
      var u = new URL(location.href);
      u.searchParams.set('lang', l);
      history.replaceState(history.state, '', u.toString());
    }catch(e){}
    location.reload();
  }

  // ------------------------------------------------------------------ static DOM
  function apply(root){
    root = root || document;
    var i, el, list;
    list = root.querySelectorAll('[data-i18n]');
    for(i = 0; i < list.length; i++){
      el = list[i]; var k = el.getAttribute('data-i18n');
      if(D[LANG][k] != null || (LANG === 'en' && D.en[k] != null)) el.textContent = T(k);
    }
    list = root.querySelectorAll('[data-i18n-html]');
    for(i = 0; i < list.length; i++){
      el = list[i]; var kh = el.getAttribute('data-i18n-html');
      if(D[LANG][kh] != null || (LANG === 'en' && D.en[kh] != null)) el.innerHTML = T(kh);
    }
    list = root.querySelectorAll('[data-i18n-attr]');
    for(i = 0; i < list.length; i++){
      el = list[i];
      el.getAttribute('data-i18n-attr').split(';').forEach(function(pair){
        var p = pair.split(':'); if(p.length < 2) return;
        var a = p[0].trim(), ka = p.slice(1).join(':').trim();
        if(D[LANG][ka] != null || (LANG === 'en' && D.en[ka] != null)) el.setAttribute(a, T(ka));
      });
    }
    // the ES | EN switch
    list = root.querySelectorAll('.lang-switch [data-lang]');
    for(i = 0; i < list.length; i++){
      el = list[i];
      var on = el.getAttribute('data-lang') === LANG;
      el.setAttribute('aria-current', on ? 'true' : 'false');
      el.setAttribute('href', '?lang=' + el.getAttribute('data-lang') + location.hash);
      if(!el.dataset.bound){
        el.dataset.bound = '1';
        el.addEventListener('click', function(e){
          e.preventDefault();
          var l = this.getAttribute('data-lang');
          if(l !== LANG) setLang(l);
        });
      }
    }
  }
  var applied = false;
  function run(){ if(applied) return; applied = true; apply(document); }
  // readyState turns "interactive" after parsing and BEFORE deferred scripts (share.js, engage.js)
  // run, so those read the translated headings.
  if(document.readyState !== 'loading') run();
  else{
    document.addEventListener('readystatechange', function(){ if(document.readyState !== 'loading') run(); });
    document.addEventListener('DOMContentLoaded', run);
  }

  window.T = T;
  window.I18N = {
    lang: LANG, locale: LOCALE, touch: TOUCH, add: add, t: T, has: has, apply: apply,
    num: num, int: int, day: day, month: month, monShort: monShort, monLong: monLong, dataText: dataText,
    country: country, office: office, plotCfg: plotCfg, plotLayout: plotLayout, withLang: withLang, setLang: setLang
  };

  /* =================================================================================
     DICTIONARY
     ================================================================================= */

  // ---------- shared by every page
  add({
    es: {
      'c.credit': 'Fuente: Francisco Olivero',
      'c.chartsFailed': 'No se pudieron cargar los gráficos: la biblioteca Plotly fue bloqueada o el dispositivo está sin conexión. Desactivá cualquier bloqueador para esta página y recargá.',
      'c.langLabel': 'Idioma'
    },
    en: {
      'c.credit': 'Source: Francisco Olivero',
      'c.chartsFailed': 'Charts could not load — the Plotly library was blocked or the device is offline. Disable any ad/script blocker for this page and reload.',
      'c.langLabel': 'Language',
      // rail (site.css pages)
      'c.byline': 'Political monitor by Francisco M. Olivero',
      'c.railSubscribe': 'Weekly newsletter',
      'c.railSubscribeNote': 'A weekly update of the monitor in your inbox, free.',
      'c.updated': 'Updated',
      'c.backMonitor': '← Back to the monitor',
      'c.backMonitorShort': '← Back to monitor',
      'c.navForecastPage': 'Explore the model',
      'c.navPollsters': 'Pollster ratings',
      'c.navScenario': 'Build your scenario',
      'c.navGovernors': 'Governors',
      'c.navLatam': 'Latin America approval',
      'c.navEurope': 'Europe approval',
      'c.navEconomy': 'Economy',
      'c.navLatamShort': 'Latin America',
      'c.navEuropeShort': 'Europe',
      'c.sources': 'Sources',
      'c.source': 'Source'
    }
  });

  // ---------- index.html
  add({
    es: {
      "idx.pt": "punto",
      "idx.pts": "puntos",
      "idx.kpiUp": "+{d} {u} en una semana",
      "idx.kpiDown": "−{d} {u} en una semana",
      "idx.kpiSame": "sin cambios en una semana",
      "idx.standApp": "la aprobación de la gestión de Milei promedia <b>{v}%</b>",
      "idx.standRunoff": "un balotaje Milei–Kicillof marca <b>{m}–{k}</b> en las encuestas",
      "idx.standWin": "nuestro modelo de simulación le da un <b>{p}%</b> de chances de ganar en 2027",
      "idx.standAnd": " y ",
      "idx.blendModel": "Modelo combinado",
      "idx.simModel": "Modelo de simulación",
      "idx.fcStats": "Modelo de simulación, {n} elecciones simuladas: Milei gana en primera vuelta <b>{a}</b> · hay balotaje <b>{b}</b>{c} · chance total si LLA y PRO van juntos <b>{d}</b>",
      "idx.fcStatsRunoff": " · Milei gana el balotaje, si lo hay, <b>{x}</b>",
      "idx.archived": " · archivada",
      "idx.press": " · prensa",
      "idx.avgName": "{n} (promedio)",
      "idx.pollAvg": "{n}: promedio de encuestas",
      "idx.mileiLead": "Ventaja de Milei",
      "idx.avgLead": "Ventaja promedio vs. {r}",
      "idx.leadAxis": "Ventaja de Milei, en puntos",
      "idx.tie": "Empate",
      "idx.undecided": "Indecisos",
      "idx.avgShort": "(promedio)",
      "idx.approve": "Aprueba",
      "idx.disapprove": "Desaprueba",
      "idx.apprPollHover": " %{y:.1f}% bruto · %{customdata[2]:.1f}% ajustado por encuestadora<br>peso %{customdata[3]:.2f}%{customdata[4]}",
      "idx.average": "promedio",
      "idx.band90": "90% de las encuestas nuevas:",
      "idx.month": "Mes",
      "idx.monthsInOffice": "Meses de mandato",
      "idx.majority": "50% · mayoría",
      "idx.impliedAxis": "Intención de voto implícita (ICG × 20)",
      "idx.impliedEq": "Implícito = real",
      "idx.linFit": "Ajuste lineal (r = {r})",
      "idx.fitHover": "Ajuste: voto = {a} + {b} × implícito<br>r = {r} · n = {n}",
      "idx.presidential": "Presidencial (1.ª vuelta)",
      "idx.midterm": "Legislativa (Diputados)",
      "idx.ivHover": "Implícito (ICG × 20) %{x:.1f}% · voto real %{y:.1f}%",
      "idx.mileiLatest": "Milei, último ICG",
      "idx.mileiNow": "Milei hoy",
      "idx.nowHover": "<b>Último ICG ({m})</b><br>Implícito %{x:.1f}% → voto estimado del oficialismo %{y:.1f}%",
      "idx.incVote": "Voto del oficialismo",
      "idx.impliedMonthAxis": "Voto implícito en el mes de la elección (ICG × 20)",
      "idx.impliedProb": "de probabilidad implícita",
      "idx.snapshot": "Última foto (el historial en vivo no está disponible sin conexión)"
    },
    en: {
      "idx.title": "Argentina 2027 — Political Monitor",
      "idx.desc": "Polls, presidential approval, government confidence and prediction markets ahead of Argentina's 2027 general election. By Francisco M. Olivero.",
      "idx.ogTitle": "Argentina 2027 — Political Monitor",
      "idx.ogDesc": "Polls, presidential approval, government confidence and prediction markets ahead of Argentina's 2027 general election. By Francisco M. Olivero.",
      "idx.navRace": "The race",
      "idx.navForecast": "Forecast 2027",
      "idx.navRivals": "Kicillof or Massa",
      "idx.navEspacio": "Vote by space",
      "idx.navGov": "The government",
      "idx.navApproval": "Approval",
      "idx.navIcg": "Confidence index",
      "idx.navIcgComp": "Index components",
      "idx.navByPres": "By president",
      "idx.navImplied": "Implied vote",
      "idx.navIcgVotes": "ICG and elections",
      "idx.navMore": "Markets and more",
      "idx.stand": "Polls, presidential approval, confidence in government and prediction markets ahead of the general election.",
      "idx.kpiLbl": "chance that Milei wins in 2027",
      "idx.kpiModel": "The monitor’s Simulation model",
      "idx.kpiLink": "see the forecast",
      "idx.daysLbl": "days to the vote, 24 October 2027",
      "idx.heroSubscribe": "Get the weekly update by email",
      "idx.hForecast": "Chance that Milei wins the 2027 presidential election",
      "idx.fcCta": "Build your own scenario →",
      "idx.hH2h": "Milei vs. Kicillof, runoff voting intention",
      "idx.hRivals": "Runoff polls: Milei's lead over Kicillof and over Massa",
      "idx.hEspacio": "National vote intention by political space",
      "idx.hAlianza": "If La Libertad Avanza and the PRO ran together",
      "idx.hApproval": "Milei approval rating, polling average",
      "idx.hIcg": "Confidence in Government Index (ICG)",
      "idx.hIcgComp": "ICG components",
      "idx.hByPres": "Confidence in government by president",
      "idx.hImplied": "Implied vote intention by president (ICG × 20)",
      "idx.hIcgVotes": "Confidence in government and the incumbent's vote, 2005–2025",
      "idx.hMarket": "Polymarket, election winner odds",
      "idx.fSources": "Sources",
      "idx.fSrcList": "<li><b>EncuestAR</b> poll aggregator for the runoff and vote-by-space series (<a href=\"https://encuestar.netlify.app/encuestas/\" target=\"_blank\" rel=\"noopener\">polls</a>, <a href=\"https://encuestar.netlify.app/carrera/voto-nacional-espacio/\" target=\"_blank\" rel=\"noopener\">vote by space</a>). Each poll belongs to the firm that ran it. The LLA + PRO line is the sum of the two averages, not a measured ticket.</li>\n      <li><b>Approval</b> polls of Milei's <i>gestión</i> from national pollsters, compiled from EncuestAR, the firms' releases and press coverage, averaged with the <a href=\"https://www.natesilver.net/p/silver-bulletin-polling-average-methodology\" target=\"_blank\" rel=\"noopener\">Silver Bulletin method</a>. Every poll and its source link is in <code>approval_polls.csv</code>.</li>\n      <li><b>ICG</b>, Universidad Torcuato Di Tella, monthly, 0–5 scale (<a href=\"https://www.utdt.edu//ver_contenido.php?id_contenido=1439&id_item_menu=2964\" target=\"_blank\" rel=\"noopener\">reports</a>).</li>\n      <li><b>Polymarket</b>, Argentina Presidential Election Winner market.</li>\n      <li><b>Elections</b>: incumbent's first-round presidential share, or national Chamber of Deputies share in midterms, from official results.</li>",
      "idx.fUpdates": "Updates",
      "idx.fUpdList": "<li>Daily, by GitHub Actions: runoff and vote-by-space polls, approval polls (EncuestAR and press), the approval average, Polymarket, and the ICG with its five components as soon as Di Tella publishes a new month.</li>\n      <li>Monthly, by hand: the CB governors ranking (<code>Governors_CB.xlsx</code>).</li>\n      <li>Daily, as soon as the polls, approval, Polymarket or the ICG update: both election forecasts (<code>forecast_sim.json</code>, <code>forecast_ar.json</code>).</li>\n      <li>Daily, from the press: runoff polls of Milei against each possible rival (<code>runoff_matchups.csv</code>).</li>",
      "idx.fMethod": "How the forecasts work",
      "idx.fIntro": "Two models answer the same question, the chance that Milei wins the presidency in October 2027, in two different ways. Showing both is deliberate: when they agree, that is a sign the result does not hinge on one set of assumptions; when they diverge, the gap is itself information. Neither is a crystal ball. Both are attempts to say, as honestly as the data allow, how likely each outcome is.",
      "idx.fSim": "Simulation model",
      "idx.fSimIntro": "It plays out the election 40,000 times a day, both rounds included, because Argentina's rules are what decide it: a candidate wins outright with 45% of the valid vote, or with 40% and a 10-point lead; otherwise the top two meet in a runoff.",
      "idx.fSimList": "<li><b>Polls, adjusted.</b> First-round vote for La Libertad Avanza and Peronismo (as shares of decided voters) and the Milei vs. Kicillof runoff. Each pollster's house effect, how far its numbers sit from everyone else's, is estimated and removed, and polls are weighted by the pollster's track record and by how recent they are.</li>\n      <li><b>Fundamentals.</b> Across the eleven national elections since 2005, the governing party's vote tracks confidence in government (the ICG regression above). Today's ICG gives an expected vote for LLA, with an error band that includes how much the ICG can still move before the election. Polls and fundamentals are blended by precision, each weighted by how reliable it is at this distance from the vote, so the polls gain weight as the election nears.</li>\n      <li><b>Uncertainty.</b> Each simulation draws a polling error the size Argentine polls have actually made: the final-month average missed the margin between the top two by about 11 points on average in the 2015, 2019 and 2023 first rounds, and the runoff by about 5 points of two-way share. On top of that comes how much opinion can still move before the vote. Errors are fat-tailed, so big misses like the 2019 and 2023 primaries are not treated as near-impossible, and a miss in the first round tends to carry over to the runoff.</li>\n      <li><b>The runoff rival.</b> The Peronist nominee is not settled. In each simulation the nominee is Kicillof with a 60% chance and otherwise another Peronist (Massa, the one pollsters test). How Milei would fare against that rival comes from polls that asked both matchups of the same voters, collected every day from the press: so far the difference is small and goes both ways (QSocial and Afiches show Massa doing better than Kicillof against Milei, Trends shows the opposite), so the model adds that uncertainty rather than a fixed penalty. Against non-Peronist rivals the same polls show Milei clearly ahead.</li>\n      <li><b>Result.</b> Milei's chance is the share of simulations he wins. The model also reports how often he wins in the first round, how often there is a runoff, and how the odds change if LLA and the PRO run on a single ticket.</li>",
      "idx.fSimLimits": "Its limits: parties other than LLA and Peronismo are assumed not to reach the runoff, the 60% chance that Kicillof is the nominee is a judgment call, and the size of polling errors comes from only three presidential cycles.",
      "idx.fBlend": "Blend model",
      "idx.fBlendIntro": "A simpler and faster read that averages three probabilities, with weights that shift toward the polls as the election approaches.",
      "idx.fBlendList": "<li><b>Polls.</b> The chance that Milei's two-way runoff share ends above 50%, given the same polling error and drift as above. It uses the same runoff average as the Simulation model: EncuestAR's table plus the Milei–Kicillof polls reported in the press, so both models always read the latest poll.</li>\n      <li><b>Fundamentals (machine learning).</b> A ridge-regularised logistic regression trained on 78 Latin American presidential elections since 2003. It predicts whether the governing party keeps the presidency from the president's approval in the last Latinobarómetro wave fielded before the vote (under that same president) and whether the president is on the ballot, letting the payoff from running depend on approval: of the 18 sitting presidents who ran, all 16 with approval above 45% won, while Macri in 2019 (23%) and Bolsonaro in 2022 (42%) lost. Validated out of sample, each election predicted by a model that never saw it, it calls 83% of them correctly. Today it takes Milei's approval average and the fact that he can run. The model is refitted on 400 resamples of the elections and the forecast is their average; how much those refits disagree measures how well history pins down a president in Milei's position.</li>\n      <li><b>Market.</b> Polymarket's price for Milei, with a fixed 20% weight.</li>",
      "idx.fBlendP1": "The three are averaged on the log-odds scale. Of the 80% not given to the market, fundamentals would weigh about two-thirds a year out and almost nothing on election eve; that share is then scaled by how precise they are for this case (one over the variance of the refits, relative to a typical training election), and whatever they give up goes to the polls. Few presidents have run for re-election with approval as low as Milei's, so today the fundamentals carry little weight.",
      "idx.fBlendP2": "Both lines are rebuilt for every past day using only the data available that day, so they show what each model would have said in real time. A 55% chance is not a prediction that Milei wins: it means that in races like this one, the favourite still loses almost half the time.",
      "idx.pt": "pt",
      "idx.pts": "pts",
      "idx.kpiUp": "+{d} {u} in a week",
      "idx.kpiDown": "−{d} {u} in a week",
      "idx.kpiSame": "unchanged in a week",
      "idx.standApp": "approval of Milei’s government averages <b>{v}%</b>",
      "idx.standRunoff": "a Milei–Kicillof runoff polls at <b>{m}–{k}</b>",
      "idx.standWin": "our simulation model gives him a <b>{p}%</b> chance of winning in 2027",
      "idx.standAnd": ", and ",
      "idx.blendModel": "Blend model",
      "idx.simModel": "Simulation model",
      "idx.fcStats": "Simulation model, {n} simulated elections: Milei wins outright in the first round <b>{a}</b> · there is a runoff <b>{b}</b>{c} · overall chance if LLA and PRO run together <b>{d}</b>",
      "idx.fcStatsRunoff": " · Milei wins the runoff, if there is one, <b>{x}</b>",
      "idx.archived": " · archived",
      "idx.press": " · press",
      "idx.avgName": "{n} avg",
      "idx.pollAvg": "{n} poll-average",
      "idx.mileiLead": "Milei lead",
      "idx.avgLead": "Average lead vs. {r}",
      "idx.leadAxis": "Milei lead, points",
      "idx.tie": "Tie",
      "idx.undecided": "Undecided",
      "idx.avgShort": "(avg)",
      "idx.approve": "Approve",
      "idx.disapprove": "Disapprove",
      "idx.apprPollHover": " %{y:.1f}% raw · %{customdata[2]:.1f}% house-adjusted<br>weight %{customdata[3]:.2f}%{customdata[4]}",
      "idx.average": "average",
      "idx.band90": "90% of new polls:",
      "idx.month": "Month",
      "idx.monthsInOffice": "Months in office",
      "idx.majority": "50% · majority",
      "idx.impliedAxis": "Implied vote intention (ICG × 20)",
      "idx.impliedEq": "Implied = actual",
      "idx.linFit": "Linear fit (r = {r})",
      "idx.fitHover": "Fit: vote = {a} + {b} × implied<br>r = {r} · n = {n}",
      "idx.presidential": "Presidential (1st round)",
      "idx.midterm": "Midterm (Deputies)",
      "idx.ivHover": "Implied (ICG × 20) %{x:.1f}% · actual vote %{y:.1f}%",
      "idx.mileiLatest": "Milei, latest ICG",
      "idx.mileiNow": "Milei now",
      "idx.nowHover": "<b>Latest ICG ({m})</b><br>Implied %{x:.1f}% → fitted incumbent vote %{y:.1f}%",
      "idx.incVote": "Incumbent vote",
      "idx.impliedMonthAxis": "Implied vote in the election month (ICG × 20)",
      "idx.impliedProb": "implied probability",
      "idx.snapshot": "Latest snapshot (live history unavailable offline)"
    }
  });

  // ---------- governors.html
  add({
    es: {
      "gov.pos": "Positiva",
      "gov.neg": "Negativa",
      "gov.ns": "Ns/Nc",
      "gov.nsLong": "No sabe / No contesta",
      "gov.ficha": "Trabajo de campo: {f}; muestra: {s}, online (CAWI); margen de error: {m}.",
      "gov.hoverPos": "Positiva %{x:.1f}%<br>Negativa %{customdata[0]}% · Ns/Nc %{customdata[1]}%<br>Mes anterior %{customdata[2]}%  (%{customdata[3]} pts)",
      "gov.pts": "pts",
      "gov.leadCount": "Milei cayó en {fell} de los 24 distritos. Estaba por delante de Kicillof en {a} en {ma} y en {b} en {mb}."
    },
    en: {
      "gov.title": "Governors and national leaders by province — Argentina 2027",
      "gov.desc": "Ranking of Argentina's 24 governors by positive image, and how Milei, Kicillof and Bullrich are seen in each province. Updated monthly. By Francisco M. Olivero.",
      "gov.ogTitle": "Governors and national leaders by province — Argentina 2027",
      "gov.ogDesc": "Ranking of Argentina's 24 governors by positive image, and how Milei, Kicillof and Bullrich are seen in each province. Updated monthly. By Francisco M. Olivero.",
      "gov.navProv": "By province",
      "gov.h1": "Governors",
      "gov.stand": "Positive image of the 24 provincial governors among their own voters,",
      "gov.hRanking": "Interprovincial ranking of governors, positive image",
      "gov.keyChange": "▲▼ change vs. previous month",
      "gov.hLeaders": "Milei has lost ground in almost every province since February, while Kicillof holds steady",
      "gov.leadersNote": "Positive image of Javier Milei in each province, February vs. November 2026, with Axel Kicillof’s November reading for comparison. Provinces are sorted by how much Milei fell; the figure next to each name is his change in points.",
      "gov.keyFeb": "Milei, Feb. 2026",
      "gov.keyNov": "Milei, Nov. 2026",
      "gov.keyKic": "Kicillof, Nov. 2026",
      "gov.hProv": "Positive image of Milei, Kicillof and Bullrich, province by province",
      "gov.provNote": "Every CB measurement so far: February, June, September and November 2026. Bullrich was measured for the first time in November. Each panel uses the same 0–70% scale.",
      "gov.src2": "<b>CB Global Data</b>, ranking of positive image by province for Javier Milei and Axel Kicillof (February, June, September and November 2026 reports) and Patricia Bullrich (November 2026), about 24,600 online interviews per wave, 880–1,180 per province. These are the only CB reports since November 2025 that include the province-by-province measurement; the data are in <code>provincial_image_CB.csv</code>.",
      "gov.pos": "Positive",
      "gov.neg": "Negative",
      "gov.ns": "Don’t know",
      "gov.nsLong": "Don’t know / NA",
      "gov.ficha": "Fieldwork {f}; sample {s}, online (CAWI); margin of error {m}.",
      "gov.hoverPos": "Positive %{x:.1f}%<br>Negative %{customdata[0]}% · NA %{customdata[1]}%<br>Prev month %{customdata[2]}%  (%{customdata[3]} pts)",
      "gov.pts": "pts",
      "gov.leadCount": "Milei fell in {fell} of 24 districts. He was ahead of Kicillof in {a} in {ma} and in {b} in {mb}."
    }
  });

  // ---------- latam.html
  add({
    es: {
      "lat.lastPoll": " · última encuesta: {m}",
      "lat.rankHover": "%{x:.1f}% aprueba (promedio)<br>%{customdata[0]} encuestas · última: %{customdata[1]}",
      "lat.avgHover": "{s}: promedio",
      "lat.loadError": "No se pudo cargar el archivo de datos latam_approval.json. Ejecutá una vez la acción “Update Latin America approval” y recargá.",
      "lat.canRun": "El presidente puede presentarse",
      "lat.newCand": "El partido lleva un candidato nuevo",
      "lat.fcHover": "%{x:.0f}% de chance de que gane el oficialismo<br>Aprobación %{customdata[0]}% · %{customdata[1]}<br>%{customdata[2]} años para la elección",
      "lat.noPolls": "Todavía no se encontraron encuestas de aprobación de {n}. La búsqueda diaria las suma a medida que se publican."
    },
    en: {
      "lat.title": "Latin America Presidential Approval",
      "lat.desc": "Presidential approval across Latin America, averaged from pollsters, Wikipedia poll tables and the press, updated daily. By Francisco M. Olivero.",
      "lat.ogTitle": "Latin America presidential approval",
      "lat.ogDesc": "Presidential approval across Latin America, averaged from pollsters, Wikipedia poll tables and the press, updated daily. By Francisco M. Olivero.",
      "lat.navForecast": "Forecast",
      "lat.stand": "How the region’s presidents are rated at home, averaged from the approval polls reported in each country’s press. Updated every day.",
      "lat.hRank": "Presidential approval, latest average",
      "lat.hForecast": "Chance that the governing party keeps the presidency at the next election",
      "lat.fcNote": "This is not a forecast of the president personally: it is the chance that the party in power wins the next presidential election, whoever its candidate is. It comes from a model trained on 78 Latin American presidential elections since 2003, which links the outcome to the president's approval (Latinobarómetro, last wave before the vote) and to whether the president is on the ballot; the effect of running depends on approval, since popular incumbents who run almost always win and unpopular ones have lost. Darker blue bars mark presidents who can run again; Argentina is in navy. Elections more than a year away are pulled toward the historical rate (45% of governing parties keep power), because approval today says less about a vote five years out.",
      "lat.srcList": "\n      <li><b>Pollsters’ own releases</b>: every Cadem and Criteria wave (Chile), read from the PDFs they publish; CID Gallup’s weekly bulletins (Central America); Mitofsky’s monthly ranking of leaders’ approval.</li>\n      <li><b>Wikipedia</b> polling tables for Mexico and El Salvador.</li>\n      <li><b>Google News</b>, searched daily in each country’s edition and by pollster name. A poll is kept when the headline names the sitting president and gives an approval share; headlines that do not name the pollster count at half weight. Regional rankings are read too: CB Consultora (positive image), Mitofsky’s ranking of leaders’ approval and AtlasIntel’s Latam Pulse. Press reports are usually placed four days before publication.</li>\n      <li><b>Average</b>: Gaussian-kernel poll average with a 21-day bandwidth; a pollster publishing several times a month counts as one voice in that month.</li>\n      <li><b>Argentina</b>: the monitor’s own approval average (<a href=\"index.html#approval\">Milei approval</a>).</li>\n    ",
      "lat.lastPoll": " · last poll {m}",
      "lat.rankHover": "%{x:.1f}% approve (average)<br>%{customdata[0]} polls · last %{customdata[1]}",
      "lat.avgHover": "{s} average",
      "lat.loadError": "The data file latam_approval.json could not be loaded. Run the “Update Latin America approval” action once, then reload.",
      "lat.canRun": "President can run",
      "lat.newCand": "Party runs a new candidate",
      "lat.fcHover": "%{x:.0f}% chance the governing party wins<br>Approval %{customdata[0]}% · %{customdata[1]}<br>%{customdata[2]} years to the election",
      "lat.noPolls": "No approval polls for {n} found yet. The daily search adds them as they are published."
    }
  });

  // ---------- economy.html
  add({
    es: {
      "eco.goods": "Bienes",
      "eco.hDem": "%{customdata[0]}: US$ %{customdata[1]} mil millones<br>Últimos 12 meses: %{customdata[2]}",
      "eco.hCred": "%{customdata[0]}<br>Interanual, descontada la inflación: %{customdata[1]}%",
      "eco.srcCred": "BCRA e INDEC",
      "eco.debtNote": "En todo 2027 vencen US$ {t} mil millones. No hay préstamos de bancos al BCRA (repos) en el calendario porque en julio de 2026 los refinanció hasta septiembre de 2028. Deuda del Tesoro al {d}.",
      "eco.debt_bonds": "Bonos",
      "eco.debt_bopreal": "BOPREAL",
      "eco.debt_official": "Bilaterales y multilaterales",
      "eco.debt_imf": "FMI",
      "eco.hDebt": "{k}: US$ %{customdata[0]} mil millones<br>Total de %{customdata[1]}: %{customdata[2]}",
      "eco.srcDebt": "Sec. de Finanzas y BCRA",
      "eco.loadErrorD": "No se pudieron cargar los datos de deuda.",
      "eco.wagesNote": "El privado no registrado termina en {a} aunque el INDEC ya publicó el dato de {b}: el propio INDEC aclara que esa serie muestra los salarios de cinco meses antes.",
      "eco.usdRetail": "Minorista",
      "eco.usdWholesale": "Mayorista",
      "eco.xt_current": "Total",
      "eco.xt_goods": "Bienes",
      "eco.xt_services": "Servicios",
      "eco.xt_income": "Intereses",
      "eco.xl_income": "Intereses y utilidades",
      "eco.others": "El {d}, el euro cotizó a {e} pesos; el real, a {r}, y el yuan, a {y}.",
      "eco.hRes": "US$ %{customdata} millones",
      "eco.hBuy": "%{customdata[0]}: US$ %{customdata[1]} millones",
      "eco.toDay": "{m}, hasta el día {d}",
      "eco.kUsd": "Dólar mayorista",
      "eco.kUsdP": "{d} · minorista ${v}",
      "eco.kRes": "Reservas brutas, miles de millones de US$",
      "eco.kResP": "{d} · {v} en 30 días",
      "eco.kExt": "Cuenta corriente cambiaria, miles de millones de US$",
      "eco.kExtP": "12 meses a {m}",
      "eco.loadErrorB": "No se pudieron cargar los datos del Banco Central. Recargá la página en unos minutos.",
      "eco.services": "Servicios",
      "eco.hGS": "%{customdata[0]}% (interanual %{customdata[1]}%)",
      "eco.x_agro": "Agro",
      "eco.x_industry": "Industria",
      "eco.x_energy": "Petróleo",
      "eco.x_mining": "Minería",
      "eco.x_undisclosed": "Sin sector",
      "eco.hExp": "%{customdata[0]} (en el mes %{customdata[1]})",
      "eco.credit": "Fuente: {s}. Elaboración: Francisco Olivero",
      "eco.gov": "Asume Milei",
      "eco.general": "Nivel general",
      "eco.core": "Núcleo",
      "eco.poverty": "Pobreza",
      "eco.indigence": "Indigencia",
      "eco.w_private": "Privado registrado",
      "eco.w_public": "Público",
      "eco.w_informal": "Privado no registrado",
      "eco.e_private": "Privado",
      "eco.e_public": "Público",
      "eco.e_informal": "Informal",
      "eco.sem1": "1.er semestre de {y}",
      "eco.sem2": "2.º semestre de {y}",
      "eco.hInfl": "Nivel general: %{customdata[1]}%<br>Interanual: %{customdata[2]}%",
      "eco.hEmae": "Índice: %{customdata[0]}<br>Mensual: %{customdata[1]}%<br>Interanual: %{customdata[2]}%",
      "eco.hIcc": "<b>ICC: %{customdata[0]}</b><br>Situación personal: %{customdata[1]}<br>Situación macroeconómica: %{customdata[2]}<br>Bienes durables e inmuebles: %{customdata[3]}",
      "eco.sSectorsM": "{m} frente a {a}. Cada barra es la variación del nivel de actividad del sector en un año.",
      "eco.kInfl": "Inflación mensual",
      "eco.kInflP": "{m} · {y}% interanual",
      "eco.kWages": "Salario real registrado",
      "eco.kWagesP": "{m}, frente a nov 2023",
      "eco.kEmae": "Actividad, interanual",
      "eco.kEmaeP": "{m} · {v}% en el mes",
      "eco.kPov": "Pobreza",
      "eco.kPovP": "{s} · indigencia {v}%",
      "eco.kIcc": "Confianza del consumidor",
      "eco.kIccP": "{m} · {v} puntos en el mes",
      "eco.loadError": "No se pudieron cargar los datos de economy.json. Recargá la página en unos minutos.",
      "eco.secA": "Agro",
      "eco.secB": "Pesca",
      "eco.secC": "Minas y canteras",
      "eco.secD": "Industria",
      "eco.secE": "Electricidad, gas y agua",
      "eco.secF": "Construcción",
      "eco.secG": "Comercio",
      "eco.secH": "Hoteles y restaurantes",
      "eco.secI": "Transporte y comunicaciones",
      "eco.secJ": "Finanzas",
      "eco.secK": "Inmobiliarias y empresariales",
      "eco.secL": "Administración pública",
      "eco.secM": "Enseñanza",
      "eco.secN": "Salud y servicios sociales",
      "eco.secO": "Otros servicios"
    },
    en: {
      "eco.title": "Argentina Economic Monitor",
      "eco.desc": "Inflation, wages, the dollar, reserves, the external sector, activity and poverty in Argentina, with official data from INDEC, the central bank and Universidad Di Tella. By Francisco M. Olivero.",
      "eco.ogTitle": "Argentina economic monitor",
      "eco.ogDesc": "Inflation, wages, the dollar, reserves, the external sector, activity and poverty in Argentina, with official data from INDEC, the central bank and Universidad Di Tella. By Francisco M. Olivero.",
      "eco.stand": "Prices, wages, activity, the dollar, reserves, the external sector, poverty and consumer confidence in Argentina, with the latest official figure for each series.",
      "eco.nInfl": "Inflation",
      "eco.nWages": "Wages",
      "eco.nSectors": "Sectors",
      "eco.nPov": "Poverty",
      "eco.nIcc": "Confidence",
      "eco.goods": "Goods",
      "eco.tUsd": "Official dollar",
      "eco.sUsd": "Pesos per dollar, every business day since January 2023.",
      "eco.keyUsd": "<span><i style=\"background:#2F6FA8\"></i>Retail (average across banks, selling rate)</span><span><i style=\"background:#0F2238\"></i>Wholesale (BCRA reference rate)</span>",
      "eco.tRes": "Central bank international reserves",
      "eco.sRes": "Gross reserves, billions of dollars, daily.",
      "eco.tBuy": "Net dollar purchases by the central bank",
      "eco.sBuy": "Millions of dollars per month. Above zero, the central bank bought more than it sold.",
      "eco.tExt": "External sector: where dollars come in and go out",
      "eco.sExt": "Current account of the foreign exchange balance, billions of dollars, total over the last 12 months. Above zero, more dollars came in than went out.",
      "eco.keyExt": "<span><i style=\"background:#0F2238\"></i>Total</span><span><i style=\"background:#24875A\"></i>Goods</span><span><i style=\"background:#C2701C\"></i>Services</span><span><i style=\"background:#C8443A\"></i>Interest and profits</span>",
      "eco.nUsd": "Dollar",
      "eco.nRes": "Reserves",
      "eco.nBuy": "BCRA purchases",
      "eco.nExt": "External sector",
      "eco.tDem": "Dollar purchases by the private sector",
      "eco.sDem": "Net purchases by individuals and companies to save or invest abroad, billions of dollars per month. Below zero, they sold more than they bought.",
      "eco.tCred": "Peso credit to the private sector",
      "eco.sCred": "Bank loans to households and companies, after inflation. November 2023 = 100.",
      "eco.nDem": "Dollar purchases",
      "eco.nCred": "Credit",
      "eco.hDem": "%{customdata[0]}: US$ %{customdata[1]} billion<br>Last 12 months: %{customdata[2]}",
      "eco.hCred": "%{customdata[0]}<br>Year on year, after inflation: %{customdata[1]}%",
      "eco.srcCred": "BCRA and INDEC",
      "eco.nDebt": "Debt",
      "eco.tDebt": "Dollar debt payments due in 2027",
      "eco.sDebt": "Principal and interest due each month, billions of US dollars. The figure above each bar is the month’s total.",
      "eco.keyDebt": "<span><i style=\"background:#B5324B\"></i>Bonares, Globales and other bonds</span><span><i style=\"background:#DE9A2C\"></i>BOPREAL</span><span><i style=\"background:#2FA0B5\"></i>Bilateral and multilateral lenders</span><span><i style=\"background:#3A5FB0\"></i>IMF</span>",
      "eco.debtNote": "US$ {t} billion falls due in 2027 as a whole. There are no bank loans to the central bank (repos) in the calendar because in July 2026 it refinanced them to September 2028. Treasury debt as of {d}.",
      "eco.debt_bonds": "Bonds",
      "eco.debt_bopreal": "BOPREAL",
      "eco.debt_official": "Bilateral and multilateral",
      "eco.debt_imf": "IMF",
      "eco.hDebt": "{k}: US$ %{customdata[0]} billion<br>Total for %{customdata[1]}: %{customdata[2]}",
      "eco.srcDebt": "Finance Secretariat and BCRA",
      "eco.loadErrorD": "The debt data could not be loaded.",
      "eco.wagesNote": "The unregistered private line ends in {a} although INDEC has already published {b}: INDEC itself states that this series shows wages from five months earlier.",
      "eco.usdRetail": "Retail",
      "eco.usdWholesale": "Wholesale",
      "eco.xt_current": "Total",
      "eco.xt_goods": "Goods",
      "eco.xt_services": "Services",
      "eco.xt_income": "Interest",
      "eco.xl_income": "Interest and profits",
      "eco.others": "On {d}, the euro traded at {e} pesos, the Brazilian real at {r} and the yuan at {y}.",
      "eco.hRes": "US$ %{customdata} million",
      "eco.hBuy": "%{customdata[0]}: US$ %{customdata[1]} million",
      "eco.toDay": "{m}, up to day {d}",
      "eco.kUsd": "Wholesale dollar",
      "eco.kUsdP": "{d} · retail ${v}",
      "eco.kRes": "Gross reserves, US$ billions",
      "eco.kResP": "{d} · {v} in 30 days",
      "eco.kExt": "FX current account, US$ billions",
      "eco.kExtP": "12 months to {m}",
      "eco.loadErrorB": "The central bank data could not be loaded. Reload the page in a few minutes.",
      "eco.services": "Services",
      "eco.hGS": "%{customdata[0]}% (year on year %{customdata[1]}%)",
      "eco.x_agro": "Farming",
      "eco.x_industry": "Industry",
      "eco.x_energy": "Oil",
      "eco.x_mining": "Mining",
      "eco.x_undisclosed": "No sector",
      "eco.hExp": "%{customdata[0]} (in the month %{customdata[1]})",
      "eco.nGS": "Goods and services",
      "eco.nExp": "Exports",
      "eco.tGS": "Goods and services inflation",
      "eco.sGS": "Monthly change of each group in the national CPI, since January 2023.",
      "eco.keyGS": "<span><i style=\"background:#2F6FA8\"></i>Goods</span><span><i style=\"background:#C8443A\"></i>Services</span>",
      "eco.tExp": "Goods exports by sector",
      "eco.sExp": "Billions of dollars, total over the last 12 months.",
      "eco.keyExp": "<span><i style=\"background:#24875A\"></i>Farming and food</span><span><i style=\"background:#2F6FA8\"></i>Manufacturing</span><span><i style=\"background:#0F2238\"></i>Oil and energy</span><span><i style=\"background:#C2701C\"></i>Mining</span><span><i style=\"background:#9AA7B4\"></i>No sector (withheld)</span>",
      "eco.credit": "Source: {s}. Chart: Francisco Olivero",
      "eco.gov": "Milei takes office",
      "eco.general": "Headline",
      "eco.core": "Core",
      "eco.poverty": "Poverty",
      "eco.indigence": "Extreme poverty",
      "eco.w_private": "Private, registered",
      "eco.w_public": "Public",
      "eco.w_informal": "Private, unregistered",
      "eco.e_private": "Private",
      "eco.e_public": "Public",
      "eco.e_informal": "Informal",
      "eco.sem1": "H1 {y}",
      "eco.sem2": "H2 {y}",
      "eco.hInfl": "Headline: %{customdata[1]}%<br>Year on year: %{customdata[2]}%",
      "eco.hEmae": "Index: %{customdata[0]}<br>Monthly: %{customdata[1]}%<br>Year on year: %{customdata[2]}%",
      "eco.hIcc": "<b>ICC: %{customdata[0]}</b><br>Personal situation: %{customdata[1]}<br>Macroeconomic situation: %{customdata[2]}<br>Durables and housing: %{customdata[3]}",
      "eco.sSectorsM": "{m} against {a}. Each bar is the change in the sector’s activity over one year.",
      "eco.kInfl": "Monthly inflation",
      "eco.kInflP": "{m} · {y}% year on year",
      "eco.kWages": "Real registered wage",
      "eco.kWagesP": "{m}, against Nov 2023",
      "eco.kEmae": "Activity, year on year",
      "eco.kEmaeP": "{m} · {v}% on the month",
      "eco.kPov": "Poverty",
      "eco.kPovP": "{s} · extreme poverty {v}%",
      "eco.kIcc": "Consumer confidence",
      "eco.kIccP": "{m} · {v} points on the month",
      "eco.loadError": "The data in economy.json could not be loaded. Reload the page in a few minutes.",
      "eco.tInfl": "Monthly inflation",
      "eco.sInfl": "Change in the national CPI from the previous month, since January 2023.",
      "eco.keyInfl": "<span><i style=\"background:#75AADB\"></i>Headline</span><span><i style=\"background:#0F2238\"></i>Core (excluding regulated and seasonal prices)</span>",
      "eco.tWages": "Purchasing power of wages, by type of employment",
      "eco.sWages": "Wage index after inflation. November 2023 = 100: above 100, wages buy more than they did that month; below, less.",
      "eco.keyWages": "<span><i style=\"background:#2F6FA8\"></i>Private, registered</span><span><i style=\"background:#C2701C\"></i>Public</span><span><i style=\"background:#24875A\"></i>Private, unregistered</span>",
      "eco.tEmae": "Economic activity (EMAE)",
      "eco.sEmae": "Seasonally adjusted index, 2004 = 100.",
      "eco.tSectors": "Activity by sector",
      "eco.sSectors": "Change from the same month a year earlier.",
      "eco.tPov": "Poverty and extreme poverty",
      "eco.sPov": "Share of people in the 31 urban areas INDEC surveys, by half-year.",
      "eco.keyPov": "<span><i style=\"background:#2F6FA8\"></i>Poverty</span><span><i style=\"background:#C8443A\"></i>Extreme poverty (indigencia)</span>",
      "eco.tIcc": "Consumer confidence (ICC)",
      "eco.sIcc": "Universidad Di Tella index, 0 to 100. Higher means more confidence.",
      "eco.srcList": "\n      <li><b>INDEC</b>, through its <a href=\"https://api.indec.gob.ar/\" target=\"_blank\" rel=\"noopener\">official API</a>: consumer price index (national, December 2016 base), wage index, monthly economic activity estimator (EMAE, total and by sector), goods exports and the incidence of poverty and extreme poverty (EPH household survey). The latest figures are usually provisional and INDEC revises them.</li>\n      <li><b>Central bank (BCRA)</b>, through its <a href=\"https://www.bcra.gob.ar/apis-banco-central/\" target=\"_blank\" rel=\"noopener\">official APIs</a>: reserves, retail and wholesale exchange rates, foreign currency purchases, loans and the foreign exchange balance. The latest daily figure is usually one to five days old; the foreign exchange balance comes out one or two months later.</li>\n      <li><b>Dollar</b>: these are official rates. The BCRA's APIs do not include the MEP, blue-chip swap or informal rates.</li>\n      <li><b>Reserves</b>: gross, that is, before subtracting the central bank's dollar debts or the dollar deposits that banks hold there. They also move with debt payments, loans and the price of gold, so they do not rise one for one with purchases.</li>\n      <li><b>External sector</b>: the foreign exchange balance counts dollars that went through the official market when they were collected or paid. The goods balance therefore differs from INDEC's trade balance, which records shipments. The total also includes current transfers, which are very small.</li>\n      <li><b>Dollar purchases</b>: banknotes and foreign currency bought and sold without a stated purpose by the non-financial private sector, from the foreign exchange balance. It covers only the official market, whose access limits changed many times over the period.</li>\n      <li><b>Credit</b>: own calculation, the monthly average of peso loans to the private sector (BCRA) divided by the CPI, with November 2023 equal to 100. Dollar loans are not included.</li>\n      <li><b>Debt payments</b>: <a href=\"https://www.argentina.gob.ar/economia/finanzas/datos-trimestrales-de-la-deuda\" target=\"_blank\" rel=\"noopener\">Finance Secretariat</a>, monthly profile published every quarter, so it leaves out anything issued or paid early after that date. It counts debt in foreign currency. Bonds include those held by public bodies, because that figure is not published by month: this is why the total is higher than that of consultancies that subtract them. Treasury bills held by the public sector itself, guarantees and loans from commercial banks are left out.</li>\n      <li><b>BOPREAL</b>: own calculation from the outstanding stock reported by the central bank and the terms of each series. Series 1 repays half of its principal on 30 April and the other half on 31 October 2027. Interest on the central bank’s repos is not counted, because it does not publish their payment calendar.</li>\n      <li><b>Universidad Torcuato Di Tella</b>: Consumer Confidence Index (ICC), from the series published on <a href=\"https://datos.gob.ar/\" target=\"_blank\" rel=\"noopener\">datos.gob.ar</a>.</li>\n      <li><b>Purchasing power</b>: own calculation, the wage index divided by the CPI, with November 2023 (the last full month before the change of government) equal to 100. INDEC does not publish this figure.</li>\n      <li><b>Unregistered wages</b>: INDEC states that this series lags by five months, because it comes from moving quarterly averages of the household survey. Each value is therefore compared with prices five months earlier, and its line ends before the other two. It also comes from a household survey rather than company records, so it is less precise.</li>\n      <li><b>Exports</b>: INDEC, foreign trade in goods, in current dollars and excluding services. Farming and food adds primary products and agricultural manufactures, fishing included. Mining adds precious metals and metal ores; lithium stays in manufacturing, because INDEC publishes it within chemicals. INDEC withholds the sector of some sales for statistical secrecy (grey line), so every sector exports somewhat more than shown. For fuels the withheld share has fallen over the years: the line shows 64% of those sales in 2019 and 84% in 2025, so it overstates their growth.</li>\n      <li><b>Poverty</b>: the second half of 2019 excludes Gran Resistencia and the second half of 2020 excludes Ushuaia-Río Grande.</li>\n      <li><b>Updates</b>: the monitor checks the sources every day and changes when a new figure comes out. The dollar, reserves and BCRA purchases are daily; CPI, wages, EMAE, exports, the foreign exchange balance, credit and the ICC are monthly; the debt is quarterly; poverty is half-yearly.</li>\n    ",
      "eco.secA": "Farming",
      "eco.secB": "Fishing",
      "eco.secC": "Mining and quarrying",
      "eco.secD": "Manufacturing",
      "eco.secE": "Electricity, gas and water",
      "eco.secF": "Construction",
      "eco.secG": "Retail and wholesale",
      "eco.secH": "Hotels and restaurants",
      "eco.secI": "Transport and communications",
      "eco.secJ": "Finance",
      "eco.secK": "Real estate and business services",
      "eco.secL": "Public administration",
      "eco.secM": "Education",
      "eco.secN": "Health and social services",
      "eco.secO": "Other services"
    }
  });

  // ---------- europe.html
  add({
    es: {
      "eu.loadError": "No se pudo cargar el archivo de datos europe_approval.json. Ejecutá una vez la acción “Update Europe approval” y recargá."
    },
    en: {
      "eu.title": "Europe Leader Approval",
      "eu.desc": "Approval of European heads of government, averaged from pollsters, Wikipedia poll tables and the press, updated daily. By Francisco M. Olivero.",
      "eu.ogTitle": "Europe leader approval",
      "eu.ogDesc": "Approval of European heads of government, averaged from pollsters, Wikipedia poll tables and the press, updated daily. By Francisco M. Olivero.",
      "eu.stand": "How Europe’s heads of government are rated at home. Updated every day.",
      "eu.hRank": "Approval of the head of government, latest average",
      "eu.srcList": "\n      <li><b>Pollsters’ own releases</b>: ARD-DeutschlandTrend (infratest dimap), the share satisfied with the Chancellor each month; YouGov’s monthly EuroTrack, which asks Britons, French, Germans, Italians and Spaniards whether they have a favourable opinion of their own leader. EuroTrack measures favourability rather than approval and is labelled as such.</li>\n      <li><b>Wikipedia</b> poll tables for the United Kingdom, France, Spain, Italy, Poland and Portugal, where every published poll of the leader or the government is listed.</li>\n      <li><b>Multi-country trackers</b>: Morning Consult’s Global Leader Approval (April 2026 reading) and press reports of it.</li>\n      <li><b>Google News</b>, searched daily in each country’s language and edition and by pollster name. A poll is kept when the headline names the sitting leader and gives the share that approves of, is satisfied with or trusts the leader or the government; voting-intention stories are left out, and headlines that do not name the pollster count at half weight. Headlines about the government rather than the leader count for the country whose edition published them. Press reports are placed four days before publication.</li>\n      <li><b>Question wording varies</b> by country and pollster (approve, satisfied, trust, doing well). Each country’s line mixes its own pollsters, so levels compare better within a country than across countries.</li>\n      <li><b>Average</b>: Gaussian-kernel poll average with a 21-day bandwidth; a pollster publishing several times a month counts as one voice in that month. Countries with fewer than two polls stay off the page until a second one arrives.</li>\n      <li><b>No forecast</b>: unlike the Latin America page, Europe shows approval only.</li>\n    ",
      "eu.loadError": "The data file europe_approval.json could not be loaded. Run the “Update Europe approval” action once, then reload."
    }
  });

  // ---------- forecast.html
  add({
    es: {
      "fc.frpath": "Victorias en primera vuelta: {p}% de las simulaciones; el resto de las victorias de Milei llegan en el balotaje.",
      "fc.xaxis": "Voto de Milei en un balotaje Milei–Kicillof (%)",
      "fc.threshold": "50%: umbral del balotaje",
      "fc.hover": "Milei en el balotaje",
      "fc.chip1": "P = {a}%·encuestas + {b}%·fundamentos",
      "fc.chip2": "20.000 sorteos · t de Student (5)",
      "fc.chip3": "Calibración: error de <b>2023</b>",
      "fc.chip4": "Fundamentos entrenados: <b>2003–2023</b>"
    },
    en: {
      "fc.title": "Assumptions explorer — will Milei win in 2027?",
      "fc.desc": "An assumptions explorer for Argentina's 2027 presidential election: move the polls, the ICG, the weight of each component and the uncertainty, and see how Milei's chance changes. By Francisco M. Olivero.",
      "fc.ogTitle": "Will Milei win in 2027? Forecast assumptions explorer",
      "fc.ogDesc": "An assumptions explorer for Argentina's 2027 presidential election: move the polls, the ICG, the weight of each component and the uncertainty, and see how Milei's chance changes. By Francisco M. Olivero.",
      "fc.kicker": "Argentina 2027 monitor &nbsp;·&nbsp; assumptions explorer v2",
      "fc.h1": "Will Milei <span>win in 2027?</span>",
      "fc.date1": "Polls Monte Carlo <span class=\"mono\">×</span> fundamentals logistic trained on ICG <span class=\"mono\">2003–2023</span>",
      "fc.date2": "Uncertainty calibrated on <span class=\"mono\">2023</span> polling error",
      "fc.notice": "<b>This is a separate assumptions explorer.</b> The monitor’s main forecast is the Simulation model on the <a href=\"index.html#forecast\">home page</a>; to try your own scenarios with that model, use <a href=\"scenario.html\">Build your scenario</a>.",
      "fc.eyebrow": "Own explorer · blended",
      "fc.h2": "Estimated probability Milei wins the 2027 presidency",
      "fc.sub": "Two independent reads, blended. <b>Polls:</b> a Monte Carlo that projects today’s vote intention to election day with fat-tailed uncertainty calibrated to the 2023 polling miss. <b>Fundamentals:</b> a logistic regression trained on every re-election bid since 2003 — the government’s ICG (UTDT confidence index) in the election window vs whether the incumbent coalition held the presidency. Drag any assumption; the headline updates live.",
      "fc.probLabel": "blended probability Milei wins",
      "fc.rowPolls": "Polls Monte Carlo",
      "fc.rowFund": "Fundamentals (ICG logistic)",
      "fc.rowBand": "Runoff share (median · 90%)",
      "fc.lM": "Milei — first-round vote intention",
      "fc.lK": "Kicillof — first-round vote intention",
      "fc.lIcg": "Government ICG (UTDT)",
      "fc.lW": "Weight on polls vs fundamentals",
      "fc.lT": "Runoff transfer to Milei",
      "fc.lS": "Polling + horizon uncertainty",
      "fc.hM": "Dashboard head-to-head ≈ 35; Tendencias snapshot 32.8",
      "fc.hK": "Dashboard head-to-head ≈ 25; Tendencias snapshot 26.3",
      "fc.hIcg": "Drives the fundamentals logistic. Dec-2026 reading: 1.94. Election windows: 2011 → 2.50 (won) · 2019 → 2.04 (lost) · 2023 → 1.17 (lost).",
      "fc.hW": "16 months out, polls deserve limited weight; slide toward 100% as the election nears.",
      "fc.hT": "Share of the non-Milei/non-Kicillof vote breaking to Milei in a runoff. Empirical anchor: incumbents captured 23% (2023) and 40% (2015); the default is capped at the best capture ever observed.",
      "fc.hS": "2023 final-stretch miss ≈ 3.3 pts RMSE; inflated for the ~16-month horizon. Shocks are fat-tailed (Student-t, df 5).",
      "fc.reset": "Reset to data-driven defaults",
      "fc.frpath": "Outright first-round wins: {p}% of simulations; the rest of Milei’s wins come in the runoff.",
      "fc.xaxis": "Milei share in a Milei–Kicillof runoff (%)",
      "fc.threshold": "50% — runoff threshold",
      "fc.hover": "Milei runoff",
      "fc.chip1": "P = {a}%·polls + {b}%·fundamentals",
      "fc.chip2": "20,000 draws · Student-t(5)",
      "fc.chip3": "Calibration: <b>2023</b> poll miss",
      "fc.chip4": "Fundamentals trained: <b>2003–2023</b>"
    }
  });

  // ---------- pollsters.html
  add({
    es: {
      "pol.ol_Positive": "Positiva",
      "pol.ol_Negative": "Negativa",
      "pol.ol_Stable": "Estable",
      "pol.approx": " (aprox.)",
      "pol.missHover": "Margen de la encuesta %{customdata[2]} vs. real %{customdata[3]}<br>(%{customdata[4]} sobre %{customdata[5]})<br>Error %{customdata[7]} pts · %{customdata[6]}",
      "pol.result": "Resultado",
      "pol.missAxis": "Error en el margen, pts (− = ganador subestimado)",
      "pol.chipSys": "<b>{a} de {b}</b> elecciones fueron errores sistémicos",
      "pol.chipPolls": "Encuestas: <b>{n}</b>",
      "pol.chipMed": "|Error| mediano: <b>{v} pts</b>",
      "pol.rateHover": "Puntaje %{customdata[7]} (bruto %{customdata[2]}, %{customdata[1]} elecciones)<br>|Error| promedio %{customdata[3]} pts · sesgo %{customdata[6]}<br>Perspectiva %{customdata[4]} · peso %{customdata[5]}",
      "pol.rateAxis": "Puntos de error en el margen frente a sus pares (← mejor)",
      "pol.better": "Mejor que el mercado",
      "pol.worse": "Peor que el mercado",
      "pol.grade": "Nota",
      "pol.chipRated": "Calificadas: <b>{n}</b> consultoras",
      "pol.chipInv": "Grado de inversión: <b>{n}</b>",
      "pol.chipK": "Contracción k = <b>{k}</b>",
      "pol.chipProv": "Provisorias (1 elección): <b>{n}</b>, en la tabla",
      "pol.thead1": "<thead><tr><th>Consultora</th><th>Nota</th><th>Perspectiva</th><th>Elecciones</th><th>Puntaje</th><th>|Error| prom.</th><th>Sesgo propio</th><th>Peso</th><th>Última elección</th><th>2026</th></tr></thead>",
      "pol.divSpec": "De acá para abajo: grado especulativo (BB o inferior)",
      "pol.active": "activa",
      "pol.unrated": "<b>Publican en 2026 sin historial en la víspera de una elección nacional</b> (peso 1,0): {list}. Entran en el ranking apenas se suma a los datos una elección que hayan encuestado.",
      "pol.thead2": "<thead><tr><th>#</th><th>Consultora</th><th>Nota</th><th>z</th><th>Desempeño</th><th>Ajustado</th><th>Influencia</th><th>Puntos</th><th>Elecciones</th><th>Encuestas, 10 años</th></tr></thead>",
      "pol.divNoGrade": "De acá para abajo: todavía sin historial suficiente para una letra (hacen falta {p}+ encuestas en diez años y {c}+ elecciones puntuadas)",
      "pol.cohort": "Grupo con nota: <b>{n}</b> consultoras · desempeño ajustado promedio <b>{m}</b> · desvío <b>{sd}</b>",
      "pol.readRow": "<b>Cómo leer una fila.</b> {f} promedia un desempeño de {p} en {n} elecciones; la contracción hacia 50 lo lleva a {a}, que está a {z} desvíos estándar del promedio del grupo, y por eso tiene {g}. Su influencia de {i} le da {pts} puntos.",
      "pol.counts": "{r} elecciones · {f} consultoras"
    },
    en: {
      "pol.kicker": "Argentina 2027 monitor &nbsp;·&nbsp; polling industry",
      "pol.h1": "Pollster ratings — <span>who to believe</span>",
      "pol.updated": "Updated:",
      "pol.track": "Track record:",
      "pol.tMisses": "Industry misses",
      "pol.tRatings": "Ratings",
      "pol.tTable": "Rating table",
      "pol.tScore": "Scorecard",
      "pol.tMethod": "Method",
      "pol.e1": "Election-eve polls · 2015–2023",
      "pol.h2a": "The industry misses together, and in the same direction",
      "pol.lg1": "One firm’s final poll",
      "pol.lg2": "Industry average",
      "pol.lg3a": "Systemic miss (average off by ≥",
      "pol.e2": "Credit-style rating · firms with 2+ contests",
      "pol.h2b": "Relative to its peers, how much does each firm miss?",
      "pol.lgA": "A and above",
      "pol.lgB": "BBB band (investment grade)",
      "pol.lgC": "BB and below (speculative)",
      "pol.lgD": "Raw average before shrinkage",
      "pol.lgE": "Name in blue = publishing in 2026",
      "pol.e3": "All rated firms",
      "pol.e4": "Second view · PollsterGraph method",
      "pol.h2d": "Scorecard: performance, influence, points and grade",
      "pol.mh2": "Scorecard method (PollsterGraph)",
      "pol.sub1": "Each dot is one firm’s final poll before a national contest: how far its margin between the two eventual leaders was from the real one. Zero is the result. When the dots sit on one side of the line, it was not one bad pollster — the whole market got it wrong at once.",
      "pol.sub2": "The score is a firm’s error minus the average error of the other firms polling the same contest, so a year when everyone failed does not sink anyone by itself. Hollow dots are the raw average; filled dots are the rating after shrinking short histories toward the market. Left of zero is better than the market.",
      "pol.sub3": "Weight is what the monitor’s averages use: rated firms average 1.0, and firms with no election-eve track record are left at 1.0. House lean is the firm’s tilt toward (+) or against (−) the Peronist candidate after removing the industry-wide miss. A grade marked “prov.” rests on a single contest.",
      "pol.sub4": "An independent evaluation built the way PollsterGraph builds its global ranking. Each column answers a different question. <b>Performance</b>: how close the firm came in the contests we can score (0–100). <b>Influence</b>: how much polling it has published and how broad its reach is (0–100). <b>Points</b>: the two combined, performance × influence ÷ 100. <b>Grade</b>: where its performance, adjusted for the size of its record, sits against the other firms with enough history. The table is ordered by grade and, within a grade, by points, so no single column explains a firm’s position.",
      "pol.ol1": "\n      <li><b>Polls.</b> For each national contest (PASO, general, runoff) and, since November 2026, three provincial ones (Buenos Aires province governor 2023, Buenos Aires City mayor 2023 and the 2025 Buenos Aires province legislative election), the last poll each firm published with fieldwork ending within <span id=\"m-win\">28</span> days of the vote. Compiled from the Spanish- and English-language Wikipedia poll tables, which cite the original releases. Some 2015 and 2019 entries carry publication rather than fieldwork dates.</li>\n      <li><b>Comparable shares.</b> Poll and result are both re-expressed as shares of the major candidates only (three in first rounds, two in runoffs), which removes undecided, blank and minor-candidate columns that firms report inconsistently.</li>\n      <li><b>Error.</b> Error on the margin between the candidates who actually finished first and second. Negative means the firm underestimated the winner’s lead.</li>\n      <li><b>Relative error.</b> Each poll’s absolute error minus the average absolute error of the other firms in the same contest.</li>\n      <li><b>Shrinkage.</b> A firm’s score is its average relative error multiplied by n / (n + k), with k = <span id=\"m-k\">—</span> estimated from the data (how noisy one contest is versus how much firms genuinely differ). One lucky contest cannot buy a top grade.</li>\n      <li><b>Grade and outlook.</b> AAA ≤ −3 pts, AA ≤ −2, A ≤ −1, BBB+ ≤ −0.33, BBB ≤ +0.33, BBB− ≤ +1, BB ≤ +2, B ≤ +3.5, CCC above. Outlook is the direction the most recent contest moved the score.</li>\n      <li><b>Weight.</b> Proportional to (market error ÷ firm’s expected error)², rescaled to average 1.0 and bounded between 0.5 and 1.6. The approval average on the main monitor uses these weights.</li>\n    ",
      "pol.ol2": "\n      <li><b>Which poll counts.</b> The same election-eve polls as above. The error is the mean absolute error (EMA) between poll and result across the major candidates, in points: a poll at 45% for a candidate who got 47% is 2 points off.</li>\n      <li><b>Performance.</b> Two halves. Objective: 100 × e<sup>−EMA ÷ (<span id=\"sg-scale\">4</span> × difficulty)</sup>, where difficulty is how much the whole industry missed that contest relative to a typical one (never below 1), so a contest in which everyone missed costs less. Comparative: how far the firm’s EMA sits below the average of the other firms in the same contest, turned into a 0–100 scale with the normal curve. A contest with no peers uses only the objective half. Contests are weighted by type (general and runoff 1.0, PASO 0.8, provincial 0.6) and by age, with an <span id=\"sg-hl\">8</span>-year half-life.</li>\n      <li><b>Adjusted performance.</b> Short records are pulled toward a neutral 50: adjusted = n ÷ (n + 8) × performance + 8 ÷ (n + 8) × 50, with n the number of scored contests. With five contests the firm’s own record weighs 38%; with twenty, 71%.</li>\n      <li><b>Grade.</b> Only firms with at least <span id=\"sg-mp\">10</span> polls in the last ten years and <span id=\"sg-mc\">5</span> scored contests get a letter. Their adjusted performance is turned into a z-score within that cohort: A+ from 1.65, A from 1.33, A− from 1.0, B+ 0.67, B 0.33, B− 0, C+ −0.33, C −0.67, C− −1.0, D −1.65, F below. No share of firms is forced into any letter. A missing letter means the record is still too short, not that the firm is bad.</li>\n      <li><b>Influence.</b> Every poll the monitor holds for the firm: the full Wikipedia poll tables for 2019 and 2023 (national, Buenos Aires province and the City), the 2025 Buenos Aires province table, election-eve polls for 2015, and every poll it has published in 2026. National polls count 2, provincial 1.5, municipal 1, times a log-population weight and the same 8-year decay. The sum is mapped to 0–100 with diminishing returns. Influence measures reach, not accuracy.</li>\n    ",
      "pol.p1": "A high grade is a favourable position in this comparison; it is not the probability that the next poll is right, and a performance of 50 does not mean the firm is right half the time. With eleven Argentine contests the cohort with a letter is small, so the grades will move as elections are added.",
      "pol.p2": "Rebuilt by <code>build_pollster_ratings.py</code> from <code>pollster_elections.csv</code>, <code>pollster_polls.csv</code>, <code>pollster_volume.csv</code> and <code>pollster_aliases.csv</code>. Add a new election by appending rows to the two CSVs; the GitHub Action recomputes everything.",
      "pol.p3": "Ratings measure public election-eve vote-intention polls only. A firm’s private work for clients is not captured here, and provincial races are covered only where Wikipedia keeps a poll table.",
      "pol.title": "Pollster ratings — Argentina 2027 Monitor",
      "pol.desc": "Which Argentine pollsters got recent elections right? Accuracy ratings, misses and a scorecard for every firm. By Francisco M. Olivero.",
      "pol.ogTitle": "Pollster ratings — Argentina 2027 Monitor",
      "pol.ogDesc": "Which Argentine pollsters got recent elections right? Accuracy ratings, misses and a scorecard for every firm. By Francisco M. Olivero.",
      "pol.ol_Positive": "Positive",
      "pol.ol_Negative": "Negative",
      "pol.ol_Stable": "Stable",
      "pol.approx": " (approx.)",
      "pol.missHover": "Poll margin %{customdata[2]} vs real %{customdata[3]}<br>(%{customdata[4]} over %{customdata[5]})<br>Error %{customdata[7]} pts · %{customdata[6]}",
      "pol.result": "Result",
      "pol.missAxis": "Margin error, pts (− = winner underestimated)",
      "pol.chipSys": "<b>{a} of {b}</b> contests were systemic misses",
      "pol.chipPolls": "Polls: <b>{n}</b>",
      "pol.chipMed": "Median |error|: <b>{v} pts</b>",
      "pol.rateHover": "Score %{customdata[7]} (raw %{customdata[2]}, %{customdata[1]} contests)<br>Avg |error| %{customdata[3]} pts · lean %{customdata[6]}<br>Outlook %{customdata[4]} · weight %{customdata[5]}",
      "pol.rateAxis": "Points of margin error vs peers (← better)",
      "pol.better": "Better than market",
      "pol.worse": "Worse than market",
      "pol.grade": "Grade",
      "pol.chipRated": "Rated: <b>{n}</b> firms",
      "pol.chipInv": "Investment grade: <b>{n}</b>",
      "pol.chipK": "Shrinkage k = <b>{k}</b>",
      "pol.chipProv": "Provisional (1 contest): <b>{n}</b>, in table",
      "pol.thead1": "<thead><tr><th>Firm</th><th>Grade</th><th>Outlook</th><th>Contests</th><th>Score</th><th>Avg |error|</th><th>House lean</th><th>Weight</th><th>Last contest</th><th>2026</th></tr></thead>",
      "pol.divSpec": "Below here: speculative grade (BB and lower)",
      "pol.active": "active",
      "pol.unrated": "<b>Publishing in 2026 with no national election-eve record yet</b> (weight 1.0): {list}. They enter the ratings as soon as a contest they polled is added to the data.",
      "pol.thead2": "<thead><tr><th>#</th><th>Firm</th><th>Grade</th><th>z</th><th>Performance</th><th>Adjusted</th><th>Influence</th><th>Points</th><th>Contests</th><th>Polls, 10 yrs</th></tr></thead>",
      "pol.divNoGrade": "Below here: not enough history for a letter yet (needs {p}+ polls in ten years and {c}+ scored contests)",
      "pol.cohort": "Cohort with a grade: <b>{n}</b> firms · mean adjusted performance <b>{m}</b> · s.d. <b>{sd}</b>",
      "pol.readRow": "<b>Reading one row.</b> {f} averages a performance of {p} over {n} contests; the shrinkage toward 50 takes it to {a}, which is {z} standard deviations from the cohort mean, hence {g}. Its influence of {i} gives {pts} points.",
      "pol.counts": "{r} contests · {f} firms"
    }
  });

  // ---------- scenario.html (the rest of its text is in scenario.js)
  add({
    es: {

    },
    en: {
      "sc.title": "Build your 2027 scenario — Argentina 2027",
      "sc.desc": "Move the polls, confidence in the government and the Peronist nominee, and see how Milei's chance of winning in 2027 changes in the monitor's forecast model. Share your scenario. By Francisco M. Olivero.",
      "sc.ogTitle": "Build your 2027 scenario — will Milei win?",
      "sc.ogDesc": "Move the polls, confidence in the government and the Peronist nominee, and see how Milei's chance of winning in 2027 changes in the monitor's forecast model. Share your scenario.",
      "sc.navRace": "The race"
    }
  });

  // ---------- fixes after browser testing
  add({
    es: {
      "idx.others": "Otros"
    },
    en: {
      "idx.others": "Others"
    }
  });
})();
