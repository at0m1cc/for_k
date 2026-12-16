/* Импорт и экспорт JSON, изображения, фон и Android-мост. */
(function (modules) {
  'use strict';

  modules.createFiles = function (session, utils, storage, character, dialogs, shell) {
    var { $, uid } = utils;
    var { persist, saveSettings } = storage;
    var { normalize } = character;
    var { toast } = dialogs;
    var { closeMenu, render } = shell;

    function fileSafe(s) { return String(s || 'character').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'character'; }

    function exportChar() {
      persist();
      var data = JSON.stringify({ app: 'vtm-sheet', version: 1, character: session.ch }, null, 2);
      var name = fileSafe(session.ch.profile.name) + '.json';
      if (window.Android && window.Android.saveFile) {
        window.Android.saveFile(name, data);
        return;
      }
      var blob = new Blob([data], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }

    function readImage(file, maxSide, cb) {
      var fr = new FileReader();
      fr.onload = function () {
        var img = new Image();
        img.onload = function () {
          var s = Math.min(1, maxSide / Math.max(img.width, img.height));
          var w = Math.max(1, Math.round(img.width * s)), h = Math.max(1, Math.round(img.height * s));
          var cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(img, 0, 0, w, h);
          cb(cv.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = function () { toast('Не удалось открыть изображение'); };
        img.src = fr.result;
      };
      fr.onerror = function () { toast('Не удалось прочитать изображение'); };
      fr.readAsDataURL(file);
    }

    function applyBg() {
      var bg = $('#bg');
      bg.style.backgroundColor = session.settings.bgColor || '#0b0b0d';
      bg.style.backgroundImage = session.settings.bgImage ? 'url("' + session.settings.bgImage + '")' : 'none';
    }

    function fullscreen() {
      if (window.Android && window.Android.toggleFullscreen) { window.Android.toggleFullscreen(); return; }
      var el = document.documentElement;
      if (document.fullscreenElement) { document.exitFullscreen(); }
      else if (el.requestFullscreen) { el.requestFullscreen(); }
    }

    function bindFiles() {
      $('#fileJson').addEventListener('change', function () {
        var f = this.files && this.files[0];
        this.value = '';
        if (!f) return;
        var fr = new FileReader();
        fr.onload = function () {
          try {
            var o = JSON.parse(fr.result);
            var src = (o && o.character) ? o.character : o;
            if (!src || typeof src !== 'object' || (!src.profile && !src.attrs)) throw new Error('bad');
            if (!persist()) return;
            var c = normalize(src);
            c.id = uid();
            session.ch = c; persist(); session.tab = 'profile';
            closeMenu(); render(false);
            toast('Загружено: ' + (c.profile.name || 'персонаж'));
          } catch (err) {
            toast('Не удалось прочитать файл');
          }
        };
        fr.onerror = function () { toast('Не удалось прочитать файл'); };
        fr.readAsText(f);
      });
      $('#fileImg').addEventListener('change', function () {
        var f = this.files && this.files[0];
        this.value = '';
        if (!f) return;
        var target = session.ch.id;
        readImage(f, 700, function (data) {
          if (session.ch.id !== target) { toast('Персонаж сменился; изображение не применено'); return; }
          session.ch.image = data; persist(); render();
        });
      });
      $('#fileBg').addEventListener('change', function () {
        var f = this.files && this.files[0];
        this.value = '';
        if (!f) return;
        readImage(f, 1280, function (data) { session.settings.bgImage = data; saveSettings(); applyBg(); toast('Фон обновлён'); });
      });
    }

    return { exportChar, applyBg, fullscreen, bindFiles };
  };
})(window.VTM_MODULES);
