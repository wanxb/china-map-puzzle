const assert = require("node:assert/strict");
const test = require("node:test");
const root = "../wechat-game/src/";
const ui = require(root + "ui/canvas");
const board = require(root + "map/board");
const makeLayout = require(root + "ui/layout");
const { detailView } = require(root + "map/detail");
const { regions, contains, screenPoint, insideBox, regionBounds } = require(root + "map/geometry");
const { chapters, national, pagesFor } = require(root + "game/levels");
const registerSharing = require(root + "platform/sharing");

// Observe controls and drawing while exercising the same controller and hit tests as game.js.
const screenModule = require.resolve(root + "ui/screens");
const screens = require(screenModule);
let output;
require.cache[screenModule].exports = (ctx, control, mountPiece, actions) => screens(ctx, control, (box, code) => {
  output.pieces.set(code, box);
  mountPiece(box, code);
}, actions);
const drawButton = ui.button;
const drawText = ui.text;
const resolveBoard = board.resolveBoard;
ui.button = (ctx, box, title, options) => {
  output.buttons.push({ box, title, options });
  return drawButton(ctx, box, title, options);
};
ui.text = (ctx, value, ...args) => {
  output.labels.push(String(value));
  return drawText(ctx, value, ...args);
};
board.resolveBoard = (ctx, box, level, placed, focused) => {
  const result = resolveBoard(ctx, box, level, placed, focused);
  output.view = { ...result, focused, level };
  return result;
};
const createGame = require(root + "game/controller");
require.cache[screenModule].exports = screens;

const center = box => [box.x + box.w / 2, box.y + box.h / 2];
const device = (windowWidth, windowHeight, pixelRatio, safeArea, menu) => ({ windowWidth, windowHeight, pixelRatio, safeArea, menu });
const devices = {
  "iPhone SE": device(667, 375, 2),
  "iPhone 14": device(844, 390, 3, { left: 47, right: 797, top: 0, bottom: 369 }),
  "iPhone 15 Pro Max": device(932, 430, 3, { left: 59, right: 873, top: 0, bottom: 409 }),
  "Pixel 7": device(915, 412, 2.625, { left: 24, right: 911, top: 0, bottom: 396 }),
  "Galaxy S8": device(740, 360, 3),
  "紧凑 Android": device(640, 360, 1.5),
  "短屏 Android": device(568, 320, 1),
  "极小横屏": device(480, 270, 1, { left: 18, right: 478, top: 0, bottom: 254 })
};

function harness(info, snapshot, options = {}) {
  const frames = [];
  const feedback = [];
  const recorded = { buttons: [], labels: [], pieces: new Map(), view: null };
  // Validate canvas geometry as well as state transitions so a broken outline fails headless tests.
  const context = new Proxy({}, { get: (target, method) => target[method] || ((...args) => {
    assert.ok(args.every(value => typeof value !== "number" || Number.isFinite(value)), method);
    if (method === "arcTo") assert.ok(args[4] >= 0, "negative corner radius");
  }) });
  let clock = 100;
  let finger = 0;
  let writes = 0;
  const canvas = () => ({ getContext: () => context });
  const app = createGame({
    canvas: canvas(), createLayer: canvas, getWindow: () => info,
    now: () => clock,
    requestFrame: callback => frames.push(callback),
    readSave: options.readSave || (() => snapshot),
    writeSave: value => { writes += 1; if (options.writeSave) options.writeSave(); snapshot = value; },
    playSound: name => feedback.push(name), vibratePlacement: () => feedback.push("vibrate")
  });
  function step(ms = 16) {
    clock += ms;
    if (!frames.length) return;
    output = recorded;
    output.buttons = [];
    output.labels = [];
    output.pieces.clear();
    frames.shift()();
    assert.ok(frames.length <= 1, "multiple pending animation frames");
  }
  const point = logical => logical.map(value => value * makeLayout(info).scale);
  function tap(logical, render = true) {
    const pixels = point(logical);
    app.start(++finger, ...pixels);
    app.end(finger, ...pixels);
    if (render) step();
  }
  function button(title, index = 0) {
    const match = recorded.buttons.filter(item => item.title === title)[index];
    assert.ok(match, `Missing ${title}, available: ${recorded.buttons.map(item => item.title).join(", ")}`);
    return match;
  }
  function landing(code) {
    const region = regions.get(code);
    const detail = detailView(recorded.view, region);
    assert.ok(contains(region, ...region.anchor), `Anchor outside ${region.name}`);
    return screenPoint((detail || recorded.view).transform, region.anchor);
  }
  function place(code, mode) {
    const from = center(recorded.pieces.get(code));
    const to = landing(code);
    if (mode === "tap") {
      tap(from);
      tap(to);
    } else {
      app.start(++finger, ...point(from));
      if (mode === "drag") app.move(finger, ...point(to));
      app.end(finger, ...point(to));
      step();
    }
  }
  app.resize();
  step();
  return {
    app, recorded, step, tap, button, point, place, landing, feedback,
    click: (title, index, render = true) => tap(center(button(title, index).box), render),
    resize: next => { info = next; app.resize(); },
    get saves() { return snapshot; },
    get writes() { return writes; }
  };
}

function seededSave(games = {}) {
  // Each test owns its snapshot. These completed stamps allow direct access to national mode.
  return { version: 1, gentleMotion: true, games: {
    ...Object.fromEntries(chapters.map(level => [level.id, { stamped: true }])), ...games
  } };
}

function checkControls(game, info) {
  const layout = makeLayout(info);
  const controls = [...game.recorded.buttons.map(button => button.box), ...game.recorded.pieces.values()];
  for (const box of controls) {
    assert.ok(box.x >= layout.left && box.y >= layout.top);
    assert.ok(box.x + box.w <= layout.right + 0.01);
    assert.ok(box.y + box.h <= layout.tray.y + layout.tray.h + 0.01);
    assert.ok(box.w >= 40 && box.h >= 44, "undersized touch target");
  }
  for (const [index, a] of controls.entries()) {
    for (const b of controls.slice(index + 1)) {
      assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, "intersecting controls");
    }
  }
}

for (const [index, [name, info]] of Object.entries(devices).entries()) {
  test(`${name} ${info.windowWidth}×${info.windowHeight}: eight chapters, national, reload and replay`, () => {
    const gentleMotion = index % 2 === 0;
    const modes = ["tap", "drag", "end-only"];
    let game = harness(info, { version: 1, gentleMotion });
    checkControls(game, info);
    assert.ok(game.button("拼全国").options.disabled);
    game.click("拼全国");
    assert.ok(game.button("开始闯关"));
    game.click("开始闯关");
    checkControls(game, info);
    assert.deepEqual(game.recorded.buttons.filter(button => !button.title).map(button => button.options.disabled),
      [false, true, true, true, true, true, true, true]);
    game.click("", 7);
    assert.equal(game.writes, 0);
    game.click("", 0);
    for (const [levelIndex, level] of [...chapters, national].entries()) {
      const isRegional = level !== national;
      const view = game.recorded.view;
      assert.equal(view.level, level);
      assert.equal(view.focused, isRegional);
      const [left, top, right, bottom] = regionBounds(level.codes);
      for (const vertex of [[left, top], [right, bottom]]) assert.ok(insideBox(view.area, ...screenPoint(view.transform, vertex)));
      if (isRegional) {
        game.tap(center(game.recorded.pieces.get(level.codes[0])));
        game.tap(center(view.card));
        assert.ok(game.recorded.labels.includes(`0 / ${level.codes.length}`));
      }
      let count = 0;
      for (const [page, codes] of pagesFor(level).entries()) {
        if (page) game.click("›");
        checkControls(game, info);
        for (const code of codes) {
          const detail = detailView(view, regions.get(code));
          if (detail) assert.ok(insideBox(view.area, detail.box.x + detail.box.w, detail.box.y + detail.box.h));
          const before = game.feedback.length;
          game.place(code, modes[count % modes.length]);
          count += 1;
          assert.equal(game.saves.games[level.id].placed.length, count, `${level.name} ${code}`);
          assert.deepEqual(game.feedback.slice(before), [count === level.codes.length ? "stamp" : "place", "vibrate"]);
        }
      }
      const next = levelIndex < 7 ? "下一关" : isRegional ? "拼全国" : "回地图册";
      if (!gentleMotion && isRegional) {
        assert.ok(game.recorded.view.focused);
        assert.ok(!game.recorded.buttons.some(button => button.title === next));
        game.step(200);
      }
      assert.ok(game.saves.games[level.id].stamped);
      assert.equal(game.recorded.view.focused, false);
      checkControls(game, info);
      game.click(next);
    }
    assert.equal(game.saves.games.national.placed.length, 34);
    game = harness(info, game.saves);
    assert.ok(game.button("看全国地图"));
    game.click("重玩关卡");
    game.click("", 0);
    game.click("再拼一次");
    assert.equal(game.saves.games.northeast.placed.length, 0);
    assert.ok(game.saves.games.northeast.stamped && game.recorded.view.focused);
  });
}

test("paging, placement and screen changes retire old hit boxes before the next draw", () => {
  const game = harness(devices["iPhone SE"], seededSave({ national: { page: 4 } }));
  game.click("拼全国");
  for (let i = 0; i < 100; i += 1) game.click("›", 0, false);
  assert.equal(game.saves.games.national.page, 5);
  game.step();
  assert.ok(game.button("›").options.disabled);
  game.click("提示");
  const code = pagesFor(national)[5][0];
  const target = game.landing(code);
  for (let i = 0; i < 100; i += 1) game.tap(target, false);
  game.step();
  assert.deepEqual(game.saves.games.national.placed, [code]);
  assert.deepEqual(game.feedback, ["place", "vibrate"]);
  game.click("‹ 地图册", 0, false);
  game.click("‹", 0, false);
  game.step();
  assert.ok(game.button("继续拼全国"));
  assert.equal(game.saves.games.national.page, 5);
});

test("second fingers, cancelled gestures, rotation and background cannot place a piece", () => {
  const info = devices["极小横屏"];
  const game = harness(info, { version: 1 });
  game.click("开始闯关");
  game.click("", 0);
  const code = chapters[0].codes[0];
  const from = game.point(center(game.recorded.pieces.get(code)));
  const to = game.point(game.landing(code));
  game.app.start(100, ...from);
  game.app.start(200, ...from);
  game.app.move(200, ...to);
  game.app.end(200, ...to);
  game.app.move(100, ...to);
  game.app.cancel(100);
  game.app.end(100, ...to);
  game.step();
  assert.equal(game.writes, 0);
  game.app.start(100, ...from);
  game.app.move(100, ...to);
  game.app.suspend();
  game.app.end(100, ...to);
  game.app.start(200, ...from);
  game.app.end(200, ...to);
  game.step();
  game.app.resume();
  game.step();
  game.app.start(100, ...from);
  game.resize(device(0, 0, 3));
  game.app.end(100, ...to);
  game.step();
  game.resize(device(270, 480, 3));
  game.step();
  assert.ok(game.recorded.labels.includes("请横屏玩地图拼图"));
  assert.equal(game.recorded.buttons.length, 0);
  game.resize(info);
  game.step();
  assert.equal(game.feedback.length, 0);
  game.place(code, "end-only");
  assert.deepEqual(game.saves.games.northeast.placed, [code]);
});

test("old saves, invalid fields and inaccessible storage keep gameplay available", () => {
  const info = devices["iPhone 14"];
  const old = { version: 1, games: { northeast: { placed: [...chapters[0].codes, "bad", chapters[0].codes[0]], page: -20 } } };
  const restored = harness(info, old);
  restored.click("继续闯关");
  assert.equal(restored.button("", 1).options.disabled, false);
  restored.click("", 0);
  restored.click("再拼一次");
  assert.ok(restored.saves.games.northeast.stamped);
  assert.equal(restored.saves.games.northeast.page, 0);
  const corruptPage = harness(info, seededSave({ national: { placed: [null, "bad"], page: 999 } }));
  corruptPage.click("拼全国");
  assert.ok(corruptPage.button("›").options.disabled);
  const unavailable = () => { throw new Error("Storage unavailable"); };
  const game = harness(info, null, { readSave: unavailable, writeSave: unavailable });
  game.click("设置");
  game.click("音效 开");
  game.click("减少动效 关");
  game.click("‹ 地图册");
  game.click("开始闯关");
  game.click("", 0);
  game.place(chapters[0].codes[0], "tap");
  assert.deepEqual(game.feedback, ["vibrate"]);
  assert.ok(game.recorded.labels.includes("1 / 3"));
});

test("desktop settings align with the chapter grid across window sizes", () => {
  // The Windows fixture uses the screenshot's canvas size and a capsule in the title bar above it.
  const windows = { ...device(1029, 578, 1, undefined, { left: 924, right: 1022, top: 7, bottom: 37 }), platform: "windows", screenTop: 44 };
  const mac = { ...device(736, 414, 2, undefined, { left: 616, right: 720, top: 6, bottom: 36 }), platform: "mac" };
  const game = harness(windows);
  game.click("开始闯关");
  for (const info of [windows, mac]) {
    game.resize(info);
    game.step();
    checkControls(game, info);
    const settings = game.button("设置").box;
    assert.equal(settings.x + settings.w, game.button("", 3).box.x + game.button("", 3).box.w);
  }
  game.click("设置");
  assert.ok(game.button("音效 开"));
});

test("mobile settings clear the capsule and stay clickable on compact landscape screens", () => {
  // The capsule uses screen coordinates, while this window starts below the screen's top edge.
  const tablet = { ...device(1024, 768, 2, undefined, { left: 929, right: 1014, top: 66, bottom: 96 }), platform: "ios", screenTop: 60 };
  const compact = { ...device(420, 265, 3, { left: 24, right: 414, top: 0, bottom: 254 },
    { left: 272, right: 404, top: 8, bottom: 42 }), platform: "android" };
  const game = harness(tablet);
  game.click("开始闯关");
  const wideButton = game.button("设置").box;
  assert.equal(wideButton.x + wideButton.w, tablet.menu.left - 8);

  // A compact window can lack room for the back button, title and settings next to the capsule.
  game.resize(compact);
  game.step();
  checkControls(game, compact);
  const compactButton = game.button("设置").box;
  assert.ok(game.point([compactButton.x, compactButton.y])[1] >= compact.menu.bottom + 8);
  game.click("", 0);
  game.click("设置");
  assert.ok(game.button("音效 开"));
});

test("settings reset clears all modes only after a successful save and keeps preferences", () => {
  const info = devices["极小横屏"];
  const snapshot = {
    ...seededSave({ national: { placed: national.codes.slice(0, 3), page: 5 } }), sound: false
  };
  let storageUnavailable = true;
  const game = harness(info, snapshot, {
    writeSave: () => { if (storageUnavailable) throw new Error("Storage unavailable"); }
  });
  game.click("设置");
  checkControls(game, info);
  game.click("重置关卡进度");
  checkControls(game, info);
  game.click("取消");
  assert.equal(game.writes, 0);

  // A failed write should keep the old save and board, even if the player leaves the prompt.
  game.click("重置关卡进度");
  game.click("确认重置");
  assert.ok(game.recorded.labels.includes("暂时无法保存，请重试。"));
  assert.equal(game.saves, snapshot);
  game.click("‹ 设置");
  game.click("‹ 地图册");
  assert.equal(game.button("继续拼全国").options.disabled, undefined);

  storageUnavailable = false;
  game.click("设置");
  game.click("重置关卡进度");
  game.click("确认重置");
  assert.ok(game.button("拼全国").options.disabled);
  assert.deepEqual(game.saves, { version: 1, sound: false, gentleMotion: true, games: {} });

  // Reopening from disk must still show the first chapter and its empty board.
  const restarted = harness(info, game.saves);
  restarted.click("设置");
  assert.ok(restarted.button("音效 关"));
  assert.ok(restarted.button("减少动效 开"));
  restarted.click("‹ 地图册");
  restarted.click("开始闯关");
  assert.deepEqual(restarted.recorded.buttons.filter(button => !button.title).map(button => button.options.disabled),
    [false, true, true, true, true, true, true, true]);
  restarted.click("", 0);
  assert.ok(restarted.recorded.labels.includes("0 / 3"));
});

test("chat and Moments share from the native menu with the custom artwork", () => {
  const registered = {};
  const menu = [];
  const images = [];
  registerSharing({
    onShareAppMessage: handler => { registered.chat = handler; },
    onShareTimeline: handler => { registered.moments = handler; },
    showShareMenu: options => menu.push(options),
    createImage: () => {
      const image = { width: images.length ? 600 : 750, height: 600 };
      images.push(image);
      return image;
    },
    createCanvas: () => ({
      getContext: () => ({ drawImage() {} }),
      toTempFilePathSync: options => "wxfile://tmp-" + options.destWidth + ".png"
    })
  });
  assert.deepEqual(menu[0].menus, ["shareAppMessage", "shareTimeline"]);

  // A client without the Moments menu can still expose WeChat's default chat option.
  menu[0].fail();
  assert.equal(menu.length, 2);
  assert.equal(menu[1].menus, undefined);
  const [chatPreview, momentsPreview] = images;
  assert.equal(chatPreview.src, "assets/share/chat-card.png");
  assert.equal(momentsPreview.src, "assets/share/moments-preview.png");
  assert.equal(registered.chat().imageUrl, chatPreview.src);
  // The native share window uses the exported file as soon as each image is ready.
  chatPreview.onload();
  momentsPreview.onload();
  const card = registered.chat();
  const moments = registered.moments();
  assert.equal(card.imageUrl, "wxfile://tmp-750.png");
  assert.equal(moments.imageUrl, card.imageUrl);
  assert.equal(moments.imagePreviewUrl, "wxfile://tmp-600.png");
  // The home screen has no separate Canvas action for sharing.
  const game = harness(devices["极小横屏"]);
  assert.deepEqual(game.recorded.buttons.map(button => button.title), ["设置", "拼全国", "开始闯关"]);
});

test("the WeChat entry forwards native touch events and tolerates unsupported feedback", () => {
  const entry = require.resolve("../wechat-game/game");
  const bridge = require.resolve(root + "platform/wechat");
  const controller = require.resolve(root + "game/controller");
  const listeners = {};
  const calls = [];
  let platform;
  const menu = { left: 700, right: 789, top: 5, bottom: 35 };
  const native = {
    createCanvas: () => ({}),
    getWindowInfo: () => devices["iPhone 14"],
    getDeviceInfo: () => ({ platform: "ios" }),
    getMenuButtonBoundingClientRect: () => menu,
    vibrateShort: ({ type }) => { calls.push(["vibrate", type]); throw new Error("Unavailable in simulator"); },
    createInnerAudioContext: () => ({ seek() {}, play() { calls.push(["sound", this.src]); } })
  };
  for (const event of ["TouchStart", "TouchMove", "TouchEnd", "TouchCancel", "WindowResize", "Hide", "Show"]) {
    native["on" + event] = handler => { listeners[event] = handler; };
  }
  // Use the actual entry and native bridge while recording how they drive the controller boundary.
  require.cache[controller].exports = services => {
    platform = services;
    return Object.fromEntries(["start", "move", "end", "cancel", "cancelTouch", "resize", "suspend", "resume"]
      .map(action => [action, (...args) => calls.push([action, ...args])]));
  };
  globalThis.wx = native;
  try {
    require(entry);
    // Runtime metadata is optional, including when an installed API is temporarily unavailable.
    assert.deepEqual(platform.getWindow(), { ...devices["iPhone 14"], platform: "ios", menu });
    native.getMenuButtonBoundingClientRect = () => { throw new Error("Capsule unavailable"); };
    assert.equal(platform.getWindow().menu, null);
    listeners.TouchStart({ changedTouches: [{ identifier: 0, clientX: 12, clientY: 24 }] });
    listeners.TouchMove({ changedTouches: [{ identifier: 0, x: 68, y: 100 }] });
    listeners.TouchEnd({ changedTouches: [], touches: [] });
    listeners.Hide();
    listeners.Show();
    platform.playSound("place");
    platform.vibratePlacement();
    assert.deepEqual(calls, [["resize"], ["start", 0, 12, 24], ["move", 0, 68, 100], ["cancelTouch"],
      ["suspend"], ["resume"], ["sound", "assets/audio/place.wav"], ["vibrate", "light"]]);
  } finally {
    delete globalThis.wx;
    delete require.cache[entry];
    delete require.cache[bridge];
    require.cache[controller].exports = createGame;
  }
});

test("32,000 seeded gestures across screen sizes, including input between frames", () => {
  for (const [index, info] of Object.values(devices).entries()) {
    let seed = index + 42;
    const random = max => {
      // Stable seed and device order let a failure replay the exact event sequence.
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return Math.floor(seed / 4294967296 * max);
    };
    const game = harness(info, seededSave());
    game.click("拼全国");
    let lastCount = 0;
    let lastFeedback = 0;
    let feedbackOffset = 0;
    for (let turn = 0; turn < 4000; turn += 1) {
      const id = turn * 2 + 100;
      const buttons = game.recorded.buttons.filter(button => !button.options.disabled);
      const boxes = [...buttons.map(button => button.box), ...game.recorded.pieces.values()];
      const box = boxes.length && boxes[random(boxes.length)];
      const xy = box && random(3) ? game.point(center(box)) : [random(info.windowWidth), random(info.windowHeight)];
      game.app.start(id, ...xy);
      if (random(3) === 0) {
        game.app.start(id + 1, ...xy);
        game.app.end(id + 1, ...xy);
      }
      const pieces = [...game.recorded.pieces.keys()];
      const destination = pieces.length && random(3) === 0
        ? game.point(game.landing(pieces[random(pieces.length)])) : xy;
      if (random(3) === 0) game.app.move(id, ...destination);
      switch (random(30)) {
        case 0: game.app.cancel(id); break;
        case 1: game.resize(info); break;
        case 2: game.app.suspend(); game.app.resume(); break;
        default: break;
      }
      game.app.end(id, ...destination);
      if (random(4) !== 0) game.step();
      const saved = game.saves.games;
      let count = 0;
      for (const level of [...chapters, national]) {
        const state = saved[level.id];
        if (!state || !state.placed) continue;
        assert.ok(state.page >= 0 && state.page < pagesFor(level).length);
        assert.equal(state.placed.length, new Set(state.placed).size);
        assert.ok(state.placed.every(code => level.codes.includes(code)));
        count += state.placed.length;
      }
      const vibrations = lastFeedback + game.feedback.slice(feedbackOffset).filter(item => item === "vibrate").length;
      feedbackOffset = game.feedback.length;
      assert.ok(vibrations - lastFeedback <= 1);
      if (count !== lastCount) assert.ok(count < lastCount || (count === lastCount + 1 && vibrations === lastFeedback + 1));
      else assert.equal(vibrations, lastFeedback);
      lastCount = count;
      lastFeedback = vibrations;
    }
  }
});
