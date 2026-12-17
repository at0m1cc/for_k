/* Реестр механик Дисциплин арены. Независим от UI и листа персонажа.
 * V20: Стремительность, Когти Зверя.
 * V5: явно выбираемые домашние адаптации отдельных сил (не официальные правила смешения).
 */
(function (M) {
  'use strict';
  var aliases = {
    'стремительность':['стремительность','прыть','celerity'],
    'метаморфозы':['метаморфозы','протеан','protean'],
    'мощь':['мощь','могущество','potence'],
    'стойкость':['стойкость','fortitude']
  };
  function rating(f, name) {
    var keys=aliases[name] || [name], rows=f.disciplines || [];
    return rows.reduce(function(max,row){
      return keys.indexOf(String(row.name).trim().toLowerCase())>=0 ? Math.max(max,Math.max(0,Math.min(10,Number(row.value)||0))) : max;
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
    if (f.blood < n || (!exception && f.spent+n > f.perTurn)) return false;
    f.blood-=n;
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
        log(f.name+': '+powers.find(function(p){return p.id===id;}).name+' (адаптация V5), −1 кровь.');
      }
    });
  }
  function turnCelerity(f, canAttack, log, maxExtra) {
    var rank=selected(f,'celerity')?rating(f,'стремительность'):0;
    var extra=canAttack && f.config.tactic==='aggressive' ? Math.min(rank,2,f.blood,maxExtra==null?2:maxExtra) : 0;
    if (extra && spend(f,extra,true)) log(f.name+': Стремительность, −'+extra+' крови, дополнительных действий: '+extra+'.');
    else extra=0;
    f.celerityBonus=rank-extra;
    f.extra=extra;
  }
  function activateClaws(f,log) {
    if (f.active.claws || !available(f,'claws') || !spend(f,1,false)) return false;
    f.active.claws=true;
    log(f.name+': Когти Зверя, −1 кровь; превращение занимает ход.');
    return true;
  }
  function attackProfile(f,weapon) {
    var result=Object.assign({},weapon);
    if (result.fixed) return result;
    if (f.active.prowess) {
      var p=rating(f,'мощь');
      result.bonus+=(result.skill==='brawl'?p:Math.ceil(p/2));
    }
    if (f.active.fist && result.skill==='brawl') result.type=3;
    return result;
  }
  function reduceDamage(f,amount,type) {
    if (amount>0 && type!==3 && f.active.toughness) return Math.max(1,amount-rating(f,'стойкость'));
    return amount;
  }
  function unsupported(f) {
    return (f.disciplines||[]).filter(function(row){
      if (!(Number(row.value)>0)) return false;
      var name=String(row.name).trim().toLowerCase();
      return !powers.some(function(p){return aliases[p.discipline].indexOf(name)>=0 && Number(row.value)>=p.min;});
    }).map(function(row){return row.name+' '+row.value;});
  }
  M.arenaDisciplines={powers,rating,available,selected,spend,sceneActivation,turnCelerity,activateClaws,attackProfile,reduceDamage,unsupported};
})(window.VTM_MODULES);
