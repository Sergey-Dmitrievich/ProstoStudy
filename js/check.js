/* ==========================================================
   check.js — проверка ответов

   Что понимает поле ответа:
     числа      3   -2,5   0.5   1/2   (1+2)*3
     корни      sqrt(3)/2   5*sqrt(3)   5√3   √3/2   2sqrt(3)
     пи         pi/4   π/2   3pi
     степени    2^-1   x²
     функции    sin cos tg ctg arcsin arccos arctg ln exp abs
     градусы    60   60°   arccos(1/2)   (для задач с deg:true)
     «x = 7», «|a| = 5», «Ответ: 7» — всё до последнего «=» отбрасывается
     единицы в конце (см, ед., градусов) игнорируются
     векторы    3; 3; 1    (3; -1; 2)    3, 3, 1

   Типы задач (поле type):
     num     ans: число или строка-выражение ('sqrt(3)/2')
     angle   то же, но в градусах (можно писать и arccos(...))
     vec     ans: [1, 2, 3]  — координаты по порядку
     set     ans: [1, 5]     — числа в любом порядке (корни уравнения)
     choice  ans: номер правильного варианта (с нуля)
     dep     ans: true (линейно зависимы) / false (независимы)
     yn      ans: true (да) / false (нет)
     text    ans: 'слово' или ['слово1','слово2']
   Необязательные поля:
     tol     допуск (по умолчанию 0.005 для дробных, точное совпадение для целых)
     traps   [{ans:..., msg:'почему так не получается'}] — типичные ошибки
   ========================================================== */
(function () {
  'use strict';
  var EDU = window.EDU = window.EDU || {};
  var DEG = Math.PI / 180;

  /* ---------- допустимые функции и константы ---------- */
  var FN = {
    sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tg: Math.tan, tan: Math.tan,
    ctg: function (x) { return 1 / Math.tan(x); }, cot: function (x) { return 1 / Math.tan(x); },
    arcsin: Math.asin, arccos: Math.acos, arctg: Math.atan, arctan: Math.atan,
    ln: Math.log, lg: function (x) { return Math.log(x) / Math.LN10; },
    exp: Math.exp, abs: Math.abs
  };
  var CONST = { pi: Math.PI, e: Math.E, inf: Infinity };

  /* ---------- подготовка строки ---------- */
  function norm(s) {
    return String(s).toLowerCase()
      .replace(/[−–—]/g, '-').replace(/[·×∙⋅]/g, '*').replace(/[÷:]/g, '/')
      .replace(/π/g, 'pi').replace(/∞/g, 'inf').replace(/√/g, 'sqrt')
      .replace(/²/g, '^2').replace(/³/g, '^3')
      .replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function tokenize(s) {
    var toks = [], i = 0, m, ch, rest;
    while (i < s.length) {
      ch = s.charAt(i);
      if (ch === ' ') { i++; continue; }
      rest = s.slice(i);
      if ((m = /^(?:\d+(?:[.,]\d+)?|\.\d+)/.exec(rest))) {
        toks.push({ t: 'num', v: parseFloat(m[0].replace(',', '.')) });
        i += m[0].length;
      } else if ((m = /^[a-z]+/.exec(rest))) {
        toks.push({ t: 'id', v: m[0] });
        i += m[0].length;
      } else if ('+-*/^()°'.indexOf(ch) >= 0) {
        toks.push({ t: 'op', v: ch });
        i++;
      } else {
        throw new Error('символ ' + ch);
      }
    }
    return toks;
  }

  /* ---------- разбор выражения ---------- */
  function evalTokens(toks) {
    var p = 0;
    function isOp(v) { var t = toks[p]; return !!t && t.t === 'op' && t.v === v; }
    function startsAtom() {
      var t = toks[p];
      if (!t) return false;
      return t.t === 'num' || t.t === 'id' || (t.t === 'op' && t.v === '(');
    }
    function expr() {
      var v = term(), o, r;
      while (isOp('+') || isOp('-')) {
        o = toks[p++].v; r = term();
        v = (o === '+') ? v + r : v - r;
      }
      return v;
    }
    function term() {
      var v = unary(), prev, cur;
      for (;;) {
        if (isOp('*')) { p++; v *= unary(); }
        else if (isOp('/')) { p++; v /= unary(); }
        else if (startsAtom()) {
          prev = toks[p - 1]; cur = toks[p];
          if (prev.t === 'num' && cur.t === 'num') throw new Error('два числа подряд');
          v *= unary();                       // неявное умножение: 2sqrt(3), 3pi
        } else break;
      }
      return v;
    }
    function unary() {
      if (isOp('-')) { p++; return -unary(); }
      if (isOp('+')) { p++; return unary(); }
      return power();
    }
    function power() {
      var b = postfix();
      if (isOp('^')) { p++; return Math.pow(b, unary()); }
      return b;
    }
    function postfix() {
      var v = atom();
      while (isOp('°')) { p++; v = v * DEG; }
      return v;
    }
    function atom() {
      var t = toks[p++], v, a;
      if (!t) throw new Error('выражение оборвано');
      if (t.t === 'num') return t.v;
      if (t.t === 'op' && t.v === '(') {
        v = expr();
        if (!isOp(')')) throw new Error('нет закрывающей скобки');
        p++;
        return v;
      }
      if (t.t === 'id') {
        if (CONST.hasOwnProperty(t.v)) return CONST[t.v];
        if (FN.hasOwnProperty(t.v)) {
          if (isOp('(')) {
            p++; a = expr();
            if (!isOp(')')) throw new Error('нет закрывающей скобки');
            p++;
          } else {
            a = atom();                        // √3, sqrt3
          }
          return FN[t.v](a);
        }
        throw new Error('незнакомое слово ' + t.v);
      }
      throw new Error('лишний знак');
    }
    var res = expr();
    if (p !== toks.length) throw new Error('лишнее в конце');
    return res;
  }

  EDU.parseNum = function (input) {
    if (typeof input === 'number') return isNaN(input) ? null : input;
    try {
      var s = norm(input), eq = s.lastIndexOf('=');
      if (eq >= 0) s = s.slice(eq + 1);
      s = s.replace(/[.\s]+$/, '').replace(/^\s+/, '');
      if (!s) return null;
      var v = evalTokens(tokenize(s));
      return (typeof v === 'number' && !isNaN(v)) ? v : null;
    } catch (e) { return null; }
  };
  function toNum(x) { return typeof x === 'number' ? x : EDU.parseNum(x); }
  EDU.num = toNum;

  /* ---------- векторы ---------- */
  function splitTop(s, sep) {
    var out = [], d = 0, cur = '', i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charAt(i);
      if ('([{<'.indexOf(c) >= 0) d++;
      else if (')]}>'.indexOf(c) >= 0) d--;
      if (c === sep && d === 0) { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur);
    return out;
  }
  function stripBr(s) {
    var pairs = { '(': ')', '[': ']', '{': '}', '<': '>' }, d, ok, i, c;
    s = s.trim();
    while (s.length > 1 && pairs[s.charAt(0)] === s.charAt(s.length - 1)) {
      d = 0; ok = true;
      for (i = 0; i < s.length; i++) {
        c = s.charAt(i);
        if ('([{<'.indexOf(c) >= 0) d++;
        else if (')]}>'.indexOf(c) >= 0) d--;
        if (d === 0 && i < s.length - 1) { ok = false; break; }
      }
      if (!ok) break;
      s = s.slice(1, -1).trim();
    }
    return s;
  }
  function parseParts(parts) {
    var out = [], i, v;
    for (i = 0; i < parts.length; i++) {
      v = EDU.parseNum(parts[i]);
      if (v == null) return null;
      out.push(v);
    }
    return out;
  }
  EDU.parseVec = function (input, n) {
    var s = norm(input), eq = s.lastIndexOf('='), cands = [], pass, i, r, c;
    if (eq >= 0) s = s.slice(eq + 1);
    s = stripBr(s.replace(/[.\s]+$/, ''));
    if (!s) return null;
    if (splitTop(s, ';').length > 1) cands.push(splitTop(s, ';'));
    else { cands.push(splitTop(s, ',')); cands.push(s.split(/\s+/)); }
    for (pass = 0; pass < 2; pass++) {
      for (i = 0; i < cands.length; i++) {
        c = cands[i];
        if (pass === 0 && n && c.length !== n) continue;
        r = parseParts(c);
        if (r) return r;
      }
    }
    return null;
  };

  /* ---------- сравнение ---------- */
  function isInt(x) { return Math.abs(x - Math.round(x)) < 1e-9; }
  EDU.close = function (a, b, tol) {
    if (a === b) return true;
    if (!isFinite(a) || !isFinite(b)) return false;
    var t = isInt(b) ? 1e-6 : (tol == null ? 0.005 : tol);
    return Math.abs(a - b) <= t * Math.max(Math.abs(b), 1e-9) + 1e-9;
  };
  var close = EDU.close;
  function cmp(x, y) { return x - y; }
  function vecEq(a, b, tol, unordered) {
    var i;
    if (a.length !== b.length) return false;
    if (unordered) { a = a.slice().sort(cmp); b = b.slice().sort(cmp); }
    for (i = 0; i < a.length; i++) if (!close(a[i], b[i], tol)) return false;
    return true;
  }

  /* ---------- текст ---------- */
  EDU.normText = function (s) {
    return String(s).toLowerCase().replace(/ё/g, 'е')
      .replace(/[^a-zа-я0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  };
  function stripUnits(s) {
    return s.replace(/\s*(градусов|градуса|градус|град|рад|кв\.?\s*ед(?:иниц[а-я]*)?\.?|ед\.?|мм|см|км|м|кг|н|дж)[²³]?\.?\s*$/, '');
  }
  function pl(n, a, b, c) {
    var m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return a;
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return b;
    return c;
  }

  /* ---------- результаты ---------- */
  var PRAISE = ['Верно! ✅', 'Точно! ✅', 'Отлично, так и есть ✅', 'В точку! ✅', 'Правильно ✅'];
  var NOPE = ['Пока не то. Проверь вычисления; можно открыть «Подсказку».',
              'Не сошлось. Пройди решение по шагам ещё раз: ошибки обычно в знаках.',
              'Ответ другой. Попробуй пересчитать; если застрял, открой «Подсказку».'];
  var cnt = 0;
  function R(ok, kind, msg) { return { ok: ok, kind: kind, msg: msg }; }
  function good(task) { return R(true, 'ok', task.okMsg || PRAISE[(cnt++) % PRAISE.length]); }
  function bad(msg) { return R(false, 'bad', msg || NOPE[(cnt++) % NOPE.length]); }
  function fmtErr(msg) { return R(false, 'fmt', msg); }

  /* подсказки по типичным ошибкам */
  function trapMsg(task, val, isVec) {
    var tr = task.traps || [], i, t;
    for (i = 0; i < tr.length; i++) {
      t = tr[i];
      if (isVec) {
        if (Array.isArray(t.ans) && vecEq(val, t.ans.map(toNum), task.tol, false)) return t.msg;
      } else if (!Array.isArray(t.ans) && close(val, toNum(t.ans), task.tol)) {
        return t.msg;
      }
    }
    return null;
  }

  function numHint(val, exp, tol) {
    if (exp === 0) return null;
    if (close(-val, exp, tol)) return 'Само число верное, но знак не тот. Проверь знак.';
    if (close(val, exp * 2, tol)) return 'Получилось вдвое больше правильного. Может, забыл поделить на 2?';
    if (close(val, exp / 2, tol)) return 'Получилось вдвое меньше правильного. Не поделил ли лишний раз на 2?';
    var rel = Math.abs(val - exp) / Math.abs(exp);
    if (!isInt(exp) && rel < 0.03) return 'Очень близко, но не точно. Дай точный ответ (с корнем или дробью) или округли до 3 знаков.';
    return null;
  }

  /* ---------- проверка по типам ---------- */
  function judgeNum(task, input) {
    var exp = toNum(task.ans), deg = task.deg || task.type === 'angle';
    var s = String(input).toLowerCase();
    if (deg) s = s.replace(/°/g, '');
    s = stripUnits(s);
    var val = EDU.parseNum(s);
    if (val == null) return fmtErr('Не понял запись. Нужно одно число: например 5, 1/2, sqrt(3)/2 или 5*sqrt(3).');
    if (close(val, exp, task.tol)) return good(task);
    if (deg && close(val, exp * DEG, task.tol)) return good(task);
    var t = trapMsg(task, val, false);
    if (t) return bad(t);
    var h = numHint(val, exp, task.tol);
    return bad(h);
  }

  function judgeVec(task, input) {
    var exp = task.ans.map(toNum), n = exp.length, un = task.type === 'set';
    var v = EDU.parseVec(input, n);
    var sample = ['3', '−1', '2', '4', '5', '6'].slice(0, Math.min(n, 6)).join('; ');
    if (!v) return fmtErr('Не понял запись. Нужно ' + n + ' ' + pl(n, 'число', 'числа', 'чисел') + ' через «;», например: ' + sample);
    if (v.length !== n) return fmtErr('Нужно ровно ' + n + ' ' + pl(n, 'число', 'числа', 'чисел') + ', а у тебя ' + v.length + '.');
    if (vecEq(v, exp, task.tol, un)) return good(task);
    var t = trapMsg(task, v, true);
    if (t) return bad(t);
    var i, k = 0, okPos = [];
    if (vecEq(v.map(function (x) { return -x; }), exp, task.tol, un) && !exp.every(function (x) { return x === 0; })) {
      return bad('Все числа верные, но знаки противоположные. Проверь порядок: «конец минус начало» или порядок множителей.');
    }
    if (!un && vecEq(v, exp, task.tol, true)) {
      return bad('Числа верные, но стоят не на своих местах. Проверь порядок координат.');
    }
    if (!un) {
      for (i = 0; i < n; i++) if (close(v[i], exp[i], task.tol)) { k++; okPos.push('№' + (i + 1)); }
      if (k > 0 && k < n) return bad('Часть верна: правильные координаты ' + okPos.join(', ') + '. Остальные пересчитай.');
    }
    return bad();
  }

  function judgeChoice(task, input) {
    return (+input === +task.ans) ? good(task) : bad('Не тот вариант. Вернись к объяснению и подумай ещё раз.');
  }

  function judgeText(task, input) {
    var list = Array.isArray(task.ans) ? task.ans : [task.ans], n = EDU.normText(input), i;
    for (i = 0; i < list.length; i++) if (EDU.normText(list[i]) === n) return good(task);
    return bad('Не совпало. Проверь формулировку.');
  }

  function judgeDep(task, input) {
    var n = EDU.normText(input), val;
    if (/не\s*зависим/.test(n)) val = false;
    else if (/зависим/.test(n)) val = true;
    else return fmtErr('Напиши одним словом: «зависимы» или «независимы».');
    return val === !!task.ans ? good(task) : bad('Нет, наоборот. Вспомни: зависимы, если один вектор можно собрать из остальных.');
  }

  function judgeYN(task, input) {
    var s = norm(input).replace(/[\s.!]/g, ''), YES = ['да', 'верно', 'истина', 'true', 'yes', 'y', '+', 'д'],
        NO = ['нет', 'неверно', 'ложь', 'false', 'no', 'n', '-', 'н'], val;
    if (YES.indexOf(s) >= 0) val = true;
    else if (NO.indexOf(s) >= 0) val = false;
    else return fmtErr('Напиши «да» или «нет».');
    return val === !!task.ans ? good(task) : bad('Нет, ответ противоположный. Перечитай условие.');
  }

  /* главная функция: EDU.judge(задача, введённый ответ) → {ok, kind, msg}
     kind: 'ok' верно, 'bad' неверно, 'fmt' не понял запись (не считать ошибкой) */
  EDU.judge = function (task, input) {
    var type = task.type || 'num';
    if (type !== 'choice' && !String(input == null ? '' : input).trim()) return fmtErr('Впиши ответ в поле.');
    switch (type) {
      case 'num': case 'angle': return judgeNum(task, input);
      case 'vec': case 'set':   return judgeVec(task, input);
      case 'choice':            return judgeChoice(task, input);
      case 'text':              return judgeText(task, input);
      case 'dep':               return judgeDep(task, input);
      case 'yn':                return judgeYN(task, input);
    }
    return fmtErr('Неизвестный тип задачи: ' + type);
  };

  /* подпись под полем ввода: как писать ответ */
  EDU.fmtHint = function (task) {
    var type = task.type || 'num', n;
    switch (type) {
      case 'num':   return 'Формат: число, дробь (1/2), корень (sqrt(3)/2, 5*sqrt(3)) или π (pi/4). Запятую или точку можно любую.';
      case 'angle': return 'Ответ в градусах: 60 или 60°. Можно и arccos(1/2).';
      case 'vec':   n = task.ans.length;
                    return 'Формат: ' + n + ' ' + pl(n, 'число', 'числа', 'чисел') + ' через «;», например 3; −1; 2. Скобки можно не писать.';
      case 'set':   return 'Напиши числа через «;» в любом порядке.';
      case 'dep':   return 'Напиши: зависимы или независимы.';
      case 'yn':    return 'Напиши: да или нет.';
      case 'text':  return 'Напиши ответ словом.';
    }
    return '';
  };

  /* ---------- самопроверка: в консоли (F12) набери EDU.selfTest() ---------- */
  EDU.selfTest = function () {
    var fails = [], total = 0;
    function eqN(a, b) { return a === b || (a != null && b != null && Math.abs(a - b) < 1e-6); }
    function T(label, got, want) { total++; if (!eqN(got, want)) fails.push(label + ': получено ' + got + ', нужно ' + want); }
    [['1/2', 0.5], ['sqrt(3)/2', 0.8660254], ['5*sqrt(3)', 8.660254], ['5√3', 8.660254],
     ['2sqrt(3)', 3.4641016], ['-3', -3], ['−3,5', -3.5], ['pi/4', 0.7853982], ['2^-1', 0.5],
     ['x=7', 7], ['(1+2)*3', 9], ['3 4', null], ['1,2,3', null], ['sqrt3/2', 0.8660254],
     ['-2^2', -4], ['1/2pi', Math.PI / 2], ['|a|=5', 5], ['0.5', 0.5], ['5²', 25]
    ].forEach(function (c) { T('num ' + c[0], EDU.parseNum(c[0]), c[1]); });
    var v = EDU.parseVec('3; 3; 1', 3); T('vec1', v && v.join(), '3,3,1' === (v && v.join()) ? 0 : 1); 
    v = EDU.parseVec('(3, -1, 2)', 3); T('vec2', v && v.join(','), 0);
    function J(label, task, inp, want) { total++; var r = EDU.judge(task, inp); if (r.ok !== want) fails.push(label + ': ' + inp + ' → ' + r.msg); }
    J('j1', { type: 'num', ans: 'sqrt(3)/2' }, '0,866', true);
    J('j2', { type: 'num', ans: 7 }, 'x = 7', true);
    J('j3', { type: 'num', ans: 7 }, '8', false);
    J('j4', { type: 'vec', ans: [1, 2, 3] }, '(1; 2; 3)', true);
    J('j5', { type: 'vec', ans: [1, 2, 3] }, '1, 2, 3', true);
    J('j6', { type: 'vec', ans: [1.5, 2] }, '1,5 2', true);
    J('j7', { type: 'vec', ans: [1, 2, 3] }, '1; 2; 4', false);
    J('j8', { type: 'angle', ans: 60 }, 'arccos(1/2)', true);
    J('j9', { type: 'angle', ans: 60 }, '60°', true);
    J('j10', { type: 'dep', ans: true }, 'линейно зависимы', true);
    J('j11', { type: 'dep', ans: false }, 'независимы', true);
    J('j12', { type: 'set', ans: [2, 5] }, '5; 2', true);
    J('j13', { type: 'yn', ans: false }, 'Нет', true);
    J('j14', { type: 'num', ans: 12 }, '12 кв. ед.', true);
    J('j15', { type: 'choice', ans: 2 }, 2, true);
    var msg = fails.length ? ('❌ Ошибки (' + fails.length + ' из ' + total + '):\n' + fails.join('\n')) : ('✅ Все ' + total + ' проверок прошли');
    console.log(msg);
    return msg;
  };

})();