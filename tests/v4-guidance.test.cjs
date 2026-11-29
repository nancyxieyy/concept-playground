const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { runtime, texts, root } = require('./helpers/polish-runtime.cjs');
const { bench } = require('./helpers/bench-runtime.cjs');

test('可注入时钟：19.9 秒不提示，20 秒首次，之后每 20 秒；仅 alpha 无黄圈', () => {
  const { I, s } = bench(); let now = 0, blinks = 0, rings = 0;
  const c = I.coach.attach(s, {}, () => now);
  c.setStep({ id: 'material', goal: s.bench.slots.material }); c.arm();
  I.fx.blink = () => blinks++; I.fx.halo = () => rings++;
  for (const [time, count] of [[19900, 0], [20000, 1], [39900, 1], [40000, 2], [59900, 2], [60000, 3]]) {
    now = time; c.update(); assert.equal(blinks, count); assert.equal(c.hints, count);
  }
  assert.equal(rings, 0); assert.equal(c.tier, 1);
  assert.ok(s.sayings.every(v => v.line === '看这里'));
  now = 70000; c.touch(); now = 89900; c.update(); assert.equal(blinks, 3);
  now = 90000; c.update(); assert.equal(blinks, 4);
});

test('空白点击、移动、松手和键盘都重置计时，离场撤销监听', () => {
  const { I, s } = bench(); s.input.keyboard = new EventEmitter();
  const c = I.coach.attach(s, {}); c.goal = s.bench.slots.material; c.arm();
  for (const event of ['pointerdown', 'pointermove', 'pointerup', 'keydown']) {
    s.advance(19900);
    (event === 'keydown' ? s.input.keyboard : s.input).emit(event);
    s.advance(100); c.update(); assert.equal(c.hints, 0);
  }
  s.events.emit('shutdown');
  for (const event of ['pointerdown', 'pointermove', 'pointerup']) assert.equal(s.input.listenerCount(event), 0);
  assert.equal(s.input.keyboard.listenerCount('keydown'), 0);
});

test('四个目标独立计错和计时；选错槽的黄圈指向当前目标', () => {
  const { s, b, I } = bench(); const targets = [];
  I.fx.halo = (_, target) => targets.push(target);
  assert.equal(s.coach.goal, b.slots.material);
  b.put(b.cards[0], 'tool'); s.advance(400);
  b.put(b.cards[0], 'tool'); s.advance(400);
  assert.equal(s.coach.tier, 2); assert.equal(s.coach.streak, 2);
  assert.equal(targets.at(-1), b.slots.material);
  assert.equal(s.sayings.at(-1).line, '放错地方啦');
  b.put(b.cards[0], 'material');
  assert.equal(s.coach.goal, b.slots.tool); assert.equal(s.coach.streak, 0); assert.equal(s.coach.tier, 0);
  b.put(b.cards[1], 'tool'); assert.equal(s.coach.goal, b.commands.clear);
  b.choose('clear'); assert.equal(s.coach.goal, b.runButton);
  for (const id of ['material', 'tool', 'instruction', 'run']) assert.ok(I.BENCH_COPY[id + 'Step']);
});

test('灯泡反复点击只到档2；三次错才演示；演示重做再错不会立即重演', () => {
  const { I, s, b } = bench();
  for (let i = 0; i < 5; i++) s.coach.useHint();
  assert.equal(s.coach.tier, 2); assert.equal(s.coach.demos, 0); assert.equal(b.model.phase, 'edit');
  for (let i = 1; i <= 3; i++) {
    b.put(b.cards[0], 'tool'); s.advance(400);
    assert.equal(s.coach.demos, i === 3 ? 1 : 0);
  }
  assert.equal(s.coach.tier, 3); assert.equal(s.input.enabled, false);
  b.put(b.cards[0], 'material'); b.choose('clear'); b.run();
  assert.equal(b.model.material, null); assert.equal(b.model.instruction, null);
  s.advance(4500);
  assert.equal(s.input.enabled, true); assert.equal(s.locked, false);
  assert.equal(s.sayings.at(-1).line, '换你来做');
  assert.equal(I.store.isCleared('bench'), false); assert.equal(I.store.snapshot().works.length, 0);
  for (let i = 1; i <= 2; i++) {
    b.put(b.cards[0], 'tool'); s.advance(400);
    assert.equal(s.coach.demos, 1); assert.equal(b.model.phase, 'edit');
  }
  b.put(b.cards[0], 'tool'); s.advance(400); assert.equal(s.coach.demos, 2);
  s.advance(4500);
  // 单独按开始、只放材料/工具都不能通关。
  b.run(); assert.equal(s.won, false);
  b.put(b.cards[0], 'material'); b.put(b.cards[1], 'tool'); b.run(); assert.equal(s.won, false);
  b.choose('clear'); b.run(); s.advance(3000);
  assert.equal(s.won, true); assert.equal(I.store.snapshot().works.length, 1);
  assert.ok(texts(s).some(o => o.text === '材料·工具·作品 · 用过演示'));
});

test('做偏转向指令/工具目标，重复选择同一个错误答案不能抹掉连错', () => {
  for (const [tool, instruction, target] of [[1, 'vague', 'instruction'], [2, 'clear', 'tool']]) {
    const { s, b } = bench(); s.fill(tool, instruction);
    b.run(); s.advance(2400);
    assert.equal(s.coach.goalId, target); assert.equal(s.coach.streak, 1);
    b.choose(instruction); b.run(); s.advance(2400);
    assert.equal(s.coach.streak, 2); assert.equal(s.coach.tier, 2);
    assert.equal(s.sayings.at(-1).line, '你想要哪一种？');
    b.choose(instruction); b.run(); s.advance(2400); assert.equal(s.coach.demos, 1);
  }
});

test('真实黄圈补间恰好三次，轻提示只改变 alpha，减少动效不缩放', () => {
  const { I, scene, load } = runtime(''); load('fx.js');
  const s = scene(); s.sys.settings = { status: 5 };
  const target = s.add.container(400, 435); target.getBounds = () => ({ centerX: 400, centerY: 435, width: 176, height: 150 });
  const tweens = []; s.tweens.add = spec => { tweens.push(spec); };
  const ring = I.fx.halo(s, target);
  assert.equal(ring.key, 'ui-halo-yellow');
  assert.equal(tweens[0].repeat, 2); assert.equal(tweens[0].yoyo, true);
  assert.equal(tweens[0].duration * 2 * 3, 1200);
  I.fx.blink(s, target); assert.equal(tweens[1].alpha, 0.4);
  assert.equal(tweens[1].scaleX, undefined); assert.equal(tweens[1].scaleY, undefined);
});

test('P0 文案全量断言、屏幕组合、禁词与字体字符并集', () => {
  const r = runtime(''); const { I, context, load } = r; const checked = [], failures = [];
  context.console = { error: message => failures.push(message) };
  const original = I.assertCopy;
  I.assertCopy = (label, text, max) => { checked.push({ label, text, max }); return original(label, text, max); };
  load('levels/levels.js'); load('levels/l3_bench.js');
  assert.deepEqual(failures, []); assert.ok(checked.filter(v => v.label === 'bench.screen').length > 100);
  const copy = fs.readFileSync(path.join(root, 'docs/v4-copy.txt'), 'utf8');
  const lines = new Set(copy.trim().split('\n'));
  const visible = [...Object.values(I.COPY), ...Object.values(I.BENCH_COPY), ...Object.values(I.BENCH_BUBBLES), ...I.LEVELS.map(l => l.name)];
  for (const text of visible) {
    assert.ok(lines.has(text), text); assert.ok(checked.some(v => v.text === text), text);
    assert.doesNotMatch(text, /练习版|真正的魔法台在下一课|没用提示|[✗✘❌×]/);
  }
  for (const text of Object.values(I.BENCH_BUBBLES).concat([I.COPY.intro, I.COPY.retry])) assert.ok(Array.from(text).length <= 12);
  const subset = fs.readFileSync(path.join(root, 'assets/ui-v1/fonts/subset-chars.txt'), 'utf8');
  assert.deepEqual(new Set(subset.replace(/[\r\n]/g, '')), new Set(copy.replace(/[\r\n]/g, '')));
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /<title>Lucky 工坊<\/title>/);
  const app = JSON.parse(fs.readFileSync(path.join(root, 'app/src-tauri/tauri.conf.json'), 'utf8'));
  assert.equal(app.app.windows[0].title, 'Lucky 工坊');
});

test('P0 实际错误态不绘制叉或红色错误图标；入口代码无后置说明', () => {
  const { s, b } = bench();
  b.put(b.cards[0], 'tool'); s.advance(400); b.put(b.cards[0], 'tool'); s.advance(400);
  for (const obj of s.all) {
    assert.doesNotMatch(obj.key || '', /cross|error|wrong|red|close/i);
    assert.doesNotMatch(obj.text || '', /[✗✘❌×]/);
  }
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const files = [...html.matchAll(/src="(src\/[^\"]+)"/g)].map(m => m[1]).filter(f => f !== 'src/pack.js');
  for (const file of files) assert.doesNotMatch(fs.readFileSync(path.join(root, file), 'utf8'), /练习版|真正的魔法台在下一课/);
});

test('仓库文字文件及任务包的节点②命名一致', () => {
  // 不把被禁的旧名字原样写进测试自身。
  const oldName = ['支使', 'Lucky'].join(' ');
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['.git', 'node_modules', 'target', 'vendor', 'www'].includes(entry.name)) continue;
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (/\.(md|txt|js|cjs|mjs|html|json|toml)$/.test(entry.name) && entry.name !== 'pack.js') {
        assert.ok(!fs.readFileSync(file, 'utf8').includes(oldName), path.relative(root, file));
      }
    }
  }
  walk(root);
});

test('真实拖错松手计错，普通/减少动效都等拖动收尾后反馈', () => {
  for (const calm of [false, true]) {
    const { I, s, b } = bench(calm ? '?calm=1' : '');
    const card = b.cards[0];
    for (let i = 1; i <= 3; i++) {
      const p = { id: 1, worldX: card.x, worldY: card.y, wasTouch: true };
      card.emit('pointerdown', p);
      s.input.emit('pointermove', { ...p, worldX: 640, worldY: 435 }); I.drag.update();
      s.input.emit('pointerup', { ...p, worldX: 640, worldY: 435 });
      s.advance(20); assert.equal(s.coach.misses, i - 1);
      s.advance(450); assert.equal(s.coach.misses, i);
    }
    assert.equal(s.coach.demos, 1); assert.equal(b.model.phase, 'demo');
  }
});
