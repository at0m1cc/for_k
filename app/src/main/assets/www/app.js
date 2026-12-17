/* Точка входа: создание модулей и запуск. */
(function (window) {
  'use strict';

  var M = window.VTM_MODULES;
  var D = window.VTM_DATA;
  var session = M.createSession();
  var utils = M.utils;
  var { $, esc } = utils;
  var dialogs = M.createDialogs(utils);
  var rules = M.createRules(D, session, utils, dialogs);
  var character = M.createCharacter(D, utils, rules);
  var storage = M.createStorage(session, utils, character, dialogs);
  var templates = M.createTemplates(D, session, utils);
  var editor = M.createEditor(D, session, utils, rules, templates);
  var dice = M.createDice(utils);
  var wiki = M.createWiki(D, session, utils);
  var arena = M.createArena(session, utils, storage, character, dialogs);
  var shell = M.createShell(D, session, utils, rules, editor, dice, wiki, storage, character, dialogs, arena);
  arena.setRender(function () { if (session.tab === 'arena') shell.render(); });
  var files = M.createFiles(session, utils, storage, character, dialogs, shell);
  var events = M.createEvents(D, session, utils, rules, storage, character, dice, dialogs, shell, files, arena);

  function init() {
    storage.loadSession();

    $('#dl-disc').innerHTML = D.DISCIPLINES.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('');
    $('#dl-bg').innerHTML = D.SUGGEST.backgrounds.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('');
    $('#dl-merit').innerHTML = D.MERITS.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('');
    $('#dl-flaw').innerHTML = D.FLAWS.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('');
    rules.syncGenerationBlood();
    shell.buildTabbar();
    files.applyBg();
    shell.render(false);
  }

  events.bindEvents();
  files.bindFiles();
  events.bindLifecycle();
  init();
  window.VTM_READY = true;
})(window);

