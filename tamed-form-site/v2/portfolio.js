import { projects } from './projects.js';

const $ = selector => document.querySelector(selector);
const asset = (name, small = false) => '../../assets/tamed-form-site/' + name + (small ? '-sm' : '') + '.webp';
const number = n => String(n).padStart(2, '0');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const home = $('#home');
const grid = $('.grid');
const categories = { landscape: 'Ландшафт', gardens: 'Сады', culture: 'Культура' };

// Repeat the leading frames beyond the last project for a seamless return to the start.
const slides = [...projects, ...projects];
slides.forEach((project, index) => {
  const slide = document.createElement('a');
  slide.className = 'slide';
  slide.href = '#' + project.slug;
  const label = number(index % projects.length + 1);
  slide.setAttribute('aria-label', label + ' — ' + project.title);
  slide.dataset.title = project.title;
  slide.draggable = false;
  if (index >= projects.length) {
    slide.tabIndex = -1;
    slide.setAttribute('aria-hidden', 'true');
  }
  slide.innerHTML = `<img src="${asset(project.cover)}" alt="" draggable="false"
    loading="${index < 3 ? 'eager' : 'lazy'}">
    <span class="caption">${label}<span>${project.title}</span></span>`;
  home.append(slide);
});
home.addEventListener('pointermove', event => {
  home.style.setProperty('--x', event.clientX + 'px');
  home.style.setProperty('--y', event.clientY + 'px');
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

// Accumulate fractional pixels so the speed is independent of the display refresh rate.
let frame;
let lastTime;
let fraction = 0;
let resumeAt = 0;
function flow(now) {
  const dt = Math.min(now - lastTime, 80);
  lastTime = now;
  if (now >= resumeAt && !drag && !home.matches(':active, :focus-visible, :has(:focus-visible)')) {
    const speed = Math.max(42, Math.min(115, home.clientWidth * .065));
    fraction += speed * dt / 1000;
    const pixels = Math.floor(fraction);
    fraction -= pixels;
    if (pixels) home.scrollLeft += pixels;
  }
  frame = requestAnimationFrame(flow);
}
function updateFlow() {
  cancelAnimationFrame(frame);
  if (home.hidden || home.inert || document.hidden || reducedMotion.matches) return;
  lastTime = performance.now();
  frame = requestAnimationFrame(flow);
}
function pauseForInput() {
  resumeAt = performance.now() + 1600;
}
home.addEventListener('scroll', () => {
  const end = position(firstRepeat);
  if (end && home.scrollLeft >= end && !drag) home.scrollLeft -= end;
}, {passive: true});
for (const event of ['pointerdown', 'pointerup', 'touchmove', 'touchend', 'wheel']) {
  home.addEventListener(event, pauseForInput, {passive: true});
}
document.addEventListener('visibilitychange', updateFlow);
reducedMotion.addEventListener('change', updateFlow);
window.addEventListener('keydown', event => {
  if (home.hidden || home.inert || !sections.hidden || event.altKey || event.metaKey || event.ctrlKey) return;
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  pauseForInput();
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
  $('#project').innerHTML = `
    <div class="intro">
      <div>
        <h1>${project.title}</h1>
        <div class="meta">${project.category} · ${project.year}<br>${project.meta}</div>
      </div>
      <div class="copy">${project.paragraphs.map(p => `<p>${p}</p>`).join('')}</div>
    </div>
    <div class="gallery">
      ${[project.cover, ...project.photos].map(name =>
        `<img src="${asset(name)}" alt="${project.title}" loading="lazy">`).join('')}
    </div>
    <div class="end"><a href="#${next.slug}">${next.title} →</a></div>`;
}

const toggle = $('.toggle');
const sections = $('#sections');
const footer = $('footer');
const mobile = matchMedia('(max-width: 760px), (hover: none) and (max-width: 1024px)');

// The home strip and contact sheet end above the footer. Only long pages can overlap it.
function updateBackdrop() {
  if (footer.classList.contains('expanded')) return;
  const bar = footer.getBoundingClientRect();
  // Fade scrolling copy just above the controls, without drawing a panel over it.
  for (const block of document.querySelectorAll('#bureau:not([hidden]) .copy, #project:not([hidden]) .intro, #project:not([hidden]) .end')) {
    const cutoff = bar.top - block.getBoundingClientRect().top;
    block.style.setProperty('--cutoff', cutoff + 'px');
  }
  const images = document.querySelectorAll('#bureau:not([hidden]) img, #project:not([hidden]) img');
  const overlap = [...images].some(image => {
    if (!image.naturalWidth) return false;
    const rect = image.getBoundingClientRect();
    return rect.top < bar.bottom && rect.bottom > bar.top && rect.left < bar.right && rect.right > bar.left;
  });
  footer.classList.toggle('over-photo', overlap);
}
window.addEventListener('scroll', updateBackdrop, {passive: true});
window.addEventListener('resize', updateBackdrop);
const layoutObserver = new ResizeObserver(updateBackdrop);
layoutObserver.observe($('#project'));
layoutObserver.observe($('#bureau'));
document.addEventListener('load', event => {
  if (event.target.matches?.('#bureau img, #project img')) updateBackdrop();
}, true);

function fitMenu() {
  if (sections.hidden) return;
  footer.classList.toggle('expanded', mobile.matches);
  $('main').inert = mobile.matches;
}
mobile.addEventListener('change', fitMenu);
function closeMenu() {
  sections.hidden = true;
  footer.classList.remove('expanded');
  $('main').inert = false;
  toggle.setAttribute('aria-expanded', 'false');
  updateBackdrop();
  updateFlow();
}
toggle.onclick = () => {
  if (!sections.hidden) return closeMenu();
  sections.hidden = false;
  toggle.setAttribute('aria-expanded', 'true');
  fitMenu();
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
// Only the initial visit to the homepage has an intro. Deep links and Back stay immediate.
function finishIntro() {
  if (!home.inert) return;
  document.body.classList.remove('opening');
  footer.inert = home.inert = false;
  for (const letter of letters) letter.classList.remove('serif');
  updateFlow();
}
function playIntro() {
  document.body.classList.add('opening');
  footer.inert = home.inert = true;
  updateFlow();
  const start = performance.now();
  let previous;
  function tick(now) {
    if (!home.inert) return;
    const elapsed = Math.max(0, now - start);
    if (elapsed >= 3000 || reducedMotion.matches) return finishIntro();
    // A one-second pass, then a second in plain Circe. The last pass ends at 3s.
    const phase = elapsed % 2000;
    const next = phase < 1000 ? letters[Math.floor(phase * letters.length / 1000)] : null;
    if (previous !== next) {
      previous?.classList.remove('serif');
      next?.classList.add('serif');
      previous = next;
    }
    requestAnimationFrame(tick);
  }
  tick(start);
}

function route() {
  const slug = location.hash.slice(1);
  const project = projects.find(p => p.slug === slug);
  const category = Object.hasOwn(categories, slug);
  const page = project ? 'project' : category ? 'works' :
    ['works', 'bureau'].includes(slug) ? slug : 'home';
  for (const panel of document.querySelectorAll('main > *')) panel.hidden = panel.id !== page;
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
  closeMenu();
  finishIntro();
}

// Fade out and back in over one second, including transitions between two project details.
let fade;
window.addEventListener('hashchange', async () => {
  fade?.cancel();
  if (reducedMotion.matches) return route();
  const main = $('main');
  const out = main.animate({opacity: [1, 0]}, {duration: 500, easing: 'ease-in'});
  fade = out;
  await out.finished.catch(() => {});
  if (fade !== out || out.playState !== 'finished') return;
  route();
  fade = main.animate({opacity: [0, 1]}, {duration: 500, easing: 'ease-out'});
});
route();
if (!home.hidden && !reducedMotion.matches) playIntro();
