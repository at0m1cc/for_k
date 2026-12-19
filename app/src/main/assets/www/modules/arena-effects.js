/* Сценарные правила дуэли. Ключи связываются с группой и названием, а не порядком строк Вики. */
(function(M){
  'use strict';
  var D=M.arenaDisciplines, T=M.arenaTraits;
  var effects={
    story:'Сюжетная проверка без изменения урона',
    calm:'Прекращение ярости',touch:'Доминирование без взгляда',vision:'Снятие зрительной помехи',heartless:'Сердце изъято заранее',projectile:'Гарантированный успех урона следующего снаряда',rewind:'Возврат к прошлому состоянию здоровья за 1 постоянную Волю',
    tissue:'Обмен Силы на поглощение',anchor:'Защита от сбивания с ног',barrier:'Барьер против сближения',grip:'Защита оружия от ослабления',
    aim:'Бонус к следующей атаке',guard:'Бонус к поглощению на сцену',weak:'Штраф к следующей атаке цели',
    strength:'Сила на сцену',speed:'Ловкость на сцену',vigor:'Выносливость на сцену',
    drain:'Потеря крови цели',resolve:'Восстановление Воли',fear:'Потеря Воли цели',
    heal:'Лечение ран (включая губительные)',stop:'Пропуск действий цели',close:'Сближение',
    light:'Лёгкие повреждения до поглощения',heavy:'Тяжёлые повреждения до поглощения',agg:'Губительные повреждения до поглощения',
    hide:'Скрытая атака',shield:'Защита от физических атак на несколько ходов',
    armor:'Снижение класса брони цели',break:'Ослабление оружия цели',ward:'Защита от ментальных сил',
    silence:'Блокировка голоса цели',restraint:'Запрет тратить кровь',blind:'Помеха зрению',
    berserk:'Ярость цели (тактика «Напор»)',slow:'Замедление цели',dispel:'Снятие штрафов',
    aid:'Дополнительные кубики урона союзника',focus:'Игнорирование штрафов ран',blood:'Восстановление крови',
    wound:'Снижение Выносливости цели',parry:'Парирование выстрелов',form:'Звериная форма',
    mirror:'Чтение боевого стиля',tendrils:'Щупальца из тени',steal:'Похищение боевого навыка',
    elemental:'Временное усиление тела',poison:'Яд на клинке',leap:'Прыжок к цели',heart:'Извлечение сердца',
    prison:'Заключение в Темницу',clot:'Сдерживание цели',generation:'Понижение поколения',freeze:'Остановка времени',
    fire:'Огненный урон',pain:'Приступ саморазрушения',mark:'Ослабление в роще',strike:'Пробивающий удар',reflection:'Ответный урон'
  };
  var profiles=[["Анимализм|Усмирение Зверя", "calm", 0, 0, 0, ["manipulation", "empathy", 7], "p"],
    ["Доминирование|Послушание", "touch", 1, 0, 0, null, "m"],
    ["Доминирование|Безраздельное господство", "touch", 1, 0, 2, ["perception", "empathy", 7], ""],
    ["Метаморфозы|Глаза Зверя", "vision", 1, 0, 0, null, ""],
    ["Серпентис|Сердце тьмы", "heartless", 1, 0, 0, null, ""],
    ["Стремительность|Снаряд", "projectile", 1, 1, 0, null, ""],
    ["Темпорис|Клубок Атропы", "rewind", 0, 3, 1, ["wits", "occult", 8], ""],
    ["Помешательство|Извержение безумия", "berserk", 1, 0, 4, ["stamina", "intimidation", 8], "sp"],
    ["Помешательство|Переделка", "weak", 0, 0, 0, ["manipulation", "subterfuge", 8], "p"],
    ["Сокрытие|Чистый разум", "ward", 1, 0, 0, null, ""],
    ["Ясновидение|Обострение чувств", "vision", 1, 0, 0, null, ""],
    ["Ясновидение|Телепатия", "aim", 1, 0, 1, ["intelligence", "subterfuge", "will"], "p"],
    ["Бардо|Зов рассвета", "stop", 1, 1, 0, ["manipulation", "occult", 7], "s"],
    ["Висцератика|Страж очага", "aim", 1, 1, 0, null, "s"],
    ["Мистификация|Похищение воспоминаний", "weak", 0, 0, 0, ["perception", "subterfuge", "will"], "p"],
    ["Танатозис|Гнилая кабала", "aid", 1, 3, 0, null, "s"],
    ["Тауматургия: Длань Разрушения|Превращение в прах", "break", 3, 1, 0, ["will", null, 8], "s"],
    ["Тауматургия: Путь Отчего Воздаяния|Прощальное слово", "weak", 2, 1, 0, ["will", null, 8], "sv"],
    ["Некромантия: Путь Энтропии|Дыхание Танатоса", "resolve", 1, 1, 0, null, "s"],
    ["Анимализм|Язык животных", "aid", 1, 0, 0, ["manipulation", "animalken", 7], "s"],
    ["Анимализм|Отчуждение Зверя", "berserk", 1, 0, 0, ["manipulation", "selfControl", 8], "s"],
    ["Анимализм|Зверский аппетит", "blood", 2, 0, 0, null, "s"],
    ["Анимализм|Дар речи", "aid", 2, 0, 0, ["manipulation", "animalken", 7], "s"],
    ["Метаморфозы|Слияние с землёй", "shield", 1, 1, 0, null, "s"],
    ["Метаморфозы|Перемещение под землёй", "close", 1, 0, 0, null, "s"],
    ["Мощь|Жёсткая хватка / Relentless Grasp", "clot", 1, 0, 0, ["strength", "brawl", 6], "m"],
    ["Мощь|Грубое насыщение / Brutal Feed", "drain", 2, 0, 0, ["strength", "brawl", 6], "sm"],
    ["Мощь|Мёртвая хватка / Uncanny Grip", "close", 1, 1, 0, null, "s"],
    ["Мощь|Разрушитель / Wrecker", "break", 2, 1, 0, null, "sm"],
    ["Помешательство|Страсть", "weak", 1, 0, 0, ["charisma", "empathy", 7], "spv"],
    ["Помешательство|Разбитое зеркало", "weak", 2, 0, 0, ["charisma", "subterfuge", "will"], "p"],
    ["Преображение|Искусство тканей", "tissue", 0, 1, 0, ["dexterity", "medicine", 8], "s"],
    ["Преображение|Кокон", "shield", 2, 3, 0, null, "s"],
    ["Преображение|Убежище в лоне Земли", "shield", 2, 6, 0, null, "s"],
    ["Сокрытие|Маска тысячи лиц", "hide", 1, 1, 0, ["manipulation", "performance", 7], "s"],
    ["Сокрытие|Старый друг", "weak", 1, 1, 0, ["manipulation", "intimidation", "will"], "p"],
    ["Стойкость|Упорство земли / Earth’s Perseverance", "anchor", 1, 1, 0, null, ""],
    ["Стойкость|Самоуверенность / Self-Assurance", "ward", 1, 1, 0, null, ""],
    ["Стойкость|Чешуя Горгоны / Gorgon’s Scales", "ward", 1, 1, 0, null, "s"],
    ["Упокоение|Безмолвие смерти", "silence", 2, 1, 0, null, "s"],
    ["Фантасмагория|Анимация", "weak", 1, 1, 0, null, "s"],
    ["Фантасмагория|Ложный отклик", "weak", 1, 1, 0, null, "s"],
    ["Фантасмагория|Завеса неверия", "weak", 2, 0, 0, ["manipulation", "subterfuge", 7], "p"],
    ["Ясновидение|Предвидение", "aim", 0, 1, 0, ["perception", "empathy", 7], "s"],
    ["Бардо|Дар Аписа", "blood", 2, 0, 0, null, "s"],
    ["Обеа|Око пастыря", "barrier", 1, 0, 2, null, ""],
    ["Обеа|Безопасный путь", "stop", 1, 0, 1, null, "s"],
    ["Висцератика|Слияние с камнем", "shield", 1, 1, 0, null, "s"],
    ["Висцератика|Перемещение сквозь камень", "close", 1, 1, 0, null, "s"],
    ["Мельпомения|Блуждающий голос", "weak", 1, 0, 0, null, "sv"],
    ["Мельпомения|Мадригал", "weak", 1, 1, 0, ["charisma", "performance", 7], "vp"],
    ["Мельпомения|Застывшее эхо", "weak", 1, 1, 0, null, "s"],
    ["Мистификация|Печать фей", "weak", 1, 1, 0, ["manipulation", "occult", 7], "s"],
    ["Спиритус|Помощь духов", "aim", 0, 1, 0, ["manipulation", "occult", 6], "s"],
    ["Танатозис|Коварная зараза", "wound", 1, 1, 0, null, "s"],
    ["Темпорис|Ретроспектива", "stop", 1, 0, 0, ["manipulation", "occult", "will"], "sp"],
    ["Темпорис|Терпение Норн", "weak", 0, 2, 0, ["intelligence", "occult", 6], "s"],
    ["Полёт|Полёт 1", "close", 1, 0, 0, null, "s"],
    ["Чародейство|Каменная хватка", "grip", 1, 1, 0, ["will", null, 5], ""],
    ["Тауматургия: Власть над Стихиями|Превращение в предмет", "hide", 1, 1, 0, ["will", null, 7], "s"],
    ["Тауматургия: Длань Разрушения|Старение", "break", 1, 1, 0, ["will", null, 4], "s"],
    ["Тауматургия: Мановение Мысли|Полкилограмма", "weak", 1, 1, 0, ["will", null, 4], "s"],
    ["Тауматургия: Мановение Мысли|10 килограммов", "weak", 2, 1, 0, ["will", null, 5], "s"],
    ["Тауматургия: Путь Воплощения|Простое воплощение", "guard", 1, 1, 0, ["will", null, 4], "s"],
    ["Тауматургия: Путь Воплощения|Искусное воплощение", "guard", 2, 1, 0, ["will", null, 6], "s"],
    ["Тауматургия: Путь Воплощения|Развоплощение", "break", 2, 1, 0, ["will", null, 7], "s"],
    ["Тауматургия: Путь Воплощения|Симуляция жизни", "weak", 1, 1, 0, ["will", null, 8], "s"],
    ["Тауматургия: Путь Совращения|Падение", "weak", 1, 1, 0, ["will", null, 5], "spv"],
    ["Тауматургия: Путь Флоры|Скоротечность", "weak", 1, 1, 0, ["will", null, 5], "s"],
    ["Тауматургия: Путь Флоры|Зелёное убежище", "shield", 1, 1, 0, ["will", null, 7], "s"],
    ["Некромантия: Путь Склепа|Призыв призрака", "aid", 1, 1, 0, ["manipulation", "occult", 7], "s"],
    ["Некромантия: Путь Склепа|Подчинение призрака", "aid", 1, 1, 0, ["manipulation", "occult", 7], "s"],
    ["Некромантия: Путь Костей|Судороги", "weak", 1, 0, 0, ["dexterity", "occult", 6], "s"],
    ["Некромантия: Путь Костей|Зомби-слуги", "aid", 1, 1, 0, ["manipulation", "occult", 7], "s"],
    ["Некромантия: Путь Пепла|Экс нигило", "shield", 2, 3, 0, null, "s"],
    ["Некромантия: Путь Четырёх Гуморов|Призрачная вуаль", "ward", 1, 1, 0, null, "s"],
    ["Некромантия: Путь Энтропии|Ночной зов", "agg", 0, 1, 0, ["manipulation", "occult", 7], "s"],
    ["Анимализм|Зов", "aid", 1, 0, 0, ["charisma", "survival", 6], "sv"],
    ["Анимализм|Пробуждение Зверя", "berserk", 1, 0, 1, ["manipulation", "empathy", 7], "mp"],
    ["Затмение|Театр теней", "aim", 1, 1, 0, null, ""],
    ["Затмение|Руки Бездны", "tendrils", 0, 1, 0, ["manipulation", "occult", 7], ""],
    ["Затмение|Сумеречный облик", "shield", 2, 3, 0, null, ""],
    ["Затмение|Шаг сквозь тени", "close", 1, 0, 0, ["dexterity", "occult", 6], "s"],
    ["Затмение|Теневой близнец", "aid", 1, 1, 0, ["will", null, 8], "s"],
    ["Затмение|Темница", "prison", 1, 1, 0, ["wits", "larceny", 7], ""],
    ["Затмение|Ариманов домен", "agg", 0, 0, 2, ["manipulation", "occult", 6], "s"],
    ["Метаморфозы|Превращение в туман", "shield", 2, 3, 0, null, ""],
    ["Метаморфозы|Облик яростного Зверя", "form", 3, 3, 0, null, ""],
    ["Метаморфозы|Бесплотное тело", "shield", 2, 3, 0, null, ""],
    ["Мощь|Парящий прыжок / Soaring Leap", "leap", 1, 0, 0, null, ""],
    ["Мощь|Искра ярости / Spark of Rage", "berserk", 1, 1, 0, ["manipulation", "intimidation", "will"], "p"],
    ["Мощь|Обрушение / Crash Down", "heavy", 2, 1, 0, ["strength", "athletics", 6], "sm"],
    ["Мощь|Скрытый молот / Subtle Hammer", "aim", 4, 0, 0, null, "sm"],
    ["Помешательство|Наваждение", "weak", 2, 1, 0, ["manipulation", "subterfuge", 7], "vp"],
    ["Помешательство|Голос безумия", "berserk", 1, 1, 0, ["manipulation", "empathy", 7], "vp"],
    ["Помешательство|Помрачение рассудка", "weak", 0, 1, 0, ["manipulation", "intimidation", "will"], "p"],
    ["Помешательство|Саморазрушение", "pain", 0, 0, 2, ["manipulation", "empathy", "body"], "p"],
    ["Преображение|Облик крови", "shield", 2, 0, 0, null, ""],
    ["Преображение|Крылатый охотник", "form", 3, 3, 0, null, ""],
    ["Преображение|Кислотная кровь", "reflection", 5, 0, 0, null, ""],
    ["Преображение|Дыхание дракона", "fire", 2, 0, 0, null, "m"],
    ["Серпентис|Похищение сердца", "heart", 1, 0, 1, ["dexterity", "brawl", 9], "m"],
    ["Сокрытие|Плащ теней", "hide", 1, 0, 0, null, "s"],
    ["Сокрытие|Вуаль блаженного неведения", "blind", 1, 1, 0, ["manipulation", "intimidation", "will"], "p"],
    ["Стойкость|Несокрушимость / Obdurate", "guard", 2, 1, 0, ["wits", "survival", 6], ""],
    ["Стойкость|Укрепление разума / Fortify the Inner Façade", "ward", 2, 0, 0, null, ""],
    ["Стойкость|Раскол / Shatter", "reflection", 2, 1, 0, null, ""],
    ["Стойкость|Мясной щит / Meat Shields", "guard", 1, 1, 0, null, "s"],
    ["Стремительность|Зефир", "close", 1, 1, 1, null, ""],
    ["Упокоение|Касание скорпиона", "wound", 1, 1, 0, ["stamina", "athletics", 6], "m"],
    ["Упокоение|Кровавый пот", "drain", 0, 0, 1, ["manipulation", "intimidation", "will"], "s"],
    ["Упокоение|Выборочное безмолвие", "silence", 60, 2, 0, ["stamina", "stealth", 7], ""],
    ["Упокоение|Кровавые когти Ваала", "poison", 0, 1, 0, ["will", null, 7], ""],
    ["Упокоение|Песнь чужой витэ", "drain", 0, 4, 0, ["wits", "intimidation", 7], "m"],
    ["Фантасмагория|Морок", "weak", 1, 1, 0, ["manipulation", "subterfuge", 6], "p"],
    ["Фантасмагория|Фата-моргана", "weak", 2, 1, 0, ["manipulation", "subterfuge", 7], "p"],
    ["Фантасмагория|Синестезия", "blind", 0, 0, 1, ["manipulation", "intimidation", "will"], "p"],
    ["Фантасмагория|Майяпарисатья", "break", 5, 10, 1, ["manipulation", "subterfuge", 6], "s"],
    ["Ясновидение|Сражение с отражением", "mirror", 1, 1, 0, null, ""],
    ["Бардо|Мумификация", "prison", 1, 0, 0, ["will", null, 8], "s"],
    ["Обеа|Корпоре сано", "heal", 1, 2, 0, null, ""],
    ["Обеа|Менс сана", "dispel", 1, 0, 1, null, "s"],
    ["Обеа|Обновление жизненной энергии", "heal", 20, 0, 1, null, ""],
    ["Валерен|Обезболивающее касание", "focus", 0, 1, 0, ["will", null, 6], ""],
    ["Валерен|Обжигающее касание", "weak", 2, 1, 0, null, "m"],
    ["Валерен|Блаженная агония", "heavy", 0, 1, 0, ["will", null, 8], "m"],
    ["Висцератика|Шкура хамелеона", "hide", 1, 1, 0, null, "s"],
    ["Демонион|Низменный страх", "stop", 1, 0, 0, ["wits", "intimidation", 7], "svp"],
    ["Демонион|Психомахия", "weak", 2, 1, 0, ["manipulation", "occult", 7], "p"],
    ["Демонион|Проклятие", "weak", 0, 0, 0, ["intelligence", "occult", "will"], ""],
    ["Демонион|Призыв вестника Тофета", "aid", 3, 3, 0, null, "s"],
    ["Мельпомения|Зов Сирен", "weak", 0, 0, 0, ["manipulation", "performance", "will"], "vp"],
    ["Мистификация|Поглощение разума", "steal", 0, 0, 0, ["perception", "empathy", 6], "p"],
    ["Спиритус|Призыв тотемного зверя", "aid", 1, 1, 0, ["charisma", "animalken", 7], "s"],
    ["Спиритус|Дар зверя", "strength", 2, 1, 0, ["manipulation", "occult", 7], ""],
    ["Спиритус|Духовный голод", "resolve", 0, 0, 0, ["manipulation", "intimidation", 8], "s"],
    ["Танатозис|Пепел к пеплу", "shield", 1, 1, 0, null, ""],
    ["Танатозис|Некроз", "wound", 1, 1, 0, ["dexterity", "medicine", "body"], "m"],
    ["Темпорис|Замедление времени", "slow", 0, 1, 0, ["intelligence", "occult", 9], ""],
    ["Темпорис|Обман Судеб", "freeze", 0, 3, 1, ["wits", "occult", 7], ""],
    ["Полёт|Полёт 2", "close", 1, 0, 0, null, "s"],
    ["Полёт|Полёт 3", "close", 1, 0, 0, null, "s"],
    ["Полёт|Полёт 4", "close", 1, 0, 0, null, "s"],
    ["Полёт|Полёт 5", "close", 1, 0, 0, null, "s"],
    ["Полёт|Полёт 6", "close", 1, 0, 0, null, "s"],
    ["Полёт|Полёт 7", "close", 1, 0, 0, null, "s"],
    ["Полёт|Полёт 8", "close", 1, 0, 0, null, "s"],
    ["Полёт|Полёт 9", "close", 1, 0, 0, null, "s"],
    ["Огам|Освящение рощи", "mark", 2, 1, 0, ["charisma", "survival", 6], "s"],
    ["Огам|Алые узоры", "aim", 0, 1, 0, ["intelligence", "occult", 7], "s"],
    ["Огам|Начертание проклятья", "restraint", 60, 3, 0, null, "s"],
    ["Огам|Луна и Солнце", "strength", 1, 3, 0, null, "s"],
    ["Огам|Иссушение Земли", "aim", 0, 1, 0, ["perception", "occult", 7], "s"],
    ["Огам|Начертание забытых имён", "aid", 2, 3, 0, ["intelligence", "occult", 9], "s"],
    ["Сангвинус|Октопод", "aim", 1, 1, 0, null, "s"],
    ["Сангвинус|Гештальт", "ward", 1, 1, 0, null, "s"],
    ["Сангвинус|Поступь Каина", "generation", 1, 0, 0, null, "s"],
    ["Сангвинус|Кровное единство", "form", 1, 3, 0, null, "s"],
    ["Чародейство|Рассечение стали", "armor", 1, 1, 0, ["will", null, 6], "m"],
    ["Чародейство|Стальной щит", "parry", 0, 1, 0, ["will", null, 7], ""],
    ["Чародейство|Удар истины", "strike", 0, 1, 0, ["will", null, 8], ""],
    ["Тауматургия: Путь Крови|Неистовство крови", "drain", 0, 1, 0, ["will", null, 5], "m"],
    ["Тауматургия: Путь Крови|Могущество крови", "generation", 0, 1, 0, ["will", null, 6], ""],
    ["Тауматургия: Власть над Стихиями|Сила стихий", "elemental", 0, 1, 0, ["will", null, 4], ""],
    ["Тауматургия: Власть над Стихиями|Оживление предмета", "aid", 1, 1, 0, ["will", null, 6], "s"],
    ["Тауматургия: Власть над Стихиями|Призыв элементаля", "aid", 2, 1, 0, ["will", null, 8], "s"],
    ["Тауматургия: Длань Разрушения|Искривление дерева", "break", 2, 1, 0, ["will", null, 5], "s"],
    ["Тауматургия: Длань Разрушения|Разъедающее касание", "agg", 1, 1, 0, ["will", null, 6], "m"],
    ["Тауматургия: Длань Разрушения|Атрофия", "weak", 2, 1, 0, ["will", null, 7], "m"],
    ["Тауматургия: Мановение Мысли|100 килограммов", "close", 1, 1, 0, ["will", null, 6], ""],
    ["Тауматургия: Могущество Нептуна|Водяная тюрьма", "clot", 0, 1, 0, ["will", null, 5], "s"],
    ["Тауматургия: Могущество Нептуна|Разбавление крови", "drain", 0, 1, 0, ["will", null, 6], "m"],
    ["Тауматургия: Могущество Нептуна|Текучая стена", "guard", 2, 1, 0, ["will", null, 7], "s"],
    ["Тауматургия: Могущество Нептуна|Обезвоживание", "heavy", 0, 1, 0, ["will", null, 8], "m"],
    ["Тауматургия: Путь Отчего Воздаяния|Немилость Уриила", "blind", 1, 1, 0, ["will", null, 7], "s"],
    ["Тауматургия: Путь Техномантии|Короткое замыкание", "break", 2, 1, 0, ["will", null, 5], "s"],
    ["Тауматургия: Путь Флоры|Танец лозы", "clot", 1, 1, 0, ["will", null, 6], "s"],
    ["Тауматургия: Путь Флоры|Пробуждение", "aid", 2, 1, 0, ["will", null, 8], "s"],
    ["Тауматургия: Управление Погодой|Туман и лёгкий бриз", "weak", 1, 1, 0, ["will", null, 4], "s"],
    ["Тауматургия: Управление Погодой|Дождь или снег", "weak", 2, 1, 0, ["will", null, 5], "s"],
    ["Тауматургия: Управление Погодой|Сильный ветер", "weak", 3, 1, 0, ["will", null, 6], "s"],
    ["Тауматургия: Управление Погодой|Буря", "weak", 4, 1, 0, ["will", null, 7], "s"],
    ["Тауматургия: Управление Погодой|Удар молнии", "heavy", 3, 1, 0, ["will", null, 8], "s"],
    ["Некромантия: Путь Костей|Гнилая орда", "aid", 1, 1, 0, ["manipulation", "occult", 7], "s"],
    ["Некромантия: Путь Мертвеца|Маскарад смерти", "slow", 2, 1, 0, ["stamina", "medicine", "body"], "m"],
    ["Некромантия: Путь Мертвеца|Дар мертвеца", "guard", 1, 0, 1, ["stamina", "occult", 8], "s"],
    ["Некромантия: Путь Четырёх Гуморов|Поцелуй Тёмной Матери", "heavy", 1, 1, 0, null, "m"],
    ["Некромантия: Путь Четырёх Гуморов|Тёмные гуморы", "weak", 2, 1, 0, null, "m"],
    ["Некромантия: Путь Энтропии|Аура распада", "armor", 1, 1, 0, null, "s"],
    ["Некромантия: Путь Энтропии|Поглощение душ", "resolve", 1, 0, 0, null, "s"]];
  var conditions=new Map([["Анимализм|Поглощение духа", ["Животное рядом", ["manipulation", "animalken", 8], 0, 0]],
    ["Анимализм|Слияние душ", ["Животное рядом", ["manipulation", "animalken", 8], 0, 0]],
    ["Доминирование|Забвение", ["Отдельная сцена подчинения, подходящая цель или группа", null, 0, 0]],
    ["Доминирование|Порабощение", ["Отдельная сцена подчинения, подходящая цель или группа", null, 0, 0]],
    ["Доминирование|Вселение", ["Отдельная сцена подчинения, подходящая цель или группа", null, 0, 0]],
    ["Доминирование|Стадный инстинкт", ["Отдельная сцена подчинения, подходящая цель или группа", null, 0, 0]],
    ["Доминирование|Голос Крови", ["Отдельная сцена подчинения, подходящая цель или группа", null, 0, 0]],
    ["Доминирование|Верность", ["Отдельная сцена подчинения, подходящая цель или группа", null, 0, 0]],
    ["Доминирование|Духовные цепи", ["Отдельная сцена подчинения, подходящая цель или группа", null, 0, 0]],
    ["Метаморфозы|Посмертная маска", ["Подготовка тела, захват или отсроченное действие", null, 0, 0]],
    ["Метаморфозы|Очищение пронзённого Зверя", ["Подготовка тела, захват или отсроченное действие", null, 0, 0]],
    ["Преображение|Изменчивый облик", ["Подготовка тела, захват или отсроченное действие", null, 0, 0]],
    ["Серпентис|Клыки кобры", ["Подготовка тела, захват или отсроченное действие", null, 0, 0]],
    ["Танатозис|Ведьмины морщины", ["Подготовка тела, захват или отсроченное действие", null, 0, 0]],
    ["Танатозис|Омертвение", ["Подготовка тела, захват или отсроченное действие", null, 0, 0]],
    ["Танатозис|Прах к праху", ["Подготовка тела, захват или отсроченное действие", null, 0, 0]],
    ["Мощь|Плавная Мощь / Fluent Strength", ["Проверки Голода, Прилив крови или Пятна V5", null, 0, 0]],
    ["Мощь|Превозмогание / Exuberance", ["Проверки Голода, Прилив крови или Пятна V5", null, 0, 0]],
    ["Стойкость|Отличная выносливость / Fluent Endurance", ["Проверки Голода, Прилив крови или Пятна V5", null, 0, 0]],
    ["Стойкость|Равнодушная душа / Calloused Soul", ["Проверки Голода, Прилив крови или Пятна V5", null, 0, 0]],
    ["Стойкость|Запечатать пасть Зверя / Seal the Beast’s Maw", ["Проверки Голода, Прилив крови или Пятна V5", null, 0, 0]],
    ["Мощь|Глоток Мощи / Draught of Might", ["Союзник или иной получатель помощи", null, 0, 0]],
    ["Стойкость|Живучие звери / Enduring Beasts", ["Союзник или иной получатель помощи", null, 0, 0]],
    ["Стойкость|Исцеляющее витэ / Invigorating Vitae", ["Союзник или иной получатель помощи", null, 0, 0]],
    ["Стойкость|Валерен / Valeren", ["Союзник или иной получатель помощи", null, 0, 0]],
    ["Стойкость|Глоток Выносливости / Draught of Endurance", ["Союзник или иной получатель помощи", null, 0, 0]],
    ["Упокоение|Омовение", ["Союзник или иной получатель помощи", null, 0, 0]],
    ["Ясновидение|Телепатическая связь", ["Союзник или иной получатель помощи", null, 0, 0]],
    ["Обеа|Очищение падшей души", ["Союзник или иной получатель помощи", null, 0, 0]],
    ["Обеа|Отворение оков плоти", ["Союзник или иной получатель помощи", null, 0, 0]],
    ["Сангвинус|Братская кровь", ["Союзник или иной получатель помощи", null, 0, 0]],
    ["Тауматургия: Путь Марса|Боевой товарищ", ["Союзник или иной получатель помощи", null, 0, 0]],
    ["Помешательство|Око хаоса", ["Сведения о цели или предмете", ["perception", "empathy", 7], 0, 0]],
    ["Ясновидение|Чтение ауры", ["Сведения о цели или предмете", ["perception", "empathy", 7], 0, 0]],
    ["Ясновидение|Психометрия", ["Сведения о цели или предмете", ["perception", "empathy", 7], 0, 0]],
    ["Ясновидение|Познание кармы", ["Сведения о цели или предмете", ["perception", "empathy", 7], 0, 0]],
    ["Ясновидение|Дальновидение", ["Сведения о цели или предмете", ["perception", "empathy", 7], 0, 0]],
    ["Демонион|Запах греха", ["Сведения о цели или предмете", ["perception", "empathy", 7], 0, 0]],
    ["Мистификация|Поглощение ауры", ["Сведения о цели или предмете", ["perception", "empathy", 7], 0, 0]],
    ["Помешательство|Постоянное расстройство", ["Социальная сцена или дополнительные цели", null, 0, 0]],
    ["Упокоение|Порыв чувств", ["Социальная сцена или дополнительные цели", null, 0, 0]],
    ["Упокоение|Отравленный родник", ["Социальная сцена или дополнительные цели", null, 0, 0]],
    ["Упокоение|Кара за грехи отцов", ["Социальная сцена или дополнительные цели", null, 0, 0]],
    ["Демонион|Моральное разложение", ["Социальная сцена или дополнительные цели", null, 0, 0]],
    ["Мельпомения|Незримый собеседник", ["Социальная сцена или дополнительные цели", null, 0, 0]],
    ["Мельпомения|Виртуозность", ["Социальная сцена или дополнительные цели", null, 0, 0]],
    ["Сокрытие|Тайное собрание", ["Другие участники или уже созданное сокрытие либо иллюзия", null, 0, 0]],
    ["Сокрытие|Маскировка", ["Другие участники или уже созданное сокрытие либо иллюзия", null, 0, 0]],
    ["Сокрытие|Духовная маска", ["Другие участники или уже созданное сокрытие либо иллюзия", null, 0, 0]],
    ["Сокрытие|Подпитка", ["Другие участники или уже созданное сокрытие либо иллюзия", null, 0, 0]],
    ["Сокрытие|Новое имя", ["Другие участники или уже созданное сокрытие либо иллюзия", null, 0, 0]],
    ["Фантасмагория|Постоянство", ["Другие участники или уже созданное сокрытие либо иллюзия", null, 0, 0]],
    ["Фантасмагория|Мастерство иллюзий", ["Другие участники или уже созданное сокрытие либо иллюзия", null, 0, 0]],
    ["Фантасмагория|Общий кошмар", ["Другие участники или уже созданное сокрытие либо иллюзия", null, 0, 0]],
    ["Фантасмагория|Наведение иллюзии", ["Другие участники или уже созданное сокрытие либо иллюзия", null, 0, 0]],
    ["Ясновидение|Психическая проекция", ["Особая сцена, длительная подготовка или изменение состояния вне дуэли", null, 0, 0]],
    ["Ясновидение|Ложный сон", ["Особая сцена, длительная подготовка или изменение состояния вне дуэли", null, 0, 0]],
    ["Бардо|Возрождение Человечности", ["Особая сцена, длительная подготовка или изменение состояния вне дуэли", null, 0, 0]],
    ["Бардо|Обелиск Осириса", ["Особая сцена, длительная подготовка или изменение состояния вне дуэли", null, 0, 0]],
    ["Бардо|Покровительство Анубиса", ["Особая сцена, длительная подготовка или изменение состояния вне дуэли", null, 0, 0]],
    ["Бардо|Благословение Ра", ["Особая сцена, длительная подготовка или изменение состояния вне дуэли", null, 0, 0]],
    ["Демонион|Соглашение", ["Особая сцена, длительная подготовка или изменение состояния вне дуэли", null, 0, 0]],
    ["Демонион|Призыв Великого Зверя", ["Особая сцена, длительная подготовка или изменение состояния вне дуэли", null, 0, 0]],
    ["Мистификация|Величайшая уловка", ["Особая сцена, длительная подготовка или изменение состояния вне дуэли", null, 0, 0]],
    ["Темпорис|Поцелуй Лахесы", ["Особая сцена, длительная подготовка или изменение состояния вне дуэли", null, 0, 0]],
    ["Темпорис|Поцелуй Клио", ["Особая сцена, длительная подготовка или изменение состояния вне дуэли", null, 0, 0]],
    ["Некромантия: Путь Мертвеца|Дар жизни", ["Особая сцена, длительная подготовка или изменение состояния вне дуэли", null, 0, 0]],
    ["Обеа|Биение жизни", ["Прикосновение для диагностики", ["perception", "medicine", 7], 0, 0]],
    ["Валерен|Биение жизни", ["Прикосновение для диагностики", ["perception", "medicine", 7], 0, 0]],
    ["Мистификация|Чепуха", ["Ложь, магическая природа или искажение времени", null, 0, 0]],
    ["Мистификация|Зачарованное зрение", ["Ложь, магическая природа или искажение времени", null, 0, 0]],
    ["Темпорис|Песочные часы разума", ["Ложь, магическая природа или искажение времени", null, 0, 0]],
    ["Чародейство|Исповедь клинка", ["Объект пути и условия из Вики", ["will", null, 4], 1, 0]],
    ["Тауматургия: Путь Крови|Вкус крови", ["Объект пути и условия из Вики", ["will", null, 4], 1, 0]],
    ["Тауматургия: Власть над Стихиями|Деревянные языки", ["Объект пути и условия из Вики", ["will", null, 5], 1, 0]],
    ["Тауматургия: Могущество Нептуна|Морское око", ["Объект пути и условия из Вики", ["will", null, 4], 1, 0]],
    ["Тауматургия: Путь Воплощения|Постоянство", ["Объект пути и условия из Вики", ["will", null, 5], 1, 0]],
    ["Тауматургия: Путь Отчего Воздаяния|Литания Циллы", ["Объект пути и условия из Вики", ["will", null, 4], 1, 0]],
    ["Тауматургия: Путь Отчего Воздаяния|Старицына спесь", ["Объект пути и условия из Вики", ["will", null, 5], 1, 0]],
    ["Тауматургия: Путь Отчего Воздаяния|Пепельный пир", ["Объект пути и условия из Вики", ["will", null, 6], 1, 0]],
    ["Тауматургия: Путь Совращения|Искушение", ["Объект пути и условия из Вики", ["will", null, 4], 1, 0]],
    ["Тауматургия: Путь Совращения|Раздор", ["Объект пути и условия из Вики", ["will", null, 6], 1, 0]],
    ["Тауматургия: Путь Совращения|Вожделение", ["Объект пути и условия из Вики", ["will", null, 7], 1, 0]],
    ["Тауматургия: Путь Совращения|Зависимость", ["Объект пути и условия из Вики", ["will", null, 8], 1, 0]],
    ["Тауматургия: Путь Техномантии|Анализ", ["Объект пути и условия из Вики", ["will", null, 4], 1, 0]],
    ["Тауматургия: Путь Техномантии|Шифрование/Дешифровка", ["Объект пути и условия из Вики", ["will", null, 6], 1, 0]],
    ["Тауматургия: Путь Техномантии|Удалённый доступ", ["Объект пути и условия из Вики", ["will", null, 7], 1, 0]],
    ["Тауматургия: Путь Техномантии|Прямое подключение", ["Объект пути и условия из Вики", ["will", null, 8], 1, 0]],
    ["Тауматургия: Путь Флоры|Мудрость травы", ["Объект пути и условия из Вики", ["will", null, 4], 1, 0]],
    ["Некромантия: Путь Склепа|Призрачное зрение", ["Следы смерти или духи", ["perception", "awareness", 6], 0, 0]],
    ["Некромантия: Путь Кенотафа|Прикосновение смерти", ["Следы смерти или духи", ["perception", "awareness", 6], 0, 0]],
    ["Некромантия: Путь Кенотафа|Погребальный звон", ["Следы смерти или духи", ["perception", "awareness", 6], 0, 0]],
    ["Некромантия: Путь Пепла|Потустороннее око", ["Следы смерти или духи", ["perception", "awareness", 6], 0, 0]],
    ["Некромантия: Путь Энтропии|Глаза смерти", ["Следы смерти или духи", ["perception", "awareness", 6], 0, 0]],
    ["Некромантия: Путь Склепа|Пленение призрака", ["Духи, Завеса или мистические предметы", null, 0, 0]],
    ["Некромантия: Путь Склепа|Истязание призрака", ["Духи, Завеса или мистические предметы", null, 0, 0]],
    ["Некромантия: Путь Кенотафа|Поиск пут", ["Духи, Завеса или мистические предметы", null, 0, 0]],
    ["Некромантия: Путь Кенотафа|Эфемерные путы", ["Духи, Завеса или мистические предметы", null, 0, 0]],
    ["Некромантия: Путь Пепла|Язык мёртвых", ["Духи, Завеса или мистические предметы", null, 0, 0]],
    ["Некромантия: Путь Пепла|Потусторонняя длань", ["Духи, Завеса или мистические предметы", null, 0, 0]],
    ["Некромантия: Путь Пепла|Колебание Завесы", ["Духи, Завеса или мистические предметы", null, 0, 0]],
    ["Некромантия: Путь Четырёх Гуморов|Призрачный шёпот", ["Духи, Завеса или мистические предметы", null, 0, 0]],
    ["Некромантия: Путь Четырёх Гуморов|Чёрное поветрие", ["Духи, Завеса или мистические предметы", null, 0, 0]],
    ["Некромантия: Путь Кенотафа|Попрание могилы", ["Оценка Завесы", ["will", null, 8], 0, 0]],
    ["Некромантия: Путь Костей|Изгнание души", ["Подходящее живое существо или труп", null, 0, 0]],
    ["Некромантия: Путь Костей|Потусторонняя одержимость", ["Подходящее живое существо или труп", null, 0, 0]],
    ["Некромантия: Путь Тлена|Разрушение оболочки", ["Подходящее живое существо или труп", null, 0, 0]]]);
  var byName=new Map(profiles.map(function(row){return [row[0],row.slice(1)];}));
  var modes=Object.keys(effects);
  D.catalog.forEach(function(p){
    if(p.mode!=='manual'||p.group==='Величие')return;
    var rule=byName.get(p.group+'|'+p.name);
    if(!D.powers.includes(p))D.powers.push(p);
    if(!rule){
      p.mode='story';
      var info=conditions.get(p.group+'|'+p.name);
      if(!info)info=['Условия применения из Вики',null,0,0];
      p.condition=info[0];p.check=info[1];p.cost=info[2];p.willCost=info[3];return;
    }
    var [kind,n,blood,will,roll,flags]=rule;
    Object.assign(p,{mode:'scenario',effect:kind,amount:n,blood:blood,will:will,roll:roll,once:true,
      melee:flags.includes('m'),mental:flags.includes('p'),voice:flags.includes('v'),form:kind==='form',
      arena:'Адаптация дуэли · '+effects[kind]+(n?' × '+n:' по успехам')+' · кровь '+blood+' · Воля '+will+
        (flags.includes('m')?' · вблизи':'')+(flags.includes('s')?' · включай только при наличии условий из описания':'')+'.'});
    byName.delete(p.group+'|'+p.name);
  });
  
  function rules(f){
    return D.entries(f).filter(function(p){return f.config.powers[p.id]&&(p.mode==='scenario'||p.mode==='story');}).map(function(p){
      if(p.mode==='scenario')return p;
      var c=f.config.story[p.id];
      if(c&&c.effect==='story')return Object.assign({},p,{mode:'scenario',effect:'story',roll:p.check,blood:p.cost,will:p.willCost,custom:false});
      if(!c||!modes.includes(c.effect))return null;
      var num=function(k,max){return Math.max(0,Math.min(max,Math.floor(+c[k]||0)));};
      return Object.assign({},p,{mode:'scenario',effect:c.effect,amount:Math.max(1,num('amount',10)),blood:num('blood',10),will:num('will',10),
        custom:true,pool:num('pool',30),difficulty:Math.max(2,num('difficulty',10))});
    }).filter(Boolean);
  }
  function choose(fight,a,b){
    return a.scenarios.find(function(p){
      if(a.used[p.id]||!T.canPower(a,b,p)||p.melee&&fight.distance>2||p.form&&a.form)return false;
      if(p.effect==='freeze'&&!D.rating(a,'темпорис')&&!p.custom)return false;
      if(p.voice&&(a.muted||T.has(a,'Немота')||T.has(b,'Глухота')))return false;
      if(p.group==='Доминирование'&&parseInt(a.generation)>parseInt(b.generation))return false;
      if(p.effect==='heal'&&!a.health.length||p.effect==='drain'&&!b.blood||p.effect==='armor'&&!b.armor)return false;
      if(p.effect==='story'&&p.name==='Биение жизни'&&fight.distance>2)return false;
      if(p.effect==='generation'&&parseInt(a.generation)<=4)return false;
      if(p.effect==='rewind'&&(!a.health.length||a.past.length<2||!a.willpower))return false;
      if(p.effect==='calm'&&!b.active.controlledFrenzy&&b.config.tactic!=='aggressive')return false;
      if(p.effect==='projectile'&&!M.arenaWeapon(a.config.weapon).fixed)return false;
      if(p.effect==='barrier'&&fight.distance<=2||p.effect==='tissue'&&a.attrs.strength<=1)return false;
      if(p.effect==='close'&&fight.distance<=2||p.effect==='leap'&&(fight.distance<=2||D.rating(a,'мощь')*3<fight.distance-1))return false;
      if(p.effect==='poison'&&!['knife','axe','sword','claws'].includes(a.config.weapon))return false;
      if(p.effect==='heart'&&b.heartless)return false;
      if(p.effect==='resolve'&&a.will>=a.willpower||p.effect==='blood'&&a.blood>=a.bloodMax)return false;
      if(p.effect==='dispel'&&!a.blindUntil&&!a.weak&&!a.muted&&!a.noBlood)return false;
      return a.will>=p.will&&a.blood>=T.cost(a,p.blood-(a.prepaid[p.id]||0))&&(!p.blood||!a.noBlood&&a.spent<a.perTurn);
    });
  }
  function cast(fight,a,b,p,ctx){
    var paid=a.prepaid[p.id]||0,part=Math.min(p.blood-paid,a.perTurn-a.spent);
    if(p.voice&&a.muted){ctx.log('Невозможно произнести слова силы.');return;}
    if(a.will<p.will||!D.spend(a,part,false)){delete a.prepaid[p.id];a.used[p.id]=true;ctx.log('Активация сорвалась · '+p.name);return;}
    a.prepaid[p.id]=paid+part;
    ctx.log(a.name+' · '+p.name+(p.custom?' (решение Рассказчика)':' (адаптация)')+' · −'+T.cost(a,part)+' крови');
    if(a.prepaid[p.id]<p.blood){ctx.log('Подготовка '+a.prepaid[p.id]+'/'+p.blood);return;}
    a.used[p.id]=true;a.will-=p.will;
    if(p.will)ctx.log('−'+p.will+' Воли');
    function roll(label,pool,diff){var r=ctx.dice(Math.max(0,pool),Math.max(2,Math.min(10,diff)));ctx.roll(label,r);return r.successes;}
    function stat(f,k){return k==='will'?f.willpower:Number(f.attrs[k]||f.abil[k]||f.virtues[k]||0);}
    var r=p.roll, successes=1;
    if(r||p.pool){
      var diff=r?r[2]:p.difficulty;
      if(diff==='will')diff=b.willpower;
      if(diff==='body')diff=b.attrs.stamina+D.rating(b,'стойкость');
      var pool=r?stat(a,r[0])+stat(a,r[1]):p.pool;
      if(r&&r[0]==='dexterity')pool+=a.celerityBonus;
      if(!p.custom)diff+=T.powerDiff(a,b,p);
      successes=diff>10?0:roll('Проверка силы',pool-ctx.penalty(a),diff);
    }
    var k=p.effect;
    if(k==='prison')successes-=roll('Сопротивление Темнице',b.attrs.dexterity+b.abil.occult,7);
    if(k==='heart')successes-=roll('Защита сердца',D.rating(b,'стойкость'),6)+2;
    if(k==='steal')successes-=roll('Сопротивление',b.willpower,Math.max(2,b.willpower));
    if(!p.custom&&['stop','drain','blind','pain','agg','weak','wound','prison','clot','steal','silence','restraint','slow'].includes(k)&&successes>0&&D.selected(b,'thothSign')&&D.spend(b,1,false)){
      successes-=roll('Отвращающий знак Тота',b.attrs.dexterity+b.abil.occult,7);
    }
    if(p.mental&&successes>0)successes-=roll('Сопротивление разума',D.mentalBonus(b),6);
    if(successes<=0){ctx.log('Сила не подействовала.');return;}
    var n=p.amount||successes,until=ctx.round+n,skill=M.arenaWeapon(b.config.weapon).skill;
    function skip(count){b.skipUntil=Math.max(b.skipUntil,ctx.round+count-(b.acted?0:1));b.extra=0;}
    function hurt(amount,type){var net=ctx.soak(b,amount,type);ctx.damage(b,type===1?Math.floor(net/2):net,type);}
    switch(k){
      case 'tissue':n=Math.min(n,Math.max(0,a.attrs.strength-1));a.attrs.strength-=n;a.guard+=n;break;
      case 'anchor':a.anchor=true;break;
      case 'grip':a.grip=true;break;
      case 'barrier':a.barrier=true;break;
      case 'story':
        if(p.name==='Биение жизни')ctx.log('Цель — вампир'+(successes>=2?' · ран '+b.health.length:'')+(successes>=3?' · крови '+b.blood:''));
        else if(p.name==='Вкус крови')ctx.log('Кровь цели · '+b.blood+' · поколение '+b.generation);
        else ctx.log(p.name+' · '+p.condition+' · '+(p.roll?'успехов '+successes:'условие подтверждено')+'. Последствия определяет Рассказчик.');
        return;
      case 'calm':b.active.controlledFrenzy=false;b.config.tactic='balanced';break;
      case 'touch':a.touch=true;break;
      case 'vision':a.blindUntil=0;a.vision=true;break;
      case 'heartless':a.heartless=true;break;
      case 'projectile':a.projectile=n;break;
      case 'rewind':a.willpower=Math.max(0,a.willpower-1);a.will=Math.min(a.will,a.willpower);
        n=Math.min(n,a.past.length-1);a.health=a.past[a.past.length-1-n].slice();ctx.damage(a,n,3);break;
      case 'aim':a.aim+=n;break;
      case 'mirror':a.aim+=roll('Сражение с отражением',a.attrs.perception+a.abil[skill],b.attrs.manipulation+b.abil[skill]);break;
      case 'weak':b.weak+=n;break;
      case 'guard':a.guard+=n;break;
      case 'strength':a.attrs.strength+=n;break;
      case 'speed':a.attrs.dexterity+=n;break;
      case 'vigor':a.attrs.stamina+=n;break;
      case 'drain':b.blood=Math.max(0,b.blood-n);break;
      case 'blood':a.blood=Math.min(a.bloodMax,a.blood+n);break;
      case 'resolve':a.will=Math.min(a.willpower,a.will+n);break;
      case 'fear':b.will=Math.max(0,b.will-n);break;
      case 'heal':a.health.splice(0,n);break;
      case 'stop':skip(n);break;
      case 'close':case 'leap':if(b.barrier&&roll('Прорыв барьера',a.willpower,6)<=roll('Барьер',b.willpower,6))return;fight.distance=1;break;
      case 'light':case 'heavy':case 'agg':hurt(n,{light:1,heavy:2,agg:3}[k]);break;
      case 'hide':a.hidden=true;break;
      case 'shield':a.shieldUntil=until-1;a.phasedUntil=until-1;break;
      case 'armor':b.armor=Math.max(0,b.armor-n);b.armorPenalty=M.arenaArmor[b.armor].penalty;break;
      case 'break':if(b.grip){ctx.log('Каменная хватка защищает оружие.');return;}b.weaponLoss+=n;break;
      case 'ward':a.ward+=n;break;
      case 'silence':b.muted=until;break;
      case 'restraint':b.noBlood=until;break;
      case 'blind':b.blindUntil=until;break;
      case 'berserk':b.config.tactic='aggressive';b.active.controlledFrenzy=true;break;
      case 'slow':b.slowUntil=until;break;
      case 'dispel':a.blindUntil=a.weak=a.muted=a.noBlood=0;break;
      case 'aid':a.aid+=n;break;
      case 'focus':a.active.anesthetic=true;a.expirations.anesthetic=until+1;break;
      case 'wound':b.attrs.stamina=Math.max(0,b.attrs.stamina-n);if(!b.attrs.stamina)b.status='torpor';break;
      case 'parry':a.parryUntil=until;break;
      case 'form':a.form=p.id;a.attrs.strength+=n;a.attrs.dexterity+=2;a.attrs.stamina+=2;a.active.wildBeast=true;a.config.weapon='fist';break;
      case 'tendrils':a.arms=n;break;
      case 'steal':n=Math.min(n,b.abil[skill]);a.abil[skill]+=n;b.abil[skill]-=n;break;
      case 'elemental':a.elementUntil=until;['strength','dexterity','stamina'].forEach(function(key){a.attrs[key]++;});break;
      case 'poison':a.active.baal=true;a.venom=n;break;
      case 'heart':b.heartless=true;ctx.damage(b,1,3);break;
      case 'prison':b.status='trapped';break;
      case 'clot':if(roll('Попытка вырваться',b.attrs.strength+D.rating(b,'мощь'),8)<=successes)skip(n);break;
      case 'generation':var gen=Math.max(4,parseInt(a.generation)-n);a.generation=gen+'-е';a.perTurn=[10,8,6,4,3,2][gen-4]||1;a.bloodMax=[50,40,30,20,15,14,13,12,11,10][gen-4]||10;break;
      case 'freeze':skip(n);a.timeDebt={until:until,n:n};break;
      case 'fire':ctx.damage(b,n,3);break;
      case 'pain':b.painUntil=until;break;
      case 'mark':b.grove=n;break;
      case 'strike':a.pierce=until;break;
      case 'reflection':a.reflect=n;break;
    }
    ctx.log(effects[k]+' · '+n);
  }
  function setup(f){
    Object.assign(f,{past:[],ward:0,aim:0,weak:0,guard:0,weaponLoss:0,aid:0,prepaid:{},grove:0});
    f.scenarios=rules(f);
  }
  function tick(a,b,ctx){
    if(a.scenarios.some(function(p){return p.effect==='rewind';}))a.past.push(a.health.slice());
    ['muted','noBlood'].forEach(function(k){if(a[k]<ctx.round)a[k]=0;});
    if(a.elementUntil&&ctx.round>a.elementUntil){a.elementUntil=0;['strength','dexterity','stamina'].forEach(function(k){a.attrs[k]=Math.max(0,a.attrs[k]-1);});}
    if(a.timeDebt&&ctx.round>a.timeDebt.until){var cost=ctx.dice(a.timeDebt.n,D.rating(a,'темпорис')||6);ctx.roll('Цена остановки времени',cost);ctx.damage(a,cost.successes,3);a.timeDebt=null;}
    if(a.painUntil>=ctx.round){var pain=ctx.dice(a.willpower,6);ctx.roll('Саморазрушение',pain);ctx.damage(a,ctx.soak(a,pain.successes,2),2);}
    if(a.arms&&b.status==='active'&&a.status==='active'){
      var str=D.rating(a,'затмение')+D.rating(a,'мощь');
      var escape=ctx.dice(b.attrs.strength,6),hold=ctx.dice(str,6);
      ctx.roll('Попытка вырваться',escape);ctx.roll('Хватка тени',hold);
      if(escape.successes>hold.successes)a.arms--;
      else{var damage=ctx.dice(str+1,6);ctx.roll('Руки Бездны',damage);ctx.damage(b,ctx.soak(b,damage.successes,2),2);}
    }
  }
  M.arenaEffects={effects,choose,cast,setup,tick};
})(window.VTM_MODULES);
