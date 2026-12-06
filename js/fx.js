/* ==========================================================
   fx.js — фон «дождь из символов» и мини-салют

   EDU.fx.init(['символы','для','дождя'])   запуск (вызывает app.js)
   EDU.fx.toggle()                           включить / выключить фон
   EDU.fx.isOn()                             включён ли фон
   EDU.fx.burst()                            салют (при новом ранге, пройденном боссе)

   Фон лёгкий: ~25 кадров в секунду, на скрытой вкладке стоит.
   Включение запоминается в localStorage (ключ edu_fx).
   Если в системе включено «уменьшить анимацию», фон по умолчанию выключен.
   ========================================================== */
(function () {
  'use strict';
  var EDU = window.EDU = window.EDU || {};

  var cv = null, ctx = null, cols = [], FS = 18, on = true, running = false, lastT = 0, rafId = 0;
  var chars = '0123456789→×·∥⊥λμαβφ√∑'.split('');
  var cHead = '#ffd9a0', cTail = '#ffb454';

  var reduced = false;
  try { reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}

  function saved() {
    try { return localStorage.getItem('edu_fx'); } catch (e) { return null; }
  }
  function store(v) {
    try { localStorage.setItem('edu_fx', v ? '1' : '0'); } catch (e) {}
  }

  function readColors() {
    var cs = getComputedStyle(document.body);
    cTail = (cs.getPropertyValue('--accent') || '').trim() || cTail;
    cHead = (cs.getPropertyValue('--sand') || '').trim() || cHead;
  }

  function resize() {
    if (!cv) return;
    cv.width = window.innerWidth;
    cv.height = window.innerHeight;
    var n = Math.ceil(cv.width / FS), i;
    cols = [];
    for (i = 0; i < n; i++) cols.push(Math.floor(Math.random() * -40));   // отрицательное — старт сверху с задержкой
    ctx.font = FS + 'px "Cascadia Mono",Consolas,monospace';
    ctx.textBaseline = 'top';
  }

  function frame(t) {
    rafId = requestAnimationFrame(frame);
    if (t - lastT < 40) return;                    // ограничение ~25 кадров/с
    lastT = t;
    var i, y, ch, h = cv.height;

    // плавное затухание следа (канва прозрачная, поэтому стираем, а не закрашиваем)
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,0.13)';
    ctx.fillRect(0, 0, cv.width, h);
    ctx.globalCompositeOperation = 'source-over';

    for (i = 0; i < cols.length; i++) {
      y = cols[i] * FS;
      if (y >= 0) {
        ch = chars[Math.floor(Math.random() * chars.length)];
        ctx.fillStyle = cTail;
        ctx.fillText(ch, i * FS, y - FS);          // предыдущая «голова» становится хвостом
        ctx.fillStyle = cHead;
        ctx.fillText(chars[Math.floor(Math.random() * chars.length)], i * FS, y);
      }
      if (y > h && Math.random() > 0.975) cols[i] = Math.floor(Math.random() * -20);
      else cols[i]++;
    }
  }

  function start() {
    if (running || !cv) return;
    running = true; lastT = 0;
    cv.style.display = '';
    rafId = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
    if (ctx && cv) ctx.clearRect(0, 0, cv.width, cv.height);
    if (cv) cv.style.display = 'none';
  }

  var fx = EDU.fx = {};

  fx.init = function (list) {
    if (list && list.length) chars = list;
    cv = document.getElementById('fx');
    if (!cv) {
      cv = document.createElement('canvas');
      cv.id = 'fx';
      document.body.insertBefore(cv, document.body.firstChild);
    }
    ctx = cv.getContext('2d');
    readColors();
    resize();
    var s = saved();
    on = s === null ? !reduced : s === '1';
    if (on) start(); else stop();

    var tm = 0;
    window.addEventListener('resize', function () {
      clearTimeout(tm);
      tm = setTimeout(resize, 200);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { cancelAnimationFrame(rafId); running = false; }
      else if (on) start();
    });
  };

  fx.isOn = function () { return on; };

  fx.toggle = function () {
    on = !on;
    store(on);
    if (on) start(); else stop();
    return on;
  };

  fx.setChars = function (list) { if (list && list.length) chars = list; };

  /* ---------- мини-салют ---------- */
  fx.burst = function () {
    if (reduced) return;
    var c = document.createElement('canvas'), g, parts = [], i, a, sp, frames = 0;
    var cs = getComputedStyle(document.body);
    var palette = ['--accent', '--accent2', '--sand', '--teal'].map(function (v) { return (cs.getPropertyValue(v) || '#fff').trim(); });
    c.width = window.innerWidth; c.height = window.innerHeight;
    c.style.cssText = 'position:fixed;inset:0;z-index:65;pointer-events:none';
    document.body.appendChild(c);
    g = c.getContext('2d');
    for (i = 0; i < 70; i++) {
      a = Math.random() * Math.PI * 2; sp = 3 + Math.random() * 7;
      parts.push({ x: c.width / 2, y: 140, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 3,
                   s: 4 + Math.random() * 5, col: palette[i % palette.length], r: Math.random() * 6 });
    }
    (function step() {
      frames++;
      g.clearRect(0, 0, c.width, c.height);
      parts.forEach(function (p) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.28; p.vx *= 0.99; p.r += 0.2;
        g.save();
        g.translate(p.x, p.y); g.rotate(p.r);
        g.globalAlpha = Math.max(0, 1 - frames / 80);
        g.fillStyle = p.col;
        g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        g.restore();
      });
      if (frames < 80) requestAnimationFrame(step);
      else if (c.parentNode) c.parentNode.removeChild(c);
    })();
  };

})();