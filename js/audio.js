/* audio.js — 오디오 파일 없이 Web Audio 로 전부 실시간 합성 */
(function (root) {
  'use strict';
  var U = root.WBB.U;

  var ctx = null, master = null, comp = null, noiseBuf = null;
  var volume = 0.72, muted = false, ready = false;
  var budget = 0, budgetAt = 0;          /* 프레임당 그레인 폭주 방지 */

  /* 왁스 껍질 소리 프리셋 */
  var PRESETS = [
    { id: 1, name: '바삭',   lo: 2200, hi: 6800, q: [5, 13],  dec: [0.012, 0.040], grains: [4, 9],  body: 0.5, bodyF: 140 },
    { id: 2, name: '뽀드득', lo: 900,  hi: 3200, q: [9, 20],  dec: [0.020, 0.070], grains: [3, 7],  body: 0.7, bodyF: 105, squeak: true },
    { id: 3, name: '우드득', lo: 380,  hi: 1700, q: [3, 8],   dec: [0.035, 0.110], grains: [3, 6],  body: 1.0, bodyF: 72 }
  ];
  var preset = 0;

  function init() {
    if (ctx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();

    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 22;
    comp.ratio.value = 7; comp.attack.value = 0.003; comp.release.value = 0.18;

    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;

    comp.connect(master);
    master.connect(ctx.destination);

    /* 1.5초 화이트노이즈 버퍼 */
    var n = Math.floor(ctx.sampleRate * 1.5);
    noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;

    ready = true;
    return true;
  }

  function resume() {
    if (!ctx) init();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  function noiseSrc(rate) {
    var s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    s.playbackRate.value = rate || 1;
    s.start(0, Math.random() * 1.2);
    return s;
  }

  function env(node, t0, peak, atk, dec) {
    var g = node.gain;
    g.setValueAtTime(0.0001, t0);
    g.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + atk);
    g.exponentialRampToValueAtTime(0.0001, t0 + atk + dec);
  }

  /* 프레임 예산: 짧은 시간에 너무 많은 그레인이 겹치는 것을 방지 */
  function spend(cost) {
    var now = performance.now();
    if (now - budgetAt > 60) { budget = 26; budgetAt = now; }
    if (budget <= 0) return false;
    budget -= cost;
    return true;
  }

  /* ── 왁스 조각 깨지는 소리 ────────────────── */
  function crunch(intensity) {
    if (!ready || muted) return;
    intensity = U.clamp(intensity == null ? 0.6 : intensity, 0.1, 1.6);
    if (!spend(1)) return;

    var P = PRESETS[preset], t0 = ctx.currentTime + 0.0005;
    var n = Math.round(U.lerp(P.grains[0], P.grains[1], Math.min(intensity, 1)));

    for (var i = 0; i < n; i++) {
      var t = t0 + Math.random() * 0.055 * (0.5 + intensity * 0.7);
      var src = noiseSrc(U.rand(0.75, 1.5));
      var bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = U.rand(P.lo, P.hi) * U.rand(0.9, 1.15);
      bp.Q.value = U.rand(P.q[0], P.q[1]);
      var hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 260;
      var g = ctx.createGain();
      var dec = U.rand(P.dec[0], P.dec[1]);
      var amp = U.rand(0.10, 0.26) * intensity * (1 - i / (n * 1.7));
      env(g, t, amp, 0.0012, dec);
      src.connect(bp); bp.connect(hp); hp.connect(g); g.connect(comp);
      src.stop(t + dec + 0.05);
    }

    /* 저역 바디 */
    var o = ctx.createOscillator(), og = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(P.bodyF * U.rand(0.85, 1.25), t0);
    o.frequency.exponentialRampToValueAtTime(P.bodyF * 0.55, t0 + 0.09);
    env(og, t0, 0.11 * intensity * P.body, 0.002, 0.075);
    o.connect(og); og.connect(comp);
    o.start(t0); o.stop(t0 + 0.16);

    if (PRESETS[preset].squeak && Math.random() < 0.45) {
      var s = ctx.createOscillator(), sg = ctx.createGain();
      s.type = 'triangle';
      s.frequency.setValueAtTime(U.rand(700, 1300), t0);
      s.frequency.exponentialRampToValueAtTime(U.rand(280, 460), t0 + 0.07);
      env(sg, t0, 0.05 * intensity, 0.004, 0.06);
      s.connect(sg); sg.connect(comp);
      s.start(t0); s.stop(t0 + 0.14);
    }
  }

  /* ── 말랑/슬랑/스퀴시 촉감 소리 ───────────── */
  function squish(kind, intensity, release) {
    if (!ready || muted) return;
    if (!spend(2)) return;
    intensity = U.clamp(intensity == null ? 0.7 : intensity, 0.1, 1.4);
    var t0 = ctx.currentTime + 0.001;

    var cfg = {
      mallang: { f0: 260, f1: 92,  dur: 0.11, type: 'sine',     lp: 1400, nAmp: 0.06, nDec: 0.07 },
      slang:   { f0: 150, f1: 58,  dur: 0.30, type: 'triangle', lp: 780,  nAmp: 0.10, nDec: 0.26 },
      squishy: { f0: 190, f1: 110, dur: 0.20, type: 'sine',     lp: 950,  nAmp: 0.13, nDec: 0.20 }
    }[kind] || { f0: 220, f1: 90, dur: 0.14, type: 'sine', lp: 1200, nAmp: 0.07, nDec: 0.1 };

    var up = release ? 1.7 : 1;   /* 손 뗄 때는 살짝 높게 */

    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = cfg.type;
    o.frequency.setValueAtTime(cfg.f0 * up * U.rand(0.9, 1.12), t0);
    o.frequency.exponentialRampToValueAtTime(cfg.f1 * (release ? 1.8 : 1), t0 + cfg.dur);
    env(g, t0, 0.16 * intensity, 0.006, cfg.dur);
    o.connect(g); g.connect(comp);
    o.start(t0); o.stop(t0 + cfg.dur + 0.1);

    var src = noiseSrc(U.rand(0.6, 1.1));
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(cfg.lp * 1.6, t0);
    lp.frequency.exponentialRampToValueAtTime(cfg.lp * 0.45, t0 + cfg.nDec);
    lp.Q.value = 3;
    var ng = ctx.createGain();
    env(ng, t0, cfg.nAmp * intensity, 0.012, cfg.nDec);
    src.connect(lp); lp.connect(ng); ng.connect(comp);
    src.stop(t0 + cfg.nDec + 0.15);
  }

  /* ── 완주 팡파레 ─────────────────────────── */
  function complete() {
    if (!ready || muted) return;
    var t0 = ctx.currentTime + 0.02;
    var notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach(function (f, i) {
      var t = t0 + i * 0.075;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      env(g, t, 0.13, 0.006, 0.30 + i * 0.05);
      var o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o2.type = 'sine'; o2.frequency.value = f * 2;
      env(g2, t, 0.045, 0.006, 0.2);
      o.connect(g); g.connect(comp); o2.connect(g2); g2.connect(comp);
      o.start(t); o.stop(t + 0.5); o2.start(t); o2.stop(t + 0.35);
    });
  }

  /* ── UI 틱 ───────────────────────────────── */
  function tick(hi) {
    if (!ready || muted) return;
    var t0 = ctx.currentTime + 0.001;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = hi ? 1180 : 760;
    env(g, t0, 0.05, 0.002, 0.045);
    o.connect(g); g.connect(comp);
    o.start(t0); o.stop(t0 + 0.1);
  }

  /* ── 새 볼 등장 ──────────────────────────── */
  function spawn() {
    if (!ready || muted) return;
    var t0 = ctx.currentTime + 0.01;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(180, t0);
    o.frequency.exponentialRampToValueAtTime(520, t0 + 0.16);
    env(g, t0, 0.09, 0.01, 0.2);
    o.connect(g); g.connect(comp);
    o.start(t0); o.stop(t0 + 0.4);
  }

  root.WBB.Audio = {
    init: init, resume: resume,
    crunch: crunch, squish: squish, complete: complete, tick: tick, spawn: spawn,
    presets: PRESETS,
    get presetIndex() { return preset; },
    setPreset: function (i) { preset = ((i % PRESETS.length) + PRESETS.length) % PRESETS.length; return PRESETS[preset]; },
    setVolume: function (v) {
      volume = U.clamp(v, 0, 1);
      if (master) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.02);
    },
    get volume() { return volume; },
    get muted() { return muted; },
    setMuted: function (m) {
      muted = !!m;
      if (master) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.02);
    }
  };
})(window);
