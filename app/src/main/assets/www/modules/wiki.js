/* Рендер каталога Вики, карточек правил, кланов и дисциплин. */
(function (modules) {
  'use strict';

  modules.createWiki = function (D, session, utils) {
    var { esc, own, num, clamp } = utils;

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
      return h + '</div><p class="legend">В основном руководстве V20 этот путь имеет пять уровней. Ритуалы изучаются отдельно; шестую и последующие точки пути не нужно придумывать.</p></section>';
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
            var bloodline = D.BLOODLINE_PROFILE[name];
            if (bloodline) {
              var disciplines = bloodline.disciplines.map(function (entry) {
                var choices = entry.split('|');
                if (choices.length === 1) return wikiButton('disciplines', entry, 'Клановая Дисциплина');
                return '<div class="legend">Одна из следующих Дисциплин:</div>' + choices.map(function (choice) { return wikiButton('disciplines', choice, 'Вариант клановой Дисциплины'); }).join('');
              }).join('');
              if (name === 'Дети Осириса') disciplines += '<p class="legend">Дополнительно — три Дисциплины исходного клана.</p>';
              if (!disciplines) disciplines = '<p>Нет фиксированного кланового набора. Выбор согласуется с Рассказчиком.</p>';
              h += '<div class="wiki-clan-hero"><span>Линия / направление · V20</span><h2>' + esc(name) + '</h2><p>' + esc(bloodline.lore) + '</p></div>' +
                '<div class="wiki-clan-meta"><div><small>Прозвище</small><b>' + esc(bloodline.nickname) + '</b></div><div><small>Фракция</small><b>' + esc(bloodline.faction) + '</b></div></div>' +
                '<section class="wiki-clan-section"><h3>Происхождение</h3><p>' + esc(bloodline.origin) + '</p></section>' +
                '<section class="wiki-clan-section"><h3>Клановые Дисциплины</h3><div class="wiki-clan-disciplines">' + disciplines + '</div></section>' +
                '<section class="wiki-clan-section"><h3>Клановый изъян</h3><p>' + esc(bloodline.flaw) + '</p></section>' +
                '<section class="wiki-clan-section"><h3>Создание персонажа</h3><p>' + esc(bloodline.creation) + '</p></section>' +
                '<p class="legend">Источник: «Вампиры: Маскарад. Классические правила», русское издание 2019 г., стр. ' + esc(bloodline.page) + '. Пересказ. Доступность редкой линии и применение её правил согласуются с Рассказчиком.</p>';
            } else {
              h += '<h2>' + esc(item[0]) + '</h2><p class="wiki-lead">' + esc(item[1]) + '</p>';
            }
          }
        }
      } else if (category === 'disciplines') {
        var selectedPath = /^(Тауматургия|Некромантия): (.+)$/.exec(name);
        if (selectedPath) {
          return wikiPathOnePage(selectedPath[1], selectedPath[2]);
        }
        item = D.WIKI.disciplines.filter(function (x) { return x[0] === name; })[0];
        if (name === 'Мортис') {
          h += '<div class="wiki-discipline-hero"><span>Дисциплина V20</span><h2>Мортис</h2><p>Древнее искусство Каппадокийцев и Ламий. В V20 его силы представлены как пути Некромантии, поэтому отдельной шкалы Мортиса в книге нет.</p><small>Основное руководство V20 · стр. 174</small></div>';
          ['Путь Мертвеца','Путь Тлена','Путь Четырёх Гуморов'].forEach(function (pathName) {
            h += wikiButton('path', 'Некромантия|' + pathName, 'Пять уровней по V20', pathName);
          });
        } else if (name === 'Тауматургия' || name === 'Некромантия') {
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
          h += '<div class="wiki-discipline-hero"><span>Дисциплина ' + (v5Discipline ? 'V5' : 'V20') + '</span><h2>' + esc(name) + '</h2><p>' + esc(disciplineSummaries[name] || 'Сверхъестественная способность Сородичей. Доступные силы и их ограничения зависят от уровня Дисциплины и хроники.') + '</p><small>' + (v5Discipline ? 'Правила и способности по Vampire: The Masquerade 5th Edition.' : 'Силы сгруппированы по уровню; старшие варианты включены до предела, описанного в основном руководстве.') + '</small></div>';
          if (levels.length) {
            var maxLevel = Math.max.apply(null, levels.map(function (level, i) { return Number(level[3] || i + 1); }));
            h += '<div class="wiki-level-overview"><b>Уровни 1–' + maxLevel + '</b><span>' +
              (v5Discipline ? 'Правила V5' : 'Основное руководство V20') + '</span></div>';
            if (!v5Discipline && maxLevel > 5) h += '<p class="legend">Старшие силы начинаются с 6-й точки. При нескольких вариантах на одном уровне вампир выбирает один из них; остальные можно приобрести отдельно за опыт (V20, стр. 136).</p>';
            if (!v5Discipline && maxLevel < 9) h += '<p class="legend">В основном руководстве не описаны отдельные силы этой Дисциплины выше ' + maxLevel + '-й точки.</p>';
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
              if (dot === 6) h += '<h3 class="wiki-elder-title">Старшие силы · 6–' + maxLevel + '</h3>';
              h += '<section class="wiki-level-group"><div class="wiki-level-heading"><b>' + dot + ' точка</b><small>' + group.length + ' ' + countLabel + '</small></div><div class="wiki-power-list">';
              group.forEach(function (level) {
                var elder = dot > 5;
                var sourcePage = elder && (level[4] || (D.ELDER_WIKI_PAGES || {})[name]);
                h += '<article class="wiki-power-card"><div class="wiki-power-head"><span class="wiki-dot">' + dot + '</span><div><b>' + esc(level[0]) + '</b><small>' + (elder ? 'Старшая сила · ' : '') + dot + ' точка</small></div></div><p>' + esc(level[1]) + '</p>' +
                  (level[2] ? '<div class="wiki-rule"><b>Механика и применение</b><p>' + esc(level[2]) + '</p></div>' : '<div class="wiki-rule wiki-rule-pending"><b>Механика требует сверки</b><p>Для этой силы пока не внесены подтверждённые пул проверки, сложность, затраты, длительность и способы сопротивления. Я не подставляю правила другой силы вместо них.</p></div>') + (sourcePage ? '<p class="wiki-power-source">V20 · стр. ' + esc(sourcePage) + '</p>' : '') + '</article>';
              });
              h += '</div></section>';
            });
          } else {
            h += '<h3>Силы Дисциплины</h3><p>Подробные уровни этой Дисциплины ещё не внесены в локальную базу. Здесь не будут показываться выдуманные способности.</p>';
          }
          h += '<p class="legend">' + (v5Discipline ? 'В этой хронике Стойкость и Мощь используют правила V5. Несколько способностей могут относиться к одной точке; амальгамы и требования указаны в описаниях. Выбор доступных сил согласуется с Рассказчиком.' : 'Предел рейтинга по поколению (V20, стр. 289): 8-е и младше — 5, 7-е — 6, 6-е — 7, 5-е — 8, 4-е — 9, 3-е — 10. Уровень 10 в таблице не означает наличие отдельной описанной силы. Клановые и линейные ограничения и доступ старших сил согласуются с Рассказчиком.') + '</p>';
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
      if (session.wikiPage) return wikiDetailPage(session.wikiPage.category, session.wikiPage.name);
      var h = '<section class="card"><button type="button" class="wiki-back" data-act="wiki-exit">← К листу персонажа</button><h2>Википедия V20</h2><p class="legend">Разделы ниже можно сворачивать и раскрывать. Мощь и Стойкость используют правила V5; остальные разделы основаны на V20. Для каждой силы приводится доступная механика.</p></section>';
      h += wikiGroup('Основные кланы', 'clans', D.WIKI.clans);
      h += wikiGroup('Линии крови и антитрибу', 'bloodlines', D.WIKI.bloodlines);
      h += wikiGroup('Дисциплины', 'disciplines', D.WIKI.disciplines, function (item) {
        var levels = D.DISCIPLINE_LEVELS[item[0]];
        if (!levels || !levels.length) return item[1];
        var maxLevel = Math.max.apply(null, levels.map(function (level, i) { return Number(level[3] || i + 1); }));
        return '1–' + maxLevel + ' точек · ' + (item[0] === 'Мощь' || item[0] === 'Стойкость' ? 'V5' : 'V20') + ' · ' + item[1];
      });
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

    return { tabWiki, wikiDetailPage };
  };
})(window.VTM_MODULES);

