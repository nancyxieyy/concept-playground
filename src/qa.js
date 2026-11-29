/* 仅 debug=1&qa=tour：走实际玩法，巡检存储始终隔离。 */
(function () {
  'use strict';
  var Island = window.Island;
  if (!Island.QA_TOUR) return;
  var screens = [
    { name: 'map', scene: 'Map', hold: 2500 },
    { name: 'bench-initial', scene: 'Level', id: 'bench', hold: 2500 },
    { name: 'bench-vague', scene: 'Level', id: 'bench', action: 'vague', hold: 5000 },
    { name: 'bench-demo', scene: 'Level', id: 'bench', action: 'demo', hold: 7000 },
    { name: 'bench-result', scene: 'Level', id: 'bench', action: 'clear', hold: 5000 }
  ];
  var index = 0;
  Island.qa = {
    screens: screens,
    ready: function (scene) {
      var screen = screens[index];
      scene.input.enabled = false;
      if (scene.coach) scene.coach.armed = false;
      document.title = 'qa:' + screen.name;
      if (screen.action && scene.bench) {
        var bench = scene.bench;
        if (screen.action === 'demo') bench.demo();
        else {
          bench.put(bench.cards[0], 'material'); bench.put(bench.cards[1], 'tool');
          bench.choose(screen.action); bench.run();
        }
      }
      var timer = scene.time.delayedCall(screen.hold, function () {
        index = (index + 1) % screens.length;
        var next = screens[index];
        scene.scene.start(next.scene, { id: next.id, qaScreen: next });
      });
      scene.events.once('shutdown', function () { timer.remove(); });
    }
  };
})();
