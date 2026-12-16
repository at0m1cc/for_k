/* Уведомления и диалоги подтверждения. */
(function (modules) {
  'use strict';

  modules.createDialogs = function (utils) {
    var { $, esc } = utils;

    var toastTimer = null;
    var pendingOk = null;
    function toast(msg) {
      var t = $('#toast');
      if (!t) return;
      t.textContent = msg;
      t.classList.remove('hidden');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { t.classList.add('hidden'); }, 2300);
    }
    function askConfirm(text, okLabel, onOk) {
      var m = $('#modal');
      pendingOk = onOk;
      m.innerHTML = '<div class="box"><p>' + esc(text) + '</p><div class="row">' +
        '<button class="btn" data-act="modal-cancel">Отмена</button>' +
        '<button class="btn danger" data-act="modal-ok">' + esc(okLabel) + '</button></div></div>';
      m.classList.remove('hidden');
    }
    function closeModal() { $('#modal').classList.add('hidden'); pendingOk = null; }
    function acceptModal() {
      var callback = pendingOk;
      closeModal();
      if (callback) callback();
    }

    return { toast, askConfirm, closeModal, acceptModal };
  };
})(window.VTM_MODULES);
