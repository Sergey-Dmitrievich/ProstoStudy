/* ==========================================================
   core.js — ядро платформы
   Хранит прогресс (решённые задачи, XP, флажки), считает ранги,
   показывает уведомления, умеет экспорт и импорт прогресса.
   Ничего не знает про предметы: настройки приходят из
   EDU.init({...}) со страницы предмета.
   ========================================================== */
(function () {
  'use strict';

  var EDU = window.EDU = window.EDU || {};

  var DEFAULT_RANKS = [[0, 'Новичок'], [100, 'Ученик'], [250, 'Практик'], [400, 'Эксперт'], [550, 'Мастер']];

  var cfg = { id: 'default', title: '', ranks: DEFAULT_RANKS };
  var key = 'edu_default_v1';
  var state = null;
  var memory = {};          // запасное хранилище, если localStorage не работает
  var memMode = false;
  var listeners = {};

  /* ---------------- мелкие помощники ---------------- */
  EDU.$ = function (s, root) { return (root || document).querySelector(s); };
  EDU.$$ = function (s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); };
  EDU.el = function (tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };
  EDU.esc = function (s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  };

  /* ---------------- события ---------------- */
  EDU.on = function (name, fn) { (listeners[name] = listeners[name] || []).push(fn); };
  function emit(name, data) {
    (listeners[name] || []).forEach(function (fn) {
      try { fn(data); } catch (e) { console.error(e); }
    });
  }
  EDU.emit = emit;

  /* ---------------- хранилище ---------------- */
  function lsGet(k) {
    if (memMode) return memory[k] === undefined ? null : memory[k];
    try { return localStorage.getItem(k); }
    catch (e) { memMode = true; return memory[k] === undefined ? null : memory[k]; }
  }
  function lsSet(k, v) {
    if (!memMode) {
      try { localStorage.setItem(k, v); return; }
      catch (e) { memMode = true; }
    }
    memory[k] = v;
  }
  EDU.storageIsTemporary = function () { return memMode; };

  function fresh() { return { v: 1, solved: {}, flags: {}, created: Date.now() }; }

  function load() {
    var raw = lsGet(key), s = null;
    if (raw) {
      try { s = JSON.parse(raw); } catch (e) { s = null; }
    }
    if (!s || typeof s !== 'object') s = fresh();
    if (!s.solved || typeof s.solved !== 'object') s.solved = {};
    if (!s.flags || typeof s.flags !== 'object') s.flags = {};
    return s;
  }
  function save() { lsSet(key, JSON.stringify(state)); }

  /* ---------------- инициализация ---------------- */
  EDU.init = function (opts) {
    opts = opts || {};
    cfg.id = opts.id || 'default';
    cfg.title = opts.title || '';
    cfg.ranks = (opts.ranks && opts.ranks.length) ? opts.ranks : DEFAULT_RANKS;
    key = 'edu_' + cfg.id + '_v1';
    state = load();
    emit('change', { init: true });
  };
  EDU.cfg = function () { return cfg; };
  function ensure() { if (!state) { state = load(); } }

  /* ---------------- реестр задач ----------------
     Каждая задача при создании регистрируется: id, глава, XP.
     Благодаря этому считаем «решено N из M» по главам. */
  EDU.tasks = {};
  EDU.reg = function (id, ch, xp) { EDU.tasks[id] = { ch: ch, xp: xp }; };
  EDU.chapterStats = function (ch) {
    ensure();
    var done = 0, total = 0, id;
    for (id in EDU.tasks) {
      if (EDU.tasks[id].ch === ch) {
        total++;
        if (state.solved[id]) done++;
      }
    }
    return { done: done, total: total };
  };

  /* ---------------- XP и решённые задачи ---------------- */
  EDU.isSolved = function (id) { ensure(); return !!state.solved[id]; };

  EDU.xp = function () {
    ensure();
    var sum = 0, id;
    for (id in state.solved) sum += (+state.solved[id] || 0);
    return sum;
  };

  EDU.count = function (prefix) {
    ensure();
    var n = 0, id;
    for (id in state.solved) if (id.indexOf(prefix || '') === 0) n++;
    return n;
  };

  /* Отметить задачу решённой. XP даётся один раз.
     Возвращает true, если задача решена впервые. */
  EDU.solve = function (id, xp) {
    ensure();
    if (state.solved[id]) return false;
    var before = EDU.rank().idx;
    state.solved[id] = xp || 0;
    save();
    if (xp) EDU.toast('+' + xp + ' XP');
    var after = EDU.rank();
    if (after.idx > before) EDU.toast('🔥 Новый ранг: ' + after.name, 'lvl');
    emit('change', { id: id });
    emit('solve', { id: id });
    return true;
  };

  /* Ранг по текущему XP */
  EDU.rank = function () {
    var xp = EDU.xp(), r = cfg.ranks, idx = 0, i;
    for (i = 0; i < r.length; i++) if (xp >= r[i][0]) idx = i;
    var from = r[idx][0];
    var next = r[idx + 1] ? r[idx + 1][0] : null;
    var pct = next == null ? 100 : Math.round((xp - from) / (next - from) * 100);
    return { idx: idx, name: r[idx][1], xp: xp, from: from, next: next, pct: pct,
             nextName: r[idx + 1] ? r[idx + 1][1] : null };
  };

  /* ---------------- флажки (чекбоксы плана, посещённые главы, прочее) ---------------- */
  EDU.flag = function (k, v) {
    ensure();
    if (v === undefined) return state.flags[k];
    if (v === null || v === false) delete state.flags[k];
    else state.flags[k] = v;
    save();
    emit('change', { flag: k });
  };

  /* ---------------- уведомления ---------------- */
  EDU.toast = function (msg, cls) {
    var box = EDU.$('.toasts');
    if (!box) {
      box = EDU.el('div', 'toasts');
      document.body.appendChild(box);
    }
    var t = EDU.el('div', 'toast' + (cls ? ' ' + cls : ''));
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3700);
  };

  /* ---------------- экспорт / импорт ---------------- */
  EDU.exportProgress = function () {
    ensure();
    var d = new Date();
    var stamp = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    var blob = new Blob([JSON.stringify({ app: 'edu', subject: cfg.id, data: state }, null, 1)],
                        { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'edu-' + cfg.id + '-progress-' + stamp + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    EDU.toast('💾 Прогресс сохранён в файл');
  };

  /* Импорт объединяет прогресс: решённые задачи добавляются к текущим,
     уже решённые остаются. Ничего не стирается. */
  EDU.importProgress = function () {
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var obj = JSON.parse(rd.result);
          if (!obj || obj.app !== 'edu' || !obj.data) throw new Error('формат');
          if (obj.subject !== cfg.id) {
            EDU.toast('⚠ Это прогресс другого предмета: ' + obj.subject);
            return;
          }
          ensure();
          var s = obj.data, id, n = 0;
          for (id in (s.solved || {})) {
            if (!state.solved[id]) { state.solved[id] = +s.solved[id] || 0; n++; }
          }
          for (id in (s.flags || {})) {
            if (state.flags[id] === undefined) state.flags[id] = s.flags[id];
          }
          save();
          emit('change', { imported: true });
          EDU.toast('✅ Загружено, новых задач: ' + n);
        } catch (e) {
          EDU.toast('⚠ Не удалось прочитать файл');
        }
      };
      rd.readAsText(f);
    };
    inp.click();
  };

  EDU.reset = function () {
    if (!confirm('Стереть весь прогресс по этому предмету? Это нельзя отменить.\n\nСовет: сначала нажми «Сохранить» (экспорт).')) return;
    state = fresh();
    save();
    emit('change', { reset: true });
    EDU.toast('Прогресс сброшен');
  };

})();