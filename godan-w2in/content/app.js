'use strict';

(() => {
  const sdk = window.W2IN;
  const panel = document.querySelector('#panel');
  const preview = document.querySelector('#preview');
  const canvas = document.querySelector('#surface');
  const typed = document.querySelector('#typed');
  const events = document.querySelector('#events');
  const context = canvas.getContext('2d');
  const positions = new Map();
  const captures = new Set();
  const strokes = [];
  const heldButtons = new Set();
  const heldMods = new Set();
  let frame = 0;
  let connected = false;
  let layer = -1, page = -1;
  let cursor = {x: .5, y: .4};
  let scroll = 0, buffer = '', caret = 0;

  const state = new GodanInput(dispatch, updateKeys);

  function button(name, label = name) {
    if (!name) return document.createElement('span');
    const control = document.createElement('button');
    control.type = 'button';
    control.dataset.key = name;
    control.textContent = label.length === 1 ? label.toUpperCase() : label;
    const hints = state.hints(name);
    if (hints.some(Boolean)) {
      control.classList.add('flick-key');
      const description = [label];
      hints.forEach((value, index) => {
        if (!value) return;
        const hint = document.createElement('span');
        hint.className = ['hint up', 'hint left', 'hint right', 'hint down'][index];
        hint.textContent = value.toUpperCase();
        hint.setAttribute('aria-hidden', 'true');
        control.append(hint);
        description.push(['上', '左', '右', '下'][index] + ' ' + value);
      });
      control.setAttribute('aria-label', description.join('、'));
    }
    if (name !== label || !label) control.setAttribute('aria-label', name);
    return control;
  }

  function updateKeys() {
    if (state.layer !== layer || state.page !== page) {
      layer = state.layer;
      page = state.page;
      const keyCells = state.keys().map(name => button(name));
      document.querySelector('#vowels').replaceChildren(...keyCells.filter((_, i) => i % 3 === 0));
      document.querySelector('#consonants').replaceChildren(...keyCells.filter((_, i) => i % 3 !== 0));
      panel.querySelector('[data-key="切替"]').textContent = ['記号', '英字'][layer];
    }
    for (const control of panel.querySelectorAll('[data-key]')) {
      const modifier = ['Shift', 'Ctrl', 'Alt'].includes(control.dataset.key);
      const caps = control.dataset.key === 'Shift' && state.capsLock;
      if (control.dataset.key === 'Shift') control.textContent = caps ? 'Caps' : 'Shift';
      const armed = state.armedModifiers.has(control.dataset.key) || caps;
      control.toggleAttribute('data-active', state.held(control.dataset.key) || armed);
      if (modifier) control.setAttribute('aria-pressed', String(armed));
      if (control.classList.contains('flick-key')) {
        const direction = state.directionFor(control.dataset.key);
        control.querySelectorAll('.hint').forEach(hint => {
          hint.toggleAttribute('data-selected', hint.classList.contains(['up', 'left', 'right', 'down'][direction]));
        });
      }
    }
  }

  function dispatch(event) {
    if (!connected) {
      showEvent(event);
      return;
    }
    let result;
    switch (event.type) {
      case 'key': result = sdk.key[event.down ? 'down' : 'up'](event.code); break;
      case 'text': result = sdk.text(event.text); break;
      case 'button': result = sdk.pointer.button(event.button, event.down); break;
      case 'move': result = sdk.pointer.move(event.dx, event.dy); break;
      case 'wheel': result = sdk.pointer.scroll(event.dx, event.dy); break;
    }
    if (result?.ok === false) console.warn('GODAN input:', event.type, result.error?.code);
  }

  function showEvent(event) {
    const {name, down, dx, dy} = event;
    let message;
    switch (event.type) {
      case 'move': {
        const previous = cursor;
        cursor = {
          x: Math.min(.98, Math.max(.02, cursor.x + dx / Math.max(1, canvas.clientWidth))),
          y: Math.min(.98, Math.max(.02, cursor.y + dy / Math.max(1, canvas.clientHeight)))
        };
        if (heldButtons.size) {
          strokes.push([previous, cursor, heldButtons.has('right') ? '#ffb780' : '#6bd6ce']);
          if (strokes.length > 400) strokes.shift();
        }
        message = '移動 ' + dx + ', ' + dy;
        break;
      }
      case 'wheel':
        scroll = (scroll + dy * .2) % 30;
        message = '縦スクロール ' + dy;
        break;
      case 'button':
        if (down) heldButtons.add(event.button); else heldButtons.delete(event.button);
        message = name + (down ? ' ↓' : ' ↑');
        break;
      case 'key':
        if (['Ctrl', 'Shift', 'Alt'].includes(name)) {
          if (down) heldMods.add(name); else heldMods.delete(name);
        } else if (down) previewKey(name);
        message = name + (down ? ' ↓' : ' ↑');
        break;
      case 'text': edit(event.text); message = event.text; break;
      case 'cancel': message = '取消 ' + event.reason; break;
    }
    const entry = document.createElement('li');
    entry.textContent = message;
    events.append(entry);
    if (events.childElementCount > 5) events.firstElementChild.remove();
    typed.textContent = buffer.slice(Math.max(0, caret - 32), caret) + '│' + buffer.slice(caret);
    draw();
  }

  function previewKey(name) {
    if (name === '←') caret = Math.max(0, caret - 1);
    else if (name === '→') caret = Math.min(buffer.length, caret + 1);
    else if (heldMods.has('Ctrl') || heldMods.has('Alt')) return;
    else if (name === 'Backspace' && caret > 0) {
      buffer = buffer.slice(0, caret - 1) + buffer.slice(caret);
      caret--;
    } else if (name === 'Enter') {
      buffer = '';
      caret = 0;
    } else if (name === 'Space') edit(' ');
    else if (/^[a-z0-9.,/?;=\[\]-]$/.test(name)) edit(heldMods.has('Shift') !== state.capsLock ? name.toUpperCase() : name);
  }

  function edit(text) {
    buffer = buffer.slice(0, caret) + text + buffer.slice(caret);
    caret += text.length;
    const overflow = Math.max(0, buffer.length - 80);
    buffer = buffer.slice(overflow);
    caret = Math.max(0, caret - overflow);
  }

  function draw() {
    if (preview.hidden) return;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const scale = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(width * scale), pixelHeight = Math.round(height * scale);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, width, height);
    context.beginPath();
    context.strokeStyle = getComputedStyle(canvas).getPropertyValue('--grid');
    context.lineWidth = 1;
    for (let x = 0; x < width; x += 30) {
      context.moveTo(x, 0);
      context.lineTo(x, height);
    }
    for (let y = scroll; y < height; y += 30) {
      context.moveTo(0, y);
      context.lineTo(width, y);
    }
    context.stroke();
    context.lineWidth = 2;
    for (const [from, to, color] of strokes) {
      context.beginPath();
      context.strokeStyle = color;
      context.moveTo(from.x * width, from.y * height);
      context.lineTo(to.x * width, to.y * height);
      context.stroke();
    }
    context.beginPath();
    context.fillStyle = heldButtons.size ? '#6bd6ce' : getComputedStyle(canvas).color;
    context.arc(cursor.x * width, cursor.y * height, heldButtons.size ? 7 : 4, 0, 2 * Math.PI);
    context.fill();
  }

  function flush() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (positions.size) state.move(positions);
    positions.clear();
  }

  function cancel(reason, release = true) {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    positions.clear();
    state.cancel(reason, release);
    for (const id of captures) {
      if (panel.hasPointerCapture(id)) panel.releasePointerCapture(id);
    }
    captures.clear();
  }

  panel.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const target = event.target.closest('[data-key]')?.dataset.key;
    if (!target) return;
    event.preventDefault();
    flush();
    panel.setPointerCapture(event.pointerId);
    captures.add(event.pointerId);
    if ((target === 'パッド' || target === 'ズーム') && !state.pair && state.display) {
      state.display.sync().catch(error => console.warn('SWingAPI', error.code));
    }
    state.down(event.pointerId, target, event.clientX, event.clientY);
  });
  panel.addEventListener('pointermove', event => {
    if (!captures.has(event.pointerId)) return;
    positions.set(event.pointerId, {x: event.clientX, y: event.clientY});
    if (!frame) frame = requestAnimationFrame(flush);
  });
  panel.addEventListener('pointerup', event => {
    if (!captures.delete(event.pointerId)) return;
    flush();
    state.up(event.pointerId, event.clientX, event.clientY);
  });
  panel.addEventListener('pointercancel', () => cancel('pointercancel'));
  panel.addEventListener('lostpointercapture', event => {
    if (captures.has(event.pointerId)) cancel('lostpointercapture');
  });
  panel.addEventListener('contextmenu', event => event.preventDefault());
  panel.addEventListener('click', event => {
    // Assistive technology and physical Enter trigger a button without pointer events.
    const target = event.target.closest('[data-key]')?.dataset.key;
    if (!target || event.detail !== 0) return;
    state.down(-1, target, 0, 0);
    state.up(-1, 0, 0);
  });
  window.addEventListener('blur', () => cancel('blur'));
  window.addEventListener('pagehide', () => cancel('pagehide'));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancel('hidden');
  });

  function transport(value) {
    const active = value === 'connected';
    if (active === connected) return;
    cancel('接続切替', !connected);
    connected = active;
    state.capsLock = false;
    updateKeys();
    preview.hidden = active;
    if (!active) draw();
    configureDisplay(active);
  }

  let overlayActive = false;
  let overlay = null, lastProposal = '', overlayFrame = 0, revision = 0;
  const pad = document.querySelector('#pad');

  function syncOverlay() {
    if (!overlay || overlayFrame) return;
    overlayFrame = requestAnimationFrame(async () => {
      overlayFrame = 0;
      const api = overlay, token = ++revision;
      if (!api || orientation !== 'landscape') return;
      try {
        const host = await api.getState();
        if (token !== revision || api !== overlay) return;
        overlayActive = host.active && host.userEnabled && !host.hinge;
        if (!overlayActive) {
          lastProposal = '';
          applyWidths(false);
          return;
        }
        // Measure the desired pad before constraining keys to the applied Host bounds.
        applyWidths(false);
        const rect = pad.getBoundingClientRect();
        const insets = {
          left: rect.left, top: rect.top,
          right: innerWidth - rect.right, bottom: innerHeight - rect.bottom
        };
        const display = api.toCss(host.displayBoundsPx);
        const input = api.toCss(host.inputBoundsPx);
        const availableLeft = display.left - input.left;
        const availableRight = input.right - display.right;
        // Keep the keys clear of the video even if the Host clamps the request.
        const limit = Math.min(1, availableLeft / insets.left, availableRight / insets.right);
        if (limit > 0 && limit < 1) applyWidths(false, limit);
        const key = JSON.stringify([innerWidth, innerHeight, devicePixelRatio, insets]);
        if (lastProposal === key) return;
        lastProposal = key;
        await api.requestLayout({mode: 'overlay', preferredInsetsCss: insets});
      } catch (error) {
        if (token !== revision) return;
        lastProposal = '';
        overlayActive = false;
        applyWidths(false);
        console.warn('Overlay', error.code);
      }
    });
  }

  window.SWingAPI?.on?.('layout', event => {
    if (!event.state?.active) lastProposal = '';
    syncOverlay();
  });
  window.addEventListener('resize', syncOverlay);

  let displaySession = 0;
  async function configureDisplay(active) {
    const session = ++displaySession;
    state.display = null;
    overlay = null;
    overlayActive = false;
    lastProposal = '';
    ++revision;
    applyWidths(false);
    const api = window.SWingAPI;
    if (!active || !api?.isAvailable) return;
    try {
      const info = await api.describe();
      if (session !== displaySession) return;
      if (info.permissions.approved.includes('swingrdp.display.overlay') && api.display.overlay) {
        overlay = api.display.overlay;
        syncOverlay();
      }
      if (!info.permissions.approved.includes('swingrdp.display.zoom')) return;
      state.display = new LocalDisplay(api.display);
      await state.display.sync();
    } catch (error) {
      console.warn('SWingAPI', error.code);
    }
  }

  const top = document.querySelector('#top');
  const bottom = document.querySelector('#bottom');
  const clicks = document.querySelector('#clicks');
  const portraitTop = ['Shift', 'Esc', 'Tab', 'Alt', '半/全', 'Ctrl', 'Backspace'];
  const portraitBottom = ['Space', '←', '↑', '切替', '↓', '→', 'Win', 'Enter'];
  const landscapeTop = ['Ctrl', 'Esc', 'Tab', '半/全', '↑', 'Win', 'Backspace', '→'];
  const landscapeBottom = ['Shift', 'Alt', 'Space', '切替', '左クリック', '右クリック', '↓', '←', 'Enter'];
  const labels = {Backspace: '⌫', 左クリック: '', 右クリック: ''};

  const dialog = document.querySelector('#settings');
  const form = dialog.querySelector('form');
  const fields = form.elements;
  const ranges = [...form.querySelectorAll('[type=range]')];
  const notice = dialog.querySelector('#notice');
  const gear = document.createElement('button');
  gear.type = 'button';
  gear.id = 'gear';
  gear.setAttribute('aria-label', '配列設定');
  gear.textContent = '⚙︎';
  const defaults = {letters: 100, scroll: 100, zoom: 100, scrollOn: true, zoomOn: true};
  const prefs = {portrait: {...defaults}, landscape: {...defaults}};
  const storageKey = 'layout1';
  const canSave = () => !sdk?.__sdk || sdk.hasPermission?.('storage.private');
  let orientation, edited = false;

  function applyWidths(schedule = true, scale = 1) {
    if (schedule && overlay && orientation === 'landscape') {
      syncOverlay();
      return;
    }
    const v = prefs[orientation];
    const style = document.querySelector('main').style;
    const max = orientation === 'portrait' ? 120 : overlayActive ? 140 : 100;
    const factor = value => Math.min(value, max) * scale / 100;
    const scroll = v.scrollOn ? factor(v.scroll) : 0;
    const zoom = v.zoomOn ? factor(v.zoom) : 0;
    style.setProperty('--letterScale', factor(v.letters));
    style.setProperty('--scrollScale', scroll);
    style.setProperty('--zoomScale', zoom);
    document.querySelector('#strip').hidden = !scroll;
    document.querySelector('#zoom').hidden = !zoom;
  }

  async function restore() {
    if (!canSave()) return;
    try {
      const saved = JSON.parse(sdk?.__sdk ? await sdk.storage.get(storageKey) : localStorage.getItem(storageKey));
      if (!saved || edited || dialog.open) return;
      for (const side of Object.keys(prefs)) {
        const v = saved[side];
        if (!v || typeof v.scrollOn !== 'boolean' || typeof v.zoomOn !== 'boolean') continue;
        if (ranges.every(r => Number.isFinite(v[r.name]) && v[r.name] >= +r.min &&
            v[r.name] <= (side === 'portrait' ? 120 : 140))) {
          for (const key of Object.keys(defaults)) prefs[side][key] = v[key];
        }
      }
      if (orientation) applyWidths();
    } catch { /* Settings are optional. */ }
  }

  function refresh() {
    for (const r of ranges) {
      r.disabled = r.name !== 'letters' && !fields[r.name + 'On'].checked;
      r.nextElementSibling.value = r.disabled ? 'オフ' : r.value + '%';
    }
  }
  function fill(v) {
    for (const r of ranges) {
      r.max = orientation === 'portrait' ? 120 : overlayActive ? 140 : 100;
      r.value = v[r.name];
    }
    fields.scrollOn.checked = v.scrollOn;
    fields.zoomOn.checked = v.zoomOn;
    refresh();
  }
  gear.onclick = () => {
    cancel('配列設定');
    fill(prefs[orientation]);
    document.querySelector('#heading').textContent = '配列設定 · ' + (orientation === 'portrait' ? '縦' : '横');
    notice.textContent = canSave() ? '' : '保存権限がないため今回のみ適用します';
    dialog.showModal();
  };
  form.oninput = refresh;
  document.querySelector('#reset').onclick = () => fill(defaults);
  document.querySelector('#dismiss').onclick = () => dialog.close();
  form.onsubmit = async event => {
    event.preventDefault();
    edited = true;
    const v = prefs[orientation];
    for (const r of ranges) v[r.name] = +r.value;
    v.scrollOn = fields.scrollOn.checked;
    v.zoomOn = fields.zoomOn.checked;
    applyWidths();
    if (canSave()) {
      try {
        const data = JSON.stringify(prefs);
        if (sdk?.__sdk) await sdk.storage.set(storageKey, data);
        else localStorage.setItem(storageKey, data);
      } catch {
        notice.textContent = '今回のみ適用しました。保存できませんでした。';
        return;
      }
    }
    dialog.close();
  };

  function layout(viewport) {
    const landscape = viewport.orientation === 'landscape';
    if (top.childElementCount && panel.classList.contains('landscape') === landscape) return;
    if (top.childElementCount) cancel('画面回転');
    dialog.close();
    ++revision;
    lastProposal = '';
    overlayActive = false;
    orientation = landscape ? 'landscape' : 'portrait';
    panel.classList.toggle('landscape', landscape);
    applyWidths(false);
    syncOverlay();
    const make = name => button(name, labels[name] ?? name);
    top.replaceChildren(...(landscape ? landscapeTop : portraitTop).map(make));
    top.children[landscape ? 3 : 2].after(gear);
    bottom.replaceChildren(...(landscape ? landscapeBottom : portraitBottom).map(make));
    clicks.replaceChildren();
    if (!landscape) clicks.append(button('左クリック', ''), button('右クリック', ''));
    panel.querySelector('[data-key="切替"]').textContent = state.layer ? '英字' : '記号';
    updateKeys();
  }

  if (sdk?.__sdk) {
    sdk.on('ready', event => {
      if (event.viewport) layout(event.viewport);
      restore();
      transport(event.transport.state);
    });
    sdk.on('viewport', layout);
    sdk.on('transport', event => transport(event.state));
    sdk.on('released', event => cancel(event.reason, false));
  }

  document.querySelector('#zoom').append(button('ズーム', ''));
  document.querySelector('#strip').append(button('スクロール', '↕'));
  document.querySelector('#pad').append(button('パッド', ''));
  if (sdk?.__sdk) {
    layout(sdk.viewport ?? {orientation: 'portrait'});
  } else {
    const media = matchMedia('(orientation: landscape)');
    const resize = () => layout({orientation: media.matches ? 'landscape' : 'portrait'});
    media.addEventListener('change', resize);
    resize();
    restore();
  }
  new ResizeObserver(draw).observe(canvas);
})();
