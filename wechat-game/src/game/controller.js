const { chapters, national, pagesFor } = require("./levels");
const { regions, contains, screenPoint, insideBox } = require("../map/geometry");
const { drawIcon, glow, resolveBoard } = require("../map/board");
const { detailView, drawZoom } = require("../map/detail");
const ui = require("../ui/canvas");
const createScreens = require("../ui/screens");
const createLayout = require("../ui/layout");

const levels = [national, ...chapters];
const instructions = "拖动拼片，或选一块再点地图";
const regionalSettleMs = 180;
const celebrationMs = 550;

module.exports = function createGame(platform) {
  const canvas = platform.canvas;
  const ctx = canvas.getContext("2d");
  const layer = platform.createLayer();
  const layerCtx = layer.getContext("2d");
  let snapshot = {};
  try {
    const saved = platform.readSave();
    if (saved && saved.version === 1) snapshot = saved;
  } catch (error) {
    // A missing or unavailable local save should never stop the game from opening.
  }

  const progress = new Map();
  for (const item of levels) {
    const stored = snapshot.games && snapshot.games[item.id];
    const valid = new Set(item.codes);
    const placed = new Set(stored && Array.isArray(stored.placed) ? stored.placed.filter(code => valid.has(code)) : []);
    const page = stored && Number.isInteger(stored.page) ? stored.page : 0;
    progress.set(item.id, {
      placed,
      page: Math.max(0, Math.min(page, pagesFor(item).length - 1)),
      stamped: Boolean(stored && stored.stamped === true) || placed.size === item.codes.length
    });
  }
  let sound = snapshot.sound !== false;
  let gentleMotion = snapshot.gentleMotion === true;
  let scene = "home";
  let resetFailed = false;
  let level = national;
  let selected = null;
  let hint = false;
  let message = instructions;
  let effect = null;
  let pointer = null;
  let layout = null;
  let mapView = null;
  let boardFocused = false;
  let mountedActions = null;
  let dirtyMap = true;
  let queued = false;
  let active = true;
  const now = platform.now || Date.now;
  const screens = createScreens(ctx, control, mountPiece, {
    show, open, turn,
    hint: showHint,
    replay, resetProgress,
    toggleSound: () => { sound = !sound; save(); refreshControls(); },
    toggleMotion: () => { gentleMotion = !gentleMotion; save(); refreshControls(); }
  });

  function save(games) {
    // Normal play saves the board in memory. Reset supplies an empty board while keeping preferences.
    if (games === undefined) {
      games = {};
      for (const [id, state] of progress) games[id] = { ...state, placed: [...state.placed] };
    }
    try {
      platform.writeSave({ version: 1, sound, gentleMotion, games });
      return true;
    } catch (error) {
      // Keep the in-memory game playable if local storage is full or unavailable.
      return false;
    }
  }

  function resize() {
    cancelTouch();
    layout = createLayout(platform.getWindow());
    if (layout) {
      const { w, h, ratio } = layout;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      layer.width = canvas.width;
      layer.height = canvas.height;
    }
    dirtyMap = true;
    refreshControls();
  }

  // A frame owns its hit boxes. Scene changes, paging and successful placement retire them immediately.
  function refreshControls() {
    mountedActions = null;
    requestDraw();
  }

  // Reuse the static map layer during a drag or placement flash to avoid tracing it every frame.
  function requestDraw() {
    if (queued || !active) return;
    queued = true;
    platform.requestFrame(() => {
      queued = false;
      if (active && layout) draw();
    });
  }

  function resetInteractions() {
    selected = null;
    hint = false;
    effect = null;
    pointer = null;
    message = instructions;
  }

  function show(next) {
    scene = next;
    resetFailed = false;
    resetInteractions();
    dirtyMap = true;
    refreshControls();
  }

  // Stamps survive replay and carry forward completed chapters from older saves.
  function nextChapter() {
    return chapters.find(chapter => !progress.get(chapter.id).stamped);
  }

  function canOpen(item) {
    const next = nextChapter();
    return item === national ? !next : item === next || progress.get(item.id).stamped;
  }

  function open(item) {
    // Share the gate across the home page, chapter cards and completion buttons.
    if (!canOpen(item)) return;
    level = item;
    show("play");
  }

  function control(box, title, action, options = {}) {
    const hold = pointer && !pointer.moving && insideBox(box, pointer.x, pointer.y);
    ui.button(ctx, box, title, { ...options, pressed: hold && !options.disabled });
    if (!options.disabled) mountedActions.push({ box, action });
  }

  function mountPiece(box, code) {
    mountedActions.push({ box, code });
  }

  function draw() {
    const { w, h, ratio, scale, portrait } = layout;
    mountedActions = [];
    const state = scene === "play" ? progress.get(level.id) : null;
    const complete = state && state.placed.size === level.codes.length;
    const regional = state && level !== national;
    const elapsed = effect && !gentleMotion ? now() - effect.start : Infinity;
    const settleTime = regional && complete ? regionalSettleMs : 0;
    const settling = elapsed < settleTime;
    const focused = Boolean(regional && (!complete || settling));
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = ui.theme.paper;
    ctx.fillRect(0, 0, w, h);
    if (portrait) {
      // Some runtimes briefly report portrait dimensions during a landscape transition.
      ui.text(ctx, "请横屏玩地图拼图", w / 2, h / 2, 17, { align: "center", max: w - 20 });
      return;
    }
    ctx.setTransform(ratio * scale, 0, 0, ratio * scale, 0, 0);
    ui.dotPaper(ctx, { x: 0, y: 0, w: w / scale, h: h / scale }, 8, "#f0e5cb");
    screens.drawHeader({layout, scene, level});
    if (scene === "home" || scene === "play") {
      if (dirtyMap || focused !== boardFocused) {
        layerCtx.setTransform(ratio * scale, 0, 0, ratio * scale, 0, 0);
        layerCtx.clearRect(0, 0, w / scale, h / scale);
        mapView = resolveBoard(layerCtx, layout.map, state ? level : null, state ? state.placed : new Set(), focused);
        boardFocused = focused;
        dirtyMap = false;
      }
      ctx.drawImage(layer, 0, 0, w / scale, h / scale);
    }
    if (scene === "home") screens.drawHome({layout, progress, next: nextChapter()});
    if (scene === "chapters") screens.drawChapters({layout, progress, canOpen});
    if (scene === "settings") screens.drawSettings({layout, sound, gentleMotion});
    if (scene === "reset") screens.drawReset({layout, resetFailed});
    if (scene !== "play") return;
    screens.drawPlay({
      layout, level, state, next: nextChapter(), selected, message, settling, stampElapsed: elapsed - settleTime
    });
    if (selected) {
      const piece = regions.get(selected);
      const dragging = pointer && pointer.moving;
      const detail = detailView(mapView, piece);
      // The highlighted outline identifies the target without adding a symbol to the map.
      if (hint || (dragging && matches(pointer.x, pointer.y))) glow(ctx, mapView, piece, Boolean(dragging));
      if (detail) drawZoom(ctx, piece, detail, hint);
      if (dragging) drawIcon(ctx, [selected], { x: pointer.x - 36, y: pointer.y - 36, w: 72, h: 72 });
    }
    if (effect && elapsed < celebrationMs + settleTime) {
      // Fade the piece outline on the board where it landed, before a regional result changes scale.
      if (!settleTime || settling) {
        ctx.save();
        ctx.globalAlpha = 1 - Math.max(0, elapsed) / celebrationMs;
        glow(ctx, mapView, effect.piece, true);
        ctx.restore();
      }
      requestDraw();
    }
  }

  // Select a remaining piece and move the tray to its page when the current page is complete.
  function showHint() {
    const state = progress.get(level.id);
    const pages = pagesFor(level);
    selected = selected || pages[state.page].find(code => !state.placed.has(code)) || level.codes.find(code => !state.placed.has(code));
    if (!selected) return;
    state.page = pages.findIndex(page => page.includes(selected));
    hint = true;
    message = detailView(mapView, regions.get(selected)) ? "在放大图中找空位" : "点亮起来的位置";
    save();
    refreshControls();
  }

  // A replay clears placements but retains the stamp that granted the next unlock.
  function replay() {
    const state = progress.get(level.id);
    state.placed.clear();
    state.page = 0;
    save();
    open(level);
  }

  function resetProgress() {
    // Commit the empty progress first so a failed write cannot make old progress reappear on reload.
    if (!save({})) {
      resetFailed = true;
      refreshControls();
      return;
    }
    for (const state of progress.values()) {
      state.placed.clear();
      state.page = 0;
      state.stamped = false;
    }
    show("home");
  }

  function turn(delta) {
    const state = progress.get(level.id);
    const next = state.page + delta;
    if (next < 0 || next >= pagesFor(level).length) return;
    state.page = next;
    resetInteractions();
    save();
    refreshControls();
  }

  function choose(code) {
    if (selected !== code) hint = false;
    selected = code;
    const piece = regions.get(code);
    message = detailView(mapView, piece) ? "在放大图中找" + piece.name : "找一找" + piece.name + "的位置";
  }

  function matches(x, y) {
    if (!selected || !mapView) return false;
    const piece = regions.get(selected);
    const detail = detailView(mapView, piece);
    const local = detail && insideBox(detail.box, x, y);
    const { area, transform } = local ? detail : mapView;
    // Hit tests share the visible clip, so the locator and panel chrome cannot place pieces.
    if (!insideBox(area, x, y)) return false;
    const mx = (x - transform.x) / transform.scale;
    const my = (y - transform.y) / transform.scale;
    if (contains(piece, mx, my)) return true;
    const [anchorX, anchorY] = screenPoint(transform, piece.anchor);
    // Limit the extra touch tolerance to the selected piece's anchor in hint and zoom views.
    return (hint || local) && Math.hypot(x - anchorX, y - anchorY) <= (local ? 15 : 21);
  }

  function place(x, y) {
    const state = progress.get(level.id);
    if (!selected || state.placed.has(selected)) return;
    if (!matches(x, y)) {
      message = "再找找，也可以点提示";
      requestDraw();
      return;
    }
    const piece = regions.get(selected);
    state.placed.add(selected);
    const complete = state.placed.size === level.codes.length;
    if (complete) state.stamped = true;
    resetInteractions();
    message = piece.name + "回家啦！";
    effect = { start: now(), piece };
    save();
    dirtyMap = true;
    refreshControls();
    // Do not couple optional device feedback to placement, persistence or rendering.
    if (sound) platform.playSound(complete ? "stamp" : "place");
    platform.vibratePlacement();
  }

  // A single tracked touch owns the gesture until it ends or the app is hidden.
  function start(id, x, y) {
    if (pointer || !active || !layout || layout.portrait || !mountedActions || !Number.isFinite(x) || !Number.isFinite(y)) return;
    x /= layout.scale;
    y /= layout.scale;
    const action = mountedActions.find(item => insideBox(item.box, x, y));
    pointer = { id, x, y, startX: x, startY: y, action, moving: false, previous: { selected, hint, message } };
    requestDraw();
  }

  function move(id, x, y) {
    if (!pointer || pointer.id !== id || !Number.isFinite(x) || !Number.isFinite(y)) return;
    x /= layout.scale;
    y /= layout.scale;
    pointer.x = x;
    pointer.y = y;
    if (!pointer.moving && Math.hypot(x - pointer.startX, y - pointer.startY) >= 7) {
      pointer.moving = true;
      if (pointer.action && pointer.action.code) choose(pointer.action.code);
    }
    requestDraw();
  }

  function end(id, x, y) {
    if (!pointer || pointer.id !== id) return;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return cancel(id);
    // A fast swipe may deliver a start and end without an intervening move callback.
    move(id, x, y);
    const current = pointer;
    pointer = null;
    x = current.x;
    y = current.y;
    if (current.action && current.action.code) {
      if (current.moving) place(x, y);
      else if (insideBox(current.action.box, x, y)) {
        choose(current.action.code);
        refreshControls();
      }
    } else if (!current.moving && current.action && insideBox(current.action.box, x, y)) {
      current.action.action();
    } else if (!current.moving && !current.action && scene === "play" && selected) {
      place(x, y);
    }
    requestDraw();
  }

  function cancel(id) {
    if (pointer && pointer.id === id) cancelTouch();
  }

  function cancelTouch() {
    if (!pointer) return;
    // Cancellation restores the selection that existed before the incomplete gesture.
    ({ selected, hint, message } = pointer.previous);
    pointer = null;
    refreshControls();
  }

  function suspend() {
    active = false;
    cancelTouch();
    effect = null;
    mountedActions = null;
  }

  function resume() {
    active = true;
    resize();
  }

  return { resize, start, move, end, cancel, cancelTouch, suspend, resume };
};
