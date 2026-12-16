/* Модель персонажа, значения по умолчанию и нормализация импорта. */
(function (modules) {
  'use strict';

  modules.createCharacter = function (D, utils, rules) {
    var { uid, record, own, num, integer, safeImage } = utils;
    var { catalogCost, generationBlood } = rules;

    var LIST_KEYS = ['disciplines', 'backgrounds', 'merits', 'flaws', 'others', 'rituals', 'discPaths'];

    function newChar() {
      var attrs = {}, abil = {};
      D.ATTR_GROUPS.forEach(function (g) { g.items.forEach(function (it) { attrs[it[0]] = 1; }); });
      D.ABIL_GROUPS.forEach(function (g) { g.items.forEach(function (it) { abil[it[0]] = 0; }); });
      return {
        v: 1,
        id: uid(),
        edition: 'vtm',
        maxDots: 5,
        profile: { name: '', player: '', chronicle: '', age: '', sex: '', nature: '', demeanor: '', concept: '', clan: '', generation: '13-е', sire: '' },
        attrs: attrs,
        abil: abil,
        disciplines: [],
        backgrounds: [],
        virtues: { conscience: 1, selfControl: 1, courage: 1 },
        merits: [],
        flaws: [],
        pathName: 'Человечность',
        path: 0,
        pillar: '',
        willpower: 0,
        willpowerTemp: 0,
        bloodMax: 10,
        blood: 10,
        perTurn: 1,
        health: [0, 0, 0, 0, 0, 0, 0],
        flaw: '',
        xpTotal: 0,
        xpSpent: 0,
        xpNotes: '',
        others: [],
        history: '',
        goals: '',
        rituals: [],
        discPaths: [],
        allies: '',
        gear: '',
        appearanceText: '',
        image: null,
        notes: '',
        freebies: { active: false, total: 15, snap: null }
      };
    }

    function normalize(src) {
      src = record(src) ? src : {};
      var c = newChar();
      // Import only known fields; never copy arbitrary keys or object prototypes.
      Object.keys(c).forEach(function (k) {
        if (!own(src, k)) return;
        if (typeof c[k] === 'string' && typeof src[k] === 'string') c[k] = src[k];
        if (typeof c[k] === 'number') c[k] = num(src[k], c[k]);
      });
      ['profile', 'attrs', 'abil', 'virtues'].forEach(function (k) {
        if (!record(src[k])) return;
        Object.keys(c[k]).forEach(function (field) {
          if (!own(src[k], field)) return;
          if (typeof c[k][field] === 'string') {
            if (typeof src[k][field] === 'string') c[k][field] = src[k][field];
          } else {
            c[k][field] = integer(src[k][field], c[k][field], k === 'abil' ? 0 : 1, 10);
          }
        });
      });
      LIST_KEYS.forEach(function (k) {
        var ids = Object.create(null);
        c[k] = Array.isArray(src[k]) ? src[k].filter(record).map(function (it) {
          var id = typeof it.id === 'string' && /^[a-zA-Z0-9_-]+$/.test(it.id) && !own(ids, it.id) ? it.id : uid();
          ids[id] = true;
          var item = { id: id, name: typeof it.name === 'string' ? it.name : '', value: integer(it.value, 0, 0, 10) };
          if (k === 'merits' || k === 'flaws') item.value = catalogCost(k, item);
          return item;
        }) : [];
      });
      if (Array.isArray(src.health) && src.health.length === 7) {
        c.health = src.health.map(function (x) { return integer(x, 0, 0, 3); });
      }
      if (!own(D.EDITIONS, c.edition)) c.edition = 'vtm';
      c.v = 1;
      c.maxDots = integer(c.maxDots, 5, 5, 10);
      c.path = integer(c.path, 0, 0, 10);
      c.willpower = integer(c.willpower, 0, 0, 10);
      c.willpowerTemp = integer(c.willpowerTemp, 0, 0, c.willpower);
      c.bloodMax = integer(c.bloodMax, 10, 0, 50);
      c.perTurn = integer(c.perTurn, 1, 0, 50);
      if (D.EDITIONS[c.edition].vamp) {
        var bloodStats = generationBlood(c.profile.generation);
        c.bloodMax = bloodStats[0];
        c.perTurn = bloodStats[1];
      }
      c.blood = integer(c.blood, 0, 0, c.bloodMax);
      c.xpTotal = integer(c.xpTotal, 0, 0, Number.MAX_SAFE_INTEGER);
      c.xpSpent = integer(c.xpSpent, 0, 0, Number.MAX_SAFE_INTEGER);
      c.image = safeImage(src.image);
      if (!/^[a-zA-Z0-9_-]+$/.test(c.id)) c.id = uid();

      if (record(src.freebies)) {
        c.freebies.total = integer(src.freebies.total, 15, 0, Number.MAX_SAFE_INTEGER);
        var snap = src.freebies.snap;
        if (src.freebies.active === true && record(snap) && record(snap.attrs) &&
            record(snap.abil) && record(snap.virtues) && record(snap.lists)) {
          var clean = { attrs: {}, abil: {}, virtues: {}, path: integer(snap.path, 0, 0, 10),
            willpower: integer(snap.willpower, 0, 0, 10), lists: {} };
          ['attrs', 'abil', 'virtues'].forEach(function (k) {
            Object.keys(c[k]).forEach(function (field) {
              clean[k][field] = integer(snap[k][field], c[k][field], k === 'abil' ? 0 : 1, 10);
            });
          });
          ['disciplines', 'backgrounds'].forEach(function (k) {
            clean.lists[k] = Object.create(null);
            if (!record(snap.lists[k])) return;
            Object.keys(snap.lists[k]).forEach(function (id) {
              clean.lists[k][id] = integer(snap.lists[k][id], 0, 0, 10);
            });
          });
          c.freebies.active = true;
          c.freebies.snap = clean;
        }
      }
      return c;
    }

    return { newChar, normalize };
  };
})(window.VTM_MODULES);
