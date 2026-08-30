/* util.js — 공용 헬퍼 */
(function (root) {
  'use strict';
  var U = {};

  /* ── 수학 ────────────────────────────────── */
  U.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  U.lerp  = function (a, b, t) { return a + (b - a) * t; };
  U.rand  = function (a, b) { return a + Math.random() * (b - a); };
  U.randInt = function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); };
  U.pick  = function (arr) { return arr[(Math.random() * arr.length) | 0]; };
  U.TAU   = Math.PI * 2;

  /* 시드 난수 (운세·미스터리 재현용) */
  U.hash = function (str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  };
  U.rngFrom = function (seed) {
    var s = seed >>> 0;
    return function () {
      s |= 0; s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* ── 벡터(3) : [x,y,z] 배열 ───────────────── */
  U.v = {
    sub: function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; },
    add: function (a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; },
    mul: function (a, s) { return [a[0] * s, a[1] * s, a[2] * s]; },
    dot: function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; },
    len: function (a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); },
    norm: function (a) {
      var l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1e-9;
      return [a[0] / l, a[1] / l, a[2] / l];
    },
    cross: function (a, b) {
      return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    },
    lerp: function (a, b, t) {
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
  };

  /* 회전행렬 (yaw=Y축, pitch=X축) 을 3x3 배열로 */
  U.rotMat = function (yaw, pitch) {
    var cy = Math.cos(yaw), sy = Math.sin(yaw);
    var cp = Math.cos(pitch), sp = Math.sin(pitch);
    /* R = Rx(pitch) * Ry(yaw) */
    return [
      cy,            0,    sy,
      sp * sy,      cp,   -sp * cy,
      -cp * sy,     sp,    cp * cy
    ];
  };
  U.applyMat = function (m, p) {
    return [
      m[0] * p[0] + m[1] * p[1] + m[2] * p[2],
      m[3] * p[0] + m[4] * p[1] + m[5] * p[2],
      m[6] * p[0] + m[7] * p[1] + m[8] * p[2]
    ];
  };
  /* 전치( = 역행렬, 직교행렬이므로 ) */
  U.matT = function (m) {
    return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
  };

  /* ── 색 ──────────────────────────────────── */
  U.hexToRgb = function (hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  U.rgbToHex = function (c) {
    return '#' + [0, 1, 2].map(function (i) {
      var s = Math.round(U.clamp(c[i], 0, 255)).toString(16);
      return s.length < 2 ? '0' + s : s;
    }).join('');
  };
  U.mix = function (hexA, hexB, t) {
    var a = U.hexToRgb(hexA), b = U.hexToRgb(hexB);
    return U.rgbToHex([U.lerp(a[0], b[0], t), U.lerp(a[1], b[1], t), U.lerp(a[2], b[2], t)]);
  };
  U.shade = function (hex, amt) {
    /* amt>0 밝게, amt<0 어둡게 */
    return amt >= 0 ? U.mix(hex, '#ffffff', amt) : U.mix(hex, '#000000', -amt);
  };
  U.rgba = function (hex, a) {
    var c = U.hexToRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  };

  /* ── DOM ─────────────────────────────────── */
  U.$  = function (s, r) { return (r || document).querySelector(s); };
  U.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  U.on = function (el, ev, fn, opt) { el.addEventListener(ev, fn, opt); };

  /* ── 저장소 ───────────────────────────────── */
  var KEY = 'bbusasak.v1';
  U.load = function () {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; }
    catch (e) { return {}; }
  };
  U.save = function (obj) {
    try { localStorage.setItem(KEY, JSON.stringify(obj)); } catch (e) {}
  };

  /* ── 기타 ────────────────────────────────── */
  U.buzz = function (ms) {
    if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} }
  };
  U.reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches;

  root.WBB = root.WBB || {};
  root.WBB.U = U;
})(window);
