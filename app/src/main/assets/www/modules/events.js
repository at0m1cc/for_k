/* Контроллер событий листа, меню и Android Back. */
(function (modules) {
  'use strict';

  modules.createEvents = function (D, session, utils, rules, storage, character, dice, dialogs, shell, files, arena) {
    var { $, uid, num, clamp, integer, getp, setp } = utils;
    var { rollBlood, takeSnap, syncGenerationBlood } = rules;
    var { persist, saveSoon, saveSettings } = storage;
    var { newChar, normalize } = character;
    var { rollDice, setDiceCount } = dice;
    var { toast, askConfirm, closeModal, acceptModal } = dialogs;
    var { render, updateHeader, setTab, openWikiPage, backWiki, menuOpen, openMenu, closeMenu, renderDrawer, openChar, deleteChar } = shell;
    var { exportChar, applyBg, fullscreen } = files;

    function onPip(pip) {
      var box = pip.parentNode;
      var path = box.getAttribute('data-path');
      var min = num(box.getAttribute('data-min'), 0);
      var v = num(pip.getAttribute('data-v'), 0);
      var cur = num(getp(session.ch, path), 0);
      var nv = Math.max(min, v === cur ? v - 1 : v);
      if (path === 'willpower') {
        var full = session.ch.willpowerTemp >= cur;
        session.ch.willpower = nv;
        session.ch.willpowerTemp = full ? nv : Math.min(session.ch.willpowerTemp, nv);
      } else {
        setp(session.ch, path, nv);
      }
      saveSoon();
      render();
    }

    function onAct(el) {
      var act = el.getAttribute('data-act');
      var key = el.getAttribute('data-key');
      var i = num(el.getAttribute('data-i'), 0);
      if (act === 'arena') { closeMenu(); setTab('arena'); return; }
      if (act === 'arena-exit') { arena.pause(); setTab(session.arenaReturnTab || 'profile'); return; }
      if (act && act.indexOf('arena-') === 0) { arena.onArenaAct(act); return; }
      switch (act) {
        case 'add':
          session.ch[key].push({ id: uid(), name: '', value: (key === 'merits' || key === 'flaws') ? 0 : 1 });
          saveSoon(); render();
          setTimeout(function () {
            var els = document.querySelectorAll('[data-bind^="' + key + '."][data-bind$=".name"]');
            if (els.length) els[els.length - 1].focus();
          }, 30);
          break;
        case 'del':
          session.ch[key].splice(i, 1);
          saveSoon(); render();
          break;
        case 'step':
          var path = el.getAttribute('data-path');
          var nv = clamp(num(getp(session.ch, path), 0) + num(el.getAttribute('data-d'), 0), num(el.getAttribute('data-min'), 0), num(el.getAttribute('data-max'), 99));
          setp(session.ch, path, nv);
          if (path === 'bloodMax') session.ch.blood = Math.min(session.ch.blood, nv);
          saveSoon(); render();
          break;
        case 'health':
          session.ch.health[i] = ((session.ch.health[i] || 0) + 1) % 4;
          saveSoon(); render();
          break;
        case 'fix':
          var what = el.getAttribute('data-what');
          if (what === 'path') session.ch.path = session.ch.virtues.conscience + session.ch.virtues.selfControl;
          if (what === 'will') { session.ch.willpower = session.ch.virtues.courage; session.ch.willpowerTemp = session.ch.willpower; }
          saveSoon(); render();
          break;
        case 'roll-blood':
          rollBlood(); saveSoon(); render();
          break;
        case 'roll-dice':
          rollDice();
          render();
          break;
        case 'freebie-start':
          session.ch.freebies.active = true;
          session.ch.freebies.total = integer(session.ch.freebies.total, 15, 0, Number.MAX_SAFE_INTEGER);
          session.ch.freebies.snap = takeSnap();
          saveSoon(); render();
          break;
        case 'freebie-stop':
          session.ch.freebies.active = false;
          session.ch.freebies.snap = null;
          saveSoon(); render();
          break;
        case 'pick-img': $('#fileImg').click(); break;
        case 'del-img': session.ch.image = null; saveSoon(); render(); break;

        /* меню */
        case 'wiki': closeMenu(); setTab('wiki'); break;
        case 'wiki-exit': setTab(session.previousTab); break;
        case 'open-char': openChar(el.getAttribute('data-id')); break;
        case 'ask-del-char':
          var id = el.getAttribute('data-id');
          askConfirm('Удалить этого персонажа? Это действие нельзя отменить.', 'Удалить', function () { deleteChar(id); });
          break;
        case 'new':
          if (!persist()) break;
          arena.pause(); session.ch = newChar(); persist(); session.tab = 'profile';
          closeMenu(); render(false);
          break;
        case 'dup':
          if (!persist()) break;
          var copy = JSON.parse(JSON.stringify(session.ch));
          copy.id = uid();
          copy.profile.name = (copy.profile.name || 'Персонаж') + ' (копия)';
          arena.pause(); session.ch = normalize(copy); persist(); session.tab = 'profile';
          closeMenu(); render(false);
          toast('Копия создана');
          break;
        case 'save': exportChar(); break;
        case 'load': $('#fileJson').click(); break;
        case 'pick-bg': $('#fileBg').click(); break;
        case 'reset-bg':
          session.settings.bgColor = '#0b0b0d'; session.settings.bgImage = null;
          saveSettings(); applyBg(); renderDrawer();
          break;
        case 'fullscreen': closeMenu(); fullscreen(); break;

        /* модальное окно */
        case 'modal-ok':
          acceptModal();
          break;
        case 'modal-cancel': closeModal(); break;
      }
    }

    function afterBind(path) {
      if (path === 'profile.name' || path === 'profile.clan' || path === 'profile.generation' || path === 'edition') updateHeader();
      if (path === 'profile.generation' || path === 'edition') syncGenerationBlood();
      if (path === 'xpTotal' || path === 'xpSpent') {
        var left = session.ch.xpTotal - session.ch.xpSpent;
        var el = $('#xpLeft');
        if (el) { el.textContent = String(left); el.classList.toggle('neg', left < 0); }
        var bar = $('.xp-progress span');
        var ratio = session.ch.xpTotal > 0 ? clamp(session.ch.xpSpent / session.ch.xpTotal * 100, 0, 100) : 0;
        if (bar) bar.style.width = ratio + '%';
        var pct = $('.xp-balance > small');
        if (pct) pct.textContent = Math.round(ratio) + '% использовано';
      }
    }

    function onBind(e) {
      var el = e.target;
      if (!el || !el.getAttribute) return;
      var path = el.getAttribute('data-bind');
      if (!path) return;
      var v = el.value;
      if (el.getAttribute('data-num')) {
        v = integer(String(v).replace(',', '.'), 0, path === 'maxDots' ? 5 : 0, path === 'maxDots' ? 10 : Number.MAX_SAFE_INTEGER);
        if (e.type === 'change' && el.value !== '') el.value = String(v);
      }
      setp(session.ch, path, v);
      // Choosing a catalog merit/flaw assigns its printed point value automatically.
      var meritMatch = path.match(/^merits\.(\d+)\.name$/);
      var flawMatch = path.match(/^flaws\.(\d+)\.name$/);
      if (meritMatch) {
        var meritItem = session.ch.merits[Number(meritMatch[1])];
        if (meritItem && Object.prototype.hasOwnProperty.call(D.MERIT_COSTS, meritItem.name)) {
          meritItem.value = D.MERIT_COSTS[meritItem.name];
        }
      } else if (flawMatch) {
        var flawItem = session.ch.flaws[Number(flawMatch[1])];
        if (flawItem && Object.prototype.hasOwnProperty.call(D.FLAW_COSTS, flawItem.name)) {
          flawItem.value = D.FLAW_COSTS[flawItem.name];
        }
      }
      saveSoon();
      afterBind(path);
      if ((el.getAttribute('data-rerender') || path === 'profile.generation' || meritMatch || flawMatch) && e.type === 'change') render();
    }

    function bindEvents() {
      document.addEventListener('click', function (e) {
        var t = e.target;
        if (!t || !t.closest) return;
        var wikiOpen = t.closest('[data-wiki-open]');
        if (wikiOpen) { openWikiPage(wikiOpen.getAttribute('data-wiki-open'), wikiOpen.getAttribute('data-wiki-name')); return; }
        if (t.closest('[data-wiki-back]')) { backWiki(); return; }
        var pip = t.closest('.pip');
        if (pip) { onPip(pip); return; }
        var tb = t.closest('[data-tab]');
        if (tb) { setTab(tb.getAttribute('data-tab')); return; }
        var a = t.closest('[data-act]');
        if (a) { onAct(a); return; }
        if (t.closest('#menuBtn')) { openMenu(); return; }
        if (t.id === 'overlay') { closeMenu(); return; }
        if (t.id === 'modal') { closeModal(); }
      });
      document.addEventListener('input', function (e) {
        if (e.target && e.target.id === 'bgColor') {
          session.settings.bgColor = e.target.value; saveSettings(); applyBg(); return;
        }
        onBind(e);
      });
      document.addEventListener('change', function (e) {
        if (e.target && e.target.getAttribute) {
          var arenaField = e.target.getAttribute('data-arena-field');
          if (arenaField) {
            arena.setField(arenaField, Number(e.target.getAttribute('data-arena-slot')), e.target.value, e.target.checked);
            return;
          }
        }
        if (e.target && e.target.id === 'diceCount') {
          setDiceCount(e.target.value);
          render();
          return;
        }
        onBind(e);
      });

      // Прячем нижнюю панель, пока открыта экранная клавиатура
      function isTextEl(el) { return el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && el.type === 'text')); }
      document.addEventListener('focusin', function (e) { if (isTextEl(e.target)) document.body.classList.add('kb'); });
      document.addEventListener('focusout', function () {
        setTimeout(function () { if (!isTextEl(document.activeElement)) document.body.classList.remove('kb'); }, 60);
      });
    }

    function bindLifecycle() {
      // Кнопка «Назад» в Android: true — событие обработано
      window.__back = function () {
        if (!$('#modal').classList.contains('hidden')) { closeModal(); return true; }
        if (menuOpen()) { closeMenu(); return true; }
        if (session.tab === 'arena') { arena.pause(); setTab(session.arenaReturnTab || 'profile'); return true; }
        if (session.tab === 'wiki') {
          if (session.wikiPage) backWiki();
          else setTab(session.previousTab);
          return true;
        }
        if (!persist()) return true;
        return false;
      };
      window.addEventListener('pagehide', function () { arena.pause(); persist(); });
      document.addEventListener('visibilitychange', function () { if (document.hidden) { arena.pause(); persist(); } else if (session.tab === 'arena') render(); });
    }

    return { bindEvents, bindLifecycle, onAct };
  };
})(window.VTM_MODULES);

