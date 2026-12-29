/* Argentina 2027 monitor: share, download, embed and cite tools for every chart,
   plus one newsletter sign-up box per page.
   Loaded with `defer` on every page. Self-contained: brings its own styles.

   - Share row under each section with an id: native share (touch devices), X, WhatsApp,
     LinkedIn, Telegram, email, copy link; a "More" menu with PNG (1200x675 and 1080x1080,
     branded footer), data download, embed code and citation.
   - Embed mode: page.html?embed=<section-id> shows only that section, with a credit bar,
     and posts its height to the parent page so the iframe can resize itself.
   - Deep links: page.html#<section-id> briefly highlights that section.

   All user-facing text is in STRS (Spanish and English); window.LANG from i18n.js picks one.
   Every link it builds carries ?lang= so a shared chart opens in the sharer's language. */
(function(){
  'use strict';

  // ------------------------------------------------------------------ strings
  // Both languages; window.LANG (set by i18n.js) picks one, English if it is missing.
  var STRS = {
    en: {
      locale: 'en-US',
      siteName: 'Argentina 2027 Monitor',
      siteLong: 'Argentina 2027 Political Monitor',
      siteHost: 'franciscolivero.github.io/ArgentinaPoliticalMonitor',
      author: 'Francisco M. Olivero',
      authorApa: 'Olivero, F. M.',
      newsletter: 'La Gente Pide',
      license: 'CC BY 4.0',
      shareLabel: 'Share',
      shareNative: 'Share…',
      x: 'X', whatsapp: 'WhatsApp', linkedin: 'LinkedIn', telegram: 'Telegram', email: 'Email',
      copyLink: 'Copy link', linkCopied: 'Link copied',
      copyPrompt: 'Copy this:',
      more: 'More',
      moreLabel: 'More options for this chart',
      pngX: 'Download image for X (1200×675)',
      pngSquare: 'Download square image (1080×1080)',
      pngWorking: 'Preparing image…',
      pngFailed: 'Could not create the image. Try again after the chart loads.',
      data: 'Download data',
      embed: 'Embed this chart',
      cite: 'Cite this chart',
      close: 'Close',
      copy: 'Copy', copied: 'Copied',
      embedTitle: 'Embed this chart',
      embedHelp: 'Paste this code into your site or CMS (HTML block). The chart stays up to date and resizes itself. Please keep the credit line.',
      embedSource: 'Source:', embedBy: 'by',
      citeTitle: 'Cite this chart',
      citeApa: 'APA',
      citePlain: 'For news stories',
      citeHelp: 'Data and charts are free to reuse under CC BY 4.0 with credit to the monitor and the newsletter La Gente Pide.',
      via: 'via',
      latest: 'latest',
      top: 'top',
      approve: 'approve', disapprove: 'disapprove',
      pts: ' pts',
      modelEstimate: 'model estimate',
      milei: 'Milei',
      apaType: 'Data set and chart',
      countryTitle: function(country, leader){ return country + ': ' + leader + ' approval'; },
      retrieved: function(d, url){ return 'Retrieved ' + d + ', from ' + url; },
      plainCite: function(title, d, url){
        return 'Source: ' + STR.siteName + ' (Francisco M. Olivero, newsletter La Gente Pide), "' + title + '", ' + url + ', accessed ' + d + '.';
      },
      shareText: function(title, headline){
        return title + (headline ? ' (' + headline + ')' : '') + ' | ' + STR.siteName;
      },
      imgFooter1: 'Argentina 2027 Monitor · franciscolivero.github.io/ArgentinaPoliticalMonitor · Newsletter: La Gente Pide',
      imgFooter2: function(d){ return 'By Francisco M. Olivero · ' + d + ' · Free to share with credit (CC BY 4.0)'; },
      creditMonitor: 'Argentina 2027 Monitor',
      creditSeeFull: 'See full monitor ↗',
      embedMissing: 'This chart is not available. Open the monitor',
      nlTitle: 'Get the monitor in your inbox',
      nlText: 'Every week: the 2027 forecast, the new polls and what moved, in one short email from <b>La Gente Pide</b>. Free.',
      nlFrameTitle: 'Subscribe to La Gente Pide',
      nlAlt: 'Or subscribe on Substack',
      nlAria: 'Newsletter'
    },
    es: {
      locale: 'es-AR',
      siteName: 'Monitor Argentina 2027',
      siteLong: 'Monitor político Argentina 2027',
      siteHost: 'franciscolivero.github.io/ArgentinaPoliticalMonitor',
      author: 'Francisco M. Olivero',
      authorApa: 'Olivero, F. M.',
      newsletter: 'La Gente Pide',
      license: 'CC BY 4.0',
      shareLabel: 'Compartir',
      shareNative: 'Compartir…',
      x: 'X', whatsapp: 'WhatsApp', linkedin: 'LinkedIn', telegram: 'Telegram', email: 'Correo',
      copyLink: 'Copiar enlace', linkCopied: 'Enlace copiado',
      copyPrompt: 'Copiá esto:',
      more: 'Más',
      moreLabel: 'Más opciones para este gráfico',
      pngX: 'Descargar imagen para X (1200×675)',
      pngSquare: 'Descargar imagen cuadrada (1080×1080)',
      pngWorking: 'Preparando la imagen…',
      pngFailed: 'No se pudo crear la imagen. Probá de nuevo cuando termine de cargar el gráfico.',
      data: 'Descargar datos',
      embed: 'Insertar este gráfico',
      cite: 'Citar este gráfico',
      close: 'Cerrar',
      copy: 'Copiar', copied: 'Copiado',
      embedTitle: 'Insertar este gráfico',
      embedHelp: 'Pegá este código en tu sitio o CMS (bloque HTML). El gráfico se mantiene actualizado y ajusta su tamaño solo. Por favor, conservá la línea de crédito.',
      embedSource: 'Fuente:', embedBy: 'de',
      citeTitle: 'Citar este gráfico',
      citeApa: 'APA',
      citePlain: 'Para notas periodísticas',
      citeHelp: 'Los datos y los gráficos se pueden reutilizar libremente bajo licencia CC BY 4.0, citando al monitor y al newsletter La Gente Pide.',
      via: 'vía',
      latest: 'último dato',
      top: 'primero',
      approve: 'aprueba', disapprove: 'desaprueba',
      pts: ' pts',
      modelEstimate: 'estimación del modelo',
      milei: 'Milei',
      apaType: 'Conjunto de datos y gráfico',
      countryTitle: function(country, leader){ return country + ': aprobación de ' + leader; },
      retrieved: function(d, url){ return 'Recuperado el ' + d + ', de ' + url; },
      plainCite: function(title, d, url){
        return 'Fuente: ' + STR.siteName + ' (Francisco M. Olivero, newsletter La Gente Pide), "' + title + '", ' + url + ', consultado el ' + d + '.';
      },
      shareText: function(title, headline){
        return title + (headline ? ' (' + headline + ')' : '') + ' | ' + STR.siteName;
      },
      imgFooter1: 'Monitor Argentina 2027 · franciscolivero.github.io/ArgentinaPoliticalMonitor · Newsletter: La Gente Pide',
      imgFooter2: function(d){ return 'Por Francisco M. Olivero · ' + d + ' · Libre para compartir citando la fuente (CC BY 4.0)'; },
      creditMonitor: 'Monitor Argentina 2027',
      creditSeeFull: 'Ver el monitor completo ↗',
      embedMissing: 'Este gráfico no está disponible. Abrí el monitor',
      nlTitle: 'Recibí el monitor en tu correo',
      nlText: 'Cada semana: el pronóstico 2027, las encuestas nuevas y qué se movió, en un correo breve de <b>La Gente Pide</b>. Gratis.',
      nlFrameTitle: 'Suscribite a La Gente Pide',
      nlAlt: 'O suscribite en Substack',
      nlAria: 'Newsletter'
    }
  };
  var LANG = window.LANG === 'es' ? 'es' : 'en';
  var STR = STRS[LANG];

  // ------------------------------------------------------------------ config
  var SUB = 'https://lagentepide.substack.com';
  var BASE = 'https://franciscolivero.github.io/ArgentinaPoliticalMonitor/';
  var file = location.pathname.split('/').pop() || 'index.html';
  var page = file.replace(/\.html$/, '') || 'index';
  var pageUrl = page === 'index' ? BASE : BASE + file;
  // pageUrl + query string that keeps the language: q('embed=x') -> ...?embed=x&lang=es
  function urlWith(query){ return pageUrl + '?' + (query ? query + '&' : '') + 'lang=' + LANG; }

  // Data behind each chart: page -> section id -> file (relative to the site root).
  // Country sections on latam/europe ("c-xx") are resolved by DATA_PATTERN.
  var DATA = {
    index: {
      forecast: 'charts_data/ar-forecast.csv',
      h2h: 'charts_data/ar-runoff.csv',
      rivals: 'runoff_matchups.csv',
      espacio: 'charts_data/ar-espacio.csv',
      alianza: 'charts_data/ar-alianza.csv',
      approval: 'charts_data/ar-approval.csv',
      icg: 'charts_data/ar-icg.csv',
      'icg-comp': 'charts_data/ar-icg-comp.csv',
      'by-president': 'charts_data/ar-icg-pres.csv',
      implied: 'charts_data/ar-icg-pres.csv',
      'icg-votes': 'charts_data/ar-icg-votes.csv',
      market: 'charts_data/ar-polymarket.csv'
    },
    governors: {
      ranking: 'charts_data/ar-governors.csv',
      leaders: 'charts_data/ar-prov-shift.csv',
      provinces: 'charts_data/ar-prov-latest.csv'
    },
    latam: { ranking: 'charts_data/latam-ranking.csv', forecast: 'charts_data/latam-forecast.csv' },
    europe: { ranking: 'charts_data/europe-ranking.csv' },
    economy: {
      inflation: 'charts_data/ar-eco-cpi.csv',
      'goods-services': 'charts_data/ar-eco-cpi.csv',
      'goods-exports': 'charts_data/ar-eco-exports.csv',
      wages: 'charts_data/ar-eco-wages.csv',
      emae: 'charts_data/ar-eco-emae.csv',
      sectors: 'charts_data/ar-eco-sectors.csv',
      dollar: 'charts_data/ar-bcra-dollar.csv',
      reserves: 'charts_data/ar-bcra-reserves.csv',
      'bcra-purchases': 'charts_data/ar-bcra-purchases.csv',
      external: 'charts_data/ar-bcra-balance.csv',
      'dollar-demand': 'charts_data/ar-bcra-balance.csv',
      credit: 'charts_data/ar-bcra-credit.csv',
      debt: 'charts_data/ar-debt-2027.csv',
      poverty: 'charts_data/ar-eco-poverty.csv',
      icc: 'charts_data/ar-eco-icc.csv'
    },
    forecast: { model: 'charts_data/ar-forecast.csv' },
    pollsters: {
      misses: 'pollster_polls.csv',
      ratings: 'pollster_ratings.json',
      table: 'pollster_ratings.json',
      scorecard: 'pollster_ratings.json'
    }
  };
  var DATA_PATTERN = { latam: 'charts_data/latam-{cc}.csv', europe: 'charts_data/europe-{cc}.csv' };
  // Headline number overrides: return a string, or '' for no headline.
  // `line(gd, opts)` is the generic reader below (latest value of the main line traces).
  var HEADLINE = {
    index: {
      rivals: function(gd){ return line(gd, {suffix: STR.pts, prefix: STR.milei + ' '}); }
    },
    governors: { provinces: function(){ return ''; } },
    economy: { 'bcra-purchases': function(){ return ''; }, external: function(){ return ''; }, inflation: latestPct, poverty: latestPct, 'goods-services': function(){ return ''; } },
    forecast: {
      model: function(){
        var el = document.getElementById('prob'), t = el && el.textContent.trim();
        return t && t !== '—' ? STR.modelEstimate + ': ' + t : '';
      }
    }
  };

  // Latest value of the first trace, with one decimal (inflation and poverty are quoted that way).
  function latestPct(gd){
    var s = lastNum(gd.data[0].y).toFixed(1);
    return STR.latest + ': ' + (LANG === 'es' ? s.replace('.', ',') : s) + '%';
  }

  function dataFor(id){
    var m = DATA[page] || {};
    if(m[id]) return m[id];
    var mm = /^c-([a-z]{2})$/.exec(id);
    if(mm && DATA_PATTERN[page]) return DATA_PATTERN[page].replace('{cc}', mm[1]);
    return null;
  }

  var params = new URLSearchParams(location.search);
  var EMBED = params.get('embed');
  if(EMBED) document.documentElement.classList.add('am-embed');

  // ------------------------------------------------------------------ styles
  var css = ''
    // share row
    + '.am-share{position:relative; display:flex; flex-wrap:wrap; align-items:center; gap:6px 14px; margin:12px 0 0; padding-top:9px; border-top:1px solid #EEF1F5; font-family:Archivo,"Helvetica Neue",Arial,sans-serif; font-size:13px; line-height:1.4; color:#5B6B7C}'
    + '.am-share b{font-weight:600; color:#0F2238}'
    + '.am-share a,.am-share button{font:inherit; color:#2F6FA8; background:none; border:0; padding:6px 4px; cursor:pointer; text-decoration:none; border-radius:2px}'
    + '.am-share a:hover,.am-share button:hover{text-decoration:underline; text-underline-offset:3px}'
    + '.am-share a:focus-visible,.am-share button:focus-visible,.am-panel button:focus-visible,.am-panel textarea:focus-visible{outline:2px solid #2F6FA8; outline-offset:2px}'
    + '.am-share .am-native{color:#fff; background:#2F6FA8; padding:4px 12px; border-radius:999px; font-weight:600}'
    + '.am-share .am-native:hover{text-decoration:none; filter:brightness(1.08)}'
    + '.am-more{position:relative; margin-left:auto}'
    + '.am-more-btn{border:1px solid #DDE3EA !important; padding:3px 10px !important; border-radius:999px !important; color:#0F2238 !important; font-weight:600 !important}'
    + '.am-more-btn:hover,.am-more-btn[aria-expanded="true"]{background:#F3F6F9 !important; text-decoration:none !important}'
    + '.am-menu{position:absolute; right:0; top:calc(100% + 6px); z-index:40; min-width:260px; padding:6px 0; background:#fff; border:1px solid #DDE3EA; border-radius:8px; box-shadow:0 8px 28px rgba(15,34,56,.14)}'
    + '.am-menu[hidden]{display:none}'
    + '.am-menu [role=menuitem]{display:block; width:100%; text-align:left; padding:8px 16px !important; color:#0F2238 !important; font-size:13.5px; white-space:nowrap; border-radius:0 !important}'
    + '.am-menu [role=menuitem]:hover,.am-menu [role=menuitem]:focus{background:#F3F6F9; text-decoration:none !important; outline:none}'
    + '.am-menu [role=menuitem]:focus-visible{box-shadow:inset 3px 0 0 #75AADB}'
    + '.am-menu hr{border:0; border-top:1px solid #DDE3EA; margin:6px 0}'
    + '.am-menu small{color:#6B7178; font-size:12px}'
    + '.am-status{flex-basis:100%; font-size:12.5px; color:#5B6B7C; min-height:0}'
    + '.am-status:empty{display:none}'
    // panel (embed, cite)
    + '.am-panel{margin:10px 0 0; padding:14px 16px 16px; background:#F3F6F9; border:1px solid #DDE3EA; border-left:4px solid #75AADB; border-radius:6px; font-family:Archivo,"Helvetica Neue",Arial,sans-serif; font-size:13.5px; color:#0F2238}'
    + '.am-panel[hidden]{display:none}'
    + '.am-panel h3{margin:0 0 4px; font-size:15px; font-weight:650}'
    + '.am-panel p{margin:0 0 10px; color:#5B6B7C; font-size:13px; line-height:1.45}'
    + '.am-panel label{display:block; margin:10px 0 4px; font-size:12px; font-weight:600; color:#5B6B7C}'
    + '.am-panel textarea{display:block; width:100%; min-height:64px; padding:8px 10px; border:1px solid #DDE3EA; border-radius:4px; background:#fff; color:#0F2238; font:12.5px/1.45 ui-monospace,Menlo,Consolas,monospace; resize:vertical}'
    + '.am-panel .am-cite-text{font-family:Archivo,"Helvetica Neue",Arial,sans-serif; font-size:13.5px}'
    + '.am-panel .am-row{display:flex; justify-content:flex-end; gap:10px; margin-top:6px}'
    + '.am-panel .am-head{display:flex; justify-content:space-between; align-items:baseline; gap:10px}'
    + '.am-panel button{font:inherit; font-size:13px; cursor:pointer; border-radius:999px; padding:4px 12px; border:1px solid #2F6FA8; background:#2F6FA8; color:#fff; font-weight:600}'
    + '.am-panel button.am-x{background:none; border:0; color:#5B6B7C; font-weight:400; padding:2px 4px}'
    + '.card .am-share{margin:0 22px; padding-bottom:14px}'
    + '.card .am-panel{margin:0 22px 16px}'
    // deep-link highlight
    + '@keyframes am-flash{0%,30%{background-color:rgba(117,170,219,.18); box-shadow:0 0 0 12px rgba(117,170,219,.18)} 100%{background-color:rgba(117,170,219,0); box-shadow:0 0 0 12px rgba(117,170,219,0)}}'
    + '@keyframes am-ring{0%,30%{box-shadow:0 0 0 3px #75AADB} 100%{box-shadow:0 0 0 3px rgba(117,170,219,0)}}'
    + '.am-flash{animation:am-flash 2.8s ease-out 1}'
    + '.card.am-flash{animation-name:am-ring}'
    + '@media (prefers-reduced-motion: reduce){.am-flash{animation-duration:4s; animation-timing-function:steps(1,end)}}'
    // newsletter box
    + '.am-nl{margin:34px 0; padding:22px 24px; background:#F3F6F9; border:1px solid #DDE3EA; border-left:4px solid #75AADB; border-radius:6px}'
    + '.am-nl h2{margin:0 0 6px; font-size:20px; line-height:1.2}'
    + '.am-nl p{margin:0 0 14px; color:#5B6B7C; font-size:15px; max-width:60ch}'
    + '.am-nl iframe{display:block; width:100%; max-width:480px; height:150px; border:0; background:transparent}'
    + '.am-nl .am-alt{display:inline-block; margin-top:8px; font-size:13px}'
    // embed mode
    + 'html.am-embed,html.am-embed body{background:#fff !important; min-height:0 !important; height:auto !important}'
    + 'html.am-embed body{visibility:hidden; margin:0}'
    + 'html.am-embed.am-ready body{visibility:visible}'
    + 'html.am-embed [data-am-hide]{display:none !important}'
    + 'html.am-embed .frame{display:block; min-height:0}'
    + 'html.am-embed main{padding:0 14px !important; margin:0 !important; max-width:none !important}'
    + 'html.am-embed .grid{display:block !important}'
    + 'html.am-embed .am-target{padding:12px 0 0 !important; margin:0 !important; border:0 !important; scroll-margin:0}'
    + 'html.am-embed .am-target .card{margin:0; box-shadow:none; border-radius:0; border:0}'
    + 'html.am-embed .am-share,html.am-embed .am-panel,html.am-embed .am-nl{display:none !important}'
    + '.am-credit{display:flex; flex-wrap:wrap; justify-content:space-between; gap:4px 16px; margin:10px 0 0; padding:8px 0 10px; border-top:1px solid #DDE3EA; font:12.5px/1.4 Archivo,"Helvetica Neue",Arial,sans-serif; color:#5B6B7C}'
    + '.am-credit a{color:#2F6FA8; text-decoration:none; font-weight:600}'
    + '.am-credit a:hover{text-decoration:underline}'
    + '.am-credit .am-brand{color:#0F2238}'
    + '.am-credit .am-brand::before{content:""; display:inline-block; width:14px; height:3px; background:#75AADB; margin-right:7px; vertical-align:middle}'
    + '.card .am-credit{margin:0 22px}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var main = document.querySelector('main');
  if(!main) return;

  // ------------------------------------------------------------------ helpers
  function subUrl(campaign, source){
    return SUB + '/subscribe?utm_source=' + (source || 'monitor') + '&utm_medium=web&utm_campaign=' + encodeURIComponent(campaign);
  }
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function clean(s){ return String(s || '').replace(/\s+/g, ' ').trim(); }
  function titleOf(sec){
    var h = sec.querySelector('h2'); if(!h) return '';
    // Country sections have the president in a <span>: "Brazil — Lula da Silva".
    var span = h.querySelector('span');
    if(span){
      var lead = clean(h.firstChild && h.firstChild.nodeType === 3 ? h.firstChild.textContent : '');
      if(lead) return STR.countryTitle(lead, clean(span.textContent).replace(/\s*·.*$/, ''));
    }
    return clean(h.textContent);
  }
  function sectionUrl(id){ return urlWith('') + '#' + id; }
  function today(){ return new Date().toLocaleDateString(STR.locale, {year:'numeric', month:'long', day:'numeric'}); }
  function isoDay(){ return new Date().toISOString().slice(0, 10); }
  function copyText(text, onDone, field){
    function fallback(){
      if(field){ field.focus(); field.select(); try{ if(document.execCommand('copy')){ onDone && onDone(); return; } }catch(e){} }
      window.prompt(STR.copyPrompt, text);
    }
    if(navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function(){ onDone && onDone(); }, fallback);
    else fallback();
  }
  function plotIn(sec){ return sec.querySelector('.js-plotly-plot'); }

  function lastNum(y){
    for(var i = y.length - 1; i >= 0; i--){ var v = y[i]; if(v != null && v !== '' && isFinite(v)) return +v; }
    return null;
  }
  // Latest value of the thickest line trace(s); with two equally thick lines, both.
  function line(gd, opts){
    opts = opts || {};
    var lay = gd.layout || {}, cands = [], maxW = -1;
    (gd.data || []).forEach(function(t){
      if(t.visible === false || t.visible === 'legendonly') return;
      if((t.type || 'scatter') !== 'scatter' || !t.mode || t.mode.indexOf('lines') < 0) return;
      if(!t.y || t.y.length < 3 || lastNum(t.y) == null) return; // skips fit lines and connectors
      var w = (t.line && t.line.width) || 2;
      cands.push({t: t, w: w}); if(w > maxW) maxW = w;
    });
    cands = cands.filter(function(c){ return c.w === maxW; }).slice(0, 2);
    if(!cands.length) return '';
    var suf = opts.suffix != null ? opts.suffix : ((lay.yaxis && lay.yaxis.ticksuffix) || '');
    var approval = cands.length === 2 && !cands[0].t.name && opts.title && /approv|aprob/i.test(opts.title);
    var parts = cands.map(function(c, i){
      var v = fmtNum(lastNum(c.t.y), suf);
      if(approval) return v + ' ' + (i ? STR.disapprove : STR.approve);
      var nm = clean(String(c.t.name || '').replace(/<[^>]+>/g, '')).replace(/\s+(avg|\(promedio\))$/i, '');
      return nm ? nm + ' ' + v : v;
    });
    if(!approval && cands.length === 2 && !cands[0].t.name) parts = parts.slice(0, 1);
    return STR.latest + ': ' + (opts.prefix || '') + parts.join(', ');
  }
  function fmtNum(v, suffix){
    var s = suffix === '%' || Math.abs(v) >= 20 ? String(Math.round(v)) : (Math.abs(v) < 10 ? v.toFixed(2) : v.toFixed(1));
    if(suffix && suffix !== '%' && Math.abs(v) < 10) s = v.toFixed(1);
    if(LANG === 'es') s = s.replace('.', ',');
    return s.replace(/^-/, '−') + (suffix || '');
  }
  function headlineOf(sec){
    var gd = plotIn(sec);
    var hf = HEADLINE[page] && HEADLINE[page][sec.id];
    if(hf){ try{ return hf(gd) || ''; }catch(e){ return ''; } }
    if(!gd || !gd.data) return '';
    var r = line(gd, {title: titleOf(sec)});
    if(r) return r;
    var lay = gd.layout || {};
    var bar = gd.data.filter(function(t){ return t.type === 'bar' && t.visible !== 'legendonly'; })[0];
    if(bar && bar.orientation === 'h' && bar.x && bar.y && bar.x.length){
      var k = 0; for(var j = 1; j < bar.x.length; j++) if(+bar.x[j] > +bar.x[k]) k = j;
      var lab = clean(String(bar.y[k]).replace(/<[^>]+>/g, '').replace(/ · .*$/, '').replace(/^\d+\.\s*/, ''));
      return STR.top + ': ' + lab + ' ' + fmtNum(+bar.x[k], (lay.xaxis && lay.xaxis.ticksuffix) || '');
    }
    return '';
  }

  // ------------------------------------------------------------------ PNG with branded frame
  function wrapLines(ctx, text, maxW, maxLines){
    var words = text.split(' '), lines = [], cur = '';
    words.forEach(function(w){
      var t = cur ? cur + ' ' + w : w;
      if(ctx.measureText(t).width > maxW && cur){ lines.push(cur); cur = w; } else cur = t;
    });
    if(cur) lines.push(cur);
    if(lines.length > maxLines){
      lines = lines.slice(0, maxLines);
      var last = lines[maxLines - 1];
      while(ctx.measureText(last + '…').width > maxW && last.length) last = last.slice(0, -1);
      lines[maxLines - 1] = last + '…';
    }
    return lines;
  }
  // The chart is rasterised as an SVG image, which cannot use web fonts: give every
  // font a system fallback so labels do not drop to a serif face.
  var FALLBACK = ', "Helvetica Neue", Arial, sans-serif';
  function fontFix(o){
    if(Array.isArray(o)) return o.length && typeof o[0] === 'object' ? o.map(fontFix) : o;
    if(!o || Object.prototype.toString.call(o) !== '[object Object]') return o;
    var r = {};
    Object.keys(o).forEach(function(key){
      var v = o[key];
      if(key === 'family' && typeof v === 'string' && !/(sans-serif|monospace|serif)\s*$/.test(v)) r[key] = v + FALLBACK;
      else r[key] = fontFix(v);
    });
    return r;
  }
  function makePng(sec, W, H){
    var gd = plotIn(sec);
    if(!gd || !window.Plotly) return Promise.reject(new Error('no chart'));
    var FONT = 'Archivo, "Helvetica Neue", Arial, sans-serif';
    var square = W === H, pad = square ? 64 : 56;
    var title = titleOf(sec), headline = headlineOf(sec);
    var fontsReady = (document.fonts && document.fonts.load)
      ? Promise.all([document.fonts.load('700 36px Archivo'), document.fonts.load('400 20px Archivo')]).catch(function(){})
      : Promise.resolve();
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    var y, lines, footH = square ? 104 : 88, chartTop, chartH;
    return fontsReady.then(function(){
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#75AADB'; ctx.fillRect(pad, pad - 16, 40, 5);
      y = pad + 32;
      var tSize = square ? 42 : 34;
      ctx.font = '700 ' + tSize + 'px ' + FONT; ctx.fillStyle = '#0F2238'; ctx.textBaseline = 'alphabetic';
      lines = wrapLines(ctx, title, W - 2 * pad, square ? 3 : 2);
      lines.forEach(function(l, i){ ctx.fillText(l, pad, y + i * tSize * 1.15); });
      y += (lines.length - 1) * tSize * 1.15;
      if(headline){
        var hSize = square ? 26 : 22;
        y += hSize * 1.5;
        ctx.font = '400 ' + hSize + 'px ' + FONT; ctx.fillStyle = '#2F6FA8';
        ctx.fillText(wrapLines(ctx, headline.charAt(0).toUpperCase() + headline.slice(1), W - 2 * pad, 1)[0], pad, y);
      }
      chartTop = Math.round(y + 22);
      chartH = H - footH - chartTop - 8;
      // Render the chart a bit smaller and upscale it, so labels stay legible on phones.
      // Tall charts (long rankings) get less upscaling so every label still fits.
      var natural = gd.getBoundingClientRect().height || chartH;
      var k = Math.max(0.75, Math.min(1.3, 1.25 * chartH / natural)), cw = W - 2 * pad + 24;
      var fig = {data: fontFix(gd.data), layout: fontFix(gd.layout || {})};
      fig.layout.margin = Object.assign({}, fig.layout.margin);
      fig.layout.margin.t = (fig.layout.margin.t || 0) + 12;
      return window.Plotly.toImage(fig, {format:'png', width:Math.round(cw / k), height:Math.round(chartH / k), scale:k});
    }).then(function(url){
      return new Promise(function(res, rej){
        var img = new Image();
        img.onload = function(){ res(img); };
        img.onerror = rej;
        img.src = url;
      });
    }).then(function(img){
      ctx.drawImage(img, pad - 12, chartTop, W - 2 * pad + 24, chartH);
      var fy = H - footH;
      ctx.fillStyle = '#DDE3EA'; ctx.fillRect(pad, fy, W - 2 * pad, 1);
      var fSize = square ? 19 : 17;
      ctx.font = '600 ' + fSize + 'px ' + FONT; ctx.fillStyle = '#0F2238';
      ctx.fillText(wrapLines(ctx, STR.imgFooter1, W - 2 * pad, 1)[0], pad, fy + fSize + 16);
      ctx.font = '400 ' + (fSize - 2) + 'px ' + FONT; ctx.fillStyle = '#5B6B7C';
      ctx.fillText(wrapLines(ctx, STR.imgFooter2(today()), W - 2 * pad, 1)[0], pad, fy + 2 * fSize + 26);
      return new Promise(function(res){ canvas.toBlob(res, 'image/png'); });
    });
  }
  function downloadBlob(blob, name){
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }

  // ------------------------------------------------------------------ embed / cite text
  function embedCode(sec){
    var id = sec.id, fid = 'am-' + page + '-' + id;
    var src = urlWith('embed=' + encodeURIComponent(id));
    var h = Math.max(320, Math.round(sec.getBoundingClientRect().height) - 20);
    var link = urlWith('utm_source=embed&utm_medium=credit&utm_campaign=' + encodeURIComponent(id)) + '#' + id;
    return '<iframe id="' + fid + '" src="' + src + '" title="' + esc(titleOf(sec)) + ' | ' + STR.siteName + '" width="100%" height="' + h + '" style="border:0;width:100%;max-width:100%" loading="lazy"></iframe>\n'
      + '<p style="font:13px/1.4 sans-serif;margin:4px 0 0">' + STR.embedSource + ' <a href="' + link + '">' + STR.siteName + '</a> ' + STR.embedBy + ' ' + STR.author
      + ' · Newsletter: <a href="' + subUrl('embed-' + id, 'embed') + '">' + STR.newsletter + '</a></p>\n'
      + '<script>window.addEventListener("message",function(e){var d=e.data,f=document.getElementById("' + fid + '");'
      + 'if(f&&d&&d.type==="am-embed-height"&&e.source===f.contentWindow)f.style.height=d.height+"px";});<\/script>';
  }
  function citations(sec){
    var t = titleOf(sec), url = sectionUrl(sec.id), d = today(), yr = new Date().getFullYear();
    return {
      apa: STR.authorApa + ' (' + yr + '). ' + t + ' [' + STR.apaType + ']. ' + STR.siteLong + '. ' + STR.retrieved(d, url),
      plain: STR.plainCite(t, d, url)
    };
  }

  // ------------------------------------------------------------------ share row
  var openMenu = null;
  function closeMenu(focusBtn){
    if(!openMenu) return;
    var m = openMenu; openMenu = null;
    m.menu.hidden = true; m.btn.setAttribute('aria-expanded', 'false');
    if(focusBtn) m.btn.focus();
  }
  document.addEventListener('click', function(e){
    if(openMenu && !openMenu.wrap.contains(e.target)) closeMenu(false);
  });
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape' && openMenu){ e.preventDefault(); closeMenu(true); }
  });

  var uid = 0;
  function addShare(sec){
    if(sec.dataset.amShare) return;
    var h = sec.querySelector('h2'); if(!h || !sec.id) return;
    sec.dataset.amShare = '1';
    var id = sec.id, url = sectionUrl(id), n = ++uid;
    var data = dataFor(id);
    var touch = !!navigator.share && window.matchMedia && matchMedia('(pointer: coarse)').matches;

    var row = document.createElement('div');
    row.className = 'am-share';
    row.innerHTML = '<b>' + STR.shareLabel + ':</b>'
      + (touch ? '<button type="button" class="am-native">' + STR.shareNative + '</button>' : '')
      + '<a data-net="x" target="_blank" rel="noopener">' + STR.x + '</a>'
      + '<a data-net="wa" target="_blank" rel="noopener">' + STR.whatsapp + '</a>'
      + '<a data-net="li"' + (touch ? ' hidden' : '') + ' target="_blank" rel="noopener">' + STR.linkedin + '</a>'
      + '<a data-net="tg"' + (touch ? ' hidden' : '') + ' target="_blank" rel="noopener">' + STR.telegram + '</a>'
      + '<a data-net="em"' + (touch ? ' hidden' : '') + '>' + STR.email + '</a>'
      + '<button type="button" class="am-copy">' + STR.copyLink + '</button>'
      + '<div class="am-more">'
      +   '<button type="button" class="am-more-btn" aria-haspopup="true" aria-expanded="false" aria-controls="am-menu-' + n + '" aria-label="' + STR.moreLabel + '">' + STR.more + ' ▾</button>'
      +   '<div class="am-menu" id="am-menu-' + n + '" role="menu" aria-label="' + STR.moreLabel + '" hidden>'
      +     '<button type="button" role="menuitem" tabindex="-1" data-act="png-x">' + STR.pngX + '</button>'
      +     '<button type="button" role="menuitem" tabindex="-1" data-act="png-sq">' + STR.pngSquare + '</button>'
      +     (data ? '<a role="menuitem" tabindex="-1" data-act="data" href="' + data + '" download>' + STR.data + ' <small>(' + data.split('.').pop().toUpperCase() + ')</small></a>' : '')
      +     '<hr role="separator">'
      +     '<button type="button" role="menuitem" tabindex="-1" data-act="embed">' + STR.embed + '</button>'
      +     '<button type="button" role="menuitem" tabindex="-1" data-act="cite">' + STR.cite + '</button>'
      +   '</div>'
      + '</div>'
      + '<span class="am-status" role="status" aria-live="polite"></span>';
    var panel = document.createElement('div');
    panel.className = 'am-panel'; panel.hidden = true; panel.setAttribute('role', 'region');

    function refresh(){
      var text = STR.shareText(titleOf(sec), headlineOf(sec));
      var q = function(s){ return row.querySelector('[data-net="' + s + '"]'); };
      q('x').href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url);
      q('wa').href = 'https://wa.me/?text=' + encodeURIComponent(text + ' ' + url);
      q('li').href = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(url);
      q('tg').href = 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(text);
      q('em').href = 'mailto:?subject=' + encodeURIComponent(titleOf(sec) + ' | ' + STR.siteName) + '&body=' + encodeURIComponent(text + '\n\n' + url);
      return text;
    }
    refresh();
    // The headline number appears once the chart has drawn, so rebuild the links on interaction.
    ['pointerover', 'focusin', 'touchstart'].forEach(function(ev){ row.addEventListener(ev, refresh, {passive:true}); });

    var status = row.querySelector('.am-status');
    function say(msg, ms){ status.textContent = msg; if(ms) setTimeout(function(){ if(status.textContent === msg) status.textContent = ''; }, ms); }

    var nat = row.querySelector('.am-native');
    if(nat) nat.addEventListener('click', function(){
      var text = refresh();
      navigator.share({title: titleOf(sec) + ' | ' + STR.siteName, text: text, url: url}).catch(function(){});
    });
    var cp = row.querySelector('.am-copy');
    cp.addEventListener('click', function(){
      copyText(url, function(){ cp.textContent = STR.linkCopied; setTimeout(function(){ cp.textContent = STR.copyLink; }, 1800); });
    });

    // ---- More menu
    var wrap = row.querySelector('.am-more'), btn = wrap.querySelector('.am-more-btn'), menu = wrap.querySelector('.am-menu');
    var state = {wrap: wrap, btn: btn, menu: menu};
    function items(){ return [].filter.call(menu.querySelectorAll('[role=menuitem]'), function(i){ return !i.hidden; }); }
    function open(focusIdx){
      if(openMenu && openMenu !== state) closeMenu(false);
      var hasPlot = !!plotIn(sec);
      [].forEach.call(menu.querySelectorAll('[data-act^="png"]'), function(b){ b.hidden = !hasPlot; });
      menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); openMenu = state;
      var its = items();
      if(focusIdx != null && its.length) its[(focusIdx + its.length) % its.length].focus();
    }
    btn.addEventListener('click', function(e){
      e.stopPropagation();
      if(openMenu === state) closeMenu(false); else open(e.detail === 0 ? 0 : null);
    });
    btn.addEventListener('keydown', function(e){
      if(e.key === 'ArrowDown'){ e.preventDefault(); open(0); }
      else if(e.key === 'ArrowUp'){ e.preventDefault(); open(-1); }
    });
    menu.addEventListener('keydown', function(e){
      var its = items(), i = its.indexOf(document.activeElement);
      if(e.key === 'ArrowDown'){ e.preventDefault(); its[(i + 1) % its.length].focus(); }
      else if(e.key === 'ArrowUp'){ e.preventDefault(); its[(i - 1 + its.length) % its.length].focus(); }
      else if(e.key === 'Home'){ e.preventDefault(); its[0].focus(); }
      else if(e.key === 'End'){ e.preventDefault(); its[its.length - 1].focus(); }
      else if(e.key === 'Escape'){ e.preventDefault(); closeMenu(true); }
      else if(e.key === 'Tab'){ closeMenu(false); }
    });
    menu.addEventListener('click', function(e){
      var it = e.target.closest('[role=menuitem]'); if(!it) return;
      var act = it.dataset.act;
      closeMenu(act !== 'embed' && act !== 'cite');
      if(act === 'png-x' || act === 'png-sq'){
        var sq = act === 'png-sq';
        say(STR.pngWorking);
        makePng(sec, sq ? 1080 : 1200, sq ? 1080 : 675).then(function(blob){
          downloadBlob(blob, 'argentina-2027-' + page + '-' + id + (sq ? '-square' : '') + '-' + isoDay() + '.png');
          say('');
        }, function(){ say(STR.pngFailed, 5000); });
      } else if(act === 'embed' || act === 'cite') showPanel(act);
    });

    // ---- Embed / Cite panel
    function field(label, text, cls){
      var fid = 'am-f-' + n + '-' + Math.random().toString(36).slice(2, 7);
      return '<label for="' + fid + '">' + label + '</label>'
        + '<textarea id="' + fid + '" readonly rows="' + (cls ? 3 : 5) + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(text) + '</textarea>'
        + '<div class="am-row"><button type="button" data-copy="' + fid + '">' + STR.copy + '</button></div>';
    }
    function showPanel(kind){
      var html;
      if(kind === 'embed'){
        html = '<div class="am-head"><h3>' + STR.embedTitle + '</h3><button type="button" class="am-x" aria-label="' + STR.close + '">✕ ' + STR.close + '</button></div>'
          + '<p>' + STR.embedHelp + '</p>' + field('HTML', embedCode(sec));
      } else {
        var c = citations(sec);
        html = '<div class="am-head"><h3>' + STR.citeTitle + '</h3><button type="button" class="am-x" aria-label="' + STR.close + '">✕ ' + STR.close + '</button></div>'
          + '<p>' + STR.citeHelp + '</p>' + field(STR.citeApa, c.apa, 'am-cite-text') + field(STR.citePlain, c.plain, 'am-cite-text');
      }
      panel.innerHTML = html;
      panel.setAttribute('aria-label', kind === 'embed' ? STR.embedTitle : STR.citeTitle);
      panel.dataset.kind = kind;
      panel.hidden = false;
      var ta = panel.querySelector('textarea');
      ta.focus(); ta.select();
    }
    function hidePanel(){ panel.hidden = true; btn.focus(); }
    panel.addEventListener('click', function(e){
      if(e.target.closest('.am-x')) return hidePanel();
      var b = e.target.closest('[data-copy]'); if(!b) return;
      var ta = document.getElementById(b.dataset.copy);
      copyText(ta.value, function(){ b.textContent = STR.copied; setTimeout(function(){ b.textContent = STR.copy; }, 1800); }, ta);
    });
    panel.addEventListener('keydown', function(e){ if(e.key === 'Escape'){ e.preventDefault(); hidePanel(); } });
    panel.addEventListener('focusin', function(e){ if(e.target.tagName === 'TEXTAREA') e.target.select(); });

    var target = sec.querySelector('.card') || sec;
    target.appendChild(row);
    target.appendChild(panel);
  }
  function scan(){
    if(EMBED) return;
    [].forEach.call(main.querySelectorAll('section[id]'), addShare);
  }

  // ------------------------------------------------------------------ one newsletter box per page
  function addNewsletter(){
    if(EMBED || document.querySelector('.am-nl')) return;
    var box = document.createElement('aside');
    box.className = 'am-nl';
    box.setAttribute('aria-label', STR.nlAria);
    box.innerHTML = '<h2>' + STR.nlTitle + '</h2>'
      + '<p>' + STR.nlText + '</p>'
      + '<iframe src="' + SUB + '/embed" title="' + STR.nlFrameTitle + '" loading="lazy" scrolling="no"></iframe>'
      + '<a class="am-alt" target="_blank" rel="noopener" href="' + subUrl(page + '-box') + '">' + STR.nlAlt + '</a>';
    // On the main page, after the third chart; elsewhere, before the sources footer.
    var secs = main.querySelectorAll('section.block[id]');
    var foot = main.querySelector('footer');
    if(page === 'index' && secs.length > 3) secs[2].parentNode.insertBefore(box, secs[3]);
    else if(foot) foot.parentNode.insertBefore(box, foot);
    else main.appendChild(box);
  }

  // ------------------------------------------------------------------ embed mode
  var embedDone = false;
  function postHeight(){
    var h = Math.ceil(document.body.getBoundingClientRect().height);
    try{ window.parent.postMessage({type:'am-embed-height', id:EMBED, page:page, height:h}, '*'); }catch(e){}
  }
  function resizePlots(sec){
    if(!window.Plotly) return;
    [].forEach.call(sec.querySelectorAll('.js-plotly-plot'), function(gd){ try{ window.Plotly.Plots.resize(gd); }catch(e){} });
  }
  function isolate(sec){
    if(embedDone) return;
    embedDone = true;
    sec.classList.add('am-target');
    for(var el = sec; el && el !== document.body; el = el.parentElement){
      [].forEach.call(el.parentElement.children, function(sib){
        if(sib === el || /^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(sib.tagName)) return;
        sib.setAttribute('data-am-hide', '');
      });
    }
    var credit = document.createElement('div');
    credit.className = 'am-credit';
    var back = urlWith('utm_source=embed&utm_medium=iframe&utm_campaign=' + encodeURIComponent(EMBED)) + '#' + EMBED;
    credit.innerHTML = '<span><a class="am-brand" href="' + back + '" target="_blank" rel="noopener">' + STR.creditMonitor + '</a> — '
      + '<a href="' + subUrl('embed-' + EMBED, 'embed') + '" target="_blank" rel="noopener">' + STR.newsletter + '</a></span>'
      + '<a href="' + back + '" target="_blank" rel="noopener">' + STR.creditSeeFull + '</a>';
    (sec.querySelector('.card') || sec).appendChild(credit);
    document.documentElement.classList.add('am-ready');
    resizePlots(sec);
    setTimeout(function(){ resizePlots(sec); postHeight(); }, 300);
    if(window.ResizeObserver){
      var t; new ResizeObserver(function(){ clearTimeout(t); t = setTimeout(postHeight, 60); }).observe(document.body);
    }
    window.addEventListener('load', function(){ resizePlots(sec); postHeight(); });
    // Charts drawn after this point lay out at the embed width already; redraws keep it.
    new MutationObserver(function(){ clearTimeout(isolate.t); isolate.t = setTimeout(function(){ resizePlots(sec); postHeight(); }, 150); })
      .observe(sec, {childList:true});
    postHeight();
  }
  function tryEmbed(){
    if(!EMBED || embedDone) return;
    var sec = document.getElementById(EMBED);
    if(sec && sec.tagName === 'SECTION') isolate(sec);
  }
  if(EMBED){
    setTimeout(function(){
      if(embedDone) return;
      main.innerHTML = '<p style="padding:20px;font:15px Archivo,Arial,sans-serif">' + STR.embedMissing
        + ' <a href="' + urlWith('') + '" target="_blank" rel="noopener">' + STR.siteName + ' ↗</a></p>';
      document.documentElement.classList.add('am-ready');
      postHeight();
    }, 12000);
  }

  // ------------------------------------------------------------------ deep-link highlight
  var pendingHash = null, userScrolled = false;
  ['wheel', 'touchmove', 'keydown', 'mousedown'].forEach(function(ev){
    window.addEventListener(ev, function(){ userScrolled = true; }, {passive:true, once:true});
  });
  function flash(id, scroll){
    var sec = document.getElementById(id);
    if(!sec){ pendingHash = id; return; }
    if(sec.tagName !== 'SECTION') return;
    pendingHash = null;
    var el = sec.querySelector('.card') || sec;
    // Late-built sections (latam/europe) were not there when the browser tried to scroll.
    // Charts above may still change height, so re-check twice unless the reader has scrolled.
    if(scroll){
      var fix = function(){
        if(!userScrolled && Math.abs(sec.getBoundingClientRect().top) > 90) sec.scrollIntoView({block:'start', behavior:'instant'});
      };
      fix(); setTimeout(fix, 700); setTimeout(fix, 1600); setTimeout(fix, 3000);
    }
    el.classList.remove('am-flash'); void el.offsetWidth; el.classList.add('am-flash');
    setTimeout(function(){ el.classList.remove('am-flash'); }, 4200);
  }
  function hashId(){ try{ return decodeURIComponent(location.hash.slice(1)); }catch(e){ return ''; } }
  if(!EMBED){
    // Wait a moment so the highlight is seen once the page has painted.
    if(hashId()) setTimeout(function(){ flash(hashId(), true); }, 600);
    window.addEventListener('hashchange', function(){ if(hashId()) flash(hashId(), false); });
  }

  // ------------------------------------------------------------------ go
  function tick(){
    scan(); tryEmbed();
    if(pendingHash && document.getElementById(pendingHash)){
      var id = pendingHash;
      setTimeout(function(){ flash(id, true); }, 250); pendingHash = null;
    }
  }
  tick();
  addNewsletter();
  // Some pages build their country sections after the data loads.
  var t; new MutationObserver(function(){ clearTimeout(t); t = setTimeout(tick, 120); })
    .observe(main, {childList:true, subtree:true});
})();
