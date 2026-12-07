import { topic } from '../data/topic5.js';
import { getLevel, resetAll } from './store.js';

const list = document.querySelector('#levels');
list.innerHTML = topic.lessons.map((l) => {
  const p = getLevel(l.id);
  let status = 'Coming soon';
  if (l.ready) status = p.done ? `Complete · ${p.bestAccuracy ?? p.accuracy}% first try · ${p.date}` : p.max ? 'In progress' : 'Not started';
  const inner = `<span class="num">${l.id}</span><span class="name">${l.title}</span><span class="status ${p.done ? 'done' : ''}">${status}</span>`;
  return l.ready
    ? `<li><a class="level" href="levels/${l.id}.html">${inner}</a></li>`
    : `<li><div class="level off" aria-disabled="true">${inner}</div></li>`;
}).join('');

document.querySelector('#reset').addEventListener('click', () => {
  if (confirm('Erase all saved progress on this device?')) {
    resetAll();
    location.reload();
  }
});
