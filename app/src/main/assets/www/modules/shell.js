/* Навигация, отрисовка текущего экрана и боковое меню. */
(function (modules) {
  'use strict';

  modules.createShell = function (D, session, utils, rules, editor, dice, wiki, storage, character, dialogs, arena) {
    var { $, esc } = utils;
    var { edition } = rules;
    var { tabProfile, tabTraits, tabAdv, tabStatus, tabNotes, tabCreate } = editor;
    var { tabDice } = dice;
    var { tabWiki } = wiki;
    var { persist, charIds, readChar, setCurrent, removeChar } = storage;
    var { normalize, newChar } = character;
    var { toast } = dialogs;

    var TAB_ICONS = {
      profile: '<path d="M4 20v-1.5c0-3.1 3.6-5.3 8-5.3s8 2.2 8 5.3V20"/><circle cx="12" cy="7.5" r="3.5"/><path d="M7.5 15.1 12 20l4.5-4.9"/>',
      traits: '<path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7Z"/><path d="m12 6 5.2 3v6L12 18l-5.2-3V9Z"/><path d="M12 6v12M6.8 9l10.4 6m0-6L6.8 15"/>',
      adv: '<path d="M12 2.5 20 9l-8 12.5L4 9Z"/><path d="M4 9h16M8 9l4-6.5L16 9l-4 12.5Z"/>',
      status: '<path d="M12 2.5C10 6.8 5 11 5 15a7 7 0 0 0 14 0c0-4-5-8.2-7-12.5Z"/><path d="M8 15.5h2.5l1.5-3 1.5 5 1-2H16"/>',
      notes: '<path d="M5 3.5h12a2 2 0 0 1 2 2V20H6a2 2 0 0 1-2-2V4.5a1 1 0 0 1 1-1Z"/><path d="M7 3.5V20m3-12h6m-6 4h6m-6 4h4"/><path d="M19 6h1.5v11H19"/>',
      create: '<path d="M8 4H5v17h14V4h-3M9 2.5h6v4H9Z"/><path d="m8 13 2.5 2.5L16 10m-8 8h8"/>',
      dice: '<path d="M7 2.5h10L21.5 7v10L17 21.5H7L2.5 17V7Z"/><path d="m7 9 2-1v8m-2 0h4m2-6.5a1.5 1.5 0 0 1 3 0v5a1.5 1.5 0 0 1-3 0Z"/>'
    };

    function tabIcon(name) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + TAB_ICONS[name] + '</svg>';
    }

    var TABS = [
      ['profile', 'profile', 'Профиль', tabProfile],
      ['traits', 'traits', 'Свойства', tabTraits],
      ['adv', 'adv', 'Преимущ.', tabAdv],
      ['status', 'status', 'Статус', tabStatus],
      ['notes', 'notes', 'Записи', tabNotes],
      ['create', 'create', 'Создание', tabCreate],
      ['dice', 'dice', 'Кости', tabDice],
      ['wiki', 'wiki', 'Википедия', tabWiki],
      ['arena', 'arena', 'Арена', arena.tabArena]
    ];

    function updateHeader() {
      if (session.tab === 'arena') {
        $('#hName').textContent = 'Арена';
        $('#hSub').textContent = 'Текстовый симулятор боя';
        return;
      }
      var p = session.ch.profile, ed = edition(), bits = [];
      $('#hName').textContent = p.name || 'Без имени';
      if (p.clan) bits.push(p.clan);
      if (ed.vamp && p.generation) bits.push(p.generation + ' поколение');
      if (!bits.length) bits.push(ed.name);
      $('#hSub').textContent = bits.join(' · ');
    }
    function buildTabbar() {
      $('#tabbar').innerHTML = TABS.filter(function (t) { return t[0] !== 'wiki' && t[0] !== 'arena'; }).map(function (t) {
        return '<button type="button" data-tab="' + t[0] + '"><span class="ic">' + tabIcon(t[1]) + '</span><span>' + t[2] + '</span></button>';
      }).join('');
    }
    function updateTabbar() {
      var bar = $('#tabbar');
      bar.classList.toggle('wiki-hidden', (session.tab === 'wiki' || session.tab === 'arena'));
      document.body.classList.toggle('wiki-reading', (session.tab === 'wiki' || session.tab === 'arena'));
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
      if (session.tab === 'arena' && t !== 'arena') arena.pause();
      if (t === 'arena' && session.tab !== 'arena') {
        var from = session.tab === 'wiki' ? session.previousTab : session.tab;
        if (from !== 'arena') session.arenaReturnTab = from;
      }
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
      if (session.tab === 'arena') { arena.pause(); render(); }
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
        '<section class="card" style="margin-top:22px"><h2>Полезное</h2><p class="legend">Справочник по правилам, кланам, Дисциплинам и путям V20.</p><button type="button" class="btn" data-act="wiki">📚 Википедия</button><button type="button" class="btn arena-menu-btn" data-act="arena"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 3l6 2 10 10-3 3L7 8 4 3Zm16 0-6 2-4 4M4 20l5-5m6 0 5 5M3 16l5 5m8-5 5 5" stroke-linecap="round" stroke-linejoin="round"/></svg> Арена · симулятор боя</button></section>' +
        '<p class="legend" style="margin-top:18px">Данные хранятся в памяти приложения на этом устройстве. Чтобы не потерять лист — сохраняй его в файл.<br>Идея основана на онлайн-листе персонажа VtM V20 (trechkalov.com/vtm).</p>';
      $('#drawer').innerHTML = h;
    }

    function openChar(id) {
      if (!persist()) return;
      var c = readChar(id);
      if (!c) { toast('Персонаж не найден'); return; }
      session.ch = normalize(c);
      setCurrent(session.ch.id);
      arena.pause();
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
        arena.pause();
      session.tab = 'profile';
        render(false);
      }
      renderDrawer();
    }

    return { updateHeader, buildTabbar, render, setTab, openWikiPage, backWiki, menuOpen, openMenu, closeMenu, renderDrawer, openChar, deleteChar };
  };
})(window.VTM_MODULES);

