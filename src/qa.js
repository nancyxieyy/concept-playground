/* 仅 debug=1&qa=tour：走实际玩法，巡检存储始终隔离。
 * qa:<name> 只在目标状态稳定后发布；沿用 qa_<name>.png 输出命名。 */
(function () {
  'use strict';
  var Island = window.Island;
  if (!Island.QA_TOUR) return;
  var screens = [
    { name: 'map', scene: 'Map', hold: 1500 },
    { name: 'map-intro', scene: 'Map', action: 'intro', hold: 1200 },
    { name: 'map-card', scene: 'Map', action: 'card', hold: 1500 },
    { name: 'bench-start', scene: 'Level', id: 'bench', hold: 1500 },
    { name: 'bench-idle', scene: 'Level', id: 'bench', action: 'idle', settle: 100, hold: 900 },
    { name: 'bench-wrong', scene: 'Level', id: 'bench', action: 'wrong', settle: 900, hold: 600 },
    { name: 'bench-vague', scene: 'Level', id: 'bench', action: 'vague', settle: 2400, hold: 1000 },
    { name: 'bench-demo', scene: 'Level', id: 'bench', action: 'demo', settle: 250, hold: 900 },
    { name: 'bench-retry', scene: 'Level', id: 'bench', action: 'retry', settle: 4250, hold: 1000 },
    { name: 'bench-result', scene: 'Level', id: 'bench', action: 'clear', settle: 2500, hold: 2000 }
  ];
  var index = 0;
  Island.qa = {
    screens: screens,
    ready: function (scene) {
      var screen = screens[index], timers = [];
      function later(ms, fn) { timers.push(scene.time.delayedCall(ms, fn)); }
      scene.input.enabled = false;
      if (scene.coach) scene.coach.armed = false;
      document.title = 'qa:pending';
      if (screen.scene === 'Map') {
        if (scene.introTimer) scene.introTimer.remove();
        if (screen.action === 'intro') {
          if (scene.card) { scene.card.destroy(); scene.card = null; }
          scene.lucky.say(Island.COPY.intro, 'hint', 1800);
        } else {
          if (scene.lucky.bubble) { scene.lucky.bubble.destroy(); scene.lucky.bubble = null; }
          if (screen.action === 'card') scene.refreshCard();
        }
      }
      if (screen.action && scene.bench) {
        var bench = scene.bench;
        if (screen.action === 'demo' || screen.action === 'retry') bench.demo();
        else if (screen.action === 'idle') {
          scene.coach.arm();
          scene.coach.lastAct = scene.time.now - Island.GUIDANCE.idleFirstMs;
          scene.coach.update(scene.time.now); scene.coach.armed = false;
        } else if (screen.action === 'wrong') {
          bench.put(bench.cards[0], 'tool');
          later(450, function () { bench.put(bench.cards[0], 'tool'); });
        } else {
          bench.put(bench.cards[0], 'material'); bench.put(bench.cards[1], 'tool');
          bench.choose(screen.action); bench.run();
        }
      }
      later(screen.settle || 0, function () {
        document.title = 'qa:' + screen.name;
        later(screen.hold, function () {
          index = (index + 1) % screens.length;
          var next = screens[index];
          scene.scene.start(next.scene, { id: next.id, qaScreen: next });
        });
      });
      scene.events.once('shutdown', function () { timers.forEach(function (t) { t.remove(); }); });
    }
  };
})();
