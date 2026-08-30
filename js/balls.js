/* balls.js — 왁뿌볼 도감 / 카탈로그 */
(function (root) {
  'use strict';
  var U = root.WBB.U;

  /* core : 속 클레이 색 팔레트 (마블링에 사용)
     wax  : 겉 왁스 착색 (흰색에 살짝 섞임)
     grit : 왁스 표면 거칠기 0~1 (조각 색편차)                       */
  var LIST = [
    /* ── 색깔 왁뿌볼 ─────────────────────────── */
    { id:'rainbow', g:'color', name:'레인보우', emoji:'🌈', wax:'#FFF6FB', grit:.55,
      core:['#FF6B8A','#FFB05C','#FFE86B','#7BE39B','#6FC8FF','#B08BFF'] },
    { id:'red',     g:'color', name:'빨강',   emoji:'❤️', wax:'#FFF0F0', grit:.3,
      core:['#FF4D5E','#E02840','#FF8A93','#C41530'] },
    { id:'orange',  g:'color', name:'주황',   emoji:'🧡', wax:'#FFF4EA', grit:.3,
      core:['#FF8A3D','#FFB067','#F26A18','#FFD0A3'] },
    { id:'yellow',  g:'color', name:'노랑',   emoji:'💛', wax:'#FFFCEA', grit:.28,
      core:['#FFD93D','#FFEE8C','#F5B800','#FFF6C2'] },
    { id:'green',   g:'color', name:'초록',   emoji:'💚', wax:'#F0FFF3', grit:.3,
      core:['#46D07E','#8CE8AC','#1FA95C','#C6F5D6'] },
    { id:'sky',     g:'color', name:'하늘',   emoji:'💧', wax:'#EFFAFF', grit:.28,
      core:['#5FC8F5','#A9E4FA','#2196C9','#D6F2FF'] },
    { id:'blue',    g:'color', name:'파랑',   emoji:'💙', wax:'#EFF2FF', grit:.3,
      core:['#4D6BFF','#8A9FFF','#2A44C9','#C3CEFF'] },
    { id:'purple',  g:'color', name:'보라',   emoji:'💜', wax:'#F7F0FF', grit:.32,
      core:['#A46BFF','#C9A3FF','#7A3DE0','#E6D6FF'] },
    { id:'pink',    g:'color', name:'핑크',   emoji:'🌸', wax:'#FFF0F7', grit:.3,
      core:['#FF7BB5','#FFB0D2','#EF4B95','#FFDCEC'] },

    /* ── 과일 왁뿌볼 ─────────────────────────── */
    { id:'watermelon', g:'fruit', name:'수박',   emoji:'🍉', wax:'#F2FFF0', grit:.42,
      core:['#FF5670','#FF8095','#3FBF63','#EAFBEA','#1F7A3C'] },
    { id:'strawberry', g:'fruit', name:'딸기',   emoji:'🍓', wax:'#FFF1F2', grit:.4,
      core:['#FF3D5A','#FF8095','#FFE9A8','#D41638'] },
    { id:'orangef',    g:'fruit', name:'오렌지', emoji:'🍊', wax:'#FFF7E9', grit:.38,
      core:['#FF9A2E','#FFC46B','#F07000','#FFE7B8'] },
    { id:'kiwi',       g:'fruit', name:'키위',   emoji:'🥝', wax:'#F5FFEE', grit:.44,
      core:['#8CCB3F','#C6E88A','#5C9422','#EFF7D6','#2E2A22'] },
    { id:'grape',      g:'fruit', name:'포도',   emoji:'🍇', wax:'#F6F0FF', grit:.4,
      core:['#8E5CD9','#B78CF0','#5E2FA8','#DCC6FF'] },
    { id:'peach',      g:'fruit', name:'복숭아', emoji:'🍑', wax:'#FFF4EF', grit:.36,
      core:['#FF9F91','#FFCBB8','#FF6F79','#FFE9DC'] },

    /* ── 요즘 유행 ───────────────────────────── */
    { id:'galaxy',   g:'trend', name:'갤럭시',   emoji:'🌌', wax:'#EFEDFF', grit:.6, rare:1,
      core:['#2B2159','#5B3FA8','#B45CE0','#3EC8E8','#F0E6FF'] },
    { id:'aurora',   g:'trend', name:'오로라',   emoji:'🪩', wax:'#EFFFFB', grit:.62, rare:1,
      core:['#7BF5D0','#8ED2FF','#C79BFF','#FFF3B0'] },
    { id:'glow',     g:'trend', name:'야광',     emoji:'🟢', wax:'#F6FFE4', grit:.5, rare:1,
      core:['#C6FF3D','#E9FF9E','#8FE01A','#F6FFD6'] },
    { id:'sesame',   g:'trend', name:'흑임자',   emoji:'⚫', wax:'#F4F2F0', grit:.34,
      core:['#3A3540','#5C5563','#211E26','#8E8794'] },
    { id:'cotton',   g:'trend', name:'솜사탕',   emoji:'☁️', wax:'#FFF6FC', grit:.36,
      core:['#FFC2E4','#C2E4FF','#FFF0C2','#E4C2FF'] },
    { id:'milk',     g:'trend', name:'우유',     emoji:'🥛', wax:'#FFFDF8', grit:.22,
      core:['#FFFFFF','#F5F0E4','#E8DFCC','#FFFBF0'] },
    { id:'mint',     g:'trend', name:'민트초코', emoji:'🍫', wax:'#F0FFFA', grit:.44,
      core:['#7BE8CC','#C2F5E6','#4A3328','#2B1C14'] }
  ];

  var BY_ID = {};
  LIST.forEach(function (b) { BY_ID[b.id] = b; });

  var GROUPS = [
    { id:'color',   label:'🎨 색깔' },
    { id:'fruit',   label:'🍓 과일' },
    { id:'trend',   label:'✨ 요즘 유행' },
    { id:'special', label:'🎲 스페셜' }
  ];

  /* 커스텀 볼 만들기 : 색상 3개를 랜덤/지정 */
  function makeCustom(colors) {
    var c = colors && colors.length ? colors : [
      'hsl(' + U.randInt(0, 359) + ',85%,66%)',
      'hsl(' + U.randInt(0, 359) + ',80%,75%)',
      'hsl(' + U.randInt(0, 359) + ',75%,58%)'
    ];
    return { id:'custom', g:'special', name:'직접 만든 왁뿌볼', emoji:'🎨',
             wax:'#FFF8F2', grit:.5, core:c.map(toHex), custom:1 };
  }

  /* hsl 문자열도 hex 로 정규화 (캔버스 mix 연산 편의) */
  function toHex(c) {
    if (c[0] === '#') return c;
    var m = /hsl\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*\)/.exec(c);
    if (!m) return '#cccccc';
    var h = +m[1] / 360, s = +m[2] / 100, l = +m[3] / 100;
    function f(n) {
      var k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l);
      return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)))));
    }
    return U.rgbToHex([f(0), f(8), f(4)]);
  }

  /* 미스터리 : 도감 대상 중 하나를 뽑는다 (희귀 볼은 확률 ↓) */
  function mysteryPick() {
    var pool = [];
    LIST.forEach(function (b) {
      var w = b.rare ? 1 : 4;
      for (var i = 0; i < w; i++) pool.push(b);
    });
    return U.pick(pool);
  }

  root.WBB.Balls = {
    LIST: LIST, BY_ID: BY_ID, GROUPS: GROUPS,
    get: function (id) { return BY_ID[id] || BY_ID.rainbow; },
    makeCustom: makeCustom, mysteryPick: mysteryPick, toHex: toHex,
    total: LIST.length
  };
})(window);
