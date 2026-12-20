const main = document.querySelector('main');
const chooser = document.createElement('div');
chooser.id = 'compare';
main.append(chooser);
for (const label of ['A 下段', 'B 上下']) {
  const option = document.createElement('button');
  option.textContent = label;
  option.onclick = () => {
    const split = label.startsWith('B');
    main.classList.toggle('split', split);
    for (const item of chooser.children) item.setAttribute('aria-pressed', item === option);
  };
  chooser.append(option);
}
chooser.firstChild.click();

function placeKeys() {
  if (!document.querySelector('#panel.landscape')) return;
  const keys = [...document.querySelectorAll('.aux button')];
  const slots = [1, 2, 3, 4, 1, 2, 3, 4, 13, 15, 14, 14, 16, 17, 15, 16, 17];
  const upper = ['Esc', 'Tab', '半/全', 'Shift', '←', '↑', '↓', '→'];
  keys.forEach((key, i) => {
    key.style.setProperty('--x', slots[i]);
    key.style.setProperty('--y', upper.includes(key.dataset.key) ? 1 : 3);
  });
}
new MutationObserver(placeKeys).observe(document.querySelector('#bottom'), {childList: true});
placeKeys();
