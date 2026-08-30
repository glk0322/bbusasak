/* ui.js — 화면 UI · 모달 · 저장 */
(function (root) {
  'use strict';
  var U = root.WBB.U, A = root.WBB.Audio, B = root.WBB.Balls, Stage = root.WBB.Stage;
  var $ = U.$, $$ = U.$$;

  var st = U.load();
  st.count    = st.count    || 0;
  st.dex      = st.dex      || [];
  st.vol      = st.vol      == null ? 0.72 : st.vol;
  st.muted    = !!st.muted;
  st.sfx      = st.sfx      || 0;
  st.infinite = !!st.infinite;
  st.ballId   = st.ballId   || 'rainbow';
  st.toy      = st.toy      || 'wax';

  function persist() { U.save(st); }

  /* ── 토스트 ───────────────────────────────── */
  var toastEl, toastT;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  /* ── 모달 ─────────────────────────────────── */
  var scrim, sheets = {};
  function open(name) {
    Object.keys(sheets).forEach(function (k) { sheets[k].hidden = k !== name; });
    scrim.hidden = false;
    A.tick(true);
    if (name === 'picker') renderPicker();
    if (name === 'dex') renderDex();
    if (name === 'fortune') renderFortune();
  }
  function close() { scrim.hidden = true; A.tick(false); }

  /* ── 카탈로그 카드 ────────────────────────── */
  function orbStyle(colors) {
    var stops = colors.map(function (c, i) {
      return c + ' ' + Math.round(i / colors.length * 100) + '%';
    }).join(',');
    return 'background:linear-gradient(135deg,' + stops + ')';
  }

  var pickGroup = 'color';
  function renderPicker() {
    var tabs = $('#pickTabs'), grid = $('#pickGrid');
    tabs.innerHTML = B.GROUPS.map(function (gr) {
      return '<button class="tab' + (gr.id === pickGroup ? ' is-on' : '') + '" data-g="' + gr.id + '">' + gr.label + '</button>';
    }).join('');
    $$('.tab', tabs).forEach(function (t) {
      U.on(t, 'click', function () { pickGroup = t.dataset.g; A.tick(); renderPicker(); });
    });

    var cur = Stage.S.mystery ? 'mystery' : Stage.S.def.id;
    var html = '';
    if (pickGroup === 'special') {
      html += card('mystery', '미스터리', '❓', ['#3a3545', '#5b5468', '#7d7489'], cur === 'mystery');
      html += card('custom', '직접 만들기', '🎨', ['#FF6B8A', '#FFD93D', '#6FC8FF'], cur === 'custom');
      html += card('random', '랜덤 뽑기', '🎲', ['#D9F45C', '#FF7A45', '#B08BFF'], false);
    } else {
      B.LIST.filter(function (b) { return b.g === pickGroup; }).forEach(function (b) {
        html += card(b.id, b.name, b.emoji, b.core, cur === b.id);
      });
    }
    grid.innerHTML = html;
    $$('.card', grid).forEach(function (c) {
      U.on(c, 'click', function () {
        var id = c.dataset.id;
        if (id === 'random') id = U.pick(B.LIST).id;
        Stage.setBall(id);
        st.ballId = id; persist();
        renderPicker();
        toast(id === 'mystery' ? '미스터리 왁뿌볼! 부숴야 색을 알 수 있어요' : Stage.displayName + ' 준비 완료');
      });
    });
  }

  function card(id, name, emoji, colors, on) {
    return '<button class="card' + (on ? ' is-on' : '') + '" data-id="' + id + '">' +
           '<span class="card__orb" style="' + orbStyle(colors) + '">' + (id === 'mystery' ? '❓' : '') + '</span>' +
           '<span>' + name + '</span></button>';
  }

  function renderDex() {
    var grid = $('#dexGrid');
    grid.innerHTML = B.LIST.map(function (b) {
      var got = st.dex.indexOf(b.id) >= 0;
      return '<div class="card' + (got ? '' : ' card--lock') + '">' +
             '<span class="card__orb" style="' + (got ? orbStyle(b.core) : '') + '">' + (got ? '' : '?') + '</span>' +
             '<span>' + (got ? b.name : '???') + '</span></div>';
    }).join('');
  }

  function dexAdd(def) {
    if (!def || def.custom) return false;
    if (st.dex.indexOf(def.id) >= 0) return false;
    st.dex.push(def.id); persist(); updateDexCount();
    return true;
  }
  function updateDexCount() {
    $('#dexCount').textContent = st.dex.length + '/' + B.total;
  }

  /* ── 운세 ─────────────────────────────────── */
  var GRADES = [
    { g:'대길', t:'오늘은 손끝이 예술이다', b:'왁스가 결대로 갈라지는 날. 첫 번째 조각부터 소리가 남다릅니다.' },
    { g:'중길', t:'꾹 누를수록 잘 풀린다', b:'서두르지 말고 천천히. 껍질은 항상 참을성 있는 손에 먼저 벗겨집니다.' },
    { g:'소길', t:'작은 조각부터 차근차근', b:'한 번에 크게 부수려 하면 미끄러집니다. 가장자리부터 노려보세요.' },
    { g:'평온', t:'소리에만 집중해 보세요', b:'오늘은 기록보다 촉감. 볼륨을 조금 올리고 눈을 감아도 좋습니다.' },
    { g:'말랑', t:'왁스보다 말랑이가 어울림', b:'딱딱한 건 잠시 접어두기. 아래 트레이에서 촉감을 바꿔보세요.' },
    { g:'대박', t:'미스터리가 당신을 기다린다', b:'오늘 뽑는 미스터리 왁뿌볼은 평소보다 반짝일 예정입니다.' }
  ];
  function renderFortune() {
    var day = new Date();
    var key = day.getFullYear() + '-' + (day.getMonth() + 1) + '-' + day.getDate() + '/wakbbu';
    var rnd = U.rngFrom(U.hash(key));
    var f = GRADES[Math.floor(rnd() * GRADES.length)];
    var lucky = B.LIST[Math.floor(rnd() * B.LIST.length)];
    var num = 3 + Math.floor(rnd() * 30);
    var toys = ['왁뿌볼', '말랑이', '슬랑이', '스퀴시'];
    var toy = toys[Math.floor(rnd() * toys.length)];
    $('#fortune').innerHTML =
      '<div class="fortune__grade">' + f.g + '</div>' +
      '<div class="fortune__title">' + f.t + '</div>' +
      '<div class="fortune__body">' + f.b + '</div>' +
      '<div class="fortune__meta">' +
        '<span class="fortune__chip"><i style="background:' + lucky.core[0] + '"></i>행운의 ' + lucky.name + '</span>' +
        '<span class="fortune__chip">행운의 촉감 · ' + toy + '</span>' +
        '<span class="fortune__chip">추천 ' + num + '개</span>' +
      '</div>';
  }

  /* ── 좌측 스펙 갱신 ───────────────────────── */
  function updateSpec() {
    var def = Stage.S.def;
    var idx = B.LIST.indexOf(def);
    $('#specNo').textContent = Stage.S.mystery ? 'NO.???' :
      def.custom ? 'NO.000' : 'NO.' + ('00' + (idx + 1)).slice(-3);
    $('#specName').textContent = Stage.displayName;
    $('#specSwatch').innerHTML = Stage.displayPal.slice(0, 5).map(function (c) {
      return '<i style="background:' + c + '"></i>';
    }).join('');
  }

  function updateProgress() {
    var wax = Stage.S.toy === 'wax';
    if (wax) {
      var p = Stage.progress;
      $('#progBar').style.width = ((1 - p) * 100).toFixed(1) + '%';
      $('#progText').textContent = '껍질 ' + Math.round((1 - p) * 100) + '% 남음';
      $('#countLabel').textContent = '부순 개수 / BROKEN';
      countEl.textContent = st.count;
    } else {
      var n = Stage.S.obj ? (Stage.S.obj.presses || 0) : 0;
      $('#progBar').style.width = U.clamp(n / 50, 0, 1) * 100 + '%';
      $('#progText').textContent = Stage.S.obj ? Stage.S.obj.cfg.name + ' 촉감' : '';
      $('#countLabel').textContent = '누른 횟수 / SQUEEZED';
      if (countEl.textContent !== String(n)) {
        countEl.textContent = n;
        countEl.classList.remove('pop'); void countEl.offsetWidth; countEl.classList.add('pop');
      }
    }
  }

  var countEl;
  function updateCount(n) {
    st.count = n; persist();
    if (Stage.S.toy !== 'wax') return;
    countEl.textContent = n;
    countEl.classList.remove('pop');
    void countEl.offsetWidth;
    countEl.classList.add('pop');
  }

  /* ── 초기화 ───────────────────────────────── */
  function init() {
    toastEl = $('#toast'); scrim = $('#scrim'); countEl = $('#countNum');
    $$('.sheet', scrim).forEach(function (s) { sheets[s.dataset.sheet] = s; });

    $$('[data-open]').forEach(function (b) {
      U.on(b, 'click', function () { open(b.dataset.open); });
    });
    $$('[data-close]').forEach(function (b) { U.on(b, 'click', close); });
    U.on(scrim, 'click', function (e) { if (e.target === scrim) close(); });
    U.on(window, 'keydown', function (e) {
      if (e.key === 'Escape') return close();
      if (e.target.tagName === 'INPUT') return;
      if (e.code === 'Space') { e.preventDefault(); A.resume(); Stage.randomCrush(); }
      else if (e.key === 'r' || e.key === 'R') { Stage.reset(); toast('새 왁뿌볼'); }
      else if (e.key === 'm' || e.key === 'M') { $('#muteBtn').click(); }
      else if ('1234'.indexOf(e.key) >= 0) {
        var t = ['wax', 'mallang', 'slang', 'squishy'][+e.key - 1];
        $$('.toy').filter(function (x) { return x.dataset.toy === t; })[0].click();
      }
    });

    /* 트레이 */
    $$('.toy').forEach(function (b) {
      U.on(b, 'click', function () {
        $$('.toy').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        Stage.setToy(b.dataset.toy);
        st.toy = b.dataset.toy; persist();
        updateSpec(); updateProgress();
      });
    });

    /* 무한 모드 */
    var infBtn = $('#infBtn');
    function paintInf() {
      infBtn.classList.toggle('is-on', st.infinite);
      $('#infState').textContent = st.infinite ? 'ON' : 'OFF';
      Stage.setInfinite(st.infinite);
    }
    U.on(infBtn, 'click', function () {
      st.infinite = !st.infinite; persist(); paintInf(); A.tick(st.infinite);
      toast(st.infinite ? '무한 왁뿌볼 모드 ON — 부수면 바로 다음 볼' : '무한 모드 OFF');
    });

    /* 사운드 */
    var vol = $('#vol'), muteBtn = $('#muteBtn'), sfxBtn = $('#sfxBtn');
    vol.value = Math.round(st.vol * 100);
    U.on(vol, 'input', function () {
      st.vol = vol.value / 100; A.setVolume(st.vol); persist();
      if (st.muted) { st.muted = false; paintMute(); }
    });
    function paintMute() {
      A.setMuted(st.muted);
      muteBtn.textContent = st.muted ? '🔇' : '🔊';
      muteBtn.classList.toggle('is-off', st.muted);
    }
    U.on(muteBtn, 'click', function () { st.muted = !st.muted; persist(); paintMute(); });
    U.on(sfxBtn, 'click', function () {
      var p = A.setPreset(st.sfx + 1);
      st.sfx = A.presetIndex; persist();
      sfxBtn.textContent = p.id;
      A.crunch(0.8);
      toast('껍질 소리 · ' + p.name);
    });

    U.on($('#resetBtn'), 'click', function () {
      Stage.reset(); toast('새 왁뿌볼을 꺼냈어요');
    });

    /* 공지 시트에 기록 초기화 */
    var notice = sheets.notice.querySelector('.prose');
    var wipe = document.createElement('button');
    wipe.className = 'mini';
    wipe.style.marginTop = '14px';
    wipe.textContent = '기록 전부 초기화';
    U.on(wipe, 'click', function () {
      st.count = 0; st.dex = []; persist();
      Stage.setCount(0); updateDexCount(); renderDex();
      toast('기록을 초기화했어요');
    });
    notice.appendChild(wipe);

    /* Stage 훅 */
    Stage.on('count', updateCount);
    Stage.on('progress', updateProgress);
    Stage.on('spec', function () { updateSpec(); updateProgress(); });
    Stage.on('reveal', function (def) {
      var fresh = dexAdd(def);
      toast((fresh ? '🎉 새로운 색! ' : '') + def.name + ' 왁뿌볼이었어요');
    });

    /* 상태 반영 */
    A.setPreset(st.sfx); sfxBtn.textContent = A.presets[A.presetIndex].id;
    A.setVolume(st.vol); paintMute(); paintInf(); updateDexCount();
    Stage.setCount(st.count);

    $$('.toy').forEach(function (x) { x.classList.toggle('is-on', x.dataset.toy === st.toy); });
    if (st.toy !== 'wax') Stage.setToy(st.toy);
    if (st.ballId && st.ballId !== 'rainbow') Stage.setBall(st.ballId);
    updateSpec(); updateProgress();
  }

  root.WBB.UI = { init: init, toast: toast, open: open, close: close, state: st };
})(window);
