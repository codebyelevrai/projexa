// ============================================================
// Projexa - Entry Point (version publique)
// ============================================================

(function init() {
  R.init();
  store.initDefaults();
  I.init();
  R.renderBreadcrumb();
  R.render();
  U.updateSidebar();
  U.toast('Projexa pr\u00eat — Nouveau projet');

  window.addEventListener('resize', () => R.renderConnections());

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.new-node-wrap')) document.getElementById('newNodeDropdown').classList.remove('show');
  });

  console.log('%c Projexa v3.0 %c (public)', 'background:#6c63ff;color:#fff;padding:4px 8px;border-radius:4px 0 0 4px;font-weight:bold;font-size:14px;', 'background:#1a1a2e;color:#8b95a5;padding:4px 8px;border-radius:0 4px 4px 0;font-size:14px;');
})();
