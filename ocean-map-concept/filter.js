/* Панель фильтра: обзор групп и параметры одной группы.
   Совпадения и счётчики вычисляет OS.filter в app.js. */
(function () {
  var OS = window.OS, F = OS.filter;
  var $ = function (s) { return document.querySelector(s); };
  var dialog = $('#fm'), trigger = $('#all'), body = $('#fm-body'), heading = $('.fm__heading');
  var active = $('#fm-active'), count = $('#fm-count'), options = $('#fm-options');
  var back = $('#fm-back'), reset = $('#fm-reset'), done = $('#fm-done');
  var cloud = $('#fm-cloud'), group = null;
  var desktop = matchMedia('(min-width: 900px)');

  function button(className, label, onClick) {
    var el = document.createElement('button');
    el.type = 'button';
    el.className = className;
    el.textContent = label;
    el.addEventListener('click', onClick);
    return el;
  }

  // У каждой компании свой элемент, чтобы при переходе между списками
  // логотипы плавно перемещались с прежних мест.
  var logos = [];
  function createLogo(o) {
    var el = button('fm-logo', '', function () {
      close();
      OS.go(o.id);
    });
    el.dataset.id = o.id;
    el.title = o.c.name;
    el.setAttribute('aria-label', o.c.name);
    if (o.c.logo) {
      var img = document.createElement('img');
      img.alt = '';
      img.src = o.c.logo;
      el.appendChild(img);
    } else {
      el.textContent = o.c.name.replace(/[«»"]/g, '').slice(0, 3);
    }
    cloud.appendChild(el);
    return el;
  }

  function syncPanel() {
    if (desktop.matches) {
      var rect = trigger.getBoundingClientRect();
      dialog.style.setProperty('--fm-left', rect.left + 'px');
      dialog.style.setProperty('--fm-top', rect.top + 'px');
      dialog.style.setProperty('--fm-closed-width', rect.width + 'px');
      dialog.style.setProperty('--fm-closed-height', rect.height + 'px');
    } else {
      if (!logos.length) logos = OS.orgs.map(createLogo);
      logos.forEach(function (el) { el.hidden = !OS.ok(+el.dataset.id); });
      placeCloud();
    }
  }

  function placeCloud() {
    if (!dialog.open || desktop.matches) return;
    var w = cloud.clientWidth, h = cloud.clientHeight;
    if (!w || !h) return;
    var visible = logos.filter(function (el) { return !el.hidden; });
    if (!visible.length) return;

    // Выбираем ближайшие к центру узлы шестиугольной сетки.
    // При нехватке высоты растягиваем облако по горизонтали, затем уменьшаем шаг.
    var slots = Math.min(logos.length, 3 * visible.length - 2);
    var step = Math.min(36, w / 12, h);
    var points = [];
    while (true) {
      var dy = step * Math.sqrt(3) / 2;
      var stretch = Math.max(1, step * step * slots / (h * h));
      points = [];
      var rows = Math.floor((h - step) / (2 * dy));
      var cols = Math.ceil(w / (2 * step));
      for (var r = -rows; r <= rows; r++) {
        for (var c = -cols; c <= cols; c++) {
          var x = (c + (r % 2) / 2) * step, y = r * dy;
          if (2 * Math.abs(x) + step <= w) {
            points.push({ x: x, y: y, d: Math.hypot(x / stretch, y) });
          }
        }
      }
      if (points.length >= slots) break;
      step *= .95;
    }
    points.sort(function (a, b) { return a.d - b.d; });
    // Разреженная выборка оставляет воздух между оставшимися компаниями.
    var positions = visible.map(function (_, i) {
      return points[Math.floor(i * slots / visible.length)];
    });
    positions.sort(function (a, b) { return a.y - b.y || a.x - b.x; });
    cloud.style.setProperty('--diameter', step * .93 + 'px');
    visible.forEach(function (el, i) {
      var p = positions[i];
      el.style.transform = 'translate(' + (w / 2 + p.x) + 'px,' + (h / 2 + p.y) + 'px) translate(-50%, -50%)';
    });
  }

  new ResizeObserver(placeCloud).observe(cloud);
  new ResizeObserver(syncPanel).observe($('.os-top'));
  desktop.addEventListener('change', syncPanel);

  function renderActive() {
    active.replaceChildren();
    F.groups.forEach(function (g) {
      F.selected(g).forEach(function (opt) {
        var row = document.createElement('div');
        row.className = 'fm-selected';
        var label = g.name + ': ' + opt.name;
        var edit = g === group ? document.createElement('span') :
          button('fm-selected__edit', '', function () { show(g); });
        edit.textContent = label;
        edit.dataset.group = g.id;
        var remove = button('fm-selected__remove', '×', function () {
          F.toggle(g.id, opt.id);
          show(group);
        });
        remove.setAttribute('aria-label', 'Убрать фильтр «' + opt.name + '»');
        row.append(edit, remove);
        active.appendChild(row);
      });
    });
    active.hidden = !active.childElementCount;
  }

  function renderOptions() {
    options.replaceChildren();
    options.setAttribute('aria-label', group ? group.name : 'Группы фильтров');
    if (!group) {
      F.groups.forEach(function (g) {
        if (F.selected(g).length) return;
        var row = button('fm-row', g.name, function () { show(g); });
        row.dataset.group = g.id;
        options.appendChild(row);
      });
      return;
    }

    var matches = F.optionMatches(group);
    var selected = F.selected(group);
    group.opts.filter(function (opt) {
      return !selected.includes(opt);
    }).sort(function (a, b) {
      return matches.get(b.id).length - matches.get(a.id).length;
    }).forEach(function (opt) {
      var n = matches.get(opt.id).length;
      var row = button('fm-row', opt.name, function () {
        F.toggle(group.id, opt.id);
        close();
      });
      row.dataset.option = opt.id;
      row.disabled = !n;
      var total = document.createElement('span');
      total.textContent = n;
      row.appendChild(total);
      options.appendChild(row);
    });
  }

  function show(next, focusGroup) {
    var panel = body.parentElement;
    var from = desktop.matches ? panel.offsetHeight : body.offsetTop;
    group = next;
    back.hidden = !group;
    renderActive();
    renderOptions();
    count.textContent = F.countLabel() + (group || !active.hidden ? ' из ' + OS.orgs.length : '');
    reset.textContent = group ? 'Показать по всем' : 'Показать все';
    reset.hidden = group ? !F.selected(group).length : active.hidden;
    body.scrollTop = 0;
    active.scrollTop = 0;
    // Размеры кнопки нужны уже для первого кадра раскрытия диалога.
    syncPanel();
    if (!dialog.open) return;
    if (!OS.reduce && desktop.matches) {
      panel.animate([{ height: from + 'px' }, { height: panel.offsetHeight + 'px' }],
        { duration: 340, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    } else if (!OS.reduce) {
      var offset = from - body.offsetTop;
      [$('.fm__header'), body].forEach(function (el) {
        el.animate([{ transform: 'translateY(' + offset + 'px)', opacity: .4 },
                    { transform: 'none', opacity: 1 }],
          { duration: 480, easing: 'cubic-bezier(.22, 1, .36, 1)' });
      });
    }
    var focus = focusGroup && body.querySelector('[data-group="' + focusGroup + '"]');
    if (focus) focus.focus();
    else heading.focus({ preventScroll: true });
  }

  function open(groupId) {
    show(F.groups.find(function (g) { return g.id === groupId; }) || null);
    if (!dialog.open) {
      dialog.showModal();
      placeCloud();
      heading.focus({ preventScroll: true });
    }
    trigger.setAttribute('aria-expanded', 'true');
  }

  function close() {
    dialog.close();
    trigger.setAttribute('aria-expanded', 'false');
    trigger.focus({ preventScroll: true });
  }

  trigger.addEventListener('click', function () { open(); });
  done.addEventListener('click', close);
  back.addEventListener('click', function () { show(null, group.id); });
  reset.addEventListener('click', function () {
    if (group) F.clear(group.id);
    else F.reset();
    show(null, group && group.id);
  });
  dialog.addEventListener('cancel', function (e) {
    e.preventDefault();
    close();
  });
  // На подложке и нажатие, и отпускание должны быть вне панели.
  var outside = false;
  dialog.addEventListener('pointerdown', function (e) { outside = e.target === dialog; });
  dialog.addEventListener('pointerup', function (e) { outside = outside && e.target === dialog; });
  dialog.addEventListener('click', function (e) {
    if (outside && e.target === dialog) close();
    outside = false;
  });

  OS.filterMode = { open: open };
})();
