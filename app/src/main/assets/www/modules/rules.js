/* Игровые расчёты: поколение, кровь, создание и свободные очки. */
(function (modules) {
  'use strict';

  modules.createRules = function (D, session, utils, dialogs) {
    var { num, clamp, own, integer } = utils;
    var { toast } = dialogs;

    function catalogCost(key, item) {
      var costs = key === 'merits' ? D.MERIT_COSTS : D.FLAW_COSTS;
      var variants=key==='flaws'&&D.FLAW_VARIANTS&&D.FLAW_VARIANTS[item.name];
      if(variants&&variants.indexOf(Number(item.value))>=0)return Number(item.value);
      return own(costs, item.name) ? costs[item.name] : integer(item.value, 0, 0, 7);
    }

    function sumGroup(obj, g, base) {
      return g.items.reduce(function (s, it) { return s + (num(obj[it[0]], base) - base); }, 0);
    }
    function sumList(list) { return list.reduce(function (s, it) { return s + num(it.value, 0); }, 0); }
    
    function edition() { return D.EDITIONS[session.ch.edition] || D.EDITIONS.vtm; }

    // V20, таблица поколения: запас крови / предел траты за ход.
    function generationBlood(generation) {
      var n = parseInt(String(generation || '13').replace(/[^0-9]/g, ''), 10) || 13;
      var table = {4:[50,10],5:[40,8],6:[30,6],7:[20,4],8:[15,3],9:[14,2],10:[13,1],11:[12,1],12:[11,1],13:[10,1],14:[10,1],15:[10,1]};
      return table[n] || [10,1];
    }
    function syncGenerationBlood() {
      if (!edition().vamp) return;
      var stats = generationBlood(session.ch.profile.generation);
      session.ch.bloodMax = stats[0];
      session.ch.perTurn = stats[1];
      session.ch.blood = clamp(num(session.ch.blood, 0), 0, session.ch.bloodMax);
    }

    function sortedEq(arr, target) {
      return arr.slice().sort(function (a, b) { return b - a; }).join() === target.join();
    }

    function calc() {
      var a = D.ATTR_GROUPS.map(function (g) { return sumGroup(session.ch.attrs, g, 1); });
      var b = D.ABIL_GROUPS.map(function (g) { return sumGroup(session.ch.abil, g, 0); });
      var maxAbil = 0;
      D.ABIL_GROUPS.forEach(function (g) { g.items.forEach(function (it) { maxAbil = Math.max(maxAbil, session.ch.abil[it[0]]); }); });
      var v = session.ch.virtues;
      return {
        a: a, b: b, maxAbil: maxAbil,
        disc: sumList(session.ch.disciplines),
        bg: sumList(session.ch.backgrounds),
        vir: v.conscience + v.selfControl + v.courage - 3,
        humanity: v.conscience + v.selfControl,
        courage: v.courage
      };
    }

    function takeSnap() {
      var s = { attrs: Object.assign({}, session.ch.attrs), abil: Object.assign({}, session.ch.abil), virtues: Object.assign({}, session.ch.virtues), path: session.ch.path, willpower: session.ch.willpower, lists: {} };
      ['disciplines', 'backgrounds'].forEach(function (k) {
        s.lists[k] = Object.create(null);
        session.ch[k].forEach(function (it) { s.lists[k][it.id] = it.value; });
      });
      return s;
    }
    function deltaObj(cur, snap) {
      var n = 0;
      Object.keys(cur).forEach(function (k) { n += Math.max(0, num(cur[k]) - num(snap[k])); });
      return n;
    }
    function deltaList(k, snap) {
      var before = snap.lists[k] || {};
      // Baseline dots cannot be refunded as freebie points.
      return session.ch[k].reduce(function (n, item) {
        return n + Math.max(0, num(item.value, 0) - (own(before, item.id) ? num(before[item.id], 0) : 0));
      }, 0);
    }
    function costList(k) {
      return session.ch[k].reduce(function (n, item) { return n + catalogCost(k, item); }, 0);
    }
    function freebieInfo() {
      var f = session.ch.freebies;
      if (!f || !f.active || !f.snap) return null;
      var C = D.FREEBIE_COST, s = f.snap;
      var rows = [
        ['Характеристики', deltaObj(session.ch.attrs, s.attrs), C.attr],
        ['Способности', deltaObj(session.ch.abil, s.abil), C.abil],
        ['Дисциплины', deltaList('disciplines', s), C.disc],
        ['Факты биографии', deltaList('backgrounds', s), C.bg],
        ['Добродетели', deltaObj(session.ch.virtues, s.virtues), C.virt],
        ['Человечность/Путь', Math.max(0, session.ch.path - s.path), C.path],
        ['Сила воли', Math.max(0, session.ch.willpower - s.willpower), C.will]
      ];
      var cost = rows.reduce(function (acc, r) { return acc + r[1] * r[2]; }, 0);
      var merits = costList('merits');
      var flawsRaw = costList('flaws');
      var flaws = Math.min(7, flawsRaw);
      return { rows: rows, merits: merits, flaws: flaws, flawsRaw: flawsRaw, spent: cost + merits - flaws };
    }

    function rollBlood() {
      var v = 1 + Math.floor(Math.random() * 10);
      if (edition().vamp) syncGenerationBlood();
      else session.ch.bloodMax = v;
      session.ch.blood = Math.min(v, session.ch.bloodMax);
      toast('Бросок d10: ' + v);
    }

    return { catalogCost, sumGroup, sumList, edition, generationBlood, syncGenerationBlood, sortedEq, calc, takeSnap, freebieInfo, rollBlood };
  };
})(window.VTM_MODULES);

