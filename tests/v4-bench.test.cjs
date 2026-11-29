const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { runtime, texts, root } = require('./helpers/polish-runtime.cjs');
const plain = v => JSON.parse(JSON.stringify(v));

// 真实关卡、coach、drag、存档与结算入口；虚拟时钟按绝对时间执行。
// 不模拟像素渲染；补间保留时序，避免同步替身掩盖演示与拖放竞争。
function bench(search = '') {
  const r = runtime(search), I = r.I;
  r.load('coach.js'); r.load('drag.js'); r.load('scenes/LevelScene.js');
  const s = r.scene();
  s.input = new EventEmitter(); s.input.setDefaultCursor = () => {};
  s.cfg = I.LEVELS[2]; s.won = false; s.locked = false;
  s.task = I.ui.task(s); s.beads = I.ui.beads(s, 1);
  s.lucky.happy = () => {};
  s.sayings = []; s.lucky.say = (line, tone) => s.sayings.push({ line, tone });
  s.lucky.hint = line => s.lucky.say(line, 'hint');
  s.coach = I.coach.attach(s, s.cfg.tuning);
  s.api = I.LevelScene.prototype.makeApi.call(s);
  s.win = I.LevelScene.prototype.win.bind(s);
  s.showCard = stars => { s.resultCard = I.ui.concept(s, s.cfg, stars, () => {}, () => {}); };
  I.fx.confetti = () => {};
  s.time.now = 0; const queue = [];
  s.time.delayedCall = (delay, fn) => { const t = { at: s.time.now + delay, fn, removed: false, remove() { this.removed = true; } }; queue.push(t); return t; };
  s.advance = ms => {
    const end = s.time.now + ms; let n = 0;
    while (true) {
      const t = queue.filter(t => !t.removed && t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!t) break;
      assert.ok(++n < 500); t.removed = true; s.time.now = t.at; t.fn();
    }
    s.time.now = end;
  };
  I.fx.tween = (scene, obj, props, opt = {}) => s.time.delayedCall(I.MOTION.calm ? 16 : (opt.dur || 200), () => {
    Object.assign(obj, props); if (opt.onComplete) opt.onComplete();
  });
  I.fx.shakeBack = (scene, obj, home, done) => I.fx.tween(scene, obj, home, { dur: 380, onComplete: done });
  I.IMPL.bench.create(s, s.cfg);
  s.tap = obj => { obj.emit('pointerdown', pointer(obj.x, obj.y)); obj.emit('pointerup', pointer(obj.x, obj.y)); s.input.emit('pointerup', pointer(obj.x, obj.y)); };
  s.tapCard = index => { const obj = s.bench.cards[index]; obj.emit('pointerdown', pointer(obj.x, obj.y)); s.input.emit('pointerup', pointer(obj.x, obj.y)); };
  s.fill = (tool = 1, instruction = 'vague') => {
    s.tapCard(0); s.tap(s.bench.slots.material); s.tapCard(tool); s.tap(s.bench.slots.tool); s.tap(s.bench.commands[instruction]);
  };
  return { ...r, s, b: s.bench };
}
function pointer(x, y, id = 1, wasTouch = false) { return { id, worldX: x, worldY: y, wasTouch }; }

for (const calm of [false, true]) {
  test(`只点不拖：固定做偏后改清楚即通关，作品同次保存；calm=${calm}`, () => {
    const { I, s, b, load, saved } = bench(calm ? '?calm=1' : '');
    s.fill(); assert.equal(b.model.instruction, 'vague');
    for (let i = 0; i < 2; i++) {
      s.tap(b.runButton); s.advance(2400);
      assert.equal(b.model.result, 'tilted-cat'); assert.equal(b.model.phase, 'edit');
      assert.equal(b.result().kind, 'tilted-cat'); assert.equal(I.store.isCleared('bench'), false);
      assert.ok(texts(s).some(o => o.text === I.BENCH_COPY.vagueHint));
      assert.ok(s.sayings.some(o => o.line === '你想要哪一种？' && o.tone === 'hint'));
    }
    s.tap(b.commands.clear); s.api.onRun(); s.api.onRun();
    s.advance(3000);
    assert.equal(s.won, true); assert.equal(I.state, 'MODAL');
    assert.equal(b.result().kind, 'framed-cat'); assert.ok(s.resultCard);
    assert.equal(s.resultCard.challengeSlot.visible, false);
    const w = I.store.snapshot().works[0];
    assert.deepEqual(plain(w.slots), { material: 'photo-cat', tool: 'frame', output: 'framed-cat' });
    assert.deepEqual(plain(w.instruction), ['clear']); assert.equal(w.schema, 'lucky-work/v0');
    assert.equal(saved.size, 1); assert.ok(saved.has('apprentice:v1'));
    load('store.js'); assert.equal(I.store.isCleared('bench'), true); assert.equal(I.store.snapshot().works.length, 1);
  });
  test(`三次做偏先展示同一结果，再演示并清空，仍需亲手重做；calm=${calm}`, () => {
    const { I, s, b } = bench(calm ? '?calm=1' : ''); s.fill();
    for (let i = 0; i < 3; i++) {
      b.run(); s.advance(1350); assert.equal(b.model.result, 'tilted-cat');
      s.advance(1000);
    }
    assert.equal(b.model.phase, 'demo'); assert.equal(s.locked, true);
    s.tap(b.commands.vague); b.run(); assert.equal(b.model.phase, 'demo');
    s.advance(3300); assert.equal(b.model.result, 'framed-cat');
    assert.equal(s.won, false); assert.equal(I.store.snapshot().works.length, 0);
    s.advance(1200);
    assert.deepEqual(plain(b.model), { phase: 'edit', material: null, tool: null, instruction: null, result: null });
    assert.equal(s.coach.streak, 0); assert.equal(s.locked, false);
    b.run(); s.advance(100); assert.equal(s.won, false);
    s.fill(1, 'clear'); b.run(); s.advance(3000); assert.equal(s.won, true);
  });
}

test('画笔与剪刀做出固定偏差；工具槽支持点选替换与拖放替换', () => {
  for (const [tool, result] of [[2, 'painted-cat'], [3, 'cut-cat']]) {
    const { I, s, b } = bench(); s.fill(tool, 'clear');
    for (let i = 0; i < 2; i++) { b.run(); s.advance(2400); assert.equal(b.model.result, result); }
    assert.equal(I.store.isCleared('bench'), false);
    s.tapCard(1); s.tapCard(tool); // 点击已占槽的工具也能替换。
    assert.equal(b.model.tool, 'frame'); assert.equal(b.cards[tool].slot, null);
    b.run(); s.advance(3000); assert.equal(s.won, true);
  }
});

test('重玩更新同一件作品，保留首次创建时间', () => {
  const { I, s, b, load } = bench();
  const createdAt = '2026-11-28T10:00:00+08:00';
  I.store.clearLevel('bench', 1, 3, 1, {
    schema: 'lucky-work/v0', id: 'work:cat-frame:1', lesson: 'concept-playground-l1',
    createdAt, title: '小猫相框', commissionId: 'cat-frame',
    slots: { material: 'photo-cat', tool: 'frame', output: 'framed-cat' },
    instruction: ['clear'], preview: { type: 'asset', assetId: 'prop-frame' }
  });
  s.fill(1, 'clear'); b.run(); s.advance(3000); load('store.js');
  const works = I.store.snapshot().works;
  assert.equal(works.length, 1); assert.equal(works[0].createdAt, createdAt);
  assert.equal(I.store.starsOf('bench'), 2);
});

test('放错槽弹回、奶黄提示，连续三次自动演示；不完整配置不能运行', () => {
  const { I, s, b } = bench();
  for (let i = 0; i < 3; i++) {
    s.tapCard(0); s.tap(b.slots.tool); s.advance(400);
    if (i < 2) assert.equal(b.model.material, null);
  }
  assert.equal(b.model.phase, 'demo'); assert.equal(s.coach.misses, 3);
  assert.ok(s.sayings.some(o => o.line === '照片放进材料槽' && o.tone === 'hint'));
  s.advance(5000); assert.equal(s.won, false); assert.equal(I.store.snapshot().works.length, 0);
  b.run(); assert.equal(b.model.phase, 'edit');
  assert.equal(s.sayings.at(-1).line, '还要放材料和工具');
  b.put(b.cards[0], 'material'); b.put(b.cards[1], 'tool'); b.run();
  assert.equal(s.sayings.at(-1).line, '先选一句话'); assert.equal(s.won, false);
});

test('真实拖拽：鼠标20/触控40抬起、快速松手命中、忙时不运行、多指不抢物', () => {
  for (const touch of [false, true]) {
    const { I, s, b } = bench('?calm=1');
    for (const [index, id] of [[0, 'material'], [2, 'tool'], [1, 'tool']]) {
      const card = b.cards[index], slot = b.slots[id];
      card.emit('pointerdown', pointer(card.x, card.y, 1, touch));
      b.run(); assert.equal(s.coach.misses, 0);
      b.cards[3].emit('pointerdown', pointer(848, 590, 2, true));
      assert.equal(I.drag.live[3].down, false);
      s.input.emit('pointermove', pointer(slot.x, slot.y, 1, touch)); I.drag.update();
      assert.equal(card.y, slot.y - (touch ? 40 : 20));
      s.input.emit('pointerup', pointer(slot.x, slot.y, 1, touch));
      b.run(); assert.equal(b.model.phase, 'edit');
      s.advance(100); assert.equal(card.slot, id); assert.equal(I.drag.busy, false);
    }
    s.tap(b.commands.clear); b.run(); s.advance(3000); assert.equal(s.won, true);
  }
});

test('正常动效快速松手按指针落点命中；错槽弹回保持原槽，离场不污染下一轮', () => {
  const { I, s, b } = bench(); const card = b.cards[0];
  card.emit('pointerdown', pointer(card.x, card.y));
  s.input.emit('pointermove', pointer(400, 435)); // 不执行 update，模拟渲染尚未追上。
  s.input.emit('pointerup', pointer(400, 435));
  assert.equal(I.drag.busy, true); b.run(); assert.equal(s.coach.misses, 0);
  s.advance(300); assert.equal(card.slot, 'material');
  card.emit('pointerdown', pointer(card.x, card.y));
  s.input.emit('pointermove', pointer(640, 435)); s.input.emit('pointerup', pointer(640, 435));
  s.advance(500); assert.equal(card.slot, 'material'); assert.equal(card.x, 400);
  assert.equal(b.model.material, 'photo-cat'); assert.equal(b.model.tool, null);
  card.emit('pointerdown', pointer(card.x, card.y)); s.input.emit('pointermove', pointer(400, 435 + 20));
  s.input.emit('pointerup', pointer(400, 435));
  s.events.emit('shutdown'); I.state = 'TRANSITION'; s.advance(1000);
  assert.equal(s.bench, null); assert.equal(I.drag.busy, false); assert.equal(I.drag.just, false);
  assert.equal(I.drag.live.length, 0); assert.equal(s.input.listenerCount('pointermove'), 0);
});

test('演出、演示和结算等待中离场取消回调，不保存迟到的作品', () => {
  for (const kind of ['run', 'demo', 'complete']) {
    const { I, s, b } = bench(); s.fill(1, 'clear');
    if (kind === 'demo') b.demo(); else b.run();
    if (kind === 'complete') s.advance(1350);
    s._left = true; I.state = 'TRANSITION'; s.events.emit('shutdown'); s.advance(10000);
    assert.equal(s.won, false); assert.equal(I.store.snapshot().works.length, 0);
    assert.equal(s.api.onRun, null);
  }
});

test('巡检走实际做偏、演示和结算流程，始终不访问存档', () => {
  const { I, s, b, saved } = bench('?debug=1&qa=tour');
  s.scene = { start() {} }; // 依次推进巡检的索引，场景各自重新创建。
  I.qa.ready(s); s.advance(2500); I.qa.ready(s); s.advance(2500);
  I.qa.ready(s); s.advance(2400); assert.equal(b.model.result, 'tilted-cat'); s.advance(2600);
  I.qa.ready(s); s.advance(6500); assert.equal(b.model.phase, 'edit'); assert.equal(s.won, false); s.advance(500);
  I.qa.ready(s); s.advance(3000); assert.equal(s.won, true); assert.ok(s.resultCard);
  assert.equal(saved.size, 0); assert.equal(s.input.enabled, false);
});

test('全部新文案有分类长度断言和字体清单；交互区尺寸和间距符合触控基线', () => {
  const { I, s, b } = bench();
  const copy = new Set(fs.readFileSync(path.join(root, 'docs/v4-copy.txt'), 'utf8').trim().split('\n'));
  for (const [table, max] of [[I.BENCH_COPY, 20], [I.BENCH_BUBBLES, 12]]) {
    for (const line of Object.values(table)) { assert.ok(I.chars(line) <= max, line); assert.ok(copy.has(line), line); }
  }
  const targets = [...b.cards, ...Object.values(b.slots), ...Object.values(b.commands), b.runButton];
  for (const o of targets) {
    assert.ok(o.width >= 64 && o.height >= 64);
    assert.ok(o.x - o.width / 2 >= 24 && o.x + o.width / 2 <= 1256);
    assert.ok(o.y - o.height / 2 >= 40 && o.y + o.height / 2 <= 760);
  }
  for (let i = 1; i < b.cards.length; i++) assert.ok(b.cards[i].x - b.cards[i - 1].x - 144 >= 12);
  assert.ok(texts(s).every(o => !/输入输出|变量|函数|Agent|Harness|API|Key|Windows/.test(o.text)));
});

test('两档结算只看提示：自行改对仍两星，主动/连错/闲置/演示提示后一星', () => {
  for (const kind of ['none', 'self-correct', 'manual', 'automatic', 'idle', 'demo']) {
    const { I, s, b } = bench('?calm=1');
    if (kind === 'manual') s.coach.useHint();
    if (kind === 'idle') { s.coach.arm(); s.advance(20001); s.coach.update(s.time.now); }
    if (['self-correct', 'automatic', 'demo'].includes(kind)) {
      s.fill();
      const times = { 'self-correct': 1, automatic: 2, demo: 3 }[kind];
      for (let i = 0; i < times; i++) { b.run(); s.advance(2400); }
      if (kind === 'demo') s.advance(5000);
    }
    s.fill(1, 'clear'); s.tap(b.runButton); s.advance(3000);
    const stars = ['none', 'self-correct'].includes(kind) ? 2 : 1;
    assert.equal(I.store.starsOf('bench'), stars, kind);
    assert.equal(s.resultCard.slots.length, 2);
    assert.equal(s.resultCard.slots.filter(o => o._earned).length, stars);
    assert.ok(texts(s).some(o => o.text === '材料·工具·作品 · ' + (stars === 2 ? '没用提示' : '通关')));
  }
});

test('拖放期间不插入提示或改提示计数；PointerEvent 触控/笔与鼠标高度正确', () => {
  for (const [type, lift] of [['mouse', 20], ['touch', 40], ['pen', 40]]) {
    const { I, s, b } = bench('?calm=1');
    const card = b.cards[0];
    const p = { ...pointer(card.x, card.y), event: { pointerType: type } };
    s.coach.arm(); card.emit('pointerdown', p);
    s.input.emit('pointermove', { ...p, worldY: 435, worldX: 400 }); I.drag.update();
    assert.equal(card.y, 435 - lift);
    s.advance(21000); s.coach.update(s.time.now); s.coach.useHint();
    assert.equal(s.coach.hints, 0); assert.equal(s.sayings.length, 0);
    s.input.emit('pointerup', { ...p, worldY: 435, worldX: 400 }); s.advance(100);
    s.coach.useHint(); assert.equal(s.coach.hints, 1);
  }
});

test('竖屏或回到应用后的等待不算闲置提示，重新计时且退出清理监听', () => {
  const { s } = bench();
  s.coach.arm(); s.advance(60000); s.game.events.emit('resume'); s.coach.update(s.time.now);
  assert.equal(s.coach.hints, 0);
  s.advance(20001); s.coach.update(s.time.now); assert.equal(s.coach.hints, 1);
  s.events.emit('shutdown'); assert.equal(s.game.events.listenerCount('resume'), 0);
});
