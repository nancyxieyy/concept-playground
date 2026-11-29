/* 只访问 apprentice:v1；进度与作品同次写入，失败时保留本轮内存状态。 */
(function () {
  'use strict';
  var Island = window.Island;
  var KEY = 'apprentice:v1';
  var blocked = false;
  var lastWriteOK = true;
  var PREVIEW_LIMIT = 256 * 1024;
  function record(d) { return !!d && typeof d === 'object' && !Array.isArray(d); }
  function clone(d) { return JSON.parse(JSON.stringify(d)); }
  function count(n, max) { return Number.isFinite(n) ? Math.max(0, Math.min(max, Math.floor(n))) : 0; }
  function id(s) { return typeof s === 'string' && /^[a-z0-9][a-z0-9._:-]{0,95}$/i.test(s); }
  function fresh() { return { version: 1, progress: { levels: {}, muted: false, seenIntro: false }, works: [] }; }
  function work(w) {
    if (!record(w) || w.schema !== 'lucky-work/v0' || !id(w.id) || w.lesson !== 'concept-playground-l1') return null;
    if (typeof w.createdAt !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?(?:Z|[+-]\d\d:\d\d)$/.test(w.createdAt) || !Number.isFinite(Date.parse(w.createdAt))) return null;
    if (typeof w.title !== 'string' || !w.title.trim() || Island.chars(w.title) > 20 || !id(w.commissionId)) return null;
    if (!record(w.slots) || !['material', 'tool', 'output'].every(function (k) { return id(w.slots[k]); })) return null;
    if (!Array.isArray(w.instruction) || !w.instruction.length || w.instruction.length > 16 || !w.instruction.every(id)) return null;
    var p = w.preview;
    if (!record(p)) return null;
    if (p.type === 'asset' && id(p.assetId)) p = { type: 'asset', assetId: p.assetId };
    else if (p.type === 'data-url' && typeof p.dataUrl === 'string' && p.dataUrl.length <= PREVIEW_LIMIT && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(p.dataUrl)) p = { type: 'data-url', dataUrl: p.dataUrl };
    else return null;
    return { schema: w.schema, id: w.id, lesson: w.lesson, createdAt: w.createdAt, title: w.title,
      commissionId: w.commissionId, slots: { material: w.slots.material, tool: w.slots.tool, output: w.slots.output },
      instruction: w.instruction.slice(), preview: p };
  }
  function normalize(d) {
    var out = fresh();
    if (!record(d)) return out;
    if (d.version == null) return out;
    if (d.version !== 1) { blocked = true; return out; }
    var p = record(d.progress) ? d.progress : {};
    out.progress.muted = p.muted === true;
    out.progress.seenIntro = p.seenIntro === true;
    var levels = record(p.levels) ? p.levels : {};
    (Island.LEVELS || []).forEach(function (cfg) {
      var v = levels[cfg.id];
      if (!record(v) || v.cleared !== true) return;
      out.progress.levels[cfg.id] = { cleared: true, stars: Math.max(1, count(v.stars, cfg.maxStars || 3)), miss: count(v.miss, 999999), hint: count(v.hint, 999999) };
    });
    var seen = new Set();
    if (Array.isArray(d.works)) d.works.forEach(function (v) {
      // 未知作品版本不降级覆盖，仍允许本轮玩。
      if (record(v) && typeof v.schema === 'string' && v.schema !== 'lucky-work/v0') blocked = true;
      var clean = work(v);
      if (clean && !seen.has(clean.id)) { seen.add(clean.id); out.works.push(clean); }
    });
    return out;
  }
  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      return raw ? normalize(JSON.parse(raw)) : fresh();
    } catch (e) { return fresh(); }
  }
  function write() {
    if (Island.QA_TOUR) return false;
    if (blocked) { lastWriteOK = false; return false; }
    try { localStorage.setItem(KEY, JSON.stringify(data)); lastWriteOK = true; }
    catch (e) { lastWriteOK = false; }
    return lastWriteOK;
  }
  var data = Island.QA_TOUR ? fresh() : read();
  Island.session = { unlockAll: Island.params.get('unlock') === 'all' };
  if (!Island.QA_TOUR && Island.params.get('reset') === '1') {
    data = fresh(); blocked = false;
    try {
      var u = new URL(location.href); u.searchParams.delete('reset');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) {}
  }
  // 冷启动即建立新键；未知版本保留原值，等待后续版本处理。
  if (!Island.QA_TOUR) write();
  function cleared(id) { return !!(data.progress.levels[id] && data.progress.levels[id].cleared); }
  Island.store = {
    key: KEY,
    previewLimit: PREVIEW_LIMIT,
    snapshot: function () { return clone(data); },
    persistence: function () { return { writableVersion: !blocked, lastWriteOK: lastWriteOK }; },
    reset: function () { data = fresh(); blocked = false; return write(); },
    isCleared: cleared,
    starsOf: function (id) { return (data.progress.levels[id] || {}).stars || 0; },
    totalStars: function () {
      return (Island.LEVELS || []).reduce(function (n, cfg) { return n + Island.store.starsOf(cfg.id); }, 0);
    },
    isUnlocked: function (index) {
      var cfg = (Island.LEVELS || [])[index];
      // 调试开关不能打开尚未制作的节点。
      if (!cfg || cfg.available !== true) return false;
      if (Island.session.unlockAll || !cfg.requires) return true;
      return cfg.requires.every(cleared);
    },
    clearLevel: function (id, stars, miss, hint, completedWork) {
      var index = Island.levelIndex(id);
      if (!this.isUnlocked(index)) return false;
      var clean = completedWork == null ? null : work(completedWork);
      if (completedWork != null && !clean) return false;
      var prev = data.progress.levels[id] || {};
      data.progress.levels[id] = { cleared: true, stars: Math.max(prev.stars || 0, count(stars, Island.LEVELS[index].maxStars || 3), 1), miss: count(miss, 999999), hint: count(hint, 999999) };
      if (clean) {
        var i = data.works.findIndex(function (w) { return w.id === clean.id; });
        if (i < 0) data.works.push(clean); else data.works[i] = clean;
      }
      write();
      return true;
    },
    setMuted: function (m) { data.progress.muted = !!m; write(); },
    muted: function () { return data.progress.muted; },
    seenIntro: function () { return data.progress.seenIntro; },
    markIntro: function () { data.progress.seenIntro = true; write(); }
  };
})();
