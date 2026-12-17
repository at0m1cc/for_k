/* Общие HTML-шаблоны полей, списков и треков. */
(function (modules) {
  'use strict';

  modules.createTemplates = function (D, session, utils) {
    var { esc, getp, num, clamp, own } = utils;

    function track(path, value, max, min, cls) {
      var h = '<span class="trk ' + (cls || '') + '" data-path="' + path + '" data-min="' + (min || 0) + '">';
      for (var i = 1; i <= max; i++) {
        h += '<button type="button" class="pip' + (i <= value ? ' on' : '') + '" data-v="' + i + '" aria-label="' + i + '"></button>';
      }
      return h + '</span>';
    }
    function traitRow(label, path, value, max, min) {
      return '<div class="trow' + (max > 5 ? ' wide' : '') + '"><span class="tl">' + esc(label) + '</span>' + track(path, value, max, min) + '</div>';
    }
    function stepper(path, val, min, max) {
      var a = ' data-act="step" data-path="' + path + '" data-min="' + min + '" data-max="' + max + '"';
      return '<span class="stepper"><button type="button"' + a + ' data-d="-1">−</button><b>' + val +
        '</b><button type="button"' + a + ' data-d="1">+</button></span>';
    }
    function optionHtml(v, l, cur) {
      return '<option value="' + esc(v) + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(l) + '</option>';
    }
    function selectField(label, path, options, o) {
      o = o || {};
      var cur = getp(session.ch, path);
      var found = false;
      var h = '<label class="fld"><span>' + esc(label) + '</span><select data-bind="' + path + '"' +
        (o.num ? ' data-num="1"' : '') + (o.rerender ? ' data-rerender="1"' : '') + '>';
      if (o.empty !== false) h += '<option value="">—</option>';
      options.forEach(function (opt) {
        if (opt && opt.group) {
          h += '<optgroup label="' + esc(opt.group) + '">';
          opt.items.forEach(function (it) { if (it === cur) found = true; h += optionHtml(it, it, cur); });
          h += '</optgroup>';
        } else {
          var v = Array.isArray(opt) ? opt[0] : opt;
          var l = Array.isArray(opt) ? opt[1] : opt;
          if (String(v) === String(cur)) found = true;
          h += optionHtml(v, l, cur);
        }
      });
      if (!found && cur !== '' && cur != null) h += optionHtml(cur, cur, cur);
      return h + '</select></label>';
    }
    function textField(label, path, o) {
      o = o || {};
      var v = getp(session.ch, path);
      if (o.num && !v) v = '';
      return '<label class="fld"><span>' + esc(label) + '</span><input type="text" data-bind="' + path + '"' +
        (o.num ? ' data-num="1" inputmode="numeric"' : '') + (o.list ? ' list="' + o.list + '"' : '') +
        ' value="' + esc(v) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + ' autocomplete="off"></label>';
    }
    function areaField(label, path, rows) {
      return '<label class="fld"><span>' + esc(label) + '</span><textarea data-bind="' + path + '" rows="' + (rows || 5) + '">' +
        esc(getp(session.ch, path)) + '</textarea></label>';
    }
    function listBlock(title, key, o) {
      var h = '<section class="card"><h2>' + esc(title) + '</h2>';
      session.ch[key].forEach(function (it, i) {
        var nameControl;
        if (o.freeText) {
          nameControl = '<input type="text" class="list-select" data-bind="' + key + '.' + i + '.name" list="' + esc(o.list || '') + '" placeholder="' + esc(o.ph || 'Своё название') + '" value="' + esc(it.name) + '" autocomplete="off">';
        } else if (o.options) {
          var current = it.name, exists = o.options.indexOf(current) >= 0;
          nameControl = '<select class="list-select" data-bind="' + key + '.' + i + '.name"><option value="">— выбрать —</option>' +
            o.options.map(function (name) { return optionHtml(name, name, current); }).join('') +
            (!exists && current ? optionHtml(current, current, current) : '') + '</select>';
        } else {
          nameControl = '<input type="text" data-bind="' + key + '.' + i + '.name" placeholder="' + esc(o.ph) + '" value="' + esc(it.name) + '" autocomplete="off">';
        }
        var catalogCost = null;
        if (key === 'merits' && Object.prototype.hasOwnProperty.call(D.MERIT_COSTS, it.name)) catalogCost = D.MERIT_COSTS[it.name];
        if (key === 'flaws' && Object.prototype.hasOwnProperty.call(D.FLAW_COSTS, it.name)) catalogCost = D.FLAW_COSTS[it.name];
        var variants=key==='flaws'&&D.FLAW_VARIANTS&&D.FLAW_VARIANTS[it.name];
        h += '<div class="lrow">' + nameControl +
          '<button type="button" class="del" data-act="del" data-key="' + key + '" data-i="' + i + '" aria-label="Удалить">×</button>' +
          '<div class="sub">' +
          (o.cost
            ? (catalogCost !== null
              ? (variants ? '<span class="tl" style="color:var(--mut)">Вариант</span><select data-bind="'+key+'.'+i+'.value" data-num="1" data-rerender="1">'+variants.map(function(n){return optionHtml(n,n+' очк.',it.value);}).join('')+'</select>' : '<span class="tl" style="color:var(--mut)">Стоимость</span><b>' + catalogCost + ' очк.</b>')
              : '<span class="tl" style="color:var(--mut)">Своя стоимость</span>' + stepper(key + '.' + i + '.value', it.value, 0, 7))
            : track(key + '.' + i + '.value', it.value, o.max, 0)) +
          '</div></div>';
      });
      h += '<button type="button" class="add" data-act="add" data-key="' + key + '">＋ Добавить</button></section>';
      return h;
    }

    return { track, traitRow, stepper, selectField, textField, areaField, listBlock };
  };
})(window.VTM_MODULES);

