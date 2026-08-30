/* waxball.js — 구면 보로노이로 만든 3D 왁스 껍질 */
(function (root) {
  'use strict';
  var U = root.WBB.U, V = U.v;

  var CAM = 3.6;               /* 카메라 거리(구 반지름 단위) */
  var LIGHT = V.norm([-0.42, 0.62, 0.66]);

  /* ── 피보나치 구면 분포 ─────────────────────── */
  function fibSphere(n, jitter) {
    var pts = [], ga = Math.PI * (3 - Math.sqrt(5));
    for (var i = 0; i < n; i++) {
      var y = 1 - (i / (n - 1)) * 2;
      var r = Math.sqrt(Math.max(0, 1 - y * y));
      var th = ga * i;
      var p = [Math.cos(th) * r, y, Math.sin(th) * r];
      if (jitter) {
        p = V.norm([p[0] + U.rand(-jitter, jitter),
                    p[1] + U.rand(-jitter, jitter),
                    p[2] + U.rand(-jitter, jitter)]);
      }
      pts.push(p);
    }
    return pts;
  }

  /* 원점을 지나는 평면(법선 n)으로 구면 다각형 자르기 : dot(x,n) <= 0 유지 */
  function clipPoly(poly, n) {
    var out = [], m = poly.length;
    for (var i = 0; i < m; i++) {
      var A = poly[i], B = poly[(i + 1) % m];
      var da = V.dot(A, n), db = V.dot(B, n);
      if (da <= 0) out.push(A);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
        out.push(V.norm(V.lerp(A, B, da / (da - db))));
      }
    }
    return out;
  }

  function cellFor(p, seeds, th0, cut) {
    var a = Math.abs(p[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    var u = V.norm(V.cross(p, a));
    var w = V.cross(p, u);
    var poly = [], K = 16, ct = Math.cos(th0), st = Math.sin(th0);
    for (var k = 0; k < K; k++) {
      var phi = k / K * U.TAU;
      var d = [u[0] * Math.cos(phi) + w[0] * Math.sin(phi),
               u[1] * Math.cos(phi) + w[1] * Math.sin(phi),
               u[2] * Math.cos(phi) + w[2] * Math.sin(phi)];
      poly.push(V.norm([p[0] * ct + d[0] * st, p[1] * ct + d[1] * st, p[2] * ct + d[2] * st]));
    }
    for (var i = 0; i < seeds.length && poly.length > 2; i++) {
      var q = seeds[i];
      if (q === p) continue;
      if (V.dot(p, q) < cut) continue;
      poly = clipPoly(poly, V.norm(V.sub(q, p)));
    }
    return poly;
  }

  /* ── 볼 생성 ────────────────────────────────── */
  function create(def, count) {
    var N = count || 148;
    var seeds = fibSphere(N, 0.55 / Math.sqrt(N));
    var meanR = Math.sqrt(4 / N);
    var th0 = meanR * 2.5;
    var cut = Math.cos(th0 * 2.4);
    var adjCut = Math.cos(meanR * 2.35);

    /* 속 클레이 색 앵커 — 인접 조각이 비슷한 색을 갖도록 */
    var pal = def.core.slice();
    var anchors = fibSphere(Math.max(6, pal.length * 3), 0.4);
    var anchorCol = anchors.map(function (_, i) { return pal[i % pal.length]; });

    var shards = [], totalArea = 0;
    for (var i = 0; i < N; i++) {
      var p = seeds[i];
      var poly = cellFor(p, seeds, th0, cut);
      if (poly.length < 3) continue;

      /* 면적 근사 */
      var area = 0, c = [0, 0, 0];
      for (var k = 1; k < poly.length - 1; k++) {
        var e1 = V.sub(poly[k], poly[0]), e2 = V.sub(poly[k + 1], poly[0]);
        area += 0.5 * V.len(V.cross(e1, e2));
      }
      for (k = 0; k < poly.length; k++) { c[0] += poly[k][0]; c[1] += poly[k][1]; c[2] += poly[k][2]; }
      c = V.norm(c);

      /* 가장 가까운 앵커의 색 */
      var best = -2, bi = 0;
      for (k = 0; k < anchors.length; k++) {
        var d = V.dot(c, anchors[k]);
        if (d > best) { best = d; bi = k; }
      }
      var coreCol = anchorCol[bi];

      /* 왁스색 : 흰 왁스에 속색이 살짝 비침 + 조각별 미세 편차 */
      var tone = U.randInt(0, 7);
      var bleed = def.neutral ? 0.012 * tone : 0.15 + (def.grit || 0.35) * 0.36 + tone * 0.010;
      var waxBase = U.mix(def.wax || '#FFFFFF', coreCol, bleed);
      waxBase = U.shade(waxBase, (tone - 3.5) * 0.016);

      totalArea += area;
      shards.push({
        i: shards.length, p: poly, c: c, area: area,
        core: coreCol, wax: waxBase,
        tbl: null, broken: false, edge: false
      });
    }

    /* 셰이딩 룩업 테이블 (32단계) */
    var LV = 32;
    shards.forEach(function (s) {
      var t = new Array(LV), rgb = U.hexToRgb(s.wax);
      for (var j = 0; j < LV; j++) {
        var k = 0.34 + (j / (LV - 1)) * 0.80;     /* 앰비언트 + 램버트 */
        t[j] = 'rgb(' + Math.min(255, rgb[0] * k | 0) + ',' +
                        Math.min(255, rgb[1] * k | 0) + ',' +
                        Math.min(255, rgb[2] * k | 0) + ')';
      }
      s.tbl = t;
    });

    /* 인접 관계 (깨진 자리 테두리 표현용) */
    shards.forEach(function (s) {
      s.adj = [];
      shards.forEach(function (o) {
        if (o !== s && V.dot(s.c, o.c) > adjCut) s.adj.push(o);
      });
    });

    /* 속 클레이 얼룩 — 왁스 패치와 같은 앵커를 써서 색이 맞아떨어지게 */
    var blobs = anchors.map(function (p, i) {
      return { p: p, col: anchorCol[i], r: U.rand(0.48, 0.78) };
    });

    return {
      def: def, shards: shards, blobs: blobs, pal: pal,
      baseCol: (function () {
        var acc = [0, 0, 0];
        pal.forEach(function (c) { var v = U.hexToRgb(c); acc[0] += v[0]; acc[1] += v[1]; acc[2] += v[2]; });
        return U.shade(U.rgbToHex([acc[0] / pal.length, acc[1] / pal.length, acc[2] / pal.length]), -0.14);
      })(),
      totalArea: totalArea, brokenArea: 0,
      spacing: Math.sqrt(4 * Math.PI / Math.max(1, shards.length) / 0.866),
      yaw: U.rand(0, U.TAU), pitch: U.rand(-0.35, 0.35),
      squash: 0, N: shards.length, brokenCount: 0,

      get progress() { return this.totalArea ? this.brokenArea / this.totalArea : 0; },
      get done() { return this.brokenCount >= this.shards.length; },

      matrix: function () { return U.rotMat(this.yaw, this.pitch); },

      /* 화면 좌표 → 로컬 구면 위 점 (없으면 실루엣으로 클램프) */
      raycast: function (X, Y) {
        var d2 = X * X + Y * Y, lim = 0.995;
        if (d2 > lim * lim) { var s = lim / Math.sqrt(d2); X *= s; Y *= s; }
        var dx = X, dy = Y, dz = -CAM;
        var a = dx * dx + dy * dy + dz * dz;
        var b = -2 * CAM * CAM;
        var cc = CAM * CAM - 1;
        var disc = b * b - 4 * a * cc;
        if (disc < 0) return null;
        var t = (-b - Math.sqrt(disc)) / (2 * a);
        var P = [dx * t, dy * t, CAM + dz * t];
        return U.applyMat(U.matT(this.matrix()), V.norm(P));
      },

      /* 로컬 점 주변 반경(rad) 안의 조각을 깨뜨림 */
      hit: function (local, rad) {
        var cosR = Math.cos(rad), out = [], self = this;
        var near = null, nd = -2;
        this.shards.forEach(function (s) {
          if (s.broken) return;
          var d = V.dot(s.c, local);
          if (d > nd) { nd = d; near = s; }
          if (d > cosR) out.push(s);
        });
        if (!out.length && near) out.push(near);
        out.forEach(function (s) {
          s.broken = true;
          self.brokenArea += s.area;
          self.brokenCount++;
          s.adj.forEach(function (o) { if (!o.broken) o.edge = true; });
        });
        return out;
      },

      /* 남은 조각 중 무작위 하나의 중심 (스페이스바 / 자동) */
      randomIntact: function () {
        var live = this.shards.filter(function (s) { return !s.broken; });
        return live.length ? U.pick(live).c : null;
      },

      /* ── 그리기 ─────────────────────────────── */
      draw: function (g, cx, cy, R, tms) {
        var m = this.matrix();
        var sq = this.squash;
        var sx = 1 + sq * 0.085, sy = 1 - sq * 0.105;

        g.save();
        g.translate(cx, cy);
        g.scale(sx, sy);

        /* 접지 그림자 */
        g.save();
        g.globalAlpha = 0.42;
        var sg = g.createRadialGradient(0, R * 1.16, 0, 0, R * 1.16, R * 1.05);
        sg.addColorStop(0, 'rgba(0,0,0,.62)');
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = sg;
        g.beginPath();
        g.ellipse(0, R * 1.16, R * 0.92, R * 0.17, 0, 0, U.TAU);
        g.fill();
        g.restore();

        /* ── 속 클레이 ── */
        g.save();
        g.beginPath(); g.arc(0, 0, R, 0, U.TAU); g.clip();

        var base = this.baseCol;
        var bg = g.createRadialGradient(-R * 0.3, -R * 0.34, R * 0.06, 0, 0, R * 1.12);
        bg.addColorStop(0, U.shade(base, 0.30));
        bg.addColorStop(0.62, base);
        bg.addColorStop(1, U.shade(base, -0.5));
        g.fillStyle = bg;
        g.fillRect(-R, -R, R * 2, R * 2);

        for (var i = 0; i < this.blobs.length; i++) {
          var bl = this.blobs[i];
          var q = U.applyMat(m, bl.p);
          if (q[2] < -0.15) continue;
          var k = CAM / (CAM - q[2]);
          var px = q[0] * R * k, py = -q[1] * R * k;
          var rr = R * bl.r * (0.42 + 0.58 * Math.max(0, q[2]));
          var al = U.clamp((q[2] + 0.18) * 1.35, 0, 1);
          var gg = g.createRadialGradient(px, py, 0, px, py, rr);
          gg.addColorStop(0, U.rgba(bl.col, al));
          gg.addColorStop(0.55, U.rgba(bl.col, al * 0.62));
          gg.addColorStop(1, U.rgba(bl.col, 0));
          g.fillStyle = gg;
          g.beginPath(); g.arc(px, py, rr, 0, U.TAU); g.fill();
        }

        /* 구 음영 */
        var shd = g.createRadialGradient(-R * 0.34, -R * 0.38, R * 0.1, 0, 0, R * 1.02);
        shd.addColorStop(0, 'rgba(255,255,255,.20)');
        shd.addColorStop(0.55, 'rgba(0,0,0,0)');
        shd.addColorStop(1, 'rgba(0,0,0,.62)');
        g.fillStyle = shd;
        g.fillRect(-R, -R, R * 2, R * 2);
        g.restore();

        /* ── 왁스 조각 ── */
        var vis = [];
        for (i = 0; i < this.shards.length; i++) {
          var s = this.shards[i];
          if (s.broken) continue;
          var c = U.applyMat(m, s.c);
          if (c[2] <= 0.02) continue;
          s._z = c[2];
          s._lv = U.clamp((V.dot(c, LIGHT) * 0.62 + 0.42) * 31, 0, 31) | 0;
          vis.push(s);
        }
        vis.sort(function (a, b) { return a._z - b._z; });

        g.lineJoin = 'round';
        for (i = 0; i < vis.length; i++) {
          var sh = vis[i], poly = sh.p;
          g.beginPath();
          for (var j = 0; j < poly.length; j++) {
            var w = U.applyMat(m, poly[j]);
            var kk = CAM / (CAM - w[2]);
            var X = w[0] * R * kk, Y = -w[1] * R * kk;
            if (j === 0) g.moveTo(X, Y); else g.lineTo(X, Y);
          }
          g.closePath();
          g.globalAlpha = 0.94;
          g.fillStyle = sh.tbl[sh._lv];
          g.fill();
          g.globalAlpha = sh.edge ? 0.55 : 0.26;
          g.lineWidth = sh.edge ? 1.6 : 0.9;
          g.strokeStyle = sh.edge ? 'rgba(255,255,255,.9)' : 'rgba(74,52,72,.95)';
          g.stroke();
        }
        g.globalAlpha = 1;

        /* ── 광택 + 림라이트 ── */
        g.save();
        g.beginPath(); g.arc(0, 0, R, 0, U.TAU); g.clip();
        g.globalCompositeOperation = 'lighter';
        var hx = -R * 0.36, hy = -R * 0.40;
        var hl = g.createRadialGradient(hx, hy, 0, hx, hy, R * 0.72);
        hl.addColorStop(0, 'rgba(255,250,238,.26)');
        hl.addColorStop(0.35, 'rgba(255,248,236,.07)');
        hl.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = hl;
        g.fillRect(-R, -R, R * 2, R * 2);

        var rl = g.createRadialGradient(R * 0.42, R * 0.5, R * 0.5, R * 0.3, R * 0.42, R * 1.15);
        rl.addColorStop(0, 'rgba(255,180,120,0)');
        rl.addColorStop(0.82, 'rgba(255,190,140,.12)');
        rl.addColorStop(1, 'rgba(255,205,160,.30)');
        g.fillStyle = rl;
        g.fillRect(-R, -R, R * 2, R * 2);
        g.restore();

        g.restore();
      }
    };
  }

  root.WBB.WaxBall = { create: create, CAM: CAM, fibSphere: fibSphere };
})(window);
