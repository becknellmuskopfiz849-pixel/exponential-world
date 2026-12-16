/* 指数之拳 · 扩展层
 * 不改游戏本体代码，全部通过 window.__sc 提供的接口挂载。
 * 内容：沙盒控制台 + 指数竞速 + 连击反馈
 */
(function () {
  if (window.__EXP_MOD__) return;
  window.__EXP_MOD__ = true;

  var started = false;
  function boot(sc) {
    if (started || !sc) return;
    started = true;
    try { init(sc); } catch (e) {}
  }

  // 优先拦截 __sc 的赋值：游戏一创建我们就接住，避免轮询错过时机
  try {
    var _sc;
    Object.defineProperty(window, '__sc', {
      configurable: true,
      get: function () { return _sc; },
      set: function (v) { _sc = v; boot(v); }
    });
  } catch (e) {}

  // 兜底轮询
  var tries = 0;
  (function wait() {
    if (started) return;
    if (!window.__sc) {
      if (++tries > 1800) return;
      return setTimeout(wait, 100);
    }
    boot(window.__sc);
  })();

  function el(tag, css, html) {
    var e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (html != null) e.innerHTML = html;
    return e;
  }

  // 友好显示指数：2^n
  function powText(n) {
    if (n < 10) return '×' + Math.round(Math.pow(2, n) * 10) / 10;
    if (n < 20) return '×' + (Math.pow(2, n) / 1000).toFixed(0) + 'k';
    if (n < 30) return '×' + (Math.pow(2, n) / 1e6).toFixed(1) + 'M';
    if (n < 40) return '×' + (Math.pow(2, n) / 1e9).toFixed(1) + 'B';
    return '×2^' + n;
  }

  function init(S) {
    var G = S.G;
    var LS = 'exp-fist-records-v1';
    var rec = {};
    try { rec = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { rec = {}; }
    function saveRec() { try { localStorage.setItem(LS, JSON.stringify(rec)); } catch (e) {} }

    // ---------------- HUD ----------------
    var hud = el('div',
      'position:fixed;left:10px;top:10px;z-index:2147483000;font:12px/1.55 -apple-system,system-ui,"PingFang SC",sans-serif;' +
      'color:#e8e2d8;background:rgba(8,7,12,.66);border:1px solid rgba(255,122,61,.34);border-radius:10px;' +
      'padding:8px 11px;pointer-events:none;min-width:126px;max-width:150px');
    hud.innerHTML =
      '<div style="color:#ff9a5c;letter-spacing:.2em;font-size:9px;opacity:.9">EXPONENTIAL RACE</div>' +
      '<div id="em-pow" style="font-size:17px;font-weight:600;color:#ffd9a0;line-height:1.25">×1</div>' +
      '<div id="em-run" style="opacity:.82;font-size:11px"></div>' +
      '<div id="em-combo" style="color:#7be0a8;font-size:11px;min-height:15px"></div>' +
      '<div id="em-best" style="opacity:.5;font-size:10px"></div>' +
      '<div id="em-daily" style="color:#8fd0ff;font-size:10px;margin-top:2px"></div>';
    document.body.appendChild(hud);

    // ---------------- 对外接口 ----------------
    // 面板 UI 放在外层宿主页（游戏文档里的点击会被游戏自己拦截），
    // 这里只负责执行动作。
    window.__EXP_ACT = function (a, v) { doAction(a, v); };
    window.__EXP_STATE = function () {
      return {
        power: G.save ? G.save.power.n : 0,
        punches: G.save ? G.save.stats.punches : 0,
        cells: G.save ? G.save.stats.cells : 0,
        combo: typeof combo !== 'undefined' ? combo : 0,
        racing: !!race,
        daily: dailyState ? dailyState() : null,
        achievements: achList(),
        achCount: achUnlockedCount()
      };
    };

    // ---------------- 动作 ----------------
    function toast(t) {
      try { if (G.ui && G.ui.toast) G.ui.toast(t, 'gold'); } catch (e) {}
    }

    function doAction(a, val) {
      if (a === 'power') {
        var vv = Math.max(0, Math.min(120, Number(val) || 0));
        G.save.power.n = vv;
        toast('力量设为 <em>×2^' + vv + '</em>');
      } else if (a === 'pow25' || a === 'pow50' || a === 'pow100') {
        var v = a === 'pow25' ? 25 : a === 'pow50' ? 50 : 100;
        G.save.power.n = v;
        toast('力量设为 <em>×2^' + v + '</em>');
      } else if (a === 'tp') {
        S.tp(32, 44, G.player ? G.player.yaw : 0);
        toast('已传送回城市中心');
      } else if (a === 'sky') {
        S.look(G.player ? G.player.yaw : 0, 0.55);
        toast('视角已对准天空');
      } else if (a === 'spawn') {
        var sp = S.spawnSpeedster && S.spawnSpeedster();
        toast(sp ? '已刷新敌人' : '刷怪失败（该模式不支持）');
      } else if (a === 'clear') {
        var n = 0;
        try {
          var dir = { x: 0, y: 1, z: 0 };
          // robots 是阵列对象
          var list = (G.robots && G.robots.list) || [];
          for (var i = 0; i < list.length; i++) {
            try { list[i].hit(dir, 1e9, 60); n++; } catch (e) {}
          }
        } catch (e) {}
        toast('清除了 <em>' + n + '</em> 个单位');
      } else if (a === 'race') {
        startRace();
      } else if (a === 'reset') {
        rec = {}; saveRec(); renderBest();
        toast('竞速记录已清空');
      } else if (a === 'daily') {
        startDaily();
      } else if (a === 'achievements') {
        showAchievements();
      } else if (a === 'dailyReset') {
        daily = null;
        if (rec.daily) { delete rec.daily; saveRec(); }
        renderDaily();
        toast('每日挑战已重置');
      }
    }


    // ================= 每日挑战 =================
    // 每天一个固定目标（用日期做种子），完成后记录最佳。
    var daily = null;

    function todayKey() {
      var d = new Date();
      return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    }

    // 用日期生成当天挑战
    function makeDaily() {
      var d = new Date();
      var seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
      function rnd(s) { s = Math.sin(s) * 10000; return s - Math.floor(s); }
      var kinds = [
        { id: 'goal', desc: '冲到 ×2^', tgt: 30 + Math.floor(rnd(seed) * 6) * 5 },
        { id: 'punches', desc: '用不超过 ', tgt: 20 + Math.floor(rnd(seed + 1) * 30) },
        { id: 'cells', desc: '打碎至少 ', tgt: 500 + Math.floor(rnd(seed + 2) * 20) * 100 }
      ];
      var pick = kinds[Math.floor(rnd(seed + 3) * kinds.length)];
      if (pick.id === 'goal') {
        pick.text = '今日目标：冲到 ×2^' + pick.tgt;
      } else if (pick.id === 'punches') {
        pick.text = '今日目标：' + pick.tgt + ' 拳内冲到 ×2^100';
      } else {
        pick.text = '今日目标：打碎 ' + pick.tgt + ' 块';
      }
      return {
        date: todayKey(),
        kind: pick.id,
        tgt: pick.tgt,
        text: pick.text,
        startPower: G.save ? G.save.power.n : 0,
        done: false,
        t0: 0
      };
    }

    function startDaily() {
      daily = makeDaily();
      daily.t0 = performance.now();
      daily.startPower = (G.save && G.save.power) ? G.save.power.n : 0;
      toast('每日挑战开始：<em>' + daily.text + '</em>');
      renderDaily();
    }

    function dailyState() {
      if (!daily) return null;
      var pn = (G.save && G.save.stats) ? (G.save.stats.punches || 0) : 0;
      var secs = (performance.now() - daily.t0) / 1000;
      return {
        text: daily.text, kind: daily.kind, tgt: daily.tgt,
        done: !!daily.done, secs: Math.round(secs * 10) / 10,
        curPower: (G.save && G.save.power) ? G.save.power.n : 0,
        curPunches: pn, curCells: (G.save && G.save.stats) ? (G.save.stats.cells || 0) : 0
      };
    }

    function renderDaily() {
      var el = document.getElementById('em-daily');
      if (!el) return;
      if (!daily) { el.textContent = ''; return; }
      var d = dailyState();
      if (daily.done) {
        el.textContent = '每日挑战已完成 ✓ ' + d.secs + 's';
      } else {
        el.textContent = daily.text;
      }
    }

    function checkDaily() {
      if (!daily || daily.done) return;
      var pn = (G.save && G.save.stats) ? (G.save.stats.punches || 0) : 0;
      var cl = (G.save && G.save.stats) ? (G.save.stats.cells || 0) : 0;
      var p = (G.save && G.save.power) ? G.save.power.n : 0;
      var ok = false;
      if (daily.kind === 'goal' && p >= daily.tgt) ok = true;
      if (daily.kind === 'punches') ok = false; // 需要冲到头
      if (daily.kind === 'punches' && p >= 100) ok = true;
      if (daily.kind === 'cells' && cl >= daily.tgt) ok = true;
      if (ok) {
        daily.done = true;
        var secs = Math.round((performance.now() - daily.t0) / 100) / 10;
        rec.daily = { date: daily.date, secs: secs, kind: daily.kind, tgt: daily.tgt };
        saveRec();
        toast('每日挑战完成！<em>' + secs + 's</em>');
        renderDaily();
      }
    }

    // ================= 成就系统 =================
    var ACH = [
      { id: 'first', name: '第一拳', desc: '打出第一拳', check: function (s) { return s.punches >= 1; } },
      { id: 'p100', name: '百拳', desc: '累计出拳 100 次', check: function (s) { return s.punches >= 100; } },
      { id: 'p1000', name: '千拳', desc: '累计出拳 1000 次', check: function (s) { return s.punches >= 1000; } },
      { id: 'p10k', name: '万拳', desc: '累计出拳 10000 次', check: function (s) { return s.punches >= 10000; } },
      { id: 'c100', name: '拆迁办', desc: '打碎 100 块建筑体素', check: function (s) { return s.cells >= 100; } },
      { id: 'c1k', name: '拆迁队长', desc: '打碎 1000 块', check: function (s) { return s.cells >= 1000; } },
      { id: 'c10k', name: '城市推土机', desc: '打碎 10000 块', check: function (s) { return s.cells >= 10000; } },
      { id: 'c100k', name: '都市粉碎者', desc: '打碎 100000 块', check: function (s) { return s.cells >= 100000; } },
      { id: 'pow30', name: '超越核爆', desc: '力量达到 ×2^30', check: function (s) { return s.power >= 30; } },
      { id: 'pow50', name: '行星级', desc: '力量达到 ×2^50', check: function (s) { return s.power >= 50; } },
      { id: 'pow70', name: '恒星级', desc: '力量达到 ×2^70', check: function (s) { return s.power >= 70; } },
      { id: 'pow100', name: '碎日者', desc: '力量达到 ×2^100', check: function (s) { return s.power >= 100; } },
      { id: 'combo10', name: '连击达人', desc: '连续 10 拳都有破坏', check: function (s) { return (s.combo || 0) >= 10; } },
      { id: 'combo25', name: '连击大师', desc: '连续 25 拳都有破坏', check: function (s) { return (s.combo || 0) >= 25; } }
    ];

    var ach = {};
    try { ach = JSON.parse(localStorage.getItem('exp-fist-ach-v1') || '{}') || {}; } catch (e) { ach = {}; }

    function saveAch() { try { localStorage.setItem('exp-fist-ach-v1', JSON.stringify(ach)); } catch (e) {} }

    function achList() {
      var out = [];
      for (var i = 0; i < ACH.length; i++) {
        out.push({ id: ACH[i].id, name: ACH[i].name, desc: ACH[i].desc, unlocked: !!ach[ACH[i].id] });
      }
      return out;
    }
    function achUnlockedCount() {
      var n = 0;
      for (var i = 0; i < ACH.length; i++) if (ach[ACH[i].id]) n++;
      return n;
    }

    function checkAchievements() {
      var snap = {
        punches: G.save ? G.save.stats.punches : 0,
        cells: G.save ? G.save.stats.cells : 0,
        power: G.save ? G.save.power.n : 0,
        combo: typeof combo !== 'undefined' ? combo : 0
      };
      var newly = [];
      for (var i = 0; i < ACH.length; i++) {
        var a = ACH[i];
        if (ach[a.id]) continue;
        if (a.check(snap)) {
          ach[a.id] = { at: Date.now() };
          newly.push(a);
        }
      }
      if (newly.length) {
        saveAch();
        for (var j = 0; j < newly.length; j++) {
          toast('成就解锁：<em>' + newly[j].name + '</em>');
        }
      }
    }

    function showAchievements() {
      var list = achList();
      var lines = [];
      for (var i = 0; i < list.length; i++) {
        lines.push((list[i].unlocked ? '✓ ' : '· ') + list[i].name + ' — ' + list[i].desc);
      }
      toast('成就 ' + achUnlockedCount() + '/' + ACH.length + '：<br>' + lines.join('<br>'));
    }

    // 在 tick 中检查
    var _origTick = null;

    // ---------------- 竞速 ----------------
    // 目标：从当前指数冲到 ×100（2^100）
    var TARGET = 100;
    var race = null;

    function startRace() {
      if (!G.save || !G.save.power) return;
      var cur = G.save.power.n;
      if (cur >= TARGET) { toast('已经超过 ×2^100，先重置指数'); return; }
      race = {
        t0: performance.now(),
        p0: cur,
        punches0: G.save.stats.punches || 0,
        worst: cur
      };
      toast('竞速开始：<em>×2^' + cur + ' → ×2^100</em>');
    }

    function endRace() {
      var secs = Math.round((performance.now() - race.t0) / 100) / 10;
      var punches = (G.save.stats.punches || 0) - race.punches0;
      var key = 'race100';
      var better = !rec[key] || secs < rec[key].secs ||
        (secs === rec[key].secs && punches < rec[key].punches);
      if (better) {
        rec[key] = { secs: secs, punches: punches, at: Date.now() };
        saveRec();
        toast('新纪录！<em>' + secs + 's</em> / <em>' + punches + ' 拳</em>');
      } else {
        toast('完成：<em>' + secs + 's</em> / <em>' + punches + ' 拳</em>');
      }
      race = null;
      renderBest();
    }

    function renderBest() {
      var r = rec.race100;
      var b = document.getElementById('em-best');
      if (b) b.textContent = r ? ('最佳 ' + r.secs + 's / ' + r.punches + '拳') : '暂无记录';
    }
    renderBest();

    // ---------------- 每帧统计 ----------------
    var lastPunches = G.save.stats.punches || 0;
    var lastCells = G.save.stats.cells || 0;
    var combo = 0;
    var flashT = 0;

    function tick() {
      if (!G.save) return;
      var st = G.save.stats;
      var pn = st.punches || 0, cl = st.cells || 0;

      // 每一次出拳结算：看这次有没有破坏到东西
      if (pn > lastPunches) {
        var gained = cl - lastCells;
        if (gained > 0) {
          combo++;
        } else {
          if (combo > 1) flashMiss();
          combo = 0;
        }
        lastPunches = pn;
      }
      lastCells = cl;

      var pe = document.getElementById('em-pow');
      if (pe) pe.textContent = powText(G.save.power.n);

      var runEl = document.getElementById('em-run');
      if (runEl) {
        if (race) {
          var s = (performance.now() - race.t0) / 1000;
          runEl.textContent = '竞速 ' + s.toFixed(1) + 's · ' + ((st.punches || 0) - race.punches0) + '拳';
          if (G.save.power.n >= TARGET) endRace();
        } else {
          runEl.textContent = '拳 ' + pn + ' · 破坏 ' + (cl > 1000 ? (cl / 1000).toFixed(1) + 'k' : cl);
        }
      }

      var ce = document.getElementById('em-combo');
      if (ce) ce.textContent = combo >= 2 ? ('连击 ×' + combo) : '';

      // 每日挑战 + 成就检查
      try { checkDaily(); } catch (e) {}
      try { checkAchievements(); } catch (e) {}
      renderDaily();

      // 空拳闪一下红边
      if (flashT > 0 && performance.now() > flashT) {
        hud.style.borderColor = 'rgba(255,122,61,.34)';
        flashT = 0;
      }

      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);

    function flashMiss() {
      hud.style.borderColor = 'rgba(255,80,80,.85)';
      flashT = performance.now() + 260;
    }

  }
})();
