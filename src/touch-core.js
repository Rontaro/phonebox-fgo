  // a sideways swipe turns the page (NAV: the neighbouring page ids), a vertical drag scrolls a .scroll box with momentum
  // (the panel's WebView does not fling inside a frame); dragged() tells a tap from the end of a drag
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let dragAt = 0;
  const dragged = () => Date.now() - dragAt < 350;
  document.documentElement.style.touchAction = 'pan-y';
  (() => {
    let x0 = null, y0 = 0, t0 = 0, axis = null, box = null, s0 = 0, manual = false, v = 0, ly = 0, lt = 0, raf = 0;
    document.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) { x0 = null; return; }
      const t = e.touches[0]; x0 = t.clientX; y0 = ly = t.clientY; t0 = lt = performance.now(); axis = null; v = 0; manual = false;
      cancelAnimationFrame(raf); box = e.target.closest('.scroll'); s0 = box ? box.scrollTop : 0;
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
      if (x0 === null) return;
      const t = e.touches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (!axis && Math.hypot(dx, dy) > 8) axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (!axis) return;
      dragAt = Date.now();
      if (axis !== 'y' || !box) return;
      if (!manual && Math.abs(dy) > 24 && box.scrollTop === s0 && box.scrollHeight > box.clientHeight + 2) manual = true;
      if (manual) { box.scrollTop = s0 - dy; const n = performance.now(); v = (ly - t.clientY) / Math.max(1, n - lt); ly = t.clientY; lt = n; }
    }, { passive: true });
    const end = (e) => {
      if (x0 === null) return;
      const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0, dt = performance.now() - t0; x0 = null;
      if (axis === 'x' && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3 && dt < 900) { const to = dx < 0 ? NAV.next : NAV.prev; if (to) phonebox.goto(to); return; }
      if (manual && box) { const el = box; let vel = v * 16;
        const step = () => { if (Math.abs(vel) < 0.4) return; el.scrollTop += vel; vel *= 0.94; raf = requestAnimationFrame(step); }; step(); }
    };
    document.addEventListener('touchend', end, { passive: true });
    document.addEventListener('touchcancel', end, { passive: true });
  })();
