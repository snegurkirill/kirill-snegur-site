import { projects } from './projects.js';

const $ = selector => document.querySelector(selector);
const asset = (name, small = false) => '../../assets/tamed-form-site/' + name + (small ? '-sm' : '') + '.webp';
const number = n => String(n).padStart(2, '0');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const home = $('#home');
const grid = $('.grid');
const categories = { landscape: 'Ландшафт', gardens: 'Сады', culture: 'Культура' };

// Repeat the leading frames beyond the last project for a seamless return to the start.
const slides = [...projects, ...projects.slice(0, 5)];
slides.forEach((project, index) => {
  const slide = document.createElement('a');
  slide.className = 'slide';
  slide.href = '#' + project.slug;
  slide.draggable = false;
  if (index >= projects.length) {
    slide.tabIndex = -1;
    slide.setAttribute('aria-hidden', 'true');
  }
  slide.innerHTML = `<img src="${asset(project.cover)}" alt="" draggable="false"
    loading="${index < 3 ? 'eager' : 'lazy'}">
    <span class="caption"><span>( ${number(index % projects.length + 1)}/${projects.length} )</span>${project.title}</span>`;
  slide.onpointermove = event => {
    const rect = slide.getBoundingClientRect();
    slide.style.setProperty('--x', event.clientX - rect.left + 'px');
    slide.style.setProperty('--y', event.clientY - rect.top + 'px');
  };
  home.append(slide);
});

// Native horizontal scrolling handles touch and trackpads. Translate vertical mouse wheels.
home.addEventListener('wheel', event => {
  if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
  event.preventDefault();
  home.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 18 : 1);
}, { passive: false });

let drag;
home.onpointerdown = event => {
  if (event.pointerType === 'mouse' && event.button === 0)
    drag = { start: event.clientX, scroll: home.scrollLeft };
};
home.onpointermove = event => {
  if (!drag || !event.buttons) return;
  const delta = event.clientX - drag.start;
  if (!home.hasPointerCapture(event.pointerId) && Math.abs(delta) > 5) {
    home.setPointerCapture(event.pointerId);
    home.classList.add('dragging');
  }
  if (home.hasPointerCapture(event.pointerId)) home.scrollLeft = drag.scroll - delta;
};
function release() {
  drag = null;
  home.classList.remove('dragging');
}
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
const firstRepeat = home.children[projects.length];
const position = slide => slide.offsetLeft - home.firstElementChild.offsetLeft;
function move(direction) {
  const positions = [...home.children].slice(0, projects.length + 1).map(position);
  if (direction < 0) positions.reverse();
  const target = positions.find(x => (x - home.scrollLeft) * direction > 2);
  home.scrollTo({
    left: target ?? (direction > 0 ? 0 : position(home.children[projects.length - 1])),
    behavior: reducedMotion.matches ? 'instant' : 'smooth'
  });
}

let advance;
function scheduleSlide() {
  clearTimeout(advance);
  if (home.hidden || document.hidden || reducedMotion.matches || !sections.hidden) return;
  advance = setTimeout(() => {
    if (!drag && !home.matches(':active, :focus-visible, :has(:focus-visible)')) move(1);
    scheduleSlide();
  }, 4200);
}
home.addEventListener('scroll', () => {
  const end = position(firstRepeat);
  if (end && home.scrollLeft >= end - 1 && !drag) {
    home.scrollLeft = Math.max(0, home.scrollLeft - end);
  }
  scheduleSlide();
}, {passive: true});
for (const event of ['pointerdown', 'pointerup', 'wheel']) {
  home.addEventListener(event, scheduleSlide, {passive: true});
}
document.addEventListener('visibilitychange', scheduleSlide);
reducedMotion.addEventListener('change', scheduleSlide);
window.addEventListener('keydown', event => {
  if (home.hidden || !sections.hidden || event.altKey || event.metaKey || event.ctrlKey) return;
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  move(event.key === 'ArrowRight' ? 1 : -1);
});

// Keep different views of the same project in separate parts of the contact sheet.
const works = [0, 5, 9].flatMap((offset, view) => projects.map((_, index) => {
  const project = projects[(index + offset) % projects.length];
  const photos = project.photos.filter(name => !/-(plan|scheme)-/.test(name));
  const name = [project.cover, photos[0], photos.at(-1)][view];
  return {project, name};
}));
let activeGrid;
let sequence;
function displayWorks(page) {
  if (activeGrid === page) return;
  activeGrid = page;
  clearTimeout(sequence);
  grid.replaceChildren();
  $('.label').textContent = '';
  grid.dataset.section = page;
  const frames = [];
  for (const {project, name} of works) {
    if (page !== 'works' && categories[page] !== project.category) continue;
    const tile = document.createElement('a');
    tile.href = '#' + project.slug;
    tile.className = 'tile';
    tile.setAttribute('aria-label', project.title);
    const image = new Image();
    image.alt = '';
    image.src = asset(name, true);
    tile.append(image);
    tile.onmouseenter = tile.onfocus = () => {
      for (const item of grid.querySelectorAll('.tile')) {
        item.classList.toggle('related', item.hash === tile.hash);
      }
      $('.label').textContent = project.title;
    };
    tile.onmouseleave = tile.onblur = () => { $('.label').textContent = ''; };
    grid.append(tile);
    frames.push({tile, ready: image.decode().catch(() => {})});
  }
  // Start with just the corner marks. Never overtake an image still being decoded.
  async function step() {
    const frame = frames.shift();
    await frame.ready;
    if (!frame.tile.isConnected) return;
    frame.tile.classList.add('ready');
    if (frames.length) sequence = setTimeout(step, 55);
  }
  if (reducedMotion.matches) frames.forEach(({tile}) => tile.classList.add('ready'));
  else sequence = setTimeout(step, 180);
}

function displayProject(project) {
  const group = categories[activeGrid] === project.category ? project.category : null;
  const list = group ? projects.filter(p => p.category === group) : projects;
  const next = list[(list.indexOf(project) + 1) % list.length];
  const back = group ? '#' + activeGrid : '#works';
  $('#project').innerHTML = `
    <div class="intro">
      <div>
        <a href="${back}" class="back">← ${group || 'Все проекты'}</a>
        <h1>${project.title}</h1>
        <div class="meta">${project.category} · ${project.year}<br>${project.meta}</div>
      </div>
      <div class="copy">${project.paragraphs.map(p => `<p>${p}</p>`).join('')}</div>
    </div>
    <div class="gallery">
      ${[project.cover, ...project.photos].map(name =>
        `<img src="${asset(name)}" alt="${project.title}" loading="lazy">`).join('')}
    </div>
    <div class="end"><a href="${back}">${group || 'Все проекты'}</a><a href="#${next.slug}">${next.title} →</a></div>`;
}

const toggle = $('.toggle');
const sections = $('#sections');
const footer = $('footer');
function fitMenu() {
  if (sections.hidden) return;
  footer.classList.remove('expanded');
  const fullscreen = sections.offsetWidth + toggle.offsetWidth > $('.menu').clientWidth;
  footer.classList.toggle('expanded', fullscreen);
  $('main').inert = fullscreen;
}
window.addEventListener('resize', fitMenu);
document.fonts.ready.then(fitMenu);
function closeMenu() {
  sections.hidden = true;
  footer.classList.remove('expanded');
  $('main').inert = false;
  toggle.setAttribute('aria-expanded', 'false');
  scheduleSlide();
}
toggle.onclick = () => {
  if (!sections.hidden) return closeMenu();
  sections.hidden = false;
  toggle.setAttribute('aria-expanded', 'true');
  fitMenu();
  scheduleSlide();
};
sections.onclick = event => {
  if (!event.target.closest('a')) return;
  toggle.focus({preventScroll: true});
  closeMenu();
};
for (const event of ['pointerdown', 'focusin']) {
  document.addEventListener(event, e => {
    if (!sections.hidden && !e.target.closest('.menu')) closeMenu();
  });
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !sections.hidden) {
    closeMenu();
    toggle.focus();
  }
});

const brand = $('.brand');
const letters = [...brand.textContent].map(char => {
  const span = document.createElement('span');
  span.textContent = span.dataset.letter = char;
  return span;
});
brand.replaceChildren(...letters);
const logoFonts = Promise.all([
  document.fonts.load('40px Circe', brand.textContent),
  document.fonts.load('700 40px "EB Garamond"', brand.textContent)
]).catch(() => null);

let logoRun = 0;
async function animateLogo(onHome) {
  const run = ++logoRun;
  for (const letter of letters) letter.classList.remove('serif');
  if (reducedMotion.matches || !await logoFonts || run !== logoRun) return;
  let start;
  let lastIndex = -1;
  const duration = onHome ? 5000 : 1000;
  let previous;
  function tick(now) {
    if (run !== logoRun) return;
    start ??= now;
    const elapsed = now - start;
    const playing = elapsed < duration && !reducedMotion.matches;
    // One second across all ten glyphs (including the dot), then one second in Circe.
    const index = Math.floor(elapsed % 2000 / 1000 * letters.length);
    // If image decoding delayed a frame, catch up one glyph at a time.
    lastIndex = Math.min(index, lastIndex + 1);
    const next = playing ? letters[lastIndex] : null;
    if (previous !== next) {
      previous?.classList.remove('serif');
      next?.classList.add('serif');
      previous = next;
    }
    if (playing) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function route() {
  const slug = location.hash.slice(1);
  const project = projects.find(p => p.slug === slug);
  const category = Object.hasOwn(categories, slug);
  const page = project ? 'project' : category ? 'works' :
    ['works', 'bureau'].includes(slug) ? slug : 'home';
  for (const panel of document.querySelectorAll('main > *')) panel.hidden = panel.id !== page;
  closeMenu();
  for (const link of document.querySelectorAll('#sections a')) {
    if (link.hash === (location.hash || '#home')) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const titles = {home: '', bureau: 'О бюро', works: 'Все проекты'};
  const title = project?.title || (category ? categories[slug] : titles[page]);
  $('.current').textContent = title;
  toggle.setAttribute('aria-label', title ? 'Меню, ' + title : 'Меню');
  document.title = (title || 'Бюро ландшафтной архитектуры') + ' — tamed.form';
  if (project) displayProject(project);
  if (page === 'works') displayWorks(slug);
  if (page === 'home' || page === 'bureau') activeGrid = null;
  window.scrollTo(0, 0);
  animateLogo(page === 'home');
}
window.addEventListener('hashchange', route);
route();
