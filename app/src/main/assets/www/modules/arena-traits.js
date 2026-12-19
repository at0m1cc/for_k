/* V20 appendix, pp. 516–535. Effects relevant to a two-vampire duel.
 * No automatic invented combat bonuses for social, narrative or setting-dependent traits.
 */
(function(M){
  'use strict';
  var descriptions={
    'Гигант':'+1 уровень здоровья «Помят».',
    'Медленное заживление':'2 крови за обычное повреждение вместо 1.',
    'Незаживающая рана':'При старте новой ночи 4 тяжёлых повреждения (тип — допущение арены); в режиме текущего состояния не добавляются.',
    'Кровоточащая рана':'2 пункта: ночной расход вне дуэли; 4 пункта: также незаживающая рана.',
    'Одноглазый':'+1 к сложности стрельбы.',
    'Плохое зрение':'+2 к сложности зрительной атаки; вариант за 1 очко снимается очками/линзами.',
    'Слепота':'+2 к сложности физических проверок Ловкости; обычный зрительный контакт для Доминирования недоступен.',
    'Светящиеся глаза':'+1 к сложности зрительной атаки.',
    'Немота':'Не может произносить Приказ или Внушение.',
    'Глухота':'Не слышит словесные приказы и силы, требующие слышимости.',
    'Железная воля':'+3 к сложности ментальных сил до 5-й точки; на 6–7 точках сопротивление за Волю, +2/+1.',
    'Чарующий голос':'−2 к сложности словесного подчинения.',
    'Сопротивляемость чарам':'+2 к сложности колдовства, направленного против персонажа; чародейские пути самого персонажа отключены.',
    'Слабоволие':'Доминирование автоматически срабатывает при допустимом поколении и контакте.',
    'Слабая кровь':'Двойной расход крови.',
    'Четырнадцатое поколение':'При запасе ниже 3 нельзя активировать силы или лечиться; максимум 4 точки.',
    'Пятнадцатое поколение':'При запасе ниже 5 нельзя активировать силы или лечиться; двойной расход крови; максимум 3 точки.',
    'Хромота':'Подход к противнику занимает 4 действия вместо 1 (масштаб арены).',
    'Коротышка':'Подход к противнику занимает 2 действия вместо 1 (масштаб арены).',
    'Ребёнок':'Базовые Сила и Выносливость максимум 2.',
    'Уязвимость к серебру':'Серебряное клинковое оружие наносит губительный урон.',
    'Счастливчик':'До 3 перебросов неудачных атак за бой (один бой считается историей).',
    'Мягкосердечность':'Перед действием, причиняющим вред, проверка Воли 8.',
    'Кошмары':'При старте новой ночи Воля 7; неудача: −1 кубик проверок до конца боя.'
  };
  function level(f,name){
    var all=(f.merits||[]).concat(f.flaws||[]);
    return all.reduce(function(max,x){return String(x.name).trim()===name?Math.max(max,Number(x.value)||1):max;},0);
  }
  function has(f,name){return level(f,name)>0;}
  function cap(f){return has(f,'Пятнадцатое поколение')?3:has(f,'Четырнадцатое поколение')?4:10;}
  function bloodMultiplier(f){return has(f,'Слабая кровь')||has(f,'Пятнадцатое поколение')?2:1;}
  function canUseBlood(f){return f.blood>=(has(f,'Пятнадцатое поколение')?5:has(f,'Четырнадцатое поколение')?3:0);}
  function cost(f,n){return n*bloodMultiplier(f);}
  function healCost(f){return has(f,'Медленное заживление')?2:1;}
  function initialize(f,full){
    if(has(f,'Гигант')&&!has(f,'Коротышка'))f.maxHealth++;
    if(has(f,'Ребёнок')){f.attrs.strength=Math.min(2,f.attrs.strength);f.attrs.stamina=Math.min(2,f.attrs.stamina);}
    if(full&&(has(f,'Незаживающая рана')||level(f,'Кровоточащая рана')>=4))f.health=[2,2,2,2];
    f.luck=has(f,'Счастливчик')?3:0;
    f.closeRemaining=has(f,'Хромота')?4:has(f,'Коротышка')?2:1;
    f.nightmareCheck=full&&has(f,'Кошмары');
  }
  function physicalDiff(f,w){
    var sight=has(f,'Слепота')?2:(level(f,'Плохое зрение')>=3||has(f,'Плохое зрение')&&!f.config.correctedVision?2:0);
    if(w.fixed&&has(f,'Одноглазый'))sight++;
    if(has(f,'Светящиеся глаза'))sight++;
    return sight;
  }
  function magic(p){return /^(тауматургия|некромантия|чародейство)/.test(p.discipline);}
  function canPower(a,b,p){
    if(a.muted&&['command','mesmerize','paradox','riddle','crescendo'].includes(p.id))return false;
    if(has(a,'Сопротивляемость чарам')&&magic(p))return false;
    if(p.dominate&&!a.touch&&(has(a,'Слепота')||has(b,'Слепота')))return false;
    if(['command','mesmerize','paradox','riddle','crescendo'].includes(p.id)&&(has(a,'Немота')||has(b,'Глухота')))return false;
    if(p.blood&&!canUseBlood(a))return false;
    return true;
  }
  function powerDiff(a,b,p){
    var d=0;
    if(p.mental&&has(b,'Железная воля')){
      if(p.min<=5)d+=3;else if(p.min<=7&&b.will>0){b.will--;d+=8-p.min;}
    }
    if(magic(p)&&has(b,'Сопротивляемость чарам'))d+=2;
    if(['command','mesmerize'].includes(p.id)&&has(a,'Чарующий голос'))d-=2;
    if(p.roll&&p.roll[0]==='dexterity'&&has(a,'Слепота'))d+=2;
    return d;
  }
  function traitList(f){
    return (f.merits||[]).concat(f.flaws||[]).filter(function(x){return x.name;}).map(function(x){
      return {name:x.name,value:x.value,description:descriptions[x.name]||'Контекстное/сюжетное свойство: автоматического эффекта в этой дуэли нет.',automated:!!descriptions[x.name]};
    });
  }
  M.arenaTraits={level,has,cap,bloodMultiplier,canUseBlood,cost,healCost,initialize,physicalDiff,magic,canPower,powerDiff,traitList};
})(window.VTM_MODULES);
