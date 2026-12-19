/* Реестр механик Дисциплин арены. Независим от UI и листа персонажа.
 * V20: Стремительность, Когти Зверя.
 * V5: явно выбираемые домашние адаптации отдельных сил (не официальные правила смешения).
 */
(function (M) {
  'use strict';
  var Traits=M.arenaTraits;
  var aliases = {
    'стремительность':['стремительность','прыть','celerity'],
    'метаморфозы':['метаморфозы','протеан','protean'],
    'мощь':['мощь','могущество','potence'],
    'стойкость':['стойкость','fortitude'],
    'ясновидение':['ясновидение','ауспекс','auspex'],
    'сокрытие':['сокрытие','затемнение','obfuscate'],
    'доминирование':['доминирование','dominate'],
    'величие':['величие','присутствие','presence']
  };
  function rating(f, name) {
    name=String(name).toLowerCase();
    var keys=(aliases[name] || [name]).map(function(x){return x.toLowerCase();}), rows=f.disciplines || [];
    return rows.reduce(function(max,row){
      var name=String(row.name).trim().toLowerCase();
      return (keys.indexOf(name)>=0 || keys.some(function(k){return k.indexOf(': ')>=0&&(name===k.replace(': ','|')||name===k.split(': ')[1]);})) ? Math.max(max,Math.max(0,Math.min(Traits.cap(f),Number(row.value)||0))) : max;
    },0);
  }
  var powers = [
    {id:'celerity', name:'Стремительность', edition:'V20', discipline:'стремительность', min:1,
      description:'Базовый рейтинг даёт кубики Ловкости и инициативу. Часть можно обменять на дополнительные физические действия за кровь.'},
    {id:'claws', name:'Когти Зверя', edition:'V20', discipline:'метаморфозы', min:2,
      description:'1 кровь, превращение за ход. Сила +1, губительный урон.'},
    {id:'prowess', name:'Доблесть', edition:'V5 → V20', discipline:'мощь', min:2,
      description:'Домашняя адаптация: 1 кровь на сцену вместо испытания Крови; +рейтинг Мощи к пулу безоружного урона, +половина вверх оружию ближнего боя.'},
    {id:'fist', name:'Кулак Каина', edition:'V5 → V20', discipline:'мощь', min:5,
      description:'Домашняя адаптация: 1 кровь на сцену; атаки Дракой становятся губительными.'},
    {id:'toughness', name:'Прочность', edition:'V5 → V20', discipline:'стойкость', min:2,
      description:'Домашняя адаптация: 1 кровь на сцену; после поглощения вычти рейтинг Стойкости из лёгкого и тяжёлого урона, минимум 1 до деления лёгкого пополам.'}
  ];
  function available(f,id) {
    var power=powers.find(function(p){return p.id===id;});
    return !!power && rating(f,power.discipline)>=power.min;
  }
  function selected(f,id) { return Boolean(f.config && f.config.powers && f.config.powers[id]) && available(f,id); }
  function spend(f,n,exception) {
    var actual=Traits.cost(f,n);
    if ((n&&f.noBlood)||(n&&!Traits.canUseBlood(f)) || f.blood < actual || (!exception && f.spent+n > f.perTurn)) return false;
    f.blood-=actual;
    if (!exception) f.spent+=n;
    return true;
  }
  function sceneActivation(f,log) {
    ['toughness','prowess','fist'].forEach(function(id){
      if (!selected(f,id) || f.active[id]) return;
      var weapon=M.arenaWeapon(f.config.weapon);
      if ((id==='prowess' && weapon.fixed) || (id==='fist' && (weapon.skill!=='brawl'||weapon.type===3))) return;
      if (spend(f,1,false)) {
        f.active[id]=true;
        log(f.name+': '+powers.find(function(p){return p.id===id;}).name+' (адаптация V5), −'+Traits.cost(f,1)+' крови.');
      }
    });
  }
  function turnCelerity(f, canAttack, log, maxExtra) {
    var rank=selected(f,'celerity')?rating(f,'стремительность'):0;
    var extra=canAttack && f.config.tactic==='aggressive' ? Math.min(rank,f.config.celerityLimit==null?2:f.config.celerityLimit,Math.floor(f.blood/Traits.bloodMultiplier(f)),maxExtra==null?9:maxExtra) : 0;
    if (extra && spend(f,extra,true)) log(f.name+': Стремительность, −'+Traits.cost(f,extra)+' крови, дополнительных действий: '+extra+'.');
    else extra=0;
    f.celerityBonus=rank-extra;
    f.extra=extra;
  }
  function activateClaws(f,log) {
    if (f.active.claws || !available(f,'claws') || !spend(f,1,false)) return false;
    f.active.claws=true;
    log(f.name+': Когти Зверя, −'+Traits.cost(f,1)+' кровь; превращение занимает ход.');
    return true;
  }
  function attackProfile(f,weapon) {
    var result=Object.assign({},weapon);
    if (result.fixed) return result;
    if(f.active.baal)result.type=3;
    if (f.active.prowess) {
      var p=rating(f,'мощь');
      result.bonus+=(result.skill==='brawl'?p:Math.ceil(p/2));
    }
    if (result.skill==='brawl') {
      if(f.active.fist)result.type=3;
      if(f.active.wolf||f.active.wildBeast||f.active.cobra||f.active.apep){
        result.name=f.active.apep?'Укус тени Апепа':f.active.cobra?'Укус кобры':'Звериные когти';
        result.type=3;result.bonus=f.active.apep?2:1;
      }
      if(f.active.horrid)result.bonus+=1;
    }
    return result;
  }
  function reduceDamage(f,amount,type) {
    if (amount>0 && type!==3 && f.active.toughness) return Math.max(1,amount-rating(f,'стойкость'));
    return amount;
  }
  // Every wiki row has a stable catalogue entry. Automation is registered explicitly,
  // never inferred from prose; unimplemented abilities are not included in probability.
  var D=window.VTM_DATA, catalog=[];
  function addCatalog(d,rows,edition) {
    rows.forEach(function(r,i){
      catalog.push({id:'wiki-'+catalog.length, discipline:d.toLowerCase(), group:d,
        min:Number(r[3])||i+1, name:r[0], description:r[2]||r[1]||'', summary:r[1]||'', edition:edition, mode:'manual'});
    });
  }
  Object.keys(D.DISCIPLINE_LEVELS).forEach(function(k){addCatalog(k,D.DISCIPLINE_LEVELS[k],k==='Мощь'||k==='Стойкость'?'V5 → V20':'V20');});
  [['Тауматургия',D.THAUMATURGY_PATHS],['Некромантия',D.NECROMANCY_PATHS]].forEach(function(x){
    x[1].forEach(function(p){addCatalog(x[0]+': '+p.name,p.levels.map(function(r,i){return [r[0],r[1],r[2],i+1];}), 'V20');});
  });
  function match(group,dot,title){
    return catalog.find(function(p){return p.group===group&&p.min===dot&&(!title||p.name.indexOf(title)===0);});
  }
  function register(group,dot,title,id,mode,description,options) {
    var p=match(group,dot,title);
    if(!p)throw new Error('Arena power missing: '+group+' '+dot+' '+title);
    Object.assign(p,{id:id,mode:mode,arena:description},options||{});
    if(!powers.some(function(x){return x.id===id;}))powers.push(p);
    return p;
  }
  // Existing named powers retain their identifiers and selection semantics.
  register('Метаморфозы',2,'Когти','claws','weapon','Выбор атаки «Когти Зверя».');
  register('Мощь',2,'Доблесть','prowess','scene','Домашнее правило: 1 кровь на сцену; бонус к урону.');
  register('Мощь',5,'Кулак Каина','fist','scene','Домашнее правило: 1 кровь на сцену; губительный урон Драки.');
  register('Стойкость',2,'Прочность','toughness','scene','Домашнее правило: уменьшение урона после поглощения.');
  catalog.filter(function(p){return p.group==='Стремительность'&&p.name.indexOf('Стремительность —')===0;}).forEach(function(p){p.mode='base';p.arena='Базовые кубики Ловкости и дополнительные физические действия за кровь.';});
  register('Мощь',1,'Смертоносность','lethalBody','passive','V5-адаптация: Драка игнорирует броню по рейтингу Мощи.');
  register('Стойкость',1,'Непоколебимый разум','unswayable','passive','V5-адаптация: +Стойкость к броскам сопротивления ментальным силам.');
  register('Стойкость',1,'Устойчивость','resilience','passive','V5-адаптация: дополнительные клетки здоровья; обычные штрафы сдвигаются.');
  register('Стойкость',3,'Отрицание проклятия','defyBane','buff','1 кровь, Смекалка + Выживание; по успехам превращает губительные повреждения в тяжёлые.',{blood:1,roll:['wits','survival',6]});
  register('Стойкость',5,'Мраморная плоть','v5Marble','buff','2 крови; первый ненулевой физический урон за ход отменяется. Критические успехи V5 в V20 не моделируются.',{blood:2});
  register('Стойкость',5,'Доблесть из боли','painPower','buff','1 кровь; штрафы ран игнорируются, Сила увеличивается по числу ран (на арене максимум 10).',{blood:1});
  register('Стремительность',7,'Цветок смерти','deathFlower','buff','4 крови; рейтинг к атаке ближнего боя или урону дистанционного оружия.',{blood:4});
  register('Метаморфозы',4,'Облик Зверя','wolf','buff','1 кровь за ход, 3 хода превращения в волка; когти Сила +1, губительные. Для безоружной атаки.',{blood:1,turns:3,unarmed:true,form:true});
  register('Метаморфозы',6,'Мраморная плоть','marble','buff','3 крови; физический пул урона делится пополам.',{blood:3});
  register('Метаморфозы',9,'Внутреннее средоточие','innerFocus','buff','4 крови, затем 2 крови за ход; дополнительные физические действия, +3 кубика урона, урон после поглощения пополам.',{blood:4});
  register('Преображение',4,'Чудовищный облик','horrid','buff','2 крови; +3 ко всем физическим атрибутам, +1 к урону Драки.',{blood:2,form:true});
  register('Серпентис',2,'Язык аспида','aspTongue','weapon','Выбор атаки «Язык аспида», Сила губительных.');
  register('Серпентис',3,'Шкура гадюки','serpentSkin','buff','1 кровь и 1 Воля; поглощение со сложностью 5, против когтей и клыков — Выносливость.',{blood:1,will:1});
  register('Серпентис',4,'Облик кобры','cobra','buff','1 кровь; губительный укус. Яд и захваты вне модели.',{blood:1,unarmed:true,form:true});
  register('Серпентис',9,'Тень Апепа','apep','buff','1 Воля, 3 хода; +3 физическим атрибутам, физические атаки не действуют, укус Сила +2 губительных.',{will:1,turns:3,unarmed:true,form:true});
  register('Висцератика',4,'Доспех Терры','terra','passive','+1 кубик поглощения тяжёлого/губительного, +2 лёгкого, штрафы ран меньше на 1.');
  register('Валерен',4,'Броня гнева','valerenArmor','buff','1 кровь; Выносливость + Фехтование, 7. До 5 кубиков защиты от лёгкого/тяжёлого.',{blood:1,roll:['stamina','melee',7]});
  register('Валерен',5,'Месть Самиэля','samiel','attack','3 крови за физическую атаку ближнего боя: все кубики попадания успешны, уклонение невозможно.');
  register('Обеа',2,'Обезболивающее','anesthetic','buff','1 кровь, бросок Воли 6. Игнорирование штрафов ран на число ходов по успехам.',{blood:1,roll:['will',null,6],timed:true});
  register('Спиритус',5,'Дикий зверь','wildBeast','buff','2 крови; Сила +3, Ловкость/Выносливость +2, губительные когти.',{blood:2,unarmed:true,form:true});
  register('Затмение',4,'Чёрный метаморфоз','blackMet','buff','2 крови; Манипуляция + Смелость, 7. Дополнительная физическая атака и −2 к поглощению цели вблизи.',{blood:2,roll:['manipulation','courage',7],form:true});
  register('Затмение',6,'Внутренняя тьма','innerDark','buff','1 кровь, Воля 6; цель каждый ход проверяет Выносливость 6, иначе теряет кровь. Паника не моделируется.',{blood:1,roll:['will',null,6]});
  register('Доминирование',1,'Приказ','command','control','Приказ «Стой!»: Манипуляция + Запугивание против постоянной Воли. При успехе цель пропускает ближайшее действие. Не действует на более старшее поколение. На арене: зрительный контакт и понятный язык предполагаются, повтор через 2 хода.',{roll:['manipulation','intimidation','targetWill'],cooldown:2,mental:true,dominate:true});
  register('Доминирование',2,'Внушение','mesmerize','control','Адаптация дуэли: «Замри!»; Манипуляция + Лидерство против Воли; при 3+ успехах пропуск действия. Прямо опасные внушения исключены.',{roll:['manipulation','leadership','targetWill'],cooldown:3,mental:true,dominate:true});
  register('Доминирование',7,'Смирение плоти','blind','control','Адаптация: отключение зрения на число ходов по успехам; +2 к сложности физических атак.',{roll:['manipulation','medicine','currentWillPlus2'],cooldown:4,mental:true,dominate:true});
  register('Мистификация',5,'Волшебная загадка','riddle','control','Манипуляция + Оккультизм против Воли; цель застывает. Адаптация: пропуск одного действия, а не многочасовая остановка.',{roll:['manipulation','occult','targetWill'],cooldown:3,mental:true});
  register('Бардо',5,'Парадокс','paradox','control','1 Воля; Манипуляция + Оккультизм против Воли. Цель замирает до нападения; в дуэли пропуск действия.',{will:1,roll:['manipulation','occult','targetWill'],cooldown:3,mental:true});
  register('Серпентис',1,'Глаза змеи','snakeEyes','control','Зрительный контакт: жертва сопротивляется Волей, 9. При неудаче пропускает ближайшее действие; при атаке эффект снимается.',{cooldown:3,mental:true});
  register('Анимализм',9,'Освобождение','releaseBeast','spell','3 крови; Манипуляция + Запугивание, 4 + Самоконтроль цели. Губительный урон по успехам с поглощением.',{blood:3,roll:['manipulation','intimidation','selfControlPlus4'],damage:3,mental:true});
  register('Мельпомения',6,'Пронзительное','crescendo','spell','1 кровь; Манипуляция + Исполнение против Выносливости; неотвратимый губительный урон по успехам.',{blood:1,roll:['manipulation','performance','targetStamina'],damage:3,unsoakable:true});
  register('Ясновидение',8,'Психический удар','psychic','spell','3 крови и 1 Воля, встречный бросок против Воли. Потеря Воли и повреждения по таблице силы.',{blood:3,will:1,roll:['manipulation','intimidation',6],mental:true});
  register('Фантасмагория',5,'Кошмар наяву','horribleReality','spell','2 Воли; Манипуляция + Хитрость против Восприятия + Самоконтроля. Неотвратимый иллюзорный тяжёлый урон; не убивает.',{will:2,roll:['manipulation','subterfuge','perceptionControl'],damage:2,unsoakable:true,illusion:true,mental:true});
  register('Демонион',3,'Всесожжение','hellfire','spell','1 кровь; Ловкость + Оккультизм, 6, цель может уклониться. 1 губительное; паника от огня не моделируется.',{blood:1,roll:['dexterity','occult',6],damage:3,fixedDamage:1,dodge:true});
  register('Танатозис',2,'Гниение','rot','spell','1 кровь; касание, Ловкость + Медицина против Выносливости. 1 тяжёлое при успехе.',{blood:1,roll:['dexterity','medicine','targetStamina'],damage:2,fixedDamage:1,melee:true,unsoakable:true});
  register('Упокоение',5,'Вкус смерти','acid','spell','1 кровь; Выносливость + Атлетика 6, уклонение. За 1 кровь 2 кубика губительного урона; дальность 3 м за Силу + Мощь (стр. 242).',{blood:1,roll:['stamina','athletics',6],damage:3,dodge:true,acid:true});
  register('Упокоение',3,'Зов Дагона','dagon','spell','1 Воля; вблизи (предполагается касание), встречная Выносливость против Выносливости. Тяжёлый урон по чистым успехам.',{will:1,roll:['stamina',null,'targetWill'],damage:2,melee:true});
  register('Тауматургия: Путь Крови',4,'','bloodTheft','spell','1 кровь, Воля 7; каждый успех похищает один пункт крови в пределах 15 м.',{blood:1,roll:['will',null,7]});
  register('Тауматургия: Путь Крови',5,'','bloodBoil','spell','1 кровь, Воля 8; касание. Каждый успех сжигает кровь и причиняет губительное повреждение.',{blood:1,roll:['will',null,8],damage:3,melee:true});
  for(var fireDot=1;fireDot<=5;fireDot++)register('Тауматургия: Игра с огнём',fireDot,'','fire'+fireDot,'spell','1 кровь, Воля '+(fireDot+3)+'. При 5 успехах огонь возникает точно на цели; в иных случаях воздействие вне расчёта. Разовый урон '+(fireDot<3?1:fireDot<5?2:3)+' губительных, без распространения огня.',{blood:1,roll:['will',null,fireDot+3],damage:3,fixedDamage:fireDot<3?1:fireDot<5?2:3,need:5,unsoakable:true,magicFire:true});
  register('Сокрытие',2,'Незримое присутствие','unseen','buff','Попытка скрыться для первой неожиданной атаки. Смекалка + Скрытность, 6; Ясновидение может раскрыть. В дуэли атака из успешного Сокрытия исключает уклонение, затем снимает эффект.',{roll:['wits','stealth',6],once:true});
  register('Сокрытие',4,'Исчезновение','vanish','buff','Обаяние + Скрытность против Смекалки + Шестого чувства; при 4 успехах полное исчезновение. Одна неожиданная атака, затем раскрытие.',{roll:['charisma','stealth','awarenessWits'],need:4,once:true});
  register('Тауматургия: Мановение Мысли',4,'','telekinesis4','spell','1 кровь, Воля 7; затем бросок Ловкость + Атлетика. Предполагается доступный предмет: пул Сила = рейтинг пути, +успехи попадания сверх первого, тяжёлый урон (упрощено).',{blood:1,roll:['will',null,7],damage:2,telekinetic:true});
  register('Тауматургия: Мановение Мысли',5,'','telekinesis5','spell','1 кровь, Воля 8; метание предмета по правилам 4-й точки. Более тяжёлый предмет доступен, но дополнительного произвольного урона нет.',{blood:1,roll:['will',null,8],damage:2,telekinetic:true});
  register('Тауматургия: Путь Марса',1,'','warCry','buff','1 кровь, Воля 4. +1 Смелость, +1 эффективная Воля против враждебных Дисциплин.',{blood:1,roll:['will',null,4]});
  register('Тауматургия: Путь Марса',2,'','trueStrike','buff','1 кровь, Воля 5. Одна атака полной рукой или оружием автоматически получает 1 успех; цель может уклониться.',{blood:1,roll:['will',null,5],once:true});
  register('Тауматургия: Путь Марса',3,'','windDance','buff','1 кровь, Воля 6. До конца сцены распределённый пул уклонения можно использовать повторно.',{blood:1,roll:['will',null,6]});
  register('Некромантия: Путь Мертвеца',2,'','graveCold','buff','1 Воля; игнорирование штрафов ран до конца сцены, +1 сопротивление разуму, −1 собственные ментальные пулы.',{will:1});
  register('Некромантия: Путь Мертвеца',3,'','lifeCurse','control','1 Воля, Интеллект + Медицина 8. +2 к сложности цели; она может потратить 1 Волю и снять эффект на сцену.',{will:1,roll:['intelligence','medicine',8],once:true});
  register('Некромантия: Путь Тлена',2,'','rigor','control','1 Воля, Интеллект + Медицина 7. Паралич на число успехов; проверка Воли 7 (2 успеха) позволяет действовать на один ход.',{will:1,roll:['intelligence','medicine',7],cooldown:3});
  register('Некромантия: Путь Тлена',3,'','wither','spell','1 Воля, касание через Ловкость + Драка; 2 губительных с поглощением. При повреждении −1 Сила (адаптация поражения руки).',{will:1,roll:['dexterity','brawl',6],damage:3,fixedDamage:2,melee:true,dodge:true});
  register('Некромантия: Путь Тлена',4,'','corpsePlague','control','1 Воля; Интеллект + Медицина 6 против Выносливости цели со сложностью Воли мага. При победе Сила и Смекалка пополам, Ловкость −1.',{will:1,roll:['intelligence','medicine',6],once:true});
  register('Некромантия: Путь Тлена',5,'','fleshDecay','spell','2 крови, 1 Воля; вблизи, Воля против 3 + Выносливость цели. Губительный урон по успехам.',{blood:2,will:1,roll:['will',null,'staminaPlus3'],damage:3,melee:true});
  register('Бардо',2,'Отвращающий знак','thothSign','passive','Рефлекторно: 1 кровь, Ловкость + Оккультизм 7, каждый успех отменяет успех мистической атаки.');
  register('Темпорис',5,'Дар Клото','clotho','buff','3 крови, Интеллект + Оккультизм 7. Дополнительные физические действия по успехам на половину рейтинга ходов (округление вверх); ментальные дополнительные действия вне модели.',{blood:3,roll:['intelligence','occult',7],once:true});
  register('Преображение',3,'Искусство костей','boneCraft','spell','1 кровь, касание, Сила + Медицина 7: тяжёлый урон по успехам; в арене применяется к уже находящейся в ближнем бою цели.',{blood:1,roll:['strength','medicine',7],damage:2,melee:true});
  register('Серпентис',5,'Сердце тьмы','heartless','passive','Сердце извлечено заранее. В текущей арене кол не прицеливается в сердце, поэтому влияния на расчёт не имеет.',{mode:'manual'});
  register('Упокоение',4,'Ласка Ваала','baal','buff','1 кровь на дозу яда; следующий попавший удар клинком или когтями становится губительным. Доза расходуется только при попадании.',{blood:1,blade:true});
  register('Анимализм',7,'Подчинение Зверя','controlledFrenzy','buff','Воля 7; управляемая ярость, игнорирование штрафов ран. В дуэли только этот эффект ярости, без её выхода и сюжетных последствий.',{roll:['will',null,7],once:true});
  register('Серпентис',7,'Божественный облик','divineForm','buff','3 крови; +2 Сила и Выносливость, +1 Обаяние и Манипуляция, +2 постоянная Воля (до 10).',{blood:3,form:true});
  register('Тауматургия: Путь Марса',4,'','braveHeart','buff','1 кровь, Воля 7; +1 физическим атрибутам до предела поколения.',{blood:1,roll:['will',null,7],once:true});
  register('Затмение',2,'Покрывало ночи','shroud','buff','Манипуляция + Оккультизм 7, создаёт тьму вокруг противника. Арена: +2 к сложности его физических атак и −2 кубика поглощения, пока оба в ближнем бою.',{roll:['manipulation','occult',7],once:true});
  register('Мощь',5,'Землетрясение','earthshock','control','V5-адаптация: 2 крови, действие; в ближнем бою сбивает цель с ног, она пропускает ближайшее действие. Один раз за сцену.',{blood:2,melee:true,once:true});
  function unsupported(f) {
    return (f.disciplines||[]).filter(function(row){return Number(row.value)>0&&!catalog.some(function(p){return rating({disciplines:[row]},p.discipline)>0;});}).map(function(row){return row.name+' '+row.value;});
  }
  function entries(f) {return catalog.filter(function(p){return rating(f,p.discipline)>=p.min;});}
  function gen(f){return parseInt(f.generation,10)||13;}
  function value(f,key){return key==='will'?f.willpower:Number((f.attrs||{})[key]||(f.abil||{})[key]||(f.virtues||{})[key]||0);}
  function mentalBonus(f){return (f.ward||0)+ (selected(f,'unswayable')?rating(f,'стойкость'):0)+(f.active.graveCold?1:0);}
  function difficulty(key,b){
    if(typeof key==='number')return key;
    return ({targetWill:b.willpower+(b.active.warCry?1:0),awarenessWits:value(b,'wits')+value(b,'awareness'),staminaPlus3:3+value(b,'stamina'),currentWillPlus2:b.will+2,selfControlPlus4:4+value(b,'selfControl'),targetStamina:value(b,'stamina'),perceptionControl:value(b,'perception')+value(b,'selfControl')})[key]||6;
  }
  function rollPower(p,a,b,ctx){
    if(!p.roll)return {successes:1,botch:false};
    if(p.dominate&&Traits.has(b,'Слабоволие')){ctx.log('Слабоволие: Доминирование успешно автоматически.');return {successes:Math.max(3,1),botch:false};}
    var diff=difficulty(p.roll[2],b)+Traits.powerDiff(a,b,p);
    if(diff>10)return {successes:0,botch:false};
    var n=value(a,p.roll[0])+value(a,p.roll[1])-ctx.penalty(a)-(a.debuff||0)-(a.nightmarePenalty||0);
    if(p.mental)n-=mentalBonus(b)+(a.active.graveCold?1:0);
    var r=ctx.dice(Math.max(0,n),Math.max(2,Math.min(10,diff+(a.lifeCursed?2:0))));ctx.roll('Активация '+p.name,r);return r;
  }
  function pay(a,p,ctx){
    if(a.will<(p.will||0)||!spend(a,p.blood||0,false))return false;
    a.will-=p.will||0;
    ctx.log(a.name+': '+p.name+' (−'+(Traits.cost(a,p.blood||0))+' крови, −'+(p.will||0)+' Воли).');
    return true;
  }
  function canPay(a,p){return a.will>=(p.will||0)&&a.blood>=Traits.cost(a,p.blood||0)&&a.spent+(p.blood||0)<=a.perTurn;}
  function chooseAction(fight,a,b) {
    var w=M.arenaWeapon(a.config.weapon);
    var options=powers.filter(function(p){
      if(!['buff','control','spell'].includes(p.mode)||!a.config.powers[p.id]||!Traits.canPower(a,b,p)||a.noBlood&&p.blood||p.once&&a.used[p.id]||!selected(a,p.id)||!canPay(a,p)||(a.cooldowns[p.id]||0)>=fight.round)return false;
      if(p.blade && !(w.id==='claws'||['knife','sword','axe','stake'].includes(w.id)))return false;
      if(p.acid&&fight.distance>3*(value(a,'strength')+rating(a,'мощь')))return false;
      if(p.melee&&fight.distance>2||p.unarmed&&w.skill!=='brawl'||p.dominate&&gen(a)>gen(b))return false;
      if(p.form&&a.form&&a.form!==p.id)return false;
      if(p.mode==='buff')return !a.active[p.id];
      if(p.mode==='control' && (b.skipUntil>=fight.round||p.id==='blind'&&b.blindUntil>=fight.round))return false;
      if(p.id==='bloodTheft'&&(!b.blood||a.blood>=a.bloodMax))return false;
      if(p.illusion&&b.health.length>=b.maxHealth-1)return false;
      return true;
    });
    options.sort(function(x,y){return (x.mode==='buff'?3:x.mode==='control'?2:1)-(y.mode==='buff'?3:y.mode==='control'?2:1)||x.min-y.min;});
    return options[options.length-1]||null;
  }
  function buff(a,p,r,ctx){
    a.active[p.id]=true;
    if(p.form)a.form=p.id;
    function boost(s,d,t){a.attrs.strength+=s;a.attrs.dexterity+=d;a.attrs.stamina+=t;}
    if(p.id==='horrid'||p.id==='apep')boost(3,3,3);
    if(p.id==='divineForm'){boost(2,0,2);a.attrs.charisma++;a.attrs.manipulation++;a.attrs.appearance=1;a.willpower=Math.min(10,a.willpower+2);}
    if(p.id==='braveHeart'){var cap=Math.max(5,13-gen(a));['strength','dexterity','stamina'].forEach(function(k){a.attrs[k]=Math.max(a.attrs[k],Math.min(cap,a.attrs[k]+1));});}
    if(p.id==='wildBeast')boost(3,2,2);
    if(p.id==='valerenArmor')a.magicArmor=Math.min(5,r.successes);
    if(p.id==='defyBane')a.baneCharges=r.successes;
    if(p.timed)a.expirations[p.id]=ctx.round+r.successes;
    if(p.id==='innerFocus')a.focusRound=ctx.round;
    if(p.id==='clotho'){a.clothoExtra=r.successes;a.expirations.clotho=ctx.round+1+Math.ceil(rating(a,'темпорис')/2);}
    if(p.id==='warCry')a.virtues.courage=(a.virtues.courage||0)+1;
    ctx.log(a.name+': эффект '+p.name+' активен.');
  }
  function executePower(a,b,p,ctx){
    if(!pay(a,p,ctx))return;
    if(p.turns>1){
      a.pending={power:p,left:p.turns-1};ctx.log(a.name+': превращение, осталось '+a.pending.left+' ходов.');return;
    }
    var r=rollPower(p,a,b,ctx);
    if(p.once)a.used[p.id]=true;
    if((p.mode==='control'||p.mode==='spell')&&selected(b,'thothSign')&&spend(b,1,false)){
      var sign=ctx.dice(value(b,'dexterity')+value(b,'occult'),7);ctx.roll('Отвращающий знак Тота',sign);r.successes=Math.max(0,r.successes-sign.successes);
    }
    if(p.id==='snakeEyes'){
      var resist=ctx.dice(b.willpower+mentalBonus(b),9);ctx.roll('Сопротивление взгляду',resist);r.successes=resist.successes?0:1;
    }
    a.cooldowns[p.id]=ctx.round+(p.cooldown||0);
    if(r.successes<(p.need||(p.id==='mesmerize'?3:1))){
      ctx.log(p.name+': эффект не сработал.');
      if(r.botch&&p.id==='blackMet')ctx.damage(a,2,3);
      if(r.botch&&p.id==='releaseBeast')ctx.damage(a,ctx.soak(a,r.results.filter(function(n){return n===1;}).length,2),2);
      return;
    }
    if(p.mode==='buff'){
      if(p.id==='unseen'||p.id==='vanish'){
        var au=rating(b,'ясновидение'),ob=rating(a,'сокрытие');
        if(au>ob){ctx.log(b.name+': Ясновидение раскрывает Сокрытие.');return;}
        if(au&&au===ob){
          var detect=ctx.dice(value(b,'perception')+value(b,'awareness'),7);ctx.roll('Ясновидение',detect);
          if(detect.successes>=r.successes){ctx.log('Сокрытие раскрыто.');return;}
        }
        a.hidden=true;
      }
      buff(a,p,r,ctx);return;
    }
    if(p.mode==='control'){
      if(p.id==='earthshock'&&b.anchor){ctx.log('Упорство земли удерживает цель на ногах.');return;}
      if(p.id==='rigor'){
        b.rigorUntil=ctx.round+r.successes-(b.acted?0:1);b.extra=0;ctx.log(b.name+': трупное окоченение ('+r.successes+' хода).');return;
      }
      if(p.id==='lifeCurse'){if(b.will){b.will--;ctx.log(b.name+': тратит 1 Волю, игнорируя Проклятие жизни.');}else {b.lifeCursed=true;ctx.log(b.name+': +2 к сложности до конца боя.');}return;}
      if(p.id==='corpsePlague'){var resist=ctx.dice(value(b,'stamina'),Math.max(2,a.willpower));ctx.roll('Сопротивление мору',resist);if(r.successes>resist.successes){b.attrs.strength=Math.floor(b.attrs.strength/2);b.attrs.wits=Math.floor(b.attrs.wits/2);b.attrs.dexterity=Math.max(0,b.attrs.dexterity-1);ctx.log(b.name+': поражён мертвецким мором.');}return;}
      if(p.id==='blind'){b.blindUntil=ctx.round+r.successes;ctx.log(b.name+': ослепление на '+r.successes+' ходов.');}
      else{b.skipUntil=ctx.round+(b.acted?1:0);b.extra=0;ctx.log(b.name+': пропускает ближайшее действие — '+p.name+'.');}
      return;
    }
    var n=r.successes;
    if(p.telekinetic){
      var hit=ctx.dice(value(a,'dexterity')+value(a,'athletics'),6);ctx.roll('Метание телекинезом',hit);n=hit.successes;
      if(b.plan&&b.plan.defense){var d=ctx.dice(b.plan.defense,6);ctx.roll('Уклонение',d);b.plan.defense=0;n=Math.max(0,n-d.successes);}
      if(!n)return;
      var dmg=ctx.dice(rating(a,p.discipline)+n-1,6);ctx.roll('Урон предмета',dmg);
      var amount=ctx.soak(b,dmg.successes,2);ctx.damage(b,amount,2);return;
    }
    if(p.dodge&&b.plan&&b.plan.defense){var d=ctx.dice(b.plan.defense,6);ctx.roll('Уклонение',d);b.plan.defense=0;n=Math.max(0,n-d.successes);if(!n)return;}
    if(p.id==='dagon'||p.id==='psychic'){
      var resist=ctx.dice((p.id==='dagon'?value(b,'stamina'):b.willpower+mentalBonus(b)),p.id==='dagon'?Math.max(2,Math.min(10,a.willpower)):6);
      ctx.roll('Сопротивление',resist);n=Math.max(0,n-resist.successes);if(!n)return;
    }
    if(p.id==='psychic'){
      var loss=[0,1,3,6,99,99][Math.min(n,5)];b.will=Math.max(0,b.will-loss);
      if(n>=5){var life=ctx.dice(b.willpower,7);ctx.roll('Защита от психического удара',life);if(!life.successes){b.status='dead';return;}}
      if(n>=4){b.willpower=Math.floor(b.willpower/2);ctx.damage(b,3,2);}
      else if(n===3&&!b.will)ctx.damage(b,3,1);
      ctx.log(b.name+': Воля '+b.will+'.');return;
    }
    if(p.id==='bloodTheft'||p.id==='bloodBoil'){
      n=Math.min(n,b.blood);b.blood-=n;
      if(p.id==='bloodTheft'){a.blood=Math.min(a.bloodMax,a.blood+n);ctx.log('Похищено крови: '+n+'.');return;}
      ctx.log('Сожжено крови: '+n+'.');
    }
    var amount=p.fixedDamage||n;
    if(p.acid){var dmg=ctx.dice(2,6);ctx.roll('Кислота',dmg);amount=dmg.successes;}
    if(!p.unsoakable)amount=ctx.soak(b,amount,p.damage);
    if(p.illusion)amount=Math.min(amount,b.maxHealth-1-b.health.length);
    ctx.damage(b,amount,p.damage);
    if(p.id==='wither'&&amount)b.attrs.strength=Math.max(0,b.attrs.strength-1);
  }
  function upkeep(a,b,ctx){
    Object.keys(a.expirations).forEach(function(id){if(ctx.round>=a.expirations[id]){delete a.active[id];delete a.expirations[id];}});
    if(a.active.innerFocus&&ctx.round>a.focusRound&&!spend(a,2,false)){delete a.active.innerFocus;ctx.log(a.name+': Внутреннее средоточие прекратилось.');}
    if(a.active.innerDark&&b.blood){var r=ctx.dice(value(b,'stamina'),6);ctx.roll('Сопротивление внутренней тьме',r);if(!r.successes){b.blood--;ctx.log(b.name+': тьма поглощает 1 кровь.');}}
  }
  function continuing(a,ctx){
    if(!a.pending)return false;
    var p=a.pending.power;
    if(p.id==='wolf'&&!pay(a,p,ctx)){a.pending=null;return false;}
    a.pending.left--;
    if(a.pending.left<=0){a.pending=null;buff(a,p,{successes:1},ctx);}
    else ctx.log(a.name+': превращение, осталось '+a.pending.left+' ходов.');
    return true;
  }
  function armorBonus(f,type){return (selected(f,'terra')?(type===1?2:1):0)+(type!==3?(f.magicArmor||0):0);}
  function woundPenalty(f,n){return f.active.painPower||f.active.anesthetic||f.active.graveCold||f.active.controlledFrenzy?0:Math.max(0,n-(selected(f,'terra')?1:0));}
  function physicalSoak(f,w){return w.type!==3||f.active.serpentSkin&&w.skill==='brawl'?value(f,'stamina'):0;}
  function physicalPool(a,b,w,n){if(b.active.marble)n=Math.floor(n/2);if(a.active.innerFocus)n+=3;if(a.active.deathFlower&&w.fixed)n+=rating(a,'стремительность');if(a.active.painPower&&!w.fixed)n+=Math.min(a.health.length,Math.max(0,10-value(a,'strength')));return Math.max(0,n);}
  function physicalAttackBonus(a,w){return a.active.deathFlower&&!w.fixed?rating(a,'стремительность'):0;}
  function finalPhysical(f,n,round){
    if(n&&f.active.v5Marble&&f.marbleRound!==round){f.marbleRound=round;return 0;}
    return f.active.innerFocus?Math.floor(n/2):n;
  }
  function setup(f){f.maxHealth=7+(selected(f,'resilience')?rating(f,'стойкость'):0);}
  M.arenaDisciplines={powers,catalog,entries,rating,available,selected,spend,sceneActivation,turnCelerity,activateClaws,attackProfile,reduceDamage,unsupported,chooseAction,executePower,upkeep,continuing,armorBonus,woundPenalty,physicalSoak,physicalPool,physicalAttackBonus,finalPhysical,setup,mentalBonus};
})(window.VTM_MODULES);
