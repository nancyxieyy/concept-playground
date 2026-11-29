const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { runtime } = require('./polish-runtime.cjs');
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


module.exports = { bench, pointer };
