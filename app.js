/* 淨灘成果圖卡產生器 — 純前端，ES5 語法以支援舊手機 */
(function () {
  'use strict';

  var KEY_DRAFT = 'beachcard.draft.v1';
  var KEY_RECS = 'beachcard.records.v1';
  var FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei","Heiti TC",sans-serif';
  var PRESETS = ['菸蒂', '塑膠瓶', '漁網', '保麗龍', '塑膠袋', '鐵鋁罐', '玻璃', '寶特瓶蓋', '其他'];

  var SERIES = ['#0072B2', '#E69F00', '#009E73', '#D55E00', '#CC79A7', '#56B4E9', '#F0E442', '#7F7F7F'];
  var THEMES = {
    ocean: { label: '海洋藍', bg: '#F4F9FC', panel: '#FFFFFF', line: '#8FA9B8', track: '#DCE6EC', text: '#0B2A3C', sub: '#3F5B6B', accent: '#00507A', onAccent: '#FFFFFF' },
    sun: { label: '暖陽橘', bg: '#FFF8EC', panel: '#FFFFFF', line: '#B59B7A', track: '#F0E3CF', text: '#2E200A', sub: '#5C4524', accent: '#8A3B00', onAccent: '#FFFFFF' },
    forest: { label: '森林綠', bg: '#F2F8F2', panel: '#FFFFFF', line: '#8DA98E', track: '#DDE9DD', text: '#10260F', sub: '#3A5A3B', accent: '#1B5E20', onAccent: '#FFFFFF' },
    dark: { label: '夜間高對比', bg: '#0F1820', panel: '#1B2733', line: '#7F95A6', track: '#33475A', text: '#FFFFFF', sub: '#CCD7E0', accent: '#FFD23F', onAccent: '#0F1820' }
  };

  var DEFAULT_FACTORS = [
    { name: '個空寶特瓶（約 25 公克）', kg: 0.025, on: true },
    { name: '袋 10 公斤的白米', kg: 10, on: true },
    { name: '位成年人的體重（約 60 公斤）', kg: 60, on: true },
    { name: '輛機車（約 110 公斤）', kg: 110, on: false },
    { name: '隻成年亞洲象（約 4000 公斤）', kg: 4000, on: false }
  ];

  var state;
  var records = [];
  var timer = null;

  function $(id) { return document.getElementById(id); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function num(v) {
    var n = parseFloat(String(v === undefined || v === null ? '' : v).replace(/,/g, ''));
    return (isFinite(n) && n > 0) ? n : 0;
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function newId() { return 'a' + new Date().getTime() + Math.floor(Math.random() * 1000); }

  function sampleState() {
    return {
      id: newId(), name: '範例：週末淨灘行動', date: today(), type: '海灘', people: 36, hours: 3,
      items: [
        { name: '菸蒂', kg: 1.2, count: 860 },
        { name: '塑膠瓶', kg: 9.5, count: 380 },
        { name: '漁網', kg: 18, count: 0 },
        { name: '保麗龍', kg: 6.3, count: 0 },
        { name: '塑膠袋', kg: 4.1, count: 0 },
        { name: '鐵鋁罐', kg: 5.4, count: 0 }
      ],
      factors: clone(DEFAULT_FACTORS), theme: 'ocean', chart: 'bar', metric: 'kg'
    };
  }
  function blankState() {
    var s = sampleState();
    s.name = ''; s.people = 0; s.hours = 0; s.items = [];
    s.factors = state ? clone(state.factors) : s.factors;
    s.theme = state ? state.theme : 'ocean';
    s.chart = state ? state.chart : 'bar';
    s.metric = 'kg';
    return s;
  }

  function normalize(s) {
    var d = sampleState();
    if (!s || typeof s !== 'object') return d;
    var out = {
      id: typeof s.id === 'string' && s.id ? s.id : newId(),
      name: String(s.name || '').slice(0, 40),
      date: String(s.date || '').slice(0, 10),
      type: (s.type === '河岸' || s.type === '山徑') ? s.type : '海灘',
      people: num(s.people), hours: num(s.hours),
      items: [], factors: [],
      theme: THEMES[s.theme] ? s.theme : 'ocean',
      chart: s.chart === 'pie' ? 'pie' : 'bar',
      metric: s.metric === 'count' ? 'count' : 'kg'
    };
    var i, a = s.items instanceof Array ? s.items : [];
    for (i = 0; i < a.length && i < 60; i++) {
      out.items.push({ name: String(a[i].name || '').slice(0, 20), kg: num(a[i].kg), count: num(a[i].count) });
    }
    a = s.factors instanceof Array ? s.factors : clone(DEFAULT_FACTORS);
    for (i = 0; i < a.length && i < 30; i++) {
      out.factors.push({ name: String(a[i].name || '').slice(0, 40), kg: num(a[i].kg), on: !!a[i].on });
    }
    return out;
  }

  /* ---------- 儲存 ---------- */
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsDel(k) { try { window.localStorage.removeItem(k); } catch (e) {} }
  function saveDraft() { lsSet(KEY_DRAFT, JSON.stringify(state)); }
  function saveRecs() {
    if (!lsSet(KEY_RECS, JSON.stringify(records))) status('無法寫入瀏覽器儲存空間（可能是無痕模式），請改用匯出 CSV 保存。', true);
  }
  function loadAll() {
    var d = lsGet(KEY_DRAFT), r = lsGet(KEY_RECS), i;
    try { state = d ? normalize(JSON.parse(d)) : sampleState(); } catch (e) { state = sampleState(); }
    try {
      var arr = r ? JSON.parse(r) : [];
      records = [];
      for (i = 0; i < arr.length; i++) records.push(normalize(arr[i]));
    } catch (e2) { records = []; }
  }
  function status(msg, err) {
    var el = $('status');
    el.textContent = msg;
    el.className = 'status' + (err ? ' err' : '');
  }

  /* ---------- 統計 ---------- */
  function totals(s) {
    var kg = 0, cnt = 0, i;
    for (i = 0; i < s.items.length; i++) { kg += s.items[i].kg; cnt += s.items[i].count; }
    return { kg: kg, count: cnt };
  }
  function fmt(n) {
    if (n >= 100) return commas(Math.round(n));
    if (n >= 10) return String(Math.round(n * 10) / 10);
    if (n >= 1) return String(Math.round(n * 10) / 10);
    return String(Math.round(n * 100) / 100);
  }
  function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fmtInt(n) { return commas(Math.round(n)); }

  function chartRows(s) {
    var rows = [], i, v, total = 0;
    for (i = 0; i < s.items.length; i++) {
      v = s.metric === 'count' ? s.items[i].count : s.items[i].kg;
      if (v > 0) rows.push({ name: s.items[i].name || '未命名', v: v });
    }
    rows.sort(function (a, b) { return b.v - a.v; });
    if (rows.length > 8) {
      var rest = 0;
      for (i = 7; i < rows.length; i++) rest += rows[i].v;
      rows = rows.slice(0, 7);
      rows.push({ name: '其他', v: rest });
    }
    for (i = 0; i < rows.length; i++) total += rows[i].v;
    for (i = 0; i < rows.length; i++) rows[i].pct = total ? rows[i].v / total * 100 : 0;
    return { rows: rows, total: total };
  }
  function valText(s, v) { return s.metric === 'count' ? fmtInt(v) + ' 件' : fmt(v) + ' 公斤'; }
  function pctText(p) { return (p < 1 ? '<1' : String(Math.round(p))) + '%'; }

  function compareList(s) {
    var t = totals(s), out = [], i, n, f;
    for (i = 0; i < s.factors.length; i++) {
      f = s.factors[i];
      if (!f.on || !f.kg || !f.name) continue;
      n = t.kg / f.kg;
      if (n >= 0.1) out.push({ n: n, name: f.name });
    }
    return out;
  }

  function altText(s) {
    var t = totals(s), c = chartRows(s), parts = [], i;
    parts.push((s.name || '淨灘活動') + '，' + (s.date || '') + '，' + s.type + '，' + fmtInt(s.people) + ' 人、' + fmt(s.hours) + ' 小時。');
    parts.push('共清出 ' + fmt(t.kg) + ' 公斤、' + fmtInt(t.count) + ' 件垃圾。');
    for (i = 0; i < c.rows.length; i++) parts.push(c.rows[i].name + ' ' + valText(s, c.rows[i].v) + '（' + pctText(c.rows[i].pct) + '）');
    var cl = compareList(s);
    for (i = 0; i < cl.length; i++) parts.push('相當於 ' + fmt(cl[i].n) + ' ' + cl[i].name);
    return parts.join('；').replace('；相當', '。相當');
  }

  /* ---------- 繪圖 ---------- */
  function font(size, bold) { return (bold ? 'bold ' : '') + Math.round(size) + 'px ' + FONT; }
  function fitText(ctx, text, maxW, size, bold, min) {
    var sz = size;
    ctx.font = font(sz, bold);
    while (ctx.measureText(text).width > maxW && sz > min) { sz -= 2; ctx.font = font(sz, bold); }
    if (ctx.measureText(text).width > maxW) {
      while (text.length > 1 && ctx.measureText(text + '…').width > maxW) text = text.slice(0, -1);
      text += '…';
    }
    return text;
  }
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }
  function lum(hex) {
    var r = parseInt(hex.substr(1, 2), 16), g = parseInt(hex.substr(3, 2), 16), b = parseInt(hex.substr(5, 2), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b);
  }

  function render(ctx, s) {
    var W = 1080, P = 60, t = THEMES[s.theme], tot = totals(s), y, i;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = t.bg; ctx.fillRect(0, 0, W, 4000);

    /* 標題區 */
    ctx.fillStyle = t.accent; ctx.fillRect(0, 0, W, 300);
    ctx.fillStyle = t.onAccent; ctx.textAlign = 'left';
    ctx.font = font(36, true);
    ctx.fillText((s.type === '海灘' ? '淨灘' : s.type === '河岸' ? '河川清理' : '山徑清理') + '成果報告', P, 80);
    ctx.fillText(fitText(ctx, s.name || '我們的清理行動', W - 2 * P, 72, true, 40), P, 175);
    ctx.fillStyle = t.onAccent;
    ctx.font = font(36, false);
    ctx.fillText((s.date || '日期未填') + '　・　' + s.type, P, 250);

    /* 大數字 */
    var big = s.metric === 'count' ? tot.count : tot.kg;
    var unit = s.metric === 'count' ? '件' : '公斤';
    ctx.fillStyle = t.sub; ctx.font = font(38, false);
    ctx.fillText('這次我們一共清出了', P, 372);
    var bt = s.metric === 'count' ? fmtInt(big) : fmt(big);
    ctx.fillStyle = t.accent; ctx.font = font(170, true);
    ctx.fillText(bt, P, 535);
    var bw = ctx.measureText(bt).width;
    ctx.fillStyle = t.text; ctx.font = font(56, true);
    ctx.fillText(unit + '垃圾', P + bw + 16, 535);
    ctx.fillStyle = t.sub; ctx.font = font(34, false);
    var other = s.metric === 'count' ? (tot.kg > 0 ? '總重量約 ' + fmt(tot.kg) + ' 公斤' : '') : (tot.count > 0 ? '另有可計數的垃圾共 ' + fmtInt(tot.count) + ' 件' : '');
    if (other) ctx.fillText(other, P, 590);

    /* 三格統計 */
    y = 630;
    var bwid = (W - 2 * P - 48) / 3, vals = [
      ['參加人數', fmtInt(s.people) + ' 人'],
      ['活動時數', fmt(s.hours) + ' 小時'],
      ['志工總時數', fmt(s.people * s.hours) + ' 人時']
    ];
    for (i = 0; i < 3; i++) {
      var bx = P + i * (bwid + 24);
      rrect(ctx, bx, y, bwid, 160, 16);
      ctx.fillStyle = t.panel; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = t.line; ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = t.sub; ctx.font = font(30, false);
      ctx.fillText(vals[i][0], bx + bwid / 2, y + 52);
      ctx.fillStyle = t.text;
      ctx.fillText(fitText(ctx, vals[i][1], bwid - 24, 52, true, 28), bx + bwid / 2, y + 120);
    }
    ctx.textAlign = 'left';
    y += 160 + 70;

    /* 圖表 */
    var cr = chartRows(s);
    ctx.fillStyle = t.text; ctx.font = font(44, true);
    ctx.fillText((s.chart === 'pie' ? '垃圾組成比例' : '垃圾種類排行') + (s.metric === 'count' ? '（件數）' : '（重量）'), P, y);
    y += 40;
    var r, c;
    if (!cr.rows.length) {
      ctx.fillStyle = t.sub; ctx.font = font(38, false);
      ctx.fillText('尚未輸入垃圾資料', P, y + 60);
      y += 110;
    } else if (s.chart === 'bar') {
      for (i = 0; i < cr.rows.length; i++) {
        r = cr.rows[i];
        ctx.fillStyle = t.text; ctx.font = font(36, true);
        ctx.textAlign = 'left';
        var rt = valText(s, r.v) + '（' + pctText(r.pct) + '）';
        ctx.font = font(34, false);
        var rw = ctx.measureText(rt).width;
        ctx.font = font(36, true);
        ctx.fillText(fitText(ctx, r.name, W - 2 * P - rw - 30, 36, true, 24), P, y + 44);
        ctx.font = font(34, false); ctx.textAlign = 'right';
        ctx.fillText(rt, W - P, y + 44);
        ctx.textAlign = 'left';
        rrect(ctx, P, y + 58, W - 2 * P, 30, 8); ctx.fillStyle = t.track; ctx.fill();
        var max = cr.rows[0].v, fw = Math.max(14, (W - 2 * P) * r.v / max);
        rrect(ctx, P, y + 58, fw, 30, 8); ctx.fillStyle = SERIES[i % 8]; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = s.theme === 'dark' ? '#FFFFFF' : '#12202B'; ctx.stroke();
        y += 112;
      }
    } else {
      var cx = W / 2, cy = y + 270, rad = 250, ang = -Math.PI / 2, a2, mid;
      for (i = 0; i < cr.rows.length; i++) {
        r = cr.rows[i];
        a2 = ang + (r.v / cr.total) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, rad, ang, a2, false); ctx.closePath();
        ctx.fillStyle = SERIES[i % 8]; ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = t.bg; ctx.stroke();
        if (r.pct >= 7) {
          mid = (ang + a2) / 2;
          ctx.textAlign = 'center';
          ctx.fillStyle = lum(SERIES[i % 8]) > 140 ? '#000000' : '#FFFFFF';
          ctx.font = font(36, true);
          ctx.fillText(pctText(r.pct), cx + Math.cos(mid) * rad * 0.65, cy + Math.sin(mid) * rad * 0.65 + 12);
        }
        ang = a2;
      }
      ctx.textAlign = 'left';
      y += 560;
      for (i = 0; i < cr.rows.length; i++) {
        r = cr.rows[i];
        ctx.fillStyle = SERIES[i % 8]; ctx.fillRect(P, y - 28, 34, 34);
        ctx.lineWidth = 2; ctx.strokeStyle = s.theme === 'dark' ? '#FFFFFF' : '#12202B'; ctx.strokeRect(P, y - 28, 34, 34);
        ctx.fillStyle = t.text; ctx.font = font(34, false);
        ctx.fillText(fitText(ctx, r.name + '　' + valText(s, r.v) + '（' + pctText(r.pct) + '）', W - 2 * P - 56, 34, false, 22), P + 52, y);
        y += 58;
      }
      y += 10;
    }

    /* 換算 */
    y += 30;
    ctx.fillStyle = t.text; ctx.font = font(44, true); ctx.textAlign = 'left';
    ctx.fillText('換算成生活中的東西', P, y);
    y += 30;
    var cl = compareList(s);
    if (!cl.length) {
      ctx.fillStyle = t.sub; ctx.font = font(34, false);
      ctx.fillText(tot.kg > 0 ? '尚未勾選換算項目' : '填入重量後，這裡會顯示生活化比喻', P, y + 50);
      y += 90;
    }
    for (i = 0; i < cl.length; i++) {
      rrect(ctx, P, y, W - 2 * P, 120, 16);
      ctx.fillStyle = t.panel; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = t.line; ctx.stroke();
      var p1 = '相當於 ', p2 = fmt(cl[i].n) + ' ', p3 = cl[i].name;
      ctx.font = font(34, false); var w1 = ctx.measureText(p1).width;
      ctx.font = font(64, true); var w2 = ctx.measureText(p2).width;
      ctx.font = font(38, true); var w3 = ctx.measureText(p3).width;
      var sc = Math.min(1, (W - 2 * P - 48) / (w1 + w2 + w3));
      var x = P + 24;
      ctx.fillStyle = t.sub; ctx.font = font(34 * sc, false); ctx.fillText(p1, x, y + 78); x += w1 * sc;
      ctx.fillStyle = t.accent; ctx.font = font(64 * sc, true); ctx.fillText(p2, x, y + 82); x += w2 * sc;
      ctx.fillStyle = t.text; ctx.font = font(38 * sc, true); ctx.fillText(p3, x, y + 78);
      y += 140;
    }
    y += 10;
    ctx.fillStyle = t.sub; ctx.font = font(26, false);
    ctx.fillText('數字為志工現場紀錄；換算僅為生活化比喻，供參考。', P, y + 30);
    return y + 70;
  }

  var scratch = null;
  function draw() {
    var cv = $('card');
    if (!cv.getContext) return;
    if (!scratch) { scratch = document.createElement('canvas'); scratch.width = 1080; scratch.height = 4000; }
    var h = render(scratch.getContext('2d'), state);
    cv.width = 1080; cv.height = h;
    render(cv.getContext('2d'), state);
    cv.setAttribute('aria-label', altText(state));
    $('alt').textContent = '圖卡文字版：' + altText(state);
  }

  /* ---------- 介面 ---------- */
  function later() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () { saveDraft(); draw(); }, 150);
  }
  function mk(tag, attrs, parent) {
    var e = document.createElement(tag), k;
    for (k in attrs) { if (attrs.hasOwnProperty(k)) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); } }
    if (parent) parent.appendChild(e);
    return e;
  }

  function buildItems() {
    var box = $('items'), i;
    box.innerHTML = '';
    if (!state.items.length) mk('p', { 'class': 'hint', text: '還沒有類別，請用上方快速按鈕或「新增自訂類別」。' }, box);
    for (i = 0; i < state.items.length; i++) (function (idx) {
      var it = state.items[idx], row = mk('div', { 'class': 'irow' }, box);
      var n = mk('input', { type: 'text', 'class': 'i-name', maxlength: '20', 'aria-label': '第 ' + (idx + 1) + ' 列類別名稱' }, row);
      var k = mk('input', { type: 'number', 'class': 'i-kg', min: '0', step: 'any', inputmode: 'decimal', 'aria-label': (it.name || '第 ' + (idx + 1) + ' 列') + ' 重量（公斤）' }, row);
      var c = mk('input', { type: 'number', 'class': 'i-cnt', min: '0', step: '1', inputmode: 'numeric', 'aria-label': (it.name || '第 ' + (idx + 1) + ' 列') + ' 數量（件）' }, row);
      var d = mk('button', { type: 'button', 'class': 'btn del', 'aria-label': '刪除 ' + (it.name || '第 ' + (idx + 1) + ' 列'), text: '刪除' }, row);
      n.value = it.name; k.value = it.kg || ''; c.value = it.count || '';
      n.oninput = function () { it.name = n.value; later(); };
      k.oninput = function () { it.kg = num(k.value); later(); };
      c.oninput = function () { it.count = num(c.value); later(); };
      d.onclick = function () { state.items.splice(idx, 1); buildItems(); later(); };
    })(i);
  }

  function buildFactors() {
    var box = $('factors'), i;
    box.innerHTML = '';
    for (i = 0; i < state.factors.length; i++) (function (idx) {
      var f = state.factors[idx], row = mk('div', { 'class': 'frow' }, box);
      var on = mk('input', { type: 'checkbox', 'class': 'f-on', 'aria-label': '顯示此換算：' + f.name }, row);
      mk('span', { text: '相當於 N' }, row);
      var n = mk('input', { type: 'text', 'class': 'f-name', maxlength: '40', 'aria-label': '換算名稱' }, row);
      mk('span', { text: '每個' }, row);
      var k = mk('input', { type: 'number', 'class': 'f-kg', min: '0', step: 'any', inputmode: 'decimal', 'aria-label': '每單位公斤數' }, row);
      mk('span', { text: '公斤' }, row);
      var d = mk('button', { type: 'button', 'class': 'btn del', 'aria-label': '刪除換算 ' + f.name, text: '刪除' }, row);
      on.checked = f.on; n.value = f.name; k.value = f.kg || '';
      on.onchange = function () { f.on = on.checked; later(); };
      n.oninput = function () { f.name = n.value; later(); };
      k.oninput = function () { f.kg = num(k.value); later(); };
      d.onclick = function () { state.factors.splice(idx, 1); buildFactors(); later(); };
    })(i);
  }

  function buildThemes() {
    var box = $('themes'), key;
    box.innerHTML = '';
    for (key in THEMES) { if (THEMES.hasOwnProperty(key)) (function (k) {
      var lab = mk('label', { 'class': 'opt' }, box);
      var r = mk('input', { type: 'radio', name: 'theme', value: k }, lab);
      var sw = mk('span', { 'class': 'sw' }, lab);
      sw.style.background = THEMES[k].accent;
      lab.appendChild(document.createTextNode(' ' + THEMES[k].label));
      r.onchange = function () { state.theme = k; syncOpts(); later(); };
    })(key); }
  }

  function syncOpts() {
    var groups = { theme: state.theme, chart: state.chart, metric: state.metric }, g, els, i;
    for (g in groups) {
      els = document.getElementsByName(g);
      for (i = 0; i < els.length; i++) {
        els[i].checked = (els[i].value === groups[g]);
        els[i].parentNode.className = 'opt' + (els[i].checked ? ' on' : '');
      }
    }
  }

  function syncForm() {
    $('f-name').value = state.name;
    $('f-date').value = state.date;
    $('f-type').value = state.type;
    $('f-people').value = state.people || '';
    $('f-hours').value = state.hours || '';
    buildItems(); buildFactors(); syncOpts();
  }

  function renderRecords() {
    var ul = $('records'), i;
    ul.innerHTML = '';
    if (!records.length) { mk('li', { text: '尚未儲存任何活動。' }, ul); return; }
    for (i = 0; i < records.length; i++) (function (idx) {
      var r = records[idx], t = totals(r), li = mk('li', {}, ul);
      mk('span', { 'class': 'r-t', text: (r.date || '無日期') + '　' + (r.name || '未命名') + '（' + r.type + '・' + fmtInt(r.people) + ' 人・' + fmt(t.kg) + ' 公斤）' }, li);
      var l = mk('button', { type: 'button', 'class': 'btn', text: '載入編輯', 'aria-label': '載入 ' + (r.name || '未命名') }, li);
      var d = mk('button', { type: 'button', 'class': 'btn del', text: '刪除', 'aria-label': '刪除紀錄 ' + (r.name || '未命名') }, li);
      l.onclick = function () {
        var c = clone(r); c.factors = state.factors.length ? clone(state.factors) : c.factors;
        state = normalize(c); syncForm(); saveDraft(); draw(); status('已載入「' + (r.name || '未命名') + '」。');
      };
      d.onclick = function () {
        if (!window.confirm('確定刪除這筆已儲存的活動？')) return;
        records.splice(idx, 1); saveRecs(); renderRecords(); status('已刪除。');
      };
    })(i);
  }

  function upsert(s) {
    var c = clone(s), i;
    for (i = 0; i < records.length; i++) if (records[i].id === c.id) { records[i] = c; return; }
    records.push(c);
  }

  /* ---------- CSV ---------- */
  var HEAD = ['活動名稱', '日期', '地點類型', '參加人數', '活動時數', '垃圾類別', '重量(公斤)', '數量(件)'];
  function csvCell(v) {
    var s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    if (/[",\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function toCSV(list) {
    var lines = [HEAD.join(',')], i, j, r, it, row;
    for (i = 0; i < list.length; i++) {
      r = list[i];
      var base = [csvCell(r.name), csvCell(r.date), csvCell(r.type), r.people, r.hours];
      if (!r.items.length) lines.push(base.concat(['', '', '']).join(','));
      for (j = 0; j < r.items.length; j++) {
        it = r.items[j];
        row = base.concat([csvCell(it.name), it.kg, it.count]);
        lines.push(row.join(','));
      }
    }
    return '﻿' + lines.join('\r\n') + '\r\n';
  }
  function parseCSV(text) {
    var rows = [], row = [], cell = '', q = false, i, ch;
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    for (i = 0; i < text.length; i++) {
      ch = text.charAt(i);
      if (q) {
        if (ch === '"') { if (text.charAt(i + 1) === '"') { cell += '"'; i++; } else q = false; }
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text.charAt(i + 1) === '\n') i++;
        row.push(cell); cell = ''; rows.push(row); row = [];
      } else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  function unq(s) { return /^'[=+\-@\t\r]/.test(s) ? s.slice(1) : s; }
  function importCSV(text) {
    var rows = parseCSV(text), i, r, key, map = {}, order = [], added = 0, rec;
    for (i = 1; i < rows.length; i++) {
      r = rows[i];
      if (r.length < 5 || (r.join('') === '')) continue;
      key = 'csv|' + r[0] + '|' + r[1] + '|' + r[2] + '|' + r[3] + '|' + r[4];
      if (!map[key]) {
        map[key] = { id: key, name: unq(r[0]), date: unq(r[1]), type: unq(r[2]), people: r[3], hours: r[4], items: [] };
        order.push(key);
      }
      if (r[5]) map[key].items.push({ name: unq(r[5]), kg: r[6], count: r[7] });
    }
    for (i = 0; i < order.length; i++) {
      rec = map[order[i]];
      rec.factors = clone(state.factors); rec.theme = state.theme; rec.chart = state.chart; rec.metric = 'kg';
      upsert(normalize(rec)); added++;
    }
    saveRecs(); renderRecords();
    status(added ? '已匯入 ' + added + ' 場活動，請到下方清單載入編輯。' : '沒有讀到有效資料，請確認是本工具匯出的 CSV 格式。', !added);
  }

  /* ---------- 下載 ---------- */
  function canDownloadAttr() { return 'download' in document.createElement('a'); }
  function saveBlob(blob, name) {
    if (window.navigator.msSaveBlob) { window.navigator.msSaveBlob(blob, name); return true; }
    var URLo = window.URL || window.webkitURL;
    if (!URLo || !URLo.createObjectURL || !canDownloadAttr()) return false;
    var a = document.createElement('a');
    a.href = URLo.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URLo.revokeObjectURL(a.href); }, 1000);
    return true;
  }
  function fileName() { return '成果圖卡-' + (state.date || today()) + '.png'; }
  function downloadCard() {
    draw();
    var cv = $('card');
    function fallback() {
      var w = window.open('', '_blank');
      var url = cv.toDataURL('image/png');
      if (w) { w.document.write('<title>成果圖卡</title><p style="font:18px sans-serif">請長按圖片，選擇「儲存圖片」</p><img style="max-width:100%" src="' + url + '">'); w.document.close(); status('已開啟圖片，請長按後儲存。'); }
      else status('瀏覽器擋住了新分頁，請允許彈出視窗後再試。', true);
    }
    try {
      if (cv.toBlob) {
        cv.toBlob(function (b) {
          if (b && saveBlob(b, fileName())) status('已下載圖卡。'); else fallback();
        }, 'image/png');
      } else if (cv.msToBlob && window.navigator.msSaveBlob) {
        window.navigator.msSaveBlob(cv.msToBlob(), fileName()); status('已下載圖卡。');
      } else fallback();
    } catch (e) { status('下載失敗，請改用截圖。', true); }
  }
  function exportCSV() {
    upsert(state); saveRecs(); renderRecords();
    var csv = toCSV(records).replace(/^﻿/, ''), name = '淨灘紀錄-' + today() + '.csv', blob;
    try { blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }); } catch (e) { blob = null; }
    if (blob && saveBlob(blob, name)) status('已匯出 ' + records.length + ' 場活動。');
    else {
      var w = window.open('data:text/csv;charset=utf-8,%EF%BB%BF' + encodeURIComponent(csv), '_blank');
      if (!w) status('無法下載，請允許彈出視窗。', true);
    }
  }

  /* ---------- 初始化 ---------- */
  function bind() {
    var map = { 'f-name': 'name', 'f-date': 'date', 'f-type': 'type' }, id;
    for (id in map) { if (map.hasOwnProperty(id)) (function (i, k) {
      $(i).oninput = $(i).onchange = function () { state[k] = $(i).value; later(); };
    })(id, map[id]); }
    $('f-people').oninput = function () { state.people = num(this.value); later(); };
    $('f-hours').oninput = function () { state.hours = num(this.value); later(); };

    var chips = document.querySelector('.chips'), i;
    for (i = 0; i < PRESETS.length; i++) (function (nm) {
      var b = mk('button', { type: 'button', 'class': 'chip', text: '＋' + nm }, chips);
      b.onclick = function () {
        state.items.push({ name: nm, kg: 0, count: 0 }); buildItems(); later();
        var rows = document.querySelectorAll('#items .i-kg');
        if (rows.length) rows[rows.length - 1].focus();
      };
    })(PRESETS[i]);

    $('add-item').onclick = function () {
      state.items.push({ name: '', kg: 0, count: 0 }); buildItems(); later();
      var rows = document.querySelectorAll('#items .i-name');
      if (rows.length) rows[rows.length - 1].focus();
    };
    $('add-factor').onclick = function () { state.factors.push({ name: '', kg: 0, on: true }); buildFactors(); later(); };
    $('reset-factor').onclick = function () { state.factors = clone(DEFAULT_FACTORS); buildFactors(); later(); };

    var cr = document.getElementsByName('chart'), mr = document.getElementsByName('metric');
    for (i = 0; i < cr.length; i++) cr[i].onchange = function () { state.chart = this.value; syncOpts(); later(); };
    for (i = 0; i < mr.length; i++) mr[i].onchange = function () { state.metric = this.value; syncOpts(); later(); };

    $('download').onclick = downloadCard;
    $('export').onclick = exportCSV;
    $('save-rec').onclick = function () { upsert(state); saveRecs(); saveDraft(); renderRecords(); status('已儲存到清單。'); };
    $('new-rec').onclick = function () { state = blankState(); state.date = today(); syncForm(); saveDraft(); draw(); status('已建立空白活動（配色與換算沿用）。'); };
    $('clear-form').onclick = function () {
      if (!window.confirm('要清空目前表單嗎？（已儲存的清單不受影響）')) return;
      var id0 = state.id; state = blankState(); state.id = id0; syncForm(); saveDraft(); draw(); status('已清空表單。');
    };
    $('wipe').onclick = function () {
      if (!window.confirm('確定要清除本機所有資料（草稿與全部已儲存活動）嗎？無法復原。')) return;
      lsDel(KEY_DRAFT); lsDel(KEY_RECS); records = []; state = sampleState();
      syncForm(); renderRecords(); draw(); status('已清除本機資料，並還原為範例。');
    };
    $('import').onchange = function () {
      var f = this.files && this.files[0], input = this;
      if (!f) return;
      if (!window.FileReader) { status('此瀏覽器不支援匯入。', true); return; }
      var rd = new FileReader();
      rd.onload = function () { importCSV(String(rd.result)); input.value = ''; };
      rd.onerror = function () { status('讀取檔案失敗。', true); };
      rd.readAsText(f, 'utf-8');
    };
  }

  loadAll();
  buildThemes();
  bind();
  syncForm();
  renderRecords();
  draw();
  saveDraft();
})();
