'use strict';

(() => {
  const buttons = new Map([['左クリック', 'left'], ['右クリック', 'right']]);
  const modifiers = new Set(['Ctrl', 'Shift', 'Alt']);
  const codes = new Map(Object.entries({
    Esc: 1, Backspace: 14, Tab: 15, Enter: 28, Ctrl: 29, Shift: 42, CapsLock: 58, Alt: 56,
    Space: 57, Win: 91, '拡大': 78, '縮小': 74, '半/全': 41, '←': 75, '↑': 72, '↓': 80, '→': 77
  }));
  const scanRows = ['1234567890-=', 'qwertyuiop[]', "asdfghjkl;'", 'zxcvbnm,./'];
  const starts = [2, 16, 30, 44];
  scanRows.forEach((row, index) => {
    [...row].forEach((name, column) => codes.set(name, starts[index] + column));
  });
  // VR-GODAN flick directions: up, left, right, down.
  const flicks = {
    k: ['q', '', 'g', ''], h: ['f', 'p', 'b', ''], s: ['j', '', 'z', ''],
    m: ['l', '', '-', ''], t: ['c', '', 'd', ''], y: ['x', '()', '', ''],
    r: ['?', '。', '!', '、'], w: ['v', '「」', '', '']
  };
  const symbols = '!\"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~';
  const letters = ['a', 'k', 'h', 'i', 's', 'm', 'u', 't', 'y', 'e', 'n', 'r', 'o', 'Space', 'w'];
  // Keep the digit positions from the former number layer.
  ['n', 'u', 't', 'y', 'i', 's', 'm', 'a', 'k', 'h'].forEach((letter, digit) => {
    const choices = flicks[letter] ?? ['', '', '', ''];
    choices[3] = String(digit);
    flicks[letter] = choices;
  });
  function flickDirection(dx, dy) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return -1;
    return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 0 : 3);
  }
  const zoomActions = ['拡大', '拡大鏡を閉じる', '', '縮小'];
  const pinchSlop = 8;
  const pinchStep = 24;
  const zoomHints = ['＋', '×', '', '−'];
  const pad = 'パッド';
  const strip = 'スクロール';
  const zoomBar = 'ズーム';
  const tapTravel = 7;
  const tapDuration = 300;
  const pixelStep = value => Math.max(-255, Math.min(255, Math.trunc(value)));

  class GodanInput {
    constructor(send, changed = () => {}) {
      this.send = send;
      this.changed = changed;
      this.touches = new Map();
      this.layer = 0;
      this.page = 0;
      this.armedModifiers = new Set();
      this.activeModifiers = new Set();
      this.magnifier = false;
      this.capsLock = false;
      this.lastShiftTap = -Infinity;
      this.resetMotion();
    }

    keys() {
      if (this.layer === 0) return letters;
      const start = this.page * 14;
      return [...Array.from({length: 14}, (_, i) => symbols[start + i] ?? ''), '次頁'];
    }

    hints(target) {
      return target === 'Win' ? zoomHints : this.layer === 0 ? flicks[target] ?? [] : [];
    }

    directionFor(target) {
      if (!this.hints(target).length) return -1;
      for (const touch of this.touches.values()) {
        if (touch.target !== target || touch.direction === undefined) continue;
        return touch.direction;
      }
      return -1;
    }

    held(target) {
      return [...this.touches.values()].some(touch => touch.target === target);
    }

    down(id, target, x, y, now = performance.now()) {
      if (!target || this.touches.has(id)) return;
      if (target !== 'Shift' || this.touches.size) this.lastShiftTap = -Infinity;
      const first = !this.held(target);
      const mouseHeld = [...buttons.keys()].some(button => this.held(button));
      const touch = {
        target, x, y, startX: x, startY: y, now,
        canClick: target === pad && !mouseHeld && !this.held(pad) && !this.held(strip) && !this.held(zoomBar),
        soloShift: target === 'Shift' && !this.touches.size,
        symbol: this.layer === 1 && symbols.includes(target)
      };
      for (const other of this.touches.values()) other.soloShift = false;
      this.touches.set(id, touch);
      if (touch.symbol || letters.includes(target) || ['Backspace', '←', '↑', '↓', '→'].includes(target)) {
        const repeat = () => {
          if (this.touches.get(id) !== touch) return;
          touch.repeated = true;
          touch.repeatTimer = setTimeout(repeat, 70);
          this.commitKey(touch, touch.direction);
          this.changed();
        };
        touch.repeatTimer = setTimeout(repeat, 450);
      }
      if (!touch.canClick && (target === pad || target === strip || target === zoomBar || buttons.has(target))) {
        for (const pointer of this.touches.values()) {
          if (pointer.target === pad) pointer.canClick = false;
        }
      }
      if (target === pad || target === strip || target === zoomBar) {
        this.resetMotion();
        const padTouches = [...this.touches.values()].filter(pointer => pointer.target === pad);
        if (padTouches.length === 2 && !this.held(strip) && !this.held(zoomBar)) {
          const [a, b] = padTouches;
          const span = Math.hypot(a.x - b.x, a.y - b.y);
          this.pair = {span, baseline: span, centerX: (a.x + b.x) / 2, centerY: (a.y + b.y) / 2, mode: ''};
        }
      }
      if (first && buttons.has(target)) {
        this.activateHeldModifiers();
        this.hold(target, true);
      }
      this.changed();
    }

    move(positions) {
      let padX = 0, padY = 0, stripY = 0, strips = 0;
      const padTouches = [];
      let directionChanged = false;
      for (const [id, touch] of this.touches) {
        const point = positions.get(id) ?? touch;
        if (touch.target === pad && touch.canClick) {
          touch.canClick = Math.hypot(point.x - touch.startX, point.y - touch.startY) <= tapTravel;
          if (touch.canClick) continue;
        }
        if (touch.target === pad) {
          padX += point.x - touch.x;
          padY += point.y - touch.y;
          padTouches.push(touch);
        }
        if (touch.target === zoomBar) {
          const dy = touch.startY - point.y;
          if (this.display) {
            if (dy) this.display.zoom(2 ** (dy / 120));
            touch.startY = point.y;
          } else if (Math.abs(dy) >= 48) {
            this.sendZoom(dy > 0 ? '拡大' : '縮小');
            touch.startY = point.y;
          }
        }
        if (touch.target === strip) {
          stripY += point.y - touch.y;
          strips++;
        }
        if (!touch.symbol && (touch.target === 'Win' || flicks[touch.target])) {
          const direction = flickDirection(point.x - touch.startX, point.y - touch.startY);
          if (direction !== touch.direction) {
            touch.direction = direction;
            directionChanged = true;
          }
        }
        touch.x = point.x;
        touch.y = point.y;
      }
      const pads = padTouches.length;
      const pairedScroll = !strips && this.pair && pads === 2
        ? this.movePair(padTouches, padY / pads) : null;
      if (strips || pads > 1) {
        this.wheel += (strips ? stripY / strips : pairedScroll ?? padY / pads) * 3;
        const dy = pixelStep(this.wheel);
        if (dy) {
          this.wheel -= dy;
          this.send({type: 'wheel', dx: 0, dy});
        }
      } else if (pads === 1) {
        this.dx += padX * 2.25;
        this.dy += padY * 2.25;
        const dx = pixelStep(this.dx), dy = pixelStep(this.dy);
        if (dx || dy) {
          this.dx -= dx;
          this.dy -= dy;
          this.send({type: 'move', dx, dy});
        }
      }
      if (directionChanged) this.changed();
    }

    up(id, x, y, now = performance.now()) {
      const touch = this.touches.get(id);
      if (!touch) return;
      clearTimeout(touch.repeatTimer);
      this.touches.delete(id);
      let {target} = touch;
      if (target === pad || target === strip || target === zoomBar) {
        this.resetMotion();
        if (touch.canClick && now - touch.now <= tapDuration &&
            Math.hypot(x - touch.startX, y - touch.startY) <= tapTravel) {
          this.activateHeldModifiers();
          this.hold('左クリック', true);
          this.hold('左クリック', false);
        }
      } else if (buttons.has(target) || modifiers.has(target)) {
        if (!this.held(target)) {
          if (buttons.has(target) || this.activeModifiers.delete(target)) this.hold(target, false);
          else {
            const armed = this.armedModifiers.delete(target);
            const shiftTap = touch.soloShift && now - touch.now <= tapDuration;
            if (shiftTap && (this.capsLock || (armed && touch.now - this.lastShiftTap <= 350))) {
              this.capsLock = !this.capsLock;
              this.lastShiftTap = -Infinity;
              this.tap('CapsLock');
            } else if (!armed) {
              this.armedModifiers.add(target);
              if (shiftTap) this.lastShiftTap = now;
            }
          }
        }
      } else if (target === '切替') {
        this.layer = 1 - this.layer;
        this.page = 0;
      } else if (target === '次頁') {
        this.page = (this.page + 1) % Math.ceil(symbols.length / 14);
      } else {
        const dx = x - touch.startX, dy = y - touch.startY;
        const direction = flickDirection(dx, dy);
        const zoom = target === 'Win' ? zoomActions[direction] : '';
        if (zoom) {
          this.sendZoom(zoom === '拡大鏡を閉じる' ? 'Esc' : zoom);
          this.changed();
          return;
        }
        if (!touch.repeated) this.commitKey(touch, direction);
      }
      this.changed();
    }

    commitKey(touch, direction) {
      let target = touch.target;
      if (!touch.symbol) target = flicks[target]?.[direction] || target;
      this.activateHeldModifiers();
      const oneShot = [];
      if (!touch.symbol && codes.has(target)) {
        for (const modifier of this.armedModifiers) {
          if (this.activeModifiers.has(modifier)) continue;
          this.hold(modifier, true);
          oneShot.push(modifier);
        }
      }
      this.armedModifiers.clear();
      if (touch.symbol) this.send({type: 'text', text: target});
      else this.tap(target);
      for (const modifier of oneShot.reverse()) this.hold(modifier, false);
    }

    cancel(reason, release = true) {
      for (const touch of this.touches.values()) clearTimeout(touch.repeatTimer);
      this.lastShiftTap = -Infinity;
      this.display?.cancel();
      if (!this.touches.size && !this.armedModifiers.size) return;
      const held = new Set([...this.touches.values()].map(touch => touch.target));
      this.touches.clear();
      this.armedModifiers.clear();
      this.resetMotion();
      this.send({type: 'cancel', reason});
      if (release) {
        for (const target of held) {
          if (buttons.has(target) || this.activeModifiers.has(target)) this.hold(target, false);
        }
      }
      this.activeModifiers.clear();
      this.changed();
    }

    activateHeldModifiers() {
      for (const {target} of this.touches.values()) {
        if (modifiers.has(target) && !this.activeModifiers.has(target)) {
          this.hold(target, true);
          this.activeModifiers.add(target);
          this.armedModifiers.delete(target);
        }
      }
    }

    movePair([a, b], frameY) {
      const pair = this.pair;
      const span = Math.hypot(a.x - b.x, a.y - b.y);
      const centerX = (a.x + b.x) / 2;
      const centerY = (a.y + b.y) / 2;
      const spread = span - pair.span;
      const driftY = centerY - pair.centerY;
      const driftX = centerX - pair.centerX;
      const drift = Math.hypot(driftX, driftY);
      if (!pair.mode) {
        if (Math.abs(spread) >= pinchSlop && Math.abs(spread) > drift * 1.25) {
          pair.mode = 'zoom';
        } else if ((this.display ? this.display.scale > 1 : this.magnifier) && drift >= pinchSlop) {
          pair.mode = 'pan';
        } else if (Math.abs(driftY) >= pinchSlop) {
          pair.mode = 'scroll';
          return driftY;
        } else {
          return 0;
        }
      }
      if (pair.mode === 'scroll') return frameY;
      if (pair.mode === 'pan') {
        if (this.display) {
          this.display.enqueue('panBy', driftX / innerWidth, driftY / innerHeight);
          pair.centerX = centerX;
          pair.centerY = centerY;
        } else if (drift >= 18) {
          const arrow = Math.abs(driftX) > Math.abs(driftY)
            ? (driftX > 0 ? '→' : '←') : (driftY > 0 ? '↓' : '↑');
          this.panMagnifier(arrow);
          pair.centerX = centerX;
          pair.centerY = centerY;
        }
        return 0;
      }
      if (this.display) {
        this.display.zoom(Math.max(1, span) / Math.max(1, pair.baseline));
        pair.baseline = span;
        return 0;
      }
      const delta = span - pair.baseline;
      const threshold = pair.baseline === pair.span ? pinchSlop : pinchStep;
      if (Math.abs(delta) >= threshold) {
        this.sendZoom(delta > 0 ? '拡大' : '縮小');
        pair.baseline = span;
      }
      return 0;
    }

    panMagnifier(arrow) {
      const temporary = ['Ctrl', 'Alt'].filter(key => !this.activeModifiers.has(key));
      for (const modifier of temporary) this.hold(modifier, true);
      this.tap(arrow);
      for (const modifier of temporary.reverse()) this.hold(modifier, false);
    }

    sendZoom(key) {
      if (this.display) {
        if (key === 'Esc') this.display.reset();
        else this.display.zoom(key === '拡大' ? 1.25 : 0.8);
        return;
      }
      if (key === '拡大') this.magnifier = true;
      else if (key === 'Esc') this.magnifier = false;
      this.armedModifiers.clear();
      this.key('Win', true);
      this.tap(key);
      this.key('Win', false);
      this.changed();
    }

    resetMotion() {
      this.dx = this.dy = this.wheel = 0;
      this.pair = null;
    }

    hold(target, down) {
      if (buttons.has(target)) this.send({type: 'button', name: target, button: buttons.get(target), down});
      else if (modifiers.has(target)) this.key(target, down);
    }

    key(name, down) { this.send({type: 'key', name, code: codes.get(name), down}); }

    tap(name) {
      if (codes.has(name)) {
        this.key(name, true);
        this.key(name, false);
      } else {
        this.send({type: 'text', text: name});
        if (name === '()' || name === '「」') this.tap('←');
      }
    }
  }

  globalThis.GodanInput = GodanInput;
})();
