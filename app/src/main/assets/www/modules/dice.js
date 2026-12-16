/* Генератор d10 и представление результатов. */
(function (modules) {
  'use strict';

  modules.createDice = function (utils) {
    var { num, clamp } = utils;

    var diceCount = 5;
    var diceResults = [];

    function tabDice() {
      var count = clamp(diceCount, 1, 30);
      var h = '<section class="card dice-card"><div class="dice-heading"><div><h2>Бросок костей</h2><p>Бросок пула d10 для системы Storyteller</p></div><span class="dice-mark">D10</span></div>' +
        '<label class="fld dice-count"><span>Количество кубиков</span><select id="diceCount">';
      for (var n = 1; n <= 30; n++) h += '<option value="' + n + '"' + (n === count ? ' selected' : '') + '>' + n + ' ' + (n === 1 ? 'кубик' : (n < 5 ? 'кубика' : 'кубиков')) + '</option>';
      h += '</select></label><div class="dice-tray" aria-live="polite">';
      for (var i = 0; i < count; i++) {
        var value = diceResults.length === count ? diceResults[i] : null;
        var state = value === 1 ? ' die-one' : (value === 10 ? ' die-ten' : '');
        h += '<div class="die' + state + (value == null ? ' die-empty' : '') + '"><svg viewBox="0 0 100 100" role="img" aria-label="' + (value == null ? 'Кубик d10' : 'Выпало ' + value) + '"><path class="die-outline" d="M29 5 L71 5 L95 29 L95 71 L71 95 L29 95 L5 71 L5 29 Z"/><text x="50" y="59" text-anchor="middle">' + (value == null ? '10' : value) + '</text></svg></div>';
      }
      h += '</div><button type="button" class="btn primary dice-roll" data-act="roll-dice"><span>⚄</span> Бросить ' + count + 'd10</button>' +
        '<p class="dice-legend">1 — красный контур · 10 — зелёный контур · остальные результаты — белые.</p></section>';
      return h;
    }

    function rollDice() {
      diceResults = Array.from({ length: clamp(diceCount, 1, 30) }, function () { return 1 + Math.floor(Math.random() * 10); });
    }
    function setDiceCount(value) {
      diceCount = clamp(num(value, 5), 1, 30);
      diceResults = [];
    }

    return { tabDice, rollDice, setDiceCount };
  };
})(window.VTM_MODULES);
