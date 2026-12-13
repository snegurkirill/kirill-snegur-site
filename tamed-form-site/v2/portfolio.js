import { projects } from './projects.js';

const $ = selector => document.querySelector(selector);
const asset = (name, small = false) => '../../assets/tamed-form-site/' + name + (small ? '-sm' : '') + '.webp';
const number = n => String(n).padStart(2, '0');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const home = $('#home');
const grid = $('.grid');
const categories = { landscape: 'Ландшафт', gardens: 'Сады', culture: 'Культура' };

const footer = $('footer');
const brand = $('.brand');
const preview = $('.preview');
let highlighted;
let restoreTimer;
function clearPreview() {
  clearTimeout(restoreTimer);
  highlighted?.classList.remove('highlighted');
  highlighted = null;
  footer.classList.remove('previewing');
}
function previewTitle(link, project) {
  function show() {
    if (!sections.inert) return;
    clearPreview();
    highlighted = link;
    link.classList.add('highlighted');
    if (preview.textContent !== project.title) {
      const name = document.createElement('span');
      name.textContent = project.title;
      preview.replaceChildren(name);
    }
    footer.classList.add('previewing');
  }
  link.onpointerenter = event => {
    if (event.pointerType === 'mouse') show();
  };
  link.onfocus = () => {
    if (link.matches(':focus-visible')) show();
  };
  link.onpointerleave = link.onblur = () => {
    // Bridge the gaps between tiles without flashing the section title.
    if (link !== highlighted) return;
    clearTimeout(restoreTimer);
    restoreTimer = setTimeout(clearPreview, 100);
  };
}

// Repeat the leading frames beyond the last project for a seamless return to the start.
const slides = [...projects, ...projects];
slides.forEach((project, index) => {
  const slide = document.createElement('a');
  slide.className = 'slide';
  slide.href = '#' + project.slug;
  const label = number(index % projects.length + 1);
  slide.setAttribute('aria-label', label + ' — ' + project.title);
  previewTitle(slide, project);
  slide.draggable = false;
  if (index >= projects.length) {
    slide.tabIndex = -1;
    slide.setAttribute('aria-hidden', 'true');
  }
  slide.innerHTML = `<img src="${asset(project.cover)}" alt="" draggable="false"
    loading="${index < 3 || index === projects.length - 1 ? 'eager' : 'lazy'}">
    <span class="caption">${label}<span>${project.title}</span></span>`;
  home.append(slide);
});

const firstRepeat = home.children[projects.length];
const position = slide => slide.offsetLeft - home.firstElementChild.offsetLeft;
function scrollStrip(distance) {
  const next = home.scrollLeft + distance;
  // Wrap before the browser clamps negative scroll positions to zero.
  home.scrollLeft = next < 0 ? position(firstRepeat) + next : next;
}

// Wheels and vertical gestures still accelerate the automatic flow.
let extraDistance = 0;
function accelerate(distance) {
  extraDistance = Math.min(Math.max(0, extraDistance) + Math.abs(distance), home.clientWidth * 1.5);
}
home.addEventListener('wheel', event => {
  if (event.ctrlKey) return;
  event.preventDefault();
  const unit = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? home.clientWidth : 1;
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  if (reducedMotion.matches) scrollStrip(delta * unit);
  else accelerate(delta * unit);
}, {passive: false});

let drag;
home.onpointerdown = event => {
  if (event.isPrimary && event.button === 0)
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp};
};
home.onpointermove = event => {
  if (drag?.id !== event.pointerId) return;
  const dx = drag.x - event.clientX;
  const dy = drag.y - event.clientY;
  if (!drag.axis) {
    if (Math.hypot(dx, dy) < 6) return;
    drag.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    home.setPointerCapture(event.pointerId);
    home.classList.add('dragging');
  }
  const horizontal = drag.axis === 'x';
  if (horizontal && event.pointerType === 'touch') {
    // Follow the finger in either direction, including across the loop boundary.
    extraDistance = 0;
    scrollStrip(dx);
    drag.velocity = dx / Math.max(16, event.timeStamp - drag.time);
  } else if (reducedMotion.matches) {
    scrollStrip(horizontal ? dx : dy);
  } else {
    accelerate(horizontal ? dx : dy);
  }
  drag.x = event.clientX;
  drag.y = event.clientY;
  drag.time = event.timeStamp;
};
function release(event) {
  if (drag?.id !== event.pointerId) return;
  if (event.type === 'pointerup' && drag.velocity && !reducedMotion.matches &&
      event.timeStamp - drag.time < 100) {
    // A flick coasts in its own direction, then the base velocity takes over.
    const limit = home.clientWidth * .75;
    extraDistance = Math.max(-limit, Math.min(limit, drag.velocity * 140));
  }
  drag = null;
  home.classList.remove('dragging');
}
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
function move(direction) {
  const positions = [...home.children].slice(0, projects.length + 1).map(position);
  if (direction < 0) positions.reverse();
  const target = positions.find(x => (x - home.scrollLeft) * direction > 2);
  home.scrollTo({
    left: target ?? (direction > 0 ? 0 : position(home.children[projects.length - 1])),
    behavior: 'instant'
  });
}

// Accumulate fractional pixels so the speed is independent of the display refresh rate.
let frame;
let lastTime;
let fraction = 0;
function flow(now) {
  const dt = Math.max(0, Math.min(now - lastTime, 80));
  lastTime = now;
  const speed = Math.max(42, Math.min(115, home.clientWidth * .065));
  const boost = extraDistance * (1 - Math.exp(-dt / 220));
  extraDistance -= boost;
  fraction += speed * dt / 1000 + boost;
  const pixels = Math.floor(fraction);
  fraction -= pixels;
  if (pixels) scrollStrip(pixels);
  frame = requestAnimationFrame(flow);
}
function updateFlow() {
  cancelAnimationFrame(frame);
  if (home.hidden || home.inert || document.hidden || reducedMotion.matches) {
    extraDistance = 0;
    return;
  }
  lastTime = performance.now();
  frame = requestAnimationFrame(flow);
}
home.addEventListener('scroll', () => {
  const end = position(firstRepeat);
  if (end && home.scrollLeft >= end) home.scrollLeft -= end;
}, {passive: true});
document.addEventListener('visibilitychange', updateFlow);
reducedMotion.addEventListener('change', updateFlow);
window.addEventListener('keydown', event => {
  if (home.hidden || home.inert || !sections.inert || event.altKey || event.metaKey || event.ctrlKey) return;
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
    previewTitle(tile, project);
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
    </div>`;
}

const menu = $('.menu');
const current = $('.current');
const toggle = $('.toggle');
const sections = $('#sections');
const mobile = matchMedia('(max-width: 760px), (hover: none) and (max-width: 1024px)');

// Animate between numeric widths even in browsers that cannot interpolate max-content.
const labelWidths = new ResizeObserver(() => {
  const width = brand.getBoundingClientRect().width + menu.getBoundingClientRect().width;
  footer.style.setProperty('--labels', Math.ceil(width) + 'px');
});
labelWidths.observe(brand);
labelWidths.observe(menu);

function updateIsland() {
  const compact = !mobile.matches && !$('#project').hidden && window.scrollY > 0;
  footer.classList.toggle('compact', compact);
}
window.addEventListener('scroll', updateIsland, {passive: true});
mobile.addEventListener('change', updateIsland);

function fitMenu() {
  if (sections.inert) return;
  footer.classList.toggle('expanded', mobile.matches);
  $('main').inert = mobile.matches;
}
mobile.addEventListener('change', fitMenu);
function closeMenu() {
  sections.inert = true;
  footer.classList.remove('expanded');
  $('main').inert = false;
  toggle.setAttribute('aria-expanded', 'false');
  updateFlow();
}
toggle.onclick = () => {
  if (!sections.inert) return closeMenu();
  clearPreview();
  sections.inert = false;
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
    if (!sections.inert && !e.target.closest('.menu')) closeMenu();
  });
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !sections.inert) {
    closeMenu();
    toggle.focus();
  }
});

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
  clearPreview();
  current.hidden = !title;
  current.textContent = title;
  current.setAttribute('aria-label', title + ' — назад');
  document.title = (title || 'Бюро ландшафтной архитектуры') + ' — tamed.form';
  if (project) displayProject(project);
  if (page === 'works') displayWorks(slug);
  if (page === 'home' || page === 'bureau') activeGrid = null;
  window.scrollTo(0, 0);
  updateIsland();
  closeMenu();
  finishIntro();
}

// Only go back through this portfolio's history. A direct link may come from another site.
function markEntry(canGoBack) {
  if (history.state?.portfolioBack == null) {
    history.replaceState({...history.state, portfolioBack: canGoBack}, '');
  }
}
markEntry(false);
current.onclick = () => {
  if (history.state?.portfolioBack) return history.back();
  history.replaceState(history.state, '', $('#project').hidden ? '#home' : '#works');
  changePage();
};
window.addEventListener('hashchange', () => {
  markEntry(true);
  changePage();
});

// Fade out and back in over one second, including transitions between two project details.
let fade;
async function changePage() {
  fade?.cancel();
  if (reducedMotion.matches) return route();
  const main = $('main');
  const out = main.animate({opacity: [1, 0]}, {duration: 500, easing: 'ease-in'});
  fade = out;
  await out.finished.catch(() => {});
  if (fade !== out || out.playState !== 'finished') return;
  route();
  fade = main.animate({opacity: [0, 1]}, {duration: 500, easing: 'ease-out'});
}
route();
if (!home.hidden && !reducedMotion.matches) playIntro();
