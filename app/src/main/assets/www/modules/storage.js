/* Локальное хранилище, автосохранение и восстановление сессии. */
(function (modules) {
  'use strict';

  modules.createStorage = function (session, utils, character, dialogs) {
    var { record, safeImage } = utils;
    var { newChar, normalize } = character;
    var { toast } = dialogs;

    var LS = {
      get: function (k, d) {
        try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; }
      },
      set: function (k, v) {
        try { localStorage.setItem(k, JSON.stringify(v)); return true; }
        catch (e) { toast('Не удалось сохранить: нет места в памяти'); return false; }
      },
      del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
    };

    function charIds() {
      var ids = LS.get('vtm.ids', []);
      return Array.isArray(ids) ? ids.filter(function (id, i) {
        return typeof id === 'string' && ids.indexOf(id) === i;
      }) : [];
    }

    var saveTimer = null;

    function persist() {
      if (!session.ch) return;
      clearTimeout(saveTimer);
      saveTimer = null;
      if (!LS.set('vtm.c.' + session.ch.id, session.ch)) return false;
      var ids = charIds();
      if (ids.indexOf(session.ch.id) < 0) { ids.push(session.ch.id); if (!LS.set('vtm.ids', ids)) return false; }
      return LS.set('vtm.cur', session.ch.id);
    }
    function saveSoon() {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(persist, 250);
    }
    function saveSettings() { LS.set('vtm.settings', session.settings); }

    function readChar(id) { return LS.get('vtm.c.' + id, null); }
    function setCurrent(id) { return LS.set('vtm.cur', id); }
    function removeChar(id) {
      var ids = charIds().filter(function (x) { return x !== id; });
      if (!LS.set('vtm.ids', ids)) return null;
      LS.del('vtm.c.' + id);
      return ids;
    }

    function loadSession() {
      var s = LS.get('vtm.settings', {});
      session.settings = { bgColor: record(s) && /^#[0-9a-f]{6}$/i.test(s.bgColor) ? s.bgColor : '#0b0b0d', bgImage: record(s) ? safeImage(s.bgImage) : null };
      var ids = charIds();
      var cur = LS.get('vtm.cur', null);
      var c = null;
      if (cur && ids.indexOf(cur) >= 0) c = LS.get('vtm.c.' + cur, null);
      if (!record(c)) {
        c = null;
        ids.some(function (id) { var saved = LS.get('vtm.c.' + id, null); if (!record(saved)) return false; c = saved; return true; });
      }
      session.ch = c ? normalize(c) : newChar();
      if (!c) persist();
    }

    return { charIds, persist, saveSoon, saveSettings, readChar, setCurrent, removeChar, loadSession };
  };
})(window.VTM_MODULES);
