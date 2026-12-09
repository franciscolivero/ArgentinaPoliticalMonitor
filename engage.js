/* Argentina 2027 monitor: comments and participation layer.
   - "Discuss this chart" under every chart section (Giscus thread per chart, loaded only on click)
   - one page-level discussion before the footer (loaded when it scrolls into view)
   - "Be part of it" block: send a poll, suggest a chart, newsletter
   - index.html only: "Who do you think wins in 2027?" reader pick, kept on this device
   Loaded with `defer` after share.js on every page. Self-contained: brings its own styles.
   No backend: comments live in GitHub Discussions through Giscus (https://giscus.app). */
(function(){
  'use strict';

  // ===================== CONFIG: edit here =====================
  // Giscus settings. Get repoId and categoryId from https://giscus.app (see ENGAGE_SETUP.md).
  // While they keep the REPLACE_ placeholders, no iframe is loaded: readers get links instead.
  var CONFIG = {
    repo: 'franciscolivero/argentinapoliticalmonitor',
    repoId: 'REPLACE_WITH_REPO_ID',            // looks like "R_kgDO..."
    category: 'Comments',
    categoryId: 'REPLACE_WITH_CATEGORY_ID',    // looks like "DIC_kwDO..."
    theme: 'light',                            // giscus theme name or https URL of a theme CSS
    lang: window.LANG === 'es' ? 'es' : 'en',  // giscus UI language, follows the site language (i18n.js)
    reactions: true,
    inputPosition: 'top',
    // Optional: URL of a GitHub Discussions poll for "who wins 2027". Empty = link to Discussions.
    pollUrl: '',
    site: 'https://franciscolivero.github.io/ArgentinaPoliticalMonitor/',
    discussions: 'https://github.com/franciscolivero/argentinapoliticalmonitor/discussions',
    issues: 'https://github.com/franciscolivero/argentinapoliticalmonitor/issues/new',
    substack: 'https://lagentepide.substack.com'
  };

  // ===================== STR: every user-facing string =====================
  // {name} placeholders are filled in by fmt(). Translate the values, keep the keys.
  // Both languages; window.LANG (set by i18n.js) picks one, English if it is missing.
  var STRS = {
    en: {
      discussChart: 'Discuss this chart',
      hideDiscussion: 'Hide discussion',
      loading: 'Loading comments…',
      commentsNote: 'Comments use a free GitHub account and are public.',
      fallbackLead: 'Comments are opening soon. Meanwhile:',
      joinGithub: 'Join the discussion on GitHub',
      commentSubstack: 'Comment on the latest La Gente Pide post',
      pageTalkTitle: 'Talk about this page',
      pageTalkSub: 'Questions, corrections, a poll we missed, a read on what the numbers mean. Say it here.',
      partTitle: 'Be part of it',
      partSub: 'This monitor is built in the open. Help it get better.',
      partPoll: 'Spotted a new poll? Send it',
      partPollNote: 'pollster, dates, sample and a link',
      partChart: 'Suggest a chart',
      partChartNote: 'or a fix, or a data source',
      partNews: 'Get the weekly email',
      partNewsNote: 'La Gente Pide, free',
      predTitle: 'Who do you think wins in 2027?',
      predSub: 'Make your call. Your pick stays on this device: we do not collect or count votes.',
      predOptions: { milei: 'Milei', kicillof: 'Kicillof', massa: 'Massa', other: 'Someone else' },
      predYour: 'Your pick: <b>{pick}</b>.',
      predModelMilei: 'The model gives Milei <b>{p}%</b> today, so you are <b>{side}</b> it.',
      predModelOther: 'The model gives Milei <b>{p}%</b> today, which leaves <b>{q}%</b> for any rival.',
      predWith: 'with',
      predAgainst: 'against',
      predModelSource: '{model}, {date}.',
      predModelSim: 'Simulation model',
      predModelBlend: 'Blend model',
      predNoModel: 'The model’s current estimate is in the chart above.',
      predShareLead: 'Share your call:',
      predShareTextMilei: 'I think Milei wins 2027. The model says {p}%. What do you think?',
      predShareTextOther: 'I think {pick} wins 2027. The model gives Milei {p}%. What do you think?',
      predShareTextNoModel: 'I think {pick} wins 2027. What do you think?',
      predArgue: 'Argue your case',
      predPoll: 'Vote in the public poll on GitHub',
      predChange: 'Change my pick',
      copyLink: 'Copy text',
      copied: 'Copied',
      copyPrompt: 'Copy this:'
    },
    es: {
      discussChart: 'Comentá este gráfico',
      hideDiscussion: 'Ocultar comentarios',
      loading: 'Cargando comentarios…',
      commentsNote: 'Para comentar hace falta una cuenta gratuita de GitHub. Los comentarios son públicos.',
      fallbackLead: 'Los comentarios se habilitan pronto. Mientras tanto:',
      joinGithub: 'Sumate a la conversación en GitHub',
      commentSubstack: 'Comentá el último post de La Gente Pide',
      pageTalkTitle: 'Conversemos sobre esta página',
      pageTalkSub: 'Preguntas, correcciones, una encuesta que se nos pasó, tu lectura de lo que dicen los números. Decilo acá.',
      partTitle: 'Sumate',
      partSub: 'Este monitor se construye a la vista de todos. Ayudanos a mejorarlo.',
      partPoll: '¿Viste una encuesta nueva? Mandala',
      partPollNote: 'encuestadora, fechas, muestra y un enlace',
      partChart: 'Sugerí un gráfico',
      partChartNote: 'o una corrección, o una fuente de datos',
      partNews: 'Recibí el correo semanal',
      partNewsNote: 'La Gente Pide, gratis',
      predTitle: '¿Quién creés que gana en 2027?',
      predSub: 'Jugate. Tu elección queda guardada en este dispositivo: no recolectamos ni contamos votos.',
      predOptions: { milei: 'Milei', kicillof: 'Kicillof', massa: 'Massa', other: 'Otro candidato' },
      predYour: 'Tu elección: <b>{pick}</b>.',
      predModelMilei: 'Hoy el modelo le da a Milei un <b>{p}%</b>: <b>{side}</b>.',
      predModelOther: 'Hoy el modelo le da a Milei un <b>{p}%</b>, lo que deja un <b>{q}%</b> para cualquier rival.',
      predWith: 'coincidís con el modelo',
      predAgainst: 'vas contra el modelo',
      predModelSource: '{model}, {date}.',
      predModelSim: 'Modelo de simulación',
      predModelBlend: 'Modelo combinado',
      predNoModel: 'La estimación actual del modelo está en el gráfico de arriba.',
      predShareLead: 'Compartí tu pronóstico:',
      predShareTextMilei: 'Creo que Milei gana en 2027. El modelo dice {p}%. ¿Vos qué pensás?',
      predShareTextOther: 'Creo que {pick} gana en 2027. El modelo le da a Milei un {p}%. ¿Vos qué pensás?',
      predShareTextNoModel: 'Creo que {pick} gana en 2027. ¿Vos qué pensás?',
      predArgue: 'Defendé tu postura',
      predPoll: 'Votá en la encuesta pública de GitHub',
      predChange: 'Cambiar mi elección',
      copyLink: 'Copiar texto',
      copied: 'Copiado',
      copyPrompt: 'Copiá esto:'
    }
  };
  var STR = STRS[CONFIG.lang] || STRS.en;
  // ============================================================

  var file = location.pathname.split('/').pop() || 'index.html';
  var page = file.replace(/\.html$/, '') || 'index';
  var main = document.querySelector('main');
  if(!main) return;

  var GISCUS = 'https://giscus.app';
  var live = !!(CONFIG.repo && CONFIG.repoId && CONFIG.categoryId
                && !/^REPLACE/.test(CONFIG.repoId) && !/^REPLACE/.test(CONFIG.categoryId));
  var carded = !!main.querySelector('.card');   // forecast.html / pollsters.html style

  function fmt(s, v){ return s.replace(/\{(\w+)\}/g, function(m, k){ return v && v[k] != null ? v[k] : m; }); }
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function store(k, v){ try{ if(v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); }catch(e){} }
  function load(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function subUrl(campaign){
    return CONFIG.substack + '/subscribe?utm_source=monitor&utm_medium=web&utm_campaign=' + encodeURIComponent(campaign);
  }
  function ext(href, text, cls){
    return '<a' + (cls ? ' class="' + cls + '"' : '') + ' target="_blank" rel="noopener" href="' + esc(href) + '">' + text + '</a>';
  }

  // ---------- styles (site.css palette) ----------
  var css = ''
    + '.am-disc{margin:8px 0 0; font-size:13px; color:#5B6B7C}'
    + '.card .am-disc{padding:0 22px 16px; margin-top:-6px}'
    + '.am-disc-btn{display:inline-flex; align-items:center; gap:6px; font:inherit; font-weight:600; color:#2F6FA8; background:none; border:0; padding:2px 0; cursor:pointer}'
    + '.am-disc-btn:hover{text-decoration:underline; text-underline-offset:3px}'
    + '.am-disc-btn svg{flex:0 0 auto}'
    + '.am-disc-btn .am-chev{transition:transform .15s}'
    + '.am-disc-btn[aria-expanded="true"] .am-chev{transform:rotate(180deg)}'
    + '.am-disc-panel{margin:10px 0 6px; padding:14px 0 0; border-top:1px solid #DDE3EA}'
    + '.am-disc-panel[hidden]{display:none}'
    + '.am-note{margin:0 0 8px; font-size:12.5px; color:#6B7178}'
    + '.am-frame{display:block; width:100%; min-height:150px; border:0; color-scheme:light}'
    + '.am-fb{margin:0; font-size:14px; color:#5B6B7C; line-height:1.6}'
    + '.am-fb a{color:#2F6FA8; font-weight:600}'
    + '.am-fb .am-dot{color:#C9D2DB; margin:0 8px}'
    // page-level talk + participation
    + '.am-talk,.am-part{margin:34px 0 0; max-width:760px}'
    + '.am-cardish{background:#fff; border:1px solid #DDE3EA; border-radius:12px; padding:20px 22px; margin:20px 0}'
    + '.am-talk h2,.am-part h2,.am-pred h2{margin:0 0 4px; font-weight:650; font-size:20px; line-height:1.2; letter-spacing:-.005em; color:#0F2238}'
    + '.am-talk > p,.am-part > p{margin:0 0 14px; color:#5B6B7C; font-size:14.5px; max-width:60ch}'
    + '.am-part{padding-top:22px; border-top:4px solid #75AADB}'
    + '.am-part.am-cardish{border-top:4px solid #75AADB}'
    + '.am-part ul{list-style:none; margin:0; padding:0; display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:10px}'
    + '.am-part li a{display:block; height:100%; padding:12px 14px; background:#F3F6F9; border:1px solid #DDE3EA; border-radius:6px; text-decoration:none; color:#0F2238; font-weight:600; font-size:15px; line-height:1.3}'
    + '.am-part li a:hover{border-color:#75AADB; background:#EEF4FA}'
    + '.am-part li a span{display:block; margin-top:3px; font-weight:400; font-size:13px; color:#5B6B7C}'
    + '.am-part li a b{color:#2F6FA8; font-weight:600}'
    // prediction (index only)
    + '.am-pred{padding:36px 0 30px; border-bottom:1px solid #DDE3EA; scroll-margin-top:12px}'
    + '.am-pred-sub{margin:0 0 16px; color:#5B6B7C; font-size:14.5px; max-width:60ch}'
    + '.am-pred-opts{display:flex; flex-wrap:wrap; gap:8px}'
    + '.am-pred-opts button{font:inherit; font-size:15px; font-weight:600; color:#0F2238; background:#F3F6F9; border:1px solid #DDE3EA; border-radius:999px; padding:9px 18px; cursor:pointer; min-height:40px}'
    + '.am-pred-opts button:hover{border-color:#75AADB}'
    + '.am-pred-opts button[aria-pressed="true"]{background:#0F2238; border-color:#0F2238; color:#fff}'
    + '.am-pred-out{margin-top:16px; font-size:15px; line-height:1.55; max-width:62ch}'
    + '.am-pred-out[hidden]{display:none}'
    + '.am-pred-out p{margin:0 0 6px}'
    + '.am-pred-out .am-src{font-size:12.5px; color:#6B7178}'
    + '.am-pred-acts{display:flex; flex-wrap:wrap; align-items:center; gap:6px 14px; margin-top:12px; font-size:13px; color:#5B6B7C}'
    + '.am-pred-acts b{font-weight:600}'
    + '.am-pred-acts a,.am-pred-acts button{font:inherit; color:#2F6FA8; background:none; border:0; padding:0; cursor:pointer; text-decoration:none}'
    + '.am-pred-acts a:hover,.am-pred-acts button:hover{text-decoration:underline}'
    + '.am-pred-acts .am-sep{width:1px; height:14px; background:#DDE3EA}'
    + '.am-pred-acts .am-quiet{color:#6B7178}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var ICON_CHAT = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>';
  var ICON_CHEV = '<svg class="am-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

  // ---------- Giscus session (what giscus's client.js does, so we can run several threads) ----------
  var SESSION_KEY = 'giscus-session';
  var session = '', backFromSignIn = false;
  (function(){
    var url = new URL(location.href);
    var fresh = url.searchParams.get('giscus');
    if(fresh){
      backFromSignIn = true;
      store(SESSION_KEY, JSON.stringify(fresh));
      url.searchParams.delete('giscus');
      history.replaceState(history.state, '', url.toString());
    }
    try{ session = JSON.parse(load(SESSION_KEY) || '""') || ''; }catch(e){ session = ''; }
  })();
  var origin = (function(){ var u = new URL(location.href); u.searchParams.delete('giscus'); u.hash = ''; return u.toString(); })();
  var description = (function(){ var m = document.querySelector('meta[property="og:description"],meta[name="description"]'); return m ? m.content : ''; })();

  var frames = [];   // [{iframe, box}]
  window.addEventListener('message', function(ev){
    if(ev.origin !== GISCUS) return;
    var g = ev.data && typeof ev.data === 'object' && ev.data.giscus;
    if(!g) return;
    var f = null;
    for(var i = 0; i < frames.length; i++) if(frames[i].iframe.contentWindow === ev.source) f = frames[i];
    if(g.signOut){ store(SESSION_KEY, null); session = ''; }
    if(!f) return;
    if(g.resizeHeight) f.iframe.style.height = g.resizeHeight + 'px';
    if(g.discussion || g.resizeHeight){ var n = f.box.querySelector('.am-loading'); if(n) n.remove(); }
    // "Discussion not found" just means nobody has commented yet; anything else (app not installed,
    // wrong ids) means the widget cannot work, so swap in the links.
    if(g.error && !/discussion not found/i.test(g.error)){
      f.iframe.remove();
      f.box.innerHTML = fallbackHtml();
    }
  });

  function fallbackHtml(){
    return '<p class="am-fb">' + esc(STR.fallbackLead) + ' '
      + ext(CONFIG.discussions, esc(STR.joinGithub)) + '<span class="am-dot">·</span>'
      + ext(CONFIG.substack + '/?utm_source=monitor&utm_medium=web&utm_campaign=' + encodeURIComponent(page + '-comments'), esc(STR.commentSubstack))
      + '</p>';
  }

  // Fill `box` with a Giscus thread for `term`, or with the links when Giscus is not set up.
  function mountThread(box, term, backLink, title){
    if(box.dataset.amMounted) return;
    box.dataset.amMounted = '1';
    if(!live){ box.innerHTML = fallbackHtml(); return; }
    var params = {
      origin: origin,
      session: session,
      theme: CONFIG.theme,
      reactionsEnabled: CONFIG.reactions ? '1' : '0',
      emitMetadata: '1',
      inputPosition: CONFIG.inputPosition,
      repo: CONFIG.repo,
      repoId: CONFIG.repoId,
      category: CONFIG.category,
      categoryId: CONFIG.categoryId,
      strict: '1',              // exact match on the term, so "index" never picks up "index#forecast"
      description: description,
      backLink: backLink,
      term: term
    };
    var q = Object.keys(params).map(function(k){ return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
    box.innerHTML = '<p class="am-note">' + esc(STR.commentsNote) + '</p><p class="am-note am-loading">' + esc(STR.loading) + '</p>';
    var ifr = document.createElement('iframe');
    ifr.className = 'am-frame giscus-frame';
    ifr.title = title || STR.discussChart;
    ifr.setAttribute('scrolling', 'no');
    ifr.setAttribute('allow', 'clipboard-write');
    ifr.src = GISCUS + '/' + encodeURIComponent(CONFIG.lang) + '/widget?' + q;
    box.appendChild(ifr);
    frames.push({iframe: ifr, box: box});
  }

  // ---------- 1. "Discuss this chart" under each chart section ----------
  var OPEN_KEY = 'am-disc-open';
  function placeDisc(sec, el){
    var host = sec.querySelector('.card') || sec;
    var share = host.querySelector(':scope > .am-share');
    if(share){ if(share.nextSibling !== el) share.parentNode.insertBefore(el, share.nextSibling); }
    else if(el.parentNode !== host || host.lastElementChild !== el) host.appendChild(el);
  }
  function addDisc(sec){
    if(!sec.id || !sec.querySelector('h2')) return;
    var el = sec.querySelector('.am-disc');
    if(el){ placeDisc(sec, el); return; }
    el = document.createElement('div');
    el.className = 'am-disc';
    var pid = 'am-disc-' + sec.id;
    el.innerHTML = '<button type="button" class="am-disc-btn" aria-expanded="false" aria-controls="' + pid + '">'
      + ICON_CHAT + '<span>' + esc(STR.discussChart) + '</span>' + ICON_CHEV + '</button>'
      + '<div class="am-disc-panel" id="' + pid + '" hidden></div>';
    var btn = el.querySelector('button'), panel = el.querySelector('.am-disc-panel'), lbl = btn.querySelector('span');
    btn.addEventListener('click', function(){
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      lbl.textContent = open ? STR.hideDiscussion : STR.discussChart;
      panel.hidden = !open;
      if(open){
        // remember it, so a reader who signs in to GitHub comes back to this thread
        try{ sessionStorage.setItem(OPEN_KEY, page + '#' + sec.id); }catch(e){}
        mountThread(panel, page + '#' + sec.id, CONFIG.site + file + '#' + sec.id);
      }
    });
    placeDisc(sec, el);
  }
  function openDisc(id){
    var sec = document.getElementById(id);
    var btn = sec && sec.querySelector('.am-disc-btn');
    if(btn && btn.getAttribute('aria-expanded') !== 'true'){ btn.click(); sec.scrollIntoView(); }
  }
  function scan(){ [].forEach.call(main.querySelectorAll('section[id]'), addDisc); }

  // ---------- 2 + 3. participation block and page-level discussion, before the footer ----------
  function addPageBlocks(){
    if(document.querySelector('.am-talk')) return;
    var issueBase = CONFIG.issues + '?template=';
    var part = document.createElement('aside');
    part.className = 'am-part' + (carded ? ' am-cardish' : '');
    part.setAttribute('aria-label', STR.partTitle);
    part.innerHTML = '<h2>' + esc(STR.partTitle) + '</h2><p>' + esc(STR.partSub) + '</p><ul>'
      + '<li>' + ext(issueBase + 'new-poll.yml&page=' + encodeURIComponent(file), esc(STR.partPoll) + ' <b>→</b><span>' + esc(STR.partPollNote) + '</span>') + '</li>'
      + '<li>' + ext(issueBase + 'suggestion.yml&page=' + encodeURIComponent(file), esc(STR.partChart) + ' <b>→</b><span>' + esc(STR.partChartNote) + '</span>') + '</li>'
      + '<li>' + ext(subUrl(page + '-engage'), esc(STR.partNews) + ' <b>→</b><span>' + esc(STR.partNewsNote) + '</span>') + '</li>'
      + '</ul>';

    var talk = document.createElement('section');
    talk.className = 'am-talk' + (carded ? ' am-cardish' : '');
    talk.setAttribute('aria-label', STR.pageTalkTitle);
    talk.innerHTML = '<h2>' + esc(STR.pageTalkTitle) + '</h2><p>' + esc(STR.pageTalkSub) + '</p><div class="am-talk-box"></div>';
    var box = talk.querySelector('.am-talk-box');

    var foot = main.querySelector(':scope > footer') || document.querySelector('body footer');
    if(foot){ foot.parentNode.insertBefore(part, foot); foot.parentNode.insertBefore(talk, foot); }
    else { main.appendChild(part); main.appendChild(talk); }

    var mount = function(){ mountThread(box, page + ' (whole page)', CONFIG.site + (page === 'index' ? '' : file), STR.pageTalkTitle); };
    if(!live || !('IntersectionObserver' in window)) mount();
    else {
      var io = new IntersectionObserver(function(es){
        if(es.some(function(e){ return e.isIntersecting; })){ io.disconnect(); mount(); }
      }, {rootMargin: '300px 0px'});
      io.observe(talk);
    }
  }

  // ---------- 4. reader prediction (index.html only, after #forecast) ----------
  var PICK_KEY = 'am-pick-2027';
  function addPrediction(){
    var fc = document.getElementById('forecast');
    if(page !== 'index' || !fc || document.getElementById('predict')) return;
    var box = document.createElement('aside');
    box.className = 'am-pred';
    box.id = 'predict';
    box.setAttribute('aria-labelledby', 'am-pred-h');
    var opts = STR.predOptions;
    box.innerHTML = '<h2 id="am-pred-h">' + esc(STR.predTitle) + '</h2>'
      + '<p class="am-pred-sub">' + esc(STR.predSub) + '</p>'
      + '<div class="am-pred-opts" role="group" aria-label="' + esc(STR.predTitle) + '">'
      + Object.keys(opts).map(function(k){ return '<button type="button" data-pick="' + k + '" aria-pressed="false">' + esc(opts[k]) + '</button>'; }).join('')
      + '</div><div class="am-pred-out" aria-live="polite" hidden></div>';
    fc.parentNode.insertBefore(box, fc.nextSibling);
    var out = box.querySelector('.am-pred-out');
    var model = null;   // {p, date}

    function render(){
      var pick = load(PICK_KEY);
      if(pick && !opts[pick]) pick = null;
      [].forEach.call(box.querySelectorAll('[data-pick]'), function(b){ b.setAttribute('aria-pressed', b.dataset.pick === pick ? 'true' : 'false'); });
      if(!pick){ out.hidden = true; out.innerHTML = ''; return; }
      var name = opts[pick], html = '<p>' + fmt(STR.predYour, {pick: esc(name)}) + ' ';
      var text;
      if(model){
        var p = Math.round(model.p * 100), q = 100 - p;
        if(pick === 'milei') html += fmt(STR.predModelMilei, {p: p, side: p >= 50 ? STR.predWith : STR.predAgainst});
        else html += fmt(STR.predModelOther, {p: p, q: q});
        html += '</p><p class="am-src">' + esc(fmt(STR.predModelSource, {model: model.name, date: model.date})) + '</p>';
        text = fmt(pick === 'milei' ? STR.predShareTextMilei : STR.predShareTextOther, {pick: name, p: p});
      } else {
        html += esc(STR.predNoModel) + '</p>';
        text = fmt(STR.predShareTextNoModel, {pick: name});
      }
      var url = CONFIG.site + '?lang=' + CONFIG.lang + '#predict';
      var argue = CONFIG.pollUrl
        ? ext(CONFIG.pollUrl, esc(STR.predPoll))
        : (live ? '<button type="button" data-act="argue">' + esc(STR.predArgue) + '</button>' : ext(CONFIG.discussions, esc(STR.predArgue)));
      html += '<div class="am-pred-acts"><b>' + esc(STR.predShareLead) + '</b>'
        + ext('https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url), 'X')
        + ext('https://wa.me/?text=' + encodeURIComponent(text + ' ' + url), 'WhatsApp')
        + '<button type="button" data-act="copy">' + esc(STR.copyLink) + '</button>'
        + '<span class="am-sep" aria-hidden="true"></span>' + argue
        + '<button type="button" data-act="reset" class="am-quiet">' + esc(STR.predChange) + '</button></div>';
      out.innerHTML = html;
      out.hidden = false;
      var copy = out.querySelector('[data-act="copy"]');
      copy.addEventListener('click', function(){
        var s = text + ' ' + url;
        var done = function(){ copy.textContent = STR.copied; setTimeout(function(){ copy.textContent = STR.copyLink; }, 1800); };
        if(navigator.clipboard) navigator.clipboard.writeText(s).then(done, function(){ prompt(STR.copyPrompt, s); });
        else prompt(STR.copyPrompt, s);
      });
      out.querySelector('[data-act="reset"]').addEventListener('click', function(){ store(PICK_KEY, null); render(); box.querySelector('[data-pick]').focus(); });
      var a = out.querySelector('[data-act="argue"]');
      if(a) a.addEventListener('click', function(){ openDisc('forecast'); });
    }

    box.querySelector('.am-pred-opts').addEventListener('click', function(e){
      var b = e.target.closest('[data-pick]'); if(!b) return;
      store(PICK_KEY, b.dataset.pick); render();
    });

    function get(u){ return fetch(u).then(function(r){ return r.ok ? r.json() : null; }).catch(function(){ return null; }); }
    get('forecast_sim.json').then(function(S){ return S && S.latest ? S : get('forecast_ar.json'); }).then(function(F){
      if(F && F.latest && typeof F.latest.p === 'number'){
        var d = new Date((F.latest.date || '') + 'T12:00:00Z');
        model = {p: F.latest.p, name: F.n_sims ? STR.predModelSim : STR.predModelBlend, date: isNaN(d) ? (F.latest.date || '') : d.toLocaleDateString(CONFIG.lang === 'es' ? 'es-AR' : 'en-GB', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'})};
      }
      render();
    });
    render();
    if(location.hash === '#predict') box.scrollIntoView();
  }

  // ---------- run ----------
  addPrediction();
  scan();
  addPageBlocks();
  // after a GitHub sign-in round trip, reopen the chart thread the reader was on
  try{
    var last = sessionStorage.getItem(OPEN_KEY);
    if(backFromSignIn && last && last.indexOf(page + '#') === 0)
      openDisc(last.slice(page.length + 1));
  }catch(e){}
  // Some pages build their country sections after the data loads; share.js adds its rows on a 200 ms debounce.
  var t; new MutationObserver(function(){ clearTimeout(t); t = setTimeout(scan, 350); })
    .observe(main, {childList: true, subtree: true});
})();
