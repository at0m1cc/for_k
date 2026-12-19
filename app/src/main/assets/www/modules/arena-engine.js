/* Чистый боевой движок арены: состояние боя — отдельная копия, никакого доступа к DOM/хранилищу. */
(function (M) {
  'use strict';
  var Effects=M.arenaEffects, Disc=M.arenaDisciplines, Traits=M.arenaTraits;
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
      attrs:Object.assign({},c.attrs),abil:Object.assign({},c.abil),virtues:Object.assign({},c.virtues),merits:(c.merits||[]).map(function(x){return Object.assign({},x);}),flaws:(c.flaws||[]).map(function(x){return Object.assign({},x);}),disciplines:(c.disciplines||[]).map(function(x){return {name:x.name,value:x.value};}),
      bloodMax:int(c.bloodMax,0,50,10),blood:0,perTurn:int(c.perTurn,1,10,1),
      willpower:int(c.willpower,0,10,0),will:full?int(c.willpower,0,10,0):int(c.willpowerTemp,0,10,0),
      health:health,status:health.length===7?(health.every(function(v){return v===3;})?'dead':'incapacitated'):'active',
      config:{story:Object.assign({},config.story),weapon:w.id,armor:armor,tactic:config.tactic==='aggressive'?'aggressive':'balanced',powers:Object.assign({},config.powers),celerityLimit:int(config.celerityLimit,0,9,2),silver:!!config.silver,correctedVision:config.correctedVision!==false},
      armor:armor,armorPenalty:M.arenaArmor[armor].penalty,active:{},spent:0,extra:0,celerityBonus:0,
      ammo:w.ammo||0,reloadRemaining:0,shots:0,stunned:0,plan:null,maxHealth:7,
      cooldowns:{},expirations:{},used:{},skipUntil:0,blindUntil:0,acted:false,form:null,magicArmor:0
    };
    Disc.setup(f);Effects.setup(f);Traits.initialize(f,full);
    if(f.health.length<f.maxHealth&&f.status==='incapacitated')f.status='active';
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
  function penalty(f) { return Disc.woundPenalty(f,PENALTIES[Math.max(0,f.health.length-(f.maxHealth-7))]||0); }
  function healthText(f) {
    return ({trapped:'В плену',dead:'Окончательная смерть',torpor:'Торпор',incapacitated:'При смерти'})[f.status] || ['Невредим','Помят','Легко ранен','Ранен','Серьёзно ранен','Тяжело ранен','Едва жив'][Math.max(0,Math.min(6,f.health.length-(f.maxHealth-7)))];
  }
  function applyDamage(f,amount,type) {
    for(var i=0;i<amount;i++){
      if(f.status==='dead') break;
      var actual=type;
      if(type===3&&f.baneCharges>0){actual=2;f.baneCharges--;}
      if(f.health.length>=f.maxHealth) { f.status=actual===3?'dead':'torpor'; continue; }
      f.health.push(actual); f.health.sort(function(a,b){return b-a;});
      if(f.health.length===f.maxHealth) f.status=actual===3?'dead':'incapacitated';
    }
    return f.status;
  }
  function heal(f,n) {
    var healed=0;
    while(healed<n&&f.health.length&&f.health[f.health.length-1]!==3){
      var need=Traits.healCost(f)-(f.healProgress||0);
      var part=Math.min(need,f.perTurn-f.spent);
      if(part<1||!Disc.spend(f,part,false))break;
      f.healProgress=(f.healProgress||0)+part;
      if(f.healProgress>=Traits.healCost(f)){f.healProgress=0;f.health.pop();healed++;}
      else break;
    }
    if(f.status==='incapacitated' && f.health.length<f.maxHealth) f.status='active';
    return healed;
  }
  function finishIfNeeded(fight) {
    var a=fight.fighters[0].status==='active',b=fight.fighters[1].status==='active';
    if(!a||!b || fight.round>=MAX_ROUNDS){
      fight.finished=true; fight.winner=a===b?null:(a?0:1);
      fight.reason=(!a||!b)?(a===b?'Оба выбыли':'Противник потерял боеспособность'):'Лимит '+MAX_ROUNDS+' ходов';
    }
  }
  function powerContext(fight,log) {
    return {round:fight.round,log:log,penalty:penalty,
      dice:function(n,d){return dice(n,d,fight.rng);},roll:function(name,r){rollEntry(log,name,r);},
      soak:function(b,n,type){var r=dice((type===3?0:b.attrs.stamina)+Disc.armorBonus(b,type),6,fight.rng);rollEntry(log,'Мистическое поглощение '+b.name,r);return Disc.reduceDamage(b,Math.max(0,n-r.successes),type);},
      damage:function(b,n,type){applyDamage(b,n,type);log(b.name+': '+n+' '+TYPES[type]+' повреждений · '+healthText(b)+'.');}
    };
  }
  function turnPlan(fight,f,log) {
    var opponent=fight.fighters.find(function(x){return x!==f;});
    var weapon=M.arenaWeapon(f.config.weapon);
    if(f.skipUntil>=fight.round){Disc.turnCelerity(f,false,log);f.plan={kind:'disabled',defense:0};return;}
    if(f.stunned>0){f.stunned--;Disc.turnCelerity(f,false,log);f.plan={kind:'stunned',defense:0};return;}
    // Activations are elective; healing takes an entire action in this first version.
    if(f.pending){Disc.turnCelerity(f,false,log);f.plan={kind:'pending',defense:0};return;}
    var healable=f.health.filter(function(x){return x!==3;}).length;
    if(!f.noBlood && healable && Traits.canUseBlood(f)&&f.blood>=Traits.cost(f,Math.max(1,Traits.healCost(f)-(f.healProgress||0)))&&f.spent<f.perTurn && ((f.config.tactic==='balanced'&&f.health.length>=3)||f.health.length>=5)){
      Disc.turnCelerity(f,false,log); f.plan={kind:'heal',defense:0};return;
    }
    if(weapon.requires==='claws' && !f.active.claws) {
      if(Disc.activateClaws(f,log)){Disc.turnCelerity(f,false,log);f.plan={kind:'transform',defense:0};return;}
      weapon=M.arenaWeapon('fist');
    }
    Disc.sceneActivation(f,log);
    var scenario=Effects.choose(fight,f,opponent);
    if(scenario){Disc.turnCelerity(f,false,log);f.plan={kind:'scenario',power:scenario,defense:0};return;}
    var power=Disc.chooseAction(fight,f,opponent);
    if(power){Disc.turnCelerity(f,false,log);f.plan={kind:'power',power:power,defense:0};return;}
    if(f.phasedUntil>=fight.round){f.plan={kind:'phase',defense:0};return;}
    if(weapon.fixed && f.ammo<=0){
      Disc.turnCelerity(f,false,log);f.plan={kind:'reload',weapon:weapon,defense:0};return;
    }
    if(!weapon.fixed && fight.distance>2){
      Disc.turnCelerity(f,false,log);f.plan={kind:'close',defense:0};return;
    }
    Disc.turnCelerity(f,true,log,weapon.fixed?Math.max(0,Math.min(weapon.rate-1,f.ammo-1)):f.config.celerityLimit);
    if(f.active.blackMet&&!weapon.fixed)f.extra++;
    if(f.active.innerFocus)f.extra+=f.attrs.dexterity;
    if(f.active.clotho)f.extra+=f.clothoExtra;
    var attack=Math.max(0,-(f.nightmarePenalty||0)+f.attrs.dexterity+f.abil[weapon.skill]+f.celerityBonus+Disc.physicalAttackBonus(f,weapon)-f.armorPenalty-penalty(f));
    var defense=Math.max(0,-(f.nightmarePenalty||0)+f.attrs.dexterity+f.abil.athletics+f.celerityBonus-f.armorPenalty-penalty(f));
    var split=f.config.tactic==='balanced'?Math.min(attack,defense):0;
    var d=split>=2?Math.floor(split/2):0;
    f.plan={kind:'attack',weapon:weapon,attack:d?split-d:attack,defense:d,initialPenalty:penalty(f)};
  }
  function rollEntry(log,name,r) { log(name+' · '+r.results.length+'d10, сложность '+r.difficulty+': ['+r.results.join(', ')+'] → '+r.successes+(r.botch?' (провал)':'')); }
  function attack(fight,a,b,extra,log) {
    var plan=a.plan,w=Disc.attackProfile(a,plan.weapon);
    if(a.config.silver&&w.skill==='melee'&&Traits.has(b,'Уязвимость к серебру'))w.type=3;
    if(w.fixed && (a.ammo<=0 || a.shots>=w.rate)){log(a.name+': дополнительный выстрел невозможен (боезапас / скорострельность).');return null;}
    if(w.fixed){a.ammo--;a.shots++;}
    var pool=extra?Math.max(0,-(a.nightmarePenalty||0)+a.attrs.dexterity+a.abil[w.skill]+a.celerityBonus+Disc.physicalAttackBonus(a,w)-a.armorPenalty-penalty(a)):Math.max(0,plan.attack-Math.max(0,penalty(a)-plan.initialPenalty));
    pool=Math.max(0,pool+a.aim-a.weak-a.grove);a.aim=a.weak=0;
    var diff=Math.min(10,Traits.physicalDiff(a,w)+(a.blindUntil>=fight.round&&!a.vision?2:0)+(a.lifeCursed?2:0)+(b.active.shroud&&fight.distance<=2?2:0)+(w.fixed&&fight.distance<=1?4:w.diff)+((w.skill!=='brawl'&&a.abil[w.skill]===0)?1:0));
    log(a.name+' → '+b.name+': '+w.name+(extra?' (доп. действие)':'')+'.');
    var samiel=!extra&&!w.fixed&&Disc.selected(a,'samiel')&&Disc.spend(a,3,false);
    if(Traits.has(a,'Мягкосердечность')){var mercy=dice(a.willpower,8,fight.rng);rollEntry(log,'Мягкосердечность',mercy);if(!mercy.successes){log(a.name+': не решается причинить вред.');return null;}}
    var hit=samiel?{results:[],successes:pool,botch:false,difficulty:diff}:dice(pool,diff,fight.rng);
    if(!hit.successes&&a.luck>0&&!samiel){rollEntry(log,'Первичный бросок',hit);a.luck--;hit=dice(pool,diff,fight.rng);log(a.name+': Счастливчик, переброс атаки. Осталось '+a.luck+'.');}
    if(a.active.trueStrike&&!extra&&!w.fixed&&!plan.defense&&!samiel){hit={successes:1,results:[],difficulty:diff,botch:false};delete a.active.trueStrike;log('Верный удар: 1 автоматический успех.');}
    if(samiel)log('Месть Самиэля: '+pool+' автоматических успехов атаки.');else rollEntry(log,'Атака',hit);
    var net=hit.successes;
    var surprise=a.hidden;
    if(surprise){a.hidden=false;delete a.active.unseen;delete a.active.vanish;log('Атака из Сокрытия: цель не успевает уклониться.');}
    if(!samiel && !surprise && b.skipUntil<fight.round && b.plan && b.plan.defense>0 && net>0) {
      var dodge=dice(Math.max(0,b.plan.defense-Math.max(0,penalty(b)-b.plan.initialPenalty)),Math.min(10,6+(Traits.has(b,'Слепота')?2:0)),fight.rng);
      if(!b.active.windDance)b.plan.defense=0;rollEntry(log,'Уклонение '+b.name,dodge);net=Math.max(0,net-dodge.successes);
    }
    if(net&&w.fixed&&b.parryUntil>=fight.round&&b.skipUntil<fight.round){
      var parry=dice(b.attrs.dexterity+b.abil.melee,9,fight.rng);rollEntry(log,'Стальной щит',parry);net=Math.max(0,net-parry.successes);
    }
    if(!net){log('Атака не попала.');return null;}
    if(a.active.baal)delete a.active.baal;
    if(b.active.apep||b.shieldUntil>=fight.round){log('Защита: физическая атака проходит сквозь тело.');return null;}
    var pierce=!w.fixed&&a.pierce>=fight.round;
    if(pierce)a.pierce=0;
    var baseDamage=w.fixed||(pierce?w.bonus:a.attrs.strength+w.bonus);
    var damage=dice(Disc.physicalPool(a,b,w,Math.max(0,baseDamage+net-1+a.aid+(a.venom||0)-a.weaponLoss)),6,fight.rng);
    a.venom=0;
    if(a.projectile&&w.fixed){damage.successes+=a.projectile;log('Снаряд · +'+a.projectile+' к урону.');a.projectile=0;}
    rollEntry(log,'Урон',damage);
    var armor=Math.max(0,b.armor-(w.skill==='brawl'&&Disc.selected(a,'lethalBody')?Disc.rating(a,'мощь'):0));
    var soak=dice(Math.max(0,Disc.physicalSoak(b,w)+armor+(pierce?0:b.guard+Disc.armorBonus(b,w.type))-((a.active.blackMet||a.active.shroud)&&fight.distance<=2?2:0)),b.active.serpentSkin?5:6,fight.rng);rollEntry(log,'Поглощение '+b.name,soak);
    var afterSoak=Math.max(0,damage.successes-soak.successes);
    var reduced=pierce?afterSoak:Disc.reduceDamage(b,afterSoak,w.type);
    if(reduced!==afterSoak) log('Прочность: '+afterSoak+' → '+reduced+'.');
    var amount=pierce?(w.type===1?Math.floor(reduced/2):reduced):Disc.finalPhysical(b,w.type===1?Math.floor(reduced/2):reduced,fight.round);
    if(w.type===1 && reduced) log('Лёгкий урон вампиру: '+reduced+' / 2 → '+amount+'.');
    // Armor protects the duel's physical damage types, not fire/sun.
    var armorBroken=b.armor>0 && damage.successes>=2*b.armor;
    var backlash=0;
    if(amount&&!w.fixed&&b.reflect){var splash=dice(b.reflect,6,fight.rng);rollEntry(log,'Ответный урон',splash);backlash=splash.successes;b.reflect=0;}
    return {target:b,source:a,backlash:backlash,amount:amount,type:w.type,armorBroken:armorBroken};
  }
  function applyResult(r,log) {
    if(!r)return;
    var b=r.target;
    if(r.armorBroken){b.armor=0;b.armorPenalty=0;log(b.name+': броня разрушена.');}
    applyDamage(b,r.amount,r.type);if(r.backlash)applyDamage(r.source,r.backlash,3);
    log(b.name+': '+r.amount+' '+TYPES[r.type]+' повреждений · '+healthText(b)+'.');
    if(r.amount>b.attrs.stamina+2 && b.status==='active'){b.stunned=Math.max(1,b.stunned);log(b.name+': ошеломление, следующий ход пропущен.');}
  }
  function act(fight,a,b,extra,log,defer) {
    if(a.status!=='active')return null;
    if(a.skipUntil>=fight.round){if(!extra){a.acted=true;log(a.name+': действие пропущено из-за дисциплины.');}return null;}
    if(a.rigorUntil>=fight.round){
      if(extra)return null;
      var r=dice(a.willpower,7,fight.rng);rollEntry(log,'Сопротивление трупному окоченению',r);
      if(r.successes<2){applyDamage(a,1,1);a.acted=true;log(a.name+': пропускает действие, +1 лёгкое повреждение.');return null;}
    }
    a.acted=true;
    var p=a.plan;
    if(p.kind==='scenario'){
      if(!extra&&Traits.has(a,'Мягкосердечность')&&['fire','agg','heavy','light','wound','pain','heart','tendrils'].includes(p.power.effect)){
        var kindness=dice(a.willpower,8,fight.rng);rollEntry(log,'Мягкосердечность',kindness);if(!kindness.successes)return null;
      }
      if(!extra)Effects.cast(fight,a,b,p.power,powerContext(fight,log));return null;}
    if(p.kind==='power'){if(!extra&&Traits.has(a,'Мягкосердечность')&&p.power.mode!=='buff'){var mercy=dice(a.willpower,8,fight.rng);rollEntry(log,'Мягкосердечность',mercy);if(!mercy.successes)return null;}if(!extra)Disc.executePower(a,b,p.power,powerContext(fight,log));return null;}
    if(p.kind==='pending'){if(!extra)Disc.continuing(a,powerContext(fight,log));return null;}
    if(p.kind==='phase'){log(a.name+': физические атаки недоступны в этой форме.');return null;}
    if(p.kind==='disabled'){if(!extra)log(a.name+': действие пропущено.');return null;}
    if(p.kind==='attack'){var r=attack(fight,a,b,extra,log);if(!defer)applyResult(r,log);return r;}
    if(extra)return null;
    if(p.kind==='heal'){var before=a.blood,n=heal(a,Math.min(a.perTurn-a.spent,a.blood));log(a.name+': лечение, восстановлено '+n+' уровней, −'+(before-a.blood)+' крови.');}
    else if(p.kind==='transform')log(a.name+': завершает превращение.');
    else if(p.kind==='close'){
      if(b.barrier&&fight.distance>2){
        var push=dice(a.willpower,6,fight.rng),hold=dice(b.willpower,6,fight.rng);
        rollEntry(log,'Прорыв барьера',push);rollEntry(log,'Око пастыря',hold);
        if(push.successes<=hold.successes){log('Око пастыря останавливает сближение.');return null;}
      }
      a.closeRemaining--;if(a.closeRemaining<=0){fight.distance=1;log(a.name+': сокращает дистанцию до ближнего боя.');}else log(a.name+': медленное сближение, осталось '+a.closeRemaining+' действий.');}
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
    fs.forEach(function(f){f.spent=0;f.shots=0;f.extra=0;f.plan=null;f.acted=false;});
    fs.forEach(function(f){if(f.nightmareCheck){f.nightmareCheck=false;var r=dice(f.willpower,7,fight.rng);rollEntry(log,'Кошмары '+f.name,r);if(!r.successes)f.nightmarePenalty=1;}});
    fs.forEach(function(f,i){Disc.upkeep(f,fs[1-i],powerContext(fight,log));});
    fs.forEach(function(f,i){if(f.status==='active')Effects.tick(f,fs[1-i],powerContext(fight,log));});
    if(fs.some(function(f){return f.status!=='active';})){
      if(!fight.quiet)fight.history.push({round:fight.round,lines:lines});finishIfNeeded(fight);return fight;
    }
    fs.forEach(function(f){turnPlan(fight,f,log);if(f.slowUntil>=fight.round){f.extra=0;if(f.plan.attack)f.plan.attack=Math.ceil(f.plan.attack/2);}});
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
