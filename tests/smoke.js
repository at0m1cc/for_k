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
  var hook = '  init();\n  window.test = Object.assign({}, character, rules, shell, wiki, storage, events, {setChar:function(c){session.ch=c}, getChar:function(){return session.ch}});\n  window.VTM_READY = true;';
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
  var tabs = ['profile','traits','adv','status','notes','create','dice','wiki'];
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

  return { tabs: tabs.length, wikiPages: pages, eventFlows: 'passed', result: 'passed' };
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

