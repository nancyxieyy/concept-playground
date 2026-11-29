/* 仅 debug=1&qa=tour：定时巡检，不保存进度，不替玩家操作。 */
(function () {
  'use strict';
  var Island = window.Island;
  if (!Island.QA_TOUR) return;
  var screens = [{ name: 'map', scene: 'Map' }];
  // CP-V4-01 只巡检真实存在的地图和占位。玩法接入后再加做偏、演示、结算。
  screens.push({ name: 'bench-initial', scene: 'Level', id: 'bench' });
  var index = 0;
  Island.qa = {
    screens: screens,
    ready: function (scene) {
      var screen = screens[index];
      scene.input.enabled = false;
      if (scene.coach) scene.coach.armed = false;
      document.title = 'qa:' + screen.name;
      var timer = scene.time.delayedCall(2500, function () {
        index = (index + 1) % screens.length;
        var next = screens[index];
        scene.scene.start(next.scene, { id: next.id, qaScreen: next });
      });
      scene.events.once('shutdown', function () { timer.remove(); });
    }
  };
})();
