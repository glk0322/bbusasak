/* jelly.js — 말랑이 · 슬랑이 · 스퀴시 (스프링 블롭) */
(function (root) {
  'use strict';
  var U = root.WBB.U;

  var TYPES = {
    /* imp : 누를 때 임펄스 · k : 복원력 · damp : 감쇠(클수록 오래 출렁) */
    mallang: { name:'말랑이', k:0.190, damp:0.865, tension:0.26, imp:0.095, gloss:0.55, alpha:1.00, rough:0.00 },
    slang:   { name:'슬랑이', k:0.050, damp:0.950, tension:0.34, imp:0.058, gloss:0.80, alpha:0.90, rough:0.00 },
    squishy: { name:'스퀴시', k:0.052, damp:0.905, tension:0.13, imp:0.065, gloss:0.22, alpha:1.00, rough:0.55 }
  };

  function create(def, type) {
    var cfg = TYPES[type] || TYPES.mallang;
    var M = 84;
    var o = new Float32Array(M), v = new Float32Array(M);
    var pal = def.core.slice();

    return {
      def: def, type: type, cfg: cfg, M: M, o: o, v: v, pal: pal,
      spin: 0, spinV: 0, presses: 0, t: 0,

      /* ang: 라디안, depth 0~1, width 라디안 */
      press: function (ang, depth, width) {
        width = width || 1.05;
        for (var i = 0; i < M; i++) {
          var a = i / M * U.TAU;
          var d = Math.atan2(Math.sin(a - ang), Math.cos(a - ang));
          var f = Math.exp(-(d * d) / (2 * width * width));
          v[i] -= depth * cfg.imp * f;
        }
      },
      release: function (ang) {
        for (var i = 0; i < M; i++) {
          var a = i / M * U.TAU;
          var d = Math.atan2(Math.sin(a - ang), Math.cos(a - ang));
          v[i] += Math.exp(-(d * d) / 1.4) * cfg.imp * 0.42;
        }
      },

      step: function (dt) {
        this.t += dt;
        var fs = Math.min(dt * 60, 2);          /* 60fps 기준 정규화 */
        var k = cfg.k, dm = cfg.damp, te = cfg.tension;
        for (var i = 0; i < M; i++) {
          var lap = o[(i - 1 + M) % M] + o[(i + 1) % M] - 2 * o[i];
          v[i] += (-k * o[i] + te * lap) * fs;
          v[i] *= Math.pow(dm, fs);
        }
        for (i = 0; i < M; i++) {
          o[i] += v[i] * fs;
          if (o[i] < -0.46) { o[i] = -0.46; v[i] *= 0.35; }
          if (o[i] > 0.26)  { o[i] = 0.26;  v[i] *= 0.35; }
        }
        this.spin += this.spinV * dt;
        this.spinV *= Math.pow(0.03, dt);
      },

      get energy() {
        var e = 0;
        for (var i = 0; i < M; i++) e += Math.abs(v[i]);
        return e;
      },

      /* 화면좌표 → 각도/깊이 */
      probe: function (X, Y) {
        var r = Math.sqrt(X * X + Y * Y);
        return { ang: Math.atan2(-Y, X), depth: U.clamp(1.15 - r * 0.75, 0.25, 1.15), out: r > 1.12 };
      },

      draw: function (g, cx, cy, R, tms) {
        var i, a, rr, breathe = Math.sin(this.t * 1.6) * 0.006;
        var pts = [];
        for (i = 0; i < M; i++) {
          a = i / M * U.TAU + this.spin;
          rr = R * (1 + o[i] + breathe);
          pts.push([Math.cos(a) * rr, -Math.sin(a) * rr]);
        }

        g.save();
        g.translate(cx, cy);

        /* 접지 그림자 */
        var low = 0;
        for (i = 0; i < M; i++) if (pts[i][1] > low) low = pts[i][1];
        g.save();
        var sg = g.createRadialGradient(0, low + R * 0.12, 0, 0, low + R * 0.12, R);
        sg.addColorStop(0, 'rgba(0,0,0,.55)');
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = sg;
        g.beginPath(); g.ellipse(0, low + R * 0.12, R * 0.88, R * 0.15, 0, 0, U.TAU); g.fill();
        g.restore();

        /* 블롭 패스 */
        function path() {
          g.beginPath();
          var mx = (pts[M - 1][0] + pts[0][0]) / 2, my = (pts[M - 1][1] + pts[0][1]) / 2;
          g.moveTo(mx, my);
          for (var j = 0; j < M; j++) {
            var p = pts[j], q = pts[(j + 1) % M];
            g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
          }
          g.closePath();
        }

        g.globalAlpha = cfg.alpha;
        path();
        var bg = g.createRadialGradient(-R * 0.3, -R * 0.34, R * 0.05, 0, 0, R * 1.15);
        bg.addColorStop(0, U.shade(pal[0], 0.42));
        bg.addColorStop(0.45, pal[0]);
        bg.addColorStop(0.78, pal[1 % pal.length]);
        bg.addColorStop(1, U.shade(pal[2 % pal.length] || pal[0], -0.42));
        g.fillStyle = bg;
        g.fill();
        g.globalAlpha = 1;

        g.save();
        path(); g.clip();

        /* 속 색 얼룩 */
        for (i = 1; i < pal.length; i++) {
          var ang = this.spin * 0.6 + i * 2.1;
          var px = Math.cos(ang) * R * 0.34, py = Math.sin(ang * 1.3) * R * 0.30;
          var gg = g.createRadialGradient(px, py, 0, px, py, R * 0.62);
          gg.addColorStop(0, U.rgba(pal[i], 0.55));
          gg.addColorStop(1, U.rgba(pal[i], 0));
          g.fillStyle = gg;
          g.fillRect(-R * 1.4, -R * 1.4, R * 2.8, R * 2.8);
        }

        /* 스퀴시 : 무광 그레인 */
        if (cfg.rough > 0) {
          g.globalAlpha = cfg.rough * 0.16;
          for (i = 0; i < 90; i++) {
            var rx = U.rand(-R, R), ry = U.rand(-R, R);
            g.fillStyle = i % 2 ? '#ffffff' : '#000000';
            g.fillRect(rx, ry, 2.2, 2.2);
          }
          g.globalAlpha = 1;
        }

        /* 음영 */
        var shd = g.createRadialGradient(-R * 0.32, -R * 0.36, R * 0.08, 0, 0, R * 1.05);
        shd.addColorStop(0, 'rgba(255,255,255,.22)');
        shd.addColorStop(0.5, 'rgba(0,0,0,0)');
        shd.addColorStop(1, 'rgba(0,0,0,.5)');
        g.fillStyle = shd;
        g.fillRect(-R * 1.4, -R * 1.4, R * 2.8, R * 2.8);

        /* 광택 */
        if (cfg.gloss > 0.05) {
          g.globalCompositeOperation = 'lighter';
          var hx = -R * 0.34, hy = -R * 0.42;
          var hl = g.createRadialGradient(hx, hy, 0, hx, hy, R * 0.40);
          hl.addColorStop(0, 'rgba(255,255,255,' + (0.30 * cfg.gloss).toFixed(3) + ')');
          hl.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = hl;
          g.fillRect(-R * 1.4, -R * 1.4, R * 2.8, R * 2.8);

          g.globalAlpha = 0.34 * cfg.gloss;
          g.fillStyle = 'rgba(255,255,255,.9)';
          g.beginPath();
          g.ellipse(-R * 0.37, -R * 0.46, R * 0.15, R * 0.075, -0.5, 0, U.TAU);
          g.fill();
          g.globalAlpha = 1;
          g.globalCompositeOperation = 'source-over';
        }
        g.restore();

        /* 림 */
        g.globalAlpha = 0.35;
        g.lineWidth = 1.4;
        g.strokeStyle = 'rgba(255,220,190,.55)';
        path(); g.stroke();
        g.globalAlpha = 1;

        g.restore();
      }
    };
  }

  root.WBB.Jelly = { create: create, TYPES: TYPES };
})(window);
