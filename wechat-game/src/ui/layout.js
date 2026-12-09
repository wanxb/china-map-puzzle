// Keep all drawing and hit tests in the same logical coordinates. Only windows smaller
// than the compact layout scale down, so small handsets retain full-size controls when possible.
function createLayout({ windowWidth: w, windowHeight: h, pixelRatio, safeArea, menu }) {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
  const ratio = Math.min(2, Math.max(1, pixelRatio || 1));
  if (w < h) return { w, h, ratio, scale: 1, portrait: true };

  const safe = safeArea && safeArea.left >= 0 && safeArea.top >= 0 && safeArea.right <= w && safeArea.bottom <= h &&
    safeArea.right > safeArea.left && safeArea.bottom > safeArea.top ? safeArea : null;
  const safeLeft = Math.max(10, safe ? safe.left + 6 : 10);
  const safeTop = Math.max(8, safe ? safe.top + 3 : 8);
  const safeRight = Math.min(w - 10, safe ? safe.right - 6 : w - 10);
  const safeBottom = Math.min(h - 8, safe ? safe.bottom - 4 : h - 8);
  if (safeRight <= safeLeft || safeBottom <= safeTop) return null;
  const scale = Math.min(1, (safeRight - safeLeft) / 412, (safeBottom - safeTop) / 251);
  const left = safeLeft / scale;
  const right = safeRight / scale;
  const top = safeTop / scale;
  const bottom = safeBottom / scale;
  const usable = right - left;
  // The native capsule may occupy the header even on wide devices without a notch.
  const menuLimit = menu && menu.left > safeLeft && menu.left <= w && menu.top < safeTop + 46 * scale && menu.bottom > safeTop
    ? Math.min(right, (menu.left - 8) / scale) : right;
  const split = Math.max(183, Math.round(usable * 0.30));
  const bodyY = top + 51;
  const bodyH = bottom - bodyY;
  return {
    w, h, ratio, scale, left, right, top, usable, menuLimit,
    map: { x: left, y: bodyY, w: usable - split - 12, h: bodyH },
    tray: { x: right - split, y: bodyY, w: split, h: bodyH }
  };
}

module.exports = createLayout;
