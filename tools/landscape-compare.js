function placeKeys() {
  if (!document.querySelector('#panel.landscape')) return;
  const keys = new Map([...document.querySelectorAll('.aux button')].map(key => [key.dataset.key, key]));
  const place = (names, row, start) => names.forEach((name, i) => {
    const key = keys.get(name);
    key.style.setProperty('--x', start + i);
    key.style.setProperty('--y', row);
  });
  place(['Shift', 'Esc', 'Tab', '半/全'], 1, 1);
  place(['↑', '←', '→'], 1, 8);
  place(['Ctrl', 'Alt', 'Space', '切替', '左クリック', '右クリック', 'Win', '↓', 'Enter', 'Backspace'], 3, 1);
  for (const name of ['左クリック', '右クリック']) {
    keys.get(name).textContent = '';
  }
}
new MutationObserver(placeKeys).observe(document.querySelector('#bottom'), {childList: true});
placeKeys();
