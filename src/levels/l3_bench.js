/* ③题1：有限材料、工具和两张指令卡；所有结果固定，不猜测孩子意图。 */
(function () {
  'use strict';
  var Island = window.Island;
  var C = Island.BENCH_COPY = {
    material: '材料', tool: '工具', output: '作品', photo: '小猫照片',
    frame: '相框', brush: '画笔', scissors: '剪刀', sample: '照着这样做',
    vague: '弄好看点', clear: '装进蓝框，摆正', start: '开始', title: '小猫相框',
    step: '把话说清楚，再按开始', vagueHint: '它不懂「弄好看点」',
    choose: '先点物品，再点槽位',
    moving: '材料滑进来了', working: '工具正在做', done: '作品做好了',
    demo: '看我做一遍', retry: Island.COPY.retry,
    materialStep: '先放进一份材料', toolStep: '选个工具试试看',
    instructionStep: '选一句话告诉 Lucky', runStep: '准备好了，按开始'
  };
  var B = Island.BENCH_BUBBLES = {
    question: '你想要哪一种？', material: '先选一份材料', tool: '先选一个工具',
    output: '作品会出现在这里', missing: '还要放材料和工具', instruction: '先选一句话',
    brush: '画笔涂上了颜色', scissors: '照片被剪开了', hint: Island.COPY.hint, wrong: Island.COPY.wrong
  };
  Object.keys(C).forEach(function (k) { Island.assertCopy('bench.' + k, C[k], 20); });
  Island.assertCopy('bench.demoBubble', C.demo, 12);
  Object.keys(B).forEach(function (k) { Island.assertCopy('bench.bubble.' + k, B[k], 12); });

  // 穷举任务牌 + 步骤句 + 气泡，包含异步反馈和演示结束时的组合。
  Object.values(C).forEach(function (step) {
    Object.values(B).concat([C.demo, C.retry]).forEach(function (bubble) {
      Island.assertCopy('bench.screen', Island.COPY.task + step + bubble, 35);
    });
  });

  // 样张和实际作品共用这一画法；照片裁去原图自带的米色边框。
  function picture(scene, x, y, kind) {
    var root = scene.add.container(x, y).setDepth(30);
    if (kind === 'framed-cat' || kind === 'tilted-cat') {
      root.add(scene.add.image(0, 0, 'prop-frame').setDisplaySize(148, 148));
    }
    function cat(dx, angle, half) {
      var im = scene.add.image(dx, 0, 'prop-file-cat');
      var w = im.width, h = im.height;
      im.setCrop(w * (half === 'right' ? 0.5 : 0.13), h * 0.11,
        w * (half ? 0.37 : 0.74), h * 0.77);
      im.setDisplaySize(142, 134).setAngle(angle || 0);
      root.add(im);
    }
    if (kind === 'cut-cat') {
      cat(-12, -12, 'left'); cat(12, 12, 'right');
    } else {
      cat(0, kind === 'tilted-cat' ? -16 : 0);
      if (kind === 'painted-cat') {
        var strokes = scene.add.graphics();
        strokes.lineStyle(16, 0xBFE6CF, 0.95);
        strokes.lineBetween(-38, -30, 38, -8);
        strokes.lineBetween(-38, 8, 38, 30);
        root.add(strokes);
      }
    }
    root.kind = kind;
    return root;
  }

  Island.IMPL.bench = {
    create: function (scene, cfg) {
      cfg = cfg || Island.LEVELS[Island.levelIndex('bench')];
      var api = scene.api;
      var model = { phase: 'edit', material: null, tool: null, instruction: null, result: null };
      var cards = [], slots = {}, commands = {}, selected = null, resultArt = null, moving = null;
      var timers = [], stopped = false, correction = null;
      api.placeLucky(200, 585, { pose: 'point', h: 210 });
      var step = Island.ui.tag(scene, 640, 178, C.step, 'cream');
      var sample = scene.add.container(1090, 285).setDepth(10);
      sample.add([Island.ui.panel(scene, 0, 0, 210, 230),
        Island.ui.tag(scene, 0, -86, C.sample, 'cream'), picture(scene, 0, 15, 'framed-cat')]);
      var tray = Island.ui.panel(scene, 599, 590, 700, 144).setDepth(5);
      function active() { return !stopped && scene.sys.isActive() && Island.state === 'PLAY' && !scene._left; }
      function editable() { return active() && model.phase === 'edit' && api.playable(); }
      function later(ms, fn) {
        var timer = scene.time.delayedCall(ms, function () {
          timers = timers.filter(function (t) { return t !== timer; });
          if (active()) fn();
        });
        timers.push(timer);
      }
      function say(line) { api.say(line, 'hint'); }
      function status(line, kind) { step.setKind(kind || 'cream', line); }
      function guidance() {
        if (model.phase !== 'edit') return;
        var id = !model.material ? 'material' : !model.tool || correction === 'tool' && model.tool !== 'frame' ? 'tool' :
          !model.instruction || correction === 'instruction' && model.instruction !== 'clear' ? 'instruction' : 'run';
        var target = id === 'material' ? slots.material : id === 'tool' ? (model.tool ? cards[1] : slots.tool) :
          id === 'instruction' ? commands.clear : runButton;
        api.setStep({ id: id, goal: target, hint: B.wrong, demo: demo });
        status(C[id + 'Step']);
      }
      function select(card) {
        selected = card;
        cards.forEach(function (c) { c.glow.setAlpha(c === card ? 1 : 0); });
        if (card) status(C.choose);
        scene.coach.touch();
      }
      function clearResult() {
        if (resultArt) resultArt.destroy();
        resultArt = null; model.result = null;
        scene.lucky.setLook({ pose: 'point', h: 210 });
      }
      function refresh() {
        Object.keys(slots).forEach(function (id) {
          slots[id].tag.setKind(model[id] ? 'mint' : 'cool');
        });
        Object.keys(commands).forEach(function (id) {
          commands[id].glow.setVisible(model.instruction === id);
        });
      }
      function home(card) {
        Island.drag.park(card, card.tray.x, card.tray.y);
        card.slot = null;
      }
      function place(card, id) {
        if (card.slot) model[card.slot] = null;
        cards.forEach(function (other) { if (other !== card && other.slot === id) home(other); });
        card.slot = id; model[id] = card.kind;
        Island.drag.park(card, slots[id].x, slots[id].y);
        select(null); clearResult(); refresh(); guidance();
      }
      function miss(line) {
        api.miss(line);
      }
      function reject(card) {
        if (!editable()) return;
        select(null);
        model.phase = 'return'; scene.locked = true;
        var dest = { x: card._homeX, y: card._homeY };
        Island.fx.shakeBack(scene, card, dest, function () {
          if (!active()) return;
          card.setScale(1); card.rotation = 0;
          function settled() {
            // 减少动效时弹回早于 drag 的 40ms 释放，等松手收尾后再反馈。
            if (Island.drag.busy) { later(50, settled); return; }
            model.phase = 'edit'; scene.locked = false; miss(B.wrong);
          }
          settled();
        });
      }
      function put(card, id) {
        if (!editable()) return;
        if (id !== card.slotType) { reject(card); return; }
        place(card, id);
        Island.sfx.play('drop');
      }
      ['material', 'tool', 'output'].forEach(function (id, i) {
        var slot = scene.add.container(400 + i * 240, 435).setDepth(8);
        slot.add(Island.ui.pill(scene, 0, 0, 176, 150, { fill: 0xDDF0F7 }));
        slot.tag = Island.ui.tag(scene, 0, -106, C[id], 'cool');
        slot.add(slot.tag); slot.setSize(176, 150); slot._bsx = slot._bsy = 1;
        slot.setInteractive({ hitArea: Island.hit.rect(slot, 176, 150), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true });
        slot.on('pointerdown', function () { if (editable()) Island.sfx.play('press'); });
        slot.on('pointerup', function () {
          if (!editable() || Island.drag.busy || Island.drag.just) return;
          if (selected) put(selected, id);
          else say(id === 'output' ? B.output : id === 'material' ? B.material : B.tool);
        });
        slots[id] = slot;
      });
      [
        { id: 'photo-cat', type: 'material', key: 'prop-file-cat', label: C.photo },
        { id: 'frame', type: 'tool', key: 'prop-frame', label: C.frame },
        { id: 'brush', type: 'tool', key: 'prop-brush', label: C.brush },
        { id: 'scissors', type: 'tool', key: 'prop-scissors', label: C.scissors }
      ].forEach(function (def, i) {
        var card = scene.add.container(350 + i * 166, 590).setDepth(20);
        var face = Island.ui.pill(scene, 0, 0, 144, 124, { fill: 0xFFF8EE });
        card.glow = Island.ui.pill(scene, 0, 0, 144, 124, { fill: 0xBFE6CF }).setAlpha(0);
        var pic = scene.add.image(0, -14, def.key);
        var scale = Math.min(94 / pic.width, 78 / pic.height);
        pic.setScale(scale);
        card.add([face, card.glow, pic, Island.ui.label(scene, 0, 44, def.label, { font: 22, body: true })]);
        card.kind = def.id; card.slotType = def.type; card.slot = null;
        card.tray = { x: card.x, y: card.y }; card.setSize(144, 124);
        cards.push(card);
        Island.drag.make(scene, card, {
          key: def.id, hw: 72, hh: 62, enabled: editable,
          targets: function () {
            return [{ id: def.type, x: slots[def.type].x, y: slots[def.type].y,
              magnet: cfg.tuning.magnet, obj: slots[def.type] }];
          },
          onClick: function () {
            if (!editable()) return;
            // 已占的工具槽也可接收点选替换，不被上面的旧工具挡住。
            if (selected && selected !== card && card.slot) put(selected, card.slot);
            else select(selected === card ? null : card);
          },
          onLift: function () { select(card); },
          onDrop: function (target) { put(card, target.id); },
          onReject: function () { reject(card); return 'demo'; }
        });
      });
      function choose(id) {
        if (!editable() || Island.drag.busy) return;
        model.instruction = id; clearResult(); select(null); refresh(); guidance();
      }
      ['vague', 'clear'].forEach(function (id, i) {
        var button = Island.ui.button(scene, 465 + i * 310, 710, 286, 64, C[id], function () { choose(id); },
          { kind: 'secondary', font: 26, states: ['PLAY'] }).setDepth(20);
        var glow = Island.ui.pill(scene, 0, -2, 286, 64, { fill: 0xBFE6CF });
        button.addAt(glow, 1); button.glow = glow.setVisible(false); commands[id] = button;
      });
      var runButton = Island.ui.button(scene, 1075, 590, 190, 72, C.start, function () { run(false); }, { states: ['PLAY'] }).setDepth(20);
      function lock(phase) { model.phase = phase; scene.locked = true; select(null); runButton.setAlpha(0.55); }
      function unlock() { model.phase = 'edit'; scene.locked = false; runButton.setAlpha(1); scene.coach.touch(); }
      function reset() {
        clearResult(); cards.forEach(home);
        model.material = model.tool = model.instruction = null;
        correction = null; refresh(); unlock(); guidance();
        scene.coach.endDemo(); scene.input.enabled = !Island.QA_TOUR;
        status(C.retry); say(C.retry);
      }
      function resultFor() {
        if (model.tool === 'brush') return 'painted-cat';
        if (model.tool === 'scissors') return 'cut-cat';
        return model.instruction === 'clear' ? 'framed-cat' : 'tilted-cat';
      }
      function finish(demo) {
        var result = resultFor(); model.result = result;
        if (moving) { moving.destroy(); moving = null; }
        resultArt = picture(scene, slots.output.x, slots.output.y, result);
        status(C.done); Island.sfx.play('drop');
        if (result === 'framed-cat') {
          if (demo) {
            later(1000, reset);
          } else {
            later(650, function () {
              model.phase = 'complete';
              var old = Island.store.snapshot().works.find(function (w) { return w.id === 'work:cat-frame:1'; });
              api.win({ schema: 'lucky-work/v0', id: 'work:cat-frame:1', lesson: 'concept-playground-l1',
                createdAt: old ? old.createdAt : new Date().toISOString(), title: C.title, commissionId: 'cat-frame',
                slots: { material: model.material, tool: model.tool, output: result }, instruction: [model.instruction],
                preview: { type: 'asset', assetId: 'prop-frame' } });
            });
          }
          return;
        }
        scene.lucky.setLook({ pose: 'raise', h: 210 });
        Island.fx.tween(scene, resultArt, { x: 200, y: 465, scaleX: 0.68, scaleY: 0.68 }, { dur: 380 });
        status(model.tool === 'frame' ? C.vagueHint : B[model.tool], 'cream');
        say(B.question);
        // 留出完整的做偏观察时间，第三次也先展示相同结果，再演示。
        later(1000, function () {
          unlock(); correction = model.tool !== 'frame' ? 'tool' : 'instruction';
          guidance(); status(model.tool === 'frame' ? C.vagueHint : B[model.tool]);
          miss(B.question);
          if (model.phase === 'edit') scene.lucky.confused();
        });
      }
      function play(demo) {
        lock(demo ? 'demo' : 'run'); clearResult();
        status(C.moving, 'cool');
        moving = scene.add.image(slots.material.x, slots.material.y, 'prop-file-cat').setDisplaySize(70, 84).setDepth(35);
        Island.fx.tween(scene, moving, { x: slots.tool.x }, { dur: 500 });
        later(650, function () {
          status(C.working, 'cool'); Island.sfx.play('tick');
          var tool = cards.find(function (c) { return c.kind === model.tool; });
          Island.fx.tween(scene, tool, { angle: -12 }, { dur: 180, onComplete: function () {
            if (!active()) return;
            Island.fx.tween(scene, tool, { angle: 0 }, { dur: 180 });
          } });
          later(650, function () { finish(demo); });
        });
      }
      function run() {
        if (!editable() || Island.drag.busy || Island.drag.just) return;
        if (!model.material || !model.tool) { miss(B.missing); return; }
        if (!model.instruction) { miss(B.instruction); return; }
        play(false);
      }
      function demo() {
        if (!editable()) return;
        scene.coach.beginDemo();
        lock('demo'); scene.input.enabled = false; clearResult(); status(C.demo); say(C.demo);
        Island.fx.tween(scene, cards[0], { x: slots.material.x, y: slots.material.y }, { dur: 500 });
        later(600, function () {
          place(cards[0], 'material'); status(C.demo);
          Island.fx.tween(scene, cards[1], { x: slots.tool.x, y: slots.tool.y }, { dur: 500 });
          later(600, function () {
            place(cards[1], 'tool'); model.instruction = 'clear'; refresh(); status(C.demo);
            Island.fx.blink(scene, commands.clear);
            later(700, function () { Island.fx.blink(scene, runButton); play(true); });
          });
        });
      }
      api.onRun = run;
      guidance();
      // 场景局部接口用于真实流程的回归与巡检，不挂在全局实现上。
      scene.bench = { model: model, cards: cards, slots: slots, commands: commands, runButton: runButton,
        select: select, put: put, choose: choose, run: run, demo: demo, sample: sample,
        result: function () { return resultArt; }, step: step, tray: tray };
      scene.events.once('shutdown', function () {
        stopped = true; timers.forEach(function (timer) { timer.remove(); }); timers = [];
        api.onRun = null; scene.bench = null;
      });
    }
  };
})();
