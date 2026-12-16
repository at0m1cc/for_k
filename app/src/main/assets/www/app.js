(function () {
  'use strict';

  var D = window.VTM_DATA;

  /* ---------------------------------------------------------------
   * Утилиты
   * ------------------------------------------------------------- */
  function $(s, el) { return (el || document).querySelector(s); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function num(v, d) { v = Number(v); return isFinite(v) ? v : (d || 0); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function record(o) { return o && typeof o === 'object' && !Array.isArray(o); }
  function integer(v, fallback, min, max) {
    return clamp(Math.floor(num(v, fallback)), min, max);
  }
  function safeImage(v) {
    return typeof v === 'string' && /^data:image\/(?:jpeg|png|gif|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(v) ? v : null;
  }
  function catalogCost(key, item) {
    var costs = key === 'merits' ? D.MERIT_COSTS : D.FLAW_COSTS;
    return own(costs, item.name) ? costs[item.name] : integer(item.value, 0, 0, 7);
  }
  function charIds() {
    var ids = LS.get('vtm.ids', []);
    return Array.isArray(ids) ? ids.filter(function (id, i) {
      return typeof id === 'string' && ids.indexOf(id) === i;
    }) : [];
  }
  function getp(o, p) {
    return p.split('.').reduce(function (a, k) { return a == null ? undefined : a[k]; }, o);
  }
  function setp(o, p, v) {
    var ks = p.split('.'), a = o;
    for (var i = 0; i < ks.length - 1; i++) a = a[ks[i]];
    a[ks[ks.length - 1]] = v;
  }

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

  /* ---------------------------------------------------------------
   * Состояние
   * ------------------------------------------------------------- */
  var ch = null;                // текущий персонаж
  var tab = 'profile';
  var settings = { bgColor: '#0b0b0d', bgImage: null };
  var saveTimer = null;
  var pendingOk = null;
  var wikiPage = null;
  var previousTab = 'profile';
  var wikiHistory = [];
  var diceCount = 5;
  var diceResults = [];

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

  /* ---------------------------------------------------------------
   * Хранилище
   * ------------------------------------------------------------- */
  function persist() {
    if (!ch) return;
    clearTimeout(saveTimer);
    saveTimer = null;
    if (!LS.set('vtm.c.' + ch.id, ch)) return false;
    var ids = charIds();
    if (ids.indexOf(ch.id) < 0) { ids.push(ch.id); if (!LS.set('vtm.ids', ids)) return false; }
    return LS.set('vtm.cur', ch.id);
  }
  function saveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 250);
  }
  function saveSettings() { LS.set('vtm.settings', settings); }

  /* ---------------------------------------------------------------
   * Уведомления и диалоги
   * ------------------------------------------------------------- */
  var toastTimer = null;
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

  /* ---------------------------------------------------------------
   * Шаблонные помощники
   * ------------------------------------------------------------- */
  function track(path, value, max, min, cls) {
    var h = '<span class="trk ' + (cls || '') + '" data-path="' + path + '" data-min="' + (min || 0) + '">';
    for (var i = 1; i <= max; i++) {
      h += '<button type="button" class="pip' + (i <= value ? ' on' : '') + '" data-v="' + i + '" aria-label="' + i + '"></button>';
    }
    return h + '</span>';
  }
  function traitRow(label, path, value, max, min) {
    return '<div class="trow' + (max > 5 ? ' wide' : '') + '"><span class="tl">' + esc(label) + '</span>' + track(path, value, max, min) + '</div>';
  }
  function stepper(path, val, min, max) {
    var a = ' data-act="step" data-path="' + path + '" data-min="' + min + '" data-max="' + max + '"';
    return '<span class="stepper"><button type="button"' + a + ' data-d="-1">−</button><b>' + val +
      '</b><button type="button"' + a + ' data-d="1">+</button></span>';
  }
  function optionHtml(v, l, cur) {
    return '<option value="' + esc(v) + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(l) + '</option>';
  }
  function selectField(label, path, options, o) {
    o = o || {};
    var cur = getp(ch, path);
    var found = false;
    var h = '<label class="fld"><span>' + esc(label) + '</span><select data-bind="' + path + '"' +
      (o.num ? ' data-num="1"' : '') + (o.rerender ? ' data-rerender="1"' : '') + '>';
    if (o.empty !== false) h += '<option value="">—</option>';
    options.forEach(function (opt) {
      if (opt && opt.group) {
        h += '<optgroup label="' + esc(opt.group) + '">';
        opt.items.forEach(function (it) { if (it === cur) found = true; h += optionHtml(it, it, cur); });
        h += '</optgroup>';
      } else {
        var v = Array.isArray(opt) ? opt[0] : opt;
        var l = Array.isArray(opt) ? opt[1] : opt;
        if (String(v) === String(cur)) found = true;
        h += optionHtml(v, l, cur);
      }
    });
    if (!found && cur !== '' && cur != null) h += optionHtml(cur, cur, cur);
    return h + '</select></label>';
  }
  function textField(label, path, o) {
    o = o || {};
    var v = getp(ch, path);
    if (o.num && !v) v = '';
    return '<label class="fld"><span>' + esc(label) + '</span><input type="text" data-bind="' + path + '"' +
      (o.num ? ' data-num="1" inputmode="numeric"' : '') + (o.list ? ' list="' + o.list + '"' : '') +
      ' value="' + esc(v) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + ' autocomplete="off"></label>';
  }
  function areaField(label, path, rows) {
    return '<label class="fld"><span>' + esc(label) + '</span><textarea data-bind="' + path + '" rows="' + (rows || 5) + '">' +
      esc(getp(ch, path)) + '</textarea></label>';
  }
  function listBlock(title, key, o) {
    var h = '<section class="card"><h2>' + esc(title) + '</h2>';
    ch[key].forEach(function (it, i) {
      var nameControl;
      if (o.freeText) {
        nameControl = '<input type="text" class="list-select" data-bind="' + key + '.' + i + '.name" list="' + esc(o.list || '') + '" placeholder="' + esc(o.ph || 'Своё название') + '" value="' + esc(it.name) + '" autocomplete="off">';
      } else if (o.options) {
        var current = it.name, exists = o.options.indexOf(current) >= 0;
        nameControl = '<select class="list-select" data-bind="' + key + '.' + i + '.name"><option value="">— выбрать —</option>' +
          o.options.map(function (name) { return optionHtml(name, name, current); }).join('') +
          (!exists && current ? optionHtml(current, current, current) : '') + '</select>';
      } else {
        nameControl = '<input type="text" data-bind="' + key + '.' + i + '.name" placeholder="' + esc(o.ph) + '" value="' + esc(it.name) + '" autocomplete="off">';
      }
      var catalogCost = null;
      if (key === 'merits' && Object.prototype.hasOwnProperty.call(D.MERIT_COSTS, it.name)) catalogCost = D.MERIT_COSTS[it.name];
      if (key === 'flaws' && Object.prototype.hasOwnProperty.call(D.FLAW_COSTS, it.name)) catalogCost = D.FLAW_COSTS[it.name];
      h += '<div class="lrow">' + nameControl +
        '<button type="button" class="del" data-act="del" data-key="' + key + '" data-i="' + i + '" aria-label="Удалить">×</button>' +
        '<div class="sub">' +
        (o.cost
          ? (catalogCost !== null
            ? '<span class="tl" style="color:var(--mut)">Стоимость</span><b>' + catalogCost + ' очк.</b>'
            : '<span class="tl" style="color:var(--mut)">Своя стоимость</span>' + stepper(key + '.' + i + '.value', it.value, 0, 7))
          : track(key + '.' + i + '.value', it.value, o.max, 0)) +
        '</div></div>';
    });
    h += '<button type="button" class="add" data-act="add" data-key="' + key + '">＋ Добавить</button></section>';
    return h;
  }
  function sumGroup(obj, g, base) {
    return g.items.reduce(function (s, it) { return s + (num(obj[it[0]], base) - base); }, 0);
  }
  function sumList(list) { return list.reduce(function (s, it) { return s + num(it.value, 0); }, 0); }
  
  function edition() { return D.EDITIONS[ch.edition] || D.EDITIONS.vtm; }

  // V20, таблица поколения: запас крови / предел траты за ход.
  function generationBlood(generation) {
    var n = parseInt(String(generation || '13').replace(/[^0-9]/g, ''), 10) || 13;
    var table = {4:[50,10],5:[40,8],6:[30,6],7:[20,4],8:[15,3],9:[14,2],10:[13,1],11:[12,1],12:[11,1],13:[10,1],14:[10,1],15:[10,1]};
    return table[n] || [10,1];
  }
  function syncGenerationBlood() {
    if (!edition().vamp) return;
    var stats = generationBlood(ch.profile.generation);
    ch.bloodMax = stats[0];
    ch.perTurn = stats[1];
    ch.blood = clamp(num(ch.blood, 0), 0, ch.bloodMax);
  }

  /* ---------------------------------------------------------------
   * Вкладки
   * ------------------------------------------------------------- */
  function tabProfile() {
    var ed = edition();
    var edOpts = Object.keys(D.EDITIONS).map(function (k) { return [k, D.EDITIONS[k].name]; });
    var h = '<section class="card"><h2>Игра</h2>' +
      selectField('Издание', 'edition', edOpts, { rerender: 1, empty: false }) +
      selectField('Максимум точек на черту', 'maxDots', [5, 6, 7, 8, 9, 10], { rerender: 1, empty: false, num: 1 }) +
      '</section>';
    h += '<section class="card"><h2>Профиль</h2>' +
      textField('Имя', 'profile.name') +
      '<div class="two">' + textField('Игрок', 'profile.player') + textField('Хроника', 'profile.chronicle') + '</div>' +
      '<div class="two">' + textField('Возраст', 'profile.age') + textField('Пол', 'profile.sex') + '</div>' +
      selectField('Натура', 'profile.nature', D.NATURES) +
      selectField('Маска', 'profile.demeanor', D.NATURES) +
      selectField('Амплуа', 'profile.concept', D.CONCEPTS);
    if (ed.vamp) {
      h += selectField('Клан', 'profile.clan', D.CLAN_GROUPS) +
        '<div class="two">' + selectField('Поколение', 'profile.generation', D.GENERATIONS) + textField('Сир', 'profile.sire') + '</div>';
    } else {
      h += textField(ed.groupLabel || 'Группа', 'profile.clan');
    }
    return h + '</section>';
  }

  function tabTraits() {
    var M = ch.maxDots;
    var h = '<section class="card"><h2>Характеристики</h2>';
    D.ATTR_GROUPS.forEach(function (g) {
      h += '<h3><span>' + g.title + '</span><span class="sum">' + sumGroup(ch.attrs, g, 1) + '</span></h3>';
      g.items.forEach(function (it) { h += traitRow(it[1], 'attrs.' + it[0], ch.attrs[it[0]], M, 1); });
    });
    h += '</section><section class="card"><h2>Способности</h2>';
    D.ABIL_GROUPS.forEach(function (g) {
      h += '<h3><span>' + g.title + '</span><span class="sum">' + sumGroup(ch.abil, g, 0) + '</span></h3>';
      g.items.forEach(function (it) { h += traitRow(it[1], 'abil.' + it[0], ch.abil[it[0]], M, 0); });
    });
    return h + '</section>';
  }

  function tabAdv() {
    var ed = edition(), M = ch.maxDots;
    var h = listBlock(ed.powerLabel || 'Дисциплины', 'disciplines', { ph: 'Выбери дисциплину', options: D.DISCIPLINES, max: M }) +
      listBlock('Факты биографии', 'backgrounds', { ph: 'Факт биографии', options: D.BACKGROUNDS, max: M });
    h += '<section class="card"><h2>Добродетели</h2>';
    D.VIRTUES.forEach(function (v) { h += traitRow(v[1], 'virtues.' + v[0], ch.virtues[v[0]], M, 1); });
    return h + '</section>';
  }

  function tabStatus() {
    var ed = edition();
    var perm = clamp(ch.willpower, 0, 10);
    ch.willpowerTemp = clamp(ch.willpowerTemp, 0, perm);
    ch.blood = clamp(ch.blood, 0, ch.bloodMax);

    var h = '<section class="card"><h2>Человечность / Путь</h2>' +
      selectField('Путь', 'pathName', D.PATHS, { empty: false }) +
      traitRow('Значение', 'path', ch.path, 10, 0) +
      textField('Столп', 'pillar') + '</section>';

    h += '<section class="card"><h2>Сила воли</h2>' +
      traitRow('Постоянная', 'willpower', perm, 10, 0) +
      '<h3><span>Текущая</span></h3>' +
      (perm > 0 ? '<div class="trow wide"><span class="tl"></span>' + track('willpowerTemp', ch.willpowerTemp, perm, 0, 'sq') + '</div>'
        : '<div class="legend">Сначала задай постоянную силу воли.</div>') +
      '</section>';

    if (ed.vamp) syncGenerationBlood();
    h += '<section class="card"><h2>' + esc(ed.poolLabel || 'Запас крови') + '</h2>' +
      (ed.vamp
        ? '<div class="trow"><span class="tl">Максимум по поколению</span><b>' + ch.bloodMax + '</b></div><div class="trow"><span class="tl">Трата за ход</span><b>' + ch.perTurn + '</b></div><div class="legend">Значения рассчитываются автоматически по поколению персонажа.</div>'
        : '<div class="trow"><span class="tl">Максимум</span>' + stepper('bloodMax', ch.bloodMax, 0, 50) +
          '<button type="button" class="fix" data-act="roll-blood" style="padding:8px 12px;border-radius:8px;border:1px solid var(--line);background:var(--card2);color:var(--txt);font:inherit">🎲 d10</button></div>' +
          '<div class="trow"><span class="tl">Предел траты в ход</span>' + stepper('perTurn', ch.perTurn, 0, 50) + '</div>') +
      (ch.bloodMax > 0
        ? '<h3><span>Текущий запас</span><span class="sum">' + ch.blood + '/' + ch.bloodMax + '</span></h3>' + track('blood', ch.blood, ch.bloodMax, 0, 'sq blood')
        : '<div class="legend">Задай максимум или брось d10.</div>') +
      '</section>';

    h += '<section class="card"><h2>Здоровье</h2>';
    D.HEALTH.forEach(function (lv, i) {
      var s = ch.health[i] || 0;
      h += '<div class="hrow"><span class="hl">' + esc(lv[0]) + '</span><span class="hp">' + esc(lv[1]) + '</span>' +
        '<button type="button" class="hbox s' + s + '" data-act="health" data-i="' + i + '" aria-label="' + esc(lv[0]) + '">' +
        ['', '/', '✕', '✱'][s] + '</button></div>';
    });
    h += '<div class="legend">Нажимай на ячейку: / ударный, ✕ летальный, ✱ аггравированный, пусто — нет урона.</div></section>';

    h += listBlock('Достоинства', 'merits', { ph: 'Выбери или введи своё достоинство', freeText: true, list: 'dl-merit', cost: true }) +
      listBlock('Недостатки', 'flaws', { ph: 'Выбери или введи свой недостаток', freeText: true, list: 'dl-flaw', cost: true });
    var freeInfo = freebieInfo();
    if (freeInfo) {
      var freeLeft = num(ch.freebies.total, 15) - freeInfo.spent;
      h += '<section class="card"><h2>Баланс свободных очков</h2><div class="trow"><span class="tl">Остаток</span><b class="' + (freeLeft < 0 ? 'neg' : 'pos') + '">' + freeLeft + '</b></div>' +
        '<div class="trow"><span class="tl">Достоинства · расход</span><b>−' + freeInfo.merits + '</b></div>' +
        '<div class="trow"><span class="tl">Недостатки · начисление</span><b>+' + freeInfo.flaws + '</b></div>' +
        (freeInfo.flawsRaw > 7 ? '<p class="neg">Недостатки дают максимум 7 свободных очков. Лишние ' + (freeInfo.flawsRaw - 7) + ' не учитываются.</p>' : '') +
        '<p class="legend">Стоимость записей из каталога подставляется автоматически; для своих записей задаётся вручную.</p></section>';
    }

    h += '<section class="card"><h2>Изъян</h2>' + areaField('', 'flaw', 3) + '</section>';

    var xpLeft = ch.xpTotal - ch.xpSpent;
    var xpRatio = ch.xpTotal > 0 ? clamp(ch.xpSpent / ch.xpTotal * 100, 0, 100) : 0;
    h += '<section class="card xp-card"><div class="xp-card-title"><div><h2>Опыт персонажа</h2><p>Учёт заработанных и потраченных пунктов</p></div><span class="xp-emblem">XP</span></div><div class="two xp-inputs">' +
      textField('Заработано всего', 'xpTotal', { num: 1, ph: '0' }) + textField('Потрачено', 'xpSpent', { num: 1, ph: '0' }) +
      '</div><div class="xp-balance"><div><small>Доступно</small><strong id="xpLeft" class="' + (xpLeft < 0 ? 'neg' : '') + '">' + xpLeft + '</strong></div><div class="xp-progress"><span style="width:' + xpRatio + '%"></span></div><small>' + Math.round(xpRatio) + '% использовано</small></div>' +
      '<details class="xp-costs"><summary>Таблица стоимости развития</summary><div class="xp-cost-grid">' +
      '<div><b>Новая способность</b><strong>3 XP</strong></div><div><b>Новая Дисциплина</b><strong>10 XP</strong></div>' +
      '<div><b>Новый путь Некромантии / Тауматургии</b><strong>7 XP</strong></div><div><b>Характеристика</b><strong>текущая × 4</strong></div>' +
      '<div><b>Способность</b><strong>текущая × 2</strong></div><div><b>Клановая Дисциплина</b><strong>текущая × 5</strong></div>' +
      '<div><b>Сторонняя Дисциплина</b><strong>текущая × 7</strong></div><div><b>Вторичный путь</b><strong>текущий × 4</strong></div>' +
      '<div><b>Добродетель</b><strong>текущая × 2</strong></div><div><b>Человечность / Путь</b><strong>текущий × 2</strong></div><div><b>Сила воли</b><strong>текущая × 1</strong></div>' +
      '</div><p class="legend">Стоимость указана в пунктах опыта. Повышение добродетели не увеличивает автоматически Человечность, Путь или Силу воли.</p></details>' +
      areaField('История получения и траты опыта', 'xpNotes', 3) + '</section>';
    return h;
  }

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

  function tabNotes() {
    var h = listBlock('Другие параметры', 'others', { ph: 'Параметр', max: 10 });
    h += '<section class="card"><h2>История</h2>' + areaField('', 'history', 6) + '</section>';
    h += '<section class="card"><h2>Цели</h2>' + areaField('', 'goals', 4) + '</section>';
    h += listBlock('Ритуалы', 'rituals', { ph: 'Название ритуала', max: 9 });
    h += listBlock('Пути дисциплин', 'discPaths', { ph: 'Путь', max: ch.maxDots });
    h += '<section class="card"><h2>Союзники и контакты</h2>' + areaField('', 'allies', 5) + '</section>';
    h += '<section class="card"><h2>Имущество и снаряжение</h2>' + areaField('', 'gear', 5) + '</section>';
    h += '<section class="card"><h2>Описание внешности</h2>' +
      (ch.image ? '<img class="portrait" alt="Портрет" src="' + esc(ch.image) + '">' : '') +
      areaField('', 'appearanceText', 4) +
      '<button type="button" class="btn" data-act="pick-img">Загрузить изображение персонажа</button>' +
      (ch.image ? '<button type="button" class="btn danger" data-act="del-img">Убрать изображение</button>' : '') +
      '</section>';
    h += '<section class="card"><h2>Заметки</h2>' + areaField('', 'notes', 6) + '</section>';
    return h;
  }

  /* ---------- Создание персонажа ---------- */
  function sortedEq(arr, target) {
    return arr.slice().sort(function (a, b) { return b - a; }).join() === target.join();
  }

  function calc() {
    var a = D.ATTR_GROUPS.map(function (g) { return sumGroup(ch.attrs, g, 1); });
    var b = D.ABIL_GROUPS.map(function (g) { return sumGroup(ch.abil, g, 0); });
    var maxAbil = 0;
    D.ABIL_GROUPS.forEach(function (g) { g.items.forEach(function (it) { maxAbil = Math.max(maxAbil, ch.abil[it[0]]); }); });
    var v = ch.virtues;
    return {
      a: a, b: b, maxAbil: maxAbil,
      disc: sumList(ch.disciplines),
      bg: sumList(ch.backgrounds),
      vir: v.conscience + v.selfControl + v.courage - 3,
      humanity: v.conscience + v.selfControl,
      courage: v.courage
    };
  }

  function chk(ok, text, extra) {
    return '<div class="chk' + (ok ? ' ok' : '') + '"><span class="mark">' + (ok ? '✓' : '') + '</span><div class="txt">' + text + '</div>' + (extra || '') + '</div>';
  }
  function fixBtn(what, label) {
    return '<button type="button" class="fix" data-act="fix" data-what="' + what + '">' + (label || 'Фикс') + '</button>';
  }

  function takeSnap() {
    var s = { attrs: Object.assign({}, ch.attrs), abil: Object.assign({}, ch.abil), virtues: Object.assign({}, ch.virtues), path: ch.path, willpower: ch.willpower, lists: {} };
    ['disciplines', 'backgrounds'].forEach(function (k) {
      s.lists[k] = Object.create(null);
      ch[k].forEach(function (it) { s.lists[k][it.id] = it.value; });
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
    return ch[k].reduce(function (n, item) {
      return n + Math.max(0, num(item.value, 0) - (own(before, item.id) ? num(before[item.id], 0) : 0));
    }, 0);
  }
  function costList(k) {
    return ch[k].reduce(function (n, item) { return n + catalogCost(k, item); }, 0);
  }
  function freebieInfo() {
    var f = ch.freebies;
    if (!f || !f.active || !f.snap) return null;
    var C = D.FREEBIE_COST, s = f.snap;
    var rows = [
      ['Характеристики', deltaObj(ch.attrs, s.attrs), C.attr],
      ['Способности', deltaObj(ch.abil, s.abil), C.abil],
      ['Дисциплины', deltaList('disciplines', s), C.disc],
      ['Факты биографии', deltaList('backgrounds', s), C.bg],
      ['Добродетели', deltaObj(ch.virtues, s.virtues), C.virt],
      ['Человечность/Путь', Math.max(0, ch.path - s.path), C.path],
      ['Сила воли', Math.max(0, ch.willpower - s.willpower), C.will]
    ];
    var cost = rows.reduce(function (acc, r) { return acc + r[1] * r[2]; }, 0);
    var merits = costList('merits');
    var flawsRaw = costList('flaws');
    var flaws = Math.min(7, flawsRaw);
    return { rows: rows, merits: merits, flaws: flaws, flawsRaw: flawsRaw, spent: cost + merits - flaws };
  }

  function tabCreate() {
    var c = calc();
    var h = '<section class="card"><h2>Чеклист создания</h2>' +
      chk(sortedEq(c.a, [7, 5, 3]), 'Точки по характеристикам 7/5/3<small>факт ' + c.a.join('/') + '</small>') +
      chk(sortedEq(c.b, [13, 9, 5]), 'Точки по способностям 13/9/5<small>факт ' + c.b.join('/') + '</small>') +
      chk(c.maxAbil <= 3, 'Не больше 3 точек на способность' + (c.maxAbil > 3 ? '<small>максимум сейчас ' + c.maxAbil + '</small>' : '')) +
      chk(c.disc === 3, '3 точки в дисциплинах<small>факт ' + c.disc + '</small>') +
      chk(c.bg === 5, '5 точек в фактах биографии<small>факт ' + c.bg + '</small>') +
      chk(c.vir === 7, '7 точек в добродетелях<small>факт ' + c.vir + '</small>') +
      chk(ch.path === c.humanity, 'Человечность = Совесть + Самоконтроль<small>факт ' + ch.path + ' = ' + c.humanity + '</small>', ch.path === c.humanity ? '' : fixBtn('path')) +
      chk(ch.willpower === c.courage, 'Сила воли = Смелость<small>факт ' + ch.willpower + ' = ' + c.courage + '</small>', ch.willpower === c.courage ? '' : fixBtn('will')) +
      chk(ch.blood >= 1 && ch.blood <= Math.min(10, ch.bloodMax), 'Начальный запас крови = бросок d10<small>факт ' + ch.blood + '/' + ch.bloodMax + '</small>', fixBtn('blood', '🎲 d10')) +
      '</section>';

    var f = ch.freebies;
    h += '<section class="card"><h2>Свободные очки</h2>';
    var info = freebieInfo();
    if (!info) {
      h += '<div class="legend" style="margin:0 0 8px">Нажми «Начать» после распределения основных точек — дальше приложение посчитает, сколько свободных очков потрачено.</div>' +
        textField('Всего свободных очков', 'freebies.total', { num: 1, ph: '15' }) +
        '<button type="button" class="btn primary" data-act="freebie-start">Начать распределение свободных очков</button>';
    } else {
      var left = num(f.total, 15) - info.spent;
      h += '<div class="point-ledger">';
      h += '<div class="point-ledger-head"><span>Категория</span><span>Расчёт</span><span>Очки</span></div>';
      info.rows.forEach(function (r) {
        if (r[1] > 0) h += '<div class="point-ledger-row"><span class="point-ledger-name">' + esc(r[0]) + '</span><span class="point-ledger-formula">' + r[1] + ' × ' + r[2] + '</span><b>' + (r[1] * r[2]) + '</b></div>';
      });
      if (info.merits > 0) h += '<div class="point-ledger-row"><span class="point-ledger-name">Достоинства</span><span class="point-ledger-formula">покупка</span><b>' + info.merits + '</b></div>';
      if (info.flaws > 0) h += '<div class="point-ledger-row credit"><span class="point-ledger-name">Недостатки</span><span class="point-ledger-formula">возврат · максимум 7</span><b>−' + info.flaws + '</b></div>';
      h += '<div class="point-ledger-total"><div><small>Потрачено</small><strong>' + info.spent + ' <i>/ ' + num(f.total, 15) + '</i></strong></div><div><small>Остаток</small><strong class="' + (left < 0 ? 'neg' : 'pos') + '">' + left + '</strong></div></div></div>' +
        '<button type="button" class="btn" data-act="freebie-stop">Завершить распределение</button>';
    }
    return h + '</section>';
  }


  function openWikiPage(category, name) {
    var sections = Array.from(document.querySelectorAll('#view details.wiki-section'));
    wikiHistory.push({ page: wikiPage, y: window.pageYOffset, expanded: sections.map(function (el) { return el.open; }) });
    wikiPage = { category: category, name: name };
    render(false);
  }
  function backWiki() {
    var previous = wikiHistory.pop();
    wikiPage = previous ? previous.page : null;
    render(false);
    if (!previous) return;
    Array.from(document.querySelectorAll('#view details.wiki-section')).forEach(function (el, i) {
      el.open = Boolean(previous.expanded[i]);
    });
    window.scrollTo(0, previous.y);
  }
  function wikiButton(category, name, subtitle, label) {
    return '<button type="button" class="wiki-link" data-wiki-open="' + esc(category) + '" data-wiki-name="' + esc(name) + '">' +
      '<span><b>' + esc(label || name) + '</b>' + (subtitle ? '<small>' + esc(subtitle) + '</small>' : '') + '</span><span class="wiki-arrow">›</span></button>';
  }
  function wikiGroup(title, category, items, subtitleFn) {
    var h = '<details class="card wiki-section"><summary class="wiki-section-summary"><span>' + esc(title) + '</span><span class="wiki-section-count">' + items.length + '</span></summary><div class="wiki-section-content">';
    items.forEach(function (item) { h += wikiButton(category, item[0], subtitleFn ? subtitleFn(item) : item[1], category === 'path' ? item[0].split('|')[1] : item[0]); });
    return h + '</div></details>';
  }
  function wikiPathOnePage(disc, pathName) {
    var catalog = disc === 'Тауматургия' ? D.THAUMATURGY_PATHS : D.NECROMANCY_PATHS;
    var p = catalog.filter(function(x){ return x.name === pathName; })[0];
    var h = '<section class="card wiki-detail"><button type="button" class="wiki-back" data-wiki-back>← К Википедии</button>';
    if (!p) return h + '<h2>Путь не найден</h2></section>';
    h += '<div class="wiki-discipline-hero"><span>' + esc(disc) + '</span><h2>' + esc(p.name) + '</h2><p>' + esc(p.summary) + '</p><small>Основное руководство V20 · стр. ' + esc(p.page) + '</small></div>';
    h += '<h3>Силы по точкам</h3><div class="wiki-power-list">';
    p.levels.forEach(function(level,i){ var rule = level[2] || (disc === 'Тауматургия' ? 'Общее правило активации тауматургического пути: потрать 1 пункт крови и проверь Волю со сложностью 3 + уровень силы. Для активации достаточно 1 успеха; если эффективность зависит от числа успехов, это отдельно указано в силе. Неудача означает, что эффект не срабатывает. Провал приводит к потере 1 пункта постоянной Воли. Уровень пути определяет мощь эффекта, а не количество успехов, если описание силы не устанавливает иное.' : 'Механика именно этой силы ещё не перенесена. Не подставляй общий бросок или стоимость: в Некромантии проверки и затраты различаются между путями и даже между отдельными силами.'); h += '<article class="wiki-power-card"><div class="wiki-power-head"><span class="wiki-dot">' + (i+1) + '</span><div><b>' + esc(level[0]) + '</b><small>' + (i+1) + ' точка</small></div></div><p>' + esc(level[1]) + '</p>' + (level[2] || disc === 'Тауматургия' ? '<div class="wiki-rule"><b>Правила применения по V20</b><p>' + esc(rule) + '</p></div>' : '<div class="wiki-rule wiki-rule-pending"><b>Механика ещё не перенесена</b><p>' + esc(rule) + '</p></div>') + '</article>'; });
    return h + '</div><p class="legend">Пути и их силы представлены кратким пересказом. Ритуалы изучаются отдельно и не входят в эти пять точек пути.</p></section>';
  }

  function wikiDetailPage(category, name) {
    var h = '<section class="card wiki-detail"><button type="button" class="wiki-back" data-wiki-back>← К разделам Вики</button>';
    var item;
    if (category === 'rules') {
      h += '<h2>' + esc(name) + '</h2>';
      if (name === 'Свободные очки') {
        h += '<p class="wiki-lead">При создании стандартного персонажа игрок получает 15 свободных очков. Стоимость указана за каждый приобретаемый пункт параметра.</p>' +
          '<table class="tbl point-table"><caption>Стоимость за каждый приобретаемый пункт</caption><thead><tr><th>Параметр</th><th>Свободные очки</th></tr></thead><tbody>' +
          '<tr><td>Характеристика</td><td>5</td></tr><tr><td>Способность</td><td>2</td></tr><tr><td>Дисциплина</td><td>7</td></tr><tr><td>Факт биографии</td><td>1</td></tr><tr><td>Добродетель</td><td>2</td></tr><tr><td>Человечность / Путь</td><td>2</td></tr><tr><td>Воля</td><td>1</td></tr></tbody></table>' +
          '<h3>Достоинства и недостатки</h3><p>Достоинства покупаются за свободные очки по стоимости, указанной в описании достоинства. Недостатки могут дать дополнительные свободные очки; суммарно не более 7. Покупка достоинств за свободные очки и получение очков за недостатки — опциональное правило, согласуемое с Рассказчиком.</p>' +
          '<p class="legend">Источник: глава 3, таблица «Свободные пункты», стр. 86; порядок создания персонажа — стр. 90–91.</p>';
      } else if (name === 'Стоимость развития за опыт') {
        h += '<p class="wiki-lead">Опыт тратится между историями. Стоимость повышения рассчитывается от текущего значения параметра. За один раз параметр можно повысить не более чем на один пункт.</p>' +
          '<table class="tbl point-table"><caption>Цена повышения от текущего значения параметра</caption><thead><tr><th>Параметр</th><th>Опыт</th></tr></thead><tbody>' +
          '<tr><td>Новая способность</td><td>3</td></tr><tr><td>Новая Дисциплина</td><td>10</td></tr><tr><td>Новый путь Некромантии или Тауматургии</td><td>7</td></tr><tr><td>Характеристика</td><td>Текущее значение × 4</td></tr><tr><td>Способность</td><td>Текущее значение × 2</td></tr><tr><td>Клановая Дисциплина</td><td>Текущее значение × 5</td></tr><tr><td>Сторонняя Дисциплина</td><td>Текущее значение × 7</td></tr><tr><td>Вторичный путь Некромантии или Тауматургии</td><td>Текущее значение × 4</td></tr><tr><td>Добродетель</td><td>Текущее значение × 2</td></tr><tr><td>Человечность / Путь Просветления</td><td>Текущее значение × 2</td></tr><tr><td>Воля</td><td>Текущее значение × 1</td></tr></tbody></table>' +
          '<h3>Особое правило каитифов</h3><p>Для каитифов развитие любой Дисциплины стоит 6 × текущее значение.</p>' +
          '<h3>Ограничения</h3><p>Новые способности и Дисциплины требуют обучения. Факты биографии не покупаются за опыт — они приобретаются сюжетным путём. Повышение добродетелей за опыт не увеличивает Человечность, Путь или Волю.</p>' +
          '<p class="legend">Источник: глава 3, таблица «Стоимость развития», стр. 131.</p>';
      } else if (name === 'Выдача опыта') {
        h += '<p class="wiki-lead">Рассказчик выдаёт опыт в конце каждой игровой главы и, при необходимости, по завершении истории.</p>' +
          '<h3>Конец главы — от 1 до 5 пунктов</h3><ul><li>1 — участие в игре (по умолчанию).</li><li>1 — пройденный путь: игрок объясняет, чему научился персонаж.</li><li>1 — актёрская игра; особо отличившийся игрок может получить 2.</li><li>1 — героизм: оправданный героический поступок с риском для себя.</li></ul>' +
          '<h3>Конец истории — до 3 дополнительных пунктов</h3><ul><li>1 — успех: достигнуты цели истории.</li><li>1 — опасность: персонажи пережили серьёзную угрозу.</li><li>1 — мудрость: хорошая идея или план помогли преодолеть почти безнадёжную ситуацию.</li></ul>' +
          '<p class="legend">Дополнительные награды остаются на усмотрение Рассказчика. Источник: глава 3, стр. 132.</p>';
      }
    } else if (category === 'clans' || category === 'bloodlines') {
      var rows = category === 'clans' ? D.WIKI.clans : D.WIKI.bloodlines;
      item = rows.filter(function (x) { return x[0] === name; })[0];
      if (item) {
        if (category === 'clans') {
          var profile = D.CLAN_PROFILE[item[0]] || {};
          h += '<div class="wiki-clan-hero"><span>Клан · V20</span><h2>' + esc(item[0]) + '</h2><p>' + esc(item[2]) + '</p></div>' +
            '<div class="wiki-clan-meta"><div><small>Прозвище</small><b>' + esc(profile.nickname || '—') + '</b></div><div><small>Фракция</small><b>' + esc(profile.faction || '—') + '</b></div></div>' +
            '<section class="wiki-clan-section"><h3>Клановые Дисциплины</h3><div class="wiki-clan-disciplines">' + item[1].split(',').map(function (d) { return wikiButton('disciplines', d.trim(), 'Клановая Дисциплина'); }).join('') + '</div></section>' +
            '<section class="wiki-clan-section"><h3>Клановый изъян</h3><p>' + esc(profile.flaw || 'Сведения об изъяне требуют переноса из книги.') + '</p></section>' +
            '<section class="wiki-clan-section"><h3>Создание персонажа</h3><p>' + esc(profile.creation || 'Особенности создания персонажа уточняются по тексту клана.') + '</p></section>' +
            '<p class="legend">Профиль основан на описании клана в основном руководстве V20. Для линий крови и антитрибу смотри отдельный раздел.</p>';
        } else {
          h += '<h2>' + esc(item[0]) + '</h2><p class="wiki-lead">' + esc(item[1]) + '</p>' +
            '<p>Это отдельная линия крови или вариант клана, описанный в главе «Линии крови». Её применимость в хронике и доступность персонажу согласуются с Рассказчиком.</p>';
        }
      }
    } else if (category === 'disciplines') {
      var selectedPath = /^(Тауматургия|Некромантия): (.+)$/.exec(name);
      if (selectedPath) {
        return wikiPathOnePage(selectedPath[1], selectedPath[2]);
      }
      item = D.WIKI.disciplines.filter(function (x) { return x[0] === name; })[0];
      if (name === 'Тауматургия' || name === 'Некромантия') {
        h += '<h2>' + esc(name) + '</h2><p class="wiki-lead">' + esc(item ? item[1] : 'Дисциплина из списка V20.') + '</p>';
        var paths = name === 'Тауматургия' ? D.THAUMATURGY_PATHS : D.NECROMANCY_PATHS;
        h += '<h3>Пути ' + esc(name) + '</h3><p class="legend">' +
          (name === 'Тауматургия'
            ? 'Тауматург выбирает основной путь; его развитие связано с уровнем Дисциплины. Дополнительные пути приобретаются отдельно по правилам вторичных путей. Ритуалы вынесены в отдельный подраздел.'
            : 'Путь Склепа обычно изучается первым. Для второго пути требуется 3-й уровень основного пути, для третьего — 5-й. Вторичные пути приобретаются отдельно за опыт.') +
          '</p>';
        paths.forEach(function (p) { h += wikiButton('path', name + '|' + p.name, 'стр. ' + p.page, p.name); });
        if (name === 'Тауматургия') h += wikiButton('rituals', 'Тауматургические ритуалы', 'Уровни ритуалов 1–5 · стр. 228–240');
        else h += wikiButton('rituals', 'Некромантические ритуалы', 'Ритуалы · стр. 184–192');
      } else {
        var levels = D.DISCIPLINE_LEVELS[name] || [];
        var disciplineSummaries = {
          'Анимализм':'Связь со зверями, управление животными и воздействие на Зверя.',
          'Величие':'Сверхъестественное влияние на эмоции, внимание и поведение окружающих.',
          'Доминирование':'Подчинение чужой воли, памяти и действий силой разума.',
          'Затмение':'Управление тенями и первородной тьмой.',
          'Метаморфозы':'Изменение тела, принятие звериных форм и слияние с природой.',
          'Мощь':'Сверхъестественное усиление физической силы.',
          'Помешательство':'Искажение восприятия, эмоций и рассудка.',
          'Преображение':'Изменение и перестройка живой плоти.',
          'Серпентис':'Змеиные способности и формы последователей Сета.',
          'Сокрытие':'Сокрытие себя и других от внимания наблюдателей.',
          'Стойкость':'Сверхъестественная сопротивляемость повреждениям.',
          'Стремительность':'Ускорение движений и дополнительные действия.',
          'Упокоение':'Ассамитские силы, воздействующие на кровь и жизненную силу.',
          'Фантасмагория':'Создание иллюзий, воздействующих на чувства.',
          'Ясновидение':'Расширение восприятия, чтение аур и проекция сознания.',
          'Бардо':'Аскетические практики Детей Осириса: сохранение Человечности и противостояние Зверю.',
          'Обеа':'Целительские способности Салюбри: диагностика, исцеление тела и души.',
          'Валерен':'Боевая дисциплина воинов Салюбри и их антитрибу.',
          'Демонион':'Запретные искусства Баали: пороки, страх, проклятия и демонические призывы.',
          'Висцератика':'Сродство Горгулий с камнем, землёй и защитными формами.',
          'Мельпомения':'Сверхъестественное воздействие голоса, речи и музыки.',
          'Мистификация':'Фейская магия Киасидов: зачарование, чтение следов и воздействие на память.',
          'Огам':'Кровавое чародейство Лианнан, связанное с лесными духами и местами силы.',
          'Полёт':'Крылатое перемещение Горгулий и развитие их полётных возможностей.',
          'Сангвинус':'Коллективная плоть и разум Кровных Братьев.',
          'Спиритус':'Шаманские способности Ангра-Майнью и взаимодействие с духами.',
          'Танатозис':'Самедийские силы разложения, омертвения и управления телесной плотью.',
          'Темпорис':'Манипуляции потоком времени, стазисом и причинно-следственными связями.',
          'Чародейство':'Ассамитские пути кровавого чародейства, включая Пробуждение Стали.'
        };
        var v5Discipline = name === 'Стойкость' || name === 'Мощь';
        if (name === 'Стойкость') disciplineSummaries[name] = 'Сверхъестественная стойкость тела и разума: защита от физических повреждений, ментального воздействия и вампирских слабостей.';
        if (name === 'Мощь') disciplineSummaries[name] = 'Сверхъестественная физическая сила: сокрушительные удары, нечеловеческие прыжки, хватка и разрушение преград.';
        h += '<div class="wiki-discipline-hero"><span>Дисциплина ' + (v5Discipline ? 'V5' : 'V20') + '</span><h2>' + esc(name) + '</h2><p>' + esc(disciplineSummaries[name] || 'Сверхъестественная способность Сородичей. Доступные силы и их ограничения зависят от уровня Дисциплины и хроники.') + '</p><small>' + (v5Discipline ? 'Правила и способности по Vampire: The Masquerade 5th Edition.' : 'Силы расположены по возрастанию уровня; старшие силы отмечаются отдельно, если их уровень указан в данных.') + '</small></div>';
        if (levels.length) {
          h += '<h3>Силы Дисциплины</h3>';
          var levelGroups = {};
          levels.forEach(function (level, i) {
            var dot = Number(level[3] || (i + 1));
            if (!levelGroups[dot]) levelGroups[dot] = [];
            levelGroups[dot].push(level);
          });
          Object.keys(levelGroups).map(Number).sort(function (a, b) { return a - b; }).forEach(function (dot) {
            var group = levelGroups[dot];
            var countLabel = group.length === 1 ? 'способность' : (group.length < 5 ? 'способности' : 'способностей');
            h += '<section class="wiki-level-group"><div class="wiki-level-heading"><b>' + dot + ' точка</b><small>' + group.length + ' ' + countLabel + '</small></div><div class="wiki-power-list">';
            group.forEach(function (level) {
              var elder = dot > 5;
              h += '<article class="wiki-power-card"><div class="wiki-power-head"><span class="wiki-dot">' + dot + '</span><div><b>' + esc(level[0]) + '</b><small>' + (elder ? 'Старшая сила · ' : '') + dot + ' точка</small></div></div><p>' + esc(level[1]) + '</p>' +
                (level[2] ? '<div class="wiki-rule"><b>Механика и применение</b><p>' + esc(level[2]) + '</p></div>' : '<div class="wiki-rule wiki-rule-pending"><b>Механика требует сверки</b><p>Для этой силы пока не внесены подтверждённые пул проверки, сложность, затраты, длительность и способы сопротивления. Я не подставляю правила другой силы вместо них.</p></div>') + '</article>';
            });
            h += '</div></section>';
          });
        } else {
          h += '<h3>Силы Дисциплины</h3><p>Подробные уровни этой Дисциплины ещё не внесены в локальную базу. Здесь не будут показываться выдуманные способности.</p>';
        }
        h += '<p class="legend">' + (v5Discipline ? 'В этой хронике Стойкость и Мощь используют правила V5. Несколько способностей могут относиться к одной точке; амальгамы и требования указаны в описаниях. Выбор доступных сил согласуется с Рассказчиком.' : 'Старшие уровни 6+ доступны по ограничениям поколения и правилам V20; конкретные варианты старших сил должны быть согласованы с Рассказчиком. Клановые и линейные Дисциплины могут иметь дополнительные условия доступа.') + '</p>';
      }
    } else if (category === 'path') {
      var parts = name.split('|'), disc = parts[0], pathName = parts[1];
      return wikiPathOnePage(disc, pathName);
    } else if (category === 'disc-power') {
      var dp = name.split('|'), discName = dp[0], dotNo = Number(dp[1]);
      var discLevel = D.DISCIPLINE_LEVELS[discName] && D.DISCIPLINE_LEVELS[discName][dotNo - 1];
      h += '<h2>' + esc(discLevel ? discLevel[0] : 'Уровень Дисциплины') + '</h2><p class="wiki-lead">' + esc(discLevel ? discLevel[1] : '') + '</p>' +
        '<p class="legend">' + esc(discName) + ' · уровень ' + dotNo + ' · глава 4 V20</p>' +
        '<p>Здесь приведено назначение силы на этом уровне. Точные броски, затраты, длительность и ограничения следует читать в полном тексте соответствующего уровня.</p>';
    } else if (category === 'power') {
      var pp = name.split('|'), dname = pp[0], pname = pp[1], levelNo = Number(pp[2]);
      var pcatalog = dname === 'Тауматургия' ? D.THAUMATURGY_PATHS : D.NECROMANCY_PATHS;
      var pathObj = pcatalog.filter(function (x) { return x.name === pname; })[0];
      var power = pathObj && pathObj.levels[levelNo - 1];
      h += '<h2>' + esc(power ? power[0] : 'Сила') + '</h2><p class="wiki-lead">' + esc(power ? power[1] : '') + '</p>' +
        '<p class="legend">' + esc(dname) + ' · ' + esc(pname) + ' · уровень ' + levelNo + ' · книга, стр. ' + esc(pathObj ? pathObj.page : '') + '</p>' +
        '<p>Это краткое изложение назначения силы. Для точной сложности, пула проверки, затрат крови/Воли, длительности и сопротивления жертвы используй полный текст соответствующей статьи книги.</p>';
    } else if (category === 'backgrounds') {
      item = D.WIKI.backgrounds.filter(function (x) { return x[0] === name; })[0];
      var dots = D.BACKGROUND_DOTS[name] || [];
      h += '<div class="wiki-discipline-hero"><span>Факт биографии · V20</span><h2>' + esc(name) + '</h2><p>' + esc(item ? item[1] : '') + '</p></div>';
      h += '<h3>Уровни факта биографии</h3><div class="wiki-power-list">';
      dots.forEach(function (v, i) {
        h += '<article class="wiki-power-card"><div class="wiki-power-head"><span class="wiki-dot">' + (i + 1) + '</span><div><b>' + (i + 1) + ' точка</b><small>Уровень ' + (i + 1) + '</small></div></div><p>' + esc(v) + '</p></article>';
      });
      h += '</div><p class="legend">Факты биографии должны быть объяснены в истории персонажа. Некоторые из них доступны только определённым фракциям или типам персонажей.</p>';
    } else if (category === 'background-dot') {
      var bd = name.split('|'), bgName = bd[0], bgDot = Number(bd[1]);
      var bgLevels = D.BACKGROUND_DOTS[bgName] || [];
      h += '<h2>' + esc(bgName) + ' · ' + bgDot + ' точ.</h2><p class="wiki-lead">' + esc(bgLevels[bgDot - 1] || '') + '</p>' +
        '<p class="legend">Уровень факта биографии по основному руководству V20. Для «Домена» часть пунктов можно распределять между размером и защищённостью.</p>';
    } else if (category === 'merits' || category === 'flaws') {
      var details = category === 'merits' ? D.MERIT_DETAILS : D.FLAW_DETAILS;
      var costs = category === 'merits' ? D.MERIT_COSTS : D.FLAW_COSTS;
      var groups = category === 'merits' ? D.MERIT_GROUPS : D.FLAW_GROUPS;
      var group = groups.filter(function (g) { return g.items.indexOf(name) >= 0; })[0];
      h += '<h2>' + esc(name) + '</h2><p class="legend">' + (group ? esc(group.title) : 'Дополнительная особенность персонажа') + '</p>' +
        '<p class="wiki-lead">' + esc(details[name] || 'Описание этого элемента ещё не перенесено из книги. Запись сохранена как самостоятельная пользовательская опция.') + '</p>';
      if (own(costs, name)) h += '<p>Стоимость по каталогу: ' + costs[name] + ' свободн. пункт(а). При выборе в листе стоимость подставляется автоматически.</p>';
      else h += '<p>Стоимость требует проверки по конкретному варианту или условию правила; автоматическое значение не назначается.</p>';
    } else if (category === 'rituals') {
      h += '<h2>' + esc(name) + '</h2><p class="wiki-lead">Ритуалы кровавого чародейства — отдельные формулы с собственным уровнем, временем проведения, компонентами и проверкой. Они не являются путями и не открываются автоматически только за счёт точек пути.</p><p>Каталог ритуалов будет добавляться по уровням с условиями, компонентами и эффектами из соответствующих страниц книги.</p>';
    }
    return h + '</section>';
  }
  function tabWiki() {
    if (wikiPage) return wikiDetailPage(wikiPage.category, wikiPage.name);
    var h = '<section class="card"><button type="button" class="wiki-back" data-act="wiki-exit">← К листу персонажа</button><h2>Википедия V20</h2><p class="legend">Разделы ниже можно сворачивать и раскрывать. Мощь и Стойкость используют правила V5; остальные разделы основаны на V20. Для каждой силы приводится доступная механика.</p></section>';
    h += wikiGroup('Основные кланы', 'clans', D.WIKI.clans);
    h += wikiGroup('Линии крови и антитрибу', 'bloodlines', D.WIKI.bloodlines);
    h += wikiGroup('Дисциплины', 'disciplines', D.WIKI.disciplines);
    h += wikiGroup('Пути Тауматургии', 'path', D.THAUMATURGY_PATHS.map(function (p) { return ['Тауматургия|' + p.name, p.summary + ' · стр. ' + p.page]; }));
    h += wikiGroup('Пути Некромантии', 'path', D.NECROMANCY_PATHS.map(function (p) { return ['Некромантия|' + p.name, p.summary + ' · стр. ' + p.page]; }));
    h += wikiGroup('Факты биографии', 'backgrounds', D.WIKI.backgrounds);
    h += wikiGroup('Создание и развитие персонажа', 'rules', [
      ['Свободные очки','Таблица стоимости при создании персонажа'],
      ['Стоимость развития за опыт','Таблица покупки параметров за опыт'],
      ['Выдача опыта','Как Рассказчик выдаёт опыт за главы и истории']
    ]);
    D.MERIT_GROUPS.forEach(function (g) { h += wikiGroup('Достоинства · ' + g.title, 'merits', g.items.map(function (x) { return [x, '']; })); });
    D.FLAW_GROUPS.forEach(function (g) { h += wikiGroup('Недостатки · ' + g.title, 'flaws', g.items.map(function (x) { return [x, '']; })); });
    h += '<section class="card wiki-source-note"><h2>Источники и примечание</h2><p>Основной источник механик — Vampire: The Masquerade 20th Anniversary Edition (V20). Описания в приложении являются редакционным пересказом, а не дословной копией книги.</p><p>Дополнительная справка: <a href="https://wod.fandom.com/ru/wiki/Дисциплины" target="_blank" rel="noopener">«Дисциплины» на Мир Тьмы Wiki (Fandom)</a>. Эта статья объединяет материалы разных редакций, включая Revised, V20, Dark Ages и V5. Названия, родословные и дополнительные силы оттуда нельзя автоматически считать правилами V20. В приложении будут использоваться только те сведения, чья редакция подтверждена; остальные будут помечаться как материалы других линеек или исключаться.</p><p class="legend">Vampire: The Masquerade 20th Anniversary Edition. White Wolf Publishing. Дополнительный справочный источник: Мир Тьмы Wiki, статья «Дисциплины» (Fandom; CC BY-SA для материалов сообщества, если не указано иное).</p></section>';
    return h;
  }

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

  /* ---------------------------------------------------------------
   * Отрисовка
   * ------------------------------------------------------------- */
  function updateHeader() {
    var p = ch.profile, ed = edition(), bits = [];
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
    bar.classList.toggle('wiki-hidden', tab === 'wiki');
    document.body.classList.toggle('wiki-reading', tab === 'wiki');
    var btns = document.querySelectorAll('#tabbar button');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('act', btns[i].getAttribute('data-tab') === tab);
    }
  }
  function render(keepScroll) {
    var y = window.pageYOffset;
    var fn = TABS.filter(function (t) { return t[0] === tab; })[0][3];
    $('#view').innerHTML = fn();
    updateHeader();
    updateTabbar();
    window.scrollTo(0, keepScroll === false ? 0 : y);
  }
  function setTab(t) {
    if (!TABS.some(function (item) { return item[0] === t; })) return;
    if (t === 'wiki' && tab !== 'wiki') { previousTab = tab; wikiPage = null; wikiHistory = []; }
    tab = t;
    render(false);
  }

  /* ---------------------------------------------------------------
   * Меню
   * ------------------------------------------------------------- */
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
      var c = id === ch.id ? ch : LS.get('vtm.c.' + id, null);
      if (!c) return;
      var p = c.profile || {};
      var ed = D.EDITIONS[c.edition] || D.EDITIONS.vtm;
      h += '<div class="crow"><button type="button" class="cbtn' + (id === ch.id ? ' cur' : '') + '" data-act="open-char" data-id="' + esc(id) + '">' +
        '<b>' + esc(p.name || 'Без имени') + '</b><small>' + esc([p.clan, ed.name].filter(Boolean).join(' · ')) + '</small></button>' +
        '<button type="button" class="del" data-act="ask-del-char" data-id="' + esc(id) + '" aria-label="Удалить персонажа">🗑</button></div>';
    });
    h += '<button type="button" class="btn primary" data-act="new">＋ Новый персонаж</button>' +
      '<button type="button" class="btn" data-act="dup">Дублировать текущего</button>' +
      '<h2>Файл</h2>' +
      '<button type="button" class="btn" data-act="save">Сохранить в файл (.json)</button>' +
      '<button type="button" class="btn" data-act="load">Загрузить из файла</button>' +
      '<h2>Внешний вид</h2>' +
      '<label class="fld"><span>Цвет фона</span><input type="color" id="bgColor" value="' + esc(settings.bgColor || '#0b0b0d') + '"></label>' +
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
    var c = LS.get('vtm.c.' + id, null);
    if (!c) { toast('Персонаж не найден'); return; }
    ch = normalize(c);
    LS.set('vtm.cur', ch.id);
    tab = 'profile';
    closeMenu();
    render(false);
  }
  function deleteChar(id) {
    var ids = charIds().filter(function (x) { return x !== id; });
    if (!LS.set('vtm.ids', ids)) return;
    LS.del('vtm.c.' + id);
    if (ch.id === id) {
      if (ids.length) {
        ch = normalize(LS.get('vtm.c.' + ids[0], null));
      } else {
        ch = newChar();
      }
      persist();
      tab = 'profile';
      render(false);
    }
    renderDrawer();
  }

  /* ---------------------------------------------------------------
   * Файлы
   * ------------------------------------------------------------- */
  function fileSafe(s) { return String(s || 'character').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'character'; }

  function exportChar() {
    persist();
    var data = JSON.stringify({ app: 'vtm-sheet', version: 1, character: ch }, null, 2);
    var name = fileSafe(ch.profile.name) + '.json';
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
    bg.style.backgroundColor = settings.bgColor || '#0b0b0d';
    bg.style.backgroundImage = settings.bgImage ? 'url("' + settings.bgImage + '")' : 'none';
  }

  function fullscreen() {
    if (window.Android && window.Android.toggleFullscreen) { window.Android.toggleFullscreen(); return; }
    var el = document.documentElement;
    if (document.fullscreenElement) { document.exitFullscreen(); }
    else if (el.requestFullscreen) { el.requestFullscreen(); }
  }

  /* ---------------------------------------------------------------
   * События
   * ------------------------------------------------------------- */
  function onPip(pip) {
    var box = pip.parentNode;
    var path = box.getAttribute('data-path');
    var min = num(box.getAttribute('data-min'), 0);
    var v = num(pip.getAttribute('data-v'), 0);
    var cur = num(getp(ch, path), 0);
    var nv = Math.max(min, v === cur ? v - 1 : v);
    if (path === 'willpower') {
      var full = ch.willpowerTemp >= cur;
      ch.willpower = nv;
      ch.willpowerTemp = full ? nv : Math.min(ch.willpowerTemp, nv);
    } else {
      setp(ch, path, nv);
    }
    saveSoon();
    render();
  }

  function onAct(el) {
    var act = el.getAttribute('data-act');
    var key = el.getAttribute('data-key');
    var i = num(el.getAttribute('data-i'), 0);
    switch (act) {
      case 'add':
        ch[key].push({ id: uid(), name: '', value: (key === 'merits' || key === 'flaws') ? 0 : 1 });
        saveSoon(); render();
        setTimeout(function () {
          var els = document.querySelectorAll('[data-bind^="' + key + '."][data-bind$=".name"]');
          if (els.length) els[els.length - 1].focus();
        }, 30);
        break;
      case 'del':
        ch[key].splice(i, 1);
        saveSoon(); render();
        break;
      case 'step':
        var path = el.getAttribute('data-path');
        var nv = clamp(num(getp(ch, path), 0) + num(el.getAttribute('data-d'), 0), num(el.getAttribute('data-min'), 0), num(el.getAttribute('data-max'), 99));
        setp(ch, path, nv);
        if (path === 'bloodMax') ch.blood = Math.min(ch.blood, nv);
        saveSoon(); render();
        break;
      case 'health':
        ch.health[i] = ((ch.health[i] || 0) + 1) % 4;
        saveSoon(); render();
        break;
      case 'fix':
        var what = el.getAttribute('data-what');
        if (what === 'path') ch.path = ch.virtues.conscience + ch.virtues.selfControl;
        if (what === 'will') { ch.willpower = ch.virtues.courage; ch.willpowerTemp = ch.willpower; }
        if (what === 'blood') rollBlood();
        saveSoon(); render();
        break;
      case 'roll-blood':
        rollBlood(); saveSoon(); render();
        break;
      case 'roll-dice':
        diceResults = Array.from({ length: clamp(diceCount, 1, 30) }, function () { return 1 + Math.floor(Math.random() * 10); });
        render();
        break;
      case 'freebie-start':
        ch.freebies.active = true;
        ch.freebies.total = integer(ch.freebies.total, 15, 0, Number.MAX_SAFE_INTEGER);
        ch.freebies.snap = takeSnap();
        saveSoon(); render();
        break;
      case 'freebie-stop':
        ch.freebies.active = false;
        ch.freebies.snap = null;
        saveSoon(); render();
        break;
      case 'pick-img': $('#fileImg').click(); break;
      case 'del-img': ch.image = null; saveSoon(); render(); break;

      /* меню */
      case 'wiki': closeMenu(); setTab('wiki'); break;
      case 'wiki-exit': setTab(previousTab); break;
      case 'open-char': openChar(el.getAttribute('data-id')); break;
      case 'ask-del-char':
        var id = el.getAttribute('data-id');
        askConfirm('Удалить этого персонажа? Это действие нельзя отменить.', 'Удалить', function () { deleteChar(id); });
        break;
      case 'new':
        if (!persist()) break;
        ch = newChar(); persist(); tab = 'profile';
        closeMenu(); render(false);
        break;
      case 'dup':
        if (!persist()) break;
        var copy = JSON.parse(JSON.stringify(ch));
        copy.id = uid();
        copy.profile.name = (copy.profile.name || 'Персонаж') + ' (копия)';
        ch = normalize(copy); persist(); tab = 'profile';
        closeMenu(); render(false);
        toast('Копия создана');
        break;
      case 'save': exportChar(); break;
      case 'load': $('#fileJson').click(); break;
      case 'pick-bg': $('#fileBg').click(); break;
      case 'reset-bg':
        settings.bgColor = '#0b0b0d'; settings.bgImage = null;
        saveSettings(); applyBg(); renderDrawer();
        break;
      case 'fullscreen': closeMenu(); fullscreen(); break;

      /* модальное окно */
      case 'modal-ok':
        var cb = pendingOk; closeModal();
        if (cb) cb();
        break;
      case 'modal-cancel': closeModal(); break;
    }
  }

  function rollBlood() {
    var v = 1 + Math.floor(Math.random() * 10);
    if (edition().vamp) syncGenerationBlood();
    else ch.bloodMax = v;
    ch.blood = Math.min(v, ch.bloodMax);
    toast('Бросок d10: ' + v);
  }

  function afterBind(path) {
    if (path === 'profile.name' || path === 'profile.clan' || path === 'profile.generation' || path === 'edition') updateHeader();
    if (path === 'profile.generation' || path === 'edition') syncGenerationBlood();
    if (path === 'xpTotal' || path === 'xpSpent') {
      var left = ch.xpTotal - ch.xpSpent;
      var el = $('#xpLeft');
      if (el) { el.textContent = String(left); el.classList.toggle('neg', left < 0); }
      var bar = $('.xp-progress span');
      var ratio = ch.xpTotal > 0 ? clamp(ch.xpSpent / ch.xpTotal * 100, 0, 100) : 0;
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
    setp(ch, path, v);
    // Choosing a catalog merit/flaw assigns its printed point value automatically.
    var meritMatch = path.match(/^merits\.(\d+)\.name$/);
    var flawMatch = path.match(/^flaws\.(\d+)\.name$/);
    if (meritMatch) {
      var meritItem = ch.merits[Number(meritMatch[1])];
      if (meritItem && Object.prototype.hasOwnProperty.call(D.MERIT_COSTS, meritItem.name)) {
        meritItem.value = D.MERIT_COSTS[meritItem.name];
      }
    } else if (flawMatch) {
      var flawItem = ch.flaws[Number(flawMatch[1])];
      if (flawItem && Object.prototype.hasOwnProperty.call(D.FLAW_COSTS, flawItem.name)) {
        flawItem.value = D.FLAW_COSTS[flawItem.name];
      }
    }
    saveSoon();
    afterBind(path);
    if ((el.getAttribute('data-rerender') || path === 'profile.generation' || meritMatch || flawMatch) && e.type === 'change') render();
  }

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
      settings.bgColor = e.target.value; saveSettings(); applyBg(); return;
    }
    onBind(e);
  });
  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'diceCount') {
      diceCount = clamp(num(e.target.value, 5), 1, 30);
      diceResults = [];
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
        ch = c; persist(); tab = 'profile';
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
    var target = ch.id;
    readImage(f, 700, function (data) {
      if (ch.id !== target) { toast('Персонаж сменился; изображение не применено'); return; }
      ch.image = data; persist(); render();
    });
  });
  $('#fileBg').addEventListener('change', function () {
    var f = this.files && this.files[0];
    this.value = '';
    if (!f) return;
    readImage(f, 1280, function (data) { settings.bgImage = data; saveSettings(); applyBg(); toast('Фон обновлён'); });
  });

  // Кнопка «Назад» в Android: true — событие обработано
  window.__back = function () {
    if (!$('#modal').classList.contains('hidden')) { closeModal(); return true; }
    if (menuOpen()) { closeMenu(); return true; }
    if (tab === 'wiki') {
      if (wikiPage) backWiki();
      else setTab(previousTab);
      return true;
    }
    if (!persist()) return true;
    return false;
  };
  window.addEventListener('pagehide', persist);
  document.addEventListener('visibilitychange', function () { if (document.hidden) persist(); });

  /* ---------------------------------------------------------------
   * Старт
   * ------------------------------------------------------------- */
  function init() {
    var s = LS.get('vtm.settings', {});
    settings = { bgColor: record(s) && /^#[0-9a-f]{6}$/i.test(s.bgColor) ? s.bgColor : '#0b0b0d', bgImage: record(s) ? safeImage(s.bgImage) : null };
    var ids = charIds();
    var cur = LS.get('vtm.cur', null);
    var c = null;
    if (cur && ids.indexOf(cur) >= 0) c = LS.get('vtm.c.' + cur, null);
    if (!record(c)) {
      c = null;
      ids.some(function (id) { var saved = LS.get('vtm.c.' + id, null); if (!record(saved)) return false; c = saved; return true; });
    }
    ch = c ? normalize(c) : newChar();
    if (!c) persist();

    $('#dl-disc').innerHTML = D.DISCIPLINES.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('');
    $('#dl-bg').innerHTML = D.SUGGEST.backgrounds.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('');
    $('#dl-merit').innerHTML = D.MERITS.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('');
    $('#dl-flaw').innerHTML = D.FLAWS.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('');
    syncGenerationBlood();
    buildTabbar();
    applyBg();
    render(false);
  }

  init();
  window.VTM_READY = true;
})();
