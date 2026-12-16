/* Навигация, отрисовка текущего экрана и боковое меню. */
(function (modules) {
  'use strict';

  modules.createShell = function (D, session, utils, rules, editor, dice, wiki, storage, character, dialogs) {
    var { $, esc } = utils;
    var { edition } = rules;
    var { tabProfile, tabTraits, tabAdv, tabStatus, tabNotes, tabCreate } = editor;
    var { tabDice } = dice;
    var { tabWiki } = wiki;
    var { persist, charIds, readChar, setCurrent, removeChar } = storage;
    var { normalize, newChar } = character;
    var { toast } = dialogs;

    var TABS = [
      ['profile', '👤', 'Профиль', tabProfile],
      ['traits', '💪', 'Свойства', tabTraits],
      ['adv', '⭐', 'Преимущ.', tabAdv],
      ['status', '🩸', 'Статус', tabStatus],
      ['notes', '📝', 'Записи', tabNotes],
      ['create', '✅', 'Создание', tabCreate],
      ['dice', '⚄', 'Кости', tabDice],
      ['wiki', '📚', 'Википедия', tabWiki]
    ];

    function updateHeader() {
      var p = session.ch.profile, ed = edition(), bits = [];
      $('#hName').textContent = p.name || 'Без имени';
      if (p.clan) bits.push(p.clan);
      if (ed.vamp && p.generation) bits.push(p.generation + ' поколение');
      if (!bits.length) bits.push(ed.name);
      $('#hSub').textContent = bits.join(' · ');
    }
    function buildTabbar() {
      $('#tabbar').innerHTML = TABS.filter(function (t) { return t[0] !== 'wiki'; }).map(function (t) {
        return '<button type="button" data-tab="' + t[0] + '"><span class="ic">' + t[1] + '</span><span>' + t[2] + '</span></button>';
      }).join('');
    }
    function updateTabbar() {
      var bar = $('#tabbar');
      bar.classList.toggle('wiki-hidden', session.tab === 'wiki');
      document.body.classList.toggle('wiki-reading', session.tab === 'wiki');
      var btns = document.querySelectorAll('#tabbar button');
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle('act', btns[i].getAttribute('data-tab') === session.tab);
      }
    }
    function render(keepScroll) {
      var y = window.pageYOffset;
      var fn = TABS.filter(function (t) { return t[0] === session.tab; })[0][3];
      $('#view').innerHTML = fn();
      updateHeader();
      updateTabbar();
      window.scrollTo(0, keepScroll === false ? 0 : y);
    }
    function setTab(t) {
      if (!TABS.some(function (item) { return item[0] === t; })) return;
      if (t === 'wiki' && session.tab !== 'wiki') { session.previousTab = session.tab; session.wikiPage = null; session.wikiHistory = []; }
      session.tab = t;
      render(false);
    }

    function openWikiPage(category, name) {
      var sections = Array.from(document.querySelectorAll('#view details.wiki-section'));
      session.wikiHistory.push({ page: session.wikiPage, y: window.pageYOffset, expanded: sections.map(function (el) { return el.open; }) });
      session.wikiPage = { category: category, name: name };
      render(false);
    }
    function backWiki() {
      var previous = session.wikiHistory.pop();
      session.wikiPage = previous ? previous.page : null;
      render(false);
      if (!previous) return;
      Array.from(document.querySelectorAll('#view details.wiki-section')).forEach(function (el, i) {
        el.open = Boolean(previous.expanded[i]);
      });
      window.scrollTo(0, previous.y);
    }

    function menuOpen() { return !$('#drawer').classList.contains('hidden'); }
    var drawerCloseTimer = null;
    function openMenu() {
      persist();
      clearTimeout(drawerCloseTimer);
      renderDrawer();
      $('#overlay').classList.remove('hidden');
      $('#drawer').classList.remove('hidden');
      $('#drawer').setAttribute('aria-hidden', 'false');
      requestAnimationFrame(function () { $('#drawer').classList.add('open'); $('#overlay').classList.add('open'); });
    }
    function closeMenu() {
      var drawer = $('#drawer'), overlay = $('#overlay');
      drawer.classList.remove('open');
      overlay.classList.remove('open');
      drawer.setAttribute('aria-hidden', 'true');
      clearTimeout(drawerCloseTimer);
      drawerCloseTimer = setTimeout(function () { drawer.classList.add('hidden'); overlay.classList.add('hidden'); }, 280);
    }
    function renderDrawer() {
      var ids = charIds();
      var h = '<h2>Персонажи</h2>';
      ids.forEach(function (id) {
        var c = id === session.ch.id ? session.ch : readChar(id);
        if (!c) return;
        var p = c.profile || {};
        var ed = D.EDITIONS[c.edition] || D.EDITIONS.vtm;
        h += '<div class="crow"><button type="button" class="cbtn' + (id === session.ch.id ? ' cur' : '') + '" data-act="open-char" data-id="' + esc(id) + '">' +
          '<b>' + esc(p.name || 'Без имени') + '</b><small>' + esc([p.clan, ed.name].filter(Boolean).join(' · ')) + '</small></button>' +
          '<button type="button" class="del" data-act="ask-del-char" data-id="' + esc(id) + '" aria-label="Удалить персонажа">🗑</button></div>';
      });
      h += '<button type="button" class="btn primary" data-act="new">＋ Новый персонаж</button>' +
        '<button type="button" class="btn" data-act="dup">Дублировать текущего</button>' +
        '<h2>Файл</h2>' +
        '<button type="button" class="btn" data-act="save">Сохранить в файл (.json)</button>' +
        '<button type="button" class="btn" data-act="load">Загрузить из файла</button>' +
        '<h2>Внешний вид</h2>' +
        '<label class="fld"><span>Цвет фона</span><input type="color" id="bgColor" value="' + esc(session.settings.bgColor || '#0b0b0d') + '"></label>' +
        '<button type="button" class="btn" data-act="pick-bg">Изображение фона</button>' +
        '<button type="button" class="btn" data-act="reset-bg">Сбросить фон</button>' +
        '<h2>Экран</h2>' +
        '<button type="button" class="btn" data-act="fullscreen">Полноэкранный режим</button>' +
        '<section class="card" style="margin-top:22px"><h2>Полезное</h2><p class="legend">Справочник по правилам, кланам, Дисциплинам и путям V20.</p><button type="button" class="btn" data-act="wiki">📚 Википедия</button></section>' +
        '<p class="legend" style="margin-top:18px">Данные хранятся в памяти приложения на этом устройстве. Чтобы не потерять лист — сохраняй его в файл.<br>Идея основана на онлайн-листе персонажа VtM V20 (trechkalov.com/vtm).</p>';
      $('#drawer').innerHTML = h;
    }

    function openChar(id) {
      if (!persist()) return;
      var c = readChar(id);
      if (!c) { toast('Персонаж не найден'); return; }
      session.ch = normalize(c);
      setCurrent(session.ch.id);
      session.tab = 'profile';
      closeMenu();
      render(false);
    }
    function deleteChar(id) {
      var ids = removeChar(id);
      if (!ids) return;
      if (session.ch.id === id) {
        if (ids.length) {
          session.ch = normalize(readChar(ids[0]));
        } else {
          session.ch = newChar();
        }
        persist();
        session.tab = 'profile';
        render(false);
      }
      renderDrawer();
    }

    return { updateHeader, buildTabbar, render, setTab, openWikiPage, backWiki, menuOpen, openMenu, closeMenu, renderDrawer, openChar, deleteChar };
  };
})(window.VTM_MODULES);
