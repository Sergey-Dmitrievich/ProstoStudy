/* ==========================================================
   blocks.js — «кирпичики» глав, задачи, квесты

   Глава пишется так (в файлах part1.js … part4.js):

     EDU.addChapter({
       id:'ch02', num:'02', title:'Линейные операции', group:'Основы',
       goal:'научиться складывать векторы и умножать их на число',
       build:function(B){
         return [
           B.simple('Текст простыми словами с §a§ и sqrt(3)'),
           B.sec('2.1 Сложение',
             'Обычный абзац: просто строка.',
             EDU.eq('§a§ + §b§ = §c§'),
             B.def('Определение', 'Текст определения...'),
             B.steps([{t:'Шаг 1', h:'что делаем'}, {t:'Шаг 2', h:'...'}]),
             EDU.draw(300,200).fig('подпись')),
           B.quest('Квест', 'Решай по порядку', [
             {id:'q2a', q:'Условие', type:'vec', ans:[1,2,3], hint:'...', sol:['шаг','шаг']}
           ])
         ];
       }
     });

   ПРАВИЛО ТЕКСТА: любая строка, которая НЕ начинается с блочного тега
   (<p> <div> <ul> <ol> <table> <figure> <svg> <section> <h3> <details>),
   считается абзацем и оборачивается в <p>. В ней работают §a§, a_1, x^2,
   sqrt(), =>, а также <b>…</b> и готовые EDU.m(...).
   ========================================================== */
(function () {
  'use strict';
  var EDU = window.EDU = window.EDU || {};
  var B = EDU.B = {};
  var cur = null;                     // глава, которая собирается прямо сейчас

  var BLOCK = /^\s*<(p|div|ul|ol|li|table|figure|svg|section|h[1-6]|hr|details|blockquote|pre)[\s>\/]/i;

  /* список содержимого → HTML */
  function C(list) {
    var out = '', i, a;
    if (list == null) return out;
    if (typeof list === 'string') list = [list];
    for (i = 0; i < list.length; i++) {
      a = list[i];
      if (a == null || a === false) continue;
      if (Array.isArray(a)) { out += C(a); continue; }
      a = String(a);
      out += BLOCK.test(a) ? a : '<p>' + EDU.fmt(a) + '</p>';
    }
    return out;
  }
  function rest(args, from) { return Array.prototype.slice.call(args, from); }
  function blk(cls, title, list) {
    return '<div class="block ' + cls + '">' + (title ? '<div class="bt">' + EDU.fmt(title) + '</div>' : '') + C(list) + '</div>';
  }
  function needCur(name) { if (!cur) throw new Error(name + ' вызван вне главы'); }

  /* ---------- блоки теории ---------- */
  B.simple   = function () { return blk('simple', '🧠 Простыми словами', arguments); };
  B.def      = function (t) { return blk('def', t || 'Определение', rest(arguments, 1)); };
  B.theorem  = function (t) { return blk('theorem', t || 'Теорема', rest(arguments, 1)); };
  B.example  = function (t) { return blk('example', t || 'Пример', rest(arguments, 1)); };
  B.trap     = function () { return blk('trap', '⚠️ Ловушка', arguments); };
  B.remember = function () { return blk('remember', '✅ Запомни', arguments); };
  B.geo      = function () { return blk('geo', '📐 Геометрический смысл', arguments); };
  B.why      = function () { return blk('why', '🎯 Зачем это нужно', arguments); };
  B.note     = function (t) { return blk('why', t, rest(arguments, 1)); };

  /* раскрывающийся блок (доказательства, «для любопытных») */
  B.fold = function (title) {
    return '<details class="block why"><summary style="cursor:pointer;font-weight:700;color:var(--c)">' + EDU.fmt(title) +
           '</summary><div style="margin-top:10px">' + C(rest(arguments, 1)) + '</div></details>';
  };

  /* раздел с заголовком (попадает в оглавление главы) */
  B.sec = function (title) {
    needCur('B.sec');
    var n = ++cur.sn, id = cur.id + '-s' + n;
    cur.toc.push({ id: id, title: title });
    return '<section class="sec" id="' + id + '"><h2>' + EDU.fmt(title) + '</h2>' + C(rest(arguments, 1)) + '</section>';
  };

  B.h3 = function (t) { return '<h3>' + EDU.fmt(t) + '</h3>'; };
  B.p  = function (t) { return '<p>' + EDU.fmt(t) + '</p>'; };
  B.ul = function (items) { return '<ul>' + items.map(function (x) { return '<li>' + EDU.fmt(x) + '</li>'; }).join('') + '</ul>'; };
  B.ol = function (items) { return '<ol>' + items.map(function (x) { return '<li>' + EDU.fmt(x) + '</li>'; }).join('') + '</ol>'; };

  /* формула отдельной строкой из готового HTML (матрицы, дроби, смесь) */
  B.eqh = function (html, left) { return '<div class="eq' + (left ? ' left' : '') + '">' + html + '</div>'; };
  B.eq = function (s, left) { return EDU.eq(s, left); };
  B.m  = function (s) { return EDU.m(s); };

  /* шаги: строка или {t:'заголовок шага', h:'содержимое или массив'} */
  B.steps = function (list) {
    return '<div class="steps">' + list.map(function (s) {
      if (typeof s === 'string' || Array.isArray(s)) return '<div class="step">' + C(s) + '</div>';
      return '<div class="step">' + (s.t ? '<span class="st">' + EDU.fmt(s.t) + '</span>' : '') + C(s.h) + '</div>';
    }).join('') + '</div>';
  };

  /* таблица: B.tbl(['Заголовок 1','Заголовок 2'], [['ячейка','ячейка'], ...]) */
  B.tbl = function (head, rows) {
    var h = '<div class="tblwrap"><table class="tbl">';
    if (head && head.length) h += '<thead><tr>' + head.map(function (c) { return '<th>' + EDU.fmt(c) + '</th>'; }).join('') + '</tr></thead>';
    h += '<tbody>' + rows.map(function (r) {
      return '<tr>' + r.map(function (c) { return '<td>' + EDU.fmt(c) + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table></div>';
    return h;
  };

  /* карточки и сетки */
  B.card = function (title) { return '<div class="card">' + (title ? '<h4>' + EDU.fmt(title) + '</h4>' : '') + C(rest(arguments, 1)) + '</div>'; };
  function grid(cls, args) {
    var items = (args.length === 1 && Array.isArray(args[0])) ? args[0] : rest(args, 0);
    return '<div class="' + cls + '">' + items.join('') + '</div>';
  }
  B.grid2 = function () { return grid('grid2', arguments); };
  B.grid3 = function () { return grid('grid3', arguments); };
  B.figs  = function () { return grid('figrow', arguments); };      // несколько рисунков в ряд

  /* рисунок: B.fig(EDU.draw(...)..., 'подпись') */
  B.fig = function (S, cap) {
    if (S && typeof S.fig === 'function') return S.fig(cap);
    return '<figure class="fig">' + S + (cap ? '<figcaption class="cap">' + EDU.fmt(cap) + '</figcaption>' : '') + '</figure>';
  };

  /* ссылка «сразу к квесту» */
  B.skip = function () {
    needCur('B.skip');
    return '<p class="skipq"><a href="#" data-scroll="' + cur.id + '-quest">⏩ Уже знаешь тему? Сразу к квесту</a></p>';
  };

  /* ==========================================================
     ЗАДАЧИ
     Поля задачи:
       id     уникальный номер ('q4a'); если не указан, сделается сам
       q      условие (строка или массив, как в блоках)
       type   num | angle | vec | set | choice | dep | yn | text  (см. check.js)
       ans    правильный ответ
       opts   варианты для choice: ['…','…']
       hint   подсказка (строка)
       sol    решение: строка или массив шагов [строка | {t,h}]
       fig    рисунок к условию (EDU.draw(...) или готовый HTML)
       rev    true или 'гл. 2' — задача на повторение (даёт 5 XP)
       xp     очки (по умолчанию 10, для повторения 5)
       tol, traps, deg, okMsg — см. check.js
     ========================================================== */
  EDU.taskDB = {};
  EDU.taskOrder = [];

  EDU.addTask = function (ch, t) {
    if (!t.id) throw new Error('у задачи нет id (глава ' + ch + ')');
    t.ch = ch;
    if (t.xp == null) t.xp = t.rev ? 5 : 10;
    if (EDU.taskDB[t.id] && EDU.taskDB[t.id] !== t) console.warn('Повтор номера задачи: ' + t.id);
    else if (!EDU.taskDB[t.id]) EDU.taskOrder.push(t.id);
    EDU.taskDB[t.id] = t;
    EDU.reg(t.id, ch, t.xp);
    return t;
  };
  EDU.allTasks = function (fn) {
    return EDU.taskOrder.map(function (id) { return EDU.taskDB[id]; }).filter(fn || function () { return true; });
  };

  var LET = ['А', 'Б', 'В', 'Г', 'Д', 'Е'];

  function solHTML(sol) {
    if (!sol) return '';
    return '<div class="sol hidden"><b>📖 Решение</b>' + (Array.isArray(sol) ? B.steps(sol) : C(sol)) + '</div>';
  }

  /* HTML одной задачи (используется и в квестах, и в тренажёре) */
  EDU.taskHTML = function (t) {
    var type = t.type || 'num', h, btns = '';
    h = '<div class="task" data-id="' + EDU.esc(t.id) + '">';
    h += '<div class="thead"><span class="tid">' + EDU.esc(t.label || t.id) + '</span>';
    if (t.rev) h += '<span class="trev">🔁 повторение' + (typeof t.rev === 'string' ? ' · ' + EDU.esc(t.rev) : '') + '</span>';
    h += '<span class="txp">+' + t.xp + ' XP</span></div>';
    h += '<div class="tq">' + C(t.q) + '</div>';
    if (t.fig) h += (typeof t.fig === 'object' && t.fig.fig) ? t.fig.fig(t.cap) : t.fig;

    if (t.hint) btns += '<button class="btn ghost sm" data-act="hint">💡 Подсказка</button>';
    if (t.sol)  btns += '<button class="btn ghost sm" data-act="sol">📖 Решение</button>';

    if (type === 'choice') {
      h += '<div class="opts">' + (t.opts || []).map(function (o, i) {
        return '<button class="opt" data-act="pick" data-i="' + i + '">' + LET[i] + ') ' + EDU.fmt(o) + '</button>';
      }).join('') + '</div>';
      if (btns) h += '<div class="trow">' + btns + '</div>';
    } else {
      h += '<div class="trow"><input class="ans" type="text" autocomplete="off" spellcheck="false" placeholder="' +
           EDU.esc(t.placeholder || 'Твой ответ') + '">' +
           '<button class="btn" data-act="check">Проверить</button>' + btns + '</div>';
      if (!t.nofmt) h += '<div class="fmt">' + EDU.esc(EDU.fmtHint(t)) + '</div>';
    }
    h += '<div class="fb"></div>';
    if (t.hint) h += '<div class="hint hidden"><b>💡 Подсказка</b>' + C(t.hint) + '</div>';
    h += solHTML(t.sol);
    return h + '</div>';
  };

  /* квест: B.quest('Название', 'пояснение', [задачи], {bonus:20, key:'b'}) */
  B.quest = function (title, sub, tasks, opts) {
    needCur('B.quest');
    opts = opts || {};
    var qid = cur.id + '-quest' + (opts.key || ''), bonus = opts.bonus == null ? 20 : opts.bonus, body = '';
    cur.toc.push({ id: qid, title: '🎯 ' + (opts.tocTitle || 'Квест') });
    tasks.forEach(function (t) {
      cur.tn++;
      if (!t.id) t.id = cur.id + '_' + cur.tn;
      if (!t.label) t.label = cur.nl + '.' + cur.tn;
      EDU.addTask(cur.id, t);
      body += EDU.taskHTML(t);
    });
    return '<section class="quest" id="' + qid + '" data-bonus="' + bonus + '" style="scroll-margin-top:80px">' +
           '<div class="qh"><h2>🎯 ' + EDU.fmt(title || 'Квест') + '</h2><span class="qcount">решено 0 / ' + tasks.length + '</span></div>' +
           (sub ? '<div class="qsub">' + EDU.fmt(sub) + '</div>' : '') +
           '<div class="qbar"><i></i></div>' + body +
           (bonus ? '<p class="dim" style="margin-top:10px;font-size:.9rem">Решишь все задачи — получишь бонус +' + bonus + ' XP.</p>' : '') +
           '</section>';
  };

  /* ==========================================================
     ГЛАВЫ
     ========================================================== */
  EDU.chapters = [];
  EDU.addChapter = function (def) {
    var i;
    for (i = 0; i < EDU.chapters.length; i++) {
      if (EDU.chapters[i].id === def.id) { EDU.chapters[i] = def; return def; }
    }
    EDU.chapters.push(def);
    return def;
  };
  EDU.chapterById = function (id) {
    var i;
    for (i = 0; i < EDU.chapters.length; i++) if (EDU.chapters[i].id === id) return EDU.chapters[i];
    return null;
  };

  /* собирает главу один раз; при ошибке в тексте главы показывает сообщение, а не ломает всё */
  EDU.buildChapter = function (def) {
    if (def._built) return def._built;
    var pn = parseInt(def.num, 10), body = '', toc, head;
    cur = { id: def.id, sn: 0, tn: 0, toc: [], nl: isNaN(pn) ? String(def.num || '') : String(pn) };
    try {
      body = C(def.build ? def.build(B) : '');
    } catch (e) {
      console.error('Ошибка в главе ' + def.id, e);
      body = blk('trap', 'Ошибка в главе', ['Глава ' + def.id + ' не собралась: ' + EDU.esc(e.message) + '. Открой консоль (F12): там подробности.']);
    }
    toc = cur.toc;
    cur = null;
    head = '<header class="chead"><div class="lvl">' + EDU.esc(def.lvl || ('Глава ' + def.num)) +
           (def.group ? ' · ' + EDU.esc(def.group) : '') + '</div><h1>' + EDU.fmt(def.title) + '</h1>' +
           (def.goal ? '<p class="goal"><b>Цель:</b> ' + EDU.fmt(def.goal) + '</p>' : '') +
           (toc.length ? '<div class="toc">' + toc.map(function (s) {
             return '<a href="#" data-scroll="' + s.id + '">' + EDU.fmt(s.title) + '</a>';
           }).join('') + '</div>' : '') + '</header>';
    def._built = { head: head, body: body, toc: toc };
    return def._built;
  };
  EDU.chapterHTML = function (def) { var b = EDU.buildChapter(def); return b.head + b.body; };
  EDU.buildAll = function () { EDU.chapters.forEach(function (d) { if (!d.custom) EDU.buildChapter(d); }); };

  /* ==========================================================
     ОБНОВЛЕНИЕ СОСТОЯНИЯ ЗАДАЧ НА СТРАНИЦЕ
     вызывать после вставки главы в страницу: EDU.refreshTasks(root)
     ========================================================== */
  function refreshQuest(q) {
    if (!q) return;
    var all = EDU.$$('.task', q), d = all.filter(function (x) { return x.classList.contains('done'); }).length;
    var cnt = EDU.$('.qcount', q), bar = EDU.$('.qbar>i', q);
    if (cnt) cnt.textContent = 'решено ' + d + ' / ' + all.length;
    if (bar) bar.style.width = (all.length ? Math.round(d / all.length * 100) : 0) + '%';
  }

  EDU.refreshTasks = function (root) {
    root = root || document;
    EDU.$$('.task', root).forEach(function (el) {
      var id = el.getAttribute('data-id'), t = EDU.taskDB[id], done = EDU.isSolved(id), fb = EDU.$('.fb', el);
      el.classList.toggle('done', done);
      if (done) {
        if (fb && !fb.textContent) { fb.className = 'fb ok'; fb.textContent = '✅ Уже решено'; }
        if (t && t.type === 'choice') {
          EDU.$$('.opt', el).forEach(function (o) {
            if (+o.getAttribute('data-i') === +t.ans) o.classList.add('picked-ok');
            o.disabled = true;
          });
        }
      }
    });
    EDU.$$('.quest', root).forEach(refreshQuest);
  };

  /* ==========================================================
     ОБРАБОТКА КЛИКОВ (одна на всю страницу)
     ========================================================== */
  function taskOf(node) {
    var el = node.closest ? node.closest('.task') : null;
    return el ? { el: el, t: EDU.taskDB[el.getAttribute('data-id')] } : null;
  }

  function showResult(x, res) {
    var el = x.el, t = x.t, fb = EDU.$('.fb', el), q;
    fb.style.color = '';
    if (res.kind === 'fmt') {                  // не поняли запись: это не ошибка
      fb.className = 'fb'; fb.style.color = 'var(--warn)'; fb.textContent = res.msg;
      return;
    }
    if (res.ok) {
      fb.className = 'fb ok'; fb.innerHTML = EDU.fmt(res.msg);
      el.classList.remove('wrong');
      EDU.solve(t.id, t.xp);
      el.classList.add('done');
      var sol = EDU.$('.sol', el);
      if (sol) sol.classList.remove('hidden');
      q = el.closest('.quest');
      refreshQuest(q);
      if (q) {
        var all = EDU.$$('.task', q), left = all.filter(function (a) { return !a.classList.contains('done'); }).length;
        var bonus = +q.getAttribute('data-bonus') || 0, key = 'quest:' + q.id;
        if (!left && bonus && !EDU.isSolved(key)) {
          EDU.solve(key, bonus);
          EDU.toast('🏆 Квест пройден! Бонус +' + bonus + ' XP', 'lvl');
        }
      }
    } else {
      fb.className = 'fb bad'; fb.innerHTML = EDU.fmt(res.msg);
      el.classList.add('wrong');
    }
  }

  function doCheck(x) {
    var inp = EDU.$('.ans', x.el);
    if (!inp || !x.t) return;
    showResult(x, EDU.judge(x.t, inp.value));
  }

  document.addEventListener('click', function (e) {
    var tg = e.target, b, x, sc, node;
    if (!tg || !tg.closest) return;
    sc = tg.closest('[data-scroll]');
    if (sc) {
      e.preventDefault();
      node = document.getElementById(sc.getAttribute('data-scroll'));
      if (node) node.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    b = tg.closest('[data-act]');
    if (!b) return;
    x = taskOf(b);
    if (!x || !x.t) return;
    switch (b.getAttribute('data-act')) {
      case 'check': doCheck(x); break;
      case 'hint':  var h = EDU.$('.hint', x.el); if (h) h.classList.toggle('hidden'); break;
      case 'sol':   var s = EDU.$('.sol', x.el);  if (s) s.classList.toggle('hidden'); break;
      case 'pick':
        var res = EDU.judge(x.t, +b.getAttribute('data-i'));
        if (res.ok) {
          b.classList.add('picked-ok');
          EDU.$$('.opt', x.el).forEach(function (o) { o.disabled = true; });
        } else {
          b.classList.add('picked-bad');
        }
        showResult(x, res);
        break;
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var tg = e.target;
    if (tg && tg.classList && tg.classList.contains('ans')) {
      var x = taskOf(tg);
      if (x) { e.preventDefault(); doCheck(x); }
    }
  });

  /* ==========================================================
     САМОПРОВЕРКА ЗАДАЧ: в консоли (F12) набери EDU.checkTasks()
     Подставляет в каждую задачу её же правильный ответ и смотрит,
     принимает ли его проверка. Ловит опечатки в ответах и форматах.
     ========================================================== */
  EDU.checkTasks = function () {
    var bad = [], warn = [], n = 0;
    EDU.taskOrder.forEach(function (id) {
      var t = EDU.taskDB[id], type = t.type || 'num', inp, r;
      n++;
      if (t.ans === undefined) { bad.push(id + ': нет ans'); return; }
      switch (type) {
        case 'vec': case 'set': inp = t.ans.join('; '); break;
        case 'dep': inp = t.ans ? 'зависимы' : 'независимы'; break;
        case 'yn':  inp = t.ans ? 'да' : 'нет'; break;
        case 'text': inp = Array.isArray(t.ans) ? t.ans[0] : t.ans; break;
        default: inp = t.ans;
      }
      if (type === 'choice' && (!t.opts || t.opts[t.ans] === undefined)) { bad.push(id + ': ans не указывает на вариант'); return; }
      r = EDU.judge(t, inp);
      if (!r.ok) bad.push(id + ' [' + type + '] свой ответ «' + inp + '» не принят: ' + r.msg);
      if (!t.sol) warn.push(id + ': нет решения');
      if (!t.hint) warn.push(id + ': нет подсказки');
    });
    var msg = (bad.length ? '❌ Проблемы (' + bad.length + ' из ' + n + '):\n' + bad.join('\n')
                          : '✅ Все ' + n + ' задач: правильные ответы принимаются') +
              (warn.length ? '\n⚠ Предупреждения (' + warn.length + '):\n' + warn.join('\n') : '');
    console.log(msg);
    return msg;
  };

})();