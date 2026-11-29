/* Lucky 工坊：只开放已接入的节点，镜头使用设计坐标。 */
(function () {
  'use strict';
  var Island = window.Island;
  function feet(i) {
    var p = Island.LEVELS[i].map;
    return { x: p.x - 120, y: p.y + 14 };
  }
  Island.MapScene = class extends Phaser.Scene {
    constructor() { super('Map'); }
    init(data) { this.entry = data || {}; }
    create() {
      var self = this;
      Island.clearWatch();
      this._done = false;
      this.card = null;
      this.introActive = !this.entry.from && !Island.store.seenIntro();
      this.introTimer = null;
      this.input.topOnly = true;
      Island.ui.stage(this);
      Island.fx.placeCam(this.cameras.main, 640, 400, 1);
      Island.layout.background(this, 'bg-workshop');
      this.nodes = [];
      this.buildNodes();
      this.buildHud();
      var spot = this.goalFeet();
      this.lucky = new Island.Lucky(this, spot.x, spot.y, { h: 160, pose: 'wave' });
      var ready = function () { self.finishNow(); };
      Island.forceReady = ready;
      var confirm = function () { var n = self.currentNode(); if (n) self.enterLevel(n); };
      Island.onConfirm = confirm;
      Island.onEscape = null;
      this.events.once('shutdown', function () {
        Island.clearWatch();
        if (self.introTimer) self.introTimer.remove();
        if (Island.forceReady === ready) Island.forceReady = null;
        if (Island.onConfirm === confirm) Island.onConfirm = null;
      });
      if (this.entry.from) {
        Island.state = 'TRANSITION';
        this.input.enabled = false;
        this.hud.setAlpha(0);
        this.flash.setAlpha(1);
        var node = this.nodeById(this.entry.from);
        if (!Island.MOTION.calm && node) {
          Island.fx.placeCam(this.cameras.main, node.x, node.y, 1.6);
          Island.fx.glide(this, 1, 640, 400, 640, 'Cubic.easeInOut');
        }
        this.tweens.add({ targets: this.flash, alpha: 0, duration: 200 });
        this.time.delayedCall(Island.MOTION.calm ? 200 : 640, ready);
        Island.armWatch(3000, ready);
      } else {
        this.finishNow();
        if (this.introActive) this.playIntro();
      }
      if (Island.QA_TOUR) {
        this.input.enabled = false;
        this.time.delayedCall(220, function () { Island.qa.ready(self); });
      }
    }
    playIntro() {
      var self = this, spot = this.goalFeet();
      var rect = Island.layout.visibleRect(this);
      // FIT 保留整个设计画布，角色连同阴影始终在安全区内。
      Island.store.markIntro();
      this.lucky.root.setPosition(rect.left + 144, spot.y);
      this.lucky.setLook({ pose: 'walk', h: 160 });
      Island.fx.tween(this, this.lucky.root, { x: spot.x, y: spot.y }, {
        dur: Island.GUIDANCE.introWalkMs, ease: 'Sine.easeInOut', onComplete: function () {
          if (!self.sys.isActive() || Island.state !== 'IDLE') return;
          self.lucky.setLook({ pose: 'wave', h: 160 });
          self.lucky.say(Island.COPY.intro, 'hint', 2400);
          self.introTimer = self.time.delayedCall(Island.GUIDANCE.introCardMs, function () {
            if (!self.sys.isActive() || Island.state !== 'IDLE') return;
            self.introActive = false; self.refreshCard();
          });
        }
      });
    }
    buildNodes(just) {
      var self = this;
      Island.LEVELS.forEach(function (level, i) {
        var spec = level.map;
        var unlocked = Island.store.isUnlocked(i);
        var cleared = unlocked && Island.store.isCleared(level.id);
        if (just === level.id) cleared = false;
        var c = self.add.container(spec.x, spec.y).setDepth(8);
        var halo = self.add.image(0, 0, 'ui-halo-cool').setDisplaySize(132, 132).setAlpha(0.5);
        var face = self.add.image(0, 4, unlocked && !cleared ? 'ui-node-play' : cleared ? 'ui-node-done' : 'ui-node-lock');
        face.setDisplaySize(108, 110);
        var num = self.add.text(0, -2, String(i + 1), Island.style(36, unlocked && !cleared ? '#FFFFFF' : '#7A4E2A')).setOrigin(0.5);
        if (unlocked && !cleared) num.setShadow(0, 2, '#4A8FB0', 0, true, true);
        var mark = self.add.image(0, -2, 'icon-check-white').setDisplaySize(40, 40);
        mark._bsx = mark.scaleX;
        mark._bsy = mark.scaleY;
        var stars = [];
        var starCount = level.maxStars || 2;
        for (var s = 0; s < starCount; s++) {
          var star = self.add.image((s - (starCount - 1) / 2) * 28, -62, 'prop-star-lit').setDisplaySize(24, 24);
          stars.push(star);
        }
        c.add([halo, face, num, mark].concat(stars));
        c.setSize(140, 120);
        c.levelId = level.id;
        c.index = i;
        c.face = face;
        c.num = num;
        c.mark = mark;
        c.halo = halo;
        c.stars = stars;
        // 圆牌底边 4 + 55，挂签半高 23，中间留 10。
        c.tag = Island.ui.nametag(self, spec.x, spec.y + 92, level.name, 'peach');
        c.tag.setDepth(8);
        if (!level.available) {
          c.status = Island.ui.tag(self, spec.x, spec.y - 94, Island.COPY.coming, 'dim');
          c.status.setDepth(8);
        }
        self.paintNode(c, unlocked, cleared);
        c.setInteractive({
          hitArea: Island.hit.rect(c, 140, 110),
          hitAreaCallback: Phaser.Geom.Rectangle.Contains,
          useHandCursor: true
        });
        c.on('pointerover', function () {
          if (Island.state !== 'IDLE') return;
          Island.sfx.hover('node' + i);
          if (!Island.MOTION.calm) c.y = spec.y - 4;
        });
        c.on('pointerout', function () { c.y = spec.y; c._down = false; });
        c.on('pointerdown', function () {
          if (Island.state !== 'IDLE') return;
          Island.sfx.play('press');
          c.y = spec.y + 4;
          c._down = true;
        });
        c.on('pointerup', function () {
          if (!c._down) return;
          c._down = false;
          c.y = spec.y;
          if (Island.state !== 'IDLE') return;
          if (!Island.store.isUnlocked(i)) {
            Island.sfx.play('wrong');
            if (self.lucky) self.lucky.confused();
            if (!Island.MOTION.calm) {
              self.tweens.add({ targets: c, x: spec.x + 6, yoyo: true, repeat: 2, duration: 50, onComplete: function () { c.x = spec.x; } });
            }
            return;
          }
          Island.sfx.play('click');
          self.enterLevel(c);
        });
        self.nodes.push(c);
      });
    }

    paintNode(node, unlocked, cleared) {
      var stars = Island.store.starsOf(node.levelId);
      node.unlocked = unlocked;
      node.cleared = cleared;
      node.halo.setVisible(unlocked && !cleared);
      node.face.setTexture(cleared ? 'ui-node-done' : unlocked ? 'ui-node-play' : 'ui-node-lock');
      node.num.setVisible(!cleared);
      node.num.setColor(unlocked && !cleared ? '#FFFFFF' : '#7A4E2A');
      node.mark.setVisible(!!cleared);
      node.stars.forEach(function (star, i) {
        star.setVisible(!!cleared);
        star.setTexture(i < stars ? 'prop-star-lit' : 'prop-star-dim');
        var h = 24;
        star.setDisplaySize(h, h);
        star._bsx = star.scaleX;
        star._bsy = star.scaleY;
      });
      node.tag.setKind(cleared ? 'mint' : unlocked ? 'peach' : 'dim');
    }

    revealCleared(node) {
      var stars = Island.store.starsOf(node.levelId);
      this.paintNode(node, true, true);
      if (!Island.MOTION.calm) {
        node.mark.setScale(0);
        Island.fx.tween(this, node.mark, { scaleX: node.mark._bsx || 1, scaleY: node.mark._bsy || 1 }, { dur: 280, ease: 'Back.easeOut' });
        node.stars.forEach(function (star, i) {
          var sx = star._bsx || star.scaleX;
          var sy = star._bsy || star.scaleY;
          star.setScale(0);
          Island.fx.tween(node.scene, star, { scaleX: sx, scaleY: sy }, { dur: 220, delay: 80 + i * 70, ease: 'Back.easeOut' });
        });
      }
      if (!stars) {
        node.stars.forEach(function (star) { star.setTexture('prop-star-dim'); });
      }
    }


    buildHud() {
      this.counter = Island.ui.beans(this, 74, 52);
      this.counter.setCount(Island.store.totalStars());
      var title = Island.ui.nametag(this, 640, 52, Island.COPY.workshop, 'peach', 'icon-persimmon', { font: 34, height: 64 });
      this.mute = Island.ui.round(this, 1224, 52, 'speaker', function () {
        this.mute.setMutedIcon(Island.sfx.toggle());
      }.bind(this), { states: ['IDLE'] });
      this.mute.setMutedIcon(Island.store.muted());
      this.hud.add([this.counter, title, this.mute]);
      Island.layout.watch(this, function (rect) {
        this.counter.alignLeft(rect.left + 24);
        this.counter.y = rect.top + 52;
        title.setPosition(rect.centerX, rect.top + 52);
        this.mute.setHomePosition(rect.right - 56, rect.top + 52);
        if (this.card) this.card.setPosition(rect.centerX, rect.top + 230);
      });
      if (Island.DEBUG && !Island.QA_TOUR) {
        this._fps = this.add.text(24, 112, '', Island.style(18)).setOrigin(0, 0.5);
        this.hud.add(this._fps);
        this._fpsT = 0;
      }
    }
    refreshCard() {
      if (this.lucky && this.lucky.bubble) { this.lucky.bubble.destroy(); this.lucky.bubble = null; }
      if (this.card) this.card.destroy();
      var node = this.currentNode();
      if (!node) return;
      var self = this;
      var rect = Island.layout.visibleRect(this);
      var card = this.add.container(rect.centerX, rect.top + 230);
      var panel = Island.ui.slice(this, 'ui-panel-9slice', 0, 0, 380, 194, 48);
      var title = this.add.text(0, -54, Island.COPY.bench, Island.style(36)).setOrigin(0.5);
      Island.assertCopy('map.card', Island.COPY.task + Island.COPY.intro, 35);
      var sub = this.add.text(0, -7, Island.COPY.task, Island.bodyStyle(22, '#8C6950')).setOrigin(0.5);
      var go = Island.ui.button(this, 0, 54, 160, 64, Island.COPY.enter, function () {
        self.enterLevel(node);
      }, { states: ['IDLE'], font: 30 });
      card.add([panel, title, sub, go]);
      this.hud.add(card);
      this.card = card;
    }
    currentNode() {
      return this.nodes.find(function (node) { return node.unlocked && !node.cleared; }) ||
        this.nodes.find(function (node) { return node.unlocked; });
    }
    goalFeet() {
      var node = this.currentNode();
      return node ? feet(node.index) : { x: 640, y: 560 };
    }
    nodeById(id) { return this.nodes.find(function (node) { return node.levelId === id; }); }
    enterLevel(node) {
      var self = this;
      if (!node || Island.state !== 'IDLE' || !Island.store.isUnlocked(node.index)) return;
      if (this.introTimer) this.introTimer.remove();
      this.tweens.killTweensOf(this.lucky.root);
      Island.state = 'TRANSITION';
      this.input.enabled = false;
      var data = { id: node.levelId };
      Island.armWatch(3000, function () {
        if (Island.game && Island.game.scene.isActive('Map') && Island.state === 'TRANSITION') {
          Island.game.scene.start('Level', data);
        }
      });
      var go = function () {
        if (!self.sys.isActive()) return;
        self.scene.start('Level', data);
      };
      if (Island.MOTION.calm) {
        this.tweens.add({ targets: this.flash, alpha: 1, duration: 200, onComplete: go });
        return;
      }
      Island.fx.tween(this, this.hud, { alpha: 0 }, { dur: 200, ease: 'Quad.easeIn' });
      var spot = feet(node.index);
      if (this.lucky) this.lucky.hop(spot.x, spot.y);
      this.time.delayedCall(280, function () {
        if (!self.sys.isActive()) return;
        Island.sfx.play('whooshIn');
        Island.fx.glide(self, 1.6, node.x, node.y, 620, 'Cubic.easeInOut');
      });
      this.time.delayedCall(820, function () {
        if (!self.sys.isActive()) return;
        self.tweens.add({ targets: self.flash, alpha: 1, duration: 120, onComplete: go });
      });
    }


    finishNow() {
      if (this._done || !this.sys.isActive()) return;
      this._done = true;
      Island.clearWatch();
      Island.fx.placeCam(this.cameras.main, 640, 400, 1);
      this.flash.setAlpha(0);
      this.hud.setAlpha(1);
      Island.state = 'IDLE';
      this.input.enabled = !Island.QA_TOUR;
      if (!this.introActive) this.refreshCard();
      this.bobNode = this.currentNode();
    }
    update(time) {
      Island.fx.pin(this);
      if (this._fps && time - this._fpsT > 500) {
        this._fpsT = time;
        this._fps.setText(Math.round(this.game.loop.actualFps) + ' fps');
      }
      if (this.bobNode && this.bobNode.halo.visible && !Island.MOTION.calm) {
        var halo = this.bobNode.halo;
        halo.setDisplaySize(132 * (1 + Math.sin(time / 280) * 0.04), 132 * (1 + Math.sin(time / 280) * 0.04));
      }
    }
  };
})();
