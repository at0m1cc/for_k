/* Текстовый интерфейс арены: настройки, журнал и запуск серии боёв. */
(function(M){
  'use strict';
  M.createArena=function(session,utils,storage,character,dialogs){
    var esc=utils.esc, engine=M.arenaEngine, disc=M.arenaDisciplines;
    var state={ids:['',''],configs:[null,null],distance:'melee',full:true,fight:null,stats:null,auto:false};
    var timer=null,render=function(){};
    function roster(){
      var ids=storage.charIds();
      if(session.ch && ids.indexOf(session.ch.id)<0)ids.unshift(session.ch.id);
      return ids.map(function(id){var raw=session.ch&&id===session.ch.id?session.ch:storage.readChar(id);return raw?character.normalize(raw):null;})
        .filter(function(c){return c&&c.edition==='vtm';});
    }
    function defaults(c){
      return {weapon:disc.available(c,'claws')?'claws':'fist',armor:0,tactic:'balanced',powers:{celerity:true,prowess:false,fist:false,toughness:false}};
    }
    function initSelection(list){
      for(var i=0;i<2;i++){
        var c=list.find(function(x){return x.id===state.ids[i];});
        if(!c){
          c=list.find(function(x){return x.id!==state.ids[1-i];})||null;
          state.ids[i]=c?c.id:''; state.configs[i]=c?defaults(c):null;
        }else if(!state.configs[i])state.configs[i]=defaults(c);
      }
    }
    function pair(){
      var list=roster();initSelection(list);
      return state.ids.map(function(id){return list.find(function(c){return c.id===id;});});
    }
    function canStart(p){return p[0]&&p[1]&&p[0].id!==p[1].id;}
    function label(c){return (c.profile.name||'Без имени')+(c.profile.clan?' · '+c.profile.clan:'');}
    function select(slot,field,items,value){
      return '<select data-arena-field="'+esc(field)+'" data-arena-slot="'+slot+'">'+items.map(function(item){
        return '<option value="'+esc(item[0])+'"'+(String(item[0])===String(value)?' selected':'')+'>'+esc(item[1])+'</option>';
      }).join('')+'</select>';
    }
    function field(slot,key,title,items,value){return '<label class="fld"><span>'+esc(title)+'</span>'+select(slot,key,items,value)+'</label>';}
    function portrait(c){return c.image?'<img class="arena-portrait" src="'+esc(c.image)+'" alt="">':'<div class="arena-portrait arena-no-portrait" aria-hidden="true"><span>◆</span></div>';}
    function setupCard(slot,c,list){
      var config=state.configs[slot]||defaults(c||{});
      var h='<section class="card arena-setup"><h2>Боец '+(slot+1)+'</h2>'+field(slot,'character','Персонаж', [['','Выбери персонажа']].concat(list.map(function(x){return [x.id,label(x)];})),state.ids[slot]);
      if(!c)return h+'</section>';
      h+='<div class="arena-person">'+portrait(c)+'<div><b>'+esc(c.profile.name||'Без имени')+'</b><small>'+esc([c.profile.clan,c.profile.generation+' поколение'].filter(Boolean).join(' · '))+'</small><small>Сила '+c.attrs.strength+' · Ловкость '+c.attrs.dexterity+' · Выносливость '+c.attrs.stamina+'</small></div></div>';
      var weapons=M.arenaWeapons.filter(function(w){return !w.requires||disc.available(c,w.requires);}).map(function(w){
        return [w.id,w.name+' · '+(w.fixed?w.fixed+'d10':'Сила'+(w.bonus?' + '+w.bonus:''))+' · '+['','Л','Т','Г'][w.type]];
      });
      if(!weapons.some(function(w){return w[0]===config.weapon;}))config.weapon='fist';
      h+=field(slot,'weapon','Атака / оружие',weapons,config.weapon)+
        field(slot,'armor','Броня',M.arenaArmor.map(function(x){return [x.value,x.value===0?'Без брони':'Класс '+x.value+' · защита '+x.value+' / Ловкость −'+x.penalty];}),config.armor)+
        field(slot,'tactic','Тактика',[['balanced','Сбалансированная · атака, уклонение, лечение'],['aggressive','Напор · атаки и Стремительность']],config.tactic);
      h+='<details class="arena-powers"><summary>Боевые дисциплины</summary>';
      var available=disc.powers.filter(function(p){return disc.available(c,p.id);});
      if(!available.length)h+='<p class="legend">Нет реализованных боевых сил у этого персонажа.</p>';
      available.forEach(function(p){
        var rank=disc.rating(c,p.discipline);
        if(p.id==='claws')h+='<div class="arena-power-option"><b>'+esc(p.name)+' · '+rank+'</b><small>'+esc(p.description)+' Включается выбором атаки «Когти Зверя».</small></div>';
        else if(p.id==='celerity')h+='<div class="arena-power-option"><b>'+esc(p.name)+' · '+rank+'</b><small>'+esc(p.description)+' Базовый эффект включён; напор расходует до 2 крови за ход.</small></div>';
        else h+='<label class="arena-power-option"><span><input type="checkbox" data-arena-field="power:'+esc(p.id)+'" data-arena-slot="'+slot+'"'+(config.powers[p.id]?' checked':'')+'> <b>'+esc(p.name)+' · '+esc(p.edition)+'</b></span><small>'+esc(p.description)+'</small></label>';
      });
      var missing=disc.unsupported(c);
      if(missing.length)h+='<p class="legend">Пока не участвуют в расчёте: '+esc(missing.join(', '))+'.</p>';
      return h+'</details></section>';
    }
    function summary(){
      if(!state.stats)return '';
      var s=state.stats, names=s.names;
      var pct=function(n){return (n/s.count*100).toFixed(1)+'%';};
      return '<section class="card arena-stats"><h2>Итоги '+s.count+' боёв</h2><div class="arena-odds">'+
        '<div><small>'+esc(names[0])+'</small><strong>'+pct(s.wins[0])+'</strong><small>'+s.wins[0]+' побед</small></div>'+
        '<div><small>Ничья</small><strong>'+pct(s.draws)+'</strong><small>'+s.draws+' боёв</small></div>'+
        '<div><small>'+esc(names[1])+'</small><strong>'+pct(s.wins[1])+'</strong><small>'+s.wins[1]+' побед</small></div></div>'+
        '<div class="arena-odds-bar"><span style="width:'+pct(s.wins[0])+'"></span><span style="width:'+pct(s.draws)+'"></span><span style="width:'+pct(s.wins[1])+'"></span></div>'+
        '<p class="legend">В среднем '+s.average.toFixed(1)+' хода. Оценка именно выбранного сценария и поддерживаемых сил, а не универсальный шанс победы.</p></section>';
    }
    function setup(){
      var list=roster();initSelection(list);var ps=pair();
      var h='<section class="card arena-intro"><button type="button" class="wiki-back" data-act="arena-exit">← К листу персонажа</button><h2>Арена</h2><p>Текстовая дуэль двух сохранённых вампиров V20. Листы персонажей не меняются.</p></section>';
      if(list.length<2)h+='<section class="card"><h2>Нужны два персонажа</h2><p>Создай и сохрани второго вампира V20 либо импортируй его лист.</p><button class="btn" type="button" data-act="arena-exit">К персонажу</button></section>';
      h+=setupCard(0,ps[0],list)+setupCard(1,ps[1],list)+
        '<section class="card"><h2>Условия дуэли</h2>'+
        field(-1,'distance','Стартовая дистанция',[['melee','Ближний бой'],['ranged','Дистанционный бой']],state.distance)+
        field(-1,'full','Начальное состояние',[['true','Полное здоровье, кровь и Воля'],['false','Текущее состояние из листа']],String(state.full))+
        '<button class="btn primary" type="button" data-act="arena-start"'+(!canStart(ps)?' disabled':'')+'>Начать бой</button>'+
        '<button class="btn" type="button" data-act="arena-batch"'+(!canStart(ps)?' disabled':'')+'>Оценить шансы · 200 боёв</button></section>'+summary()+
        '<details class="card arena-help"><summary>Правила и ограничения первой версии</summary><p>V20, стр. 290–305: инициатива, атака, уклонение, урон, поглощение, броня, раны и лечение. Оружие — таблицы стр. 299–301.</p><p>Игровая сцена упрощена: одиночные удары и выстрелы, без захватов, прицеливания, очередей, разоружения, среды и клановых изъянов. При дистанционном старте бой в эффективной зоне; подход занимает основное действие. Боеприпасы в резерве не ограничены. При равной инициативе две атаки одновременны; прочие действия разрешаются в порядке участников. Провалы броска пока считаются промахами без дополнительных последствий. Бой завершается при потере боеспособности или через '+engine.maxRounds+' ходов.</p><p>V5: лист хранит рейтинг, но не выбор сил. Доблесть, Кулак Каина и Прочность активируются только если их отметить. Перевод их эффектов и стоимости в V20 — домашние правила арены. Остальные силы (включая магические пути) пока не автоматизированы. Нет траты Воли, специализаций и кровавого усиления атрибутов.</p></details>';
      return h;
    }
    function fighterCard(f,slot){
      var h='<section class="arena-fighter'+(f.status!=='active'?' arena-defeated':'')+'"><div class="arena-person">'+portrait(f)+'<div><b>'+esc(f.name)+'</b><small>'+esc([f.clan,f.generation+' поколение'].filter(Boolean).join(' · '))+'</small></div></div><div class="arena-health" aria-label="Здоровье">';
      var symbols=['','/','×','Ж'];
      for(var i=0;i<7;i++)h+='<span class="arena-cell arena-wound-'+(f.health[i]||0)+'" title="'+esc(['Помят','Легко ранен','Ранен','Серьёзно ранен','Тяжело ранен','Едва жив','При смерти'][i])+'">'+symbols[f.health[i]||0]+'</span>';
      h+='</div><div class="arena-health-note"><b>'+esc(engine.healthText(f))+'</b><small>'+(f.status==='active'?'Штраф −'+engine.penalty(f):'Выбыл')+'</small></div>'+
        '<div class="arena-res"><span>Кровь</span><b>'+f.blood+'/'+f.bloodMax+'</b></div><div class="arena-meter"><span style="width:'+(f.bloodMax?f.blood/f.bloodMax*100:0)+'%"></span></div>'+
        '<div class="arena-res"><span>Воля</span><b>'+f.will+'/'+f.willpower+'</b></div>';
      if(f.armor)h+='<div class="arena-res"><span>Броня</span><b>'+f.armor+'</b></div>';
      if(M.arenaWeapon(f.config.weapon).fixed)h+='<div class="arena-res"><span>Боезапас</span><b>'+f.ammo+'</b></div>';
      var active=Object.keys(f.active).filter(function(k){return f.active[k];}).map(function(k){var p=disc.powers.find(function(x){return x.id===k;});return p?p.name:k;});
      if(active.length)h+='<p class="arena-active">'+esc(active.join(' · '))+'</p>';
      return h+'</section>';
    }
    function battle(){
      var f=state.fight;
      var h='<section class="card arena-intro"><button type="button" class="wiki-back" data-act="arena-exit">← К листу персонажа</button><h2>Арена</h2><p class="arena-round">'+(f.finished?'Бой окончен':'Ход '+f.round+' / '+engine.maxRounds)+' · '+(f.distance>2?'дистанция':'ближний бой')+'</p>'+
        '<div class="arena-versus">'+fighterCard(f.fighters[0],0)+fighterCard(f.fighters[1],1)+'</div><p class="legend arena-key">/ лёгкие · × тяжёлые · Ж губительные</p></section>';
      if(f.finished)h+='<section class="card arena-result"><h2>'+esc(f.winner===null?'Ничья':'Победитель — '+f.fighters[f.winner].name)+'</h2><p>'+esc(f.reason)+' · ходов: '+f.round+'</p><button class="btn primary" data-act="arena-replay" type="button">Повторить бой</button><button class="btn" data-act="arena-reset" type="button">Изменить условия</button></section>';
      else h+='<section class="card arena-controls"><button class="btn primary" type="button" data-act="arena-step"'+(state.auto?' disabled':'')+'>Следующий ход</button><div class="arena-actions"><button class="btn" type="button" data-act="arena-auto">'+(state.auto?'Пауза':'Автобой')+'</button><button class="btn" type="button" data-act="arena-finish">До результата</button></div><button class="btn" type="button" data-act="arena-reset">Изменить условия</button></section>';
      h+='<section class="card arena-log"><h2>Журнал боя</h2>';
      if(!f.history.length)h+='<p class="legend">Нажми «Следующий ход» или «Автобой».</p>';
      f.history.slice().reverse().forEach(function(entry,i){
        h+='<details class="arena-log-entry"'+(i===0?' open':'')+'><summary>Ход '+entry.round+'</summary><ol>'+entry.lines.map(function(line){return '<li>'+esc(line)+'</li>';}).join('')+'</ol></details>';
      });
      return h+'</section>';
    }
    function tabArena(){return state.fight?battle():setup();}
    function setField(fieldName,slot,value,checked){
      if(state.fight)return;
      if(fieldName==='distance'){state.distance=value==='ranged'?'ranged':'melee';}
      else if(fieldName==='full'){state.full=value==='true';}
      else if(slot===0||slot===1){
        if(fieldName==='character'){
          var c=roster().find(function(x){return x.id===value;});
          state.ids[slot]=c?c.id:'';state.configs[slot]=c?defaults(c):null;
        }else if(state.configs[slot]){
          var cfg=state.configs[slot];
          if(fieldName==='weapon')cfg.weapon=M.arenaWeapon(value).id;
          else if(fieldName==='armor')cfg.armor=Math.max(0,Math.min(5,Math.floor(Number(value)||0)));
          else if(fieldName==='tactic')cfg.tactic=value==='aggressive'?'aggressive':'balanced';
          else if(/^power:(prowess|fist|toughness)$/.test(fieldName))cfg.powers[fieldName.slice(6)]=Boolean(checked);
        }
      }
      state.stats=null;render();
    }
    function pause(){state.auto=false;clearTimeout(timer);timer=null;}
    function start(){
      pause();var p=pair();if(!canStart(p)){dialogs.toast('Выбери двух разных персонажей V20');return;}
      state.stats=null;state.fight=engine.create(p[0],p[1],state.configs,{full:state.full,distance:state.distance});render();
    }
    function tick(){
      if(!state.auto||session.tab!=='arena'||!state.fight||state.fight.finished){pause();return;}
      engine.advance(state.fight);
      if(state.fight.finished)pause();
      render();
      if(state.auto)timer=setTimeout(tick,650);
    }
    function onArenaAct(act){
      if(act==='arena-start'||act==='arena-replay'){start();return;}
      if(act==='arena-reset'){pause();state.fight=null;render();return;}
      if(act==='arena-batch'){
        var p=pair();if(!canStart(p))return;
        state.stats=engine.simulate(p[0],p[1],state.configs,{full:state.full,distance:state.distance},200);state.stats.names=p.map(function(c){return c.profile.name||'Без имени';});render();return;
      }
      if(!state.fight)return;
      if(act==='arena-step'){pause();engine.advance(state.fight);render();}
      else if(act==='arena-auto'){if(state.auto){pause();render();}else if(!state.fight.finished){state.auto=true;tick();}}
      else if(act==='arena-finish'){pause();while(!state.fight.finished)engine.advance(state.fight);render();}
    }
    return {tabArena,setField,onArenaAct,pause,setRender:function(fn){render=fn;},getArenaState:function(){return state;}};
  };
})(window.VTM_MODULES);
