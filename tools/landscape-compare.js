const main = document.querySelector('main');
const chooser = document.createElement('div');
chooser.id = 'compare';
main.append(chooser);
let arrowsBelow = false;

function placeKeys() {
  if (!document.querySelector('#panel.landscape')) return;
  const keys = new Map([...document.querySelectorAll('.aux button')].map(key => [key.dataset.key, key]));
  const place = (names, row, start) => names.forEach((name, i) => {
    const key = keys.get(name);
    key.style.setProperty('--x', start + i);
    key.style.setProperty('--y', row);
  });
  place(['Shift', 'Esc', 'Tab', '半/全'], 1, 1);
  place(['Ctrl', 'Alt', 'Space', '切替'], 3, 1);
  place(['←', '→'], 1, 16);
  place(['Win', 'Enter', 'Backspace'], 3, 15);
  place(['↑', '↓'], arrowsBelow ? 3 : 1, arrowsBelow ? 13 : 14);
}

for (const label of ['↑↓ 上段', '↑↓ 下段']) {
  const option = document.createElement('button');
  option.textContent = label;
  option.onclick = () => {
    arrowsBelow = option === chooser.lastChild;
    for (const item of chooser.children) item.setAttribute('aria-pressed', item === option);
    placeKeys();
  };
  chooser.append(option);
}
new MutationObserver(placeKeys).observe(document.querySelector('#bottom'), {childList: true});
chooser.firstChild.click();
