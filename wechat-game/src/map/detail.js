const { regions, paint } = require("./geometry");
const ui = require("../ui/canvas");

// An extra view remains available for targets too small even at the regional scale.
function detailView(mapView, piece) {
  const [left, top, right, bottom] = piece.bounds;
  const width = right - left;
  const height = bottom - top;
  if (Math.min(width, height) * mapView.transform.scale >= 16) return null;
  const board = mapView.area;
  // Size the inset against the active clip so it cannot spill over the locator or panel.
  const box = { x: board.x + 9, y: board.y + 9, w: Math.min(153, board.w * 0.65), h: Math.min(122, board.h - 18) };
  const area = { x: box.x + 4, y: box.y + 25, w: box.w - 8, h: box.h - 30 };
  const scale = Math.min(40, (area.w - 12) / Math.max(1, width), (area.h - 12) / Math.max(1, height));
  return { box, area, transform: {
    scale,
    x: area.x + (area.w - (left + right) * scale) / 2,
    y: area.y + (area.h - (top + bottom) * scale) / 2
  } };
}

function drawZoom(ctx, piece, { box, area, transform }, hint) {
  ui.rounded(ctx, box, 12, "#fffdf1", "#ab8e54");
  ui.text(ctx, "局部放大", box.x + 8, box.y + 13, 11, { color: ui.theme.muted });
  const { x, y, scale } = transform;
  const left = (area.x - x) / scale;
  const top = (area.y - y) / scale;
  const right = (area.x + area.w - x) / scale;
  const bottom = (area.y + area.h - y) / scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(area.x, area.y, area.w, area.h);
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  for (const nearby of regions.values()) {
    const [x1, y1, x2, y2] = nearby.bounds;
    if (x1 > right || x2 < left || y1 > bottom || y2 < top) continue;
    paint(ctx, nearby, "#c2dbc7", "#6f9a8d", 1 / scale);
  }
  // Match the main board: a hint strengthens the edge while the slot stays white.
  paint(ctx, piece, "#fff9e6", "#a2743a", (hint ? 2.6 : 2) / scale);
  ctx.restore();
}

module.exports = { detailView, drawZoom };
