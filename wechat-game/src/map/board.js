const { atlas, regions, paint, regionBounds, placeMap, screenPoint } = require("./geometry");
const { theme, rounded, text, star, dotPaper } = require("../ui/canvas");

// Render the overview, regional crop and hints from the same projected map geometry.
function drawIcon(ctx, codes, box) {
  const pieces = codes.map(code => regions.get(code));
  const [left, top, right, bottom] = regionBounds(codes);
  const scale = Math.min((box.w - 6) / Math.max(1, right - left), (box.h - 6) / Math.max(1, bottom - top));
  ctx.save();
  ctx.translate(box.x + (box.w - (left + right) * scale) / 2, box.y + (box.h - (top + bottom) * scale) / 2);
  ctx.scale(scale, scale);
  for (const piece of pieces) paint(ctx, piece, piece.color, "#44736b", 1 / scale);
  ctx.restore();
}

// Keep adjacent land visible in the crop while clipping it away from controls and the locator.
function drawMap(ctx, { area, transform }, mode, placed, style) {
  const { x, y, scale } = transform;
  ctx.save();
  rounded(ctx, area, 10);
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  for (const piece of regions.values()) {
    const belongs = mode && mode.codes.includes(piece.code);
    const vacant = belongs && !placed.has(piece.code) && style !== "locator";
    const color = style === "locator" && belongs ? "#e8ad63"
      : !mode || placed.has(piece.code) ? piece.color
      : vacant ? "#fff8e8" : "#bfd9c8";
    ctx.setLineDash(vacant ? [3 / scale, 3 / scale] : []);
    paint(ctx, piece, color, vacant ? "#738f82" : "#679282", (vacant ? 1.15 : 0.85) / scale);
  }
  ctx.setLineDash([]);
  if (style !== "region") {
    const [insetX, insetY, insetWidth, insetHeight] = atlas.inset;
    rounded(ctx, { x: insetX, y: insetY, w: insetWidth, h: insetHeight }, 6, "#e2f3ec", "#8eb8ac");
    for (const shape of atlas.sea) paint(ctx, shape, shape.line ? null : "#97c2aa", "#769b8e", 1.1);
  }
  ctx.restore();
}

// A wide region can use more of the screen when the locator moves below the board.
function regionalLayout(box, codes) {
  const [left, top, right, bottom] = regionBounds(codes);
  const margin = Math.max(8, Math.max(right - left, bottom - top) * 0.08);
  const bounds = [left - margin, top - margin, right + margin, bottom + margin];
  const board = { x: box.x + 8, y: box.y + 28, w: box.w - 16, h: box.h - 48 };
  const sideWidth = Math.min(122, Math.round(box.w * 0.29));
  const bottomHeight = Math.min(76, Math.round(box.h * 0.24));
  const beside = { ...board, w: board.w - sideWidth - 6 };
  const above = { ...board, h: board.h - bottomHeight };
  const sideTransform = placeMap(beside, bounds);
  const upperTransform = placeMap(above, bounds);
  if (upperTransform.scale > sideTransform.scale) {
    const w = Math.min(121, board.w);
    return {
      area: above, transform: upperTransform,
      card: { x: board.x + board.w - w, y: above.y + above.h + 6, w, h: bottomHeight - 6 }
    };
  }
  const h = sideWidth * 0.59 + 26;
  return {
    area: beside, transform: sideTransform,
    card: { x: beside.x + beside.w + 6, y: board.y + board.h - h, w: sideWidth, h }
  };
}

// Keep the locator outside the active puzzle clip so it cannot obscure or intercept a slot.
function resolveBoard(ctx, box, mode, placed, focused) {
  rounded(ctx, { ...box, y: box.y + 3 }, 17, focused ? "#c7b291" : "#b7d6cb");
  rounded(ctx, box, 17, focused ? "#f2dfbd" : theme.sea, focused ? "#ccb28d" : theme.seaLine);
  const fullArea = { ...box, h: box.h - 12 };
  const view = focused ? regionalLayout(box, mode.codes) : { area: fullArea, transform: placeMap(fullArea) };
  const { area, card } = view;
  if (focused) {
    text(ctx, mode.name + "拼图板", area.x + 6, box.y + 15, 12, { weight: 800 });
    rounded(ctx, area, 10, "#d9eade", "#bad1c3");
    dotPaper(ctx, area, 13, "#afccbf");
  } else {
    dotPaper(ctx, box, 13, "#a3cec4");
  }
  drawMap(ctx, view, mode, placed, focused ? "region" : "national");
  if (card) {
    const { x, y, w, h } = card;
    rounded(ctx, card, 10, "#fff8e8", "#cdb590");
    text(ctx, "全国定位", x + w / 2, y + 10, 11, { align: "center", weight: 800 });
    const locator = { x: x + 3, y: y + 18, w: w - 6, h: h - 22 };
    rounded(ctx, locator, 8, "#e2efe5");
    drawMap(ctx, { area: locator, transform: placeMap(locator) }, mode, new Set(), "locator");
  }
  return view;
}

function glow(ctx, { area, transform }, piece, hovered) {
  if (!piece) return;
  ctx.save();
  rounded(ctx, area, 10);
  ctx.clip();
  ctx.translate(transform.x, transform.y);
  ctx.scale(transform.scale, transform.scale);
  paint(ctx, piece, hovered ? "#ffe395" : "#fff0b3", "#ac7631", 2.2 / transform.scale);
  ctx.restore();
}

function sparkles(ctx, transform, piece, elapsed) {
  const progress = elapsed / 540;
  if (progress < 0 || progress >= 1) return;
  const [x, y] = screenPoint(transform, piece.anchor);
  ctx.save();
  ctx.globalAlpha = (1 - progress) * Math.min(1, progress * 13);
  for (const [dx, dy, size] of [[-35, -16, 6], [-14, -37, 8], [13, -26, 7], [29, -13, 5]]) {
    star(ctx, x + dx * progress, y + dy * progress, size * (0.9 + progress), "#efaa45");
  }
  ctx.restore();
}

module.exports = { drawIcon, resolveBoard, glow, sparkles };
