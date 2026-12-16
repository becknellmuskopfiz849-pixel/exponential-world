/* 指数之拳 · 扩展层
 * 不改游戏本体代码，全部通过 window.__sc 提供的接口挂载。
 * 内容：沙盒控制台 + 指数竞速 + 连击反馈
 */
(function () {
  if (window.__EXP_MOD__) return;
  window.__EXP_MOD__ = true;

  var tries = 0;
  (function wait() {
    if (!window.__sc) {
      if (++tries > 1200) return;
      return setTimeout(wait, 100);
    }
    init(window.__sc);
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
      '<div id="em-best" style="opacity:.5;font-size:10px"></div>';
    document.body.appendChild(hud);

    // ---------------- 沙盒面板 ----------------
    var panel = el('div',
      'position:fixed;right:10px;top:10px;z-index:2147483001;width:206px;font:12px/1.5 -apple-system,system-ui,"PingFang SC",sans-serif;' +
      'color:#e8e2d8;background:rgba(10,9,14,.93);border:1px solid rgba(255,122,61,.4);border-radius:12px;' +
      'padding:10px;display:none;box-shadow:0 8px 30px rgba(0,0,0,.6)');
    panel.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
        '<b style="color:#ff9a5c;letter-spacing:.12em;font-size:10px">沙盒控制台</b>' +
        '<span id="em-close" style="cursor:pointer;opacity:.6;font-size:16px;line-height:1">×</span>' +
      '</div>' +
      '<label style="display:block;margin-bottom:2px;opacity:.75">力量指数 <b id="em-num" style="color:#ffd9a0">0</b></label>' +
      '<input id="em-range" type="range" min="0" max="120" value="0" style="width:100%;accent-color:#ff7a3d">' +
      '<div style="display:flex;gap:5px;margin:6px 0">' +
        '<button data-a="pow25" style="flex:1">×25</button>' +
        '<button data-a="pow50" style="flex:1">×50</button>' +
        '<button data-a="pow100" style="flex:1">×100</button>' +
      '</div>' +
      '<div style="display:flex;gap:5px;margin-bottom:6px">' +
        '<button data-a="tp" style="flex:1">传送回中心</button>' +
        '<button data-a="sky" style="flex:1">看天空</button>' +
      '</div>' +
      '<div style="display:flex;gap:5px;margin-bottom:6px">' +
        '<button data-a="spawn" style="flex:1">刷敌人</button>' +
        '<button data-a="clear" style="flex:1">清屏</button>' +
      '</div>' +
      '<div style="display:flex;gap:5px">' +
        '<button data-a="race" style="flex:1">开始竞速</button>' +
        '<button data-a="reset" style="flex:1">清记录</button>' +
      '</div>' +
      '<div style="margin-top:8px;opacity:.45;font-size:10px;line-height:1.4">' +
        '按 <b>F</b> 或点右下按钮开关<br>竞速：从当前指数冲到 ×100</div>';
    document.body.appendChild(panel);

    var css = document.createElement('style');
    css.textContent =
      '#em-panel button,div[data-em] button{}' +
      'div[style*="2147483001"] button{background:#1d1a26;color:#e8e2d8;border:1px solid #3a3448;' +
      'border-radius:7px;padding:5px 0;font-size:11px;cursor:pointer}' +
      'div[style*="2147483001"] button:active{background:#ff7a3d;color:#120f16}';
    document.head.appendChild(css);

    var openBtn = el('div',
      'position:fixed;right:12px;bottom:88px;z-index:2147483002;width:44px;height:44px;border-radius:50%;' +
      'background:rgba(255,122,61,.92);color:#150f0a;display:flex;align-items:center;justify-content:center;' +
      'font-size:18px;font-weight:700;box-shadow:0 4px 18px rgba(255,122,61,.4);user-select:none;cursor:pointer',
      '⚙');
    document.body.appendChild(openBtn);

    var isOpen = false;
    function toggle(v) {
      isOpen = v === undefined ? !isOpen : !!v;
      panel.style.display = isOpen ? 'block' : 'none';
      openBtn.style.opacity = isOpen ? '.35' : '1';
    }

    // 阻止面板上的手势传到游戏（触屏操作会抢事件）
    function stop(e) { e.stopPropagation(); }
    ['pointerdown', 'touchstart', 'mousedown', 'click'].forEach(function (t) {
      panel.addEventListener(t, stop, true);
      openBtn.addEventListener(t, stop, true);
    });
    openBtn.addEventListener('click', function (e) { e.preventDefault(); toggle(); });
    panel.querySelector('#em-close').addEventListener('click', function () { toggle(false); });

    var range = panel.querySelector('#em-range');
    var num = panel.querySelector('#em-num');
    range.addEventListener('input', function () {
      var v = Number(range.value);
      num.textContent = v;
      if (G.save && G.save.power) G.save.power.n = v;
    });

    panel.addEventListener('click', function (ev) {
      var a = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-a');
      if (!a) return;
      ev.preventDefault();
      ev.stopPropagation();
      doAction(a);
    });

    // ---------------- 动作 ----------------
    function toast(t) {
      try { if (G.ui && G.ui.toast) G.ui.toast(t, 'gold'); } catch (e) {}
    }

    function doAction(a) {
      if (a === 'pow25' || a === 'pow50' || a === 'pow100') {
        var v = a === 'pow25' ? 25 : a === 'pow50' ? 50 : 100;
        G.save.power.n = v; range.value = String(v); num.textContent = v;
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
      }
    }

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

      // 空拳闪一下红边
      if (flashT > 0 && performance.now() > flashT) {
        hud.style.borderColor = 'rgba(255,122,61,.34)';
        flashT = 0;
      }

      // 同步滑块到实际指数（外部改变时）
      if (document.activeElement !== range) {
        var n = G.save.power.n;
        if (String(n) !== range.value) { range.value = String(Math.min(120, n)); num.textContent = Math.min(120, n); }
      }

      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);

    function flashMiss() {
      hud.style.borderColor = 'rgba(255,80,80,.85)';
      flashT = performance.now() + 260;
    }

    // 快捷键 F 开关面板
    addEventListener('keydown', function (e) {
      if (e.code === 'KeyF' && !e.repeat) {
        if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
        toggle();
      }
    });
  }
})();
