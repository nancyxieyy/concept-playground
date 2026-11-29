/* 魔法台学徒：节点坐标以工坊 1280×800 底图为准。 */
(function () {
  'use strict';
  var Island = window.Island;
  Island.IMPL = Island.IMPL || {};
  Island.COPY = {
    workshop: 'Lucky 工坊', coming: '即将到来', enter: '出发',
    back: '回工坊', replay: '再玩一次', beans: '星豆',
    bench: '材料·工具·作品', intro: '先来这边', wrong: '放错地方啦', retry: '换你来做',
    task: '放进材料，选个工具', hint: '看这里',
    passed: '通关', usedHint: '用过提示', usedDemo: '用过演示', rotate: '请横过来', noScript: '请开启脚本后再玩'
  };
  Island.LEVELS = [
    { id: 'materials', name: '整理材料', map: { x: 237, y: 628 }, available: false },
    { id: 'instructions', name: '指挥 Lucky', map: { x: 517, y: 600 }, available: false },
    {
      id: 'bench', name: '材料·工具·作品', map: { x: 805, y: 553 }, available: true,
      placeholder: false, maxStars: 2, bg: 'bg-bench', tasks: [Island.COPY.task],
      concept: { name: '材料·工具·作品', line: '把话说清楚，作品更合心意' },
      bubbles: {}, hints: {},
      tuning: { magnet: 64 }
    },
    { id: 'works', name: '我的作品', map: { x: 1058, y: 397 }, available: false }
  ];
  Island.LEVELS.forEach(function (level) {
    // 挑战暂不呈现；以后填入挑战 id，并在结算卡挂点接入。
    if (level.challenge == null) level.challenge = null;
    level.tasks = level.tasks || [];
    level.bubbles = level.bubbles || {};
    level.hints = level.hints || {};
    Island.assertCopy(level.id + '.name', level.name, 20);
    level.tasks.forEach(function (text, i) { Island.assertCopy(level.id + '.task' + i, text, 15); });
    if (level.concept) {
      Island.assertCopy(level.id + '.concept', level.concept.line, 20);
      [Island.COPY.passed, Island.COPY.usedHint, Island.COPY.usedDemo].forEach(function (label) {
        Island.assertCopy(level.id + '.result', level.name + ' · ' + label, 20);
      });
    }
    Object.keys(level.bubbles).forEach(function (k) { Island.assertCopy(level.id + '.bubble.' + k, level.bubbles[k], 12); });
    Object.keys(level.hints).forEach(function (k) { Island.assertCopy(level.id + '.hint.' + k, level.hints[k], 12); });
  });
  Object.keys(Island.COPY).forEach(function (key) {
    Island.assertCopy('common.' + key, Island.COPY[key], key === 'task' ? 15 : key === 'hint' ? 12 : 20);
  });
  Island.levelIndex = function (id) {
    return Island.LEVELS.findIndex(function (level) { return level.id === id; });
  };
})();
