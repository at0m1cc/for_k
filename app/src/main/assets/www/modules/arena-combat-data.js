/* V20 core, глава 6, стр. 299–301. Только игровые параметры, без реальных моделей оружия. */
(function (M) {
  'use strict';
  M.arenaWeapons = [
    {id:'fist', name:'Удар рукой', skill:'brawl', bonus:0, type:1, diff:6},
    {id:'kick', name:'Удар ногой', skill:'brawl', bonus:1, type:1, diff:7},
    {id:'claws', name:'Когти Зверя', skill:'brawl', bonus:1, type:3, diff:6, requires:'claws'},
    {id:'asp-tongue', name:'Язык аспида', skill:'brawl', bonus:0, type:3, diff:6, requires:'aspTongue'},
    {id:'club', name:'Дубинка', skill:'melee', bonus:1, type:1, diff:6},
    {id:'bat', name:'Бита', skill:'melee', bonus:2, type:1, diff:6},
    {id:'knife', name:'Нож', skill:'melee', bonus:1, type:2, diff:6},
    {id:'sword', name:'Меч', skill:'melee', bonus:2, type:2, diff:6},
    {id:'axe', name:'Топор', skill:'melee', bonus:3, type:2, diff:6},
    {id:'stake', name:'Кол (без прицеливания в сердце)', skill:'melee', bonus:1, type:2, diff:6},
    {id:'light-revolver', name:'Лёгкий револьвер', skill:'firearms', fixed:4, type:1, diff:6, ammo:6, rate:3},
    {id:'heavy-revolver', name:'Тяжёлый револьвер', skill:'firearms', fixed:6, type:1, diff:6, ammo:6, rate:2},
    {id:'light-pistol', name:'Лёгкий пистолет', skill:'firearms', fixed:4, type:1, diff:6, ammo:16, rate:4},
    {id:'heavy-pistol', name:'Тяжёлый пистолет', skill:'firearms', fixed:5, type:1, diff:6, ammo:14, rate:3},
    {id:'rifle', name:'Винтовка', skill:'firearms', fixed:8, type:1, diff:6, ammo:4, rate:1},
    {id:'light-smg', name:'Лёгкий пистолет-пулемёт', skill:'firearms', fixed:4, type:1, diff:6, ammo:18, rate:3},
    {id:'heavy-smg', name:'Тяжёлый пистолет-пулемёт', skill:'firearms', fixed:4, type:1, diff:6, ammo:31, rate:3},
    {id:'automatic', name:'Автомат', skill:'firearms', fixed:7, type:1, diff:6, ammo:31, rate:3},
    {id:'shotgun', name:'Дробовик', skill:'firearms', fixed:8, type:1, diff:6, ammo:6, rate:1},
    {id:'semi-shotgun', name:'Самозарядный дробовик', skill:'firearms', fixed:8, type:1, diff:6, ammo:7, rate:3},
    {id:'crossbow', name:'Арбалет', skill:'firearms', fixed:5, type:1, diff:6, ammo:1, rate:1, reload:5}
  ];
  M.arenaArmor = [{value:0,penalty:0},{value:1,penalty:0},{value:2,penalty:1},{value:3,penalty:1},{value:4,penalty:2},{value:5,penalty:3}];
  M.arenaWeapon = function (id) { return M.arenaWeapons.find(function(w){return w.id===id;}) || M.arenaWeapons[0]; };
})(window.VTM_MODULES);
