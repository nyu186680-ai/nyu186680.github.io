/* ============================================================
   智能刷题系统 · 应用逻辑
   ------------------------------------------------------------
   · 题库数据：data/questions.js（window.QUESTION_BANK）
   · 学习记录：localStorage（键名 quizbank.v1）
   · 题库与逻辑完全分离，替换题库不影响本文件
   ============================================================ */
(function () {
  'use strict';

  /* ==================== 1. 题库数据 ==================== */
  var BANK = window.QUESTION_BANK || { meta: {}, questions: [] };
  var QS = Array.isArray(BANK.questions) ? BANK.questions : [];
  var META = BANK.meta || {};
  var QMAP = Object.create(null);
  QS.forEach(function (q) { QMAP[q.id] = q; });

  var TYPE_LABEL = { single: '单选题', multi: '多选题', judge: '判断题' };
  var TYPE_SHORT = { single: '单选', multi: '多选', judge: '判断' };
  var TYPES = ['single', 'multi', 'judge'];
  var LS_KEY = 'quizbank.v1';

  /* ==================== 2. 基础工具 ==================== */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(ts) {
    var d = ts ? new Date(ts) : new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function fmtDT(ts) {
    if (!ts) return '—';
    var d = new Date(ts);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function fmtMS(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var m = Math.floor(s / 60), ss = s % 60, h = Math.floor(m / 60);
    return (h ? h + ':' + pad2(m % 60) : pad2(m)) + ':' + pad2(ss);
  }
  function pct(a, b) { return b > 0 ? Math.round(a / b * 100) : 0; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1900);
  }

  var ICON = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.6 12 3.4l9 7.2V20a1 1 0 0 1-1 1h-5.6v-6.2H9.6V21H4a1 1 0 0 1-1-1z"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.6 6h.01M3.6 12h.01M3.6 18h.01" stroke-width="2.6"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3h4v4"/><path d="M21 3 3 21"/><path d="M17 21h4v-4"/><path d="m21 21-6-6"/><path d="m3 3 6 6"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.8A1.8 1.8 0 0 1 5.8 3H20v18H5.8A1.8 1.8 0 0 1 4 19.2z"/><path d="M8 3v18"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3.5 2.6 5.5 6 .9-4.3 4.2 1 6-5.3-2.9-5.3 2.9 1-6L3.4 9.9l6-.9z"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V11M10 20V4M16 20v-6M22 20H2"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7z"/><path d="M14 3v4h4"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r=".8" fill="currentColor"/></svg>'
  };
  var FAV_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3.5 2.6 5.5 6 .9-4.3 4.2 1 6-5.3-2.9-5.3 2.9 1-6L3.4 9.9l6-.9z"/></svg>';

  var NAV = [
    { r: 'home', label: '首页', icon: 'home' },
    { r: 'sequence', label: '顺序刷题', icon: 'list' },
    { r: 'random', label: '随机刷题', icon: 'shuffle' },
    { r: 'exam', label: '模拟考试', icon: 'clock' },
    { r: 'wrong', label: '错题本', icon: 'book' },
    { r: 'fav', label: '收藏夹', icon: 'star' },
    { r: 'stats', label: '学习统计', icon: 'chart' }
  ];

  /* ==================== 3. 状态与持久化 ==================== */
  function blank() {
    return {
      v: 1,
      records: {},                    // qid -> {a,c,w,last,mastered,hist[]}
      fav: [],                        // [qid]
      seq: { f: 'all', i: 0, sel: {}, rev: {} },
      sess: null,                     // 临时练习会话
      examRun: null,                  // 进行中的模考
      examRes: null,                  // 最近一次模考结果
      exams: [],                      // 模考历史摘要
      daily: {},                      // 'YYYY-MM-DD' -> {a,c}
      ui: { wrongTab: 'pending', examSheet: false },
      settings: { rndCount: 20, rndType: 'all', examCount: 30, examMin: 30, examType: 'all' },
      createdAt: Date.now()
    };
  }

  var S = blank();
  var saveT = null, dirty = false;

  function loadState() {
    var base = blank(), raw = null;
    try { raw = localStorage.getItem(LS_KEY); } catch (e) { raw = null; }
    if (!raw) return base;
    var d;
    try { d = JSON.parse(raw); } catch (e) { return base; }
    if (!d || typeof d !== 'object') return base;

    if (d.records && typeof d.records === 'object') base.records = d.records;
    if (Array.isArray(d.fav)) base.fav = d.fav.filter(function (id) { return !!QMAP[id]; });
    if (d.seq) base.seq = {
      f: d.seq.f || 'all',
      i: d.seq.i | 0,
      sel: d.seq.sel || {},
      rev: d.seq.rev || {}
    };
    if (d.sess && Array.isArray(d.sess.ids)) base.sess = d.sess;
    if (d.examRun && Array.isArray(d.examRun.ids)) base.examRun = d.examRun;
    if (d.examRes) base.examRes = d.examRes;
    if (Array.isArray(d.exams)) base.exams = d.exams;
    if (d.daily) base.daily = d.daily;
    if (d.ui) base.ui = Object.assign(base.ui, d.ui);
    if (d.settings) base.settings = Object.assign(base.settings, d.settings);
    base.createdAt = d.createdAt || Date.now();
    return base;
  }

  function flushSave() {
    if (!dirty) return;
    dirty = false;
    try { localStorage.setItem(LS_KEY, JSON.stringify(S)); }
    catch (e) { toast('本地存储空间不足，本次记录可能未保存'); }
  }
  function save() {
    dirty = true;
    clearTimeout(saveT);
    saveT = setTimeout(flushSave, 80);
  }

  /* ==================== 4. 记录读写 ==================== */
  function recOf(id) {
    if (!S.records[id]) S.records[id] = { a: 0, c: 0, w: 0, last: 0, mastered: false, hist: [] };
    return S.records[id];
  }
  function isFav(id) { return S.fav.indexOf(id) > -1; }
  function toggleFav(id) {
    var i = S.fav.indexOf(id);
    if (i > -1) S.fav.splice(i, 1); else S.fav.push(id);
    save();
  }
  function isCorrect(q, sel) {
    if (!sel || !sel.length) return false;
    var a = (q.answer || []).slice().sort().join(',');
    var b = sel.slice().sort().join(',');
    return a.length > 0 && a === b;   // 多选严格要求完全一致，少选/多选均判错
  }
  function recordAnswer(q, sel, ok) {
    var r = recOf(q.id);
    r.a += 1;
    if (ok) r.c += 1; else r.w += 1;
    r.last = Date.now();
    r.hist.unshift({ t: Date.now(), ok: !!ok, sel: sel.slice() });
    if (r.hist.length > 12) r.hist.length = 12;

    var k = dayKey();
    var d = S.daily[k] || (S.daily[k] = { a: 0, c: 0 });
    d.a += 1;
    if (ok) d.c += 1;

    // 只保留最近 90 天
    var keys = Object.keys(S.daily);
    if (keys.length > 120) {
      keys.sort();
      for (var i = 0; i < keys.length - 90; i++) delete S.daily[keys[i]];
    }
    save();
  }

  /* ==================== 5. 统计计算 ==================== */
  function statsAll() {
    var attempts = 0, correct = 0, unique = 0, wrongPending = 0, mastered = 0, wrongTotal = 0;
    var byType = {};
    TYPES.forEach(function (t) {
      byType[t] = {
        total: QS.filter(function (q) { return q.type === t; }).length,
        a: 0, c: 0, attempted: 0, mastered: 0, wrongPending: 0
      };
    });
    Object.keys(S.records).forEach(function (id) {
      var q = QMAP[id];
      if (!q) return;
      var r = S.records[id];
      attempts += r.a || 0;
      correct += r.c || 0;
      unique += 1;
      var bt = byType[q.type];
      bt.a += r.a || 0;
      bt.c += r.c || 0;
      bt.attempted += 1;
      if ((r.w || 0) > 0) {
        wrongTotal += 1;
        if (r.mastered) { mastered += 1; bt.mastered += 1; }
        else { wrongPending += 1; bt.wrongPending += 1; }
      }
    });
    return {
      total: QS.length, attempts: attempts, correct: correct, unique: unique,
      wrongPending: wrongPending, wrongTotal: wrongTotal, mastered: mastered,
      byType: byType,
      acc: pct(correct, attempts),
      coverage: pct(unique, QS.length)
    };
  }

  function streak() {
    var n = 0, d = new Date();
    if (!(S.daily[dayKey()] && S.daily[dayKey()].a > 0)) d.setDate(d.getDate() - 1);
    for (var i = 0; i < 400; i++) {
      var k = dayKey(d.getTime());
      if (S.daily[k] && S.daily[k].a > 0) { n += 1; d.setDate(d.getDate() - 1); }
      else break;
    }
    return n;
  }

  function dayTrend(n) {
    var out = [], now = new Date();
    for (var k = n - 1; k >= 0; k--) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - k);
      var key = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
      var rec = S.daily[key] || { a: 0, c: 0 };
      out.push({ key: key, label: (d.getMonth() + 1) + '/' + d.getDate(), a: rec.a, c: rec.c, today: k === 0 });
    }
    return out;
  }

  /* 薄弱题推荐：错题优先 → 久未复习 → 未练习 */
  function boostList(n) {
    var now = Date.now(), DAY = 86400000;
    var scored = [];
    QS.forEach(function (q) {
      var r = S.records[q.id], score = 0, why = '', hot = false;
      if (!r) {
        score = 12; why = '尚未练习';
      } else {
        if ((r.w || 0) > 0 && !r.mastered) {
          score += 100 + Math.min(r.w, 10) * 12 + Math.round((r.w / Math.max(r.a, 1)) * 60);
          why = '错 ' + r.w + ' 次'; hot = true;
        } else if (r.mastered) {
          score += 8; why = '已掌握 · 巩固';
        } else {
          score += 6; why = '复习';
        }
        var days = (now - (r.last || now)) / DAY;
        if (days >= 7) {
          score += 26 + Math.min(days, 40);
          if (!hot) why = '已 ' + Math.floor(days) + ' 天未练';
        }
      }
      if (score > 0) scored.push({ q: q, score: score, why: why, hot: hot });
    });
    scored.sort(function (a, b) { return b.score - a.score; });

    var per = { single: [], multi: [], judge: [] };
    scored.forEach(function (o) { per[o.q.type].push(o); });
    var out = [], guard = 0;
    while (out.length < n && guard < 6000) {
      guard += 1;
      var picked = false;
      for (var i = 0; i < TYPES.length; i++) {
        if (out.length >= n) break;
        var arr = per[TYPES[i]];
        if (arr.length) { out.push(arr.shift()); picked = true; }
      }
      if (!picked) break;
    }
    return out;
  }

  function seqIds() {
    var f = S.seq.f || 'all';
    if (f === 'all') return QS.map(function (q) { return q.id; });
    return QS.filter(function (q) { return q.type === f; }).map(function (q) { return q.id; });
  }

  /* ==================== 6. 通用片段 ==================== */
  var FLAG_ICO = '<span class="flagdot">!</span>';

  function emptyState(title, desc, actions) {
    actions = actions || [];
    return '<div class="card empty">' +
      '<div class="ei">' + ICON.file + '</div>' +
      '<h3>' + esc(title) + '</h3>' +
      '<p>' + esc(desc || '') + '</p>' +
      (actions.length ? '<div class="row">' + actions.map(function (a) {
        return '<a class="btn ' + (a[2] ? 'primary' : '') + '" href="' + a[0] + '">' + esc(a[1]) + '</a>';
      }).join('') + '</div>' : '') +
      '</div>';
  }

  function optionRows(q, sel, revealed) {
    if (q.type === 'judge') {
      return q.options.map(function (o) {
        var on = sel.indexOf(o.key) > -1;
        var isAns = (q.answer || []).indexOf(o.key) > -1;
        var cls = 'opt judge';
        if (on) cls += ' on';
        if (revealed) {
          cls += ' locked';
          if (isAns) cls += ' right';
          else if (on) cls += ' wrong';
        }
        var tag = revealed && isAns ? '<span class="otag right">正确答案</span>' : '';
        return '<div class="' + cls + '" data-act="opt" data-key="' + esc(o.key) + '" role="button" tabindex="0">' +
          '<span class="jsym">' + (o.key === '正确' ? '✓' : '✕') + '</span>' +
          '<span class="otext">' + esc(o.text) + '</span>' + tag + '</div>';
      }).join('');
    }
    return q.options.map(function (o) {
      var on = sel.indexOf(o.key) > -1;
      var isAns = (q.answer || []).indexOf(o.key) > -1;
      var cls = 'opt';
      if (on) cls += ' on';
      if (revealed) {
        cls += ' locked';
        if (isAns) cls += ' right';
        else if (on) cls += ' wrong';
      }
      if (!o.text) cls += ' hollow';
      var tag = revealed && isAns ? '<span class="otag right">正确答案</span>'
        : (revealed && on ? '<span class="otag wrong">你的选择</span>' : '');
      var body = o.text ? esc(o.text) : '<em class="hollow-t">原始文件此处为空</em>';
      return '<div class="' + cls + '" data-act="opt" data-key="' + esc(o.key) + '" role="button" tabindex="0">' +
        '<span class="okey">' + esc(o.key) + '</span>' +
        '<span class="otext">' + body + '</span>' + tag + '</div>';
    }).join('');
  }

  function feedbackBlock(q, sel) {
    var ok = isCorrect(q, sel);
    var isJudge = q.type === 'judge';
    var ansNice = isJudge
      ? (q.answer[0] || '')
      : (q.answer || []).join('') + (q.answerText ? '（' + q.answerText + '）' : '');
    var yourNice = isJudge ? (sel[0] || '') : sel.join('');

    return '<div class="fb ' + (ok ? 'ok' : 'no') + '">' +
      '<div class="fbt"><span class="fbicon">' + (ok ? '✓' : '✕') + '</span>' + (ok ? '回答正确' : '回答错误') + '</div>' +
      '<div class="fbl">正确答案 <b>' + esc(ansNice) + '</b></div>' +
      (!ok ? '<div class="fbl">你的选择 <b>' + esc(yourNice || '未作答') + '</b></div>' : '') +
      ((q.flags && q.flags.length) ? '<div class="fbl warn">本题源数据缺失（' + esc(q.flags.join('、')) + '），答案按 PDF 原始标注保留。</div>' : '') +
      '</div>' +
      '<div class="expbox"><div class="exph">解析</div><div class="expb">' +
      (q.explanation ? esc(q.explanation)
        : '<span class="muted">原始题库未提供本题解析（PDF 文件中仅包含题干、选项与答案）。</span>') +
      '</div></div>';
  }

  function questionCard(q, o) {
    o = o || {};
    var sel = o.sel || [];
    var revealed = !!o.revealed;
    var flags = q.flags || [];
    var isJudge = q.type === 'judge';
    var multi = q.type === 'multi';
    var fav = isFav(q.id);
    var needSubmit = multi && !revealed && !o.exam && sel.length > 0;
    var rec = S.records[q.id];

    return '<section class="card qcard">' +
      '<div class="qhead">' +
        '<div class="qhead-l">' +
          '<span class="chip type-' + q.type + '">' + TYPE_LABEL[q.type] + '</span>' +
          '<span class="qno">原题 ' + q.no + '</span>' +
          (flags.length ? '<span class="chip warn" title="' + esc(flags.join('；')) + '">源数据缺失</span>' : '') +
        '</div>' +
        '<div class="qhead-r">' +
          (o.showIdx ? '<span class="counter"><b>' + (o.idx + 1) + '</b> / ' + o.total + '</span>' : '') +
          '<button class="iconbtn ' + (fav ? 'on' : '') + '" data-act="fav" data-id="' + q.id + '" title="' + (fav ? '取消收藏' : '收藏本题') + '">' + FAV_SVG + '</button>' +
        '</div>' +
      '</div>' +
      '<h2 class="stem">' + esc(q.stem) + '</h2>' +
      (flags.length ? '<div class="flagline">' + FLAG_ICO + '<span>原始题库文件中本题' + esc(flags.join('、')) + '（PDF 原件即如此）。答案按原始标注保留，未擅自补全。</span></div>' : '') +
      '<div class="opts ' + (isJudge ? 'judge-opts' : '') + '">' + optionRows(q, sel, revealed) + '</div>' +
      (revealed ? feedbackBlock(q, sel) : '') +
      (needSubmit ? '<div class="submit-row"><button class="btn primary" data-act="submit">提交答案</button>' +
        '<span class="hint">多选题必须选全后提交，少选、多选、漏选均判为错误</span></div>' : '') +
      (revealed && rec ? '<div class="qrec"><span>本题记录：作答 ' + rec.a + ' 次</span><span>答对 ' + rec.c + ' 次</span><span>答错 ' + rec.w + ' 次</span><span>最近 ' + fmtDT(rec.last) + '</span></div>' : '') +
      '</section>';
  }

  function qnavBlock(idx, total, opt) {
    opt = opt || {};
    var w = total > 1 ? (idx / (total - 1) * 100) : 100;
    var last = idx >= total - 1;
    var nextLabel = opt.nextLabel || '下一题 &rarr;';
    var nextDisabled = last && !opt.allowFinish;
    return '<div class="qnav">' +
      '<button class="btn" data-act="prev" ' + (idx <= 0 ? 'disabled' : '') + '>&larr; 上一题</button>' +
      '<div class="qnav-mid">' +
        '<div class="qn-num"><b>' + (idx + 1) + '</b> / ' + total + '</div>' +
        '<div class="bar"><i style="width:' + w.toFixed(1) + '%"></i></div>' +
      '</div>' +
      '<button class="btn primary" data-act="next" ' + (nextDisabled ? 'disabled' : '') + '>' + nextLabel + '</button>' +
      '</div>';
  }

  /* ==================== 7. 页面：首页 ==================== */
  function viewHome() {
    var st = statsAll();
    var today = S.daily[dayKey()] || { a: 0, c: 0 };
    var sk = streak();
    var boost = boostList(20);
    var favN = S.fav.length;
    var seqPct = pct(S.seq.i, QS.length);
    var continueHtml = S.seq.i > 0 ? '<a class="btn solid" href="#/sequence">继续顺序刷题（第 ' + (S.seq.i + 1) + ' 题）</a>' : '';

    return '<div class="hero">' +
      '<h1>' + esc(META.title || '智能刷题系统') + '</h1>' +
      '<div class="hsub">题库共 ' + QS.length + ' 题 · 单选 ' + st.byType.single.total + ' / 多选 ' + st.byType.multi.total + ' / 判断 ' + st.byType.judge.total +
        '　·　学习记录保存在本地浏览器，刷新不会丢失</div>' +
      '<div class="hgrid">' +
        '<div class="hitem"><b>' + today.a + '</b><span>今日答题</span></div>' +
        '<div class="hitem"><b>' + st.acc + '%</b><span>总正确率</span></div>' +
        '<div class="hitem"><b>' + st.wrongPending + '</b><span>待复习错题</span></div>' +
        '<div class="hitem"><b>' + sk + '</b><span>连续学习天数</span></div>' +
      '</div>' +
      '<div class="hact">' + continueHtml +
        '<a class="btn solid" href="#/random">开始随机练习</a>' +
        '<a class="btn" href="#/exam">模拟考试</a>' +
      '</div>' +
    '</div>' +

    '<div class="metrics">' +
      '<div class="metric"><div class="mh"><span>累计答题</span></div><div class="mv">' + st.attempts + '<small>次</small></div></div>' +
      '<div class="metric"><div class="mh"><span>已练习题目</span></div><div class="mv">' + st.unique + '<small>/ ' + st.total + '</small></div></div>' +
      '<div class="metric bad"><div class="mh"><span>错题本待复习</span></div><div class="mv">' + st.wrongPending + '<small>题</small></div></div>' +
      '<div class="metric ok"><div class="mh"><span>已掌握</span></div><div class="mv">' + st.mastered + '<small>题</small></div></div>' +
    '</div>' +

    '<div class="sect-head"><h2>薄弱题强化</h2><span class="more">按错题次数、正确率与复习间隔综合排序</span></div>' +
    '<div class="boost">' +
      '<div class="boost-top">' +
        '<div><b>为你挑出 ' + boost.length + ' 道最该复习的题</b><br><span>优先推荐反复答错、正确率低、长时间未复习的题目，覆盖三种题型</span></div>' +
        '<button class="btn primary" data-act="boost">开始强化练习</button>' +
      '</div>' +
      '<div class="boost-list">' +
        (boost.length ? boost.slice(0, 3).map(function (o) {
          return '<div class="boost-item">' +
            '<span class="bi-why ' + (o.hot ? '' : 'calm') + '">' + esc(o.why) + '</span>' +
            '<span class="bi-stem">' + esc(o.q.stem) + '</span>' +
            '<span class="chip type-' + o.q.type + '">' + TYPE_SHORT[o.q.type] + '</span>' +
            '</div>';
        }).join('') : '<div class="boost-item"><span class="bi-stem muted">暂无推荐，去做几道题吧</span></div>') +
      '</div>' +
    '</div>' +

    '<div class="sect-head"><h2>功能入口</h2></div>' +
    '<div class="entries">' +
      '<a class="entry" href="#/sequence"><span class="eico">' + ICON.list + '</span><div><b>顺序刷题</b><span>按题库顺序逐题练习，进度 ' + seqPct + '%</span></div></a>' +
      '<a class="entry" href="#/random"><span class="eico">' + ICON.shuffle + '</span><div><b>随机刷题</b><span>随机抽题，可设题量与题型</span></div></a>' +
      '<a class="entry" href="#/exam"><span class="eico">' + ICON.clock + '</span><div><b>模拟考试</b><span>限时答题，交卷统一评分</span></div></a>' +
      '<a class="entry" href="#/wrong"><span class="eico">' + ICON.book + '</span><div><b>错题本</b><span>' + st.wrongPending + ' 道待复习 · ' + st.mastered + ' 道已掌握</span></div></a>' +
      '<a class="entry" href="#/fav"><span class="eico">' + ICON.star + '</span><div><b>收藏夹</b><span>已收藏 ' + favN + ' 道题</span></div></a>' +
      '<a class="entry" href="#/stats"><span class="eico">' + ICON.chart + '</span><div><b>学习统计</b><span>正确率、题型分布与答题记录</span></div></a>' +
    '</div>' +

    '<div class="sect-head"><h2>题库说明</h2></div>' +
    '<div class="card" style="padding:16px 18px"><div class="setup-note">' +
      '本文题库由《' + esc(META.source || '题库 PDF') + '》自动解析导入，共 ' + QS.length + ' 题，题号、题干、选项与答案均保持原样。' +
      (META.flaggedCount ? '其中 <b>' + META.flaggedCount + ' 道题</b>（' + esc((META.flaggedIds || []).join('、')) + '）在 PDF 原件中选项即为空白，已在题目上方标注，答案按原始标注保留。' : '') +
      '原始文件未包含题目解析，因此作答后仅显示正确答案。' +
      '</div></div>';
  }

  /* ==================== 8. 页面：顺序刷题 ==================== */
  function viewSequence() {
    var ids = seqIds();
    var st = S.seq;
    var total = ids.length;
    if (!total) return emptyState('该题型暂无题目', '请切换到其他题型。');
    st.i = clamp(st.i | 0, 0, total - 1);
    var q = QMAP[ids[st.i]];
    if (!q) return emptyState('题目读取失败', '请刷新页面重试。');
    var sel = st.sel[q.id] || [];
    var revealed = !!st.rev[q.id];
    var answered = ids.filter(function (id) { return st.rev[id]; }).length;

    var filters = [['all', '全部', QS.length]].concat(TYPES.map(function (t) {
      return [t, TYPE_SHORT[t], QS.filter(function (q2) { return q2.type === t; }).length];
    }));

    return '<div class="pagehead"><div><h1>顺序刷题</h1>' +
      '<p class="sub">按题库原始顺序练习 · 本组已作答 ' + answered + ' / ' + total + ' 题</p></div></div>' +

      '<div class="toolbar">' +
        filters.map(function (f) {
          return '<button class="chipbtn ' + (st.f === f[0] ? 'on' : '') + '" data-act="seq-filter" data-f="' + f[0] + '">' +
            f[1] + ' <span style="opacity:.6">' + f[2] + '</span></button>';
        }).join('') +
        '<span class="spacer"></span>' +
        '<div class="jump"><input type="number" id="jumpInput" min="1" max="' + total + '" placeholder="题号" aria-label="跳转题号">' +
        '<button class="btn sm" data-act="jump">跳转</button></div>' +
        '<span class="tinfo">' + (st.i + 1) + ' / ' + total + '</span>' +
      '</div>' +

      questionCard(q, { sel: sel, revealed: revealed, showIdx: true, idx: st.i, total: total }) +
      qnavBlock(st.i, total) +

      '<p class="sub" style="margin-top:18px;font-size:12.5px;color:var(--muted)">键盘操作：A / B / C / D 选择答案，&larr; &rarr; 切换题目，Enter 提交或进入下一题。</p>';
  }

  /* ==================== 9. 页面：练习会话 ==================== */
  function viewPractice() {
    var s = S.sess;
    if (!s || !Array.isArray(s.ids) || !s.ids.length) {
      return emptyState('还没有进行中的练习', '从随机刷题、错题本或收藏夹开始一次练习。',
        [['#/random', '随机刷题', 1], ['#/wrong', '错题本']]);
    }
    var ids = s.ids.filter(function (id) { return !!QMAP[id]; });
    s.ids = ids;
    if (s.i >= ids.length) return finishView(s);
    s.i = clamp(s.i | 0, 0, ids.length - 1);

    var q = QMAP[ids[s.i]];
    var sel = s.sel[q.id] || [];
    var revealed = !!s.rev[q.id];
    var answered = ids.filter(function (id) { return s.rev[id]; }).length;
    var rights = ids.filter(function (id) { return s.rev[id] && isCorrect(QMAP[id], s.sel[id] || []); }).length;
    var last = s.i === ids.length - 1;
    var rec = S.records[q.id];
    var canMaster = s.kind === 'wrong' && revealed && isCorrect(q, sel) && !(rec && rec.mastered);

    return '<div class="pagehead">' +
      '<div><h1>' + esc(s.title || '练习') + '</h1>' +
      '<p class="sub">已答 ' + answered + ' / ' + ids.length + ' · 答对 ' + rights + ' 题</p></div>' +
      '<div class="head-actions">' +
        '<button class="btn ghost sm" data-act="sess-restart">重新开始</button>' +
        '<button class="btn ghost sm" data-act="sess-exit">结束练习</button>' +
      '</div></div>' +

      questionCard(q, { sel: sel, revealed: revealed, showIdx: true, idx: s.i, total: ids.length }) +

      (canMaster ? '<div class="card" style="margin-top:12px;padding:12px 16px;display:flex;align-items:center;gap:12px;flex-wrap:wrap">' +
        '<span style="font-size:13.5px;color:var(--ink2)">这道错题答对了，是否标记为「已掌握」？</span>' +
        '<button class="btn sm ok" data-act="master" data-id="' + q.id + '">标记已掌握</button></div>' : '') +

      qnavBlock(s.i, ids.length, { allowFinish: true, nextLabel: last ? '完成本轮' : '下一题 &rarr;' });
  }

  function finishView(s) {
    var total = s.ids.length;
    var answeredIds = Object.keys(s.rev || {}).filter(function (id) { return s.rev[id]; });
    var right = answeredIds.filter(function (id) { return isCorrect(QMAP[id], s.sel[id] || []); }).length;
    var acc = pct(right, total);
    var cls = acc >= 80 ? 'good' : (acc >= 60 ? '' : 'bad');
    return '<div class="pagehead"><div><h1>' + esc(s.title || '练习') + ' · 完成</h1>' +
      '<p class="sub">本轮共 ' + total + ' 题，已作答 ' + answeredIds.length + ' 题</p></div>' +
      '<div class="head-actions"><button class="btn" data-act="sess-restart">再来一轮</button>' +
      '<button class="btn primary" data-act="sess-exit">返回首页</button></div></div>' +

      '<section class="card score">' +
        '<div class="donut ' + cls + '" style="--p:' + acc + '"><div class="donut-in"><b>' + acc + '%</b><span>正确率</span></div></div>' +
        '<div class="score-main"><h2>' + (acc >= 85 ? '表现不错' : acc >= 60 ? '继续加油' : '这部分还需要加强') + '</h2>' +
        '<div class="smeta">答对 ' + right + ' 题 · 答错 ' + (answeredIds.length - right) + ' 题 · 未作答 ' + (total - answeredIds.length) + ' 题</div>' +
        '<div class="sgrid">' +
          '<div class="sitem ok"><b>' + right + '</b><span>答对</span></div>' +
          '<div class="sitem no"><b>' + (answeredIds.length - right) + '</b><span>答错</span></div>' +
          '<div class="sitem mute"><b>' + (total - answeredIds.length) + '</b><span>未作答</span></div>' +
        '</div></div>' +
      '</section>' +
      '<div class="sect-head"><h2>下一步</h2></div>' +
      '<div class="entries">' +
        '<a class="entry" href="#/wrong"><span class="eico">' + ICON.book + '</span><div><b>查看错题本</b><span>本轮答错的题已自动收录</span></div></a>' +
        '<a class="entry" href="#/random"><span class="eico">' + ICON.shuffle + '</span><div><b>再来一轮随机练习</b><span>换一批题目继续</span></div></a>' +
        '<a class="entry" href="#/stats"><span class="eico">' + ICON.chart + '</span><div><b>查看学习统计</b><span>了解掌握情况</span></div></a>' +
      '</div>';
  }

  /* ==================== 10. 页面：随机刷题 ==================== */
  function viewRandom() {
    var st = S.settings;
    var pool = st.rndType === 'all' ? QS : QS.filter(function (q) { return q.type === st.rndType; });
    var n = st.rndCount === 0 ? pool.length : Math.min(st.rndCount, pool.length);

    var counts = [[10, '10 题'], [20, '20 题'], [30, '30 题'], [50, '50 题'], [100, '100 题'], [0, '全部']];
    var types = [['all', '混合题型'], ['single', '仅单选'], ['multi', '仅多选'], ['judge', '仅判断']];

    var resume = (S.sess && S.sess.kind === 'random')
      ? '<button class="btn" data-act="resume-sess">继续上次随机练习（' + Math.min(S.sess.i + 1, S.sess.ids.length) + ' / ' + S.sess.ids.length + '）</button>' : '';

    return '<div class="pagehead"><div><h1>随机刷题</h1>' +
      '<p class="sub">从题库随机抽题，同一轮内不会重复出现</p></div></div>' +

      '<section class="card setup">' +
        '<div class="setup-row"><div class="sr-k">每次题量</div><div class="sr-v">' +
          counts.map(function (c) {
            return '<button class="chipbtn ' + (st.rndCount === c[0] ? 'on' : '') + '" data-act="set" data-k="rndCount" data-v="' + c[0] + '">' + c[1] + '</button>';
          }).join('') +
        '</div></div>' +
        '<div class="setup-row"><div class="sr-k">题型范围</div><div class="sr-v">' +
          types.map(function (t) {
            return '<button class="chipbtn ' + (st.rndType === t[0] ? 'on' : '') + '" data-act="set" data-k="rndType" data-v="' + t[0] + '">' + t[1] + '</button>';
          }).join('') +
        '</div></div>' +
        '<div class="setup-row"><div class="sr-k">本次抽题</div><div class="sr-v" style="align-items:center">' +
          '<span class="tinfo" style="font-size:13.5px;color:var(--ink2)">将从 <b>' + pool.length + '</b> 道题中抽取 <b>' + n + '</b> 道</span>' +
        '</div></div>' +
        '<div class="setup-foot">' +
          '<button class="btn primary" data-act="start-random">开始随机练习</button>' + resume +
          '<span class="hint">抽题不重复；结束本轮后再次开始会重新洗牌</span>' +
        '</div>' +
      '</section>' +

      '<div class="sect-head"><h2>题型分布</h2></div>' +
      '<section class="card" style="padding:16px 18px">' +
        TYPES.map(function (t) {
          var p = pct(statsAll().byType[t].total, QS.length);
          return '<div class="brow"><span class="bn">' + TYPE_SHORT[t] + '</span>' +
            '<div class="btrack"><i style="width:' + p + '%;background:var(--brand)"></i></div>' +
            '<span class="bv"><b>' + statsAll().byType[t].total + '</b> 题</span></div>';
        }).join('') +
      '</section>';
  }

  /* ==================== 11. 页面：错题本 ==================== */
  function viewWrong() {
    var all = QS.filter(function (q) {
      var r = S.records[q.id];
      return r && (r.w || 0) > 0;
    }).sort(function (a, b) {
      return (S.records[b.id].last || 0) - (S.records[a.id].last || 0);
    });
    var pending = all.filter(function (q) { return !S.records[q.id].mastered; });
    var mastered = all.filter(function (q) { return S.records[q.id].mastered; });
    var tab = S.ui.wrongTab || 'pending';
    var show = tab === 'pending' ? pending : (tab === 'mastered' ? mastered : all);

    var tabs = [
      ['pending', '待复习', pending.length],
      ['mastered', '已掌握', mastered.length],
      ['all', '全部错题', all.length]
    ];

    var head = '<div class="pagehead"><div><h1>错题本</h1>' +
      '<p class="sub">答错的题目自动收录 · 同题重复答错不会重复添加 · 可标记已掌握</p></div>' +
      '<div class="head-actions">' +
        '<button class="btn primary" data-act="practice-wrong" ' + (pending.length ? '' : 'disabled') + '>重练全部待复习（' + pending.length + '）</button>' +
      '</div></div>';

    if (!all.length) {
      return head + emptyState('错题本还是空的', '在刷题或模考中答错的题目会自动出现在这里。',
        [['#/sequence', '去刷题', 1], ['#/random', '随机练习']]);
    }

    return head +
      '<div class="tabs">' + tabs.map(function (t) {
        return '<button class="chipbtn ' + (tab === t[0] ? 'on' : '') + '" data-act="wrong-tab" data-tab="' + t[0] + '">' +
          t[1] + '<span class="cnt">' + t[2] + '</span></button>';
      }).join('') + '</div>' +
      (show.length ? show.map(function (q) {
        var r = S.records[q.id];
        var wrongHist = (r.hist || []).filter(function (h) { return !h.ok; });
        return '<div class="lrow"><div class="lrow-main">' +
          '<div class="lrow-top">' +
            '<span class="chip type-' + q.type + '">' + TYPE_SHORT[q.type] + '</span>' +
            '<span class="lno">原题 ' + q.no + '</span>' +
            '<span class="lbad">错 ' + r.w + ' 次</span>' +
            (r.a ? '<span class="lbad calm">正确率 ' + pct(r.c, r.a) + '%</span>' : '') +
            '<span class="lbad calm">最近 ' + fmtDT(r.last) + '</span>' +
            (r.mastered ? '<span class="lbad ok">已掌握</span>' : '') +
          '</div>' +
          '<div class="lstem">' + esc(q.stem) + '</div>' +
          '<details class="hist"><summary>查看历史错误记录（' + wrongHist.length + '）</summary><ul>' +
            wrongHist.slice(0, 6).map(function (h) {
              return '<li>' + fmtDT(h.t) + ' · 你的答案 ' + esc(h.sel.join('') || '未作答') + '</li>';
            }).join('') +
          '</ul></details>' +
        '</div><div class="lrow-act">' +
          '<button class="btn sm" data-act="practice-one" data-id="' + q.id + '">练习此题</button>' +
          '<button class="btn sm ghost" data-act="master" data-id="' + q.id + '">' + (r.mastered ? '取消掌握' : '标记已掌握') + '</button>' +
        '</div></div>';
      }).join('') : '<div class="card empty"><h3>这个分类下暂无题目</h3><p>切换其他分类看看。</p></div>');
  }

  /* ==================== 12. 页面：收藏夹 ==================== */
  function viewFav() {
    var list = S.fav.map(function (id) { return QMAP[id]; }).filter(Boolean);
    var head = '<div class="pagehead"><div><h1>收藏夹</h1>' +
      '<p class="sub">已收藏 ' + list.length + ' 道题 · 可单独练习或集中练习</p></div>' +
      '<div class="head-actions">' +
        '<button class="btn primary" data-act="practice-fav" ' + (list.length ? '' : 'disabled') + '>练习全部收藏（' + list.length + '）</button>' +
      '</div></div>';

    if (!list.length) {
      return head + emptyState('还没有收藏题目', '刷题时点击题目右上角的星标即可收藏。',
        [['#/sequence', '去刷题', 1], ['#/wrong', '错题本']]);
    }
    return head + list.map(function (q) {
      var r = S.records[q.id];
      return '<div class="lrow"><div class="lrow-main">' +
        '<div class="lrow-top">' +
          '<span class="chip type-' + q.type + '">' + TYPE_SHORT[q.type] + '</span>' +
          '<span class="lno">原题 ' + q.no + '</span>' +
          (r && r.a ? '<span class="lbad calm">作答 ' + r.a + ' 次 · 正确率 ' + pct(r.c, r.a) + '%</span>' : '<span class="lbad calm">未练习</span>') +
        '</div>' +
        '<div class="lstem">' + esc(q.stem) + '</div>' +
      '</div><div class="lrow-act">' +
        '<button class="btn sm" data-act="practice-one" data-id="' + q.id + '">练习此题</button>' +
        '<button class="btn sm ghost" data-act="fav" data-id="' + q.id + '">取消收藏</button>' +
      '</div></div>';
    }).join('');
  }

  /* ==================== 13. 页面：模拟考试 ==================== */
  function viewExam() {
    if (S.examRes) return examResultView();
    if (S.examRun) return examRunView();
    return examSetupView();
  }

  function examSetupView() {
    var st = S.settings;
    var pool = st.examType === 'all' ? QS : QS.filter(function (q) { return q.type === st.examType; });
    var n = st.examCount === 0 ? pool.length : Math.min(st.examCount, pool.length);
    var counts = [[10, '10 题'], [20, '20 题'], [30, '30 题'], [50, '50 题'], [100, '100 题'], [0, '全部']];
    var mins = [[10, '10 分钟'], [20, '20 分钟'], [30, '30 分钟'], [45, '45 分钟'], [60, '60 分钟'], [0, '不限时']];
    var types = [['all', '混合题型'], ['single', '仅单选'], ['multi', '仅多选'], ['judge', '仅判断']];

    var hist = S.exams.slice(0, 5);

    return '<div class="pagehead"><div><h1>模拟考试</h1>' +
      '<p class="sub">答题过程中不显示答案，交卷后统一评分</p></div></div>' +

      '<section class="card setup">' +
        '<div class="setup-row"><div class="sr-k">考试题量</div><div class="sr-v">' +
          counts.map(function (c) {
            return '<button class="chipbtn ' + (st.examCount === c[0] ? 'on' : '') + '" data-act="set" data-k="examCount" data-v="' + c[0] + '">' + c[1] + '</button>';
          }).join('') + '</div></div>' +
        '<div class="setup-row"><div class="sr-k">考试时长</div><div class="sr-v">' +
          mins.map(function (m) {
            return '<button class="chipbtn ' + (st.examMin === m[0] ? 'on' : '') + '" data-act="set" data-k="examMin" data-v="' + m[0] + '">' + m[1] + '</button>';
          }).join('') + '</div></div>' +
        '<div class="setup-row"><div class="sr-k">题型范围</div><div class="sr-v">' +
          types.map(function (t) {
            return '<button class="chipbtn ' + (st.examType === t[0] ? 'on' : '') + '" data-act="set" data-k="examType" data-v="' + t[0] + '">' + t[1] + '</button>';
          }).join('') + '</div></div>' +
        '<div class="setup-row"><div class="sr-k">本次考试</div><div class="sr-v" style="align-items:center">' +
          '<span class="tinfo" style="font-size:13.5px;color:var(--ink2)">共 <b>' + n + '</b> 题 · ' +
          (st.examMin ? '限时 <b>' + st.examMin + '</b> 分钟' : '<b>不限时</b>') + ' · 交卷后自动评分</span>' +
        '</div></div>' +
        '<div class="setup-foot">' +
          '<button class="btn primary" data-act="start-exam">开始考试</button>' +
          '<span class="hint">时间到会自动交卷；中途可随时手动交卷</span>' +
        '</div>' +
      '</section>' +

      '<div class="sect-head"><h2>考试须知</h2></div>' +
      '<div class="card" style="padding:16px 18px"><div class="setup-note">' +
        '1. 考试过程中不显示答案与解析，交卷后统一评分。<br>' +
        '2. 多选题必须选全，少选、多选、漏选均判为错误。<br>' +
        '3. 交卷后可查看每题你的作答与正确答案，答错的题会自动加入错题本。<br>' +
        '4. 答题卡可快速跳转到任意题目，未作答的题目在成绩中单独统计。' +
      '</div></div>' +

      (hist.length ? '<div class="sect-head"><h2>最近模考</h2></div>' +
        '<div class="card" style="padding:6px 6px"><table class="table"><thead><tr>' +
        '<th>交卷时间</th><th>题量</th><th>答对</th><th>答错</th><th>正确率</th><th>用时</th></tr></thead><tbody>' +
        hist.map(function (e) {
          return '<tr><td class="n">' + fmtDT(e.at) + '</td><td class="n">' + e.total + '</td>' +
            '<td class="n">' + e.right + '</td><td class="n">' + e.wrong + '</td>' +
            '<td class="n"><b style="color:' + (e.acc >= 80 ? 'var(--ok)' : e.acc >= 60 ? 'var(--ink)' : 'var(--bad)') + '">' + e.acc + '%</b></td>' +
            '<td class="n">' + fmtMS(e.usedMs) + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '');
  }

  function examRunView() {
    var run = S.examRun;
    var ids = run.ids;
    var i = clamp(run.i | 0, 0, ids.length - 1);
    var q = QMAP[ids[i]];
    var sel = run.answers[q.id] || [];
    var answered = ids.filter(function (id) { return (run.answers[id] || []).length > 0; }).length;

    return '<div class="exambar">' +
        '<div class="cd" id="cd">--:--</div>' +
        '<span class="einfo">已答 <b>' + answered + '</b> / ' + ids.length + '</span>' +
        '<span class="spacer"></span>' +
        '<button class="btn sm" data-act="toggle-sheet">答题卡</button>' +
        '<button class="btn sm primary" data-act="submit-exam">交卷</button>' +
      '</div>' +

      (S.ui.examSheet ? sheetHTML(run, i) : '') +

      '<div class="pagehead" style="margin-top:14px"><div><h1>模拟考试</h1>' +
        '<p class="sub">考试进行中 · 共 ' + ids.length + ' 题 · ' + (run.minutes ? '限时 ' + run.minutes + ' 分钟' : '不限时') + '</p></div></div>' +

      questionCard(q, { sel: sel, showIdx: true, idx: i, total: ids.length, revealed: false, exam: true }) +
      qnavBlock(i, ids.length) +
      '<p class="sub" style="margin-top:16px;font-size:12.5px;color:var(--muted)">提示：考试中不显示答案，交卷后统一评分。答错的题会自动加入错题本。</p>';
  }

  function sheetHTML(run, cur) {
    return '<div class="card sheet">' +
      '<div class="sheet-h"><span>答题卡</span><span style="font-weight:500;color:var(--muted);font-size:11.5px">点击题号可跳转</span></div>' +
      '<div class="sheet-g">' + run.ids.map(function (id, k) {
        var done = (run.answers[id] || []).length > 0;
        return '<button class="sn ' + (done ? 'done ' : '') + (k === cur ? 'cur' : '') + '" data-act="exam-goto" data-i="' + k + '">' + (k + 1) + '</button>';
      }).join('') + '</div>' +
      '<div class="sheet-legend"><span><i style="background:var(--brand)"></i>当前题</span>' +
        '<span><i style="background:#c3d3ff"></i>已作答</span>' +
        '<span><i style="background:#fff;border:1px solid var(--line)"></i>未作答</span></div>' +
      '</div>';
  }

  function examResultView() {
    var r = S.examRes;
    var acc = r.acc;
    var cls = acc >= 80 ? 'good' : (acc >= 60 ? '' : 'bad');

    return '<div class="pagehead"><div><h1>考试结果</h1>' +
      '<p class="sub">' + fmtDT(r.at) + ' 交卷 · 用时 ' + fmtMS(r.usedMs) + '</p></div>' +
      '<div class="head-actions"><button class="btn primary" data-act="exam-again">再考一次</button>' +
      '<button class="btn ghost" data-act="exam-clear">返回设置</button></div></div>' +

      '<section class="card score">' +
        '<div class="donut ' + cls + '" style="--p:' + acc + '"><div class="donut-in"><b>' + acc + '%</b><span>正确率</span></div></div>' +
        '<div class="score-main"><h2>' + (acc >= 85 ? '表现优秀' : acc >= 60 ? '继续加油' : '这部分需要加强') + '</h2>' +
        '<div class="smeta">共 ' + r.total + ' 题 · ' + (r.minutes ? '限时 ' + r.minutes + ' 分钟' : '不限时') + '</div>' +
        '<div class="sgrid">' +
          '<div class="sitem ok"><b>' + r.right + '</b><span>答对</span></div>' +
          '<div class="sitem no"><b>' + r.wrong + '</b><span>答错</span></div>' +
          '<div class="sitem mute"><b>' + r.blank + '</b><span>未作答</span></div>' +
          '<div class="sitem"><b>' + r.total + '</b><span>总题数</span></div>' +
        '</div></div>' +
      '</section>' +

      '<div class="sect-head"><h2>各题型得分</h2></div>' +
      '<section class="card" style="padding:16px 18px">' +
        TYPES.map(function (t) {
          var b = r.byType[t];
          if (!b || !b.total) return '';
          var p = pct(b.right, b.total);
          var color = p >= 80 ? 'var(--ok)' : (p >= 60 ? 'var(--brand)' : (p >= 30 ? 'var(--warn)' : 'var(--bad)'));
          return '<div class="brow"><span class="bn">' + TYPE_SHORT[t] + '</span>' +
            '<div class="btrack"><i style="width:' + p + '%;background:' + color + '"></i></div>' +
            '<span class="bv"><b>' + b.right + '</b>/' + b.total + ' · ' + p + '%</span></div>';
        }).join('') +
      '</section>' +

      '<div class="sect-head"><h2>逐题回顾</h2><span class="more">答错的题已自动加入错题本</span></div>' +
      '<div class="review">' + r.items.map(function (it, k) {
        var q = QMAP[it.id];
        if (!q) return '';
        var state = it.blank ? 'blank' : (it.ok ? 'ok' : 'no');
        var yourTxt = it.sel.length ? it.sel.join('') : '未作答';
        var rightTxt = q.type === 'judge' ? q.answer.join('') : q.answer.join('');
        return '<div class="rv ' + state + '">' +
          '<div class="rv-top">' +
            '<span class="rv-idx">第 ' + (k + 1) + ' 题</span>' +
            '<span class="chip type-' + q.type + '">' + TYPE_SHORT[q.type] + '</span>' +
            '<span class="chip ' + (it.ok ? '' : 'warn') + '">' + (it.blank ? '未作答' : it.ok ? '答对' : '答错') + '</span>' +
          '</div>' +
          '<div class="rv-stem">' + esc(q.stem) + '</div>' +
          '<div class="rv-ans"><span>你的答案 <b class="your">' + esc(yourTxt) + '</b></span>' +
          '<span>正确答案 <b class="right">' + esc(rightTxt + (q.answerText ? '（' + q.answerText + '）' : '')) + '</b></span></div>' +
          '</div>';
      }).join('') + '</div>';
  }

  /* ==================== 14. 页面：学习统计 ==================== */
  function viewStats() {
    var st = statsAll();
    var days = dayTrend(7);
    var maxA = 1;
    days.forEach(function (d) { if (d.a > maxA) maxA = d.a; });

    var recent = Object.keys(S.records).map(function (id) {
      return { id: id, r: S.records[id], q: QMAP[id] };
    }).filter(function (o) { return !!o.q; })
      .sort(function (a, b) { return (b.r.last || 0) - (a.r.last || 0); })
      .slice(0, 15);

    var typeColors = { single: 'var(--brand)', multi: '#0f8f62', judge: '#6b46c1' };

    return '<div class="pagehead"><div><h1>学习统计</h1>' +
      '<p class="sub">数据保存在本机浏览器，随刷题自动更新</p></div></div>' +

      '<div class="metrics">' +
        '<div class="metric"><div class="mh"><span>累计刷题</span></div><div class="mv">' + st.unique + '<small>题</small></div><div class="sd">题库共 ' + st.total + ' 题</div></div>' +
        '<div class="metric"><div class="mh"><span>累计答题</span></div><div class="mv">' + st.attempts + '<small>次</small></div><div class="sd">含重复练习</div></div>' +
        '<div class="metric"><div class="mh"><span>总体正确率</span></div><div class="mv">' + st.acc + '<small>%</small></div><div class="sd">答对 ' + st.correct + ' 次</div></div>' +
        '<div class="metric bad"><div class="mh"><span>错题待复习</span></div><div class="mv">' + st.wrongPending + '<small>题</small></div><div class="sd">累计错题 ' + st.wrongTotal + ' 题</div></div>' +
      '</div>' +

      '<div class="statgrid">' +
        '<div class="card stat"><div class="sh">已掌握</div><div class="sv">' + st.mastered + '<small>题</small></div><div class="sd">错题本中已标记掌握</div></div>' +
        '<div class="card stat"><div class="sh">题库覆盖率</div><div class="sv">' + st.coverage + '<small>%</small></div><div class="sd">' + st.unique + ' / ' + st.total + ' 题已练习</div></div>' +
        '<div class="card stat"><div class="sh">连续学习</div><div class="sv">' + streak() + '<small>天</small></div><div class="sd">今日答题 ' + ((S.daily[dayKey()] || { a: 0 }).a) + ' 次</div></div>' +
      '</div>' +

      '<div class="sect-head"><h2>各题型正确率</h2><span class="more">按所有作答次数统计</span></div>' +
      '<section class="card" style="padding:18px 20px">' +
        TYPES.map(function (t) {
          var b = st.byType[t];
          var p = pct(b.c, b.a);
          var color = b.a === 0 ? '#d9dee8' : (p >= 80 ? 'var(--ok)' : (p >= 60 ? 'var(--brand)' : (p >= 30 ? 'var(--warn)' : 'var(--bad)')));
          return '<div class="brow"><span class="bn">' + TYPE_SHORT[t] + '</span>' +
            '<div class="btrack"><i style="width:' + (b.a ? p : 0) + '%;background:' + color + '"></i></div>' +
            '<span class="bv"><b>' + (b.a ? p + '%' : '—') + '</b> ' + b.attempted + '/' + b.total + '</span></div>';
        }).join('') +
        '<div style="margin-top:8px;font-size:11.5px;color:var(--muted)">右侧数字为「已练习题目数 / 该题型总题数」</div>' +
      '</section>' +

      '<div class="sect-head"><h2>最近 7 天答题量</h2></div>' +
      '<section class="card" style="padding:18px 20px 12px">' +
        '<div class="days">' + days.map(function (d) {
          var h = Math.round(d.a / maxA * 100);
          var bar = d.a
            ? '<div class="dbar" style="height:' + Math.max(h, 6) + '%"><span>' + d.a + '</span></div>'
            : '';
          return '<div class="day ' + (d.today ? 'today' : '') + '"><div class="dtrack">' + bar +
            '</div><div class="dlab">' + d.label + '</div></div>';
        }).join('') + '</div>' +
      '</section>' +

      '<div class="sect-head"><h2>最近答题记录</h2><span class="more">按最近作答时间排序</span></div>' +
      (recent.length ? '<div class="card" style="padding:6px 6px;overflow-x:auto"><table class="table"><thead><tr>' +
        '<th>题目</th><th>题型</th><th>次数</th><th>对</th><th>错</th><th>最近</th><th>状态</th></tr></thead><tbody>' +
        recent.map(function (o) {
          var r = o.r;
          var state = (r.w > 0 && r.mastered) ? '已掌握' : (r.w > 0 ? '待复习' : '正常');
          var color = state === '已掌握' ? 'var(--ok)' : (state === '待复习' ? 'var(--bad)' : 'var(--muted)');
          return '<tr><td class="stem-cell" title="' + esc(o.q.stem) + '">' + esc(o.q.stem) + '</td>' +
            '<td class="n">' + TYPE_SHORT[o.q.type] + '</td>' +
            '<td class="n">' + r.a + '</td><td class="n">' + r.c + '</td><td class="n">' + r.w + '</td>' +
            '<td class="n">' + fmtDT(r.last) + '</td>' +
            '<td class="n" style="color:' + color + '">' + state + '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : '<div class="card empty"><h3>还没有答题记录</h3><p>开始刷题后这里会显示每道题的作答情况。</p><div class="row"><a class="btn primary" href="#/sequence">开始刷题</a></div></div>') +

      (S.exams.length ? '<div class="sect-head"><h2>模考记录</h2><span class="more">最近 ' + S.exams.length + ' 次</span></div>' +
        '<div class="card" style="padding:6px 6px;overflow-x:auto"><table class="table"><thead><tr>' +
        '<th>交卷时间</th><th>题量</th><th>答对</th><th>答错</th><th>正确率</th></tr></thead><tbody>' +
        S.exams.slice(0, 10).map(function (e) {
          return '<tr><td class="n">' + fmtDT(e.at) + '</td><td class="n">' + e.total + '</td>' +
            '<td class="n">' + e.right + '</td><td class="n">' + e.wrong + '</td>' +
            '<td class="n"><b>' + e.acc + '%</b></td></tr>';
        }).join('') + '</tbody></table></div>' : '') +

      '<div class="danger-zone">' +
        '<h3>数据管理</h3>' +
        '<p>学习记录保存在当前浏览器本地。换电脑或清理浏览器数据会丢失，建议定期导出备份。</p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
          '<button class="btn sm" data-act="export">导出备份</button>' +
          '<button class="btn sm" data-act="import">导入备份</button>' +
          '<button class="btn sm danger" data-act="reset-all">清空全部记录</button>' +
        '</div>' +
      '</div>';
  }

  /* ==================== 15. 路由与渲染 ==================== */
  function route() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    var seg = h.split('/')[0];
    return seg || 'home';
  }
  function activeRoute() {
    var r = route();
    if (r === 'practice' && S.sess) {
      var m = { random: 'random', wrong: 'wrong', fav: 'fav', boost: 'home', sequence: 'sequence' };
      return m[S.sess.kind] || 'home';
    }
    return r;
  }

  function buildNav() {
    var st = statsAll();
    var badges = { wrong: st.wrongPending, fav: S.fav.length };
    var active = activeRoute();

    function link(it, mob) {
      var b = badges[it.r] ? '<span class="ni-badge">' + badges[it.r] + '</span>' : '';
      return '<a href="#/' + it.r + '" class="navitem' + (mob ? ' mob' : '') + '" data-r="' + it.r + '">' +
        '<span class="ni-ico">' + ICON[it.icon] + '</span>' +
        '<span class="ni-label">' + it.label + '</span>' + b + '</a>';
    }
    var navEl = document.getElementById('nav');
    var mobEl = document.getElementById('mobnav');
    if (navEl) navEl.innerHTML = NAV.map(function (it) { return link(it, false); }).join('');
    if (mobEl) mobEl.innerHTML = NAV.map(function (it) { return link(it, true); }).join('');

    document.querySelectorAll('.navitem').forEach(function (a) {
      a.classList.toggle('on', a.dataset.r === active);
    });

    var foot = document.getElementById('sideFoot');
    if (foot) {
      foot.innerHTML =
        '<div class="sf-row"><span>总正确率</span><b>' + st.acc + '%</b></div>' +
        '<div class="sf-bar"><i style="width:' + st.acc + '%"></i></div>' +
        '<div class="sf-row"><span>题库覆盖</span><b>' + st.unique + ' / ' + st.total + '</b></div>' +
        '<div class="sf-bar"><i style="width:' + st.coverage + '%"></i></div>' +
        '<div class="sf-note">题库 ' + st.total + ' 题 · 记录本地保存</div>';
    }
  }

  var tickTimer = null;
  function clearTimer() { if (tickTimer) { clearInterval(tickTimer); tickTimer = null; } }

  function startTimer() {
    clearTimer();
    var run = S.examRun;
    if (!run) return;
    function tick() {
      var el = document.getElementById('cd');
      if (!el) return;
      if (!run.minutes) {
        el.textContent = '不限时 ' + fmtMS(Date.now() - run.startAt);
        el.classList.remove('urgent');
        return;
      }
      var left = run.startAt + run.minutes * 60000 - Date.now();
      if (left <= 0) {
        el.textContent = '00:00';
        clearTimer();
        submitExam(true);
        return;
      }
      el.textContent = fmtMS(left);
      el.classList.toggle('urgent', left < 60000);
    }
    tickTimer = setInterval(tick, 500);
    tick();
  }

  function render(keepScroll) {
    clearTimer();
    var r = route();
    var app = document.getElementById('app');
    var y = window.scrollY || window.pageYOffset || 0;
    var html = '';

    if (r === 'sequence') html = viewSequence();
    else if (r === 'practice') html = viewPractice();
    else if (r === 'random') html = viewRandom();
    else if (r === 'exam') html = viewExam();
    else if (r === 'wrong') html = viewWrong();
    else if (r === 'fav') html = viewFav();
    else if (r === 'stats') html = viewStats();
    else html = viewHome();

    app.innerHTML = html;
    buildNav();
    if (r === 'exam' && S.examRun) startTimer();

    if (keepScroll) window.scrollTo(0, y);
    else window.scrollTo(0, 0);
  }

  /* ==================== 16. 当前题目上下文 ==================== */
  function currentCtx() {
    var r = route();
    if (r === 'sequence') {
      var ids = seqIds();
      return { q: QMAP[ids[S.seq.i]], st: S.seq, ids: ids, exam: false };
    }
    if (r === 'practice' && S.sess) {
      var ids2 = S.sess.ids;
      return { q: QMAP[ids2[S.sess.i]], st: S.sess, ids: ids2, exam: false };
    }
    if (r === 'exam' && S.examRun) {
      var ids3 = S.examRun.ids;
      return { q: QMAP[ids3[S.examRun.i]], st: null, ids: ids3, exam: true };
    }
    return null;
  }

  /* ==================== 17. 交互逻辑 ==================== */
  function submitOne(q, st) {
    var sel = st.sel[q.id] || [];
    if (!sel.length) { toast('请先选择答案'); return; }
    st.rev[q.id] = true;
    recordAnswer(q, sel, isCorrect(q, sel));
    save();
    render(true);
  }

  function onOpt(key) {
    var c = currentCtx();
    if (!c || !c.q) return;
    var q = c.q;

    if (c.exam) {
      var run = S.examRun;
      var cur = run.answers[q.id] || [];
      if (q.type === 'multi') {
        run.answers[q.id] = cur.indexOf(key) > -1
          ? cur.filter(function (k) { return k !== key; })
          : cur.concat([key]);
      } else {
        run.answers[q.id] = [key];
      }
      save();
      render(true);
      return;
    }

    var st = c.st;
    if (st.rev[q.id]) return;   // 已判分则锁定

    if (q.type === 'multi') {
      var cur2 = st.sel[q.id] || [];
      st.sel[q.id] = cur2.indexOf(key) > -1
        ? cur2.filter(function (k) { return k !== key; })
        : cur2.concat([key]);
      save();
      render(true);
    } else {
      st.sel[q.id] = [key];
      submitOne(q, st);
    }
  }

  function move(d) {
    var r = route();
    if (r === 'sequence') {
      var ids = seqIds();
      S.seq.i = clamp(S.seq.i + d, 0, ids.length - 1);
      save(); render(true); return;
    }
    if (r === 'practice' && S.sess) {
      var n = S.sess.ids.length;
      S.sess.i = clamp(S.sess.i + d, 0, n);
      save(); render(true); return;
    }
    if (r === 'exam' && S.examRun) {
      var n2 = S.examRun.ids.length;
      S.examRun.i = clamp(S.examRun.i + d, 0, n2 - 1);
      save(); render(true);
    }
  }

  function doJump() {
    var inp = document.getElementById('jumpInput');
    if (!inp) return;
    var ids = seqIds();
    var v = parseInt(inp.value, 10);
    if (!v || v < 1 || v > ids.length) { toast('请输入 1 - ' + ids.length + ' 之间的题号'); return; }
    S.seq.i = v - 1;
    save(); render(true);
  }

  function startSession(kind, ids, title) {
    ids = ids.filter(function (id) { return !!QMAP[id]; });
    if (!ids.length) { toast('没有可练习的题目'); return; }
    S.sess = { kind: kind, title: title, ids: ids, i: 0, sel: {}, rev: {}, startedAt: Date.now() };
    save();
    if (route() === 'practice') render();
    else location.hash = '#/practice';
  }

  function startRandom() {
    var st = S.settings;
    var pool = st.rndType === 'all' ? QS : QS.filter(function (q) { return q.type === st.rndType; });
    if (!pool.length) { toast('该题型暂无题目'); return; }
    var n = st.rndCount === 0 ? pool.length : Math.min(st.rndCount, pool.length);
    var ids = shuffle(pool).slice(0, n).map(function (q) { return q.id; });
    var label = (st.rndType === 'all' ? '随机练习' : TYPE_SHORT[st.rndType] + '随机练习') + ' · ' + ids.length + ' 题';
    startSession('random', ids, label);
  }

  function startExam() {
    var st = S.settings;
    var pool = st.examType === 'all' ? QS : QS.filter(function (q) { return q.type === st.examType; });
    if (!pool.length) { toast('该题型暂无题目'); return; }
    var n = st.examCount === 0 ? pool.length : Math.min(st.examCount, pool.length);
    var ids = shuffle(pool).slice(0, n).map(function (q) { return q.id; });
    S.examRun = { ids: ids, answers: {}, i: 0, startAt: Date.now(), minutes: st.examMin || 0 };
    S.examRes = null;
    S.ui.examSheet = false;
    save();
    render();
  }

  function submitExam(auto) {
    var run = S.examRun;
    if (!run) return;

    var items = run.ids.map(function (id) {
      var q = QMAP[id];
      var sel = run.answers[id] || [];
      var ok = sel.length > 0 && isCorrect(q, sel);
      return { id: id, sel: sel.slice(), ok: ok, blank: sel.length === 0 };
    });

    items.forEach(function (it) {
      if (!it.blank) recordAnswer(QMAP[it.id], it.sel, it.ok);
    });

    var right = items.filter(function (i) { return i.ok; }).length;
    var blank = items.filter(function (i) { return i.blank; }).length;
    var wrong = items.length - right - blank;

    var byType = {};
    TYPES.forEach(function (t) { byType[t] = { total: 0, right: 0 }; });
    items.forEach(function (it) {
      var t = QMAP[it.id].type;
      byType[t].total += 1;
      if (it.ok) byType[t].right += 1;
    });

    var res = {
      at: Date.now(),
      minutes: run.minutes,
      usedMs: Date.now() - run.startAt,
      total: items.length,
      right: right, wrong: wrong, blank: blank,
      acc: pct(right, items.length),
      byType: byType,
      items: items
    };

    S.exams.unshift({
      at: res.at, total: res.total, right: right, wrong: wrong, blank: blank,
      acc: res.acc, usedMs: res.usedMs, minutes: res.minutes
    });
    if (S.exams.length > 30) S.exams.length = 30;

    S.examRes = res;
    S.examRun = null;
    save(); flushSave();
    clearTimer();
    if (route() === 'exam') render(); else location.hash = '#/exam';
    toast(auto ? '时间到，已自动交卷' : '已交卷，成绩已生成');
  }

  function exportData() {
    var payload = JSON.stringify({ app: 'quizbank', version: S.v, exportedAt: new Date().toISOString(), state: S }, null, 2);
    var blob = new Blob([payload], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '刷题记录备份-' + dayKey() + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    toast('已导出备份文件');
  }

  function importData(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var d = JSON.parse(String(reader.result));
        var st = d.state || d;
        if (!st || typeof st !== 'object' || !st.records) throw new Error('bad');
        S = Object.assign(blank(), st);
        S.seq = Object.assign({ f: 'all', i: 0, sel: {}, rev: {} }, st.seq || {});
        S.ui = Object.assign({ wrongTab: 'pending', examSheet: false }, st.ui || {});
        S.settings = Object.assign(blank().settings, st.settings || {});
        save(); flushSave();
        render();
        toast('备份已导入');
      } catch (e) {
        toast('导入失败：文件格式不正确');
      }
    };
    reader.readAsText(file);
  }

  /* ==================== 18. 事件 ==================== */
  function handle(act, el) {
    switch (act) {
      case 'opt': onOpt(el.dataset.key); break;
      case 'submit': {
        var c = currentCtx();
        if (c && c.q && !c.exam && !c.st.rev[c.q.id]) submitOne(c.q, c.st);
        break;
      }
      case 'prev': move(-1); break;
      case 'next': move(1); break;
      case 'jump': doJump(); break;
      case 'fav': {
        var id = el.dataset.id;
        toggleFav(id);
        toast(isFav(id) ? '已加入收藏' : '已取消收藏');
        render(true);
        break;
      }
      case 'master': {
        var rid = el.dataset.id;
        var r = recOf(rid);
        r.mastered = !r.mastered;
        save();
        toast(r.mastered ? '已标记为掌握' : '已取消掌握标记');
        render(true);
        break;
      }
      case 'seq-filter':
        S.seq.f = el.dataset.f; S.seq.i = 0; save(); render(true);
        break;
      case 'set': {
        var k = el.dataset.k, v = parseInt(el.dataset.v, 10);
        if (k && !isNaN(v)) { S.settings[k] = v; save(); render(true); }
        break;
      }
      case 'start-random': startRandom(); break;
      case 'resume-sess':
        if (S.sess) { location.hash = '#/practice'; }
        break;
      case 'sess-restart':
        if (S.sess) { S.sess.i = 0; S.sess.sel = {}; S.sess.rev = {}; save(); render(true); }
        break;
      case 'sess-exit':
        S.sess = null; save(); location.hash = '#/home';
        break;
      case 'practice-one':
        startSession('wrong', [el.dataset.id], '错题练习');
        break;
      case 'practice-wrong': {
        var pend = QS.filter(function (q) {
          var rr = S.records[q.id];
          return rr && rr.w > 0 && !rr.mastered;
        }).map(function (q) { return q.id; });
        if (!pend.length) { toast('没有待复习的错题'); break; }
        startSession('wrong', shuffle(pend), '错题重练 · ' + pend.length + ' 题');
        break;
      }
      case 'practice-fav':
        startSession('fav', shuffle(S.fav.slice()), '收藏练习 · ' + S.fav.length + ' 题');
        break;
      case 'boost': {
        var list = boostList(20).map(function (o) { return o.q.id; });
        startSession('boost', list, '薄弱题强化 · ' + list.length + ' 题');
        break;
      }
      case 'wrong-tab':
        S.ui.wrongTab = el.dataset.tab; save(); render(true);
        break;
      case 'start-exam': startExam(); break;
      case 'submit-exam': {
        var run = S.examRun;
        var unanswered = run ? run.ids.filter(function (id) { return !(run.answers[id] || []).length; }).length : 0;
        if (unanswered > 0 && !confirm('还有 ' + unanswered + ' 题未作答，确定要交卷吗？')) return;
        submitExam(false);
        break;
      }
      case 'toggle-sheet':
        S.ui.examSheet = !S.ui.examSheet; save(); render(true);
        break;
      case 'exam-goto':
        if (S.examRun) { S.examRun.i = parseInt(el.dataset.i, 10) || 0; save(); render(true); }
        break;
      case 'exam-again':
        S.examRes = null; save(); render();
        break;
      case 'exam-clear':
        S.examRes = null; save(); render();
        break;
      case 'export': exportData(); break;
      case 'import': {
        var f = document.getElementById('importFile');
        if (f) f.click();
        break;
      }
      case 'reset-all': {
        if (!confirm('确定清空全部学习记录吗？\n包括答题记录、错题本、收藏、模考历史与刷题进度。\n此操作不可撤销，建议先导出备份。')) return;
        if (!confirm('再次确认：所有记录将被永久删除。')) return;
        try { localStorage.removeItem(LS_KEY); } catch (e) {}
        S = blank();
        save(); flushSave();
        render();
        toast('已清空全部记录');
        break;
      }
    }
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    if (el.tagName === 'BUTTON' && el.disabled) return;
    handle(el.dataset.act, el);
  });

  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      if (e.key === 'Enter') { e.preventDefault(); doJump(); }
      return;
    }
    var r = route();
    if (r !== 'sequence' && r !== 'practice' && r !== 'exam') return;
    var c = currentCtx();
    if (!c || !c.q) return;

    if (e.key === 'ArrowRight') { e.preventDefault(); move(1); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); return; }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (!c.exam && c.st && !c.st.rev[c.q.id] && (c.st.sel[c.q.id] || []).length) submitOne(c.q, c.st);
      else move(1);
      return;
    }

    var k = e.key.toUpperCase();
    if (k.length === 1) {
      for (var i = 0; i < c.q.options.length; i++) {
        if (String(c.q.options[i].key).toUpperCase() === k) { e.preventDefault(); onOpt(c.q.options[i].key); return; }
      }
    }
  });

  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'importFile' && e.target.files && e.target.files[0]) {
      importData(e.target.files[0]);
      e.target.value = '';
    }
  });

  window.addEventListener('beforeunload', flushSave);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') flushSave();
  });
  window.addEventListener('hashchange', function () {
    S.ui.examSheet = false;
    render(false);
  });

  /* ==================== 19. 启动 ==================== */
  function boot() {
    var app = document.getElementById('app');
    if (!QS.length) {
      app.innerHTML = emptyState('题库未加载',
        '请确认 data/questions.js 文件存在且格式正确，然后刷新页面。',
        [['#/home', '重试']]);
      return;
    }

    var sub = META.grade || '题库';
    var b1 = document.getElementById('brandSub');
    var b2 = document.getElementById('mobSub');
    if (b1) b1.textContent = sub + ' · ' + QS.length + ' 题';
    if (b2) b2.textContent = sub + ' · ' + QS.length + ' 题';
    document.title = '智能刷题系统 · ' + (META.grade || '题库');

    S = loadState();

    if (!location.hash) {
      try { history.replaceState(null, '', '#/home'); } catch (e) { location.hash = '#/home'; }
    }
    render(false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
