/* main.js — 부팅 */
(function (root) {
  'use strict';
  var U = root.WBB.U, A = root.WBB.Audio, Stage = root.WBB.Stage, UI = root.WBB.UI;

  function boot() {
    Stage.init(U.$('#stage'));
    UI.init();

    var overlay = U.$('#boot');
    function go() {
      A.init(); A.resume();
      A.setVolume(UI.state.vol); A.setMuted(UI.state.muted);
      overlay.classList.add('gone');
      setTimeout(function () { overlay.style.display = 'none'; }, 700);
      setTimeout(function () { A.spawn(); }, 260);
    }
    U.on(U.$('#bootGo'), 'click', go);
    U.on(overlay, 'click', function (e) { if (e.target === overlay) go(); });
  }

  if (document.readyState === 'loading') U.on(document, 'DOMContentLoaded', boot);
  else boot();
})(window);
