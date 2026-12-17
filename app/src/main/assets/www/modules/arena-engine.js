/* Чистый боевой движок арены: состояние боя — отдельная копия, никакого доступа к DOM/хранилищу. */
(function (M) {
  'use strict';
  var Disc=M.arenaDisciplines;
  var MAX_ROUNDS=60;
  var TYPES=['','лёгкие','тяжёлые','губительные'];
  var PENALTIES=[0,0,1,1,2,2,5,0];
  function int(n,min,max,defaultValue) {
    n=Number(n); return Number.isFinite(n)?Math.max(min,Math.min(max,Math.floor(n))):defaultValue;
  }
  function dice(n,difficulty,rng) {
    var results=[], raw=0,ones=0;
    for (var i=0;i<int(n,0,100,0);i++) {
      var v=1+Math.floor(Math.max(0,Math.min(0.999999999,rng()))*10);
      results.push(v); if(v===1) ones++; else if(v>=difficulty) raw++;
    }
    return {results, successes:Math.max(0,raw-ones), botch:raw===0&&ones>0,difficulty};
  }
  function cloneFighter(c,config,full) {
    var w=M.arenaWeapon(config.weapon);
    var health=full?[]:(c.health||[]).filter(function(v){return v>=1&&v<=3;}).sort(function(a,b){return b-a;}).slice(0,7);
    var armor=int(config.armor,0,5,0);
    var f={
      id:c.id,name:(c.profile||{}).name||'Без имени',clan:(c.profile||{}).clan||'',generation:(c.profile||{}).generation||'13-е', image:c.image||null,
      attrs:Object.assign({},c.attrs),abil:Object.assign({},c.abil),disciplines:(c.disciplines||[]).map(function(x){return {name:x.name,value:x.value};}),
      bloodMax:int(c.bloodMax,0,50,10),blood:0,perTurn:int(c.perTurn,1,10,1),
      willpower:int(c.willpower,0,10,0),will:full?int(c.willpower,0,10,0):int(c.willpowerTemp,0,10,0),
      health:health,status:health.length===7?(health.every(function(v){return v===3;})?'dead':'incapacitated'):'active',
      config:{weapon:w.id,armor:armor,tactic:config.tactic==='aggressive'?'aggressive':'balanced',powers:Object.assign({},config.powers)},
      armor:armor,armorPenalty:M.arenaArmor[armor].penalty,active:{},spent:0,extra:0,celerityBonus:0,
      ammo:w.ammo||0,reloadRemaining:0,shots:0,stunned:0,plan:null
    };
    f.blood=full?f.bloodMax:int(c.blood,0,f.bloodMax,0);
    if(w.requires && !Disc.available(f,w.requires)) {f.config.weapon='fist';f.ammo=0;}
    return f;
  }
  function create(c1,c2,configs,settings,rng) {
    if(!c1||!c2||c1.id===c2.id) throw new Error('Выбери двух разных персонажей.');
    settings=settings||{};
    var fight={fighters:[cloneFighter(c1,configs[0],settings.full!==false),cloneFighter(c2,configs[1],settings.full!==false)],
      round:0,finished:false,winner:null,reason:'',distance:settings.distance==='ranged'?10:1,history:[],rng:rng||Math.random,quiet:!!settings.quiet};
    finishIfNeeded(fight); return fight;
  }
  function penalty(f) { return PENALTIES[f.health.length]||0; }
  function healthText(f) {
    return ({dead:'Окончательная смерть',torpor:'Торпор',incapacitated:'При смерти'})[f.status] || ['Невредим','Помят','Легко ранен','Ранен','Серьёзно ранен','Тяжело ранен','Едва жив'][f.health.length];
  }
  function applyDamage(f,amount,type) {
    for(var i=0;i<amount;i++){
      if(f.status==='dead') break;
      if(f.health.length>=7) { f.status=type===3?'dead':'torpor'; continue; }
      f.health.push(type); f.health.sort(function(a,b){return b-a;});
      if(f.health.length===7) f.status=type===3?'dead':'incapacitated';
    }
    return f.status;
  }
  function heal(f,n) {
    var healed=0;
    while(healed<n && f.health.length && f.health[f.health.length-1]!==3 && Disc.spend(f,1,false)) {
      f.health.pop(); healed++;
    }
    if(f.status==='incapacitated' && f.health.length<7) f.status='active';
    return healed;
  }
  function finishIfNeeded(fight) {
    var a=fight.fighters[0].status==='active',b=fight.fighters[1].status==='active';
    if(!a||!b || fight.round>=MAX_ROUNDS){
      fight.finished=true; fight.winner=a===b?null:(a?0:1);
      fight.reason=(!a||!b)?(a===b?'Оба выбыли':'Противник потерял боеспособность'):'Лимит '+MAX_ROUNDS+' ходов';
    }
  }
  function turnPlan(fight,f,log) {
    f.spent=0;f.shots=0;f.extra=0;f.plan=null;
    var weapon=M.arenaWeapon(f.config.weapon);
    if(f.stunned>0){f.stunned--;Disc.turnCelerity(f,false,log);f.plan={kind:'stunned',defense:0};return;}
    // Activations are elective; healing takes an entire action in this first version.
    var healable=f.health.filter(function(x){return x!==3;}).length;
    if(healable && f.blood>0 && ((f.config.tactic==='balanced'&&f.health.length>=3)||f.health.length>=5)){
      Disc.turnCelerity(f,false,log); f.plan={kind:'heal',defense:0};return;
    }
    if(weapon.requires && !f.active.claws) {
      if(Disc.activateClaws(f,log)){Disc.turnCelerity(f,false,log);f.plan={kind:'transform',defense:0};return;}
      weapon=M.arenaWeapon('fist');
    }
    Disc.sceneActivation(f,log);
    if(weapon.fixed && f.ammo<=0){
      Disc.turnCelerity(f,false,log);f.plan={kind:'reload',weapon:weapon,defense:0};return;
    }
    if(!weapon.fixed && fight.distance>2){
      Disc.turnCelerity(f,false,log);f.plan={kind:'close',defense:0};return;
    }
    Disc.turnCelerity(f,true,log,weapon.fixed?Math.max(0,Math.min(weapon.rate-1,f.ammo-1)):2);
    var attack=Math.max(0,f.attrs.dexterity+f.abil[weapon.skill]+f.celerityBonus-f.armorPenalty-penalty(f));
    var defense=Math.max(0,f.attrs.dexterity+f.abil.athletics+f.celerityBonus-f.armorPenalty-penalty(f));
    var split=f.config.tactic==='balanced'?Math.min(attack,defense):0;
    var d=split>=2?Math.floor(split/2):0;
    f.plan={kind:'attack',weapon:weapon,attack:d?split-d:attack,defense:d,initialPenalty:penalty(f)};
  }
  function rollEntry(log,name,r) { log(name+' · '+r.results.length+'d10, сложность '+r.difficulty+': ['+r.results.join(', ')+'] → '+r.successes+(r.botch?' (провал)':'')); }
  function attack(fight,a,b,extra,log) {
    var plan=a.plan,w=Disc.attackProfile(a,plan.weapon);
    if(w.fixed && (a.ammo<=0 || a.shots>=w.rate)){log(a.name+': дополнительный выстрел невозможен (боезапас / скорострельность).');return null;}
    if(w.fixed){a.ammo--;a.shots++;}
    var pool=extra?Math.max(0,a.attrs.dexterity+a.abil[w.skill]+a.celerityBonus-a.armorPenalty-penalty(a)):Math.max(0,plan.attack-Math.max(0,penalty(a)-plan.initialPenalty));
    var diff=Math.min(10,(w.fixed&&fight.distance<=1?4:w.diff)+((w.skill!=='brawl'&&a.abil[w.skill]===0)?1:0));
    log(a.name+' → '+b.name+': '+w.name+(extra?' (доп. действие)':'')+'.');
    var hit=dice(pool,diff,fight.rng);rollEntry(log,'Атака',hit);
    var net=hit.successes;
    if(b.plan && b.plan.defense>0 && net>0) {
      var dodge=dice(Math.max(0,b.plan.defense-Math.max(0,penalty(b)-b.plan.initialPenalty)),6,fight.rng);
      b.plan.defense=0;rollEntry(log,'Уклонение '+b.name,dodge);net=Math.max(0,net-dodge.successes);
    }
    if(!net){log('Атака не попала.');return null;}
    var damage=dice(Math.max(1,(w.fixed||a.attrs.strength+w.bonus)+net-1),6,fight.rng);
    rollEntry(log,'Урон',damage);
    var soak=dice((w.type===3?0:b.attrs.stamina)+b.armor,6,fight.rng);rollEntry(log,'Поглощение '+b.name,soak);
    var afterSoak=Math.max(0,damage.successes-soak.successes);
    var reduced=Disc.reduceDamage(b,afterSoak,w.type);
    if(reduced!==afterSoak) log('Прочность: '+afterSoak+' → '+reduced+'.');
    var amount=w.type===1?Math.floor(reduced/2):reduced;
    if(w.type===1 && reduced) log('Лёгкий урон вампиру: '+reduced+' / 2 → '+amount+'.');
    // Armor protects the duel's physical damage types, not fire/sun.
    var armorBroken=b.armor>0 && damage.successes>=2*b.armor;
    return {target:b,amount:amount,type:w.type,armorBroken:armorBroken};
  }
  function applyResult(r,log) {
    if(!r)return;
    var b=r.target;
    if(r.armorBroken){b.armor=0;b.armorPenalty=0;log(b.name+': броня разрушена.');}
    applyDamage(b,r.amount,r.type);
    log(b.name+': '+r.amount+' '+TYPES[r.type]+' повреждений · '+healthText(b)+'.');
    if(r.amount>b.attrs.stamina+2 && b.status==='active'){b.stunned=Math.max(1,b.stunned);log(b.name+': ошеломление, следующий ход пропущен.');}
  }
  function act(fight,a,b,extra,log,defer) {
    if(a.status!=='active')return null;
    var p=a.plan;
    if(p.kind==='attack'){var r=attack(fight,a,b,extra,log);if(!defer)applyResult(r,log);return r;}
    if(extra)return null;
    if(p.kind==='heal'){var n=heal(a,Math.min(a.perTurn-a.spent,a.blood));log(a.name+': лечение, восстановлено '+n+' уровней, −'+n+' крови.');}
    else if(p.kind==='transform')log(a.name+': завершает превращение.');
    else if(p.kind==='close'){fight.distance=1;log(a.name+': сокращает дистанцию до ближнего боя (упрощённый манёвр арены).');}
    else if(p.kind==='stunned')log(a.name+': пропускает ход (ошеломление).');
    else if(p.kind==='reload'){
      if(!a.reloadRemaining)a.reloadRemaining=p.weapon.reload||1;
      a.reloadRemaining--;
      if(!a.reloadRemaining){a.ammo=p.weapon.ammo;log(a.name+': перезарядка завершена.');}
      else log(a.name+': перезарядка, осталось '+a.reloadRemaining+' ходов.');
    }
    return null;
  }
  function advance(fight) {
    if(!fight || fight.finished)return fight;
    fight.round++;
    var lines=[],log=fight.quiet?function(){}:function(s){lines.push(s);};
    var fs=fight.fighters;
    fs.forEach(function(f){turnPlan(fight,f,log);});
    var initiatives=fs.map(function(f){
      var base=f.attrs.dexterity+f.attrs.wits+f.celerityBonus-penalty(f);
      var d=1+Math.floor(fight.rng()*10);
      log(f.name+': инициатива '+base+' + '+d+' = '+(base+d)+'.');
      return {base,total:base+d};
    });
    var first=initiatives[1].total>initiatives[0].total||(initiatives[1].total===initiatives[0].total&&initiatives[1].base>initiatives[0].base)?1:0;
    var tie=initiatives[0].total===initiatives[1].total&&initiatives[0].base===initiatives[1].base;
    if(tie && fs[0].plan.kind==='attack'&&fs[1].plan.kind==='attack'){
      log('Равная инициатива: обе основные атаки разрешаются одновременно.');
      var r1=act(fight,fs[0],fs[1],false,log,true),r2=act(fight,fs[1],fs[0],false,log,true);
      applyResult(r1,log);applyResult(r2,log);
    }else{
      act(fight,fs[first],fs[1-first],false,log);
      if(fs.every(function(f){return f.status==='active';}))act(fight,fs[1-first],fs[first],false,log);
    }
    for(var i=0;i<Math.max(fs[0].extra,fs[1].extra);i++){
      [first,1-first].forEach(function(j){if(fs.every(function(f){return f.status==='active';})&&fs[j].extra>i)act(fight,fs[j],fs[1-j],true,log);});
    }
    if(!fight.quiet) fight.history.push({round:fight.round,lines:lines});
    finishIfNeeded(fight);
    return fight;
  }
  function simulate(c1,c2,configs,settings,n,rng) {
    n=int(n,1,1000,200);var counts=[0,0,0],rounds=0;
    for(var i=0;i<n;i++){
      var f=create(c1,c2,configs,Object.assign({},settings,{quiet:true}),rng);
      while(!f.finished)advance(f);
      counts[f.winner===null?2:f.winner]++;rounds+=f.round;
    }
    return {count:n,wins:counts.slice(0,2),draws:counts[2],average:rounds/n};
  }
  M.arenaEngine={create,advance,simulate,dice,applyDamage,heal,penalty,healthText,maxRounds:MAX_ROUNDS};
})(window.VTM_MODULES);
