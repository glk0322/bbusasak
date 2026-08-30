/* stage.js — 캔버스 무대 : 입력 · 파티클 · 루프 */
(function (root) {
  'use strict';
  var U = root.WBB.U, A = root.WBB.Audio, B = root.WBB.Balls;
  var Wax = root.WBB.WaxBall, Jelly = root.WBB.Jelly;

  var cv, g, W = 0, H = 0, dpr = 1;
  var cx = 0, cy = 0, R = 160;

  var S = {
    toy: 'wax',
    def: B.get('rainbow'),
    mystery: false,
    obj: null,
    debris: [], dust: [], rings: [], confetti: [],
    count: 0,
    infinite: false,
    finishing: 0,
    hooks: {}
  };

  /* 포인터 */
  var P = { down:false, id:null, x:0, y:0, px:0, py:0, moved:0, rotating:false,
            t0:0, lastCrush:0 };
  var vel = { yaw:0, pitch:0 };

  /* ── 리사이즈 ─────────────────────────────── */
  var measured = false;
  function resize() {
    var w = cv.clientWidth || window.innerWidth || 0;
    var h = cv.clientHeight || window.innerHeight || 0;
    var real = !!(w && h);
    if (!real) { w = 1024; h = 640; }    /* 창이 숨겨진 상태 : 임시 크기로 계속 진행 */
    if (real && !measured) {             /* 처음 실측되면 밀도를 다시 맞춘다 */
      measured = true;
      if (S.obj && S.obj.brokenCount === 0) setTimeout(function () { build(true); }, 0);
    }
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = w; H = h;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = W / 2;
    cy = H * (W < 720 ? 0.46 : 0.48);
    var lim = Math.min(W * (W < 720 ? 0.345 : 0.30), H * 0.275);
    R = U.clamp(lim, 76, 250);
    return true;
  }

  /* ── 볼 생성 ─────────────────────────────── */
  function build(keepRot) {
    var prev = S.obj;
    var n = W < 640 ? 122 : 154;
    if (S.toy === 'wax') {
      /* 미스터리는 껍질을 무채색으로 — 부수기 전까지 색을 알 수 없게 */
      var bd = S.mystery
        ? { core: S.def.core, wax: '#F7F4F0', grit: 0.12, neutral: 1 }
        : S.def;
      S.obj = Wax.create(bd, n);
      if (keepRot && prev && prev.yaw != null) { S.obj.yaw = prev.yaw; S.obj.pitch = prev.pitch; }
    } else {
      S.obj = Jelly.create(S.def, S.toy);
    }
    emit('spec');
    emit('progress');
  }

  function emit(k, a, b) { if (S.hooks[k]) S.hooks[k](a, b); }

  /* ── 파티클 ───────────────────────────────── */
  function makeDebris(shards, m) {
    if (S.debris.length > 260) return;
    var CAM = Wax.CAM;
    shards.forEach(function (s) {
      var pts = [], sx = 0, sy = 0;
      for (var j = 0; j < s.p.length; j++) {
        var w = U.applyMat(m, s.p[j]);
        var k = CAM / (CAM - w[2]);
        var X = w[0] * R * k, Y = -w[1] * R * k;
        pts.push([X, Y]); sx += X; sy += Y;
      }
      sx /= pts.length; sy /= pts.length;
      for (j = 0; j < pts.length; j++) { pts[j][0] -= sx; pts[j][1] -= sy; }
      var d = Math.sqrt(sx * sx + sy * sy) || 1;
      var sp = U.rand(190, 420);
      S.debris.push({
        pts: pts, x: cx + sx, y: cy + sy,
        vx: (sx / d) * sp + U.rand(-90, 90),
        vy: (sy / d) * sp + U.rand(-230, -70),
        rot: 0, vr: U.rand(-11, 11), life: 0, max: U.rand(0.65, 1.05),
        col: s.tbl[26], edge: 'rgba(0,0,0,.25)'
      });
    });
  }

  function puff(x, y, n, col) {
    if (U.reduced) return;
    if (S.dust.length > 240) return;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * U.TAU, sp = U.rand(20, 150);
      S.dust.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        r: U.rand(1, 3.6), life: 0, max: U.rand(0.35, 0.85), col: col || '#FFF3E0'
      });
    }
  }

  function ring(x, y) {
    if (U.reduced) return;
    if (S.rings.length > 14) return;
    S.rings.push({ x: x, y: y, r: 6, life: 0, max: 0.5 });
  }

  function burst() {
    if (U.reduced) return;
    var pal = S.obj && S.obj.pal ? S.obj.pal : ['#D9F45C'];
    for (var i = 0; i < 64; i++) {
      var a = U.rand(-Math.PI, 0), sp = U.rand(220, 620);
      S.confetti.push({
        x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        w: U.rand(4, 9), h: U.rand(6, 13), rot: U.rand(0, 6), vr: U.rand(-9, 9),
        life: 0, max: U.rand(1.1, 2.0), col: U.pick(pal)
      });
    }
  }

  /* ── 왁스 부수기 ──────────────────────────── */
  function crushAt(sx, sy, force) {
    var o = S.obj;
    if (!o || S.toy !== 'wax' || o.done) return;
    var X = (sx - cx) / R, Y = -(sy - cy) / R;
    var local = o.raycast(X, Y);
    if (!local) return;
    var rad = o.spacing * U.lerp(1.0, 1.9, U.clamp(force, 0, 1));
    var m = o.matrix();
    var broken = o.hit(local, rad);
    if (!broken.length) return;

    makeDebris(broken, m);
    var w = U.applyMat(m, local);
    var k = Wax.CAM / (Wax.CAM - w[2]);
    var px = cx + w[0] * R * k, py = cy - w[1] * R * k;
    puff(px, py, Math.min(14, 3 + broken.length * 2), U.shade(S.def.wax || '#fff', -0.05));
    ring(px, py);

    o.squash = Math.min(0.85, o.squash + 0.20 + broken.length * 0.014);
    A.crunch(0.42 + Math.min(broken.length, 9) * 0.075);
    U.buzz(Math.min(28, 8 + broken.length * 2));

    emit('progress');
    if (o.done && !S.finishing) finish();
  }

  function finish() {
    S.finishing = performance.now();
    A.complete();
    burst();
    U.buzz([16, 40, 24]);
    S.count++;
    emit('count', S.count);
    if (S.mystery) {
      emit('reveal', S.def);
    }
    var wait = S.infinite ? 420 : 900;
    setTimeout(function () {
      if (S.mystery) S.def = B.mysteryPick();
      build(false);
      S.finishing = 0;
      A.spawn();
      emit('spec');
    }, wait);
  }

  /* ── 젤리 누르기 ──────────────────────────── */
  function pressAt(sx, sy, strong) {
    var o = S.obj;
    if (!o || S.toy === 'wax') return;
    var pr = o.probe((sx - cx) / R, -(sy - cy) / R);
    o.press(pr.ang, pr.depth * (strong ? 1 : 0.12), strong ? 0.60 : 0.95);
    if (strong) {
      o.presses++;
      emit('progress');
      A.squish(S.toy, 0.55 + pr.depth * 0.4, false);
      puff(sx, sy, 5, o.pal[0]);
      ring(sx, sy);
      U.buzz(12);
    }
    return pr;
  }

  /* ── 입력 ─────────────────────────────────── */
  function bind() {
    U.on(cv, 'pointerdown', function (e) {
      if (P.down) return;
      try { cv.setPointerCapture && cv.setPointerCapture(e.pointerId); } catch (err) {}
      P.down = true; P.id = e.pointerId;
      P.x = P.px = e.clientX; P.y = P.py = e.clientY;
      P.moved = 0; P.rotating = false; P.t0 = performance.now(); P.lastCrush = 0;
      cv.classList.add('is-press');
      A.resume();
      if (S.toy === 'wax') { crushAt(P.x, P.y, 0); P.lastCrush = performance.now(); }
      else { pressAt(P.x, P.y, true); }
    });

    U.on(window, 'pointermove', function (e) {
      if (!P.down || e.pointerId !== P.id) return;
      var dx = e.clientX - P.px, dy = e.clientY - P.py;
      P.moved += Math.abs(dx) + Math.abs(dy);
      P.px = e.clientX; P.py = e.clientY;
      if (P.moved > 12) P.rotating = true;
      if (P.rotating) {
        if (S.toy === 'wax' && S.obj.yaw != null) {
          S.obj.yaw += dx * 0.0085;
          S.obj.pitch = U.clamp(S.obj.pitch + dy * 0.0085, -1.35, 1.35);
          vel.yaw = dx * 0.0085; vel.pitch = dy * 0.0085;
        } else if (S.obj.spinV != null) {
          S.obj.spinV += dx * 0.012;
          pressAt(e.clientX, e.clientY, false);
        }
      }
    });

    function up(e) {
      if (!P.down || (e && e.pointerId != null && e.pointerId !== P.id)) return;
      P.down = false; P.id = null;
      cv.classList.remove('is-press');
      if (S.toy !== 'wax' && S.obj && S.obj.release) {
        var pr = S.obj.probe((P.px - cx) / R, -(P.py - cy) / R);
        S.obj.release(pr.ang);
        A.squish(S.toy, 0.32, true);
      }
    }
    U.on(window, 'pointerup', up);
    U.on(window, 'pointercancel', up);

    U.on(cv, 'contextmenu', function (e) { e.preventDefault(); });
    U.on(window, 'resize', resize);
    U.on(window, 'orientationchange', function () { setTimeout(resize, 120); });
    U.on(document, 'visibilitychange', function () { if (!document.hidden) resize(); });
    if (window.ResizeObserver) { try { new ResizeObserver(resize).observe(cv); } catch (e) {} }
  }

  /* ── 루프 ─────────────────────────────────── */
  var last = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    var dt = Math.min((t - last) / 1000 || 0, 0.05);
    last = t;
    var o = S.obj;
    if (!o) return;

    /* 홀드 지속 입력 */
    if (P.down && !P.rotating) {
      var held = (t - P.t0) / 1000;
      if (S.toy === 'wax') {
        var gap = U.lerp(150, 72, U.clamp(held / 1.4, 0, 1));
        if (t - P.lastCrush > gap) {
          crushAt(P.px, P.py, U.clamp(held / 1.3, 0, 1));
          P.lastCrush = t;
        }
      } else {
        pressAt(P.px, P.py, false);
      }
    }

    /* 물리 */
    if (S.toy === 'wax') {
      if (!P.down) {
        o.yaw += vel.yaw; o.pitch = U.clamp(o.pitch + vel.pitch, -1.35, 1.35);
        vel.yaw *= 0.94; vel.pitch *= 0.94;
        if (Math.abs(vel.yaw) < 0.0012) { vel.yaw *= 0.5; o.yaw += 0.055 * dt; }
      }
      o.squash += (0 - o.squash) * Math.min(1, dt * 11);
    } else {
      o.step(dt);
    }

    /* 그리기 */
    g.clearRect(0, 0, W, H);
    o.draw(g, cx, cy, R, t);
    drawParticles(dt);
  }

  function drawParticles(dt) {
    var i, p;

    /* 링 */
    for (i = S.rings.length - 1; i >= 0; i--) {
      p = S.rings[i]; p.life += dt;
      var k = p.life / p.max;
      if (k >= 1) { S.rings.splice(i, 1); continue; }
      g.globalAlpha = (1 - k) * 0.5;
      g.strokeStyle = 'rgba(255,240,220,.9)';
      g.lineWidth = 2 * (1 - k) + 0.4;
      g.beginPath(); g.arc(p.x, p.y, p.r + k * R * 0.42, 0, U.TAU); g.stroke();
    }

    /* 파편 */
    for (i = S.debris.length - 1; i >= 0; i--) {
      p = S.debris[i]; p.life += dt;
      if (p.life >= p.max) { S.debris.splice(i, 1); continue; }
      p.vy += 1150 * dt;
      p.vx *= (1 - 0.9 * dt); p.vy *= (1 - 0.25 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      var k2 = p.life / p.max;
      g.save();
      g.globalAlpha = k2 > 0.55 ? (1 - k2) / 0.45 : 1;
      g.translate(p.x, p.y); g.rotate(p.rot);
      var sc = 1 - k2 * 0.25; g.scale(sc, sc);
      g.beginPath();
      g.moveTo(p.pts[0][0], p.pts[0][1]);
      for (var j = 1; j < p.pts.length; j++) g.lineTo(p.pts[j][0], p.pts[j][1]);
      g.closePath();
      g.fillStyle = p.col; g.fill();
      g.strokeStyle = p.edge; g.lineWidth = 0.8; g.stroke();
      g.restore();
    }

    /* 먼지 */
    for (i = S.dust.length - 1; i >= 0; i--) {
      p = S.dust[i]; p.life += dt;
      if (p.life >= p.max) { S.dust.splice(i, 1); continue; }
      p.vy += 420 * dt; p.vx *= (1 - 1.6 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt;
      g.globalAlpha = (1 - p.life / p.max) * 0.75;
      g.fillStyle = p.col;
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, U.TAU); g.fill();
    }

    /* 컨페티 */
    for (i = S.confetti.length - 1; i >= 0; i--) {
      p = S.confetti[i]; p.life += dt;
      if (p.life >= p.max) { S.confetti.splice(i, 1); continue; }
      p.vy += 760 * dt; p.vx *= (1 - 0.7 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      g.save();
      g.globalAlpha = 1 - Math.pow(p.life / p.max, 3);
      g.translate(p.x, p.y); g.rotate(p.rot);
      g.fillStyle = p.col;
      g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * (0.4 + 0.6 * Math.abs(Math.cos(p.rot * 1.7))));
      g.restore();
    }
    g.globalAlpha = 1;
  }

  /* ── 공개 API ─────────────────────────────── */
  var Stage = {
    S: S,
    init: function (canvas) {
      cv = canvas; g = cv.getContext('2d');
      bind(); resize(); build(false);
      requestAnimationFrame(function (t) { last = t; requestAnimationFrame(frame); });
    },
    on: function (k, fn) { S.hooks[k] = fn; },

    setToy: function (toy) {
      if (S.toy === toy) return;
      S.toy = toy; build(false);
      A.spawn();
    },
    setBall: function (id) {
      if (id === 'mystery') { S.mystery = true; S.def = B.mysteryPick(); }
      else if (id === 'custom') { S.mystery = false; S.def = B.makeCustom(); }
      else { S.mystery = false; S.def = B.get(id); }
      build(false); A.spawn();
    },
    reset: function () { S.finishing = 0; build(false); A.spawn(); },
    setCount: function (n) { S.count = n | 0; emit('count', S.count); },
    setInfinite: function (v) { S.infinite = !!v; },
    randomCrush: function () {
      var o = S.obj;
      if (S.toy !== 'wax') {
        pressAt(cx + U.rand(-R * .6, R * .6), cy + U.rand(-R * .6, R * .6), true);
        return;
      }
      if (!o || o.done) return;
      var c = o.randomIntact(); if (!c) return;
      var w = U.applyMat(o.matrix(), c);
      if (w[2] < 0) { o.yaw = Math.atan2(c[0], c[2]) ; o.pitch = -Math.asin(U.clamp(c[1], -1, 1)); w = U.applyMat(o.matrix(), c); }
      var k = Wax.CAM / (Wax.CAM - w[2]);
      crushAt(cx + w[0] * R * k, cy - w[1] * R * k, 0.5);
    },
    get displayName() {
      if (S.toy !== 'wax') return S.def.name + ' ' + Jelly.TYPES[S.toy].name;
      return S.mystery && !S.finishing ? '미스터리 왁뿌볼' : S.def.name + ' 왁뿌볼';
    },
    get displayPal() { return S.mystery && S.toy === 'wax' ? ['#4a4553', '#5f5a6b', '#77707f'] : S.def.core; },
    get progress() { return S.toy === 'wax' && S.obj ? S.obj.progress : 0; }
  };

  root.WBB.Stage = Stage;
})(window);
