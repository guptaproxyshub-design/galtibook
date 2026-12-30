// GaltiBook overlay — drag-select a region on the current page.
// Injected on demand via chrome.scripting (activeTab). Idempotent.
(function () {
  if (window.__galtibookOverlay) return;
  window.__galtibookOverlay = true;

  const wrap = document.createElement('div');
  wrap.id = 'galtibook-wrap';
  wrap.style.cssText =
    'position:fixed;inset:0;z-index:2147483647;cursor:crosshair;background:rgba(10,10,20,0.35);font-family:system-ui,sans-serif;';
  const bar = document.createElement('div');
  bar.style.cssText =
    'position:fixed;top:14px;left:50%;transform:translateX(-50%);background:#111827;color:#fff;padding:10px 16px;border-radius:999px;font-size:14px;box-shadow:0 8px 30px rgba(0,0,0,.35);pointer-events:none;text-align:center;';
  bar.textContent = 'GaltiBook: Galat question ke chaaron taraf drag karke box banao — Esc = cancel';
  const box = document.createElement('div');
  box.style.cssText =
    'position:fixed;border:2px solid #f76707;background:rgba(247,103,7,0.15);display:none;pointer-events:none;';
  wrap.appendChild(bar);
  wrap.appendChild(box);
  document.documentElement.appendChild(wrap);

  let startX = 0, startY = 0, dragging = false;

  function cleanup() {
    wrap.remove();
    window.__galtibookOverlay = false;
    document.removeEventListener('keydown', onKey, true);
  }
  function onKey(e) {
    if (e.key === 'Escape') cleanup();
  }
  document.addEventListener('keydown', onKey, true);

  wrap.addEventListener('mousedown', (e) => {
    dragging = true;
    startX = e.clientX; startY = e.clientY;
    box.style.display = 'block';
    box.style.left = startX + 'px'; box.style.top = startY + 'px';
    box.style.width = '0px'; box.style.height = '0px';
  });
  wrap.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const x = Math.min(startX, e.clientX), y = Math.min(startY, e.clientY);
    const w = Math.abs(e.clientX - startX), h = Math.abs(e.clientY - startY);
    box.style.left = x + 'px'; box.style.top = y + 'px';
    box.style.width = w + 'px'; box.style.height = h + 'px';
  });
  wrap.addEventListener('mouseup', (e) => {
    if (!dragging) return;
    dragging = false;
    const x = Math.min(startX, e.clientX), y = Math.min(startY, e.clientY);
    const w = Math.abs(e.clientX - startX), h = Math.abs(e.clientY - startY);
    cleanup();
    if (w < 20 || h < 20) return; // too small, treat as cancel
    chrome.runtime.sendMessage(
      { type: 'GALTI_CAPTURE', rect: { x, y, w, h }, dpr: window.devicePixelRatio || 1 },
      () => void chrome.runtime.lastError
    );
  });
})();
