const headerButtonHeight = 44;
const capsuleGap = 8;
// Allow for the back button, full title, and settings target on the same row.
const minHeaderWidth = 270;

// Keep all drawing and hit tests in the same logical coordinates. Only windows smaller
// than the compact layout scale down, so small handsets retain full-size controls when possible.
function createLayout({ windowWidth: w, windowHeight: h, pixelRatio, safeArea, menu, screenTop, platform }) {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
  const ratio = Math.min(2, Math.max(1, pixelRatio || 1));
  if (w < h) return { w, h, ratio, scale: 1, portrait: true };

  const safe = safeArea && safeArea.left >= 0 && safeArea.top >= 0 && safeArea.right <= w && safeArea.bottom <= h &&
    safeArea.right > safeArea.left && safeArea.bottom > safeArea.top ? safeArea : null;
  const safeLeft = Math.max(10, safe ? safe.left + 6 : 10);
  let safeTop = Math.max(8, safe ? safe.top + 3 : 8);
  const safeRight = Math.min(w - 10, safe ? safe.right - 6 : w - 10);
  const safeBottom = Math.min(h - 8, safe ? safe.bottom - 4 : h - 8);
  if (safeRight <= safeLeft || safeBottom <= safeTop) return null;
  const minLayoutHeight = 251;
  let scale = Math.min(1, (safeRight - safeLeft) / 412, (safeBottom - safeTop) / minLayoutHeight);
  let headerRight = safeRight;
  // The capsule API uses screen coordinates. Desktop title bars can also report a zero window offset.
  const offsetY = Number.isFinite(screenTop) ? screenTop : 0;
  const desktopTitleBar = offsetY === 0 && (platform === "windows" || platform === "mac" || platform === "ohos_pc");
  if (!desktopTitleBar && menu && [menu.left, menu.right, menu.top, menu.bottom].every(Number.isFinite) &&
      menu.right > menu.left && menu.bottom > menu.top) {
    const menuTop = menu.top - offsetY;
    const menuBottom = menu.bottom - offsetY;
    if (menu.left < safeRight && menu.right > safeLeft && menuTop < safeTop + headerButtonHeight * scale && menuBottom > safeTop) {
      const leftOfMenu = menu.left - capsuleGap;
      const belowMenu = menuBottom + capsuleGap;
      if (leftOfMenu - safeLeft >= minHeaderWidth * scale) {
        headerRight = leftOfMenu;
      } else if (belowMenu < safeBottom) {
        // Move the whole header down so a narrow capsule gap never removes the settings entry.
        safeTop = belowMenu;
        scale = Math.min(scale, (safeBottom - safeTop) / minLayoutHeight);
      }
    }
  }
  const left = safeLeft / scale;
  const right = safeRight / scale;
  const top = safeTop / scale;
  const bottom = safeBottom / scale;
  const usable = right - left;
  const split = Math.max(183, Math.round(usable * 0.30));
  const bodyY = top + 51;
  const bodyH = bottom - bodyY;
  return {
    w, h, ratio, scale, left, right, top, usable, headerRight: headerRight / scale, headerButtonHeight,
    map: { x: left, y: bodyY, w: usable - split - 12, h: bodyH },
    tray: { x: right - split, y: bodyY, w: split, h: bodyH }
  };
}

module.exports = createLayout;
