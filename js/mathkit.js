/* ==========================================================
   mathkit.js — красивая запись формул и рисунки (без интернета)

   ТЕКСТОВАЯ РАЗМЕТКА (работает в EDU.fmt, EDU.m, EDU.eq и т.д.):
     §a§        вектор со стрелкой над буквой   (§AB§, §e_1§)
     a_1  a_{12}   нижний индекс
     x^2  x^{n}  x^-1   верхний индекс
     =>  <=>  ->  <=  >=  !=  +-  ~=  ...    →  ⇒ ⇔ → ≤ ≥ ≠ ± ≈ …
     sqrt(выражение)    корень (без вложенных скобок внутри)
   Знак «меньше» в тексте пиши как &lt; (иначе его примут за тег).
   В формулах (EDU.m, EDU.eq, EDU.f ...) все «-» становятся
   настоящим минусом «−», а «*» точкой «·».
   ========================================================== */
(function () {
  'use strict';
  var EDU = window.EDU = window.EDU || {};
  var DEG = Math.PI / 180;
  EDU.DEG = DEG;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* ---------- обработка текста: теги не трогаем, меняем только текст между ними ---------- */
  function mapText(s, fn) {
    var parts = String(s).split(/(<\/?[a-zA-Z][^<>]*>)/);
    for (var i = 0; i < parts.length; i += 2) parts[i] = fn(parts[i]);
    return parts.join('');
  }

  function symbols(t) {
    return t.replace(/<=>/g, '⇔').replace(/=>/g, '⇒').replace(/->/g, '→')
            .replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/!=/g, '≠')
            .replace(/\+-/g, '±').replace(/~=/g, '≈').replace(/\.\.\./g, '…');
  }

  function scripts(t) {
    var G = '\\u0391-\\u03c9';
    t = t.replace(/_\{([^{}]*)\}/g, '<sub>$1</sub>')
         .replace(new RegExp('_([A-Za-z0-9' + G + '])', 'g'), '<sub>$1</sub>');
    t = t.replace(/\^\{([^{}]*)\}/g, '<sup>$1</sup>')
         .replace(new RegExp('\\^([-\\u2212]?[A-Za-z0-9' + G + '])', 'g'), '<sup>$1</sup>');
    return t;
  }

  /* обычный текст: минус ставим только там, где это явно минус (« -5», «(-3», «=-2») */
  function proseText(t) {
    t = symbols(t);
    t = t.replace(/(^|[\s(\[;=+·,>×\/])-(?=[0-9A-Za-z(\u0391-\u03c9§])/g, '$1−')
         .replace(/(\s)-(?=\s)/g, '$1−')
         .replace(/(\s)\*(?=\s)/g, '$1·');
    return scripts(t);
  }

  var FUNCS = /\b(sin|cos|tg|ctg|arcsin|arccos|arctg|ln|lg|log|lim|max|min|det|pr|exp|const|dim|rang|sgn|mod)\b/g;

  /* формулы: все «-» → «−», слова sin/cos/... прямым шрифтом, цифры прямым шрифтом */
  function mathText(t) {
    t = symbols(t);
    t = t.replace(/-/g, '−').replace(/\*/g, '·');
    t = scripts(t);
    t = t.replace(FUNCS, '<span class="n">$1</span>');
    t = t.replace(/[0-9]+(?:[.,][0-9]+)?/g, '<span class="n">$&</span>');
    return t;
  }

  function prep(s, math) {
    s = String(s);
    // вектор §a§
    s = s.replace(/§([^§]+)§/g, function (_, x) {
      var base = x.replace(/_\{[^}]*\}|_./g, '');
      return '<span class="v' + (base.length > 1 ? ' l' : '') + '">' + x + '</span>';
    });
    // корень sqrt(...)
    var prev;
    do {
      prev = s;
      s = s.replace(/sqrt\(([^()]*)\)/g, '<span class="sqrt">√<span class="rad">$1</span></span>');
    } while (s !== prev);
    return mapText(s, math ? mathText : proseText);
  }

  /* ---------- публичные функции формул ---------- */
  EDU.fmt = function (s) { return prep(s, false); };           // обычный текст
  EDU.mm  = function (s) { return prep(s, true); };            // формула без обёртки
  EDU.m   = function (s) { return '<span class="m">' + prep(s, true) + '</span>'; };           // формула в строке
  EDU.eq  = function (s, left) {                                                               // формула отдельной строкой
    return '<div class="eq' + (left ? ' left' : '') + '"><span class="m">' + prep(s, true) + '</span></div>';
  };
  EDU.v   = function (s) { return prep('§' + s + '§', true); };                                // вектор
  EDU.hl  = function (s) { return '<span class="hl">'  + prep(s, true) + '</span>'; };         // красным
  EDU.hl2 = function (s) { return '<span class="hl2">' + prep(s, true) + '</span>'; };         // бирюзовым
  EDU.hl3 = function (s) { return '<span class="hl3">' + prep(s, true) + '</span>'; };         // жёлтым

  EDU.f = function (n, d) {                                                                    // дробь
    return '<span class="frac"><span class="fn">' + prep(n, true) + '</span><span class="fd">' + prep(d, true) + '</span></span>';
  };
  EDU.sq = function (x) {                                                                      // корень
    return '<span class="sqrt">√<span class="rad">' + prep(x, true) + '</span></span>';
  };

  /* число → строка с запятой и настоящим минусом */
  EDU.n = function (x, d) {
    if (d == null) d = 3;
    if (!isFinite(x)) return x > 0 ? '∞' : (x < 0 ? '−∞' : '?');
    var p = Math.pow(10, d), r = Math.round(x * p) / p;
    if (r === 0) r = 0;
    return String(r).replace('.', ',').replace('-', '−');
  };

  /* координаты: EDU.co(3,-1,2) → (3; −1; 2)  или EDU.co([3,-1,2]) */
  EDU.co = function () {
    var a = Array.prototype.slice.call(arguments);
    if (a.length === 1 && Array.isArray(a[0])) a = a[0];
    return '<span class="m">(' + a.map(function (x) {
      return typeof x === 'number' ? EDU.n(x) : prep(x, true);
    }).join('; ') + ')</span>';
  };

  /* матрица / определитель.
     rows: массив строк, например [[1,1,1,1],[1,2,4,-1]]
     o.aug   — вертикальная черта (true = перед последним столбцом, число = перед столбцом №)
     o.det   — рисовать как определитель (прямые палки)
     o.hl    — подсветка клеток ['0,0','1,2']  (строка,столбец с нуля)
     o.hlRow, o.hlCol — подсветить целую строку/столбец */
  EDU.mat = function (rows, o) {
    o = o || {};
    var cols = rows[0].length, hl = {}, any = false;
    (o.hl || []).forEach(function (k) { hl[k] = 1; any = true; });
    var augAt = o.aug === true ? cols - 1 : (typeof o.aug === 'number' ? o.aug : -1);
    if (o.hlRow != null || o.hlCol != null) any = true;
    var h = '<span class="mat' + (o.det ? ' det' : '') + (any ? ' red' : '') + '" style="--c:' + cols + '">';
    rows.forEach(function (r, i) {
      r.forEach(function (c, j) {
        var cls = [];
        if (j === augAt) cls.push('sepl');
        if (hl[i + ',' + j] || o.hlRow === i || o.hlCol === j) cls.push('hl');
        h += '<span' + (cls.length ? ' class="' + cls.join(' ') + '"' : '') + '><span class="m">' + prep(String(c), true) + '</span></span>';
      });
    });
    return h + '</span>';
  };
  EDU.det = function (rows, o) { o = o || {}; o.det = true; return EDU.mat(rows, o); };

  /* система уравнений с большой фигурной скобкой: EDU.sys(['x+y=1','x-y=3']) */
  EDU.sys = function (rows) {
    var n = rows.length;
    var h = '<span class="m" style="display:inline-flex;align-items:center;vertical-align:middle;margin:0 .3em">';
    h += '<span style="font-style:normal;font-size:' + (n * 1.1) + 'em;line-height:1;font-weight:100;color:var(--sand);margin-right:.2em">{</span>';
    h += '<span style="display:inline-flex;flex-direction:column;text-align:left;line-height:1.7">';
    rows.forEach(function (r) { h += '<span style="display:block;white-space:nowrap">' + prep(r, true) + '</span>'; });
    return h + '</span></span>';
  };

  /* ---------- числовая математика для векторов (тренажёры, лаборатория) ---------- */
  EDU.vm = {
    add: function (a, b) { return a.map(function (x, i) { return x + b[i]; }); },
    sub: function (a, b) { return a.map(function (x, i) { return x - b[i]; }); },
    mul: function (k, a) { return a.map(function (x) { return k * x; }); },
    dot: function (a, b) { var s = 0, i; for (i = 0; i < a.length; i++) s += a[i] * b[i]; return s; },
    len: function (a) { var s = 0, i; for (i = 0; i < a.length; i++) s += a[i] * a[i]; return Math.sqrt(s); },
    cross: function (a, b) {
      return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    },
    det2: function (a, b, c, d) { return a * d - b * c; },
    det3: function (a, b, c) { // строки a, b, c
      return a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
    },
    angle: function (a, b) { // в градусах
      var c = EDU.vm.dot(a, b) / (EDU.vm.len(a) * EDU.vm.len(b));
      return Math.acos(Math.max(-1, Math.min(1, c))) / DEG;
    }
  };

  /* ==========================================================
     РИСУНКИ (SVG)
     var s = EDU.draw(ширина, высота, {ox, oy, k});
       ox, oy — где на холсте начало координат (по умолчанию центр)
       k      — сколько пикселей в одной единице (по умолчанию 40)
     Дальше рисуем в обычных координатах (y вверх):
       s.grid(1)  s.axes({ticks:true})
       s.arrow(0,0, 3,2, {c:'accent', label:'a'})
       s.point(2,1,{label:'A'})  s.line(...)  s.dash(...)
       s.poly([[0,0],[2,0],[1,2]], {fill:'accent', op:.2})
       s.arc(0,0, 30, 0, 50, {label:'φ'})  s.right(0,0, 0, 12)
       s.text(1,1,'текст', {dx:5, dy:-5})  s.plot(f, a, b)
     3D (косая проекция, точки массивами [x,y,z]):
       s.axes3(3)  s.arrow3([0,0,0],[2,1,3],{label:'a'})
       s.point3([1,2,3],{label:'M'})  s.line3  s.poly3  s.text3
     Результат: s.svg() — сам рисунок, s.fig('подпись') — рисунок в рамке.
     Цвета: accent accent2 sand teal dim good bad warn text line
     ========================================================== */
  var COL = { accent: 'var(--accent)', accent2: 'var(--accent2)', sand: 'var(--sand)', teal: 'var(--teal)',
              dim: 'var(--dim)', good: 'var(--good)', bad: 'var(--bad)', warn: 'var(--warn)',
              text: 'var(--text)', line: 'var(--line)' };
  function col(c) { return c ? (COL[c] || c) : COL.text; }
  function r1(x) { return Math.round(x * 100) / 100; }

  /* текст для SVG с индексами: a_1, x^2 */
  function stext(str, size) {
    str = String(str).replace(/-/g, '−');
    var re = /([_^])(\{[^}]*\}|[^\s{])/g, last = 0, m, cur = 0, h = '', w = 0;
    function seg(txt, off) {
      if (!txt) return;
      var d = off - cur;
      h += '<tspan' + (d ? ' dy="' + d + '"' : '') + (off ? ' font-size="72%"' : '') + '>' + esc(txt) + '</tspan>';
      cur = off;
      w += txt.length * (off ? 0.72 : 1);
    }
    while ((m = re.exec(str))) {
      seg(str.slice(last, m.index), 0);
      var t = m[2];
      if (t.charAt(0) === '{') t = t.slice(1, -1);
      seg(t, m[1] === '_' ? size * 0.22 : -size * 0.4);
      last = re.lastIndex;
    }
    seg(str.slice(last), 0);
    return { h: h, w: w * size * 0.56 };
  }

  EDU.draw = function (w, h, o) {
    o = o || {};
    var ox = o.ox == null ? w / 2 : o.ox, oy = o.oy == null ? h / 2 : o.oy, k = o.k || 40;
    var out = [], S = {};
    function X(x) { return r1(ox + k * x); }
    function Y(y) { return r1(oy - k * y); }
    S.X = X; S.Y = Y;

    function stroke(c, wd, dash, op) {
      return 'fill:none;stroke:' + col(c) + ';stroke-width:' + (wd || 2) + ';stroke-linecap:round;stroke-linejoin:round' +
             (dash ? ';stroke-dasharray:' + dash : '') + (op != null ? ';opacity:' + op : '');
    }

    S.raw = function (s) { out.push(s); return S; };

    S.line = function (x1, y1, x2, y2, p) {
      p = p || {};
      out.push('<line x1="' + X(x1) + '" y1="' + Y(y1) + '" x2="' + X(x2) + '" y2="' + Y(y2) + '" style="' + stroke(p.c, p.w, p.dash, p.op) + '"/>');
      return S;
    };
    S.dash = function (x1, y1, x2, y2, c) { return S.line(x1, y1, x2, y2, { c: c || 'dim', w: 1.6, dash: '6 5' }); };

    /* текст в пикселях */
    S.textpx = function (px, py, str, p) {
      p = p || {};
      var size = p.size || 17, anc = p.anchor || 'middle', t = stext(str, size);
      out.push('<text x="' + r1(px) + '" y="' + r1(py) + '" text-anchor="' + anc + '" font-size="' + size +
               '" style="fill:' + col(p.c || 'text') + ';font-family:var(--math);font-style:' + (p.up ? 'normal' : 'italic') +
               (p.bold ? ';font-weight:700' : '') + '">' + t.h + '</text>');
      if (p.vec) {
        var x1 = px - t.w / 2, x2 = px + t.w / 2;
        if (anc === 'start') { x1 = px; x2 = px + t.w; } else if (anc === 'end') { x1 = px - t.w; x2 = px; }
        var ay = py - size * 0.95;
        out.push('<path d="M' + r1(x1) + ' ' + r1(ay) + 'L' + r1(x2) + ' ' + r1(ay) +
                 'M' + r1(x2 - 4) + ' ' + r1(ay - 3) + 'L' + r1(x2) + ' ' + r1(ay) + 'L' + r1(x2 - 4) + ' ' + r1(ay + 3) +
                 '" style="' + stroke(p.vc || 'accent', 1.5) + '"/>');
      }
      return S;
    };
    /* текст в координатах (dx, dy — сдвиг в пикселях) */
    S.text = function (x, y, str, p) {
      p = p || {};
      return S.textpx(X(x) + (p.dx || 0), Y(y) + (p.dy || 0), str, p);
    };

    /* стрелка-вектор. label ставится у кончика (lp:'mid' — посередине, side:-1 — с другой стороны) */
    S.arrow = function (x1, y1, x2, y2, p) {
      p = p || {};
      var c = p.c || 'accent', wd = p.w || 3, hd = p.head || 12;
      var px1 = ox + k * x1, py1 = oy - k * y1, px2 = ox + k * x2, py2 = oy - k * y2;
      var dx = px2 - px1, dy = py2 - py1, L = Math.sqrt(dx * dx + dy * dy);
      if (L < 1) return S;
      var ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
      var hh = Math.min(hd, L * 0.6), bx = px2 - ux * hh, by = py2 - uy * hh, hw = hh * 0.42;
      out.push('<line x1="' + r1(px1) + '" y1="' + r1(py1) + '" x2="' + r1(bx) + '" y2="' + r1(by) + '" style="' + stroke(c, wd, p.dash, p.op) + '"/>');
      out.push('<polygon points="' + r1(px2) + ',' + r1(py2) + ' ' + r1(bx + nx * hw) + ',' + r1(by + ny * hw) + ' ' + r1(bx - nx * hw) + ',' + r1(by - ny * hw) +
               '" style="fill:' + col(c) + (p.op != null ? ';opacity:' + p.op : '') + '"/>');
      if (p.label) {
        var lx, ly, sd = p.side == null ? 1 : p.side;
        if (p.lp === 'mid') {
          lx = (px1 + px2) / 2 + nx * sd * 16; ly = (py1 + py2) / 2 + ny * sd * 16 + 5;
        } else {
          lx = px2 + ux * 16; ly = py2 + uy * 16 + 5;
        }
        S.textpx(lx + (p.dx || 0), ly + (p.dy || 0), p.label, { c: p.lc || c, vec: p.vec !== false, size: p.size });
      }
      return S;
    };

    S.point = function (x, y, p) {
      p = p || {};
      out.push('<circle cx="' + X(x) + '" cy="' + Y(y) + '" r="' + (p.r || 4.5) + '" style="fill:' + col(p.c || 'sand') + '"/>');
      if (p.label) {
        S.textpx(X(x) + (p.dx == null ? 10 : p.dx), Y(y) + (p.dy == null ? -9 : p.dy), p.label,
                 { c: p.lc || 'text', anchor: p.anchor || 'start', size: p.size, up: p.up, vec: p.vec });
      }
      return S;
    };

    S.circle = function (x, y, r, p) {
      p = p || {};
      out.push('<circle cx="' + X(x) + '" cy="' + Y(y) + '" r="' + r1(r * k) + '" style="fill:' + (p.fill ? col(p.fill) : 'none') +
               ';fill-opacity:' + (p.op == null ? 0.15 : p.op) + ';stroke:' + col(p.c || 'dim') + ';stroke-width:' + (p.w || 1.6) + '"/>');
      return S;
    };

    S.poly = function (pts, p) {
      p = p || {};
      var d = pts.map(function (q) { return X(q[0]) + ',' + Y(q[1]); }).join(' ');
      var tag = p.open ? 'polyline' : 'polygon';
      out.push('<' + tag + ' points="' + d + '" style="fill:' + (p.fill ? col(p.fill) : 'none') + ';fill-opacity:' + (p.op == null ? 0.2 : p.op) +
               ';stroke:' + col(p.c || 'accent') + ';stroke-width:' + (p.w == null ? 2 : p.w) + ';stroke-linejoin:round' +
               (p.dash ? ';stroke-dasharray:' + p.dash : '') + '"/>');
      return S;
    };

    /* дуга угла: радиус rp в пикселях, углы в градусах (против часовой) */
    S.arc = function (cx, cy, rp, a1, a2, p) {
      p = p || {};
      var px = ox + k * cx, py = oy - k * cy;
      var sx = px + rp * Math.cos(a1 * DEG), sy = py - rp * Math.sin(a1 * DEG);
      var ex = px + rp * Math.cos(a2 * DEG), ey = py - rp * Math.sin(a2 * DEG);
      var large = Math.abs(a2 - a1) > 180 ? 1 : 0, sweep = a2 > a1 ? 0 : 1;
      out.push('<path d="M' + r1(sx) + ' ' + r1(sy) + 'A' + rp + ' ' + rp + ' 0 ' + large + ' ' + sweep + ' ' + r1(ex) + ' ' + r1(ey) +
               '" style="' + stroke(p.c || 'warn', p.w || 2) + '"/>');
      if (p.label) {
        var mid = (a1 + a2) / 2 * DEG;
        S.textpx(px + (rp + 15) * Math.cos(mid), py - (rp + 15) * Math.sin(mid) + 5, p.label, { c: p.lc || p.c || 'warn', size: p.size });
      }
      return S;
    };

    /* значок прямого угла: вершина (x,y), первая сторона под углом a (градусы) */
    S.right = function (x, y, a, sz, p) {
      p = p || {}; sz = sz || 12;
      var px = ox + k * x, py = oy - k * y, a2 = p.a2 == null ? a + 90 : p.a2;
      var d1 = [Math.cos(a * DEG), -Math.sin(a * DEG)], d2 = [Math.cos(a2 * DEG), -Math.sin(a2 * DEG)];
      var p1 = [px + sz * d1[0], py + sz * d1[1]], p2 = [p1[0] + sz * d2[0], p1[1] + sz * d2[1]], p3 = [px + sz * d2[0], py + sz * d2[1]];
      out.push('<path d="M' + r1(p1[0]) + ' ' + r1(p1[1]) + 'L' + r1(p2[0]) + ' ' + r1(p2[1]) + 'L' + r1(p3[0]) + ' ' + r1(p3[1]) +
               '" style="' + stroke(p.c || 'warn', 1.6) + '"/>');
      return S;
    };

    S.grid = function (step, p) {
      p = p || {}; step = step || 1;
      var x0 = -ox / k, x1 = (w - ox) / k, y0 = (oy - h) / k, y1 = oy / k, i;
      for (i = Math.ceil(x0 / step); i <= Math.floor(x1 / step); i++) S.line(i * step, y0, i * step, y1, { c: p.c || 'line', w: 1, op: 0.7 });
      for (i = Math.ceil(y0 / step); i <= Math.floor(y1 / step); i++) S.line(x0, i * step, x1, i * step, { c: p.c || 'line', w: 1, op: 0.7 });
      return S;
    };

    S.axes = function (p) {
      p = p || {};
      var lab = p.labels || ['x', 'y'], c = p.c || 'dim', st = p.step || 1, i;
      var x0 = (10 - ox) / k, x1 = (w - 14 - ox) / k, y0 = (oy - h + 10) / k, y1 = (oy - 14) / k;
      if (p.ticks) {
        for (i = Math.ceil(x0 / st); i <= Math.floor(x1 / st); i++) {
          if (!i) continue;
          S.line(i * st, -4 / k, i * st, 4 / k, { c: c, w: 1.4 });
          S.textpx(X(i * st), Y(0) + 19, String(i * st), { size: 12, c: 'dim', up: true });
        }
        for (i = Math.ceil(y0 / st); i <= Math.floor(y1 / st); i++) {
          if (!i) continue;
          S.line(-4 / k, i * st, 4 / k, i * st, { c: c, w: 1.4 });
          S.textpx(X(0) - 9, Y(i * st) + 4, String(i * st), { size: 12, c: 'dim', up: true, anchor: 'end' });
        }
        S.textpx(X(0) - 9, Y(0) + 17, '0', { size: 12, c: 'dim', up: true, anchor: 'end' });
      }
      S.arrow(x0, 0, x1, 0, { c: c, w: 1.8, head: 9 });
      S.arrow(0, y0, 0, y1, { c: c, w: 1.8, head: 9 });
      S.textpx(X(x1) - 4, Y(0) - 10, lab[0], { c: c });
      S.textpx(X(0) + 13, Y(y1) + 9, lab[1], { c: c });
      return S;
    };

    S.plot = function (f, a, b, p) {
      p = p || {};
      var n = p.n || 300, d = '', pen = false, i, x, y;
      for (i = 0; i <= n; i++) {
        x = a + (b - a) * i / n; y = f(x);
        if (!isFinite(y) || Math.abs(y) > 1e4) { pen = false; continue; }
        d += (pen ? 'L' : 'M') + X(x) + ' ' + Y(y);
        pen = true;
      }
      out.push('<path d="' + d + '" style="' + stroke(p.c || 'accent', p.w || 2.5) + '"/>');
      return S;
    };

    /* ----- 3D: косая проекция. x к зрителю (вниз-влево), y вправо, z вверх ----- */
    S.P = function (q) { return [q[1] - 0.42 * q[0], q[2] - 0.30 * q[0]]; };
    S.line3 = function (a, b, p) { var A = S.P(a), B = S.P(b); return S.line(A[0], A[1], B[0], B[1], p); };
    S.arrow3 = function (a, b, p) { var A = S.P(a), B = S.P(b); return S.arrow(A[0], A[1], B[0], B[1], p); };
    S.point3 = function (a, p) { var A = S.P(a); return S.point(A[0], A[1], p); };
    S.text3 = function (a, str, p) { var A = S.P(a); return S.text(A[0], A[1], str, p); };
    S.poly3 = function (pts, p) { return S.poly(pts.map(S.P), p); };
    S.axes3 = function (len, p) {
      p = p || {}; len = len || 3;
      var c = p.c || 'dim', O = [0, 0, 0];
      S.arrow3(O, [len, 0, 0], { c: c, w: 1.8, head: 9 });
      S.arrow3(O, [0, len, 0], { c: c, w: 1.8, head: 9 });
      S.arrow3(O, [0, 0, len], { c: c, w: 1.8, head: 9 });
      var lab = p.labels || ['x', 'y', 'z'];
      S.text3([len, 0, 0], lab[0], { c: c, dx: -10, dy: 16 });
      S.text3([0, len, 0], lab[1], { c: c, dx: 12, dy: 5 });
      S.text3([0, 0, len], lab[2], { c: c, dx: 12, dy: 6 });
      return S;
    };

    S.svg = function () {
      return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" role="img" style="max-width:100%;height:auto">' + out.join('') + '</svg>';
    };
    S.fig = function (cap) {
      return '<figure class="fig">' + S.svg() + (cap ? '<figcaption class="cap">' + EDU.fmt(cap) + '</figcaption>' : '') + '</figure>';
    };
    return S;
  };

})();