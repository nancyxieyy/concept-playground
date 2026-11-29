const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { runtime, visible, texts, root } = require('./helpers/polish-runtime.cjs');

test('胶囊文字至少 20px，标签不旋转，长标签仍有一致内边距', () => {
  const { I, scene } = runtime(); const s = scene();
  for (const kind of ['peach', 'mint', 'cool', 'dim', 'cream', 'file']) {
    const tag = I.ui.tag(s, 0, 0, '我的作品', kind);
    const label = tag.list.find(o => o.type === 'text');
    assert.ok(parseFloat(label.style.fontSize) >= 20);
    assert.equal(tag.angle, 0); assert.equal(label.angle, 0);
    assert.equal(tag.width - label.width, 36);
    tag.setKind('mint', '机器人出门 · 过关');
    assert.equal(tag.width - label.width, 36);
    const surface = tag.list[0].commands.filter(c => c[0] === 'fillRoundedRect')[2];
    assert.equal(surface[5], tag.height / 2);
  }
  const forced = I.ui.label(s, 0, 0, '测试', { font: 8 });
  assert.equal(forced.style.fontSize, '20px');
});

test('面包屑等高、等字号、保持水平，分隔符不压文字', () => {
  const { I, scene } = runtime(); const s = scene();
  const bar = I.ui.breadcrumb(s, 360, 156, ['桌面', '我的作品', '画画']);
  for (let current = 0; current < 3; current++) {
    bar.setIndex(current);
    bar.cells.forEach((c, i) => {
      assert.equal(c.height, 46); assert.equal(c.angle, 0);
      assert.equal(c.list.find(o => o.type === 'text').style.fontSize, '24px');
      if (i) {
        const sep = bar.list.filter(o => o.text === '›')[i - 1];
        assert.equal(sep.style.color, '#8C6950');
        assert.equal(sep.style.fontFamily, 'Arial, sans-serif');
        assert.equal(sep.y, c.y); assert.equal(sep.originY, 0.5);
        assert.equal(sep.x - sep.width / 2 - (bar.cells[i - 1].x + bar.cells[i - 1].width / 2), 12);
        assert.equal(c.x - c.width / 2 - (sep.x + sep.width / 2), 12);
      }
    });
  }
  assert.equal(texts(s).filter(o => o.text === '›').length, 2);
});

test('进度珠等距、数字居中；未开始、当前、完成各有自己的颜色与圈线', () => {
  const { I, scene } = runtime(); const s = scene();
  for (const n of [2, 3]) {
    const track = I.ui.beadTrack(s, n);
    const dots = track.list.slice(1, n + 1);
    const count = track.list.at(-1);
    for (let index = 0; index <= n; index++) {
      track.setIndex(index);
      assert.equal(count.y, 0); assert.equal(count.originY, 0.5);
      assert.ok(Math.abs(track.width - count.x - count.width - 18) < 0.001);
      assert.equal(dots[0].x - 18, 18);
      dots.forEach((d, i) => {
        assert.equal(d.y, 0); if (i) assert.equal(d.x - dots[i - 1].x, 42);
        const ring = d.commands.find(c => c[0] === 'lineStyle');
        if (i < index) assert.deepEqual(ring, ['lineStyle', 3, 0xFFFFFF, 1]);
        else if (i === index) assert.deepEqual(ring, ['lineStyle', 4, 0x6FB7D6, 1]);
        else assert.equal(ring, undefined);
      });
    }
  }
});

test('星豆胶囊和结算奖励共用排版，图标、数字、星豆文字不会叠在一起', () => {
  const { I, scene } = runtime(); const s = scene();
  for (const withLabel of [false, true]) {
    const pill = I.ui.beanPill(s, 0, 0, { label: withLabel });
    for (const count of [0, 12, 999, '+3']) {
      pill.alignRight(1096);
      pill.setCount(count);
      assert.ok(Math.abs(pill.x + pill.width / 2 - 1096) < 0.001);
      const [face, icon, label] = pill.list;
      assert.ok(label.x - (icon.x + icon.displayWidth / 2) >= 10);
      assert.ok(pill.width / 2 - label.x - label.width >= 20 - 0.001);
      assert.equal(label.y, icon.y);
      assert.equal(pill.height, withLabel ? 52 : 64);
      assert.ok(face.commands.some(c => c[0] === 'fillStyle' && c[1] === 0xD9A93E));
    }
  }
});

test('任务牌和气泡不含文件后缀；物品小标签保留；新文案在字体子集中', () => {
  const { I, scene } = runtime(); const s = scene();
  const task = I.ui.taskPlate(s);
  I.LEVELS.forEach(cfg => {
    cfg.tasks.forEach(line => {
      assert.ok(Array.from(line).length <= 15);
      assert.doesNotMatch(line, /\.(png|mp3|txt|html)/i);
      task.setText(line);
      const text = task.list.find(o => o.type === 'text');
      assert.equal(text.text, line); assert.equal(text.x, 0); assert.equal(text.y, 0);
      assert.ok(task.x - task.width / 2 > 320 && task.x + task.width / 2 < 990);
    });
    for (const line of [...Object.values(cfg.hints), ...Object.values(cfg.bubbles), (cfg.concept ? cfg.concept.line : "")]) assert.doesNotMatch(line, /\.(png|mp3|txt|html)/i);
  });
  task.setText('找到小猫.png');
  assert.equal(task.list.find(o => o.type === 'text').text, '找到小猫');
  const bubble = I.ui.bubble(s, '打开故事.txt', true);
  assert.equal(bubble.list.find(o => o.type === 'text').text, '打开故事');
  const tag = I.ui.tag(s, 0, 0, '小猫.png', 'file');
  assert.equal(tag.list.find(o => o.type === 'text').text, '小猫.png');
  const subset = new Set(fs.readFileSync(path.join(root, 'assets/ui-v1/fonts/subset-chars.txt'), 'utf8'));
  const added = Array.from(fs.readFileSync(path.join(root, 'docs/v4-copy.txt'), 'utf8').replace(/\n/g, '')).filter(c => !subset.has(c));
  assert.deepEqual(added, []);
});

test('③ 显示真实三槽、材料与指令，不自动通关', () => {
  const { I, scene } = runtime(); const s = scene();
  I.IMPL.bench.create(s, I.LEVELS[2]);
  assert.ok(texts(s).some(o => o.text === I.BENCH_COPY.materialStep));
  assert.equal(s.bench.cards.length, 4);
  assert.equal(Object.keys(s.bench.slots).length, 3);
  assert.equal(s.won, undefined);
  assert.equal(typeof s.coach.demo, 'function');
});

test('巡检双参数门控；仅 debug 或仅 qa 均不启动；存档不读写、不重置', () => {
  for (const search of ['', '?debug=1', '?qa=tour', '?debug=0&qa=tour']) {
    const { I } = runtime(search); assert.equal(I.QA_TOUR, false); assert.equal(I.qa, undefined);
  }
  const { I, saved, load } = runtime('?debug=1&qa=tour&reset=1');
  saved.set('island2:v1', '{"levels":{"door":{"cleared":true,"stars":2}}}');
  load('store.js');
  assert.equal(I.store.totalStars(), 0);
  const before = [...saved];
  I.store.clearLevel('files', 3); I.store.markIntro(); I.store.setMuted(true); I.store.reset();
  assert.deepEqual([...saved], before);
});

test('巡检每个状态稳定后发布标题，离场撤销定时器', () => {
  const { I, scene, context } = runtime();
  const seen = [];
  for (const screen of I.qa.screens) {
    const s = scene(screen); s.refreshCard = () => {};
    s.scene = { start(name, data) { s.next = { name, data }; } };
    I.qa.ready(s);
    assert.equal(context.document.title, 'qa:pending');
    assert.equal(s.input.enabled, false); assert.equal(s.coach.armed, false);
    const settle = s.timers[0]; assert.equal(settle.delay, screen.settle || 0); settle.fn();
    seen.push(context.document.title);
    assert.equal(context.document.title, 'qa:' + screen.name);
    const hold = s.timers[1]; assert.equal(hold.delay, screen.hold); hold.fn();
    s.events.emit('shutdown'); assert.ok(s.timers.every(t => t.removed));
  }
  assert.deepEqual(seen, ['qa:map', 'qa:map-intro', 'qa:map-card', 'qa:bench-start',
    'qa:bench-idle', 'qa:bench-wrong', 'qa:bench-vague', 'qa:bench-demo', 'qa:bench-retry', 'qa:bench-result']);
});
