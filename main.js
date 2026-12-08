const SVG_NS = "http://www.w3.org/2000/svg";

const board = document.getElementById("board");
const targetLayer = document.getElementById("targetLayer");
const geoLabelLayer = document.getElementById("geoLabelLayer");
const pieceLayer = document.getElementById("pieceLayer");
const labelLayer = document.getElementById("labelLayer");
const dockFrame = document.getElementById("dockFrame");

const MAP_AREA = { x: 80, y: 24, width: 840, height: 460 };

const SNAP_DISTANCE_MOUSE = 24;
const SNAP_DISTANCE_TOUCH = 36;

const CELEBRATION_CONFIG = {
  bursts: 4,
  burstDelayMs: 180,
  burstEmojiCount: 20,
  burstEmojiDiversity: 12,
  emojiPool: ["✨", "🎉", "🎊", "🥳", "😄", "😁", "😍", "❤️", "💖", "💕", "💗", "👍", "🙌", "🫶", "🎀"],
  positionXRange: [0.26, 0.74],
  positionYRange: [0.24, 0.46],
  radialX: 13,
};

const PROVINCE_NAME_BY_CODE = {
  110000: "北京",
  120000: "天津",
  130000: "河北",
  140000: "山西",
  150000: "内蒙古",
  210000: "辽宁",
  220000: "吉林",
  230000: "黑龙江",
  310000: "上海",
  320000: "江苏",
  330000: "浙江",
  340000: "安徽",
  350000: "福建",
  360000: "江西",
  370000: "山东",
  410000: "河南",
  420000: "湖北",
  430000: "湖南",
  440000: "广东",
  450000: "广西",
  460000: "海南",
  500000: "重庆",
  510000: "四川",
  520000: "贵州",
  530000: "云南",
  540000: "西藏",
  610000: "陕西",
  620000: "甘肃",
  630000: "青海",
  640000: "宁夏",
  650000: "新疆",
  710000: "台湾",
  810000: "香港",
  820000: "澳门",
};

const PROVINCE_ORDER = [
  110000, 120000, 130000, 140000, 150000,
  210000, 220000, 230000,
  310000, 320000, 330000, 340000, 350000, 360000, 370000,
  410000, 420000, 430000, 440000, 450000, 460000,
  500000, 510000, 520000, 530000, 540000,
  610000, 620000, 630000, 640000, 650000,
  710000, 810000, 820000,
];

const SMALL_REGION_SCALE = {
  // Keep HK/Macao close to true map relation with Guangdong.
  810000: 1,
  820000: 1,
};

const PIECE_COLOR_PALETTE = [
  // Interleaved across the full hue wheel so greedy coloring picks
  // maximally different hues even when few slots are free.
  "#e8423a",  // ~0   deep red
  "#43c3ac",  // ~172 teal
  "#8bcf67",  // ~95  green
  "#a67de6",  // ~270 purple
  "#f0c040",  // ~45  amber
  "#6f86e8",  // ~225 indigo
  "#3db87a",  // ~150 emerald
  "#e67db1",  // ~330 pink
  "#f4956a",  // ~20  peach
  "#2baacc",  // ~195 sky
  "#a8d650",  // ~80  yellow-green
  "#9264df",  // ~260 violet
  "#f2d15f",  // ~50  yellow
  "#4ea6e5",  // ~207 blue
  "#7ecfd4",  // ~183 light teal
  "#f06882",  // ~350 rose
  "#f4a742",  // ~35  orange
  "#2e7fdb",  // ~215 deep blue
  "#f26b5b",  // ~5   coral red
  "#d45cb0",  // ~310 mauve
];

const GEOMETRY_OVERRIDES = {};

const TINY_LABEL_OFFSETS = {
  110000: { x: 20, y: -14 },
  120000: { x: 22, y: 8 },
  310000: { x: 18, y: 14 },
  500000: { x: -22, y: -8 },
  460000: { x: 2, y: 16 },
  710000: { x: 18, y: 16 },
  810000: { x: 20, y: -12 },
  820000: { x: 20, y: 16 },
};

const GEO_CONTEXT_LABELS = [
  { name: "俄罗斯", type: "country", lon: 129.2, lat: 52.8 },
  { name: "蒙古", type: "country", lon: 104.0, lat: 46.9 },
  { name: "朝鲜", type: "country", lon: 127.2, lat: 40.7 },
  { name: "日本", type: "country", lon: 137.4, lat: 37.0 },
  { name: "越南", type: "country", lon: 107.6, lat: 16.7 },
  { name: "老挝", type: "country", lon: 102.5, lat: 19.3 },
  { name: "缅甸", type: "country", lon: 97.3, lat: 20.4 },
  { name: "印度", type: "country", lon: 81.0, lat: 24.0 },
  { name: "尼泊尔", type: "country", lon: 84.0, lat: 28.0 },
  { name: "不丹", type: "country", lon: 90.5, lat: 27.6 },
  { name: "巴基斯坦", type: "country", lon: 70.4, lat: 30.4 },
  { name: "渤海", type: "sea", lon: 120.6, lat: 39.5 },
  { name: "黄海", type: "sea", lon: 124.1, lat: 34.7 },
  { name: "东海", type: "sea", lon: 126.0, lat: 28.6 },
  { name: "台湾海峡", type: "sea", lon: 119.4, lat: 24.8 },
  { name: "南海", type: "sea", lon: 116.0, lat: 16.2 },
  { name: "北部湾", type: "bay", lon: 108.2, lat: 20.7 },
  { name: "孟加拉湾", type: "bay", lon: 90.9, lat: 15.1 },
];

const GEO_CONTEXT_LABEL_OVERRIDES = {
  "渤海": { angle: -18, searchAngle: -20 },
  "台湾海峡": { angle: -22, searchAngle: 0 },
};

let state = {
  pieces: [],
  placedCount: 0,
  totalCount: 0,
  dragging: null,
  snapHintEl: null,
  labelDragBound: false,
};

function clamp(num, min, max) {
  return Math.max(min, Math.min(max, num));
}

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function hexToRgb(hex) {
  const raw = String(hex || "").replace("#", "").trim();
  if (raw.length !== 6 || !/^[0-9a-fA-F]{6}$/.test(raw)) {
    console.warn(`Invalid hex color: ${hex}, using default gray`);
    return { r: 120, g: 120, b: 120 };
  }
  return {
    r: parseInt(raw.slice(0, 2), 16),
    g: parseInt(raw.slice(2, 4), 16),
    b: parseInt(raw.slice(4, 6), 16),
  };
}

function rgbToHex(r, g, b) {
  const toHex = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function shadeHex(hex, amount) {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex(r + amount, g + amount, b + amount);
}

function getShortProvinceName(name) {
  if (!name) return "";
  if (name === "内蒙古") return "内蒙";
  if (name === "黑龙江") return "龙江";
  if (name.length <= 2) return name;
  return name.slice(0, 2);
}

function appendAdaptivePieceLabel(pathData, code, name, scale) {
  if (!labelLayer) return null;

  const pieceW = pathData.width * scale;
  const pieceH = pathData.height * scale;
  const textLen = Math.max(1, String(name || "").length);
  const fitFont = Math.min(pieceW / (textLen * 1.1), pieceH * 0.58);
  const useInner = pieceW >= 34 && pieceH >= 14 && fitFont >= 7.2;

  if (useInner) {
    const innerLabel = createSvgEl("text", {
      class: "piece-label piece-label--inner",
      "data-code": String(code),
      "text-anchor": "middle",
      "font-size": clamp(fitFont, 7.5, 11).toFixed(1),
    });
    innerLabel.textContent = name;
    labelLayer.appendChild(innerLabel);
    return {
      type: "inner",
      innerLabel,
      dy: 4,
    };
  }

  const shortName = getShortProvinceName(name);
  const customOffset = TINY_LABEL_OFFSETS[code] || null;
  const offsetX = customOffset ? customOffset.x : 18;
  const offsetY = customOffset ? customOffset.y : -12;
  const labelX = pathData.cx + offsetX;
  const labelY = pathData.cy + offsetY;
  const textW = shortName.length * 10 + 10;

  const calloutLine = createSvgEl("line", {
    class: "piece-callout-line",
  });

  const calloutBg = createSvgEl("rect", {
    width: textW.toFixed(2),
    height: "16",
    rx: "7",
    ry: "7",
    class: "piece-callout-bg",
  });

  const calloutLabel = createSvgEl("text", {
    class: "piece-label piece-label--callout",
    "data-code": String(code),
    "text-anchor": "middle",
  });
  calloutLabel.textContent = shortName;

  labelLayer.appendChild(calloutLine);
  labelLayer.appendChild(calloutBg);
  labelLayer.appendChild(calloutLabel);

  return {
    type: "callout",
    calloutLine,
    calloutBg,
    calloutLabel,
    offsetX,
    offsetY,
    textW,
  };
}

function updatePieceLabelPosition(piece) {
  const meta = piece.labelMeta;
  if (!meta) return;

  const baseX = piece.cx + piece.dx;
  const baseY = piece.cy + piece.dy;

  if (meta.type === "inner") {
    meta.innerLabel.setAttribute("x", baseX.toFixed(2));
    meta.innerLabel.setAttribute("y", (baseY + meta.dy).toFixed(2));
    return;
  }

  const labelX = baseX + meta.offsetX;
  const labelY = baseY + meta.offsetY;

  meta.calloutLine.setAttribute("x1", baseX.toFixed(2));
  meta.calloutLine.setAttribute("y1", baseY.toFixed(2));
  meta.calloutLine.setAttribute("x2", labelX.toFixed(2));
  meta.calloutLine.setAttribute("y2", labelY.toFixed(2));

  meta.calloutBg.setAttribute("x", (labelX - meta.textW / 2).toFixed(2));
  meta.calloutBg.setAttribute("y", (labelY - 8).toFixed(2));
  meta.calloutLabel.setAttribute("x", labelX.toFixed(2));
  meta.calloutLabel.setAttribute("y", (labelY + 4).toFixed(2));
}

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  return el;
}

function clearNode(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

function getSvgDefs() {
  let defs = board.querySelector("defs");
  if (!defs) {
    defs = createSvgEl("defs");
    board.insertBefore(defs, board.firstChild);
  }
  return defs;
}

function ensurePieceGradient(defs, code, baseColor) {
  const gradId = `pieceGrad-${code}`;
  if (document.getElementById(gradId)) return gradId;

  const gradient = createSvgEl("linearGradient", {
    id: gradId,
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1",
  });
  gradient.appendChild(createSvgEl("stop", { offset: "0%", "stop-color": shadeHex(baseColor, 28) }));
  gradient.appendChild(createSvgEl("stop", { offset: "58%", "stop-color": baseColor }));
  gradient.appendChild(createSvgEl("stop", { offset: "100%", "stop-color": shadeHex(baseColor, -22) }));
  defs.appendChild(gradient);
  return gradId;
}

function normalizeCoord(value) {
  return Number(value.toFixed(3));
}

function collectEdgeMap(feature) {
  const code = Number(feature.properties?.adcode || feature.properties?.code || 0);
  const edgeMap = new Map();
  const rings = ringsFromGeometry(feature.geometry);

  rings.forEach((ring) => {
    if (!Array.isArray(ring) || ring.length < 2) return;
    for (let i = 0; i < ring.length - 1; i += 1) {
      const a = ring[i];
      const b = ring[i + 1];
      if (!Array.isArray(a) || !Array.isArray(b)) continue;

      const a0 = `${normalizeCoord(a[0])},${normalizeCoord(a[1])}`;
      const b0 = `${normalizeCoord(b[0])},${normalizeCoord(b[1])}`;
      const key = a0 < b0 ? `${a0}|${b0}` : `${b0}|${a0}`;
      if (!edgeMap.has(key)) edgeMap.set(key, new Set());
      edgeMap.get(key).add(code);
    }
  });

  return edgeMap;
}

function buildAdjacencyMap(features) {
  const adjacency = new Map();
  features.forEach((feature) => {
    const code = Number(feature.properties?.adcode || feature.properties?.code || 0);
    adjacency.set(code, new Set());
  });

  const globalEdgeMap = new Map();
  features.forEach((feature) => {
    const edgeMap = collectEdgeMap(feature);
    edgeMap.forEach((codes, key) => {
      if (!globalEdgeMap.has(key)) globalEdgeMap.set(key, new Set());
      codes.forEach((code) => globalEdgeMap.get(key).add(code));
    });
  });

  globalEdgeMap.forEach((codes) => {
    if (codes.size < 2) return;
    const arr = [...codes];
    for (let i = 0; i < arr.length; i += 1) {
      for (let j = i + 1; j < arr.length; j += 1) {
        adjacency.get(arr[i])?.add(arr[j]);
        adjacency.get(arr[j])?.add(arr[i]);
      }
    }
  });

  return adjacency;
}

function assignProvinceColors(features) {
  const adjacency = buildAdjacencyMap(features);
  const degreeSorted = [...adjacency.keys()].sort((a, b) => {
    const da = adjacency.get(a)?.size || 0;
    const db = adjacency.get(b)?.size || 0;
    return db - da;
  });

  // Shuffle the color pool each run so provinces do not keep fixed colors.
  const colorPool = shuffleArray([...PIECE_COLOR_PALETTE]);
  const colorByCode = new Map();
  const usageCount = new Map(colorPool.map((c) => [c, 0]));
  degreeSorted.forEach((code) => {
    const used = new Set();
    adjacency.get(code)?.forEach((neighbor) => {
      if (colorByCode.has(neighbor)) used.add(colorByCode.get(neighbor));
    });

    // Pick least-used available colors, then randomize within ties.
    let chosen = null;
    let minUsage = Infinity;
    const leastUsedCandidates = [];
    for (let i = 0; i < colorPool.length; i += 1) {
      const color = colorPool[i];
      if (!used.has(color)) {
        const usage = usageCount.get(color) ?? 0;
        if (usage < minUsage) {
          minUsage = usage;
          leastUsedCandidates.length = 0;
          leastUsedCandidates.push(color);
        } else if (usage === minUsage) {
          leastUsedCandidates.push(color);
        }
      }
    }

    if (leastUsedCandidates.length > 0) {
      chosen = leastUsedCandidates[Math.floor(Math.random() * leastUsedCandidates.length)];
    }
    if (!chosen) chosen = colorPool[0] || PIECE_COLOR_PALETTE[0];
    usageCount.set(chosen, (usageCount.get(chosen) ?? 0) + 1);
    colorByCode.set(code, chosen);
  });

  return colorByCode;
}

function toSvgPt(ctmInv, clientX, clientY) {
  return {
    x: ctmInv.a * clientX + ctmInv.c * clientY + ctmInv.e,
    y: ctmInv.b * clientX + ctmInv.d * clientY + ctmInv.f,
  };
}

function beginPieceDrag(piece, evt) {
  if (!piece || piece.locked) return false;
  if (state.dragging) return false;

  evt.preventDefault();

  const ctm = board.getScreenCTM();
  if (!ctm) return false;

  pieceLayer.appendChild(piece.el);
  try {
    piece.el.setPointerCapture(evt.pointerId);
  } catch (err) {
    // Ignore capture failures; window-level fallback listeners still keep drag stable.
  }
  piece.el.classList.remove("returning");
  piece.el.classList.add("dragging");

  const ctmInv = ctm.inverse();
  const p0 = toSvgPt(ctmInv, evt.clientX, evt.clientY);

  state.dragging = {
    piece,
    pointerId: evt.pointerId,
    pointerType: evt.pointerType || "mouse",
    ctmInv,
    startSvgX: p0.x,
    startSvgY: p0.y,
    baseDx: piece.dx,
    baseDy: piece.dy,
    pendingDx: piece.dx,
    pendingDy: piece.dy,
    rafId: 0,
  };
  return true;
}

function updatePieceTransform(piece) {
  // Use translation only on the piece group so layout coordinates remain exact.
  const last = piece._lastTransform || {};
  if (last.dx === piece.dx && last.dy === piece.dy) {
    return;
  }
  piece._lastTransform = { dx: piece.dx, dy: piece.dy };
  piece.el.setAttribute("transform", `translate(${piece.dx.toFixed(2)} ${piece.dy.toFixed(2)})`);
  updatePieceLabelPosition(piece);
}

function distance2(x1, y1, x2, y2) {
  const dx = x1 - x2;
  const dy = y1 - y2;
  return dx * dx + dy * dy;
}

function clearSnapHint() {
  if (!state.snapHintEl) return;
  state.snapHintEl.classList.remove("snap-ready");
  state.snapHintEl = null;
}

function updateSnapHint(piece, pointerType) {
  if (!piece || piece.locked || !piece.targetEl) {
    clearSnapHint();
    return;
  }

  const threshold = pointerType === "touch" ? SNAP_DISTANCE_TOUCH : SNAP_DISTANCE_MOUSE;
  const nearOrigin = distance2(piece.dx, piece.dy, 0, 0) <= threshold * threshold;
  if (!nearOrigin) {
    clearSnapHint();
    return;
  }

  if (state.snapHintEl && state.snapHintEl !== piece.targetEl) {
    state.snapHintEl.classList.remove("snap-ready");
  }
  piece.targetEl.classList.add("snap-ready");
  state.snapHintEl = piece.targetEl;
}

function lockPiece(piece) {
  clearSnapHint();
  piece.locked = true;
  piece.dx = 0;
  piece.dy = 0;
  piece.el.classList.remove("dragging", "returning");
  piece.el.classList.add("locked");
  updatePieceTransform(piece);

  state.placedCount += 1;

  if (state.placedCount === state.totalCount) {
    if (dockFrame) dockFrame.classList.add("dock-frame--hidden");
    celebrate();
  }
}

function returnPiece(piece) {
  clearSnapHint();
  piece.el.classList.remove("dragging");
  piece.el.classList.add("returning");

  piece.dx = piece.dockDx;
  piece.dy = piece.dockDy;
  updatePieceTransform(piece);

  const onEnd = () => {
    piece.el.classList.remove("returning");
    piece.el.removeEventListener("transitionend", onEnd);
  };
  piece.el.addEventListener("transitionend", onEnd);
}

function bindPieceDrag(piece) {
  const el = piece.el;

  const onPointerMove = (evt) => {
    const drag = state.dragging;
    if (!drag || drag.pointerId !== evt.pointerId || drag.piece !== piece || piece.locked) return;

    // Fallback for cases where pointerup is missed while moving very fast.
    if (evt.pointerType === "mouse" && evt.buttons === 0) {
      finishDrag(evt, false);
      return;
    }

    const p = toSvgPt(drag.ctmInv, evt.clientX, evt.clientY);
    drag.pendingDx = drag.baseDx + (p.x - drag.startSvgX);
    drag.pendingDy = drag.baseDy + (p.y - drag.startSvgY);

    if (drag.rafId !== 0) return;
    drag.rafId = requestAnimationFrame(() => {
      drag.rafId = 0;
      if (state.dragging !== drag || piece.locked) return;
      piece.dx = drag.pendingDx;
      piece.dy = drag.pendingDy;
      updatePieceTransform(piece);
      updateSnapHint(piece, drag.pointerType);
    });
  };

  const finishDrag = (evt, canceled = false) => {
    const drag = state.dragging;
    if (!drag || drag.pointerId !== evt.pointerId || drag.piece !== piece) return;

    if (drag.rafId) {
      cancelAnimationFrame(drag.rafId);
      drag.rafId = 0;
    }

    state.dragging = null;
    clearSnapHint();
    try {
      el.releasePointerCapture(evt.pointerId);
    } catch (err) {
      // Ignore if capture already released.
    }

    el.classList.remove("dragging");

    if (piece.locked) {
      return;
    }

    if (canceled) {
      returnPiece(piece);
      return;
    }

    const threshold = drag.pointerType === "touch" ? SNAP_DISTANCE_TOUCH : SNAP_DISTANCE_MOUSE;
    const nearOrigin = distance2(piece.dx, piece.dy, 0, 0) <= threshold * threshold;
    if (nearOrigin) {
      lockPiece(piece);
    } else {
      returnPiece(piece);
    }
  };

  const forceCancelDrag = () => {
    const drag = state.dragging;
    if (!drag || drag.piece !== piece || piece.locked) return;
    const fakeEvt = { pointerId: drag.pointerId };
    finishDrag(fakeEvt, true);
  };

  const onLostPointerCapture = () => {
    // If capture is unexpectedly lost before pointerup, return piece to dock.
    const drag = state.dragging;
    if (drag && drag.piece === piece) {
      forceCancelDrag();
    }
  };

  el.addEventListener("pointerdown", (evt) => {
    beginPieceDrag(piece, evt);
  });

  el.addEventListener("pointermove", onPointerMove);
  el.addEventListener("pointerup", (evt) => finishDrag(evt, false));
  el.addEventListener("pointercancel", (evt) => finishDrag(evt, true));
  el.addEventListener("lostpointercapture", onLostPointerCapture);

  // Window-level fallback listeners keep drag robust under very fast movement.
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerup", (evt) => finishDrag(evt, false));
  window.addEventListener("pointercancel", (evt) => finishDrag(evt, true));
  window.addEventListener("blur", forceCancelDrag);
}

function forEachCoordinate(geometry, cb) {
  if (!geometry) return;

  const onPair = (pair) => {
    if (!Array.isArray(pair) || pair.length < 2) return;
    cb(pair[0], pair[1]);
  };

  if (geometry.type === "Polygon") {
    geometry.coordinates.forEach((ring) => ring.forEach(onPair));
    return;
  }

  if (geometry.type === "MultiPolygon") {
    geometry.coordinates.forEach((polygon) => polygon.forEach((ring) => ring.forEach(onPair)));
  }
}

function getFeatureBounds(features) {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;

  features.forEach((feature) => {
    forEachCoordinate(feature.geometry, (lon, lat) => {
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    });
  });

  return { minLon, minLat, maxLon, maxLat };
}

function buildProjector(features, area) {
  const bounds = getFeatureBounds(features);
  const lonSpan = bounds.maxLon - bounds.minLon;
  const latSpan = bounds.maxLat - bounds.minLat;

  const scaleX = area.width / lonSpan;
  const scaleY = area.height / latSpan;
  const scale = Math.min(scaleX, scaleY);

  const projectedWidth = lonSpan * scale;
  const projectedHeight = latSpan * scale;

  const offsetX = area.x + (area.width - projectedWidth) / 2;
  const offsetY = area.y + (area.height - projectedHeight) / 2;

  return function project(lon, lat) {
    return {
      x: offsetX + (lon - bounds.minLon) * scale,
      y: offsetY + (bounds.maxLat - lat) * scale,
    };
  };
}

function ringsFromGeometry(geometry) {
  if (!geometry) return [];
  if (geometry.type === "Polygon") return geometry.coordinates;
  if (geometry.type === "MultiPolygon") return geometry.coordinates.flat();
  return [];
}

function buildPathData(feature, project) {
  const code = Number(feature.properties?.adcode || feature.properties?.code || 0);
  // Keep coastal detail for Guangdong and tiny SAR regions.
  const keepTiny = code === 440000 || code === 810000 || code === 820000;
  const rings = ringsFromGeometry(feature.geometry);
  if (rings.length === 0) return null;

  let d = "";
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const ringArea = (pts) => {
    let sum = 0;
    for (let i = 0; i < pts.length; i += 1) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      sum += (a.x * b.y) - (b.x * a.y);
    }
    return Math.abs(sum) * 0.5;
  };

  rings.forEach((ring) => {
    const pts = ring.map((coord) => project(coord[0], coord[1]));
    if (pts.length < 3) return;

    let ringMinX = Infinity;
    let ringMinY = Infinity;
    let ringMaxX = -Infinity;
    let ringMaxY = -Infinity;
    pts.forEach((pt) => {
      if (pt.x < ringMinX) ringMinX = pt.x;
      if (pt.x > ringMaxX) ringMaxX = pt.x;
      if (pt.y < ringMinY) ringMinY = pt.y;
      if (pt.y > ringMaxY) ringMaxY = pt.y;
    });

    const spanX = ringMaxX - ringMinX;
    const spanY = ringMaxY - ringMinY;
    const area = ringArea(pts);
    // Drop tiny isolated geometry fragments that render as stray dots (e.g., around Tianjin).
    if (!keepTiny && area < 12 && spanX < 4 && spanY < 4) return;

    pts.forEach((pt, index) => {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
      d += `${index === 0 ? "M" : "L"}${pt.x.toFixed(2)} ${pt.y.toFixed(2)} `;
    });
    d += "Z ";
  });

  if (!d.trim()) return null;

  return {
    d: d.trim(),
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    width: maxX - minX,
    height: maxY - minY,
  };
}

function buildLinePathData(feature, project) {
  if (!feature?.geometry || feature.geometry.type !== "MultiLineString") return "";
  let d = "";
  feature.geometry.coordinates.forEach((line) => {
    if (!Array.isArray(line) || line.length < 2) return;
    line.forEach((coord, index) => {
      const pt = project(coord[0], coord[1]);
      d += `${index === 0 ? "M" : "L"}${pt.x.toFixed(2)} ${pt.y.toFixed(2)} `;
    });
  });
  return d.trim();
}

function renderGeoContextLabels(project, targetPaths = []) {
  if (!geoLabelLayer) return;
  clearNode(geoLabelLayer);

  const vb = board.viewBox?.baseVal;
  const maxBoardX = vb && Number.isFinite(vb.width) ? vb.width : 1000;
  const maxBoardY = vb && Number.isFinite(vb.height) ? vb.height : 700;
  const minX = 10;
  const minY = 12;
  const maxX = maxBoardX - 10;
  const maxY = maxBoardY - 12;

  const dockLeft = MAP_AREA.x;
  const dockRight = MAP_AREA.x + MAP_AREA.width;
  const dockTop = MAP_AREA.y + MAP_AREA.height + 8;
  const dockSafetyPad = 10;

  const occupied = [];
  const svgPoint = board.createSVGPoint ? board.createSVGPoint() : null;

  const getLabelBox = (x, y, name, angleDeg = 0) => {
    const baseW = Math.max(34, String(name).length * 12 + 6);
    const baseH = 14;
    const rad = (Math.abs(angleDeg) * Math.PI) / 180;
    const w = Math.abs(baseW * Math.cos(rad)) + Math.abs(baseH * Math.sin(rad));
    const h = Math.abs(baseW * Math.sin(rad)) + Math.abs(baseH * Math.cos(rad));
    return {
      left: x - w / 2,
      right: x + w / 2,
      top: y - h / 2,
      bottom: y + h / 2,
    };
  };

  const inDockArea = (box) => {
    const left = dockLeft - dockSafetyPad;
    const right = dockRight + dockSafetyPad;
    const top = dockTop - dockSafetyPad;
    return !(box.right < left || box.left > right || box.bottom < top);
  };

  const inProvinceFill = (box) => {
    if (!svgPoint) return false;
    const samplePoints = [];
    const cols = 5;
    const rows = 4;
    for (let c = 0; c < cols; c += 1) {
      const x = box.left + ((box.right - box.left) * c) / (cols - 1);
      for (let r = 0; r < rows; r += 1) {
        const y = box.top + ((box.bottom - box.top) * r) / (rows - 1);
        samplePoints.push({ x, y });
      }
    }

    for (let i = 0; i < targetPaths.length; i += 1) {
      const path = targetPaths[i];
      if (typeof path?.isPointInFill !== "function") continue;
      for (let j = 0; j < samplePoints.length; j += 1) {
        svgPoint.x = samplePoints[j].x;
        svgPoint.y = samplePoints[j].y;
        if (path.isPointInFill(svgPoint)) {
          return true;
        }
      }
    }
    return false;
  };

  const collidesWithLabels = (candidateBox) => {
    for (let i = 0; i < occupied.length; i += 1) {
      const box = occupied[i];
      if (!(candidateBox.right < box.left || candidateBox.left > box.right || candidateBox.bottom < box.top || candidateBox.top > box.bottom)) {
        return true;
      }
    }
    return false;
  };

  const isValidPoint = (x, y, name, angle) => {
    const box = getLabelBox(x, y, name, angle);
    if (box.left < minX || box.right > maxX || box.top < minY || box.bottom > maxY) return false;
    if (inDockArea(box)) return false;
    if (inProvinceFill(box)) return false;
    if (collidesWithLabels(box)) return false;
    return true;
  };

  const findPlacement = (anchorX, anchorY, name, angle, searchAngle = 0) => {
    if (isValidPoint(anchorX, anchorY, name, angle)) {
      return { x: anchorX, y: anchorY };
    }

    for (let r = 12; r <= 220; r += 12) {
      for (let deg = 0; deg < 360; deg += 20) {
        const sweep = searchAngle + deg;
        const altSweep = searchAngle - deg;
        const tryAngles = deg === 0 ? [sweep] : [sweep, altSweep];
        for (let k = 0; k < tryAngles.length; k += 1) {
          const rad = (tryAngles[k] * Math.PI) / 180;
          const x = clamp(anchorX + Math.cos(rad) * r, minX, maxX);
          const y = clamp(anchorY + Math.sin(rad) * r, minY, maxY);
          if (isValidPoint(x, y, name, angle)) {
            return { x, y };
          }
        }
      }
    }

    return {
      x: clamp(anchorX, minX, maxX),
      y: clamp(anchorY, minY, maxY),
    };
  };

  GEO_CONTEXT_LABELS.forEach((item) => {
    const override = GEO_CONTEXT_LABEL_OVERRIDES[item.name] || {};
    const angle = Number(override.angle || 0);
    const searchAngle = Number(override.searchAngle || 0);
    const anchor = project(item.lon, item.lat);
    const pos = findPlacement(anchor.x, anchor.y, item.name, angle, searchAngle);

    occupied.push(getLabelBox(pos.x, pos.y, item.name, angle));

    const text = createSvgEl("text", {
      class: `geo-context-label geo-context-label--${item.type}`,
      x: pos.x.toFixed(2),
      y: pos.y.toFixed(2),
      "text-anchor": "middle",
      "dominant-baseline": "middle",
    });
    if (angle !== 0) {
      text.setAttribute("transform", `rotate(${angle} ${pos.x.toFixed(2)} ${pos.y.toFixed(2)})`);
    }
    text.textContent = item.name;
    geoLabelLayer.appendChild(text);
  });
}

function syncDockFrameOutline() {
  if (!dockFrame) return;
  const vb = board.viewBox?.baseVal;
  const boardBottom = vb && Number.isFinite(vb.height) ? vb.height : 700;
  const x = MAP_AREA.x;
  const y = MAP_AREA.y + MAP_AREA.height + 8;
  const w = MAP_AREA.width;
  const h = Math.max(0, boardBottom - y);
  dockFrame.setAttribute("x", String(x));
  dockFrame.setAttribute("y", String(y));
  dockFrame.setAttribute("width", String(w));
  dockFrame.setAttribute("height", String(h));
}

function bindLabelDragOnce() {
  if (!labelLayer || state.labelDragBound) return;

  labelLayer.addEventListener("pointerdown", (evt) => {
    const label = evt.target?.closest?.(".piece-label[data-code]");
    if (!label) return;
    const code = Number(label.getAttribute("data-code"));
    const piece = state.pieces.find((p) => p.code === code);
    if (!piece) return;
    beginPieceDrag(piece, evt);
  });

  state.labelDragBound = true;
}

function syncGameStateWithPieces(pieces) {
  state.pieces = pieces;
  state.totalCount = pieces.length;
  state.placedCount = 0;
  state.dragging = null;
  clearSnapHint();
}

function createTargetsAndPieces(features, seaDashFeature = null) {
  clearNode(targetLayer);
  if (geoLabelLayer) clearNode(geoLabelLayer);
  clearNode(pieceLayer);
  if (labelLayer) clearNode(labelLayer);

  const project = buildProjector(features, MAP_AREA);
  syncDockFrameOutline();

  if (seaDashFeature) {
    const seaDashPath = buildLinePathData(seaDashFeature, project);
    if (seaDashPath) {
      const seaLine = createSvgEl("path", {
        d: seaDashPath,
        class: "sea-dash-line",
      });
      targetLayer.appendChild(seaLine);
    }
  }

  const defs = getSvgDefs();
  const colorByCode = assignProvinceColors(features);
  const pieces = [];
  const targetPaths = [];

  features.forEach((feature, idx) => {
    const code = Number(feature.properties?.adcode || feature.properties?.code || 0);
    const name = PROVINCE_NAME_BY_CODE[code] || feature.properties?.name || `区域${idx + 1}`;

    const pathData = buildPathData(feature, project);
    if (!pathData) return;

    const targetPath = createSvgEl("path", {
      d: pathData.d,
      class: "target-slot",
      "data-code": String(code),
    });
    targetLayer.appendChild(targetPath);
    targetPaths.push(targetPath);

    const group = createSvgEl("g", {
      class: "piece",
      "data-code": String(code),
      "data-name": name,
    });

    const scale = SMALL_REGION_SCALE[code] || 1;

    const baseColor = colorByCode.get(code) || PIECE_COLOR_PALETTE[0];
    // compute approximate bounding box size for the piece to help scattering
    const pieceWidth = pathData.width * scale;
    const pieceHeight = pathData.height * scale;
    const pieceRadius = Math.max(40, Math.max(pieceWidth, pieceHeight) * 0.6);
    const gradientId = ensurePieceGradient(defs, code, baseColor);

    const sidePath = createSvgEl("path", {
      d: pathData.d,
      class: "piece-side",
      fill: shadeHex(baseColor, -34),
      stroke: "none",
      opacity: "0.96",
    });

    const mapPath = createSvgEl("path", {
      d: pathData.d,
      class: "piece-top",
      fill: `url(#${gradientId})`,
      stroke: "rgba(255,255,255,0.95)",
      "stroke-width": (1.2 / scale).toFixed(3),
      "paint-order": "stroke",
    });

    const shadowPath = createSvgEl("path", {
      d: pathData.d,
      class: "piece-shadow",
      fill: "rgba(21, 38, 76, 0.26)",
      stroke: "none",
    });

    const baseTransform = scale !== 1
      ? `translate(${pathData.cx} ${pathData.cy}) scale(${scale}) translate(${-pathData.cx} ${-pathData.cy})`
      : "";

    const isSar = code === 810000 || code === 820000;
    if (!isSar) {
      shadowPath.setAttribute("transform", `${baseTransform} translate(2.8 3.1)`.trim());
      sidePath.setAttribute("transform", `${baseTransform} translate(1.6 2.2)`.trim());
    } else if (scale !== 1) {
      sidePath.setAttribute("transform", baseTransform);
      shadowPath.setAttribute("transform", baseTransform);
    }

    if (scale !== 1) {
      mapPath.setAttribute("transform", baseTransform);
    }

    if (!isSar) {
      group.appendChild(shadowPath);
      group.appendChild(sidePath);
    }
    group.appendChild(mapPath);
    const labelMeta = appendAdaptivePieceLabel(pathData, code, name, scale);

    pieceLayer.appendChild(group);

    pieces.push({
      code,
      name,
      el: group,
      targetEl: targetPath,
      cx: pathData.cx,
      cy: pathData.cy,
      dx: 0,
      dy: 0,
      dockDx: 0,
      dockDy: 0,
      locked: false,
      w: pieceWidth,
      h: pieceHeight,
      r: pieceRadius,
      labelMeta,
    });
  });

  // Scatter pieces around the map frame, with space around, not overlapping, not touching the frame
  scatterAroundMap(pieces);
  renderGeoContextLabels(project, targetPaths);

  bindLabelDragOnce();
  syncGameStateWithPieces(pieces);
}

function sortFeatures(features) {
  const orderMap = new Map(PROVINCE_ORDER.map((code, idx) => [code, idx]));
  return [...features].sort((a, b) => {
    const codeA = Number(a.properties?.adcode || a.properties?.code || 0);
    const codeB = Number(b.properties?.adcode || b.properties?.code || 0);
    const idxA = orderMap.has(codeA) ? orderMap.get(codeA) : 9999;
    const idxB = orderMap.has(codeB) ? orderMap.get(codeB) : 9999;
    return idxA - idxB;
  });
}

async function loadProvinceFeatures() {
  const data = window.__CHINA_GEOJSON__;
  if (!data || !Array.isArray(data.features)) {
    throw new Error("地图数据缺失，请检查 data/china-data.js");
  }

  const filtered = data.features.filter((feature) => {
    const code = Number(feature.properties?.adcode || feature.properties?.code || 0);
    return Boolean(PROVINCE_NAME_BY_CODE[code]);
  });

  const seaDashFeature = data.features.find(
    (feature) => feature?.properties?.name === "十段线" && feature?.geometry?.type === "MultiLineString"
  ) || null;

  const sorted = sortFeatures(filtered).map((feature) => {
    const code = Number(feature.properties?.adcode || feature.properties?.code || 0);
    if (!GEOMETRY_OVERRIDES[code]) return feature;
    return {
      ...feature,
      geometry: GEOMETRY_OVERRIDES[code],
    };
  });
  if (sorted.length !== 34) {
    console.warn(`当前加载省份数量为 ${sorted.length}，预期 34。`);
  }

  return {
    provinces: sorted,
    seaDashFeature,
  };
}

function launchEmojiBlastCelebrate() {
  if (typeof window.emojiBlast !== "function") return false;

  const W = window.innerWidth;
  const H = window.innerHeight;
  const cfg = CELEBRATION_CONFIG;

  function blastAt(position) {
    const blastEmojis = shuffleArray([...cfg.emojiPool]).slice(0, cfg.burstEmojiDiversity);

    window.emojiBlast({
      position,
      emojiCount: cfg.burstEmojiCount,
      emojis: blastEmojis,
      uniqueness: blastEmojis.length,
      physics: {
        // emoji-blast 0.12 uses the default downward angle when only acceleration is set.
        gravity: { acceleration: 0.34 },
        opacityDelay: 240,
        preserveOutOfBounds: false,
        fontSize: { min: 18, max: 32 },
        initialVelocities: {
          x: { min: -cfg.radialX, max: cfg.radialX },
          y: { min: -16.8, max: -12.2 },
          rotation: { min: -8, max: 8 },
        },
        rotation: { min: -55, max: 55 },
      },
      process(element) {
        element.style.filter = "drop-shadow(0 2px 3px rgba(0,0,0,0.24))";
      },
    });
  }

  for (let i = 0; i < cfg.bursts; i += 1) {
    const delay = i * cfg.burstDelayMs;
    const position = {
      x: W * (cfg.positionXRange[0] + Math.random() * (cfg.positionXRange[1] - cfg.positionXRange[0])),
      y: H * (cfg.positionYRange[0] + Math.random() * (cfg.positionYRange[1] - cfg.positionYRange[0])),
    };
    setTimeout(() => blastAt(position), delay);
  }

  return true;
}

function celebrate() {
  const launched = launchEmojiBlastCelebrate();
  if (!launched) {
    console.warn("emoji-blast not available, skipping celebration effect.");
  }
}

// Scatter puzzle pieces around the map frame with spacing, avoiding overlaps and frame contact
function scatterAroundMap(pieces) {
  // Distribute pieces uniformly in an invisible frame with strict in-frame bounds.
  // west/east = map frame left/right, top = map frame bottom, bottom = board bottom.
  const vb = board.viewBox?.baseVal;
  const boardBottom = vb && Number.isFinite(vb.height) ? vb.height : 700;
  const frameLeft = MAP_AREA.x;
  const frameRight = MAP_AREA.x + MAP_AREA.width;
  const frameTop = MAP_AREA.y + MAP_AREA.height + 8;
  const frameBottom = boardBottom;
  const frameW = frameRight - frameLeft;
  const frameH = frameBottom - frameTop;

  const count = pieces.length;
  const cols = Math.max(1, Math.ceil(Math.sqrt((count * frameW) / frameH)));
  const rows = Math.max(1, Math.ceil(count / cols));
  const cellW = frameW / cols;
  const cellH = frameH / rows;

  const maxPieceW = Math.max(...pieces.map((p) => p.w || 0));
  const maxPieceH = Math.max(...pieces.map((p) => p.h || 0));
  const pad = 4;

  // Place larger pieces first so the layout looks more balanced and avoids local crowding.
  const placementOrder = pieces
    .map((p, idx) => ({ idx, area: (p.w || 0) * (p.h || 0) }))
    .sort((a, b) => b.area - a.area)
    .map((item) => item.idx);

  // Randomize target grid slots each refresh so pieces are never in fixed positions.
  const slotOrder = shuffleArray([...Array(placementOrder.length).keys()]);

  // Position each piece on a uniform grid and clamp by actual piece size to keep it strictly inside frame.
  for (let i = 0; i < placementOrder.length; i++) {
    const slot = slotOrder[i];
    const row = Math.floor(slot / cols);
    const col = slot % cols;
    let x = frameLeft + col * cellW + cellW / 2;
    let y = frameTop + row * cellH + cellH / 2;
    const p = pieces[placementOrder[i]];

    const halfW = (p.w || maxPieceW) / 2;
    const halfH = (p.h || maxPieceH) / 2;

    // Add subtle per-cell jitter to avoid rigid-looking layout while keeping pieces in frame.
    const jitterX = (Math.random() - 0.5) * cellW * 0.3;
    const jitterY = (Math.random() - 0.5) * cellH * 0.3;
    x += jitterX;
    y += jitterY;

    x = clamp(x, frameLeft + halfW + pad, frameRight - halfW - pad);
    y = clamp(y, frameTop + halfH + pad, frameBottom - halfH - pad);

    p.dx = x - p.cx;
    p.dy = y - p.cy;
    p.dockDx = p.dx;
    p.dockDy = p.dy;
  }

  // Apply transforms and enable interactions
  pieces.forEach((pc) => updatePieceTransform(pc));
  pieces.forEach((pc) => bindPieceDrag(pc));
}

async function resetGame() {
  if (dockFrame) dockFrame.classList.remove("dock-frame--hidden");
  clearNode(targetLayer);
  clearNode(pieceLayer);

  const { provinces, seaDashFeature } = await loadProvinceFeatures();
  createTargetsAndPieces(provinces, seaDashFeature);
}

async function bootstrapApp() {
  await resetGame();
}

bootstrapApp().catch((err) => {
  console.error(err);
  alert(`初始化失败: ${err.message || err}`);
});
