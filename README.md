# 中国地图拼图

## 微信小游戏《拼拼地图册》

用微信开发者工具的「小游戏 → 导入」打开 `wechat-game/`，选用工具提供的测试号，后端服务选「不使用云服务」。从东北关开始，每关放大当前分区，配有全国定位小图。拼完后回到全国地图盖章并解锁下一关。依次通关八个分区后解锁全国 34 块拼图。已通关的关卡可以重玩，进度、音效开关和减少动效设置保存在本机。

修改地图时编辑 `data/china.geojson`，再从仓库根目录运行 `node tools/build-atlas-assets.js`。脚本会更新网页地图数据、小游戏地图和音效。对外发布的地图与审图状态见[关卡与视听设计](./docs/design/中国地图拼图-关卡与视听设计-v0.2.md)。

### 小游戏目录

| 路径 | 内容 |
| --- | --- |
| `wechat-game/game.js` | 微信小游戏入口 |
| `wechat-game/src/platform/` | 微信 Canvas、触摸、存档、音效、震动和分享接口 |
| `wechat-game/src/game/` | 游戏状态、关卡定义、解锁和拼图操作 |
| `wechat-game/src/map/` | 地图几何、命中判定、区域拼图板和局部放大 |
| `wechat-game/src/ui/` | 横屏布局、页面和通用 Canvas 组件 |
| `wechat-game/assets/map/`、`wechat-game/assets/audio/` | 由 `tools/build-atlas-assets.js` 生成的地图数据和音效 |
| `wechat-game/assets/share/` | 微信聊天卡片和朋友圈预览图 |
| `docs/design/` | 调研、方案与关卡设计 |
| `docs/publishing/` | 备案截图、头像、简介和小游戏码 |

### 自动化测试

在仓库根目录用 Node.js 20 运行 `npm test`。测试覆盖 8 组横屏尺寸、刘海安全区、不同像素比、八关通关和全国 34 块拼图，并执行 32,000 轮固定种子的随机手势。用例也检查连续点击、多指误触、后台恢复、旧存档和震动触发。测试使用内存存档，可重复运行。

## 在线预览

预览链接：[在线预览](https://wanxb.github.io/china-map-puzzle/)

## 预览图

![预览图 1](images/1.png)

![预览图 2](images/2.png)
