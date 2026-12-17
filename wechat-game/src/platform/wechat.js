const createGame = require("../game/controller");
const registerSharing = require("./sharing");

// Keep the native bridge small so the same board and controllers can be inspected locally.
const canvas = wx.createCanvas();
const requestFrame = typeof requestAnimationFrame === "function"
  ? requestAnimationFrame
  : callback => setTimeout(callback, 16);
const app = createGame({
  canvas,
  createLayer: () => wx.createCanvas(),
  getWindow: () => {
    const window = wx.getWindowInfo();
    let platform;
    try {
      platform = wx.getDeviceInfo?.()?.platform;
    } catch (error) {
      // Window and capsule geometry still suffice when device details are unavailable.
    }
    let menu = null;
    try {
      menu = wx.getMenuButtonBoundingClientRect?.() ?? null;
    } catch (error) {
      // Optional native controls must not prevent the game from opening or resizing.
    }
    return { ...window, menu, platform };
  },
  requestFrame,
  readSave: () => wx.getStorageSync("china-atlas-preview-v1"),
  writeSave: snapshot => wx.setStorageSync("china-atlas-preview-v1", snapshot),
  vibratePlacement: () => {
    if (typeof wx.vibrateShort !== "function") return;
    try {
      wx.vibrateShort({ type: "light" });
    } catch (error) {
      // Placement remains playable when the device or simulator cannot provide haptics.
    }
  },
  playSound: (() => {
    // Short local sounds have separate players so rapid placements can overlap cleanly.
    const sounds = {};
    return name => {
      if (typeof wx.createInnerAudioContext !== "function") return;
      try {
        if (!sounds[name]) {
          sounds[name] = wx.createInnerAudioContext();
          sounds[name].src = "assets/audio/" + name + ".wav";
        }
        sounds[name].seek(0);
        sounds[name].play();
      } catch (error) {
        // Feedback remains visible when a runtime does not support this audio format.
      }
    };
  })()
});

// The WeChat capsule owns sharing independently of the game's Canvas screens.
registerSharing(wx);

// Cancel capture across resize and background events so stale touches cannot place a piece.
function touch(handler, event) {
  for (const finger of event.changedTouches || []) {
    handler(finger.identifier, finger.clientX ?? finger.x, finger.clientY ?? finger.y);
  }
}
wx.onTouchStart(event => touch(app.start, event));
wx.onTouchMove(event => touch(app.move, event));
function finishTouch(handler, event) {
  // A terminal event with no remaining fingers releases capture even if no finger ID was reported.
  touch(handler, event);
  if (event.touches?.length === 0) app.cancelTouch();
}
wx.onTouchEnd(event => finishTouch(app.end, event));
wx.onTouchCancel(event => finishTouch(app.cancel, event));
if (typeof wx.onWindowResize === "function") wx.onWindowResize(app.resize);
if (typeof wx.onHide === "function") wx.onHide(app.suspend);
if (typeof wx.onShow === "function") wx.onShow(app.resume);
app.resize();
