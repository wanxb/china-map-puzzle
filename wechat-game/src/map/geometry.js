const atlas = require("../../assets/map/atlas-data");
const palette = ["#81ba94", "#edbd64", "#e59b88", "#88b6d3", "#aaa4cf", "#bbcb7a"];

// All map layers work in one projected coordinate space, including touch hit tests.
const regions = new Map(atlas.regions.map((region, index) => [region.code, {
  ...region, color: palette[index % palette.length]
}]));

function contains(region, x, y) {
  const [left, top, right, bottom] = region.bounds;
  if (x < left || x > right || y < top || y > bottom) return false;
  let inside = false;
  // The even-odd rule handles holes and disjoint polygons without winding assumptions.
  for (const ring of region.rings) {
    for (let index = 0, previous = ring.length - 2; index < ring.length; previous = index, index += 2) {
      const ay = ring[previous + 1];
      const by = ring[index + 1];
      if ((ay > y) === (by > y)) continue;
      const edge = ring[previous] + (y - ay) * (ring[index] - ring[previous]) / (by - ay);
      if (x < edge) inside = !inside;
    }
  }
  return inside;
}

// A visual anchor should sit on the shape even when its bounds center falls in the sea.
for (const region of regions.values()) {
  const [left, top, right, bottom] = region.bounds;
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;
  let best = [centerX, centerY];
  let distance = Infinity;
  for (let row = 0; row < 17; row += 1) {
    for (let column = 0; column < 17; column += 1) {
      const x = left + (right - left) * (column + 0.5) / 17;
      const y = top + (bottom - top) * (row + 0.5) / 17;
      const candidate = (x - centerX) ** 2 + (y - centerY) ** 2;
      if (candidate < distance && contains(region, x, y)) {
        best = [x, y];
        distance = candidate;
      }
    }
  }
  region.anchor = best;
}

// The tray thumbnail and the regional board frame the same complete outlines.
function regionBounds(codes) {
  return codes.reduce(([left, top, right, bottom], code) => {
    const [x1, y1, x2, y2] = regions.get(code).bounds;
    return [Math.min(left, x1), Math.min(top, y1), Math.max(right, x2), Math.max(bottom, y2)];
  }, [Infinity, Infinity, -Infinity, -Infinity]);
}

// Scale and center a crop without changing the source coordinates used by hit tests.
function placeMap(box, [left, top, right, bottom] = [0, 0, atlas.width, atlas.height]) {
  const scale = Math.min((box.w - 12) / (right - left), (box.h - 12) / (bottom - top));
  return {
    scale, x: box.x + (box.w - (left + right) * scale) / 2,
    y: box.y + (box.h - (top + bottom) * scale) / 2
  };
}

function trace(ctx, region) {
  ctx.beginPath();
  for (const ring of region.rings) {
    ctx.moveTo(ring[0], ring[1]);
    for (let index = 2; index < ring.length; index += 2) ctx.lineTo(ring[index], ring[index + 1]);
    if (!region.line) ctx.closePath();
  }
}

function paint(ctx, region, fill, edge, width) {
  trace(ctx, region);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = edge;
  ctx.lineWidth = width;
  ctx.stroke();
}

function screenPoint(transform, [x, y]) {
  return [transform.x + x * transform.scale, transform.y + y * transform.scale];
}

function insideBox(box, x, y) {
  return x >= box.x && y >= box.y && x <= box.x + box.w && y <= box.y + box.h;
}

module.exports = { atlas, regions, paint, contains, regionBounds, placeMap, screenPoint, insideBox };
