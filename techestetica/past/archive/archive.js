'use strict';

const photos = document.querySelector('#photos');
const publications = document.querySelector('#publications');
const filters = document.querySelector('.filters');
const search = filters.querySelector('input');
const select = filters.querySelector('select');
const empty = document.querySelector('.empty');
const shoots = [...photos.querySelectorAll('.shoot')];
const entries = [...publications.querySelectorAll('.entry')];
const sectionName = item => item.querySelector('h3, span').textContent;
const normalise = text => text.trim().toLowerCase().replaceAll('ё', 'е');

let visible = [];

function filter() {
  const query = normalise(search.value);
  const matches = text => normalise(text).includes(query);
  const selected = item => !select.value || select.value === sectionName(item);
  if (photos.hidden) {
    for (const entry of entries) {
      entry.hidden = !selected(entry) || !matches([...entry.children].map(node => node.textContent).join(' '));
    }
    empty.hidden = entries.some(entry => !entry.hidden);
  } else {
    visible = [];
    for (const shoot of shoots) {
      const start = visible.length;
      const name = sectionName(shoot);
      const included = selected(shoot);
      for (const link of shoot.querySelectorAll('a')) {
        link.hidden = !included || !matches(name + ' ' + link.title);
        if (!link.hidden) visible.push(link);
      }
      shoot.hidden = visible.length === start;
    }
    empty.hidden = visible.length > 0;
  }
}

function showSection() {
  document.querySelector('dialog[open]')?.close();
  const journal = location.hash === '#publications';
  photos.hidden = journal;
  publications.hidden = !journal;
  const active = journal ? publications : photos;
  for (const tab of document.querySelectorAll('.sections a')) {
    if (tab.hash === '#' + active.id) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  search.value = '';
  search.placeholder = journal ? 'Поиск по публикациям' : 'Съёмка или имя файла';
  select.setAttribute('aria-label', journal ? 'Рубрика' : 'Съёмка');
  select.replaceChildren(new Option(journal ? 'Все рубрики' : 'Все съёмки', ''));
  for (const name of new Set((journal ? entries : shoots).map(sectionName))) {
    select.add(new Option(name));
  }
  filters.hidden = false;
  filter();
}

search.addEventListener('input', filter);
select.addEventListener('change', filter);
empty.querySelector('button').onclick = () => {
  search.value = select.value = '';
  filter();
  search.focus();
};
window.addEventListener('hashchange', showSection);
showSection();

const viewer = document.querySelector('dialog');
const preview = viewer.querySelector('img');
const original = viewer.querySelector('a');
let current = 0;
function showPhoto(position) {
  current = (position + visible.length) % visible.length;
  const link = visible[current];
  const image = link.querySelector('img');
  preview.src = image.src;
  preview.alt = image.alt;
  original.href = link.href;
  viewer.querySelector('span').textContent = image.alt + ' · ' + link.title;
  viewer.querySelector('.previous').hidden = viewer.querySelector('.next').hidden = visible.length === 1;
  if (!viewer.open) viewer.showModal();
}
photos.addEventListener('click', event => {
  const link = event.target.closest('.thumbnails a');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  showPhoto(visible.indexOf(link));
});
viewer.querySelector('.dismiss').onclick = () => viewer.close();
viewer.querySelector('.previous').onclick = () => showPhoto(current - 1);
viewer.querySelector('.next').onclick = () => showPhoto(current + 1);
viewer.onkeydown = event => {
  if (event.key === 'ArrowLeft') showPhoto(current - 1);
  if (event.key === 'ArrowRight') showPhoto(current + 1);
};
viewer.onclick = event => {
  if (event.target === viewer) viewer.close();
};
