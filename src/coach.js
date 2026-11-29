/* 每个当前目标独立计错；灯泡只指向，演示后必须重新操作。 */
(function () {
  'use strict';
  var Island = window.Island;
  Island.coach = {
    attach: function (scene, tuning, clock) {
      var t = Object.assign({}, Island.GUIDANCE, tuning || {});
      var now = clock || function () { return scene.time.now; };
      var c = {
        scene: scene, hintAt: t.wrongToHint, demoAt: t.wrongToDemo,
        idleFirstMs: t.idleFirstMs, idleRepeatMs: t.idleRepeatMs,
        misses: 0, hints: 0, demos: 0, streak: 0, tier: 0,
        goal: null, goalId: null, hintLine: '', demo: null,
        lastAct: 0, armed: false, idleN: 0
      };
      c.touch = function () { c.lastAct = now(); c.idleN = 0; };
      c.setStep = function (opt) {
        var id = opt.id || opt.goal;
        if (id !== c.goalId) { c.streak = 0; c.tier = 0; }
        c.goalId = id; c.goal = opt.goal; c.demo = opt.demo;
        c.hintLine = opt.hint || Island.COPY.wrong;
        c.touch();
      };
      // 空白点击、拖动、键盘和静音也算操作；离场撤销所有监听。
      var activity = function () { if (Island.state === 'PLAY') c.touch(); };
      var resume = function () { c.resetIdle = true; };
      var events = ['pointerdown', 'pointerup', 'pointermove'];
      if (scene.input.on) events.forEach(function (e) { scene.input.on(e, activity); });
      if (scene.input.keyboard) scene.input.keyboard.on('keydown', activity);
      scene.game.events.on('resume', resume);
      scene.events.once('shutdown', function () {
        c.armed = false;
        if (scene.input.off) events.forEach(function (e) { scene.input.off(e, activity); });
        if (scene.input.keyboard) scene.input.keyboard.off('keydown', activity);
        scene.game.events.off('resume', resume);
      });
      c.arm = function () { c.armed = true; c.touch(); };
      c.stars = function () { return c.hints === 0 ? 2 : 1; };
      c.point = function (text) {
        c.tier = 2; c.hints += 1;
        Island.sfx.play('hint');
        if (c.goal) Island.fx.halo(scene, c.goal);
        if (scene.lucky) scene.lucky.hint(text || Island.COPY.wrong);
      };
      c.useHint = function () {
        if (Island.state !== 'PLAY' || scene.locked || Island.drag.busy) return;
        c.touch(); c.point(Island.COPY.wrong);
      };
      c.beginDemo = function () {
        c.tier = 3; c.hints += 1; c.demos += 1; c.streak = 0;
        c.touch();
      };
      c.endDemo = function () { c.tier = 0; c.streak = 0; c.retrying = true; c.touch(); };
      c.miss = function (text) {
        if (Island.state !== 'PLAY' || scene.locked || Island.drag.busy) return 'wrong';
        c.misses += 1; c.streak += 1; c.touch();
        if (c.streak >= c.demoAt && c.demo) {
          Island.sfx.play('hint'); c.demo(); return 'demo';
        }
        if (c.streak >= c.hintAt) { c.point(text); return 'hint'; }
        if (c.retrying) { c.tier = 1; if (c.goal) Island.fx.blink(scene, c.goal); }
        Island.sfx.play('wrong');
        if (scene.lucky) { scene.lucky.confused(); scene.lucky.say(text || Island.COPY.wrong, 'hint'); }
        return 'wrong';
      };
      c.update = function (time) {
        time = time == null ? now() : time;
        if (c.resetIdle) { c.touch(); c.resetIdle = false; }
        if (!c.armed || Island.state !== 'PLAY' || scene.locked || Island.drag.busy || !c.goal) return;
        if (time - c.lastAct < (c.idleN ? c.idleRepeatMs : c.idleFirstMs)) return;
        c.lastAct = time; c.idleN += 1; c.hints += 1; c.tier = 1;
        Island.sfx.play('hint', true);
        Island.fx.blink(scene, c.goal);
        if (scene.lucky) scene.lucky.hint(Island.COPY.hint);
      };
      return c;
    }
  };
})();
