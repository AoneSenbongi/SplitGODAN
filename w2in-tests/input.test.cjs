const assert = require('node:assert/strict');
const {test} = require('node:test');
require('../godan-w2in/content/input.js');

function setup() {
  const events = [];
  const state = new GodanInput(event => events.push(event));
  return {state, events};
}

const key = (name, code, down) => ({type: 'key', name, code, down});
const button = (name, button, down) => ({type: 'button', name, button, down});
const move = (id, x, y) => new Map([[id, {x, y}]]);

test('drag forwards button down, motion and up regardless of finger arrival order', () => {
  for (const [name, side] of [['左クリック', 'left'], ['右クリック', 'right']]) {
    for (const reversed of [false, true]) {
      const {state, events} = setup();
      const pad = () => state.down(12, 'パッド', 20, 20);
      const click = () => state.down(5, name, 5, 20);
      (reversed ? pad : click)();
      (reversed ? click : pad)();
      state.move(move(12, 40, 20));
      state.up(12, 40, 20);
      state.up(5, 5, 20);
      assert.deepEqual(events, [button(name, side, true), {type: 'move', dx: 45, dy: 0}, button(name, side, false)]);
    }
  }
});

test('Ctrl/Shift are held through character commit regardless of finger arrival order', () => {
  for (const [modifier, scan] of [['Ctrl', 29], ['Shift', 42], ['Alt', 56]]) {
    for (const reversed of [false, true]) {
      const {state, events} = setup();
      const mod = () => state.down(11, modifier, 0, 0);
      const character = () => state.down(2, 'a', 30, 30);
      (reversed ? character : mod)();
      (reversed ? mod : character)();
      state.up(2, 30, 30);
      state.up(11, 0, 0);
      assert.deepEqual(events, [key(modifier, scan, true), key('a', 30, true), key('a', 30, false), key(modifier, scan, false)]);
    }
  }
});

test('cancel releases each held input once and drops pending letter and stale up events', () => {
  const {state, events} = setup();
  state.down(6, 'Ctrl', 110, 10);
  state.down(8, 'Ctrl', 110, 10);
  state.down(10, '左クリック', 10, 10);
  state.down(3, 'a', 4, 4);
  state.cancel('pointercancel');
  state.up(3, 4, 4);
  assert.equal(state.touches.size, 0);
  assert.deepEqual(events, [
    key('Ctrl', 29, true), button('左クリック', 'left', true),
    {type: 'cancel', reason: 'pointercancel'}, key('Ctrl', 29, false), button('左クリック', 'left', false)
  ]);
});

test('strip retains its role outside its boundary and two fingers on the pad scroll', () => {
  const {state, events} = setup();
  state.down(10, 'スクロール', 6, 10);
  state.move(move(10, 240, 30));
  state.up(10, 240, 30);
  state.down(3, 'パッド', 32, 40);
  state.down(5, 'パッド', 70, 40);
  state.move(new Map([[3, {x: 32, y: 45}], [5, {x: 70, y: 55}]]));
  state.up(3, 32, 45);
  state.move(move(5, 80, 55));
  assert.deepEqual(events, [
    {type: 'wheel', dx: 0, dy: 60}, {type: 'wheel', dx: 0, dy: 30}, {type: 'move', dx: 22, dy: 0}
  ]);
});

test('romaji, conversion, commit and deletion use physical Set-1 events', () => {
  const {state, events} = setup();
  for (const name of ['k', 'a', 'Space', 'Enter', 'Backspace']) {
    state.down(4, name, 5, 5);
    state.up(4, 5, 5);
  }
  assert.deepEqual(events.map(event => [event.type, event.code, event.down]), [37, 30, 57, 28, 14]
    .flatMap(code => [['key', code, true], ['key', code, false]]));
});

test('voiced and semi-voiced flicks, paired brackets, layer switches', () => {
  const {state, events} = setup();
  const tap = (name, dx = 0) => {
    state.down(4, name, 25, 25);
    state.up(4, 25 + dx, 25);
  };
  tap('k', 20);
  tap('h', -20);
  tap('y', -20);
  tap('w', -20);
  state.down(4, 'a', 25, 25);
  state.up(4, 25, 45);
  tap('切替');
  assert.equal(state.keys()[0], '!');
  tap('!');
  tap('次頁');
  assert.equal(state.keys()[2], ';');
  tap(';');
  tap('切替');
  assert.equal(state.keys()[0], 'a');
  assert.deepEqual(events, [
    key('g', 34, true), key('g', 34, false), key('p', 25, true), key('p', 25, false),
    {type: 'text', text: '()'}, key('←', 75, true), key('←', 75, false),
    {type: 'text', text: '「」'}, key('←', 75, true), key('←', 75, false),
    key('7', 8, true), key('7', 8, false), {type: 'text', text: '!'}, {type: 'text', text: ';'}
  ]);
});

test('a short pad tap clicks once without emitting pointer movement', () => {
  const {state, events} = setup();
  state.down(2, 'パッド', 20, 20, 0);
  state.move(move(2, 22, 21));
  state.up(2, 22, 21, 80);
  assert.deepEqual(events, [button('左クリック', 'left', true), button('左クリック', 'left', false)]);
});

test('drag, long press, two-finger touch and cancellation do not click', () => {
  const {state, events} = setup();
  state.down(2, 'パッド', 20, 20, 0);
  state.move(move(2, 35, 20));
  state.up(2, 35, 20, 80);
  state.down(2, 'パッド', 20, 20, 100);
  state.up(2, 20, 20, 500);
  state.down(2, 'パッド', 20, 20, 600);
  state.down(3, 'パッド', 40, 20, 625);
  state.up(3, 40, 20, 650);
  state.up(2, 20, 20, 700);
  state.down(2, 'パッド', 20, 20, 800);
  state.cancel('pointercancel');
  state.up(2, 20, 20, 830);
  assert.deepEqual(events.map(event => event.type), ['move', 'cancel']);
});

test('a Shift tap arms only the next key and clears on cancellation', () => {
  const {state, events} = setup();
  const tap = name => {
    state.down(3, name, 10, 10);
    state.up(3, 10, 10);
  };
  tap('Shift');
  assert.equal(state.armedModifiers.has('Shift'), true);
  tap('a');
  assert.equal(state.armedModifiers.has('Shift'), false);
  tap('k');
  tap('Shift');
  state.cancel('blur');
  assert.equal(state.armedModifiers.has('Shift'), false);
  assert.deepEqual(events.filter(event => event.type !== 'cancel'), [
    key('Shift', 42, true), key('a', 30, true), key('a', 30, false),
    key('Shift', 42, false), key('k', 37, true), key('k', 37, false)
  ]);
});

test('a held Shift chord does not arm the following key', () => {
  const {state} = setup();
  state.down(11, 'Shift', 0, 0);
  state.down(2, 'a', 10, 10);
  state.up(2, 10, 10);
  state.up(11, 0, 0);
  assert.equal(state.armedModifiers.has('Shift'), false);
});

test('flick hints come from the active layout', () => {
  const {state} = setup();
  assert.deepEqual(state.hints('h'), ['f', 'p', 'b', '9']);
  assert.deepEqual(state.hints('r'), ['?', '。', '!', '、']);
  state.down(1, '切替', 0, 0);
  state.up(1, 0, 0);
  assert.deepEqual(state.hints('h'), []);
});

test('all ten digits are available by down flick and R keeps its punctuation', () => {
  const {state, events} = setup();
  for (const name of ['n', 'u', 't', 'y', 'i', 's', 'm', 'a', 'k', 'h', 'r']) {
    state.down(1, name, 0, 0);
    state.up(1, 0, 20);
  }
  assert.deepEqual(events.filter(event => event.down).map(event => event.name), [...'0123456789']);
  assert.deepEqual(events.at(-1), {type: 'text', text: '、'});
});

test('Ctrl and Alt taps combine for the next key and each releases once', () => {
  const {state, events} = setup();
  for (const name of ['Ctrl', 'Alt', 'Tab', 'a']) {
    state.down(1, name, 0, 0);
    state.up(1, 0, 0);
  }
  assert.deepEqual(events, [
    key('Ctrl', 29, true), key('Alt', 56, true), key('Tab', 15, true), key('Tab', 15, false),
    key('Alt', 56, false), key('Ctrl', 29, false), key('a', 30, true), key('a', 30, false)
  ]);
});
test('Space left of W sends one Space down and up', () => {
  const {state, events} = setup();
  assert.deepEqual(state.keys().slice(-3), ['o', 'Space', 'w']);
  state.down(1, state.keys()[13], 0, 0);
  state.up(1, 0, 0);
  assert.deepEqual(events, [key('Space', 57, true), key('Space', 57, false)]);
});

test('Windows key sends scan code 91 from the auxiliary row', () => {
  const {state, events} = setup();

  state.down(1, 'Win', 0, 0);
  state.up(1, 0, 0);
  assert.deepEqual(events, [key('Win', 91, true), key('Win', 91, false)]);
});

test('Win has no flick hints or zoom shortcuts', () => {
  for (const [x, y] of [[0, -20], [0, 20], [-20, 0]]) {
    const {state, events} = setup();
    assert.deepEqual(state.hints('Win'), []);
    state.down(1, 'Win', 0, 0);
    state.up(1, x, y);
    assert.deepEqual(events, [key('Win', 91, true), key('Win', 91, false)]);
  }
});

test('spreading and pinching on the pad zoom without scrolling', () => {
  const {state, events} = setup();
  state.down(1, 'パッド', 20, 50);
  state.down(2, 'パッド', 70, 50);
  state.move(new Map([[1, {x: 14, y: 50}], [2, {x: 76, y: 50}]]));
  state.move(new Map([[1, {x: 29, y: 50}], [2, {x: 61, y: 50}]]));
  state.up(2, 61, 50);
  state.up(1, 29, 50);
  assert.deepEqual(events, [
    key('Win', 91, true), key('拡大', 78, true), key('拡大', 78, false), key('Win', 91, false),
    key('Win', 91, true), key('縮小', 74, true), key('縮小', 74, false), key('Win', 91, false)
  ]);
});

test('parallel two-finger motion keeps scrolling after gesture selection', () => {
  const {state, events} = setup();
  state.down(1, 'パッド', 20, 50);
  state.down(2, 'パッド', 70, 50);
  state.move(new Map([[1, {x: 20, y: 63}], [2, {x: 70, y: 63}]]));
  state.move(new Map([[1, {x: 5, y: 75}], [2, {x: 90, y: 75}]]));
  assert.deepEqual(events, [{type: 'wheel', dx: 0, dy: 39}, {type: 'wheel', dx: 0, dy: 36}]);
});

test('two fingers pan after zoom-in, then return to scroll after zooming back out', () => {
  const {state, events} = setup();
  state.down(1, 'ズーム', 30, 80);
  state.move(move(1, 30, 20));
  state.up(1, 30, 20);
  events.length = 0;
  state.down(1, 'パッド', 20, 50);
  state.down(2, 'パッド', 70, 50);
  state.move(new Map([[1, {x: 45, y: 50}], [2, {x: 95, y: 50}]]));
  state.move(new Map([[1, {x: 45, y: 75}], [2, {x: 95, y: 75}]]));
  state.up(1, 45, 75);
  state.up(2, 95, 75);
  assert.deepEqual(events, [['→', 77], ['↓', 80]].flatMap(([name, code]) =>
    [key('Ctrl', 29, true), key('Alt', 56, true), key(name, code, true), key(name, code, false),
      key('Alt', 56, false), key('Ctrl', 29, false)]));
  state.down(1, 'ズーム', 30, 20);
  state.move(move(1, 30, 140));
  state.up(1, 30, 140);
  events.length = 0;
  state.down(1, 'パッド', 20, 50);
  state.down(2, 'パッド', 70, 50);
  state.move(new Map([[1, {x: 20, y: 70}], [2, {x: 70, y: 70}]]));
  assert.deepEqual(events, [{type: 'wheel', dx: 0, dy: 60}]);
});

require('../godan-w2in/content/display.js');

test('local pinch, diagonal pan and reset never send Windows shortcuts', async t => {
  const {state, events} = setup();
  const calls = [];
  globalThis.innerWidth = 400;
  globalThis.innerHeight = 300;
  t.after(() => {
    delete globalThis.innerWidth;
    delete globalThis.innerHeight;
  });
  state.display = new LocalDisplay({
    zoomBy: factor => calls.push(['zoom', factor]),
    panBy: (x, y) => calls.push(['pan', x, y]),
    reset: () => calls.push(['reset'])
  });
  state.down(1, 'パッド', 20, 50);
  state.down(2, 'パッド', 70, 50);
  state.move(new Map([[1, {x: 10, y: 50}], [2, {x: 80, y: 50}]]));
  state.up(2, 80, 50);
  state.up(1, 10, 50);
  state.down(1, 'パッド', 20, 50);
  state.down(2, 'パッド', 70, 50);
  state.move(new Map([[1, {x: 60, y: 20}], [2, {x: 110, y: 20}]]));
  state.up(1, 60, 20);
  state.up(2, 110, 20);
  await new Promise(resolve => setTimeout(resolve, 120));
  state.down(1, 'ズーム', 30, 20);
  state.move(move(1, 30, 140));
  state.up(1, 30, 140);
  await new Promise(resolve => setTimeout(resolve, 60));
  assert.deepEqual(calls, [['zoom', 1.4], ['pan', 0.1, -0.1], ['reset']]);
  assert.equal(state.display.scale, 1);
  assert.deepEqual(events, []);
});

test('local zoom merges factors, retries rate limits and drops cancelled requests', async () => {
  const factors = [];
  const display = new LocalDisplay({
    zoomBy(factor) {
      factors.push(factor);
      if (factors.length === 1) throw {code: 'RATE_LIMITED'};
    }
  });
  display.zoom(1.5);
  display.zoom(2);
  await new Promise(resolve => setTimeout(resolve, 300));
  display.zoom(0.5);
  display.cancel();
  await new Promise(resolve => setTimeout(resolve, 60));
  assert.deepEqual(factors, [2, 2, 1.5]);
});

test('double Shift enables Caps Lock and one tap clears it without latching Shift', () => {
  const {state, events} = setup();
  for (const start of [0, 120, 900]) {
    state.down(1, 'Shift', 0, 0, start);
    state.up(1, 0, 0, start + 40);
    if (start === 120) assert.equal(state.capsLock, true);
  }
  assert.equal(state.capsLock, false);
  assert.equal(state.armedModifiers.size, 0);
  assert.deepEqual(events, [true, false, true, false].map(down => key('CapsLock', 58, down)));
});

test('slow Shift taps, intervening keys and cancellation do not toggle Caps Lock', () => {
  const {state, events} = setup();
  function tap(name, time) {
    state.down(1, name, 0, 0, time);
    state.up(1, 0, 0, time + 40);
  }
  tap('Shift', 0);
  tap('Shift', 500);
  tap('Shift', 600);
  tap('Ctrl', 700);
  tap('Shift', 800);
  tap('Shift', 900);
  state.cancel('cancel');
  tap('Shift', 1000);
  assert.equal(events.some(event => event.name === 'CapsLock'), false);
  assert.equal(state.armedModifiers.has('Shift'), true);
});

test('long press repeats letters and editing keys without a trailing tap', t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  for (const name of ['a', 'Backspace', 'Space', '→']) {
    const {state, events} = setup();
    state.down(1, name, 0, 0);
    t.mock.timers.tick(449);
    assert.equal(events.length, 0);
    t.mock.timers.tick(1);
    t.mock.timers.tick(70);
    state.up(1, 0, 0);
    t.mock.timers.tick(500);
    assert.deepEqual(events.map(e => [e.name, e.down]),
      [[name, true], [name, false], [name, true], [name, false]]);
  }
});

test('held flicks repeat the selected digit and stop on cancel', t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const {state, events} = setup();
  state.down(1, 'k', 0, 0);
  state.move(move(1, 0, 25));
  t.mock.timers.tick(450);
  t.mock.timers.tick(70);
  state.cancel('blur');
  t.mock.timers.tick(500);
  assert.deepEqual(events.filter(e => e.down).map(e => e.name), ['8', '8']);
});

test('zoom strip follows vertical travel outside the strip until cancellation', () => {
  const {state, events} = setup();
  const factors = [];
  state.display = {zoom: factor => factors.push(factor), cancel() {}};
  state.down(1, 'ズーム', 270, 150);
  state.move(move(1, 120, 30));
  state.move(move(1, 300, 150));
  state.cancel('pointercancel');
  state.move(move(1, 300, 30));
  assert.deepEqual(factors, [2, 0.5]);
  assert.deepEqual(events, [{type: 'cancel', reason: 'pointercancel'}]);
});

test('zoom strip taps send nothing and fallback slides use Magnifier shortcuts', () => {
  const {state, events} = setup();
  state.down(1, 'ズーム', 270, 100);
  state.up(1, 270, 100);
  assert.deepEqual(events, []);
  state.down(1, 'ズーム', 270, 100);
  state.move(move(1, 270, 50));
  state.move(move(1, 270, 100));
  state.up(1, 270, 100);
  assert.deepEqual(events.map(event => event.name),
    ['Win', '拡大', '拡大', 'Win', 'Win', '縮小', '縮小', 'Win']);
});

test('holding Shift with a letter preserves Caps until a solo tap', () => {
  const {state, events} = setup();
  for (const time of [0, 120]) {
    state.down(1, 'Shift', 0, 0, time);
    state.up(1, 0, 0, time + 40);
  }
  state.down(1, 'Shift', 0, 0);
  state.down(2, 'a', 0, 0);
  state.up(2, 0, 0);
  state.up(1, 0, 0);
  assert.equal(state.capsLock, true);
  state.down(1, 'Shift', 0, 0);
  state.up(1, 0, 0);
  state.down(2, 'k', 0, 0);
  state.up(2, 0, 0);
  assert.deepEqual(events.filter(e => e.down).map(e => e.name),
    ['CapsLock', 'Shift', 'a', 'CapsLock', 'k']);
});
