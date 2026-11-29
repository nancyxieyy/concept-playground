const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { runtime, texts, root } = require('./helpers/polish-runtime.cjs');
const plain = v => JSON.parse(JSON.stringify(v));
const KEY = 'apprentice:v1';
const work = () => ({ schema: 'lucky-work/v0', id: 'work:cat:1', lesson: 'concept-playground-l1',
  createdAt: '2026-11-29T01:00:00+08:00', title: '小猫相框', commissionId: 'cat-frame',
  slots: { material: 'photo-cat', tool: 'frame', output: 'framed-cat' }, instruction: ['clear'],
  preview: { type: 'asset', assetId: 'prop-frame' } });
function storage(raw, failure, search = '') {
  const r = runtime(search);
  const values = new Map([['island2:v1', '{old:untouched}']]);
  if (raw !== undefined) values.set(KEY, raw);
  const calls = [];
  r.context.localStorage = Object.fromEntries(['getItem', 'setItem', 'removeItem'].map(method => [method, (key, value) => {
    calls.push([method, key]);
    if (failure === method) throw Error('unavailable');
    if (method === 'getItem') return values.get(key);
    if (method === 'setItem') values.set(key, value);
    if (method === 'removeItem') values.delete(key);
  }]));
  r.load('store.js');
  return { ...r, values, calls };
}

test('冷启动、修改、重置仅访问新键；四节点与 debug 解锁不开放未制作内容', () => {
  for (const search of ['', '?unlock=all', '?reset=1']) {
    const r = storage(undefined, null, search);
    assert.ok(r.values.has(KEY));
    assert.deepEqual(r.I.LEVELS.map((cfg, i) => r.I.store.isUnlocked(i)).join(','), 'false,false,true,false');
    assert.equal(r.I.store.clearLevel('works', 3), false);
    r.I.store.clearLevel('bench', 3);
    assert.equal(r.I.store.isUnlocked(3), false);
    r.I.store.setMuted(true); r.I.store.markIntro(); r.I.store.reset();
    assert.equal(r.values.get('island2:v1'), '{old:untouched}');
    assert.ok(r.calls.every(([, key]) => key === KEY));
    assert.deepEqual(plain(r.I.store.snapshot()), { version: 1, progress: { levels: {}, muted: false, seenIntro: false }, works: [] });
  }
});

test('坏 JSON、错误字段、异常数值逐项修复；快照不泄漏可变引用', () => {
  for (const raw of ['{bad', 'null', '[]', 'false', '{}', '{"version":1,"progress":[],"works":{}}']) {
    const r = storage(raw);
    assert.equal(r.I.store.totalStars(), 0);
    assert.equal(r.I.store.isUnlocked(2), true);
    assert.equal(r.I.store.muted(), false);
  }
  const r = storage(JSON.stringify({ version: 1, progress: { muted: 'false', seenIntro: [], levels: {
    bench: { cleared: true, stars: 999, miss: -10, hint: '2' }, materials: { cleared: 'true', stars: 3 }, stranger: { cleared: true, stars: 3 }
  } }, works: [null, {}, work(), work()] }));
  assert.equal(r.I.store.totalStars(), 2);
  assert.equal(r.I.store.muted(), false);
  assert.equal(r.I.store.seenIntro(), false);
  const snapshot = r.I.store.snapshot();
  assert.equal(snapshot.works.length, 1);
  assert.deepEqual(plain(snapshot.progress.levels.bench), { cleared: true, stars: 2, miss: 0, hint: 0 });
  snapshot.progress.levels.bench.stars = 100;
  snapshot.works[0].title = 'changed';
  assert.equal(r.I.store.totalStars(), 2);
  assert.equal(r.I.store.snapshot().works[0].title, '小猫相框');
});

test('存储读取/写入异常仍可玩；作品与进度同次落盘并支持刷新', () => {
  for (const failure of ['getItem', 'setItem']) {
    const r = storage(undefined, failure);
    assert.equal(r.I.store.clearLevel('bench', 2, 1, 0, work()), true);
    assert.equal(r.I.store.isCleared('bench'), true);
    assert.equal(r.I.store.snapshot().works.length, 1);
    if (failure === 'setItem') assert.equal(r.I.store.persistence().lastWriteOK, false);
  }
  const r = storage(); r.calls.length = 0;
  r.I.store.clearLevel('bench', 2, 1, 0, work());
  assert.deepEqual(r.calls, [['setItem', KEY]]);
  r.load('store.js');
  assert.equal(r.I.store.starsOf('bench'), 2);
  assert.deepEqual(plain(r.I.store.snapshot().works), [work()]);
  r.I.store.clearLevel('bench', 1, 4, 2, work());
  assert.equal(r.I.store.starsOf('bench'), 2);
  assert.equal(r.I.store.snapshot().works.length, 1);
});

test('未知版本保留原数据且禁止降级写入；显式 reset 后可重建', () => {
  for (const raw of [JSON.stringify({ version: 2 }), JSON.stringify({ version: 1, works: [{ ...work(), schema: 'lucky-work/v1' }] })]) {
    const r = storage(raw);
    r.I.store.clearLevel('bench', 2); r.I.store.setMuted(true);
    assert.equal(r.values.get(KEY), raw);
    assert.equal(r.I.store.persistence().writableVersion, false);
    r.I.store.reset();
    assert.equal(JSON.parse(r.values.get(KEY)).version, 1);
  }
});

test('作品数据无效不误记通关；限制预览大小；巡检不读写任何存档', () => {
  for (const bad of [{ ...work(), instruction: [] }, { ...work(), slots: [] }, { ...work(), createdAt: 'yesterday' },
    { ...work(), preview: { type: 'data-url', dataUrl: 'data:image/png;base64,' + 'A'.repeat(256 * 1024) } }]) {
    const r = storage();
    assert.equal(r.I.store.clearLevel('bench', 3, 0, 0, bad), false);
    assert.equal(r.I.store.isCleared('bench'), false);
  }
  const r = storage(undefined, null, '?debug=1&qa=tour&reset=1');
  r.I.store.clearLevel('bench', 3, 0, 0, work()); r.I.store.reset();
  assert.deepEqual(r.calls, []);
});

function scenes(calm) {
  const r = runtime(calm ? '?calm=1' : '');
  r.load('scenes/MapScene.js'); r.load('scenes/LevelScene.js'); r.load('coach.js');
  const I = r.I;
  const rect = { left: 0, right: 1280, top: 0, bottom: 800, centerX: 640, centerY: 400 };
  I.layout = { visibleRect: () => rect, watch: (s, fn) => fn.call(s, rect), background: (s, key) => { s.background = key; } };
  I.fx.placeCam = (cam, x, y, zoom) => Object.assign(cam, { x, y, zoom });
  I.fx.glide = (s, zoom, x, y) => I.fx.placeCam(s.cameras.main, x, y, zoom);
  I.fx.confetti = () => {};
  I.Lucky = class { constructor(s, x, y) { this.root = s.add.container(x, y); } entrance() {} hop() {} setLook() {} happy() {} say() {} };
  I.clearWatch = () => { I.watch = null; };
  I.armWatch = (ms, fn) => { I.watch = fn; };
  function make(Class, data = {}) {
    const s = Object.assign(new Class(), r.scene());
    s.cameras = { main: {} };
    s.scene = { start(name, data) { s.next = { name, data }; }, restart() {} };
    s.init(data); s.create(); return s;
  }
  return { ...r, make };
}

test('地图与③正常/减少动效往返；返回与 Esc 可用；未操作不记通关', () => {
  for (const calm of [false, true]) {
    const { I, make } = scenes(calm);
    const map = make(I.MapScene);
    assert.equal(map.background, 'bg-workshop');
    assert.equal(map.nodes.filter(n => n.unlocked).length, 1);
    assert.equal(map.nodes.filter(n => n.status).length, 3);
    map.enterLevel(map.nodes[0]); assert.equal(map.next, undefined);
    map.enterLevel(map.nodes[2]); map.flush();
    assert.equal(map.next.name, 'Level'); assert.equal(map.next.data.id, 'bench');
    map.events.emit('shutdown');
    const level = make(I.LevelScene, map.next.data); level.flush();
    assert.equal(I.state, 'PLAY'); assert.equal(level.input.enabled, true);
    assert.equal(level.background, 'bg-bench');
    assert.ok(texts(level).some(o => o.text === I.COPY.task));
    assert.equal(level.hintBtn.visible, true);
    assert.equal(level.won, false);
    assert.equal(I.store.isCleared('bench'), false); assert.equal(I.store.snapshot().works.length, 0);
    if (calm) I.onEscape(); else { level.home.emit('pointerdown'); level.home.emit('pointerup', { worldX: 56, worldY: 52 }); }
    assert.equal(level.next.name, 'Map'); assert.equal(level.next.data.justCleared, null);
    level.events.emit('shutdown');
    const returned = make(I.MapScene, level.next.data); returned.flush();
    assert.equal(I.state, 'IDLE'); assert.equal(returned.input.enabled, true);
    assert.equal(returned.cameras.main.zoom, 1);
    assert.equal(returned.nodes[3].unlocked, false);
    returned.enterLevel(returned.nodes[2]); returned.flush(); assert.equal(returned.next.name, 'Level');
  }
});

test('转场兜底恢复可操作状态；非法关卡直达退回地图', () => {
  const { I, make } = scenes(false);
  const map = make(I.MapScene, { from: 'bench' });
  assert.equal(I.state, 'TRANSITION'); I.watch();
  assert.equal(I.state, 'IDLE'); assert.equal(map.input.enabled, true);
  const level = make(I.LevelScene, { id: 'bench' });
  I.watch(); assert.equal(I.state, 'PLAY'); assert.equal(level.input.enabled, true);
  for (const id of ['materials', 'instructions', 'works', 'door', 'unknown']) {
    const locked = make(I.LevelScene, { id }); assert.equal(locked.next.name, 'Map');
  }
});

test('玩法完成先落盘再演出；结算挑战挂点隐藏', () => {
  const { I, make, context } = scenes(true);
  const level = make(I.LevelScene, { id: 'bench' }); level.flush();
  level.cfg.placeholder = false;
  const order = [];
  context.localStorage.setItem = (_, value) => { order.push('save'); assert.equal(JSON.parse(value).works.length, 1); };
  I.sfx.play = sound => { if (sound === 'win') order.push('win'); };
  level.win(work()); assert.deepEqual(order, ['save', 'win']);
  const card = I.ui.concept(level, level.cfg, 2, () => {}, () => {});
  assert.equal(card.challengeSlot.visible, false);
  assert.equal(level.cfg.challenge, null);
});

test('新素材离线包与源文件一致，入口不再加载旧关，文案清单覆盖当前内容', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /l1_door|l2_files|l3_robot|l4_turtle/);
  const src = fs.readFileSync(path.join(root, 'src/pack.js'), 'utf8');
  const pack = JSON.parse(src.slice(src.indexOf('Island.PACK = ') + 14).trim().replace(/;$/, ''));
  for (const [key, file] of Object.entries({ 'bg-workshop': 'bg/map-workshop-1280x800.jpg', 'bg-bench': 'bg/l-bench-1280x800.jpg', 'prop-frame': 'props/frame.png', 'prop-brush': 'props/brush.png', 'prop-scissors': 'props/scissors.png', 'prop-wand': 'props/wand.png' })) {
    assert.deepEqual(Buffer.from(pack[key].split(',')[1], 'base64'), fs.readFileSync(path.join(root, 'assets/ui-v1', file)));
  }
  const { I } = runtime();
  const copy = new Set(fs.readFileSync(path.join(root, 'docs/v4-copy.txt'), 'utf8').trim().split('\n'));
  for (const line of [...Object.values(I.COPY), ...I.LEVELS.map(l => l.name), ...I.LEVELS.flatMap(l => l.tasks)]) assert.ok(copy.has(line), line);
});

test('结算按钮回地图、刷新完成标记、重玩去重与历史最佳增量奖励', () => {
  for (const calm of [false, true]) {
    const { I, make, load } = scenes(calm);
    for (const [hints, stars, gained] of [[1, 1, 1], [0, 2, 1], [1, 1, 0], [0, 2, 0]]) {
      const level = make(I.LevelScene, { id: 'bench' }); level.flush();
      level.coach.hints = hints;
      level.win(work()); level.win(work()); // 重复完成通知不能重复记奖。
      level.flush(2000);
      assert.equal(level.earnedStars, gained);
      assert.equal(level.resultCard.slots.filter(s => s._earned).length, stars);
      assert.equal(level.resultCard.challengeSlot.visible, false);
      assert.ok(texts(level).some(o => o.text === '+' + gained + ' 星豆'));
      assert.equal(level.counter.list.find(o => o.type === 'text').text, String(I.store.totalStars()));
      const button = level.resultCard.next;
      button.emit('pointerdown'); button.emit('pointerup', { worldX: 800, worldY: 626 });
      assert.equal(level.next.name, 'Map'); assert.equal(level.next.data.justCleared, 'bench');
      level.events.emit('shutdown');
      load('store.js');
      const map = make(I.MapScene, level.next.data); map.flush();
      assert.equal(map.nodes[2].cleared, true); assert.equal(map.nodes[2].mark.visible, true);
      assert.equal(map.nodes[2].stars.length, 2);
      assert.equal(map.nodes[2].face.key, 'ui-node-done');
      assert.equal(map.nodes.filter(n => n.unlocked).length, 1);
      assert.equal(I.store.snapshot().works.length, 1);
      map.events.emit('shutdown');
    }
    const replay = make(I.LevelScene, { id: 'bench' }); replay.flush();
    replay.win(work()); replay.flush(2000);
    let restarted;
    replay.scene.restart = data => { restarted = data; };
    replay.resultCard.again.emit('pointerdown');
    replay.resultCard.again.emit('pointerup', { worldX: 550, worldY: 626 });
    assert.equal(restarted.id, 'bench');
    replay.events.emit('shutdown');
    const fresh = make(I.LevelScene, restarted); fresh.flush();
    assert.equal(fresh.won, false); assert.equal(fresh.bench.model.material, null);
    assert.equal(fresh.coach.hints, 0); assert.equal(I.store.starsOf('bench'), 2);
  }
});

test('五种比例下真实地图/台面/结算 HUD 和按钮均在画布内，resize 监听随离场清理', () => {
  const { I, make, context, load } = scenes(true);
  const background = I.layout.background;
  load('layout.js'); I.layout.background = background;
  const sizes = [[1200, 900], [1232, 800], [1280, 800], [1440, 810], [1440, 720]];
  function inside(obj, width, height, offset = { x: 0, y: 0 }) {
    const fit = Math.min(width / 1280, height / 800);
    const left = (width - 1280 * fit) / 2, top = (height - 800 * fit) / 2;
    const x = obj.x + offset.x, y = obj.y + offset.y;
    assert.ok(left + (x - obj.width * obj.originX) * fit >= -0.01);
    assert.ok(left + (x + obj.width * (1 - obj.originX)) * fit <= width + 0.01);
    assert.ok(top + (y - obj.height * obj.originY) * fit >= -0.01);
    assert.ok(top + (y + obj.height * (1 - obj.originY)) * fit <= height + 0.01);
  }
  for (const Class of [I.MapScene, I.LevelScene]) {
    context.window.innerWidth = 1280; context.window.innerHeight = 800;
    const scene = make(Class, { id: 'bench' }); scene.flush();
    for (const [width, height] of sizes) {
      context.window.innerWidth = width; context.window.innerHeight = height;
      const fit = Math.min(width / 1280, height / 800);
      const left = (width - 1280 * fit) / 2, top = (height - 800 * fit) / 2;
      scene.game.canvas.getBoundingClientRect = () => ({ left, top, right: left + 1280 * fit, bottom: top + 800 * fit, width: 1280 * fit, height: 800 * fit });
      scene.game.canvas.parentElement.getBoundingClientRect = () => ({ left: 0, top: 0, right: width, bottom: height });
      scene.scale.emit('resize');
      for (const object of [scene.home, scene.task, scene.beads, scene.hintBtn, scene.mute, scene.counter].filter(Boolean)) inside(object, width, height);
      if (scene.card) {
        for (const object of scene.card.list.filter(o => o.type === 'text' || o.input)) inside(object, width, height, scene.card);
      }
      if (scene.bench) {
        for (const object of [...scene.bench.cards, ...Object.values(scene.bench.slots), ...Object.values(scene.bench.commands), scene.bench.runButton]) inside(object, width, height);
      }
    }
    if (scene.bench) {
      scene.win(work()); scene.flush(2000);
      for (const [width, height] of sizes) {
        for (const object of [scene.resultCard.again, scene.resultCard.next]) {
          assert.ok(object.width >= 64 && object.height >= 64);
          inside(object, width, height, scene.resultCard.root);
        }
      }
    }
    scene.events.emit('shutdown'); assert.equal(scene.scale.listenerCount('resize'), 0);
  }
});

test('当前文案、结算两档与节点改名完整进入清单，素材同步保留 pack', () => {
  const { I, make } = scenes(true);
  const copy = new Set(fs.readFileSync(path.join(root, 'docs/v4-copy.txt'), 'utf8').trim().split('\n'));
  assert.equal(I.LEVELS[1].name, '指挥 Lucky');
  for (const hints of [0, 1]) {
    const scene = make(I.LevelScene, { id: 'bench' }); scene.flush();
    scene.coach.hints = hints; scene.win(work()); scene.flush(2000);
    for (const obj of texts(scene)) {
      if (/^[\d+/]+$/.test(obj.text)) continue;
      assert.ok(copy.has(obj.text), obj.text);
      assert.equal(I.assertCopy('p0-visible', obj.text, 20), true);
    }
  }
  const sync = fs.readFileSync(path.join(root, 'app/scripts/sync-www.mjs'), 'utf8');
  assert.match(sync, /new Set\(\['index.html', 'src'/);
  assert.match(sync, /await cp\(resolve\(root, file\), resolve\(dest, file\), \{ recursive: true \}\)/);
  const boot = fs.readFileSync(path.join(root, 'src/scenes/Boot.js'), 'utf8');
  assert.match(boot, /Island.PACK/);
});

test('首次入场走到③后挥手、两秒后出关卡卡，刷新/返回不重播', () => {
  for (const calm of [false, true]) {
    const { I, make, load } = scenes(calm); const movements = [];
    const tween = I.fx.tween;
    I.fx.tween = (scene, obj, props, options = {}) => {
      if (options.dur === I.GUIDANCE.introWalkMs) {
        movements.push({ scene, obj, props, options, start: { x: obj.x, y: obj.y } }); return;
      }
      return tween(scene, obj, props, options);
    };
    I.Lucky.prototype.say = function (text) { this.speech = text; };
    I.Lucky.prototype.setLook = function (look) { this.look = look; };
    const map = make(I.MapScene);
    assert.equal(movements.length, 1); assert.equal(map.card, null);
    assert.equal(I.store.seenIntro(), true); assert.equal(map.lucky.look.pose, 'walk');
    const walk = movements[0]; Object.assign(walk.obj, walk.props); walk.options.onComplete();
    assert.equal(map.lucky.look.pose, 'wave'); assert.equal(map.lucky.speech, '先来这边');
    assert.equal(map.lucky.root.x, map.nodes[2].x - 120);
    assert.equal(map.nodes[2].halo.visible, true);
    map.flush(1999); assert.equal(map.card, null);
    map.flush(2000); assert.ok(map.card);
    assert.ok(texts(map).some(o => o.text === '材料·工具·作品'));
    const go = map.card.list.find(o => o.input);
    go.emit('pointerdown'); go.emit('pointerup', { worldX: map.card.x, worldY: map.card.y + 54 });
    map.flush(); assert.equal(map.next.name, 'Level'); map.events.emit('shutdown');
    load('store.js');
    const reloaded = make(I.MapScene); assert.equal(movements.length, 1); assert.ok(reloaded.card);
    reloaded.events.emit('shutdown');
    const returned = make(I.MapScene, { from: 'bench' }); returned.flush();
    assert.equal(movements.length, 1); assert.ok(returned.card);
  }
});

test('入场中直接点击③可进关，不会迟到弹出关卡卡', () => {
  const { I, make } = scenes(false); let completion;
  const tween = I.fx.tween;
  I.fx.tween = (s, obj, props, opt = {}) => {
    if (opt.dur === I.GUIDANCE.introWalkMs) { completion = opt.onComplete; return; }
    return tween(s, obj, props, opt);
  };
  const map = make(I.MapScene), node = map.nodes[2];
  node.emit('pointerdown'); node.emit('pointerup'); completion(); map.flush(3000);
  assert.equal(map.next.name, 'Level'); assert.equal(map.card, null);
  assert.equal(map.introTimer, null);
});

test('入场轨迹在五比例 FIT 的安全区内，关卡卡不盖住③', () => {
  const { I, make } = scenes(false); let motion;
  const tween = I.fx.tween;
  I.fx.tween = (s, obj, props, opt = {}) => {
    if (opt.dur === I.GUIDANCE.introWalkMs) motion = { from: { x: obj.x, y: obj.y }, to: props, done: opt.onComplete };
    else tween(s, obj, props, opt);
  };
  const map = make(I.MapScene);
  const packSource = fs.readFileSync(path.join(root, 'src/pack.js'), 'utf8');
  const pack = JSON.parse(packSource.slice(packSource.indexOf('Island.PACK = ') + 14).trim().replace(/;$/, ''));
  const widths = ['lucky-walk', 'lucky-wave'].map(key => {
    const png = Buffer.from(pack[key].split(',')[1], 'base64'); return 160 * png.readUInt32BE(16) / png.readUInt32BE(20);
  });
  const halfWidth = Math.max(...widths) / 2;
  for (const [w, h] of [[1200, 900], [1232, 800], [1280, 800], [1440, 810], [1440, 720]]) {
    const fit = Math.min(w / 1280, h / 800), left = (w - 1280 * fit) / 2, top = (h - 800 * fit) / 2;
    for (let n = 0; n <= 100; n++) {
      const t = n / 100, x = motion.from.x + (motion.to.x - motion.from.x) * t, y = motion.from.y + (motion.to.y - motion.from.y) * t;
      assert.ok(x - halfWidth >= 24 && x + halfWidth <= 1256);
      assert.ok(y - 160 >= 40 && y + 16 <= 760);
      assert.ok(left + (x - halfWidth) * fit >= 0 && left + (x + halfWidth) * fit <= w);
      assert.ok(top + (y - 160) * fit >= 0 && top + (y + 16) * fit <= h);
    }
  }
  motion.done(); map.flush(2000);
  assert.ok(map.card.y + 194 / 2 < map.nodes[2].y - 60);
});
