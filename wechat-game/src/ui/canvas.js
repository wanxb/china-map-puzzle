const theme = {
  ink: "#254849", muted: "#4e6b65", paper: "#fff8e7", line: "#e0cfa8",
  sea: "#ccebe6", seaLine: "#9bcac1", flag: "#a04530", gold: "#ffce77"
};

// Paths and component shapes use only drawing commands shared by WeChat Canvas 2D.
function rounded(ctx, box, radius, fill, border) {
  const { x, y, w, h } = box;
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (border) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = border;
    ctx.stroke();
  }
}

function text(ctx, value, x, y, size, style = {}) {
  ctx.fillStyle = style.color || theme.ink;
  ctx.font = (style.weight || 650) + " " + size + "px 'Microsoft YaHei', 'PingFang SC', sans-serif";
  ctx.textAlign = style.align || "left";
  ctx.textBaseline = "middle";
  ctx.fillText(String(value), x, y, style.max || 2000);
}

function star(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.quadraticCurveTo(x + radius * 0.14, y - radius * 0.15, x + radius, y);
  ctx.quadraticCurveTo(x + radius * 0.14, y + radius * 0.14, x, y + radius);
  ctx.quadraticCurveTo(x - radius * 0.15, y + radius * 0.14, x - radius, y);
  ctx.quadraticCurveTo(x - radius * 0.15, y - radius * 0.15, x, y - radius);
  ctx.fill();
}

// Use the same padlock on the home entry and the chapter cards to show a locked target.
function lock(ctx, x, y) {
  const color = "#777362";
  ctx.beginPath();
  ctx.arc(x, y - 3, 3.5, Math.PI, 0);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = color;
  ctx.stroke();
  rounded(ctx, { x: x - 5.5, y: y - 3, w: 11, h: 8 }, 2, color);
  rounded(ctx, { x: x - 0.7, y: y - 0.3, w: 1.4, h: 3 }, 0.7, "#f4efe2");
}

function dotPaper(ctx, box, gap, color) {
  ctx.fillStyle = color;
  for (let y = box.y + 10; y < box.y + box.h - 8; y += gap) {
    for (let x = box.x + 10; x < box.x + box.w - 8; x += gap) ctx.fillRect(x, y, 1.2, 1.2);
  }
}

function button(ctx, box, title, style = {}) {
  // Header controls can draw a shallower face while the controller keeps the full touch box.
  const faceHeight = style.faceHeight ?? box.h;
  const face = { ...box, y: box.y + (box.h - faceHeight) / 2, h: faceHeight };
  const shadowDepth = faceHeight < box.h ? 1 : 3;
  const fill = style.disabled ? "#f4efe2" : style.primary ? theme.gold : style.fill || "#fffdf4";
  const border = style.disabled ? "#e1dbc9" : style.primary ? "#b67a39" : style.border || theme.line;
  const shadow = style.primary ? "#be833e" : "#e5d5b2";
  const move = style.pressed ? Math.min(shadowDepth, 2) : 0;
  rounded(ctx, { ...face, y: face.y + shadowDepth }, style.radius || 12, shadow);
  rounded(ctx, { ...face, y: face.y + move }, style.radius || 12, fill, border);
  const textX = style.align === "left" ? face.x + 14 : face.x + face.w / 2;
  const textStyle = { align: style.align || "center", color: style.disabled ? "#76766b" : theme.ink, weight: 750, max: face.w - 12 };
  text(ctx, title, textX, face.y + face.h / 2 + move - (style.caption ? 7 : 0), style.size || 15, textStyle);
  if (style.caption) text(ctx, style.caption, textX, face.y + face.h / 2 + 13 + move, 11, { ...textStyle, color: theme.muted });
}

function stamp(ctx, x, y, label, time, fit = 1) {
  const elapsed = Math.min(1, time / 530);
  const bounce = 1 + (1 - elapsed) * 0.23 * Math.cos(8 * elapsed);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.15);
  // Fit the whole stamp, including its animated bounce, in the space reserved by the tray.
  ctx.scale(bounce * fit, bounce * fit);
  rounded(ctx, { x: -40, y: -40, w: 80, h: 80 }, 40, "#fff0cf", "#bc6247");
  rounded(ctx, { x: -35, y: -35, w: 70, h: 70 }, 35, null, "#bc6247");
  star(ctx, 0, -13, 12, "#bd5a40");
  text(ctx, label, 0, 12, 14, { align: "center", color: theme.flag, weight: 800, max: 61 });
  ctx.restore();
}

module.exports = { theme, rounded, text, button, star, lock, dotPaper, stamp };
