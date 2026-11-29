/* 竖屏只显示提示；暂停游戏时钟，转回横屏从原步骤继续。 */
(function () {
  'use strict';
  var Island = window.Island;
  Island.orientation = {
    attach: function (game) {
      var held = false;
      document.getElementById('rotate-hint').textContent = Island.COPY.rotate;
      function update() {
        Island.portrait = window.innerHeight > window.innerWidth;
        if (Island.portrait) {
          // 旋转前按住的物品归位，横过来后不继续跟着旧手指走。
          Island.drag.live.slice().forEach(function (drag) { drag.cancel(); });
          held = true;
          game.pause();
        } else if (held) {
          held = false;
          game.resume();
        }
      }
      window.addEventListener('resize', update);
      game.events.once('destroy', function () { window.removeEventListener('resize', update); });
      update();
    }
  };
})();
