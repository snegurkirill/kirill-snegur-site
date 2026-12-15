/* Панель фильтра: обзор групп и параметры одной группы.
   Совпадения и счётчики вычисляет OS.filter в app.js. */
(function () {
  var OS = window.OS, F = OS.filter;
  var $ = function (s) { return document.querySelector(s); };
  var dialog = $('#fm'), trigger = $('#all'), body = $('#fm-body'), title = $('#fm-title');
  var panel = dialog.querySelector('.fm__panel');
  var overview = $('#fm-groups'), active = $('#fm-active'), options = $('#fm-options');
  var back = $('#fm-back'), reset = $('#fm-reset'), done = $('#fm-done');
  var groups = F.groups.slice().reverse();
  var group = null;
  var choices = [];
  var resizeAnimation = null;

  function groupCircle(g, selected) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'fm-circle fm-circle--group';
    button.dataset.group = g.id;
    button.style.setProperty('--extra', Math.max(0, selected.length - 1));

    var summary = document.createElement('span');
    summary.className = 'fm-circle__summary';
    (selected.length ? selected : [{ name: 'Все' }]).forEach(function (opt) {
      var label = document.createElement('span');
      label.textContent = opt.name;
      summary.appendChild(label);
    });

    button.append(document.createTextNode(g.name), summary);
    button.addEventListener('click', function () { show(g); });
    return button;
  }

  function renderGroups() {
    var container = group ? active : overview;
    container.replaceChildren();
    groups.forEach(function (g) {
      if (g === group) return;
      var selected = F.selected(g);
      if (!group || selected.length) container.appendChild(groupCircle(g, selected));
    });
    active.hidden = !group || !active.childElementCount;
  }

  function updateOptions() {
    if (!group) return;
    var selected = new Set(F.selected(group).map(function (opt) { return opt.id; }));
    choices.forEach(function (choice) {
      var all = choice.id === null;
      var pressed = all ? !selected.size : selected.has(choice.id);
      choice.button.setAttribute('aria-pressed', String(pressed));
      // Уже выбранное значение можно снять даже если совпадений больше нет.
      choice.button.disabled = !all && !pressed && !choice.count;
    });
  }

  function logoCluster(companies) {
    var cluster = document.createElement('span');
    cluster.className = 'fm-circle__logos';
    cluster.setAttribute('aria-hidden', 'true');
    var columns = Math.min(companies.length, Math.ceil(Math.sqrt(companies.length * 2)));
    cluster.style.setProperty('--logo-columns', columns);
    cluster.style.setProperty('--logo-rows', Math.ceil(companies.length / columns));
    companies.forEach(function (o) {
      var badge = document.createElement('span');
      badge.className = 'fm-logo';
      badge.title = o.c.name;
      if (o.c.logo) {
        var img = document.createElement('img');
        img.src = o.c.logo;
        img.alt = '';
        img.loading = 'lazy';
        badge.appendChild(img);
      } else {
        badge.textContent = o.c.name.replace(/[«»"]/g, '').slice(0, 3);
      }
      cluster.appendChild(badge);
    });
    return cluster;
  }

  function renderOptions() {
    options.replaceChildren();
    choices = [];
    if (!group) return;
    var matches = F.optionMatches(group);
    group.opts.concat({ id: null, name: 'Все' }).forEach(function (opt) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'fm-circle fm-circle--option';
      var label = document.createElement('span');
      label.className = 'fm-circle__label';
      label.textContent = opt.name;
      button.appendChild(label);
      var companies = matches.get(opt.id);
      var count = companies ? companies.length : 0;
      if (companies) {
        button.setAttribute('aria-label', opt.name + ' · ' + count + ' ' + OS.plural(count, 'компания', 'компании', 'компаний'));
        if (count) button.appendChild(logoCluster(companies));
      }
      button.addEventListener('click', function () {
        if (opt.id === null) F.clear(group.id);
        else F.toggle(group.id, opt.id);
        updateOptions();
        if (button.disabled) title.focus({ preventScroll: true });
      });
      choices.push({ id: opt.id, count: count, button: button });
      options.appendChild(button);
    });
    updateOptions();
  }

  function show(next, focusGroup) {
    var animate = dialog.open && !OS.reduce;
    var from = animate ? panel.offsetHeight : 0;
    if (resizeAnimation) resizeAnimation.cancel();
    group = next;
    title.textContent = group ? 'Найти по · ' + group.name : 'Найти по';
    overview.hidden = !!group;
    options.hidden = back.hidden = !group;
    renderGroups();
    renderOptions();
    body.scrollTop = 0;
    var to = panel.offsetHeight;
    if (animate && from !== to) {
      // Панель растёт от закреплённого края.
      resizeAnimation = panel.animate([{ height: from + 'px' }, { height: to + 'px' }], {
        duration: 380, easing: 'cubic-bezier(.22, 1, .36, 1)'
      });
    }
    var focus = focusGroup && overview.querySelector('[data-group="' + focusGroup + '"]');
    if (dialog.open) (focus || title).focus({ preventScroll: true });
  }

  function open(groupId) {
    var next = groups.find(function (g) { return g.id === groupId; }) || null;
    show(next);
    if (!dialog.open) {
      dialog.showModal();
      title.focus({ preventScroll: true });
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
    F.reset();
    show(group);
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
