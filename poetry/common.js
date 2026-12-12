/* 愿伊集 · 读一首词 公共脚本：加权随机 / 不重复 / 固定链接 / “亻愿”合字 */
(function (w) {
  var POEMS = w.POEMS || [];
  // 天凤帝国注释来自 tf-notes.js
  POEMS.forEach(function (p) { p.tf = (w.TF_NOTES && w.TF_NOTES[p.id]) || ''; });

  // ---- “亻愿”合字：用 CSS + canvas 量墨迹，把两个部件压进一个字宽 ----
  var css = '.hz{display:inline-block;position:relative;text-indent:0}' +
    '.hz-g{visibility:hidden}' +
    '.hz-a,.hz-b{position:absolute;left:0;top:50%;margin-top:-.5em;width:1em;height:1em;line-height:1;' +
    'writing-mode:horizontal-tb;white-space:nowrap;letter-spacing:0;transform-origin:0 0}' +
    '.hz.v .hz-a,.hz.v .hz-b{left:50%;margin-left:-.5em;top:0;margin-top:0}' +
    '.cl{display:inline-block;max-width:100%;vertical-align:top}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function esc(s) { return s.replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
  function hz(s) {
    return esc(s).replace(/亻愿/g, '<span class="hz"><span class="hz-g">愿</span><span class="hz-a">亻</span><span class="hz-b">愿</span></span>');
  }
  var ctx;
  function fixHz(root) {
    (root || document).querySelectorAll('.hz').forEach(function (el) {
      var cs = getComputedStyle(el), fs = parseFloat(cs.fontSize);
      if (/^vertical/.test(cs.writingMode || '')) el.classList.add('v');
      ctx = ctx || document.createElement('canvas').getContext('2d');
      ctx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + fs + 'px ' + cs.fontFamily;
      [['.hz-a', '亻', 0, 0.38], ['.hz-b', '愿', 0.42, 1]].forEach(function (a) {
        var m = ctx.measureText(a[1]), l = -m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight;
        if (!(r - l > 0)) return;
        var k = (a[3] - a[2]) * fs / (r - l), x = (a[2] * fs - l * k) / fs;
        el.querySelector(a[0]).style.transform = 'translateX(' + x + 'em) scaleX(' + k + ')';
      });
    });
  }

  // ---- 取词 ----
  function pick(excludeId) {
    var seen = []; try { seen = JSON.parse(localStorage.getItem('yyj_seen') || '[]'); } catch (e) {}
    var pool = POEMS.filter(function (p) { return seen.indexOf(p.id) < 0; });
    if (!pool.length) { seen = []; pool = POEMS.slice(); }
    if (excludeId && pool.length > 1) pool = pool.filter(function (p) { return p.id !== excludeId; });
    var tot = pool.reduce(function (s, p) { return s + p.weight; }, 0), r = Math.random() * tot, c = pool[pool.length - 1];
    for (var i = 0; i < pool.length; i++) { r -= pool[i].weight; if (r < 0) { c = pool[i]; break; } }
    seen.push(c.id); try { localStorage.setItem('yyj_seen', JSON.stringify(seen)); } catch (e) {}
    return c;
  }
  // 换行策略：把一行按分句标点切成“分句”，每句作为整体换行，避免只剩一两个字孤立在行尾/行首
  function clauses(l) {
    var m = l.match(/[^，。？！；]*[，。？！；]+|[^，。？！；]+$/g);
    if (!m || m.length < 2) return hz(l);
    return m.map(function (c) { return '<span class="cl">' + hz(c) + '</span>'; }).join('');
  }
  // 把 lines 变成 [{t:html, gap:bool}]，空行表示节与节之间的间隔
  function rows(p) {
    return p.lines.map(function (l) { return l.trim() ? { t: clauses(l), gap: false, ell: l.trim() === '……' } : { t: '', gap: true }; });
  }
  // 月份 → 季节
  function season(p) {
    var m = /\d{4}\.(\d{1,2})/.exec(p.date); if (!m) return '';
    var n = +m[1]; return n >= 3 && n <= 5 ? '春' : n >= 6 && n <= 8 ? '夏' : n >= 9 && n <= 11 ? '秋' : '冬';
  }

  // ---- 页面驱动：render(p) 由各样式页自己实现 ----
  function init(render) {
    var hist = [], idx = -1;
    function cur() { return hist[idx]; }
    function show(p) {
      render(p); fixHz(document.body);
      try { history.replaceState(null, '', '#' + p.id); } catch (e) {}
      document.querySelectorAll('[data-prev]').forEach(function (b) { b.disabled = idx <= 0; });
    }
    function next() {
      if (idx < hist.length - 1) idx++;           // 回退之后，先沿着读过的往前走
      else { hist.push(pick(cur() && cur().id)); idx = hist.length - 1; }
      show(cur());
    }
    function prev() { if (idx > 0) { idx--; show(cur()); } }
    var h = location.hash.slice(1);
    hist.push(POEMS.filter(function (p) { return p.id === h; })[0] || pick()); idx = 0; show(cur());
    document.querySelectorAll('[data-next]').forEach(function (b) {
      b.addEventListener('click', function (e) { e.preventDefault(); next(); });
    });
    document.querySelectorAll('[data-prev]').forEach(function (b) {
      b.addEventListener('click', function (e) { e.preventDefault(); prev(); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.code === 'Space' || e.key === 'ArrowRight') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
    });
    var x0 = null;
    document.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    document.addEventListener('touchend', function (e) {
      if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (dx < -70) next(); else if (dx > 70) prev();
    });
    w.addEventListener('hashchange', function () {
      var q = POEMS.filter(function (p) { return p.id === location.hash.slice(1); })[0];
      if (q && q.id !== cur().id) { hist = hist.slice(0, idx + 1); hist.push(q); idx++; show(q); }
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fixHz(document.body); });
  }

  w.Poetry = { list: POEMS, hz: hz, esc: esc, fixHz: fixHz, pick: pick, rows: rows, season: season, init: init };
})(window);
