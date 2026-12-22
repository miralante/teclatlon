/* ==========================================================================
   Teclatlon — Menu, lessons, templates and name/free screens.
   Part of the classic-script split of app.js (see doc/en/technical.md §2.2).
   Shares state through window.Teclatlon: T.store (S) and module exports (T).
   Cross-module calls go through T.<name> so load order only matters for
   top-level code. Load order is set in index.html.
   ========================================================================== */
(function (T) {
  'use strict';
  var S = T.store;
  var $ = App.utils.$;
  var $$ = App.utils.$$;

  function goMenu() {
    renderMenu();
    T.showScreen('screenMenu');
  }

  function goLessons() {
    renderLessons();
    T.showScreen('screenLessons');
  }

  function goName() {
    $('#inputName').value = S.state.name;
    $('#nameNotice').textContent = '';
    T.showScreen('screenName');
    $('#inputName').focus();
  }

  function goFree() {
    T.showScreen('screenFree');
    $('#freeArea').focus();
  }

  function renderMenu() {
    $('#greeting').textContent = S.state.name
      ? App.i18n.t('greetingWithName').replace('{name}', T.capitalize(S.state.name))
      : App.i18n.t('greetingHello');
    var allLessons = T.lessons();
    var done = allLessons.filter(function (l) { return S.doneThisSession[l.id]; }).length;
    var allTemplates = T.templates();
    var doneTemplates = allTemplates.filter(function (p) { return S.doneThisSession['template_' + p.id]; }).length;
    $$('.mode-card').forEach(function (t) {
      var badge = t.querySelector('.done');
      var m = t.dataset.mode;
      if (m === 'lessons') badge.textContent = done > 0 ? App.i18n.t('doneOfTotal').replace('{done}', done).replace('{total}', allLessons.length) : '';
      else if (m === 'templates') badge.textContent = doneTemplates > 0 ? App.i18n.t('doneOfTotal').replace('{done}', doneTemplates).replace('{total}', allTemplates.length) : '';
      else badge.textContent = S.doneThisSession[m] ? '⭐' : '';
    });
    T.updateStars();
  }

  /* Step-by-step list: the lessons are drawn under their block titles
     (DATA.lessonBlocks). Numbering and unlocking still use the flat
     DATA.lessons order, so the block layout changes nothing else. */
  function renderLessons() {
    var container = $('#lessonsList');
    container.innerHTML = '';
    var allLessons = T.lessons();
    var blocks = DATA.lessonBlocks[App.i18n.locale()] || DATA.lessonBlocks.es;
    blocks.forEach(function (block) {
      var section = document.createElement('section');
      section.className = 'lesson-block';
      var heading = document.createElement('h3');
      heading.className = 'lesson-block-title';
      heading.textContent = block.title;
      var grid = document.createElement('div');
      grid.className = 'grid-lessons';
      section.appendChild(heading);
      section.appendChild(grid);
      block.lessons.forEach(function (id) {
        var i = allLessons.findIndex(function (l) { return l.id === id; });
        if (i >= 0) grid.appendChild(lessonButton(allLessons, i));
      });
      container.appendChild(section);
    });
  }

  function lessonButton(allLessons, i) {
    var l = allLessons[i];
    var unlocked = i === 0 || !!S.state.completed[allLessons[i - 1].id];
    var done = !!S.doneThisSession[l.id];
    var b = App.buttons.create('btn-lesson' + (done ? ' done' : '') + (!unlocked ? ' locked' : ''));
    var num = document.createElement('span');
    num.className = 'num';
    num.textContent = String(i + 1);
    var titleEl = document.createElement('span');
    titleEl.className = 'title';
    titleEl.textContent = l.title;
    var statusEl = document.createElement('span');
    statusEl.setAttribute('aria-hidden', 'true');
    statusEl.textContent = done ? '⭐' : (unlocked ? '' : '🔒');
    b.appendChild(num); b.appendChild(titleEl); b.appendChild(statusEl);
    if (unlocked) {
      b.addEventListener('click', function () { T.playLesson(l); });
    } else {
      b.disabled = true;
      b.setAttribute('aria-label', App.i18n.t('lessonLockedAria').replace('{n}', i + 1));
    }
    return b;
  }

  /* "Real texts" (templates): unlike renderLessons(), every entry
     is always open -- these are independent practice texts, not a
     graded, linearly-unlocked curriculum. */
  function renderTemplates() {
    var container = $('#templatesList');
    container.innerHTML = '';
    T.templates().forEach(function (p, i) {
      var done = !!S.doneThisSession['template_' + p.id];
      /* A template with no line the active keyboard can type cannot be
         finished, so it is shown as unavailable rather than started. */
      var playable = T.templateSteps(p).length > 0;
      var b = App.buttons.create('btn-lesson' + (done ? ' done' : '') + (playable ? '' : ' locked'));
      var num = document.createElement('span');
      num.className = 'num';
      num.textContent = String(i + 1);
      var titleEl = document.createElement('span');
      titleEl.className = 'title';
      titleEl.textContent = p.title;
      var statusEl = document.createElement('span');
      statusEl.setAttribute('aria-hidden', 'true');
      statusEl.textContent = done ? '⭐' : (playable ? '' : '🔒');
      b.appendChild(num); b.appendChild(titleEl); b.appendChild(statusEl);
      if (playable) {
        b.addEventListener('click', function () { T.playTemplate(p); });
      } else {
        b.disabled = true;
      }
      container.appendChild(b);
    });
  }

  function goTemplates() {
    renderTemplates();
    T.showScreen('screenTemplates');
  }

  /* ---------- Star notebook (notebook) ----------
     A read-only view of progress that already exists: every lesson, mode
     and real text, with whether it is done and how many stars it has.
     Repeats add stars (award() in core.js), so a count can be above one.
     Only completed keys and the star counts are read; nothing is stored here. */
  function starsFor(key) {
    var n = S.state.starsBy[key] || 0;
    /* Saves from before the counter: a completed key counts as one star. */
    if (!n && S.state.completed[key]) n = 1;
    return n;
  }

  function notebookItem(name, key) {
    var li = document.createElement('li');
    li.className = 'notebook-item';
    var done = !!S.state.completed[key];
    var nameEl = null;
    if (name) {
      nameEl = document.createElement('span');
      nameEl.className = 'notebook-name';
      nameEl.textContent = name;
    }
    var statusEl = document.createElement('span');
    statusEl.className = 'notebook-status ' + (done ? 'is-done' : 'is-pending');
    statusEl.textContent = done ? App.i18n.t('notebookDone') : App.i18n.t('notebookPending');
    var starsEl = document.createElement('span');
    starsEl.className = 'notebook-stars';
    starsEl.textContent = '⭐ ' + starsFor(key);
    if (nameEl) li.appendChild(nameEl);
    li.appendChild(statusEl);
    li.appendChild(starsEl);
    return li;
  }

  /* One group per menu card. `parts` is a list of { title, items }: a part
     with a title (a lesson block) gets its own heading, a part without one
     is just its list. */
  function notebookGroup(title, parts) {
    var section = document.createElement('section');
    section.className = 'notebook-section';
    var heading = document.createElement('h3');
    heading.className = 'notebook-section-title';
    heading.textContent = title;
    section.appendChild(heading);
    parts.forEach(function (part) {
      if (part.title) {
        var sub = document.createElement('h4');
        sub.className = 'notebook-block-title';
        sub.textContent = part.title;
        section.appendChild(sub);
      }
      var list = document.createElement('ul');
      list.className = 'notebook-list';
      part.items.forEach(function (it) { list.appendChild(notebookItem(it.name, it.key)); });
      section.appendChild(list);
    });
    return section;
  }

  function renderNotebook() {
    var container = $('#notebookList');
    container.innerHTML = '';
    var total = 0;
    var done = 0;
    function count(key) {
      total += 1;
      if (S.state.completed[key]) done += 1;
    }

    function row(name, key) {
      count(key);
      return { name: name, key: key };
    }

    /* One group per menu card, in the menu's own order (the cards are read
       from the DOM), so each card's stars sit where the card is. Free writing
       gives no star and has no end, so it has no group here. */
    var byId = {};
    T.lessons().forEach(function (l) { byId[l.id] = l; });
    var blocks = DATA.lessonBlocks[App.i18n.locale()] || DATA.lessonBlocks.es;
    $$('#gameMenu .mode-card').forEach(function (card) {
      var mode = card.dataset.mode;
      var title = card.querySelector('.name').textContent;
      if (mode === 'free') return;
      if (mode === 'lessons') {
        /* Paso a paso: its lessons under the same block titles. */
        var parts = blocks.map(function (block) {
          var items = [];
          block.lessons.forEach(function (id) {
            if (byId[id]) items.push(row(byId[id].title, id));
          });
          /* A block of one lesson (Frases cortas, Mayúsculas...) would repeat
             its name as heading and row, so it has no heading of its own. */
          return { title: block.lessons.length > 1 ? block.title : null, items: items };
        });
        container.appendChild(notebookGroup(title, parts));
      } else if (mode === 'templates') {
        /* Textos reales: one star per text. */
        var texts = T.templates().map(function (p) {
          return row(p.title, 'template_' + p.id);
        });
        container.appendChild(notebookGroup(title, [{ items: texts }]));
      } else {
        /* A mode is one activity: its row sits under the card's title. */
        container.appendChild(notebookGroup(title, [{ items: [row(null, mode)] }]));
      }
    });

    renderNotebookSummary(done, total);
  }

  /* Two cards above the list: the stars earned in total, and how many of the
     activities are done, with a bar. The numbers are the same ones the list
     below shows, so the reader can check them against each row. */
  function summaryCard(className) {
    var card = document.createElement('div');
    card.className = 'notebook-card ' + className;
    return card;
  }

  function renderNotebookSummary(done, total) {
    var box = $('#notebookSummary');
    box.innerHTML = '';

    var stars = summaryCard('notebook-card-stars');
    var starsValue = document.createElement('span');
    starsValue.className = 'notebook-card-value';
    starsValue.textContent = String(S.state.stars);
    var starsLabel = document.createElement('span');
    starsLabel.className = 'notebook-card-label';
    var starIcon = document.createElement('span');
    starIcon.setAttribute('aria-hidden', 'true');
    starIcon.textContent = '⭐ ';
    starsLabel.appendChild(starIcon);
    starsLabel.appendChild(document.createTextNode(App.i18n.t('notebookStarsLabel')));
    stars.appendChild(starsValue);
    stars.appendChild(starsLabel);

    var doneCard = summaryCard('notebook-card-done');
    var doneValue = document.createElement('span');
    doneValue.className = 'notebook-card-value';
    doneValue.textContent = String(done);
    var doneOf = document.createElement('span');
    doneOf.className = 'notebook-card-of';
    doneOf.textContent = ' ' + App.i18n.t('notebookDoneOf').replace('{total}', total);
    doneValue.appendChild(doneOf);
    var doneLabel = document.createElement('span');
    doneLabel.className = 'notebook-card-label';
    doneLabel.textContent = App.i18n.t('notebookDoneLabel');
    var bar = document.createElement('progress');
    bar.className = 'notebook-progress';
    bar.max = Math.max(total, 1);
    bar.value = done;
    bar.setAttribute('aria-label', App.i18n.t('notebookProgressAria')
      .replace('{done}', done)
      .replace('{total}', total));
    doneCard.appendChild(doneValue);
    doneCard.appendChild(doneLabel);
    doneCard.appendChild(bar);

    box.appendChild(stars);
    box.appendChild(doneCard);
  }

  function goNotebook() {
    renderNotebook();
    T.showScreen('screenNotebook');
    /* The title of the activity is in the header now, so that is what takes the focus:
       the reader lands on the name of the screen that has just opened. */
    var title = $('#activityTitle');
    if (title) {
      title.setAttribute('tabindex', '-1');
      title.focus();
    }
  }

  T.goNotebook = goNotebook;
  T.goFree = goFree;
  T.goLessons = goLessons;
  T.goMenu = goMenu;
  T.goName = goName;
  T.goTemplates = goTemplates;
  T.renderMenu = renderMenu;
  T.renderLessons = renderLessons;
  T.renderTemplates = renderTemplates;
  T.renderNotebook = renderNotebook;
})(window.Teclatlon);
