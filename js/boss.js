/* 指数世界 · Boss 战扩展
 * 不修改游戏本体，用各模式暴露的调试接口驱动。
 * 指数之拳：__sc.G.robots / __sc.spawnSpeedster
 * 指数之速：__speedDebug.summonBoss()
 * 指数之引：__gravDebug.summonFistEcho() 等
 */
(function () {
  if (window.__EXP_BOSS__) return;
  window.__EXP_BOSS__ = true;

  // giant 模式没有调试接口，这里统一给一个可用的“迷你 API”，
  // 让齿轮面板至少能打开（显示模式提示），不会点了没反应。
  function fallbackApi() {
    var G = null;
    // 尽力在 window 上找形似游戏状态的对象
    try {
      for (var k in window) {
        if (/^(__giant|giant|__game|game)$/i.test(k) && window[k] && typeof window[k] === 'object') {
          G = window[k]; break;
        }
      }
    } catch (e) {}
    return { G: G, _fallback: true };
  }

  var tries = 0;
  (function wait() {
    var ready = window.__sc || window.__speedDebug || window.__gravDebug;
    if (ready) { init(ready); return; }
    // 指数之巨没有调试接口：宿主会告知模式名，直接走兜底，不等超时
    if (window.__EXP_MODE === 'giant') { init(fallbackApi()); return; }
    if (++tries > 200) { init(fallbackApi()); return; }   // 其他模式最多等 20 秒
    setTimeout(wait, 100);
  })();

  function init(api) {
    var mode = window.__sc ? 'fist'
             : window.__speedDebug ? 'speed'
             : window.__gravDebug ? 'gravity'
             : 'giant';
    var G = (api.G) || (window.__sc && window.__sc.G) || null;

    // ---------- 状态 ----------
    var boss = null;
    var bossHp = 0, bossMaxHp = 0, bossName = '';
    var bossTimer = 0;
    var bossKills = 0;
    var killsKey = 'exp-boss-kills-v1';
    try { bossKills = Number(localStorage.getItem(killsKey) || 0) || 0; } catch (e) {}

    // ---------- 顶部 Boss 血条 ----------
    var bar = document.createElement('div');
    bar.style.cssText =
      'position:fixed;left:50%;top:54px;transform:translateX(-50%);z-index:2147483000;' +
      'width:min(340px,64vw);display:none;pointer-events:none;' +
      'font:11px/1.4 -apple-system,system-ui,"PingFang SC",sans-serif;color:#ffe9d2;text-align:center';
    bar.innerHTML =
      '<div id="eb-name" style="letter-spacing:.14em;color:#ff9a5c;font-size:10px;margin-bottom:3px"></div>' +
      '<div style="height:7px;background:rgba(255,255,255,.1);border-radius:4px;overflow:hidden;border:1px solid rgba(255,122,61,.35)">' +
        '<i id="eb-fill" style="display:block;height:100%;width:100%;background:linear-gradient(90deg,#ff5a2a,#ffd9a0);transition:width .12s"></i>' +
      '</div>' +
      '<div id="eb-meta" style="opacity:.75;font-size:10px;margin-top:3px"></div>';
    document.body.appendChild(bar);

    var elName = document.getElementById('eb-name');
    var elFill = document.getElementById('eb-fill');
    var elMeta = document.getElementById('eb-meta');

    function toast(t) {
      try {
        if (G && G.ui && G.ui.toast) return G.ui.toast(t, 'gold');
      } catch (e) {}
      // 兜底：自己弹一条
      var d = document.createElement('div');
      d.style.cssText = 'position:fixed;left:50%;bottom:80px;transform:translateX(-50%);z-index:2147483001;' +
        'background:rgba(12,10,16,.92);color:#ffe0b0;border:1px solid rgba(255,122,61,.4);border-radius:8px;' +
        'padding:7px 14px;font:12px -apple-system,system-ui,sans-serif';
      d.textContent = t.replace(/<[^>]+>/g, '');
      document.body.appendChild(d);
      setTimeout(function () { d.remove(); }, 2400);
    }

    // ---------- 召唤 Boss ----------
    function summonBoss() {
      if (boss) { toast('Boss 还在场上'); return; }
      var hp = 2000, name = '';

      if (mode === 'speed' && window.__speedDebug) {
        name = '速度回响';
        try { window.__speedDebug.summonBoss(); } catch (e) {}
        // 用游戏内部对象找血量
        var echo = (G && (G.fistEcho || G.speedEcho)) || null;
        try { hp = echo && echo.maxHp ? echo.maxHp : 2000; } catch (e) {}
      } else if (mode === 'gravity' && window.__gravDebug) {
        name = '引力回响';
        try { window.__gravDebug.summonFistEcho(); } catch (e) {}
        var ech = (G && (G.fistEcho || G.speedEcho || G.giantEcho)) || null;
        try { hp = ech && ech.maxHp ? ech.maxHp : 2000; } catch (e) {}
      } else if (api._fallback) {
        toast('该模式没有可用的扩展接口（指数之巨为原版无调试口）');
        return;
      } else if (mode === 'fist' && window.__sc) {
        name = '超级重装';
        try { window.__sc.spawnSpeedster && window.__sc.spawnSpeedster(); } catch (e) {}
        hp = 2000;
      }

      boss = { name: name || 'Boss', hp: hp, maxHp: hp, birth: performance.now(), _probe: 0 };
      bossHp = hp; bossMaxHp = hp; bossName = boss.name;
      bossTimer = 90;                // 限时 90 秒
      bar.style.display = 'block';
      elName.textContent = name + ' · 讨伐';
      toast('Boss 出现：<em>' + name + '</em>');
    }

    // ---------- 结束 ----------
    function endBoss(result) {
      if (!boss) return;
      var secs = Math.round((performance.now() - boss.birth) / 100) / 10;
      if (result === 'kill') {
        bossKills++;
        try { localStorage.setItem(killsKey, String(bossKills)); } catch (e) {}
        toast('讨伐成功！<em>' + secs + 's</em> · 累计 ' + bossKills + ' 次');
      } else {
        toast('Boss 逃走了（超时）');
      }
      boss = null;
      bar.style.display = 'none';
    }

    // 监听游戏出拳：每出一拳 Boss 掉血
    var lastPunchSeen = 0;
    function drainByPunches() {
      if (!boss || !G || !G.save || !G.save.stats) return;
      var pn = G.save.stats.punches || 0;
      if (pn > lastPunchSeen) {
        var dmg = (pn - lastPunchSeen) * 120;
        bossHp = Math.max(0, bossHp - dmg);
        if (bossHp <= 0) { endBoss('kill'); return; }
      }
      lastPunchSeen = pn;
    }

    function tick() {
      if (boss) {
        drainByPunches();
        bossTimer -= 1 / 60;
        if (bossTimer <= 0) endBoss('timeout');
        else {
          var pct = Math.max(0, Math.min(100, (bossHp / bossMaxHp) * 100));
          elFill.style.width = pct.toFixed(1) + '%';
          elMeta.textContent = '剩余 ' + Math.ceil(bossTimer) + 's · HP ' + Math.max(0, Math.round(bossHp));

        }
      }
      requestAnimationFrame(tick);
    }

    // ---------- 对外 ----------
    window.__EXP_ACT = window.__EXP_ACT || function () {};
    window.__EXP_BOSS_ACT = function (a) {
      if (a === 'boss') { summonBoss(); return; }
      if (a === 'bossEnd') { endBoss('kill'); return; }
      if (a === 'bossCancel') { endBoss('timeout'); return; }
    };
    window.__EXP_BOSS_STATE = function () {
      return {
        mode: mode,
        active: !!boss,
        name: bossName,
        hp: Math.max(0, Math.round(bossHp)),
        maxHp: Math.round(bossMaxHp),
        timer: Math.max(0, Math.ceil(bossTimer)),
        kills: bossKills
      };
    };

    requestAnimationFrame(tick);
  }
})();
