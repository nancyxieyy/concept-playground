/* CP-V4-01 占位：没有可完成的步骤，不调用 win，不生成作品。 */
(function () {
  'use strict';
  var Island = window.Island;
  Island.IMPL.bench = {
    create: function (scene) {
      var note = Island.ui.tag(scene, 640, 680, Island.COPY.ready, 'cream');
      scene.hud.add(note);
    }
  };
})();
