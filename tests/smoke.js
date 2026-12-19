/* Dependency-free regression checks for the offline UI.
 * Run: node tests/smoke.js
 * This tests data and rendering logic using minimal DOM/storage doubles,
 * not a full browser or an Android WebView.
 */
'use strict';

function runSmoke(scripts) {
  function check(condition, message) {
    if (!condition) throw new Error(message);
  }
  check(scripts[0].path === 'data.js' && scripts[scripts.length - 1].path === 'app.js', 'Script load order');
  check(new Set(scripts.map(function (s) { return s.path; })).size === scripts.length, 'Duplicate script tags');
  var nodes = new Map(), storage = new Map(), failWrite = false;
  var listeners = {}, exported = null;
  function node(id) {
    if (!nodes.has(id)) {
      var classes = new Set(['hidden']);
      nodes.set(id, {
        innerHTML: '', textContent: '', style: {},
        classList: {
          add: function (k) { classes.add(k); },
          remove: function (k) { classes.delete(k); },
          toggle: function (k, on) { if (on) classes.add(k); else classes.delete(k); },
          contains: function (k) { return classes.has(k); }
        },
        setAttribute: function () {},
        listeners: {},
        addEventListener: function (type, callback) { this.listeners[type] = callback; }
      });
    }
    return nodes.get(id);
  }
  var doc = {
    querySelector: node, querySelectorAll: function () { return []; },
    body: node('body'), addEventListener: function (type, callback) { listeners[type] = callback; }, hidden: false
  };
  var win = {
    addEventListener: function () {}, scrollTo: function () {}, pageYOffset: 0,
    Android: { saveFile: function (name, content) { exported = {name: name, content: content}; } }
  };
  function FakeFileReader() {}
  FakeFileReader.prototype.readAsText = function (file) { this.result = file.text; this.onload(); };
  var local = {
    getItem: function (k) { return storage.has(k) ? storage.get(k) : null; },
    setItem: function (k, v) { if (failWrite) throw new Error('quota'); storage.set(k, v); },
    removeItem: function (k) { storage.delete(k); }
  };
  // Execute scripts in the same order as index.html. Expose instances only in the test copy.
  var marker = '  init();\n  window.VTM_READY = true;';
  var hook = '  init();\n  window.test = Object.assign({}, character, rules, shell, wiki, storage, events, arena, {setChar:function(c){session.ch=c}, getChar:function(){return session.ch}});\n  window.VTM_READY = true;';
  scripts.forEach(function (script) {
    var source = script.source;
    if (script.path === 'app.js') {
      check(source.includes(marker), 'Startup marker changed: update smoke test');
      source = source.replace(marker, hook);
    }
    try {
      new Function('window', 'document', 'localStorage', 'setTimeout', 'clearTimeout', 'FileReader', 'requestAnimationFrame', source)(
        win, doc, local, function () { return 1; }, function () {}, FakeFileReader, function (callback) { callback(); });
    } catch (error) {
      throw new Error('Failed to execute ' + script.path + ': ' + error.message);
    }
  });
  var data = win.VTM_DATA;
  check(data.WIKI.bloodlines.length === 45, 'Complete bloodline catalog');
  check(data.DISCIPLINE_LEVELS['Мощь'].find(function(p){return p[0].includes('Prowess');})[2].includes('испытание Крови'), 'V5 Potence rules not overwritten by V20');
  check(data.DISCIPLINE_LEVELS['Стойкость'].find(function(p){return p[0].includes('Resilience');})[2].includes('треку Здоровья'), 'V5 Fortitude rules not overwritten by V20');
  data.WIKI.bloodlines.forEach(function (row) {
    var p = data.BLOODLINE_PROFILE[row[0]];
    check(p && p.nickname && p.faction && p.origin && p.flaw && p.creation && p.lore && p.page, 'Complete profile: ' + row[0]);
    p.disciplines.forEach(function (entry) {
      entry.split('|').forEach(function (name) { check(data.WIKI.disciplines.some(function (item) { return item[0] === name; }), 'Discipline link: ' + name); });
    });
  });
  var bar = node('#tabbar').innerHTML;
  check((bar.match(/<svg /g) || []).length === 7, 'Seven local SVG navigation icons');
  check((bar.match(/data-tab=/g) || []).length === 7 && !bar.includes('data-tab="wiki"'), 'Bottom navigation keeps seven tabs and excludes Wiki');
  check(bar.includes('stroke="currentColor"') && bar.includes('aria-hidden="true"'), 'Themeable accessible SVG icons');
  check(win.VTM_READY === true, 'Fresh startup');
  var t = win.test, c = t.newChar();
  c.profile.generation = '8-е';
  c.disciplines = [{id:'initial', name:'Мощь', value:3}];
  t.setChar(c);
  c.freebies.active = true; c.freebies.snap = t.takeSnap();
  c.disciplines[0].value = 4;
  check(t.freebieInfo().spent === data.FREEBIE_COST.disc, 'Additional discipline dot');
  c.disciplines = [];
  check(t.freebieInfo().spent === 0, 'Removing initial dots must not grant freebie points');
  c.disciplines = [{id:'new', name:'Стойкость', value:2}];
  check(t.freebieInfo().spent === 2 * data.FREEBIE_COST.disc, 'New discipline dots');
  c.merits = [{id:'m', name:'Амбидекстр', value:0}];
  c.flaws = [{id:'f', name:'Коротышка', value:7}, {id:'custom', name:'Custom', value:7}];
  var info = t.freebieInfo();
  check(info.merits === 1 && info.flawsRaw === 8 && info.flaws === 7, 'Catalog costs and flaw limit');
  for (var i = 0; i < 20; i++) {
    t.rollBlood();
    check(c.bloodMax === 15 && c.perTurn === 3 && c.blood >= 1 && c.blood <= 10, '8th generation blood roll');
  }
  // Creation must never require a blood roll, nor mutate blood on entry.
  [0, 7, 15].forEach(function (value) {
    c.blood = value;
    t.setTab('create');
    var markup = node('#view').innerHTML;
    check(!markup.includes('Начальный запас крови') && !markup.includes('data-what="blood"') && !markup.includes('roll-blood'), 'No creation blood checklist or dice action');
    check(c.blood === value, 'Creation preserves blood at ' + value);
  });
  t.setTab('status');
  check(node('#view').innerHTML.includes('15/15') && node('#view').innerHTML.includes('Трата за ход'), 'Current blood and generation limits remain visible');
  check(t.generationBlood('13-е').join() === '10,1', '13th generation');
  var restored = t.normalize(JSON.parse(JSON.stringify(c)));
  t.setChar(restored);
  check(t.freebieInfo().spent === info.spent, 'Freebie balance survives export/import');
  check(restored.blood === c.blood && restored.bloodMax === 15, 'Blood survives export/import');

  var invalid = t.normalize(JSON.parse('{"profile":{"name":"Test","generation":"8-е","__proto__":{"bad":true}},"health":[1.5,-1,9,0,1,2,3],"image":"x\\" onerror=\\"bad","edition":"constructor","freebies":{"active":true,"snap":{}},"xpTotal":-20,"willpower":3,"willpowerTemp":10}'));
  check(invalid.edition === 'vtm' && invalid.bloodMax === 15, 'Invalid edition fallback');
  check(invalid.health.join() === '1,0,3,0,1,2,3', 'Health normalization');
  check(invalid.image === null && invalid.xpTotal === 0 && invalid.willpowerTemp === 3, 'Invalid fields');
  check(!invalid.freebies.active && !Object.prototype.bad, 'Malformed freebie snapshot and prototype protection');
  var dupe = t.normalize({ disciplines: [{id:'same',name:'A',value:1},{id:'same',name:'B',value:99},null] });
  check(dupe.disciplines.length === 2 && dupe.disciplines[0].id !== dupe.disciplines[1].id && dupe.disciplines[1].value === 10, 'Duplicate IDs and bounds');

  t.setChar(invalid);
  var tabs = ['profile','traits','adv','status','notes','create','dice','wiki','arena'];
  tabs.forEach(function (tab) {
    t.setTab(tab);
    check(node('#view').innerHTML.length > 100, 'Render ' + tab);
  });
  t.setTab('profile'); t.setTab('wiki');
  t.openWikiPage('clans', 'Гангрелы');
  t.openWikiPage('disciplines', 'Мощь');
  check(node('#view').innerHTML.includes('Дисциплина V5'), 'V5 label');
  t.backWiki();
  check(node('#view').innerHTML.includes('Гангрелы'), 'Wiki history');
  check(win.__back() && node('#view').innerHTML.includes('К листу персонажа'), 'Return to Wiki index');
  check(win.__back() && node('#view').innerHTML.includes('Профиль'), 'Return to character');
  var pages = 0;
  function page(category, name) {
    check(t.wikiDetailPage(category, name).length > 100, 'Wiki ' + category + ': ' + name);
    pages++;
  }
  ['clans','bloodlines','disciplines','backgrounds'].forEach(function (cat) {
    data.WIKI[cat].forEach(function (x) { page(cat, x[0]); });
  });
  data.WIKI.bloodlines.forEach(function (row) {
    var card = t.wikiDetailPage('bloodlines', row[0]);
    ['wiki-clan-hero','Происхождение','Клановые Дисциплины','Клановый изъян','Создание персонажа','Источник:'].forEach(function (part) {
      check(card.includes(part), row[0] + ': missing ' + part);
    });
  });
  data.MERITS.forEach(function (name) { page('merits', name); });
  data.FLAWS.forEach(function (name) { page('flaws', name); });
  data.THAUMATURGY_PATHS.forEach(function (p) { page('path', 'Тауматургия|' + p.name); });
  data.NECROMANCY_PATHS.forEach(function (p) { page('path', 'Некромантия|' + p.name); });
  ['Свободные очки','Стоимость развития за опыт','Выдача опыта'].forEach(function (p) { page('rules', p); });
  page('rituals','Тауматургические ритуалы');
  page('rituals','Некромантические ритуалы');
  [['Мощь',15],['Стойкость',20]].forEach(function (entry) {
    var powers = data.DISCIPLINE_LEVELS[entry[0]];
    check(powers.length === entry[1], 'V5 power count: ' + entry[0]);
    check(powers.every(function (p) { return p[2] && p[3] >= 1 && p[3] <= 5; }), 'V5 mechanics and dot levels');
    var html = t.wikiDetailPage('disciplines', entry[0]);
    check((html.match(/class="wiki-power-card"/g) || []).length === entry[1], 'All V5 powers rendered');
    check((html.match(/class="wiki-level-group"/g) || []).length === 5, 'V5 grouped into five levels');
  });
  // All named V20 elder powers plus the scaling options for Celerity/Flight.
  var elderCounts = {
    'Анимализм':[6,9], 'Величие':[6,9], 'Доминирование':[7,9], 'Затмение':[5,9],
    'Метаморфозы':[7,9], 'Помешательство':[5,9], 'Преображение':[5,9], 'Серпентис':[4,9],
    'Сокрытие':[7,9], 'Стремительность':[7,9], 'Упокоение':[8,9], 'Фантасмагория':[7,9],
    'Ясновидение':[7,9], 'Бардо':[4,9], 'Обеа':[4,9], 'Валерен':[1,6], 'Демонион':[4,9],
    'Мельпомения':[2,7], 'Мистификация':[3,8], 'Танатозис':[3,8], 'Темпорис':[4,9],
    'Полёт':[4,9], 'Огам':[1,6], 'Висцератика':[0,5], 'Спиритус':[0,5],
    'Сангвинус':[0,5], 'Чародейство':[0,5]
  };
  Object.keys(elderCounts).forEach(function (name) {
    var rows = data.DISCIPLINE_LEVELS[name];
    var dots = rows.map(function (row, i) { return row[3] || i + 1; });
    var elder = rows.filter(function (row, i) { return dots[i] > 5; });
    var max = Math.max.apply(null, dots);
    check(elder.length === elderCounts[name][0] && max === elderCounts[name][1], name + ': book level coverage');
    check(new Set(rows.map(function (row) { return row[0]; })).size === rows.length, name + ': duplicate powers');
    for (var dot = 1; dot <= max; dot++) check(dots.includes(dot), name + ': missing level ' + dot);
    check(elder.every(function (row) { return row[1] && row[2] && row[3] && (row[4] || data.ELDER_WIKI_PAGES[name]); }), name + ': elder mechanic and source');
    var html = t.wikiDetailPage('disciplines', name);
    check((html.match(/class="wiki-power-card"/g) || []).length === rows.length, name + ': all powers rendered');
    check((html.match(/class="wiki-level-group"/g) || []).length === max, name + ': all level groups rendered');
    check(html.includes('Уровни 1–' + max), name + ': level range visible');
    check((html.match(/class="wiki-power-source"/g) || []).length === elder.length, name + ': elder sources rendered');
  });
  check(data.DISCIPLINE_LEVELS['Помешательство'].some(function (row) { return row[0] === 'Саморазрушение' && row[3] === 8; }), 'Self-Destruction in Dementation');
  check(!data.DISCIPLINE_LEVELS['Доминирование'].some(function (row) { return row[0] === 'Саморазрушение'; }), 'Self-Destruction not in Dominate');
  check(t.wikiDetailPage('disciplines', 'Мортис').includes('Некромантия|Путь Мертвеца'), 'Mortis links to necromantic paths');
  t.onAct({getAttribute: function (k) { return k === 'data-act' ? 'roll-dice' : null; }});
  t.setTab('dice');
  check((node('#view').innerHTML.match(/class="die(?: |")/g) || []).length === 5, 'Dice render');
  check(t.persist() === true, 'Storage write');
  failWrite = true;
  check(t.persist() === false, 'Storage failure reported');
  var before = t.getChar();
  t.onAct({getAttribute: function (k) { return k === 'data-act' ? 'new' : null; }});
  check(t.getChar() === before, 'Do not discard unsaved character');
  failWrite = false;

  // Drive the registered event listeners rather than calling only private functions.
  function click(selector, attrs) {
    var target = {
      closest: function (query) { return selector === query ? target : null; },
      getAttribute: function (key) { return attrs[key] || null; }
    };
    listeners.click({target:target});
  }
  function bind(path, value) {
    listeners.change({type:'change', target:{
      value:value, getAttribute:function (key) { return key === 'data-bind' ? path : null; }
    }});
  }
  click('[data-act]', {'data-act':'new'});
  var first = t.getChar();
  bind('profile.name', 'Проверка');
  bind('profile.generation', '7-е');
  check(first.profile.name === 'Проверка' && first.bloodMax === 20 && first.perTurn === 4, 'Editor field binding');
  click('[data-tab]', {'data-tab':'status'});
  click('[data-act]', {'data-act':'add', 'data-key':'merits'});
  bind('merits.0.name', 'Амбидекстр');
  check(first.merits[0].value === 1, 'Catalog binding through events');
  click('[data-act]', {'data-act':'del', 'data-key':'merits', 'data-i':'0'});
  check(first.merits.length === 0, 'Remove list entry');
  click('[data-tab]', {'data-tab':'dice'});
  listeners.change({type:'change', target:{id:'diceCount', value:'9'}});
  click('[data-act]', {'data-act':'roll-dice'});
  check((node('#view').innerHTML.match(/class="die(?: |")/g) || []).length === 9, 'Dice count change through events');

  click('[data-act]', {'data-act':'dup'});
  var duplicate = t.getChar();
  check(first.id !== duplicate.id && duplicate.profile.name === 'Проверка (копия)', 'Duplicate character');
  // Arena navigation and a full duel use saved character copies, not editor data.
  t.renderDrawer();
  check(node('#drawer').innerHTML.includes('data-act="arena"'), 'Arena menu entry');
  var beforeArena=JSON.stringify(t.getChar());
  var beforeSaved=JSON.stringify(t.readChar(first.id));
  click('[data-act]', {'data-act':'arena'});
  check(node('#view').innerHTML.includes('Начать бой') && node('#tabbar').classList.contains('wiki-hidden'), 'Arena setup and hidden bottom bar');
  t.setField('character',0,first.id);t.setField('character',1,duplicate.id);
  t.setField('weapon',0,'sword');t.setField('weapon',1,'fist');
  click('[data-act]', {'data-act':'arena-start'});
  check(node('#view').innerHTML.includes('Журнал боя') && (node('#view').innerHTML.match(/class="arena-cell /g)||[]).length===14, 'Arena display: two seven-box tracks');
  click('[data-act]', {'data-act':'arena-step'});
  check(t.getArenaState().fight.round===1 && node('#view').innerHTML.includes('Ход 1'), 'One step in textual combat');
  click('[data-act]', {'data-act':'arena-finish'});
  check(t.getArenaState().fight.finished && node('#view').innerHTML.includes('Бой окончен'), 'Duel finishes within round limit');
  click('[data-act]', {'data-act':'arena-reset'});
  click('[data-act]', {'data-act':'arena-batch'});
  var stats=t.getArenaState().stats;
  check(stats && stats.count===200 && stats.wins[0]+stats.wins[1]+stats.draws===200, 'Batch probability derived from actual duels');
  check(JSON.stringify(t.getChar())===beforeArena && JSON.stringify(t.readChar(first.id))===beforeSaved, 'Arena never modifies saved sheets');
  click('[data-act]', {'data-act':'arena-exit'});
  check(!node('#tabbar').classList.contains('wiki-hidden'), 'Arena returns to character view');
  click('[data-act]', {'data-act':'save'});
  check(exported && JSON.parse(exported.content).character.id === duplicate.id, 'Export via Android bridge');
  var input = node('#fileJson');
  input.files = [{text:exported.content}];
  input.listeners.change.call(input);
  var imported = t.getChar();
  check(imported.id !== duplicate.id && imported.profile.name === duplicate.profile.name, 'Import via file input');
  t.loadSession();
  check(t.getChar().id === imported.id, 'Restore active character from localStorage');
  click('[data-act]', {'data-act':'open-char', 'data-id':first.id});
  check(t.getChar().id === first.id, 'Switch saved character');
  click('[data-act]', {'data-act':'ask-del-char', 'data-id':duplicate.id});
  click('[data-act]', {'data-act':'modal-ok'});
  check(t.charIds().indexOf(duplicate.id) === -1 && t.getChar().id === first.id, 'Delete confirmation across modules');

  var engine=win.VTM_MODULES.arenaEngine, disciplines=win.VTM_MODULES.arenaDisciplines;
  var seq=[.0,.5,.9], i=0;
  check(engine.dice(3,6,function(){return seq[i++];}).successes===1,'D10 ones cancel successes, tens count once');
  check(engine.dice(2,6,function(){return 0;}).botch,'Botch recognized');
  var ca=t.newChar(),cb=t.newChar();
  ca.attrs.strength=5; ca.attrs.dexterity=5; ca.abil.brawl=5;
  ca.disciplines=[{name:'Стремительность',value:3},{name:'Метаморфозы',value:2},{name:'Мощь',value:5},{name:'Стойкость',value:3}];
  var configs=[{weapon:'claws',tactic:'aggressive',armor:0,powers:{celerity:true,prowess:true,fist:true,toughness:true}},{weapon:'fist',tactic:'aggressive',armor:0,powers:{}}];
  var battle=engine.create(ca,cb,configs,{full:true},function(){return .99;});
  var a=battle.fighters[0], b=battle.fighters[1];
  engine.applyDamage(a,3,2);engine.applyDamage(a,3,1);
  check(a.health.join() === '2,2,2,1,1,1' && engine.penalty(a) === 5,'Mixed damage sorted and wound penalty');
  check(engine.heal(a,1)===1 && a.health.join()==='2,2,2,1,1' && a.blood===9,'Blood-limited healing of least severe wound');
  check(engine.heal(a,1)===0,'Generation limit respected');
  engine.applyDamage(a,2,1);check(a.status==='incapacitated','Seven light/lethal levels incapacitate');
  engine.applyDamage(a,1,1);check(a.status==='torpor','Excess normal damage can cause torpor');
  engine.applyDamage(a,1,3);check(a.status==='dead','Aggravated damage on incapacitated vampire');
  check(ca.health.every(function(v){return v===0;}) && ca.blood===10,'Engine isolates originals');
  battle=engine.create(ca,cb,configs,{full:true},function(){return .99;});
  a=battle.fighters[0];
  engine.advance(battle);
  check(a.active.claws && a.blood===9,'Claw activation consumes one blood and one turn');
  check(win.VTM_MODULES.arenaWeapon('sword').bonus===2&&win.VTM_MODULES.arenaWeapon('rifle').fixed===8,'V20 weapon table');
  a.active.prowess=true;a.active.toughness=true;a.active.fist=true;
  check(disciplines.attackProfile(a,win.VTM_MODULES.arenaWeapon('fist')).bonus===5,'Explicit V5 Prowess adaptation');
  check(disciplines.attackProfile(a,win.VTM_MODULES.arenaWeapon('fist')).type===3,'Explicit V5 Fist conversion');
  check(disciplines.reduceDamage(a,5,2)===2 && disciplines.reduceDamage(a,5,3)===5,'Explicit Toughness excludes aggravated');
  a.spent=a.perTurn;a.blood=5;disciplines.turnCelerity(a,true,function(){});
  check(a.extra===2&&a.blood===3&&a.spent===a.perTurn,'Celerity exception to generation limit');
  while(!battle.finished)engine.advance(battle);
  check(battle.round<=engine.maxRounds,'Deterministic fight terminates');
  check(engine.create(ca,cb,configs,{full:false},function(){return .99;}).fighters[0].blood===ca.blood,'Current-resource mode');
  var expectedPowerCount=Object.values(data.DISCIPLINE_LEVELS).reduce(function(n,rows){return n+rows.length;},0)+data.THAUMATURGY_PATHS.concat(data.NECROMANCY_PATHS).reduce(function(n,p){return n+p.levels.length;},0);
  check(disciplines.catalog.length===expectedPowerCount,'All Wiki discipline and path levels indexed');
  check(new Set(disciplines.catalog.map(function(p){return p.id;})).size===expectedPowerCount,'Unique power identifiers');
  check(disciplines.catalog.filter(function(p){return p.group==='Величие';}).every(function(p){return p.mode==='manual';}),'Presence intentionally excluded');
  check(disciplines.catalog.some(function(p){return p.min===9&&p.mode==='buff';})&&disciplines.catalog.some(function(p){return p.group==='Тауматургия: Мановение Мысли'&&p.mode==='spell';}),'Elder and magical powers');
  var caster=t.newChar(), foe=t.newChar();
  caster.profile.generation='8-е';foe.profile.generation='13-е';caster.attrs.dexterity=5;caster.attrs.wits=5;caster.attrs.manipulation=4;caster.abil.intimidation=4;
  caster.disciplines=[{name:'Доминирование',value:1}];
  var cmds=[{weapon:'fist',tactic:'aggressive',powers:{command:true}},{weapon:'fist',tactic:'aggressive',powers:{}}];
  var duel=engine.create(caster,foe,cmds,{full:true},function(){return .99;});
  engine.advance(duel);
  check(duel.fighters[1].skipUntil===1&&duel.history[0].lines.some(function(l){return l.includes('действие пропущено из-за дисциплины');}),'Command: successful roll skips enemy action');
  engine.advance(duel);check(duel.fighters[0].plan.kind==='attack','Command cooldown allows attack');
  foe.profile.generation='4-е';
  duel=engine.create(caster,foe,cmds,{full:true},function(){return .99;});engine.advance(duel);
  check(duel.fighters[0].plan.kind==='attack','Dominate cannot target older generation');
  caster.disciplines=[{name:'Стойкость',value:1}];
  duel=engine.create(caster,foe,[{weapon:'fist',powers:{resilience:true}},cmds[1]],{full:true},function(){return .99;});
  check(duel.fighters[0].maxHealth===8,'V5 Resilience expands arena track');
  engine.applyDamage(duel.fighters[0],7,2);check(duel.fighters[0].status==='active','Extra health affects incapacitation');
  caster.disciplines=[{name:'Тауматургия: Путь Крови',value:5}];
  check(disciplines.available(caster,'bloodBoil')&&disciplines.available({disciplines:[{name:'Тауматургия|Путь Крови',value:5}]},'bloodTheft'),'Both path name formats');
  // Run every automatable power in an isolated deterministic duel plus a random batch.
  var automated=disciplines.catalog.filter(function(p){return !['manual','base','weapon','story'].includes(p.mode);});
  automated.forEach(function(p){
    var x=t.newChar(),y=t.newChar();x.profile.generation='4-е';x.bloodMax=40;x.blood=40;x.perTurn=10;x.willpower=10;
    Object.keys(x.attrs).forEach(function(k){x.attrs[k]=5;});Object.keys(x.abil).forEach(function(k){x.abil[k]=5;});
    x.disciplines=[{name:p.group,value:p.min}];
    var cfg={weapon:'fist',tactic:'aggressive',powers:{}};cfg.powers[p.id]=true;
    var f=engine.create(x,y,[cfg,cmds[1]],{full:true},function(){return .99;});
    while(!f.finished)engine.advance(f);
    check(f.round<=engine.maxRounds&&f.fighters.every(function(z){return Number.isFinite(z.blood)&&z.blood>=0&&z.will>=0;}),'Power loop: '+p.name);
  });
  var batch=engine.simulate(caster,foe,[{weapon:'fist',powers:{bloodBoil:true}},cmds[1]],{full:true},200);
  check(batch.wins[0]+batch.wins[1]+batch.draws===200,'Batch accounting with discipline');
  var traits=win.VTM_MODULES.arenaTraits;
  var big=t.newChar(),small=t.newChar();
  big.merits=[{name:'Гигант',value:4}];big.flaws=[{name:'Медленное заживление',value:3}];
  small.flaws=[{name:'Кровоточащая рана',value:4},{name:'Плохое зрение',value:3}];
  check(t.normalize(small).flaws.map(function(x){return x.value;}).join() === '4,3','Variable flaw costs preserved on normalization');
  var duel=engine.create(big,small,[{weapon:'fist',powers:{}},{weapon:'rifle',powers:{},correctedVision:true}],{full:true},function(){return .99;});
  check(duel.fighters[0].maxHealth===8&&duel.fighters[1].health.length===4,'Giant and severe bleeding wound');
  var giant=duel.fighters[0];engine.applyDamage(giant,1,2);
  check(engine.heal(giant,1)===0&&giant.blood===9&&giant.healProgress===1,'Slow healing first instalment');
  giant.spent=0;check(engine.heal(giant,1)===1&&giant.blood===8,'Slow healing second instalment');
  check(traits.physicalDiff(duel.fighters[1],win.VTM_MODULES.arenaWeapon('rifle'))===2,'Severe poor vision cannot be corrected');
  caster.disciplines=[{name:'Доминирование',value:1}];foe.profile.generation='13-е';foe.flaws=[{name:'Слабоволие',value:3}];
  var fragile=engine.create(caster,foe,cmds,{full:true},function(){return .01;});
  engine.advance(fragile);
  check(fragile.history[0].lines.some(function(l){return l.includes('Слабоволие: Доминирование успешно автоматически');}),'Weak will command succeeds even without dice');
  caster.flaws=[{name:'Немота',value:4}];
  var mute=engine.create(caster,foe,cmds,{full:true},function(){return .99;});engine.advance(mute);
  check(mute.fighters[0].plan.kind==='attack','Muteness blocks verbal command');
  check(traits.traitList({merits:[{name:'Гигант',value:4},{name:'Боевик',value:1}]}).map(function(x){return x.automated;}).join()==='true,false','Noncombat merits explicitly differentiated');
  var stories=disciplines.catalog.filter(function(p){return p.mode==='story';});
  check(disciplines.catalog.every(function(p){return p.group==='Величие'||p.mode!=='manual';}),'No unclassified power outside Presence');
  stories.forEach(function(p){
    var x=t.newChar(),y=t.newChar();x.disciplines=[{name:p.group,value:p.min}];x.profile.generation='4-е';
    var cfg={weapon:'fist',powers:{},story:{}};cfg.powers[p.id]=true;cfg.story[p.id]={effect:'aim',amount:3};
    var f=engine.create(x,y,[cfg,cmds[1]],{},function(){return .99;});
    engine.advance(f);check(f.fighters[0].aim===3,'Story ruling executes for '+p.name);
    cfg.story[p.id]={effect:'story'};
    f=engine.create(x,y,[cfg,cmds[1]],{},function(){return .99;});engine.advance(f);
    check(f.fighters[0].used[p.id],'Story condition resolved for '+p.name);
  });
  function duelPower(group,name,other,settings){
    var p=disciplines.catalog.find(function(p){return p.group===group&&p.name.startsWith(name);});
    var x=t.newChar(),y=t.newChar();x.profile.generation='4-е';x.perTurn=10;x.willpower=8;x.attrs.dexterity=5;x.attrs.wits=5;
    x.disciplines=[{name:group,value:p.min}];var cfg={weapon:'fist',powers:{}};cfg.powers[p.id]=true;
    var right={weapon:'fist',powers:{}};
    if(other){y.perTurn=3;y.disciplines=[{name:'Мощь',value:5}];right.powers.earthshock=true;}
    var f=engine.create(x,y,[cfg,right],settings,function(){return .99;});engine.advance(f);return f;
  }
  check(duelPower('Стойкость','Самоуверенность').fighters[0].ward===1,'Mental ward starts at zero and increases');
  var rooted=duelPower('Стойкость','Упорство земли',true);
  check(rooted.fighters[0].anchor&&rooted.fighters[0].skipUntil===0&&rooted.history[0].lines.join().includes('удерживает'),'Anchor prevents Earth Shock');
  check(duelPower('Обеа','Око пастыря',false,{distance:'ranged'}).distance===10,'Barrier stops approach');
  check(!duelPower('Обеа','Око пастыря',false,{distance:'melee'}).fighters[0].barrier,'Barrier does not push away nearby foe');
  var powerTest=t.getChar();powerTest.disciplines=[{id:'one',name:'Анимализм',value:4}];t.setChar(powerTest);
  t.setField('character',0,powerTest.id);
  var story=stories.find(function(p){return p.name==='Поглощение духа';});
  t.setField('story:'+story.id+':effect',0,'aim');
  check(t.tabArena().includes('Величина / ходы')&&t.getArenaState().configs[0].powers[story.id],'Story controls render');
  t.setField('story:'+story.id+':effect',0,'');
  check(!t.getArenaState().configs[0].powers[story.id],'Clear story setting');
  return { tabs: tabs.length, wikiPages: pages, disciplinePowers:expectedPowerCount, automaticAndAdapted:automated.length,story:stories.length, eventFlows: 'passed', arena: 'passed', result: 'passed' };
}

if (typeof module !== 'undefined' && require.main === module) {
  var fs = require('node:fs'), path = require('node:path');
  var root = path.join(__dirname, '../app/src/main/assets/www');
  var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  var scripts = Array.from(html.matchAll(/<script\s+src="([^"]+)"\s*><\/script>/g), function (match) {
    var file = match[1];
    if (!/^(?:modules\/)?[a-z-]+\.js$/.test(file)) throw new Error('Unexpected non-local script: ' + file);
    return { path: file, source: fs.readFileSync(path.join(root, file), 'utf8') };
  });
  console.log(runSmoke(scripts));
}
if (typeof module !== 'undefined') module.exports = runSmoke;

