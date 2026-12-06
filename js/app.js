/* ==========================================================
   app.js — приложение: шапка, меню, главы, словарик, тренажёр, босс

   Страница предмета подключает все скрипты и в конце вызывает:

     EDU.start({
       id:'algebra',                    // ключ прогресса в браузере
       brand:'VECTOR//LAB', sub:'векторная алгебра',
       theme:'theme-algebra',           // класс из themes.css
       home:'../../index.html',         // ссылка «← Платформа»
       ranks:[[0,'Скаляр'],[80,'Вектор'], ...],
       fx:['→','×','λ','√'],            // символы фонового дождя
       glossary:[{s:'λ, μ', t:'Коэффициенты', d:'объяснение', k:'лямбда мю'}, ...],
       trainer:true,                    // false — без тренажёра
       boss:{ title:'Контрольная', goal:6, bonus:60, minutes:45,
              intro:'текст правил', tasks:[ {id:'K1', q:'...', ans:..., sol:...}, ... ] }
     });

   Boss можно задать и из файла главы: EDU.setBoss({...}).

   Глава может быть «особой» (лаборатория и т.п.):
     EDU.addChapter({id:'lab', num:'L', title:'Вектор-лаб', group:'Практика',
                     custom:true, render:function(box){ box.innerHTML='...'; }});
   Любая глава может иметь after:function(root){...} — вызывается после
   вставки страницы (для интерактива).

   Добавки к конструктору глав (B):
     B.plan('ключ', ['пункт 1','пункт 2'])   чекбоксы плана (запоминаются)
     B.dash()                                карточки прогресса по главам
     B.go('ch04', 'глава 4')                 ссылка на другую главу
   ========================================================== */
(function () {
  'use strict';
  var EDU = window.EDU = window.EDU || {};

  var cfg = null, current = null, main = null, side = null, bossDef = null;
  var lastIdx = null, reminded = false, errCount = 0;
  var trainerSum = null, bossUpd = null;

  /* ---------- мелкие помощники (не зависят от других файлов) ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function plain(s) { return String(s).replace(/§/g, '').replace(/<[^>]*>/g, ''); }
  function shuffle(a) {
    var i, j, t;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  var BL = /^\s*<(p|div|ul|ol|li|table|figure|svg|section|h[1-6]|hr|details|blockquote|pre)[\s>\/]/i;
  function cont(x) {
    if (x == null) return '';
    if (!Array.isArray(x)) x = [x];
    return x.map(function (a) {
      if (a == null || a === false) return '';
      if (Array.isArray(a)) return cont(a);
      a = String(a);
      return BL.test(a) ? a : '<p>' + EDU.fmt(a) + '</p>';
    }).join('');
  }

  /* ---------- проверка, что все файлы движка загрузились ---------- */
  function diagnose() {
    var need = [
      ['core.js', ['init', 'solve', 'rank', 'flag', 'toast', 'reg', 'isSolved', 'chapterStats']],
      ['mathkit.js', ['fmt', 'eq', 'mat', 'draw', 'vm']],
      ['check.js', ['judge', 'parseNum', 'fmtHint']],
      ['blocks.js', ['addChapter', 'addTask', 'buildAll', 'taskHTML', 'refreshTasks', 'B']],
      ['fx.js', ['fx']]
    ], bad = [];
    need.forEach(function (n) {
      var miss = n[1].filter(function (k) { return EDU[k] === undefined; });
      if (miss.length) bad.push('js/' + n[0] + ': не загрузился или вставлен не до конца (нет: ' + miss.join(', ') + ')');
    });
    return bad;
  }
  function fatal(list) {
    document.body.innerHTML = '<div style="max-width:760px;margin:60px auto;padding:24px;background:#2a1210;color:#ffd9d2;' +
      'border:2px solid #ff6b4a;border-radius:14px;font:17px/1.6 Segoe UI,Arial,sans-serif">' +
      '<h2 style="margin:0 0 12px">⚠ Страница не смогла запуститься</h2><ul>' +
      list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') +
      '</ul><p>Что делать: открой указанный файл и проверь, что код вставлен <b>целиком</b> (последняя строка должна быть <code>})();</code>), ' +
      'а имя файла и путь совпадают. Подробности: клавиша F12 → «Консоль».</p></div>';
  }

  /* ---------- стили самого приложения ---------- */
  function injectStyle() {
    if ($('#app-style')) return;
    var s = document.createElement('style');
    s.id = 'app-style';
    s.textContent = [
      '.mi .cnt{font-family:var(--mono);font-size:.72rem;color:var(--dim)}',
      '.mi.done .cnt{color:var(--good)}',
      '.top a.btn{text-decoration:none;display:inline-block}',
      '.planbox{margin:12px 0}',
      '.plan{display:flex;gap:10px;align-items:flex-start;padding:9px 13px;margin-bottom:7px;background:var(--panel);border:1px solid var(--line);border-radius:10px;cursor:pointer}',
      '.plan:hover{border-color:var(--accent)}',
      '.plan input{margin-top:.4em;accent-color:var(--accent);width:18px;height:18px;flex:none}',
      '.plan.on{border-color:var(--good);background:rgba(143,214,148,.06)}',
      '.plan.on span{opacity:.65;text-decoration:line-through}',
      '.dash{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:10px;margin:14px 0}',
      '.dcard{display:grid;gap:5px;text-align:left;font:inherit;color:var(--text);background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px 13px;cursor:pointer}',
      '.dcard:hover{border-color:var(--accent)}',
      '.dcard.ok{border-color:var(--good)}',
      '.dcard .dn{font-family:var(--mono);color:var(--accent);font-size:.8rem}',
      '.dcard .dt{font-size:.93rem;line-height:1.3}',
      '.dcard .dbar{height:5px;background:var(--bg2);border-radius:5px;overflow:hidden}',
      '.dcard .dbar i{display:block;height:100%;background:linear-gradient(90deg,var(--accent2),var(--accent))}',
      '.dcard .dc{font-family:var(--mono);font-size:.75rem;color:var(--dim)}',
      '.trbar,.bossbar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:14px 0}',
      '.bossbar{justify-content:space-between;font-size:1rem}',
      '.sel{background:var(--bg);color:var(--text);border:1px solid var(--line);border-radius:8px;padding:7px 10px;font:inherit;font-size:.92rem;max-width:100%}',
      '.sel:focus{outline:none;border-color:var(--accent)}',
      '.trcap{font-family:var(--mono);font-size:.78rem;color:var(--dim);margin:4px 0 4px 4px}',
      '.trwrap{margin-bottom:6px}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ---------- расширения конструктора глав ---------- */
  function extendB() {
    var B = EDU.B;
    B.plan = function (key, items) {
      return '<div class="planbox">' + items.map(function (t, i) {
        return '<label class="plan"><input type="checkbox" data-flag="plan:' + esc(key) + ':' + i + '"><span>' + EDU.fmt(t) + '</span></label>';
      }).join('') + '</div>';
    };
    B.dash = function () { return '<div class="dash" data-dash></div>'; };
    B.go = function (id, text) { return '<a href="#" data-ch="' + esc(id) + '">' + EDU.fmt(text) + '</a>'; };
  }

  /* ---------- прогресс главы для меню и карточек ---------- */
  function progressOf(d) {
    var r;
    if (d.id === 'trainer') {
      var all = EDU.allTasks(function (t) { return t.ch !== 'boss'; });
      return { done: all.filter(function (t) { return EDU.isSolved(t.id); }).length, total: all.length, ok: false };
    }
    r = EDU.chapterStats(d.id);
    if (d.id === 'boss') return { done: r.done, total: r.total, ok: EDU.isSolved('boss-pass') };
    if (r.total) return { done: r.done, total: r.total, ok: r.done === r.total };
    return { done: 0, total: 0, ok: !!EDU.flag('seen:' + d.id) };
  }

  /* ---------- шапка ---------- */
  function updateTop() {
    var r = EDU.rank(), a = $('#rankName'), f = $('#xpFill'), n = $('#xpNum');
    if (!a) return;
    a.textContent = '🔥 ' + r.name;
    f.style.width = r.pct + '%';
    n.textContent = r.next != null ? r.xp + ' / ' + r.next + ' XP' : r.xp + ' XP · максимум';
    $('#rankBox').title = r.next != null ? 'До ранга «' + r.nextName + '» ещё ' + (r.next - r.xp) + ' XP' : 'Высший ранг';
  }

  /* ---------- меню ---------- */
  function buildMenu() {
    var h = '', last = null;
    EDU.chapters.forEach(function (d) {
      var g = d.group || '';
      if (g && g !== last) { h += '<div class="mgrp">' + esc(g) + '</div>'; last = g; }
      h += '<button class="mi" data-ch="' + esc(d.id) + '"><span class="num">' + esc(d.num) + '</span>' +
           '<span class="name">' + EDU.fmt(d.title) + '</span><span class="cnt"></span><span class="chk">✓</span></button>';
    });
    side.innerHTML = h;
    refreshMenu();
  }
  function refreshMenu() {
    if (!side) return;
    $$('.mi', side).forEach(function (m) {
      var d = EDU.chapterById(m.getAttribute('data-ch'));
      if (!d) return;
      var p = progressOf(d);
      m.classList.toggle('done', p.ok);
      m.classList.toggle('active', d.id === current);
      $('.cnt', m).textContent = p.total ? p.done + '/' + p.total : '';
    });
  }

  /* ---------- карточки прогресса (B.dash) ---------- */
  function fillDash(root) {
    $$('[data-dash]', root || document).forEach(function (box) {
      box.innerHTML = EDU.chapters.map(function (d) {
        var p = progressOf(d), pct = p.total ? Math.round(p.done / p.total * 100) : (p.ok ? 100 : 0);
        return '<button class="dcard' + (p.ok ? ' ok' : '') + '" data-ch="' + esc(d.id) + '">' +
               '<span class="dn">' + esc(d.num) + (p.ok ? ' ✓' : '') + '</span><span class="dt">' + EDU.fmt(d.title) + '</span>' +
               '<span class="dbar"><i style="width:' + pct + '%"></i></span>' +
               '<span class="dc">' + (p.total ? p.done + ' из ' + p.total + ' задач' : (p.ok ? 'просмотрено' : 'не открыто')) + '</span></button>';
      }).join('');
    });
  }

  /* ---------- чекбоксы плана ---------- */
  function syncFlags(root) {
    $$('input[data-flag]', root).forEach(function (i) {
      i.checked = !!EDU.flag(i.getAttribute('data-flag'));
      if (i.parentNode) i.parentNode.classList.toggle('on', i.checked);
    });
  }

  /* ---------- бонус за квест, если все задачи решены (например, в тренажёре) ---------- */
  function settleQuests(root) {
    $$('.quest', root).forEach(function (q) {
      var tasks = $$('.task', q), bonus = +q.getAttribute('data-bonus') || 0, key = 'quest:' + q.id;
      if (!tasks.length || !bonus || EDU.isSolved(key)) return;
      if (tasks.every(function (t) { return t.classList.contains('done'); })) {
        EDU.solve(key, bonus);
        EDU.toast('🏆 Квест пройден! Бонус +' + bonus + ' XP', 'lvl');
      }
    });
  }

  /* ---------- открытие главы ---------- */
  function customHead(d) {
    return '<header class="chead"><div class="lvl">' + esc(d.lvl || ('Глава ' + d.num)) + (d.group ? ' · ' + esc(d.group) : '') +
           '</div><h1>' + EDU.fmt(d.title) + '</h1>' + (d.goal ? '<p class="goal"><b>Цель:</b> ' + EDU.fmt(d.goal) + '</p>' : '') + '</header>';
  }
  function pager(d) {
    var i = EDU.chapters.indexOf(d), p = EDU.chapters[i - 1], n = EDU.chapters[i + 1];
    return '<div class="pager">' +
      (p ? '<button class="btn ghost" data-ch="' + esc(p.id) + '">← ' + EDU.fmt(p.title) + '</button>' : '<span></span>') +
      (n ? '<button class="btn" data-ch="' + esc(n.id) + '">' + EDU.fmt(n.title) + ' →</button>' : '<span></span>') + '</div>';
  }
  function setHash(id) { try { history.replaceState(null, '', '#' + id); } catch (e) {} }

  function openChapter(id, o) {
    o = o || {};
    var d = EDU.chapterById(id), box;
    if (!d || !main) return false;
    current = d.id;
    trainerSum = null; bossUpd = null;
    if (d.custom) {
      main.innerHTML = customHead(d) + '<div id="cbox"></div>' + pager(d);
      box = $('#cbox', main);
      try { if (d.render) d.render(box, d); }
      catch (e) {
        console.error('Ошибка в главе ' + d.id, e);
        box.innerHTML = '<div class="block trap"><div class="bt">⚠️ Ошибка</div><p>Эта страница не собралась: ' + esc(e.message) + '. Подробности: F12 → «Консоль».</p></div>';
      }
    } else {
      main.innerHTML = EDU.chapterHTML(d) + pager(d);
      EDU.refreshTasks(main);
      settleQuests(main);
      if (d.after) {
        try { d.after(main, d); } catch (e2) { console.error('Ошибка after в главе ' + d.id, e2); }
      }
    }
    syncFlags(main);
    fillDash(main);
    if (!EDU.flag('seen:' + d.id)) EDU.flag('seen:' + d.id, 1);
    if (EDU.flag('last') !== d.id) EDU.flag('last', d.id);
    setHash(d.id);
    refreshMenu();
    var act = $('.mi.active', side);
    if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest' });
    if (!o.keep) window.scrollTo(0, 0);
    return true;
  }
  EDU.openChapter = openChapter;

  /* ==========================================================
     СЛОВАРИК
     ========================================================== */
  function renderGloss(q) {
    var box = $('#gl'), list = cfg.glossary || [];
    q = (q || '').toLowerCase().trim();
    list = list.filter(function (g) {
      return !q || (g.s + ' ' + g.t + ' ' + g.d + ' ' + (g.k || '')).toLowerCase().indexOf(q) >= 0;
    });
    box.innerHTML = list.length ? list.map(function (g) {
      return '<div class="gi"><div class="gs">' + EDU.fmt(g.s) + '</div><div class="gt"><b>' + EDU.fmt(g.t) + '</b><span>' + EDU.fmt(g.d) + '</span></div></div>';
    }).join('') : '<p class="dim" style="padding:14px 0">Ничего не нашлось. Попробуй другое слово, например «угол», «лямбда» или «скобки».</p>';
  }
  function toggleGloss(open) {
    var g = $('#gloss');
    if (!g) return;
    var on = open == null ? !g.classList.contains('open') : open;
    g.classList.toggle('open', on);
    if (on) { renderGloss($('#gq').value); setTimeout(function () { $('#gq').focus(); }, 250); }
  }

  /* ==========================================================
     ТРЕНАЖЁР: все задачи всех глав с фильтрами
     ========================================================== */
  function renderTrainer(root) {
    var all = EDU.allTasks(function (t) { return t.ch !== 'boss'; });
    var chs = EDU.chapters.filter(function (d) { return !d.custom && EDU.chapterStats(d.id).total > 0; });
    var st = { ch: 'all', status: 'todo', order: 'seq', shown: 0, list: [] };

    root.innerHTML =
      '<div class="block simple"><div class="bt">⚡ Как работает тренажёр</div>' +
      '<p>Здесь собраны <b>все задачи всех глав</b>. Выбери главу и режим:</p>' +
      '<ul><li><b>Только нерешённые</b>: закрыть пробелы.</li>' +
      '<li><b>Только решённые + вперемешку</b>: повторять пройденное (очки за повтор не даются, они только за новые задачи).</li>' +
      '<li>Кнопка <b>«Повторить 10 решённых»</b> делает это одним нажатием.</li></ul></div>' +
      '<div class="trbar">' +
      '<select class="sel" id="trCh">' +
        '<option value="all">Все главы</option>' +
        chs.map(function (d) { return '<option value="' + esc(d.id) + '">' + esc(d.num + '. ' + plain(d.title)) + '</option>'; }).join('') + '</select>' +
      '<select class="sel" id="trSt"><option value="todo">Только нерешённые</option><option value="all">Все задачи</option>' +
        '<option value="done">Только решённые</option><option value="rev">Только на повторение</option></select>' +
      '<select class="sel" id="trOr"><option value="seq">По порядку</option><option value="rand">Вперемешку</option></select>' +
      '<button class="btn ghost sm" id="trRand">🎲 Перемешать</button>' +
      '<button class="btn sm" id="trRev">🔁 Повторить 10 решённых</button></div>' +
      '<p class="dim" id="trsum"></p><div id="trlist"></div><div class="center" id="trmore" style="margin-top:14px"></div>';

    function summary() {
      var el = $('#trsum', root);
      if (!el) return;
      var inSel = st.list.filter(function (t) { return EDU.isSolved(t.id); }).length;
      var tot = all.filter(function (t) { return EDU.isSolved(t.id); }).length;
      el.textContent = 'В выборке задач: ' + st.list.length + ' (из них решено: ' + inSel + '). Всего решено: ' + tot + ' из ' + all.length + '.';
    }
    trainerSum = summary;

    function more() {
      var box = $('#trlist', root), from = st.shown, to = Math.min(st.list.length, from + 10), h = '', i, t, d, mb;
      for (i = from; i < to; i++) {
        t = st.list[i]; d = EDU.chapterById(t.ch);
        h += '<div class="trwrap"><div class="trcap">' + (d ? 'гл. ' + esc(d.num) + ' · ' + esc(plain(d.title)) : '') + '</div>' + EDU.taskHTML(t) + '</div>';
      }
      if (!st.list.length) {
        h = '<div class="block remember"><div class="bt">🎉 Пусто</div><p>' +
            (st.status === 'todo' ? 'В этой выборке все задачи уже решены. Переключи на «Только решённые», чтобы повторить.' :
             st.status === 'done' ? 'Здесь пока нет решённых задач. Реши что-нибудь в главах или переключи фильтр.' : 'Задач по этому фильтру нет.') + '</p></div>';
      }
      box.insertAdjacentHTML('beforeend', h);
      st.shown = to;
      EDU.refreshTasks(box);
      if (st.status === 'done') {          // при повторении разрешаем отвечать на тесты заново
        $$('.trwrap', box).slice(from).forEach(function (w) {
          $$('.opt', w).forEach(function (o) { o.disabled = false; o.classList.remove('picked-ok'); });
        });
      }
      mb = $('#trmore', root);
      mb.innerHTML = st.list.length > to ? '<button class="btn ghost" id="trMoreBtn">Показать ещё (осталось ' + (st.list.length - to) + ')</button>' : '';
      if ($('#trMoreBtn', root)) $('#trMoreBtn', root).onclick = more;
      summary();
    }

    function compute() {
      var list = all.filter(function (t) {
        if (st.ch !== 'all' && t.ch !== st.ch) return false;
        var d = EDU.isSolved(t.id);
        if (st.status === 'todo' && d) return false;
        if (st.status === 'done' && !d) return false;
        if (st.status === 'rev' && !t.rev) return false;
        return true;
      });
      if (st.order === 'rand') shuffle(list);
      st.list = list; st.shown = 0;
      $('#trlist', root).innerHTML = '';
      more();
    }

    $('#trCh', root).onchange = function () { st.ch = this.value; compute(); };
    $('#trSt', root).onchange = function () { st.status = this.value; compute(); };
    $('#trOr', root).onchange = function () { st.order = this.value; compute(); };
    $('#trRand', root).onclick = function () { st.order = 'rand'; $('#trOr', root).value = 'rand'; compute(); };
    $('#trRev', root).onclick = function () {
      if (!all.some(function (t) { return EDU.isSolved(t.id); })) { EDU.toast('Пока нечего повторять: сначала реши несколько задач'); return; }
      st.status = 'done'; st.order = 'rand'; st.ch = 'all';
      $('#trSt', root).value = 'done'; $('#trOr', root).value = 'rand'; $('#trCh', root).value = 'all';
      compute();
      st.list = st.list.slice(0, 10);
      $('#trlist', root).innerHTML = ''; st.shown = 0; more();
    };
    compute();
  }

  /* ==========================================================
     БОСС: итоговая контрольная
     ========================================================== */
  function bossNeed() {
    var n = (bossDef.tasks || []).length;
    return bossDef.goal || Math.ceil(n * 0.75);
  }

  function renderBoss(root) {
    var b = bossDef, need = bossNeed();
    var tasks = (b.tasks || []).map(function (t) { return EDU.taskDB[t.id] || t; });
    var html = '<div class="block theorem"><div class="bt">👾 Правила</div>' +
      cont(b.intro || [
        'Это как настоящая контрольная: <b>подсказок нет</b>. Решай на бумаге, ответ вписывай в поле.',
        'Проверять ответ можно сколько угодно раз. Чтобы сдать, нужно решить <b>' + need + ' из ' + tasks.length + '</b>.',
        'Разборы открой после попытки (кнопка внизу). Решённые задачи с ошибкой в ходе решения лучше разобрать.'
      ]) + '</div>';
    html += '<div class="bossbar"><div id="bsStat"></div>' +
      (b.minutes ? '<div><button class="btn ghost sm" id="bsTimerBtn">⏱ Таймер на ' + b.minutes + ' мин</button> <span class="kbd" id="bsTimer">--:--</span></div>' : '') + '</div>';
    html += tasks.map(function (t) {
      var c = {}, k;
      for (k in t) if (Object.prototype.hasOwnProperty.call(t, k)) c[k] = t[k];
      c.hint = null; c.sol = null;
      return EDU.taskHTML(c);
    }).join('');
    html += '<div class="center" style="margin-top:20px"><button class="btn ghost" id="bsReveal">📖 Показать разборы</button></div><div id="bsSol" class="hidden"></div>';
    root.innerHTML = html;
    EDU.refreshTasks(root);

    bossUpd = function () {
      var el = $('#bsStat', root);
      if (!el) return;
      var n = tasks.filter(function (t) { return EDU.isSolved(t.id); }).length;
      el.innerHTML = '<b>Решено:</b> ' + n + ' из ' + tasks.length + ' · нужно ' + need +
        (EDU.isSolved('boss-pass') ? ' · <span class="ok">🏆 контрольная сдана!</span>' : '');
    };
    bossUpd();

    $('#bsReveal', root).onclick = function () {
      var box = $('#bsSol', root);
      if (box.classList.contains('hidden')) {
        var left = tasks.filter(function (t) { return !EDU.isSolved(t.id); }).length;
        if (left && !confirm('Ещё не решено задач: ' + left + '. Открыть разборы всё равно?')) return;
        if (!box.innerHTML) {
          box.innerHTML = tasks.map(function (t) {
            return '<div class="block example"><div class="bt">Разбор ' + esc(t.label || t.id) + '</div>' + cont(t.q) +
                   (t.sol ? (Array.isArray(t.sol) ? EDU.B.steps(t.sol) : cont(t.sol)) : '<p class="dim">Разбора для этой задачи нет.</p>') + '</div>';
          }).join('');
        }
        box.classList.remove('hidden');
        this.textContent = '🙈 Скрыть разборы';
      } else {
        box.classList.add('hidden');
        this.textContent = '📖 Показать разборы';
      }
    };

    var tb = $('#bsTimerBtn', root);
    if (tb) {
      var tm = null, left = 0, disp = $('#bsTimer', root);
      var show = function () {
        var m = Math.floor(left / 60), s = left % 60;
        disp.textContent = ('0' + m).slice(-2) + ':' + ('0' + s).slice(-2);
      };
      tb.onclick = function () {
        if (tm) { clearInterval(tm); tm = null; tb.textContent = '⏱ Таймер на ' + b.minutes + ' мин'; disp.textContent = '--:--'; return; }
        left = b.minutes * 60; show(); tb.textContent = '⏹ Остановить таймер';
        tm = setInterval(function () {
          if (!document.body.contains(disp)) { clearInterval(tm); return; }
          left--; show();
          if (left <= 0) {
            clearInterval(tm); tm = null; tb.textContent = '⏱ Таймер на ' + b.minutes + ' мин';
            EDU.toast('⏰ Время вышло! Можешь дорешать, но запомни, где застрял', 'lvl');
          }
        }, 1000);
      };
    }
  }

  /* ==========================================================
     ИНСТРУМЕНТЫ В КОНСОЛИ: EDU.stats()
     ========================================================== */
  EDU.stats = function () {
    var by = {}, tot = 0, xp = 0, bonus = 0;
    EDU.taskOrder.forEach(function (id) {
      var t = EDU.taskDB[id];
      if (!by[t.ch]) by[t.ch] = { задач: 0, xp: 0 };
      by[t.ch].задач++; by[t.ch].xp += t.xp; tot++; xp += t.xp;
    });
    EDU.chapters.forEach(function (d) {
      if (d._built) (d._built.body.match(/data-bonus="(\d+)"/g) || []).forEach(function (m) { bonus += +m.replace(/\D/g, ''); });
    });
    if (console.table) console.table(by);
    var msg = 'Задач: ' + tot + ' · XP за задачи: ' + xp + ' · бонусы за квесты: ' + bonus + ' · всего ≈ ' + (xp + bonus) + ' XP';
    console.log(msg);
    return msg;
  };

  /* ==========================================================
     ЗАПУСК
     ========================================================== */
  function buildDOM() {
    var root = document.getElementById('app');
    if (!root) { root = document.createElement('div'); root.id = 'app'; document.body.appendChild(root); }
    var home = cfg.home || '../../index.html';
    root.innerHTML =
      '<header class="top">' +
        '<a class="brand" href="' + esc(home) + '" style="text-decoration:none">' + esc(cfg.brand || cfg.title || 'EDU') +
          (cfg.sub ? '<small>' + esc(cfg.sub) + '</small>' : '') + '<span class="cur"></span></a>' +
        '<div class="rankbox" id="rankBox"><span class="rank" id="rankName"></span>' +
          '<div class="xpbar"><div class="fill" id="xpFill"></div></div><span class="xpnum" id="xpNum"></span></div>' +
        '<div class="tools">' +
          '<button class="btn ghost sm" data-tool="fx" id="fxBtn">🌧 Фон</button>' +
          '<button class="btn ghost sm" data-tool="export" title="Скачать файл с прогрессом">💾 Сохранить</button>' +
          '<button class="btn ghost sm" data-tool="import" title="Загрузить прогресс из файла">📂 Загрузить</button>' +
          '<button class="btn ghost sm" data-tool="reset">🗑 Сброс</button>' +
          '<a class="btn ghost sm" href="' + esc(home) + '">← Платформа</a>' +
        '</div>' +
      '</header>' +
      '<div class="layout"><nav class="side" id="side"></nav><main class="main" id="main"></main></div>' +
      ((cfg.glossary && cfg.glossary.length) ?
        '<button class="glossfab" data-tool="gloss">📖 Словарик</button>' +
        '<aside class="gloss" id="gloss"><div class="gh"><h3>📖 Словарик</h3><button class="btn ghost sm" data-tool="gloss">✕</button></div>' +
        '<input id="gq" type="text" placeholder="Найти значок или слово…" autocomplete="off"><div class="gl" id="gl"></div></aside>' : '');
    main = $('#main'); side = $('#side');
    var gq = $('#gq');
    if (gq) gq.addEventListener('input', function () { renderGloss(this.value); });
  }

  function bindEvents() {
    document.addEventListener('click', function (e) {
      var tg = e.target, c, t, b;
      if (!tg || !tg.closest) return;
      c = tg.closest('[data-ch]');
      if (c) { e.preventDefault(); toggleGloss(false); openChapter(c.getAttribute('data-ch')); return; }
      t = tg.closest('[data-tool]');
      if (!t) return;
      b = t.getAttribute('data-tool');
      if (b === 'fx') {
        var on = EDU.fx.toggle();
        t.textContent = '🌧 Фон: ' + (on ? 'вкл' : 'выкл');
      } else if (b === 'export') {
        EDU.exportProgress();
        EDU.flag('lastExport', EDU.count(''));
        reminded = false;
      } else if (b === 'import') EDU.importProgress();
      else if (b === 'reset') EDU.reset();
      else if (b === 'gloss') toggleGloss();
    });

    document.addEventListener('change', function (e) {
      var tg = e.target, k;
      if (tg && tg.getAttribute && (k = tg.getAttribute('data-flag'))) {
        EDU.flag(k, tg.checked ? 1 : null);
        if (tg.parentNode) tg.parentNode.classList.toggle('on', tg.checked);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') toggleGloss(false);
    });

    window.addEventListener('hashchange', function () {
      var id = (location.hash || '').replace('#', '');
      if (id && id !== current && EDU.chapterById(id)) openChapter(id);
    });

    EDU.on('change', function (e) {
      var r = EDU.rank();
      if (lastIdx != null && r.idx > lastIdx && EDU.fx && EDU.fx.burst) EDU.fx.burst();
      lastIdx = r.idx;
      updateTop();
      refreshMenu();
      if (e && (e.imported || e.reset) && current) { openChapter(current, { keep: true }); return; }
      if (main) fillDash(main);
      if (current === 'trainer' && trainerSum) trainerSum();
      if (current === 'boss' && bossUpd) bossUpd();
    });

    EDU.on('solve', function (e) {
      var t = EDU.taskDB[e.id], s, d, n, last;
      if (!t) return;
      if (t.ch === 'boss') {
        if (bossDef && EDU.chapterStats('boss').done >= bossNeed() && !EDU.isSolved('boss-pass')) {
          EDU.solve('boss-pass', bossDef.bonus == null ? 60 : bossDef.bonus);
          EDU.toast('🏆 Контрольная сдана!', 'lvl');
          if (EDU.fx && EDU.fx.burst) EDU.fx.burst();
        }
      } else {
        s = EDU.chapterStats(t.ch);
        if (s.total && s.done === s.total && !EDU.flag('chdone:' + t.ch)) {
          EDU.flag('chdone:' + t.ch, 1);
          d = EDU.chapterById(t.ch);
          EDU.toast('🎉 Глава пройдена: ' + (d ? plain(d.title) : t.ch), 'lvl');
          if (EDU.fx && EDU.fx.burst) EDU.fx.burst();
        }
      }
      n = EDU.count(''); last = +EDU.flag('lastExport') || 0;
      if (!reminded && n - last >= 30) {
        reminded = true;
        EDU.toast('💾 Ты решил много задач. Нажми «Сохранить» вверху: так прогресс не потеряется');
      }
    });

    window.addEventListener('error', function (ev) {
      if (errCount++ > 2 || !EDU.toast) return;
      var f = (ev.filename || '').split('/').pop();
      EDU.toast('⚠ Ошибка в коде: ' + (ev.message || '?') + ' (' + f + ':' + ev.lineno + ')');
    });
  }

  EDU.setBoss = function (def) { bossDef = def; };

  EDU.start = function (c) {
    cfg = c || {};
    var bad = diagnose();
    if (bad.length) { fatal(bad); return; }

    EDU.init({ id: cfg.id, title: cfg.title, ranks: cfg.ranks });
    document.title = (cfg.brand || cfg.title || 'EDU') + (cfg.sub ? ' — ' + cfg.sub : '');
    if (cfg.theme) document.body.classList.add(cfg.theme);
    injectStyle();
    extendB();
    if (cfg.boss) bossDef = cfg.boss;

    /* босс: его задачи регистрируются как отдельная «глава» boss */
    if (bossDef && bossDef.tasks) {
      bossDef.tasks.forEach(function (t) {
        if (t.xp == null) t.xp = bossDef.xp || 15;
        if (!t.label) t.label = t.id;
        EDU.addTask('boss', t);
      });
    }
    if (cfg.trainer !== false) {
      EDU.addChapter({
        id: 'trainer', num: '⚡', title: (cfg.trainer && cfg.trainer.title) || 'Тренажёр', group: 'Практика', lvl: 'Тренажёр',
        goal: 'закрепить и повторить: все задачи всех глав в одном месте', custom: true, render: renderTrainer
      });
    }
    if (bossDef) {
      EDU.addChapter({
        id: 'boss', num: '🏆', title: bossDef.title || 'Босс: контрольная', group: 'Финал', lvl: 'Финал',
        goal: 'сдать контрольную: решить ' + bossNeed() + ' из ' + (bossDef.tasks || []).length + ' без подсказок', custom: true, render: renderBoss
      });
    }

    buildDOM();
    if (EDU.fx) {
      EDU.fx.init(cfg.fx);
      $('#fxBtn').textContent = '🌧 Фон: ' + (EDU.fx.isOn() ? 'вкл' : 'выкл');
    }
    EDU.buildAll();
    lastIdx = EDU.rank().idx;
    buildMenu();
    updateTop();
    bindEvents();

    if (!EDU.chapters.filter(function (d) { return !d.custom; }).length) {
      main.innerHTML = '<div class="block trap"><div class="bt">⚠️ Нет глав</div><p>Ни одна глава не загрузилась. Проверь, что в <code>index.html</code> подключены файлы <code>part1.js … part4.js</code> до вызова <code>EDU.start</code> и что пути указаны верно.</p></div>';
      return;
    }
    if (EDU.storageIsTemporary()) {
      EDU.toast('⚠ Браузер не разрешает сохранять прогресс. Перед закрытием нажимай «Сохранить»');
    }
    var h = (location.hash || '').replace('#', ''), id;
    if (EDU.chapterById(h)) id = h;
    else if (EDU.chapterById(EDU.flag('last'))) id = EDU.flag('last');
    else id = EDU.chapters[0].id;
    openChapter(id);
  };

})();

/* =====================================================================
   Кнопка «На полный экран» / «Выйти из полного экрана»
   Вставить в самый конец js/app.js (работает на всех страницах предметов)
   ===================================================================== */
(function () {
  const root = document.documentElement;
  const reqFn = root.requestFullscreen || root.webkitRequestFullscreen || root.mozRequestFullScreen;
  if (!reqFn) return; // браузер не умеет — тогда кнопки не будет

  const isFS = () => !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement);

  const enter = () => {
    try { const p = reqFn.call(root); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  };
  const leave = () => {
    const f = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen;
    try { if (f) { const p = f.call(document); if (p && p.catch) p.catch(() => {}); } } catch (e) {}
  };

  /* стили только для «плавающего» варианта кнопки */
  const st = document.createElement('style');
  st.textContent =
    '#fsBtn.fsfloat{position:fixed;left:14px;bottom:14px;z-index:60;' +
    'background:var(--card,#1a130f);color:var(--accent,#ffb454);' +
    'border:1px solid var(--accent,#ffb454);border-radius:8px;padding:6px 12px;' +
    'font:inherit;font-size:13px;cursor:pointer;opacity:.85}' +
    '#fsBtn.fsfloat:hover{opacity:1}';
  document.head.appendChild(st);

  const btn = document.createElement('button');
  btn.id = 'fsBtn';
  btn.type = 'button';
  btn.className = 'btn ghost sm';

  const label = () => {
    btn.textContent = isFS() ? '✕ Выйти из полного экрана' : '⛶ На полный экран';
    btn.title = isFS() ? 'Вернуться в обычное окно (или нажми Esc)' : 'Развернуть страницу на весь экран';
  };
  btn.addEventListener('click', () => { isFS() ? leave() : enter(); });
  ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange'].forEach(ev =>
    document.addEventListener(ev, label));
  label();

  /* ставим кнопку в панель инструментов сверху; если её нет — в левый нижний угол */
  const place = () => {
    if (btn.isConnected) {
      const tools = document.querySelector('.tools');
      if (tools && btn.parentNode !== tools) { btn.classList.remove('fsfloat'); tools.appendChild(btn); }
      return;
    }
    const tools = document.querySelector('.tools');
    if (tools) { btn.classList.remove('fsfloat'); tools.appendChild(btn); }
    else if (document.body) { btn.classList.add('fsfloat'); document.body.appendChild(btn); }
  };

  const start = () => {
    place();
    // если страница перерисует верхнюю панель, кнопка вернётся на место
    new MutationObserver(place).observe(document.body, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();