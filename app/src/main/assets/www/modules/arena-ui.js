/* Текстовый интерфейс арены: настройки, журнал и запуск серии боёв. */
(function(M){
  'use strict';
  M.createArena=function(session,utils,storage,character,dialogs){
    var esc=utils.esc, engine=M.arenaEngine, disc=M.arenaDisciplines,traits=M.arenaTraits;
    var state={ids:['',''],configs:[null,null],distance:'melee',full:true,fight:null,stats:null,auto:false};
    var timer=null,render=function(){};
    function roster(){
      var ids=storage.charIds();
      if(session.ch && ids.indexOf(session.ch.id)<0)ids.unshift(session.ch.id);
      return ids.map(function(id){var raw=session.ch&&id===session.ch.id?session.ch:storage.readChar(id);return raw?character.normalize(raw):null;})
        .filter(function(c){return c&&c.edition==='vtm';});
    }
    function defaults(c){
      return {weapon:disc.available(c,'claws')?'claws':'fist',armor:0,story:{},tactic:'balanced',silver:false,correctedVision:true,celerityLimit:Math.min(9,disc.rating(c,'стремительность')),powers:{celerity:true,prowess:false,fist:false,toughness:false}};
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
      if(M.arenaWeapon(config.weapon).skill==='melee')h+=field(slot,'silver','Материал оружия',[['false','Обычное'],['true','Серебряное (игровой вариант)']],String(config.silver));
      if(traits.level(c,'Плохое зрение')===1)h+=field(slot,'correctedVision','Коррекция зрения',[['true','Очки / линзы'],['false','Без коррекции']],String(config.correctedVision));
      var perks=traits.traitList(c);
      if(perks.length){
        h+='<details class="arena-powers"><summary>Достоинства и недостатки · '+perks.filter(function(p){return p.automated;}).length+' в расчёте</summary>';
        perks.forEach(function(p){h+='<div class="arena-power-option"><b>'+esc(p.name)+' · '+esc(p.value)+'</b><small>'+esc(p.description)+'</small></div>';});
        h+='</details>';
      }
      h+='<details class="arena-powers" open><summary>Дисциплины и силы персонажа</summary>';
      var speed=disc.rating(c,'стремительность');
      if(speed){var limits=[];for(var n=0;n<=Math.min(9,speed);n++)limits.push([n,String(n)]);h+=field(slot,'celerityLimit','Доп. действий за ход (тактика «Напор»)',limits,config.celerityLimit);}
      var entries=disc.entries(c).filter(function(p){return p.group!=='Величие';});
      var groups={};
      entries.forEach(function(p){(groups[p.group]||(groups[p.group]=[])).push(p);});
      if(!entries.length)h+='<p class="legend">Нет доступных сил из каталога арены.</p>';
      Object.keys(groups).forEach(function(group){
        var rows=groups[group].sort(function(a,b){return a.min-b.min;});
        var combat=rows.filter(function(p){return p.mode!=='manual'&&p.mode!=='story';}).length;
        h+='<details class="arena-discipline-group" open><summary>'+esc(group)+' · '+disc.rating(c,rows[0].discipline)+' • <small>'+combat+'/'+rows.length+' в автоматике</small></summary>';
        rows.forEach(function(p){
          var title='● '+p.min+' · '+p.name;
          var description=p.arena||p.description;
          if(p.mode==='weapon'||p.mode==='base')h+='<div class="arena-power-option"><b>'+esc(title)+'</b><small>'+esc(description)+'</small></div>';
          else if(p.mode==='story'){
            var custom=config.story[p.id]||{}, opts=[['','Нет влияния на дуэль']];
            ['story','aim','guard','weak','strength','speed','vigor','drain','resolve','fear','heal','stop','close','light','heavy','agg','hide','shield','armor','ward','silence','blind','slow','blood','focus'].forEach(function(k){opts.push([k,M.arenaEffects.effects[k]]);});
            h+='<details class="arena-manual"'+(custom.effect?' open':'')+'><summary>'+esc(title)+' <small>Решение Рассказчика</small></summary><p>'+esc(description)+'</p><p>'+esc(p.condition)+' · '+(p.check?'проверка по адаптации арены':'без проверки')+' · кровь '+p.cost+' · Воля '+p.willCost+'</p>';
            function setting(key,label,items,def){return field(slot,'story:'+p.id+':'+key,label,items,custom[key]==null?def:custom[key]);}
            function range(min,max){var xs=[];for(var i=min;i<=max;i++)xs.push([i,String(i)]);return xs;}
            h+=setting('effect','Эффект в этой дуэли',opts,'');
            if(custom.effect&&custom.effect!=='story'){
              h+=setting('amount','Величина / ходы',range(1,10),1)+setting('blood','Кровь',range(0,10),0)+setting('will','Воля',range(0,10),0)+setting('pool','Пул d10 (0 — без проверки)',range(0,30),0);
              if(+custom.pool)h+=setting('difficulty','Сложность',range(2,10),6);
              h+='<small>Одно применение за дуэль. Домашнее правило действует и в серии боёв.</small>';
            }
            h+='</details>';
          }
          else if(p.mode==='manual')h+='<details class="arena-manual"><summary>'+esc(title)+' <small>не рассчитывается</small></summary><p>'+esc(description)+'</p></details>';
          else h+='<label class="arena-power-option"><span><input type="checkbox" data-arena-field="power:'+esc(p.id)+'" data-arena-slot="'+slot+'"'+(config.powers[p.id]?' checked':'')+'> <b>'+esc(title)+'</b></span><small>'+esc(p.edition+' · '+description)+'</small></label>';
          if(p.mode==='scenario')h+='<details class="arena-manual"><summary>Условия и правила из Вики</summary><p>'+esc(p.description)+'</p></details>';
        });
        h+='</details>';
      });
      var missing=disc.unsupported(c);
      if(missing.length)h+='<p class="legend">Нет в каталоге: '+esc(missing.join(', '))+'.</p>';
      if(disc.rating(c,'величие'))h+='<p class="legend">Величие исключено из боевой автоматики по правилам вашей хроники.</p>';
      h+='<p class="legend">Отметь изученные силы, которые боец может применять. Один вариант на точку V5; старшие альтернативы V20 выбираются отдельно. Для сюжетных сил можно задать эффект Рассказчика. Адаптации дуэли применяются один раз за бой, по очереди перед обычной атакой.</p>';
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
      var h='<section class="card arena-intro"><button type="button" class="wiki-back" data-act="arena-exit">← К листу персонажа</button><h2>Арена</h2><p>Текстовая дуэль двух сохранённых вампиров V20 с выбранными силами V5. Листы персонажей не меняются.</p></section>';
      if(list.length<2)h+='<section class="card"><h2>Нужны два персонажа</h2><p>Создай и сохрани второго вампира V20 либо импортируй его лист.</p><button class="btn" type="button" data-act="arena-exit">К персонажу</button></section>';
      h+=setupCard(0,ps[0],list)+setupCard(1,ps[1],list)+
        '<section class="card"><h2>Условия дуэли</h2>'+
        field(-1,'distance','Стартовая дистанция',[['melee','Ближний бой'],['ranged','Дистанционный бой']],state.distance)+
        field(-1,'full','Начальное состояние',[['true','Новая ночь: полные ресурсы (с учётом недостатков)'],['false','Текущее состояние из листа']],String(state.full))+
        '<button class="btn primary" type="button" data-act="arena-start"'+(!canStart(ps)?' disabled':'')+'>Начать бой</button>'+
        '<button class="btn" type="button" data-act="arena-batch"'+(!canStart(ps)?' disabled':'')+'>Оценить шансы · 200 боёв</button></section>'+summary()+
        '<details class="card arena-help"><summary>Правила и ограничения симуляции</summary><p>V20, стр. 290–305: инициатива, атака, уклонение, урон, поглощение, броня, раны и лечение. Оружие — таблицы стр. 299–301.</p><p>Игровая сцена упрощена: одиночные удары и выстрелы, без захватов, прицеливания, очередей, разоружения, среды и клановых изъянов. При дистанционном старте бой в эффективной зоне; подход занимает основное действие. Боеприпасы в резерве не ограничены. При равной инициативе две атаки одновременны; прочие действия разрешаются в порядке участников. Провалы броска пока считаются промахами без дополнительных последствий. Бой завершается при потере боеспособности или через '+engine.maxRounds+' ходов.</p><p>В каталоге все точки и альтернативные силы из Вики, включая магические пути. Автоматические эффекты включаются только для выбранных сил. Величие не участвует в бою. Условия для сюжетных способностей и упрощённых адаптаций подтверждает игрок при выборе. Решения Рассказчика относятся только к текущей настройке арены. V5-адаптации расходуют кровь вместо проверки Голода. Приказы и ряд других сил имеют упрощённые правила дуэли; предполагаются понятный язык, видимость и зрительный контакт. Заклинания и превращения используют основное действие; расход крови ограничен поколением. Не моделируются специализации, кровавое усиление атрибутов и сложные сюжетные эффекты.</p></details>';
      return h;
    }
    function fighterCard(f,slot){
      var h='<section class="arena-fighter'+(f.status!=='active'?' arena-defeated':'')+'"><div class="arena-person">'+portrait(f)+'<div><b>'+esc(f.name)+'</b><small>'+esc([f.clan,f.generation+' поколение'].filter(Boolean).join(' · '))+'</small></div></div><div class="arena-health" aria-label="Здоровье">';
      var symbols=['','/','×','Ж'];
      for(var i=0;i<f.maxHealth;i++)h+='<span class="arena-cell arena-wound-'+(f.health[i]||0)+'" title="'+esc(['Помят','Легко ранен','Ранен','Серьёзно ранен','Тяжело ранен','Едва жив','При смерти'][Math.max(0,i-(f.maxHealth-7))])+'">'+symbols[f.health[i]||0]+'</span>';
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
          else if(fieldName==='silver')cfg.silver=value==='true';
          else if(fieldName==='correctedVision')cfg.correctedVision=value==='true';
          else if(fieldName==='armor')cfg.armor=Math.max(0,Math.min(5,Math.floor(Number(value)||0)));
          else if(fieldName==='celerityLimit')cfg.celerityLimit=Math.max(0,Math.min(9,Number(value)||0));
          else if(fieldName==='tactic')cfg.tactic=value==='aggressive'?'aggressive':'balanced';
          else if(fieldName.indexOf('story:')===0){
            var parts=fieldName.split(':'), key=parts[2], sid=parts[1];
            var power=disc.catalog.find(function(x){return x.id===sid&&x.mode==='story';});
            if(power&&['effect','amount','blood','will','pool','difficulty'].includes(key)){
              var setting=cfg.story[sid]||(cfg.story[sid]={amount:1,blood:0,will:0,pool:0,difficulty:6});
              setting[key]=key==='effect'?value:Number(value);cfg.powers[sid]=!!setting.effect;
              if(setting.effect&&power.edition==='V5 → V20')disc.catalog.forEach(function(x){if(x.id!==sid&&x.group===power.group&&x.min===power.min){cfg.powers[x.id]=false;delete cfg.story[x.id];}});
            }
          }
          else if(fieldName.indexOf('power:')===0){
            var id=fieldName.slice(6), c=pair()[slot], p=disc.catalog.find(function(x){return x.id===id;});
            if(p&&p.mode!=='manual'&&disc.available(c,id)){
              if(checked&&p.edition==='V5 → V20')disc.catalog.forEach(function(x){if(x.id!==id&&x.group===p.group&&x.min===p.min){cfg.powers[x.id]=false;delete cfg.story[x.id];}});
              cfg.powers[id]=Boolean(checked);
            }
          }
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
