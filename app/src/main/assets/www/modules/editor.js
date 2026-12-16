/* Вкладки листа персонажа и экран создания. */
(function (modules) {
  'use strict';

  modules.createEditor = function (D, session, utils, rules, templates) {
    var { esc, num, clamp } = utils;
    var { edition, sumGroup, syncGenerationBlood, freebieInfo, calc, sortedEq } = rules;
    var { track, traitRow, stepper, selectField, textField, areaField, listBlock } = templates;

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
      var M = session.ch.maxDots;
      var h = '<section class="card"><h2>Характеристики</h2>';
      D.ATTR_GROUPS.forEach(function (g) {
        h += '<h3><span>' + g.title + '</span><span class="sum">' + sumGroup(session.ch.attrs, g, 1) + '</span></h3>';
        g.items.forEach(function (it) { h += traitRow(it[1], 'attrs.' + it[0], session.ch.attrs[it[0]], M, 1); });
      });
      h += '</section><section class="card"><h2>Способности</h2>';
      D.ABIL_GROUPS.forEach(function (g) {
        h += '<h3><span>' + g.title + '</span><span class="sum">' + sumGroup(session.ch.abil, g, 0) + '</span></h3>';
        g.items.forEach(function (it) { h += traitRow(it[1], 'abil.' + it[0], session.ch.abil[it[0]], M, 0); });
      });
      return h + '</section>';
    }

    function tabAdv() {
      var ed = edition(), M = session.ch.maxDots;
      var h = listBlock(ed.powerLabel || 'Дисциплины', 'disciplines', { ph: 'Выбери дисциплину', options: D.DISCIPLINES, max: M }) +
        listBlock('Факты биографии', 'backgrounds', { ph: 'Факт биографии', options: D.BACKGROUNDS, max: M });
      h += '<section class="card"><h2>Добродетели</h2>';
      D.VIRTUES.forEach(function (v) { h += traitRow(v[1], 'virtues.' + v[0], session.ch.virtues[v[0]], M, 1); });
      return h + '</section>';
    }

    function tabStatus() {
      var ed = edition();
      var perm = clamp(session.ch.willpower, 0, 10);
      session.ch.willpowerTemp = clamp(session.ch.willpowerTemp, 0, perm);
      session.ch.blood = clamp(session.ch.blood, 0, session.ch.bloodMax);

      var h = '<section class="card"><h2>Человечность / Путь</h2>' +
        selectField('Путь', 'pathName', D.PATHS, { empty: false }) +
        traitRow('Значение', 'path', session.ch.path, 10, 0) +
        textField('Столп', 'pillar') + '</section>';

      h += '<section class="card"><h2>Сила воли</h2>' +
        traitRow('Постоянная', 'willpower', perm, 10, 0) +
        '<h3><span>Текущая</span></h3>' +
        (perm > 0 ? '<div class="trow wide"><span class="tl"></span>' + track('willpowerTemp', session.ch.willpowerTemp, perm, 0, 'sq') + '</div>'
          : '<div class="legend">Сначала задай постоянную силу воли.</div>') +
        '</section>';

      if (ed.vamp) syncGenerationBlood();
      h += '<section class="card"><h2>' + esc(ed.poolLabel || 'Запас крови') + '</h2>' +
        (ed.vamp
          ? '<div class="trow"><span class="tl">Максимум по поколению</span><b>' + session.ch.bloodMax + '</b></div><div class="trow"><span class="tl">Трата за ход</span><b>' + session.ch.perTurn + '</b></div><div class="legend">Значения рассчитываются автоматически по поколению персонажа.</div>'
          : '<div class="trow"><span class="tl">Максимум</span>' + stepper('bloodMax', session.ch.bloodMax, 0, 50) +
            '<button type="button" class="fix" data-act="roll-blood" style="padding:8px 12px;border-radius:8px;border:1px solid var(--line);background:var(--card2);color:var(--txt);font:inherit">🎲 d10</button></div>' +
            '<div class="trow"><span class="tl">Предел траты в ход</span>' + stepper('perTurn', session.ch.perTurn, 0, 50) + '</div>') +
        (session.ch.bloodMax > 0
          ? '<h3><span>Текущий запас</span><span class="sum">' + session.ch.blood + '/' + session.ch.bloodMax + '</span></h3>' + track('blood', session.ch.blood, session.ch.bloodMax, 0, 'sq blood')
          : '<div class="legend">Задай максимум или брось d10.</div>') +
        '</section>';

      h += '<section class="card"><h2>Здоровье</h2>';
      D.HEALTH.forEach(function (lv, i) {
        var s = session.ch.health[i] || 0;
        h += '<div class="hrow"><span class="hl">' + esc(lv[0]) + '</span><span class="hp">' + esc(lv[1]) + '</span>' +
          '<button type="button" class="hbox s' + s + '" data-act="health" data-i="' + i + '" aria-label="' + esc(lv[0]) + '">' +
          ['', '/', '✕', '✱'][s] + '</button></div>';
      });
      h += '<div class="legend">Нажимай на ячейку: / ударный, ✕ летальный, ✱ аггравированный, пусто — нет урона.</div></section>';

      h += listBlock('Достоинства', 'merits', { ph: 'Выбери или введи своё достоинство', freeText: true, list: 'dl-merit', cost: true }) +
        listBlock('Недостатки', 'flaws', { ph: 'Выбери или введи свой недостаток', freeText: true, list: 'dl-flaw', cost: true });
      var freeInfo = freebieInfo();
      if (freeInfo) {
        var freeLeft = num(session.ch.freebies.total, 15) - freeInfo.spent;
        h += '<section class="card"><h2>Баланс свободных очков</h2><div class="trow"><span class="tl">Остаток</span><b class="' + (freeLeft < 0 ? 'neg' : 'pos') + '">' + freeLeft + '</b></div>' +
          '<div class="trow"><span class="tl">Достоинства · расход</span><b>−' + freeInfo.merits + '</b></div>' +
          '<div class="trow"><span class="tl">Недостатки · начисление</span><b>+' + freeInfo.flaws + '</b></div>' +
          (freeInfo.flawsRaw > 7 ? '<p class="neg">Недостатки дают максимум 7 свободных очков. Лишние ' + (freeInfo.flawsRaw - 7) + ' не учитываются.</p>' : '') +
          '<p class="legend">Стоимость записей из каталога подставляется автоматически; для своих записей задаётся вручную.</p></section>';
      }

      h += '<section class="card"><h2>Изъян</h2>' + areaField('', 'flaw', 3) + '</section>';

      var xpLeft = session.ch.xpTotal - session.ch.xpSpent;
      var xpRatio = session.ch.xpTotal > 0 ? clamp(session.ch.xpSpent / session.ch.xpTotal * 100, 0, 100) : 0;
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

    function tabNotes() {
      var h = listBlock('Другие параметры', 'others', { ph: 'Параметр', max: 10 });
      h += '<section class="card"><h2>История</h2>' + areaField('', 'history', 6) + '</section>';
      h += '<section class="card"><h2>Цели</h2>' + areaField('', 'goals', 4) + '</section>';
      h += listBlock('Ритуалы', 'rituals', { ph: 'Название ритуала', max: 9 });
      h += listBlock('Пути дисциплин', 'discPaths', { ph: 'Путь', max: session.ch.maxDots });
      h += '<section class="card"><h2>Союзники и контакты</h2>' + areaField('', 'allies', 5) + '</section>';
      h += '<section class="card"><h2>Имущество и снаряжение</h2>' + areaField('', 'gear', 5) + '</section>';
      h += '<section class="card"><h2>Описание внешности</h2>' +
        (session.ch.image ? '<img class="portrait" alt="Портрет" src="' + esc(session.ch.image) + '">' : '') +
        areaField('', 'appearanceText', 4) +
        '<button type="button" class="btn" data-act="pick-img">Загрузить изображение персонажа</button>' +
        (session.ch.image ? '<button type="button" class="btn danger" data-act="del-img">Убрать изображение</button>' : '') +
        '</section>';
      h += '<section class="card"><h2>Заметки</h2>' + areaField('', 'notes', 6) + '</section>';
      return h;
    }

    function chk(ok, text, extra) {
      return '<div class="chk' + (ok ? ' ok' : '') + '"><span class="mark">' + (ok ? '✓' : '') + '</span><div class="txt">' + text + '</div>' + (extra || '') + '</div>';
    }
    function fixBtn(what, label) {
      return '<button type="button" class="fix" data-act="fix" data-what="' + what + '">' + (label || 'Фикс') + '</button>';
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
        chk(session.ch.path === c.humanity, 'Человечность = Совесть + Самоконтроль<small>факт ' + session.ch.path + ' = ' + c.humanity + '</small>', session.ch.path === c.humanity ? '' : fixBtn('path')) +
        chk(session.ch.willpower === c.courage, 'Сила воли = Смелость<small>факт ' + session.ch.willpower + ' = ' + c.courage + '</small>', session.ch.willpower === c.courage ? '' : fixBtn('will')) +
        chk(session.ch.blood >= 1 && session.ch.blood <= Math.min(10, session.ch.bloodMax), 'Начальный запас крови = бросок d10<small>факт ' + session.ch.blood + '/' + session.ch.bloodMax + '</small>', fixBtn('blood', '🎲 d10')) +
        '</section>';

      var f = session.ch.freebies;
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

    return { tabProfile, tabTraits, tabAdv, tabStatus, tabNotes, tabCreate };
  };
})(window.VTM_MODULES);
