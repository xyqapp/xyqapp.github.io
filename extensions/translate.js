(function () {
  if (window.__yanExtTrans) return;
  window.__yanExtTrans = 1;
  var busy = false, shown = false, btn = null, target = 'zh-CN';
  var cache = {};

  function isZh() {
    var t = ((document.body && document.body.innerText) || '').replace(/\s/g, '').slice(0, 600);
    var n = (t.match(/[\u4e00-\u9fff]/g) || []).length;
    return n > t.length * 0.18 || /^zh/i.test(document.documentElement.lang || '');
  }

  function toast(msg) {
    try {
      var t = document.getElementById('yan-ext-tr-toast');
      if (!t) {
        t = document.createElement('div');
        t.id = 'yan-ext-tr-toast';
        t.style.cssText = 'position:fixed;left:50%;bottom:212px;transform:translateX(-50%);z-index:2147483647;background:rgba(20,24,32,.88);color:#fff;padding:8px 14px;border-radius:999px;font:600 12px/1.3 -apple-system,sans-serif;max-width:82vw;text-align:center;pointer-events:none;transition:opacity .2s;';
        document.body.appendChild(t);
      }
      t.textContent = msg;
      t.style.opacity = '1';
      clearTimeout(t.__tm);
      t.__tm = setTimeout(function () { t.style.opacity = '0'; }, 2200);
    } catch (e) {}
  }

  function mk() {
    if (btn || !document.body) return;
    target = isZh() ? 'en' : 'zh-CN';
    btn = document.createElement('div');
    btn.id = 'yan-ext-tr-btn';
    btn.setAttribute('role', 'button');
    btn.style.cssText = 'position:fixed;right:12px;bottom:148px;z-index:2147483647;width:38px;height:38px;border-radius:50%;background:linear-gradient(145deg,#2F6BFF,#5B8CFF);color:#fff;display:flex;align-items:center;justify-content:center;font:800 15px/1 -apple-system,sans-serif;box-shadow:0 6px 18px rgba(47,107,255,.4);user-select:none;-webkit-user-select:none;cursor:pointer;border:2px solid rgba(255,255,255,.75);';
    btn.textContent = '译';
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (busy) return;
      if (shown) clearTr();
      else translatePage();
    });
    document.body.appendChild(btn);
  }

  function clearTr() {
    var els = document.querySelectorAll('.yan-ext-tr');
    for (var k = 0; k < els.length; k++) {
      if (els[k].parentNode) els[k].parentNode.removeChild(els[k]);
    }
    shown = false;
    if (btn) btn.textContent = '译';
    toast('已恢复原文 / Original restored');
  }

  function decodeEntities(s) {
    try {
      var ta = document.createElement('textarea');
      ta.innerHTML = s;
      return ta.value;
    } catch (e) { return s; }
  }

  function fetchJSON(url, ms, parse) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        try { if (ctrl) ctrl.abort(); } catch (e) {}
        reject(new Error('timeout'));
      }, ms);
      var opts = ctrl ? { signal: ctrl.signal } : undefined;
      fetch(url, opts).then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json();
      }).then(function (j) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try { resolve(parse(j)); } catch (e) { reject(e); }
      }).catch(function (e) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(e);
      });
    });
  }

  function api(text, lang, cb) {
    var key = lang + '\n' + text;
    if (cache[key]) { cb(true, cache[key]); return; }
    var q = encodeURIComponent(text);
    var myUrl = 'https://api.mymemory.translated.net/get?q=' + q + '&langpair=' + encodeURIComponent('autodetect|' + lang);
    fetchJSON(myUrl, 8000, function (j) {
      var t = j && j.responseData && j.responseData.translatedText;
      var st = j && j.responseStatus;
      if (t && String(st) === '200' && !/MYMEMORY WARNING|PLEASE SELECT|INVALID|QUOTA/i.test(String(t))) {
        return decodeEntities(String(t));
      }
      throw new Error('bad');
    }).catch(function () {
      var gUrl = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' + encodeURIComponent(lang) + '&dt=t&q=' + q;
      return fetchJSON(gUrl, 3500, function (j) {
        var s = '';
        if (j && j[0]) {
          for (var k = 0; k < j[0].length; k++) {
            if (j[0][k] && j[0][k][0]) s += j[0][k][0];
          }
        }
        if (s) return s;
        throw new Error('empty');
      });
    }).then(function (t) {
      if (t) {
        cache[key] = t;
        cb(true, t);
      } else cb(false, '');
    }, function () { cb(false, ''); });
  }

  function pickBlocks() {
    var out = [];
    var tags = ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'blockquote', 'figcaption', 'td', 'th'];
    var skip = 'header,nav,footer,aside,.yan-ext-tr,script,style,noscript,textarea,code,pre';
    var inner = 'p,li,h1,h2,h3,h4,h5,h6,td,th,blockquote,figcaption';
    var all = document.body ? document.body.getElementsByTagName('*') : [];
    for (var k = 0; k < all.length && out.length < 30; k++) {
      var el = all[k];
      var tag = el.tagName ? el.tagName.toLowerCase() : '';
      if (tags.indexOf(tag) < 0) continue;
      if (el.closest && (el.closest('.yan-ext-tr') || el.closest(skip))) continue;
      if (el.querySelector && el.querySelector('.yan-ext-tr, ' + inner)) continue;
      if (el.children && el.children.length > 3) continue;
      var txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt.length < 4 || txt.length > 280) continue;
      if (/^[\d\s\.,:;\/\-]+$/.test(txt)) continue;
      try {
        var r = el.getBoundingClientRect();
        if (r.width < 40 || r.height < 8) continue;
      } catch (e) {}
      out.push({ el: el, t: txt });
    }
    return out;
  }

  function translatePage() {
    var blocks = pickBlocks();
    if (!blocks.length) {
      toast('当前页面没有可翻译的正文');
      return;
    }
    busy = true;
    shown = true;
    if (btn) btn.textContent = '…';
    toast('正在翻译…');
    var total = blocks.length, nextIdx = 0, active = 0, done = 0, ok = 0, fail = 0, finished = false;

    function finishAll() {
      if (finished) return;
      finished = true;
      busy = false;
      if (btn) btn.textContent = '译';
      shown = ok > 0;
      toast(ok > 0 ? ('已翻译 ' + ok + ' 处，再点「译」恢复原文') : '翻译服务暂不可用，请检查网络后重试');
    }

    function runOne(b) {
      active++;
      api(b.t, target, function (success, tr) {
        active--;
        done++;
        if (success && tr) {
          try {
            var sp = document.createElement('span');
            sp.className = 'yan-ext-tr';
            sp.style.cssText = 'display:block;margin:4px 0 2px;padding:4px 8px;border-left:3px solid #2F6BFF;background:rgba(47,107,255,.08);border-radius:4px;color:inherit;font-size:.94em;line-height:1.55;opacity:.92;';
            sp.textContent = tr;
            b.el.appendChild(sp);
            ok++;
          } catch (e) {}
        } else {
          fail++;
        }
        if (done >= total || (fail >= 2 && ok === 0 && active === 0)) {
          finishAll();
        } else {
          worker();
        }
      });
    }

    function worker() {
      if (finished) return;
      while (active < 3 && nextIdx < total && !(fail >= 2 && ok === 0)) {
        runOne(blocks[nextIdx++]);
      }
    }
    worker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mk);
  } else {
    mk();
  }
  setTimeout(mk, 800);
})();