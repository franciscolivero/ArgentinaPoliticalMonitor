/* Argentina 2027 monitor: share buttons under each chart and one newsletter sign-up box per page.
   Loaded with `defer` on every page. Self-contained: brings its own styles. */
(function(){
  var SUB = 'https://lagentepide.substack.com';
  var BASE = 'https://franciscolivero.github.io/ArgentinaPoliticalMonitor/';
  var file = location.pathname.split('/').pop() || 'index.html';
  var page = file.replace(/\.html$/, '') || 'index';
  var main = document.querySelector('main');
  if(!main) return;

  var css = ''
    + '.am-share{display:flex; flex-wrap:wrap; align-items:center; gap:6px 14px; margin:10px 0 0; font-size:13px; color:#5B6B7C}'
    + '.am-share b{font-weight:600}'
    + '.am-share a,.am-share button{font:inherit; color:#2F6FA8; background:none; border:0; padding:0; cursor:pointer; text-decoration:none}'
    + '.am-share a:hover,.am-share button:hover{text-decoration:underline}'
    + '.card .am-share{padding:0 22px 16px}'
    + '.am-nl{margin:34px 0; padding:22px 24px; background:#F3F6F9; border:1px solid #DDE3EA; border-left:4px solid #75AADB; border-radius:6px}'
    + '.am-nl h2{margin:0 0 6px; font-size:20px; line-height:1.2}'
    + '.am-nl p{margin:0 0 14px; color:#5B6B7C; font-size:15px; max-width:60ch}'
    + '.am-nl iframe{display:block; width:100%; max-width:480px; height:150px; border:0; background:transparent}'
    + '.am-nl .am-alt{display:inline-block; margin-top:8px; font-size:13px}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function subUrl(campaign){
    return SUB + '/subscribe?utm_source=monitor&utm_medium=web&utm_campaign=' + encodeURIComponent(campaign);
  }

  // ---- share row under each section that has an id and a heading ----
  function addShare(sec){
    if(sec.dataset.amShare) return;
    var h = sec.querySelector('h2'); if(!h || !sec.id) return;
    sec.dataset.amShare = '1';
    var title = h.textContent.replace(/\s+/g, ' ').trim();
    var url = BASE + file + '#' + sec.id;
    var text = title + ' | Argentina 2027 monitor';
    var row = document.createElement('div');
    row.className = 'am-share';
    row.innerHTML = '<b>Share this chart:</b>'
      + '<a target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url) + '">X</a>'
      + '<a target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(text + ' ' + url) + '">WhatsApp</a>'
      + '<a target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(url) + '">LinkedIn</a>'
      + '<button type="button">Copy link</button>';
    var btn = row.querySelector('button');
    btn.addEventListener('click', function(){
      var done = function(){ btn.textContent = 'Link copied'; setTimeout(function(){ btn.textContent = 'Copy link'; }, 1800); };
      if(navigator.clipboard) navigator.clipboard.writeText(url).then(done, function(){ prompt('Copy this link:', url); });
      else prompt('Copy this link:', url);
    });
    var target = sec.querySelector('.card') || sec;
    target.appendChild(row);
  }
  function scan(){
    [].forEach.call(main.querySelectorAll('section[id]'), addShare);
  }

  // ---- one newsletter box per page ----
  function addNewsletter(){
    if(document.querySelector('.am-nl')) return;
    var box = document.createElement('aside');
    box.className = 'am-nl';
    box.setAttribute('aria-label', 'Newsletter');
    box.innerHTML = '<h2>Get the monitor in your inbox</h2>'
      + '<p>Every week: the 2027 forecast, the new polls and what moved, in one short email from <b>La Gente Pide</b>. Free.</p>'
      + '<iframe src="' + SUB + '/embed" title="Subscribe to La Gente Pide" loading="lazy" scrolling="no"></iframe>'
      + '<a class="am-alt" target="_blank" rel="noopener" href="' + subUrl(page + '-box') + '">Or subscribe on Substack</a>';
    // On the main page, after the third chart; elsewhere, before the sources footer.
    var secs = main.querySelectorAll('section.block[id]');
    var foot = main.querySelector('footer');
    if(page === 'index' && secs.length > 3) secs[2].parentNode.insertBefore(box, secs[3]);
    else if(foot) foot.parentNode.insertBefore(box, foot);
    else main.appendChild(box);
  }

  scan();
  addNewsletter();
  // Some pages build their country sections after the data loads.
  var t; new MutationObserver(function(){ clearTimeout(t); t = setTimeout(scan, 200); })
    .observe(main, {childList:true, subtree:true});
})();
