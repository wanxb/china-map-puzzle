const { chapters, national, pagesFor } = require("../game/levels");
const { regions } = require("../map/geometry");
const { drawIcon } = require("../map/board");
const ui = require("./canvas");

// Keep the home title and the in-game header in sync with the registered name.
const titleLines = ["拼拼", "地图册"];
const gameTitle = titleLines.join("");
// The smaller face clears the first row of cards while leaving a generous tap target.
const headerButton = { faceHeight: 30, radius: 10, size: 13 };

// Screens present a snapshot and register controls with the game controller.
module.exports = function createScreens(ctx, control, mountPiece, actions) {
  function drawHeader({layout, scene, level}) {
    const { left, top, headerRight, headerButtonHeight } = layout;
    const back = { x: left, y: top, w: 83, h: headerButtonHeight };
    if (scene === "play") {
      control(back, level === national ? "‹ 地图册" : "‹ 关卡", () => actions.show(level === national ? "home" : "chapters"), headerButton);
    } else if (scene !== "home") {
      const fromReset = scene === "reset";
      control(back, fromReset ? "‹ 设置" : "‹ 地图册", () => actions.show(fromReset ? "settings" : "home"), headerButton);
    }
    const headingX = left + (scene === "home" ? 0 : 96);
    const titleX = headingX + 37;
    const settingsWidth = 48;
    const settingsX = headerRight - settingsWidth;
    const showSettings = scene !== "settings" && scene !== "reset";
    ui.rounded(ctx, { x: headingX, y: top + 9, w: 28, h: 27 }, 9, "#87c4a6");
    ui.star(ctx, headingX + 14, top + 22.5, 9, "#25584b");
    // Bound the wordmark so fallback fonts also leave a gap before the settings hit box.
    ui.text(ctx, gameTitle, titleX, top + 23, 15, { weight: 800, max: (showSettings ? settingsX - 8 : headerRight) - titleX });
    if (showSettings) {
      control({ x: settingsX, y: top, w: settingsWidth, h: headerButtonHeight }, "设置", () => actions.show("settings"), headerButton);
    }
  }

  function drawHome({layout, progress, next}) {
    const { tray } = layout;
    const x = tray.x + 8;
    const y = tray.y + Math.max(3, (tray.h - 218) / 2);
    const w = tray.w - 16;
    // Reserve two full-height buttons before fitting the title on shorter screens.
    const titleH = Math.min(110, tray.y + tray.h - y - 108);
    const size = Math.min(46, Math.round(w / 4), Math.floor(titleH / 2));
    ui.text(ctx, titleLines[0], x, y + titleH / 2 - size / 2, size, { weight: 900 });
    ui.text(ctx, titleLines[1], x, y + titleH / 2 + size / 2 + 1, size, { weight: 900, max: w });
    // Keep each entry in the same position as the player unlocks national mode.
    const nationalButton = { x, y: y + titleH, w, h: 47 };
    const chapterButton = { x, y: nationalButton.y + 55, w, h: 46 };
    if (next) {
      const cleared = chapters.filter(chapter => progress.get(chapter.id).stamped).length;
      const hasProgress = cleared > 0 || progress.get(next.id).placed.size > 0;
      control(nationalButton, "拼全国", null, {
        disabled: true, align: "left", size: 19, caption: "未解锁 · 已通关 " + cleared + " / " + chapters.length
      });
      ui.lock(ctx, x + w - 21, nationalButton.y + 17);
      control(chapterButton, hasProgress ? "继续闯关" : "开始闯关", () => actions.show("chapters"), {
        primary: true, align: "left", size: 20, caption: "第 " + (chapters.indexOf(next) + 1) + " 关 · " + next.name
      });
      return;
    }
    const count = progress.get(national.id).placed.size;
    const total = national.codes.length;
    control(nationalButton, count === total ? "看全国地图" : count ? "继续拼全国" : "拼全国", () => actions.open(national), {
      primary: true, align: "left", size: 20, caption: count ? "已拼 " + count + " / " + total : total + " 块拼片"
    });
    control(chapterButton, "重玩关卡", () => actions.show("chapters"), { align: "left", size: 19 });
  }

  function drawChapters({layout, progress, canOpen}) {
    const { left, usable, map } = layout;
    const gap = 9;
    const w = (usable - gap * 3) / 4;
    const h = (map.h - gap) / 2;
    chapters.forEach((chapter, index) => {
      const box = { x: left + (index % 4) * (w + gap), y: map.y + Math.floor(index / 4) * (h + gap), w, h };
      const done = progress.get(chapter.id).stamped;
      const locked = !canOpen(chapter);
      control(box, "", () => actions.open(chapter), {
        disabled: locked, fill: "#fffdf3", border: done ? ui.theme.line : "#a7844b", radius: 14
      });
      const tile = { x: box.x + 8, y: box.y + 7, w: box.w - 16, h: box.h - 51 };
      ui.rounded(ctx, tile, 9, locked ? "#e9e4d5" : chapter.color);
      ctx.save();
      if (locked) ctx.globalAlpha = 0.29;
      drawIcon(ctx, chapter.codes, { ...tile, x: tile.x + 6, w: tile.w - 12, y: tile.y + 4, h: tile.h - 8 });
      ctx.restore();
      ui.text(ctx, (index + 1) + " · " + chapter.name, box.x + 9, box.y + box.h - 26, 15, {
        weight: 800, max: box.w - 18
      });
      ui.text(ctx, locked ? "未解锁" : done ? "已通关" : chapter.codes.length + " 块", box.x + 9, box.y + box.h - 10, 11, { color: ui.theme.muted });
      if (done) ui.star(ctx, box.x + box.w - 17, box.y + box.h - 14, 8, "#b85e45");
      if (locked) ui.lock(ctx, box.x + box.w - 17, box.y + box.h - 14);
    });
  }

  function drawSettings({layout, sound, gentleMotion}) {
    const { left, usable, map } = layout;
    const w = Math.min(360, usable - 22);
    const x = left + (usable - w) / 2;
    // Center all three actions together so the reset button fits even on the shortest layout.
    const y = map.y + (map.h - 171) / 2;
    control({ x, y, w, h: 49 }, "音效 " + (sound ? "开" : "关"), actions.toggleSound);
    control({ x, y: y + 61, w, h: 49 }, "减少动效 " + (gentleMotion ? "开" : "关"), actions.toggleMotion);
    control({ x, y: y + 122, w, h: 49 }, "重置关卡进度", () => actions.show("reset"), { fill: "#fbe7dc", border: "#bc806c" });
  }

  function drawReset({layout, resetFailed}) {
    const { left, usable, map } = layout;
    const w = Math.min(360, usable - 22);
    const x = left + (usable - w) / 2;
    const y = map.y + (map.h - 172) / 2;
    // Use a separate screen so only the confirmation and its exit controls accept touches.
    ui.rounded(ctx, { x, y, w, h: 172 }, 17, "#fffdf5", ui.theme.line);
    const centered = { align: "center", max: w - 28 };
    ui.text(ctx, "重置全部关卡？", x + w / 2, y + 27, 20, centered);
    ui.text(ctx, "拼片进度和邮戳会清空。", x + w / 2, y + 54, 14, centered);
    ui.text(ctx, "重置后从东北第 1 关开始。", x + w / 2, y + 76, 14, centered);
    if (resetFailed) ui.text(ctx, "暂时无法保存，请重试。", x + w / 2, y + 101, 13, { ...centered, color: ui.theme.flag });
    const buttonW = (w - 46) / 2;
    control({ x: x + 18, y: y + 112, w: buttonW, h: 44 }, "取消", () => actions.show("settings"));
    control({ x: x + 28 + buttonW, y: y + 112, w: buttonW, h: 44 }, "确认重置", actions.resetProgress, { fill: "#fbe7dc", border: "#bc806c" });
  }

  function drawPlay({layout, level, state, next, selected, message, settling, stampElapsed}) {
    const { tray } = layout;
    const count = state.placed.size;
    const total = level.codes.length;
    const pages = pagesFor(level);
    const showPages = pages.length > 1;
    ui.rounded(ctx, { ...tray, y: tray.y + 3 }, 17, "#e7d8b6");
    ui.rounded(ctx, tray, 17, "#fffdf5", ui.theme.line);
    ui.text(ctx, level.name, tray.x + 11, tray.y + 18, 18, { weight: 800 });
    ui.text(ctx, count + " / " + total, tray.x + tray.w - 11, tray.y + 18, 13, { align: "right", weight: 800 });
    const track = { x: tray.x + 11, y: tray.y + 32, w: tray.w - 22, h: 5 };
    ui.rounded(ctx, track, 3, "#e5eedf");
    if (count) ui.rounded(ctx, { ...track, w: track.w * count / total }, 3, "#70af90");

    if (count === total) {
      // Let the last piece settle on the regional board before offering the next stop.
      if (settling) {
        ui.text(ctx, "拼好了！", tray.x + tray.w / 2, tray.y + 88, 20, { align: "center", weight: 800 });
        return;
      }
      const nextButton = { x: tray.x + 10, y: tray.y + tray.h - 104, w: tray.w - 20, h: 44 };
      const stampHeight = nextButton.y - tray.y - 45;
      // Leave room for the bounce above the next button, even on compact landscape displays.
      ui.stamp(ctx, tray.x + tray.w / 2, tray.y + 45 + stampHeight / 2,
        level === national ? "全国完成" : level.name + "完成", stampElapsed, Math.min(1, stampHeight / 104));
      if (level === national) {
        control(nextButton, "回地图册", () => actions.show("home"), { primary: true });
      } else {
        control(nextButton, next ? "下一关" : "拼全国", () => actions.open(next || national), {
          primary: true, caption: next ? null : "8 枚邮戳集齐啦"
        });
      }
      control({ x: tray.x + 10, y: tray.y + tray.h - 54, w: tray.w - 20, h: 44 }, "再拼一次", actions.replay);
      return;
    }

    // Short landscape screens use two rows so every card stays above the paging controls.
    const toolsY = tray.y + tray.h - (tray.h < 215 ? 58 : 66);
    const columns = tray.h < 255 ? 3 : 2;
    const rows = Math.ceil(6 / columns);
    const itemW = (tray.w - 20 - (columns - 1) * 6) / columns;
    const itemH = Math.min(65, Math.floor((toolsY - tray.y - 49 - (rows - 1) * 4) / rows));
    pages[state.page].forEach((code, index) => {
      const piece = regions.get(code);
      const done = state.placed.has(code);
      const box = { x: tray.x + 10 + (index % columns) * (itemW + 6), y: tray.y + 45 + Math.floor(index / columns) * (itemH + 4), w: itemW, h: itemH };
      ui.rounded(ctx, { ...box, y: box.y + 2 }, 9, "#e4d8bc");
      ui.rounded(ctx, box, 9, done ? "#edeedf" : "#fff1d5", code === selected ? "#2c7661" : "#e4cfa5");
      ctx.save();
      if (done) ctx.globalAlpha = 0.55;
      const iconWidth = Math.min(35, box.w - 8);
      drawIcon(ctx, [code], { x: box.x + (box.w - iconWidth) / 2, y: box.y + 3, w: iconWidth, h: itemH - 18 });
      ui.text(ctx, piece.name + (done ? " ✓" : ""), box.x + box.w / 2, box.y + box.h - 9, 11, { align: "center", max: box.w - 5 });
      ctx.restore();
      if (!done) mountPiece(box, code);
    });
    control({ x: tray.x + 10, y: toolsY, w: 44, h: 44 }, "提示", actions.hint, { size: 13 });
    if (showPages) {
      const pageX = tray.x + tray.w - 122;
      control({ x: pageX, y: toolsY, w: 44, h: 44 }, "‹", () => actions.turn(-1), { disabled: state.page === 0, size: 20 });
      ui.text(ctx, (state.page + 1) + "/" + pages.length, pageX + 57, toolsY + 23, 10, { align: "center", color: ui.theme.muted });
      control({ x: tray.x + tray.w - 52, y: toolsY, w: 44, h: 44 }, "›", () => actions.turn(1), { disabled: state.page === pages.length - 1, size: 20 });
    }
    ui.text(ctx, message, tray.x + 10, tray.y + tray.h - 10, 11, { color: ui.theme.muted, max: tray.w - 20 });
  }

  return { drawHeader, drawHome, drawChapters, drawSettings, drawReset, drawPlay };
};
