import { collection } from './collection.js';

const $ = selector => document.querySelector(selector);
const gallery = $('.collection');
const viewer = $('dialog');
const editor = $('dialog form');
const records = [];
let current = 0;
let noticeTimer;

function toggle(selector, className) {
  const button = $(selector);
  button.onclick = () => {
    const off = gallery.classList.toggle(className);
    button.setAttribute('aria-checked', String(!off));
  };
}
toggle('#fit', 'cropped');
toggle('#captions', 'no-captions');

function notice(message) {
  const el = $('#notice');
  el.textContent = message;
  el.showPopover();
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => el.hidePopover(), 3500);
}

function show(index) {
  current = (index + records.length) % records.length;
  const item = records[current];
  const image = $('dialog img');
  image.src = item.src;
  image.alt = item.alt;
  const showCaptions = !gallery.classList.contains('no-captions');
  const description = $('.description');
  description.replaceChildren();
  if (showCaptions && !item.local) {
    const split = item.caption.lastIndexOf('\n') + 1;
    const credit = document.createElement('a');
    credit.textContent = item.caption.slice(split);
    credit.href = item.source;
    credit.target = '_blank';
    credit.rel = 'noopener noreferrer';
    description.append(item.caption.slice(0, split), credit);
  }
  editor.hidden = !item.local || !showCaptions;
  $('textarea').value = item.caption;
  $('.prev').hidden = $('.next').hidden = records.length < 2;
  if (!viewer.open) viewer.showModal();
}

function add(item) {
  const figure = document.createElement('figure');
  const button = document.createElement('button');
  const image = new Image();
  const caption = document.createElement('figcaption');
  item.figure = figure;
  button.className = 'frame';
  button.type = 'button';
  image.alt = item.alt;
  image.decoding = 'async';
  if (records.length >= 10) image.loading = 'lazy';
  image.src = item.thumb || item.src;
  caption.textContent = item.caption;
  button.append(image);
  button.onclick = () => show(records.indexOf(item));
  figure.append(button, caption);
  records.push(item);
  gallery.insertBefore(figure, $('#add'));
}
collection.forEach(add);

$('.close').onclick = () => viewer.close();
$('.prev').onclick = () => show(current - 1);
$('.next').onclick = () => show(current + 1);
viewer.onclick = event => {
  if (event.target !== viewer) return;
  const r = viewer.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) viewer.close();
};
viewer.onkeydown = event => {
  if (event.target.tagName === 'TEXTAREA') return;
  if (event.key === 'ArrowLeft') show(current - 1);
  if (event.key === 'ArrowRight') show(current + 1);
};

// The public collection is read-only. Additions stay in this browser.
const store = new Promise(resolve => {
  const request = indexedDB.open('photo-select', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('photos', { autoIncrement: true });
  request.onerror = () => resolve(null);
  request.onsuccess = () => resolve(request.result);
}).catch(() => null);

async function local(action) {
  const db = await store;
  if (!db) throw Error();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('photos', 'readwrite');
    const req = action(tx.objectStore('photos'));
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
  });
}

function addLocal(file, caption, key) {
  add({ local: true, file, caption, key, src: URL.createObjectURL(file), alt: file.name });
}

async function restore() {
  const db = await store;
  if (!db) return;
  const req = db.transaction('photos').objectStore('photos').openCursor();
  req.onsuccess = () => {
    const cursor = req.result;
    if (!cursor) return;
    addLocal(cursor.value.file, cursor.value.caption, cursor.key);
    cursor.continue();
  };
}
restore();

async function importPhotos(files) {
  let failed = false;
  let temporary = false;
  let first;
  for (const file of files) {
    if (!/^image\/(jpeg|png|webp|avif|gif)$/.test(file.type)) { failed = true; continue; }
    try {
      const bitmap = await createImageBitmap(file);
      bitmap.close();
    } catch { failed = true; continue; }
    const caption = file.name.replace(/\.[^.]+$/, '');
    let key;
    try { key = await local(table => table.add({ file, caption })); }
    catch { temporary = true; }
    addLocal(file, caption, key);
    first ??= records.at(-1);
  }
  first?.figure.scrollIntoView({ block: 'nearest' });
  if (temporary) notice('Недостаточно места для сохранения. Фото доступны до перезагрузки.');
  else if (failed) notice('Не удалось открыть часть файлов. Поддерживаются JPEG, PNG, GIF, WebP и AVIF.');
  else if (first) notice('Фото добавлены в этом браузере. Нажмите на фото, чтобы изменить подпись.');
}

editor.onsubmit = async event => {
  event.preventDefault();
  const item = records[current];
  const caption = $('textarea').value.trim();
  if (item.key !== undefined) {
    try { await local(table => table.put({ file: item.file, caption }, item.key)); }
    catch { notice('Не удалось сохранить подпись в браузере'); return; }
  }
  item.caption = caption;
  item.figure.querySelector('figcaption').textContent = caption;
  viewer.close();
};
$('.remove').onclick = async () => {
  const item = records[current];
  if (!item.local || !confirm('Удалить добавленную фотографию из этой подборки?')) return;
  if (item.key !== undefined) {
    try { await local(table => table.delete(item.key)); }
    catch { notice('Не удалось удалить фото'); return; }
  }
  viewer.close();
  URL.revokeObjectURL(item.src);
  item.figure.remove();
  records.splice(records.indexOf(item), 1);
};
$('#add').onclick = () => $('#files').click();
$('#files').onchange = e => {
  importPhotos([...e.target.files]);
  e.target.value = '';
};
document.ondragover = event => {
  if (!event.dataTransfer.types.includes('Files')) return;
  event.preventDefault();
  if (!viewer.open) gallery.classList.add('drag');
};
document.ondragleave = event => {
  if (!event.relatedTarget) gallery.classList.remove('drag');
};
document.ondrop = event => {
  event.preventDefault();
  gallery.classList.remove('drag');
  if (!viewer.open) importPhotos([...event.dataTransfer.files]);
};
