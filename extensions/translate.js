(function () {
  if (window.__yanExtTrans) {
    if (window.__yanExtTrans < 1103) {
      try { window.__yanExtTrans = 1103; } catch (e) {}
    } else {
      return;
    }
  }
  window.__yanExtTrans = 1103;

  var VER = '1.1.03';
  var MAX_BLOCKS = 220;
  var SPLIT_CHARS = 380;
  var MAX_Q_LEN = 3300;
  var MAX_SRC = 8000;
  var CONCURRENCY = 2;
  var CACHE_NAME = 'yan_ext_tr_cache_v1';
  var CACHE_MAX = 240;
  var CACHE_KEEP = 200;

  var busy = false, shown = false, btn = null;
  var pageLang = 'en', targetLang = 'zh-CN', srcLang = 'en';
  var runGen = 0;
  var BAD = /MYMEMORY WARNING|PLEASE SELECT|INVALID|QUOTA|LIMIT EXCEEDED|LENGTH LIMIT/i;
  var BLOCK_TAGS = { DIV: 1, SECTION: 1, ARTICLE: 1, MAIN: 1 };
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, CODE: 1, PRE: 1, SVG: 1, CANVAS: 1, BUTTON: 1, SELECT: 1, OPTION: 1, INPUT: 1, IFRAME: 1, VIDEO: 1, AUDIO: 1 };
  var SEM_SEL = 'p,h1,h2,h3,h4,h5,h6,li,blockquote,figcaption,td,th,dd,dt,summary,caption';
  var SCAN_SEL = SEM_SEL + ',div,section,article,main';
  var SKIP_SEL = 'nav,footer,aside,.yan-ext-tr,script,style,noscript,textarea,code,pre,button,select,[contenteditable="true"],[role="navigation"],[role="banner"],[role="contentinfo"]';
  var LANG_NAMES = { 'zh-CN': '简体中文', 'zh-TW': '繁體中文', en: 'English', ja: '日本語', ko: '한국어', fr: 'Français', de: 'Deutsch', es: 'Español', ru: 'Русский', it: 'Italiano', pt: 'Português', ar: 'العربية', th: 'ไทย', vi: 'Tiếng Việt', id: 'Bahasa Indonesia', nl: 'Nederlands', tr: 'Türkçe', pl: 'Polski', sv: 'Svenska', ms: 'Bahasa Melayu', he: 'עברית', hi: 'हिन्दी', uk: 'Українська' };
  var cache = loadCache();
  var cacheSaveTimer = null;
  var autoTimer = null, pendingAuto = false, observer = null;

  function loadCache() {
    try {
      var raw = window.localStorage && localStorage.getItem(CACHE_NAME);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o === 'object') return o;
      }
    } catch (e) {}
    return {};
  }

  function saveCacheSoon() {
    if (cacheSaveTimer) return;
    cacheSaveTimer = setTimeout(function () {
      cacheSaveTimer = null;
      try {
        var keys = Object.keys(cache);
        if (keys.length > CACHE_MAX) {
          for (var i = 0; i < keys.length - CACHE_KEEP; i++) delete cache[keys[i]];
        }
        localStorage.setItem(CACHE_NAME, JSON.stringify(cache));
      } catch (e) {}
    }, 900);
  }

  function cacheSet(key, val) {
    cache[key] = val;
    saveCacheSoon();
  }

  function toast(msg) {
    try {
      var t = document.getElementById('yan-ext-tr-toast');
      if (!t) {
        if (!document.body) return;
        t = document.createElement('div');
        t.id = 'yan-ext-tr-toast';
        t.style.cssText = 'position:fixed;left:50%;bottom:212px;transform:translateX(-50%);z-index:2147483647;background:rgba(20,24,32,.88);color:#fff;padding:8px 14px;border-radius:999px;font:600 12px/1.3 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;max-width:82vw;text-align:center;pointer-events:none;transition:opacity .2s;';
        document.body.appendChild(t);
      }
      t.textContent = msg;
      t.style.opacity = '1';
      clearTimeout(t.__tm);
      t.__tm = setTimeout(function () { t.style.opacity = '0'; }, 2200);
    } catch (e) {}
  }

  function setBtn(text, active) {
    if (!btn) return;
    btn.textContent = text;
    btn.style.background = active
      ? 'linear-gradient(145deg,#2459DD,#3E74FF)'
      : 'linear-gradient(145deg,#2F6BFF,#5B8CFF)';
    btn.style.boxShadow = active
      ? '0 6px 18px rgba(47,107,255,.58), inset 0 0 0 2px rgba(255,255,255,.9)'
      : '0 6px 18px rgba(47,107,255,.4)';
  }

  function stats(s) {
    var han = (s.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length;
    var kana = (s.match(/[\u3040-\u30ff\u31f0-\u31ff]/g) || []).length;
    var hang = (s.match(/[\uac00-\ud7af]/g) || []).length;
    var cyr = (s.match(/[\u0400-\u04ff]/g) || []).length;
    var lat = (s.match(/[A-Za-z\u00c0-\u024f]/g) || []).length;
    return { han: han, kana: kana, hang: hang, cyr: cyr, lat: lat, total: han + kana + hang + cyr + lat };
  }

  function normalizeLang(raw) {
    raw = String(raw || '').toLowerCase().replace(/_/g, '-');
    if (!raw) return '';
    if (raw.indexOf('zh') === 0) {
      return (raw.indexOf('tw') >= 0 || raw.indexOf('hk') >= 0 || raw.indexOf('hant') >= 0) ? 'zh-TW' : 'zh-CN';
    }
    var m = raw.split('-')[0];
    var map = { en: 'en', ja: 'ja', ko: 'ko', fr: 'fr', de: 'de', es: 'es', ru: 'ru', it: 'it', pt: 'pt', ar: 'ar', th: 'th', vi: 'vi', id: 'id', nl: 'nl', tr: 'tr', pl: 'pl', sv: 'sv', ms: 'ms', he: 'he', hi: 'hi', uk: 'uk' };
    return map[m] || m;
  }

  function langName(code) {
    return LANG_NAMES[code] || String(code || '').toUpperCase();
  }

  function detectPageLang() {
    var attr = normalizeLang(document.documentElement.lang || document.documentElement.getAttribute('xml:lang') || '');
    var t = '';
    try {
      var main = document.querySelector('article, main, [role="main"]') || document.body;
      t = ((main && (main.innerText || main.textContent)) || '') + ' ';
      if (document.body) t += (document.body.innerText || document.body.textContent || '');
    } catch (e) {}
    t = t.replace(/\s+/g, ' ').slice(0, 3500);
    var s = stats(t);
    if (s.kana >= 6 && (s.kana + s.han) >= s.total * 0.12) return 'ja';
    if (s.hang >= 6 && s.hang >= s.total * 0.12) return 'ko';
    if (s.han >= 5 && (s.han + s.kana + s.hang) >= s.total * 0.15) {
      return attr === 'zh-TW' ? 'zh-TW' : 'zh-CN';
    }
    if (attr && attr !== 'zh-CN' && attr !== 'zh-TW' && attr !== 'en') return attr;
    if (s.cyr >= 8 && s.cyr >= s.total * 0.3) return 'ru';
    if (attr === 'en') return 'en';
    if (s.lat >= s.total * 0.4) return 'en';
    if (attr === 'zh-CN' || attr === 'zh-TW') return attr;
    return 'en';
  }

  function initLang() {
    pageLang = detectPageLang();
    var zh = pageLang === 'zh-CN' || pageLang === 'zh-TW';
    targetLang = zh ? 'en' : 'zh-CN';
    if (zh) srcLang = pageLang;
    else if (/^[a-z]{2}(-[A-Z]{2})?$/.test(pageLang)) srcLang = pageLang;
    else srcLang = 'autodetect';
  }

  function isTargetText(t) {
    var s = stats(t);
    if (targetLang === 'zh-CN' || targetLang === 'zh-TW') {
      if (s.kana >= 2 || s.hang >= 2) return false;
      return s.han >= 2 && s.han >= (s.han + s.lat) * 0.55;
    }
    if (targetLang === 'en') {
      return s.han === 0 && s.kana === 0 && s.hang === 0 && s.lat >= 3;
    }
    return false;
  }

  function textOf(el) {
    var t = '';
    try { t = el.innerText || el.textContent || ''; } catch (e) { t = el.textContent || ''; }
    return t.replace(/\s+/g, ' ').trim();
  }

  function skipContext(el) {
    if (!el || !el.closest) return false;
    try { return !!el.closest(SKIP_SEL); } catch (e) { return false; }
  }

  function hasBlockChild(el) {
    var ch = el.children || [];
    for (var i = 0; i < ch.length; i++) {
      var tag = ch[i].tagName || '';
      if (BLOCK_TAGS[tag] || tag === 'UL' || tag === 'OL' || tag === 'TABLE' || tag === 'FORM') {
        if (textOf(ch[i]).length >= 6) return true;
      }
    }
    return false;
  }

  function pickBlocks() {
    var out = [];
    if (!document.body) return out;
    var nodes;
    try { nodes = document.body.querySelectorAll(SCAN_SEL); } catch (e) { return out; }
    var scanned = 0;
    for (var k = 0; k < nodes.length && out.length < MAX_BLOCKS && scanned < 9000; k++) {
      var el = nodes[k];
      var tag = el.tagName || '';
      if (SKIP_TAGS[tag]) continue;
      scanned++;
      if (el.id === 'yan-ext-tr-btn' || el.id === 'yan-ext-tr-toast') continue;
      if (el.getAttribute && el.getAttribute('data-yan-tr')) continue;
      if (el.querySelector && el.querySelector('.yan-ext-tr')) continue;
      if (skipContext(el)) continue;
      if (el.namespaceURI && el.namespaceURI.indexOf('svg') >= 0) continue;
      if (el.getAttribute && el.getAttribute('aria-hidden') === 'true') continue;
      var isBlock = !!BLOCK_TAGS[tag];
      if (el.querySelector && el.querySelector(SEM_SEL)) continue;
      if (isBlock && hasBlockChild(el)) continue;
      var txt = textOf(el);
      if (txt.length < (isBlock ? 8 : 4) || txt.length > MAX_SRC) continue;
      if (!/[A-Za-z\u4e00-\u9fff\u3400-\u4dbf\u3040-\u30ff\uac00-\ud7af\u0400-\u04ff]/.test(txt)) continue;
      if (/^(https?:\/\/|www\.)\S+$/i.test(txt)) continue;
      if (isTargetText(txt)) continue;
      try {
        var r = el.getBoundingClientRect();
        if (r.width < 20 || r.height < 8) continue;
      } catch (e) {}
      out.push({ el: el, t: txt });
    }
    return out;
  }

  function splitText(text) {
    text = text.replace(/\s+/g, ' ').trim();
    if (text.length <= SPLIT_CHARS) return [text];
    var raw = text.match(/[^.!?。！？；;]+[.!?。！？；;]*\s*/g);
    if (!raw) raw = [text];
    var out = [], cur = '';
    function pushCur() { if (cur) { out.push(cur); cur = ''; } }
    for (var i = 0; i < raw.length; i++) {
      var p = raw[i].replace(/\s+/g, ' ').trim();
      if (!p) continue;
      if (p.length > SPLIT_CHARS) {
        pushCur();
        var rest = p;
        while (rest.length > SPLIT_CHARS) {
          var cut = rest.lastIndexOf(' ', SPLIT_CHARS);
          if (cut < SPLIT_CHARS * 0.5) cut = SPLIT_CHARS;
          out.push(rest.slice(0, cut).trim());
          rest = rest.slice(cut).trim();
        }
        if (rest) cur = rest;
      } else if (!cur) {
        cur = p;
      } else if (cur.length + 1 + p.length <= SPLIT_CHARS) {
        cur += ' ' + p;
      } else {
        pushCur();
        cur = p;
      }
    }
    pushCur();
    return out;
  }

  function decodeEntities(s) {
    try {
      var ta = document.createElement('textarea');
      ta.innerHTML = s;
      return ta.value;
    } catch (e) { return s; }
  }

  function delay(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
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

  function myMemory(text, src, dst, ms) {
    var pair = (src || 'autodetect') + '|' + dst;
    var url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=' + encodeURIComponent(pair);
    return fetchJSON(url, ms || 8000, function (j) {
      var t = j && j.responseData && j.responseData.translatedText;
      var st = j && j.responseStatus;
      if (t && String(st) === '200' && j.quotaFinished !== true && !BAD.test(String(t))) {
        var out = decodeEntities(String(t)).replace(/\r/g, '').trim();
        if (out) return out;
      }
      var e = new Error('bad');
      e.quota = j && (j.quotaFinished === true || String(st) === '403' || String(st) === '429');
      throw e;
    });
  }

  function googleFree(texts, ms) {
    var sl = (srcLang && srcLang !== 'autodetect' && /^[a-z]{2}(-[A-Za-z]{2,4})?$/.test(srcLang)) ? srcLang : 'auto';
    var url = 'https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=' + encodeURIComponent(sl) + '&tl=' + encodeURIComponent(targetLang);
    for (var i = 0; i < texts.length; i++) url += '&q=' + encodeURIComponent(texts[i]);
    return fetchJSON(url, ms || 9000, function (j) {
      if (!j || !j.length) throw new Error('empty');
      var out = [];
      for (var k = 0; k < j.length; k++) {
        var x = j[k], s = '';
        while (Array.isArray(x)) x = x[0];
        if (typeof x === 'string') s = x.replace(/\r/g, '').trim();
        if (!s) throw new Error('empty item');
        out.push(s);
      }
      if (out.length !== texts.length) throw new Error('length');
      return out;
    });
  }

  function myMemoryRaw(text, ms) {
    var src = (srcLang && srcLang !== 'autodetect') ? srcLang : 'Autodetect';
    return myMemory(text, src, targetLang, ms || 8000);
  }

  function myMemoryBatch(texts) {
    if (texts.length === 1) {
      return myMemoryRaw(texts[0], 8000).then(function (t) { return [t]; });
    }
    return myMemoryRaw(texts.join('\n'), 8000).then(function (txt) {
      var parts = String(txt).split('\n');
      for (var i = 0; i < parts.length; i++) parts[i] = parts[i].replace(/\s+/g, ' ').trim();
      while (parts.length > texts.length && parts[parts.length - 1] === '') parts.pop();
      if (parts.length === texts.length) {
        for (var j = 0; j < parts.length; j++) if (!parts[j]) throw new Error('split empty');
        return parts;
      }
      throw new Error('split');
    });
  }

  function myMemorySingles(texts) {
    var out = new Array(texts.length), p = Promise.resolve();
    for (var i = 0; i < texts.length; i++) {
      (function (idx) {
        p = p.then(function () {
          return myMemoryRaw(texts[idx], 6500).then(function (t) { out[idx] = t; }, function () { out[idx] = null; });
        });
      })(i);
    }
    return p.then(function () { return out; });
  }

  function checkArr(texts, arr) {
    if (!arr || arr.length !== texts.length) throw new Error('length');
    for (var i = 0; i < arr.length; i++) if (!arr[i]) throw new Error('empty');
    return arr;
  }

  function translateTexts(texts) {
    return googleFree(texts, 9000).then(function (arr) {
      return checkArr(texts, arr);
    }).catch(function () {
      return myMemoryBatch(texts).then(function (arr) {
        return checkArr(texts, arr);
      }).catch(function () {
        return delay(450).then(function () {
          return googleFree(texts, 8000);
        }).then(function (arr) {
          return checkArr(texts, arr);
        }).catch(function () {
          return myMemorySingles(texts);
        });
      });
    });
  }

  function cacheKey(text) {
    return (srcLang || 'auto') + '>' + targetLang + '\n' + text;
  }

  function translateSingles(segs) {
    var out = new Array(segs.length), p = Promise.resolve();
    for (var i = 0; i < segs.length; i++) {
      (function (idx) {
        p = p.then(function () {
          return translateTexts([segs[idx].text]).then(function (a) { out[idx] = a[0]; }, function () { out[idx] = null; });
        });
      })(i);
    }
    return p.then(function () { return out; });
  }

  function translateBatch(segs) {
    if (segs.length === 1) {
      var ck0 = cacheKey(segs[0].text);
      if (cache[ck0]) return Promise.resolve([cache[ck0]]);
      return translateTexts([segs[0].text]).then(function (a) { return [a[0]]; });
    }
    var texts = [];
    for (var i = 0; i < segs.length; i++) texts.push(segs[i].text);
    return translateTexts(texts).catch(function () {
      return translateSingles(segs);
    });
  }
  function appendTr(el, text) {
    try {
      var sp = document.createElement('span');
      sp.className = 'yan-ext-tr';
      sp.setAttribute('data-yan-ver', VER);
      sp.style.cssText = 'display:block;box-sizing:border-box;margin:4px 0 2px;padding:4px 8px;border-left:3px solid #2F6BFF;background:rgba(47,107,255,.08);border-radius:4px;color:inherit;font:400 13px/1.6 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;letter-spacing:0;text-indent:0;opacity:.95;white-space:normal;';
      sp.textContent = text;
      el.appendChild(sp);
      if (el.setAttribute) el.setAttribute('data-yan-tr', VER);
    } catch (e) {}
  }

  function clearTr(toastMsg) {
    runGen++;
    busy = false;
    pendingAuto = false;
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    var els = document.querySelectorAll('.yan-ext-tr');
    for (var k = 0; k < els.length; k++) {
      if (els[k].parentNode) els[k].parentNode.removeChild(els[k]);
    }
    var marked = document.querySelectorAll('[data-yan-tr]');
    for (var m = 0; m < marked.length; m++) marked[m].removeAttribute('data-yan-tr');
    shown = false;
    setBtn('译', false);
    if (toastMsg !== false) toast(toastMsg || '已恢复原文 / Original restored');
  }

  function joinParts(parts) {
    var arr = [];
    for (var i = 0; i < parts.length; i++) if (parts[i]) arr.push(parts[i]);
    if (targetLang === 'zh-CN' || targetLang === 'zh-TW' || targetLang === 'ja') return arr.join('');
    return arr.join(' ');
  }

  function isOurs(node) {
    try {
      var el = node && node.nodeType === 1 ? node : (node && node.parentNode);
      if (!el || !el.closest) return false;
      return !!el.closest('.yan-ext-tr,#yan-ext-tr-btn,#yan-ext-tr-toast');
    } catch (e) { return false; }
  }

  function scheduleAuto() {
    if (autoTimer) clearTimeout(autoTimer);
    autoTimer = setTimeout(function () {
      autoTimer = null;
      if (busy) { pendingAuto = true; return; }
      if (!shown) return;
      translatePage(true);
    }, 1000);
  }

  function startObserver() {
    if (observer || !window.MutationObserver || !document.body) return;
    try {
      observer = new MutationObserver(function (muts) {
        if (!shown && !busy) return;
        var relevant = false;
        for (var i = 0; i < muts.length; i++) {
          var mu = muts[i];
          if (mu.type === 'characterData') {
            if (!isOurs(mu.target)) { relevant = true; break; }
          } else if (mu.type === 'childList') {
            var j, n, hit = false;
            for (j = 0; j < mu.addedNodes.length; j++) {
              n = mu.addedNodes[j];
              if (n.nodeType === 1 && !isOurs(n)) { hit = true; break; }
              if (n.nodeType === 3 && n.nodeValue && n.nodeValue.replace(/\s+/g, '').length > 2 && !isOurs(n)) { hit = true; break; }
            }
            if (!hit) {
              for (j = 0; j < mu.removedNodes.length; j++) {
                n = mu.removedNodes[j];
                if (!isOurs(n)) { hit = true; break; }
              }
            }
            if (hit && !isOurs(mu.target)) { relevant = true; break; }
          }
        }
        if (!relevant) return;
        if (busy) { pendingAuto = true; return; }
        if (shown) scheduleAuto();
      });
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    } catch (e) { observer = null; }
  }

  function translatePage(isAuto) {
    if (!isAuto) initLang();
    var blocks = pickBlocks();
    if (!blocks.length) {
      if (!isAuto) toast('当前页面没有可翻译的正文');
      return;
    }
    var myGen = ++runGen;
    busy = true;
    if (!isAuto) shown = false;
    setBtn('…', isAuto ? shown : false);
    if (!isAuto) toast('正在翻译 ' + langName(pageLang) + ' → ' + langName(targetLang) + '…');

    var doneBlocks = 0, translated = 0, failedBlocks = 0;
    var lastProg = 0;
    var finished = false;

    function finishRun() {
      if (finished || myGen !== runGen) return;
      finished = true;
      busy = false;
      if (translated > 0) {
        shown = true;
        setBtn('译', true);
        if (!isAuto) {
          toast('已翻译 ' + translated + ' 段' + (failedBlocks ? '，' + failedBlocks + ' 段未翻译' : '') + '，再点「译」恢复原文');
        }
        startObserver();
      } else if (isAuto) {
        setBtn('译', shown);
      } else {
        shown = false;
        setBtn('译', false);
        toast('翻译服务暂不可用，请检查网络后重试');
      }
      if (pendingAuto && shown) {
        pendingAuto = false;
        scheduleAuto();
      }
    }

    function progress() {
      if (finished || isAuto) return;
      var now = Date.now();
      if (now - lastProg > 600 && doneBlocks < blocks.length) {
        lastProg = now;
        toast('正在翻译 ' + doneBlocks + '/' + blocks.length + ' 段');
      }
    }

    function finalizeBlock(b) {
      if (b.done) return;
      b.done = true;
      doneBlocks++;
      var arr = [];
      for (var i = 0; i < b.parts.length; i++) if (b.parts[i]) arr.push(b.parts[i]);
      if (arr.length) {
        appendTr(b.el, joinParts(b.parts));
        translated++;
      } else {
        failedBlocks++;
      }
      progress();
      if (doneBlocks >= blocks.length) finishRun();
    }

    var segs = [];
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      var pieces = splitText(b.t);
      b.parts = new Array(pieces.length);
      b.pending = pieces.length;
      b.done = false;
      for (var j = 0; j < pieces.length; j++) {
        var ck = cacheKey(pieces[j]);
        if (cache[ck]) {
          b.parts[j] = cache[ck];
          b.pending--;
        } else {
          segs.push({ block: b, idx: j, text: pieces[j] });
        }
      }
      if (b.pending === 0) finalizeBlock(b);
    }
    if (doneBlocks >= blocks.length) { finishRun(); return; }

    var batches = [], cur = [], curLen = 0;
    for (var s = 0; s < segs.length; s++) {
      var seg = segs[s];
      var add = encodeURIComponent(seg.text).length + 9;
      if (cur.length && curLen + add > MAX_Q_LEN) {
        batches.push(cur);
        cur = [];
        curLen = 0;
      }
      cur.push(seg);
      curLen += add;
    }
    if (cur.length) batches.push(cur);

    var nextBatch = 0, active = 0, consecutiveFail = 0, aborted = false;

    function handleBatch(batch, results) {
      if (finished || myGen !== runGen) return;
      var any = false;
      for (var i = 0; i < batch.length; i++) {
        var sg = batch[i];
        var val = results && results[i];
        if (val) {
          any = true;
          cacheSet(cacheKey(sg.text), val);
          sg.block.parts[sg.idx] = val;
        }
        sg.block.pending--;
        if (sg.block.pending <= 0) finalizeBlock(sg.block);
      }
      if (any) consecutiveFail = 0;
      else consecutiveFail++;
      if (!any && consecutiveFail >= 2 && translated === 0) {
        aborted = true;
        for (var k = 0; k < blocks.length; k++) {
          var bb = blocks[k];
          if (!bb.done) {
            bb.done = true;
            failedBlocks++;
            doneBlocks++;
          }
        }
        finishRun();
        return;
      }
      pump();
    }

    function pump() {
      if (finished || myGen !== runGen || aborted) return;
      while (active < CONCURRENCY && nextBatch < batches.length) {
        var batch = batches[nextBatch++];
        active++;
        (function (bt) {
          translateBatch(bt).then(function (results) {
            active--;
            handleBatch(bt, results);
          }, function () {
            active--;
            handleBatch(bt, null);
          });
        })(batch);
      }
      if (active === 0 && nextBatch >= batches.length && doneBlocks >= blocks.length) finishRun();
    }

    pump();
  }

  var POS_KEY = 'yan_ext_tr_btn_pos_v1';
  var lastDragEnd = 0;

  function viewportSize() {
    var de = document.documentElement || {};
    return {
      w: Math.max(0, de.clientWidth || window.innerWidth || 0),
      h: Math.max(0, de.clientHeight || window.innerHeight || 0)
    };
  }
  function clampBtnPos(x, y) {
    var bw = (btn && btn.offsetWidth) || 38, bh = (btn && btn.offsetHeight) || 38;
    var vp = viewportSize(), m = 4;
    if (!vp.w || !vp.h) return { x: x, y: y };
    x = Math.max(m, Math.min(vp.w - bw - m, x));
    y = Math.max(m, Math.min(vp.h - bh - m, y));
    return { x: Math.round(x), y: Math.round(y) };
  }
  function applyBtnPos(x, y, save) {
    if (!btn) return;
    var p = clampBtnPos(x, y);
    btn.style.left = p.x + 'px';
    btn.style.top = p.y + 'px';
    btn.style.right = 'auto';
    btn.style.bottom = 'auto';
    if (save) {
      try { localStorage.setItem(POS_KEY, JSON.stringify({ l: p.x, t: p.y })); } catch (e) {}
    }
  }
  function loadBtnPos() {
    try {
      var raw = localStorage.getItem(POS_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (o && typeof o.l === 'number' && typeof o.t === 'number' && isFinite(o.l) && isFinite(o.t)) return o;
    } catch (e) {}
    return null;
  }
  function keepBtnInView() {
    if (!btn || !btn.style.left) return;
    try {
      var r = btn.getBoundingClientRect();
      applyBtnPos(r.left, r.top, false);
    } catch (e) {}
  }

  function onClick(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (Date.now() - lastDragEnd < 350) return;
    if (busy) {
      clearTr('已停止翻译，已恢复原文');
      return;
    }
    if (shown) {
      clearTr();
      return;
    }
    translatePage(false);
  }

  function initBtnDrag() {
    if (!btn || btn.__yanDragInit) return;
    btn.__yanDragInit = 1;
    function startDrag(clientX, clientY) {
      var r = btn.getBoundingClientRect();
      var sx = clientX, sy = clientY, ox = r.left, oy = r.top;
      var moved = false;
      return {
        move: function (cx, cy, ev) {
          var dx = cx - sx, dy = cy - sy;
          if (!moved && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
            moved = true;
            btn.style.cursor = 'grabbing';
            btn.style.transform = 'scale(1.06)';
            try { var sel = window.getSelection && window.getSelection(); if (sel && sel.removeAllRanges) sel.removeAllRanges(); } catch (e) {}
          }
          if (!moved) return;
          if (ev && ev.cancelable) { try { ev.preventDefault(); } catch (e) {} }
          var p = clampBtnPos(ox + dx, oy + dy);
          btn.style.left = p.x + 'px';
          btn.style.top = p.y + 'px';
          btn.style.right = 'auto';
          btn.style.bottom = 'auto';
        },
        end: function () {
          if (!moved) return;
          lastDragEnd = Date.now();
          btn.style.cursor = 'grab';
          btn.style.transform = '';
          try {
            var r2 = btn.getBoundingClientRect();
            applyBtnPos(r2.left, r2.top, true);
          } catch (e) {}
        }
      };
    }
    if (window.PointerEvent) {
      btn.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (e.isPrimary === false) return;
        var pid = e.pointerId;
        var d = startDrag(e.clientX, e.clientY);
        function onMove(ev) {
          if (ev.pointerId !== pid) return;
          d.move(ev.clientX, ev.clientY, ev);
        }
        function onUp(ev) {
          if (ev.pointerId !== pid) return;
          cleanup();
          d.end();
        }
        function onCancel(ev) {
          if (ev.pointerId !== pid) return;
          cleanup();
          d.end();
        }
        function cleanup() {
          try {
            window.removeEventListener('pointermove', onMove, true);
            window.removeEventListener('pointerup', onUp, true);
            window.removeEventListener('pointercancel', onCancel, true);
          } catch (err) {}
        }
        window.addEventListener('pointermove', onMove, true);
        window.addEventListener('pointerup', onUp, true);
        window.addEventListener('pointercancel', onCancel, true);
      }, false);
    } else {
      btn.addEventListener('mousedown', function (e) {
        if (e.button !== 0) return;
        var d = startDrag(e.clientX, e.clientY);
        function onMove(ev) { d.move(ev.clientX, ev.clientY, ev); }
        function onUp() { cleanup(); d.end(); }
        function cleanup() {
          try {
            window.removeEventListener('mousemove', onMove, true);
            window.removeEventListener('mouseup', onUp, true);
          } catch (err) {}
        }
        window.addEventListener('mousemove', onMove, true);
        window.addEventListener('mouseup', onUp, true);
      }, false);
      btn.addEventListener('touchstart', function (e) {
        if (!e.touches || e.touches.length !== 1) return;
        var t0 = e.touches[0];
        var tid = t0.identifier;
        var d = startDrag(t0.clientX, t0.clientY);
        function findTouch(list) {
          for (var i = 0; i < list.length; i++) if (list[i].identifier === tid) return list[i];
          return null;
        }
        function onMove(ev) {
          var tt = findTouch(ev.touches || []);
          if (!tt) return;
          d.move(tt.clientX, tt.clientY, ev);
        }
        function onEnd() { cleanup(); d.end(); }
        function cleanup() {
          try {
            window.removeEventListener('touchmove', onMove, true);
            window.removeEventListener('touchend', onEnd, true);
            window.removeEventListener('touchcancel', onEnd, true);
          } catch (err) {}
        }
        window.addEventListener('touchmove', onMove, { capture: true, passive: false });
        window.addEventListener('touchend', onEnd, true);
        window.addEventListener('touchcancel', onEnd, true);
      }, { passive: true });
    }
  }

  function mk() {
    if (!document.body) return;
    if (btn && btn.parentNode) return;
    btn = document.createElement('div');
    btn.id = 'yan-ext-tr-btn';
    btn.setAttribute('role', 'button');
    btn.setAttribute('data-ver', VER);
    btn.setAttribute('title', '网页翻译 v' + VER);
    btn.style.cssText = 'position:fixed;right:12px;bottom:148px;z-index:2147483647;width:38px;height:38px;box-sizing:border-box;border-radius:50%;background:linear-gradient(145deg,#2F6BFF,#5B8CFF);color:#fff;display:flex;align-items:center;justify-content:center;font:800 15px/1 -apple-system,sans-serif;box-shadow:0 6px 18px rgba(47,107,255,.4);user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;cursor:grab;border:2px solid rgba(255,255,255,.75);touch-action:none;-webkit-tap-highlight-color:transparent;';
    setBtn('译', shown);
    btn.addEventListener('click', onClick, false);
    document.body.appendChild(btn);
    initBtnDrag();
    var saved = loadBtnPos();
    if (saved) applyBtnPos(saved.l, saved.t, false);
  }

  window.addEventListener('resize', keepBtnInView, false);
  window.addEventListener('orientationchange', function () {
    setTimeout(keepBtnInView, 120);
  }, false);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mk);
  } else {
    mk();
  }
  setTimeout(mk, 800);
  setInterval(mk, 1200);
})();
