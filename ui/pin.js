(() => {
  const wrap = document.getElementById('wrap');
  const img = document.getElementById('img');
  const closeBtn = document.getElementById('b-close');
  let opacity = 1;
  let loaded = false;

  window.__setPin = (b64) => {
    if (loaded || !b64) return;
    loaded = true;
    img.src = 'data:image/png;base64,' + b64;
  };

  const closeWin = () => {
    try { window.__TAURI__.window.getCurrentWindow().close(); } catch { window.close(); }
  };

  closeBtn.addEventListener('click', (e) => { e.stopPropagation(); closeWin(); });
  wrap.addEventListener('dblclick', closeWin);
  wrap.addEventListener('contextmenu', (e) => { e.preventDefault(); closeWin(); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeWin(); });
  window.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      opacity = Math.max(0.2, Math.min(1, opacity + (e.deltaY < 0 ? 0.08 : -0.08)));
      wrap.style.opacity = opacity.toFixed(2);
    } else {
      try {
        const w = window.__TAURI__.window.getCurrentWindow();
        const factor = e.deltaY < 0 ? 1.08 : 0.92;
        const nw = Math.round(Math.max(100, Math.min(1600, window.innerWidth * factor)));
        const nh = Math.round(Math.max(70, Math.min(1100, window.innerHeight * factor)));
        w.setSize(new window.__TAURI__.dpi.LogicalSize(nw, nh));
      } catch { /* ignore */ }
    }
  }, { passive: false });
})();
