# dsh-hina-pet

空崎日奈（CH0230 立绘）桌宠，跑在 DSH 窗口右下角。

![待机](assets/pet-idle.jpg)

![右键菜单](assets/pet-menu.jpg)

- **待机**：游戏里的咖啡馆待机动作，15 fps 循环。
- **拖动**：按住就能拖到任意位置，拖起来的一瞬间换成「被抱起」的动作（`CH0230_Formation_Pickup`，8.4 s 抓取姿态，松手立刻回到待机）；松手后位置记住（`localStorage: dsh-hina-pet:pos`）。
- **单击**：她轻轻跳一下 + 气泡台词 + 从「闲聊」语音库里随机放一句。
- **双击 / 右键「休息」**：先播一遍「揉眼睛打哈欠」的反应动作（`CH0230_Cafe_Reaction`，10.3 s，播完自动回到待机帧），再定格 + zzz；再双击或选「起床」叫醒。
- **右键**：小游戏 / 对话 / 说句话 / 背景音乐开关 / 切歌 / 休息 / 隐藏（隐藏后右下角出现「唤」按钮）。
- **小游戏「宴会前的热身运动」**：菜单第一项。3×3 石台，捣乱成员会从台后探出头；点中得分并累计 Combo，重甲成员要连点三下，风香是来帮忙的同伴、打中会扣分并清空 Combo。Combo 满 30 点亮右侧 FEVER，按下去 8 秒双倍分、出人更快。一局 60 秒，结束后按分数给评级。
  三种角色照着参考视频重画成 CSS：头盔团（黑色圆盔 + 白竖条 + 骷髅徽记 + 红色护目镜 + 金色领扣）、特殊成员（暗红兜帽长袍 + 金色滚边 + 金拳 + 金环，三点血）、风香（黄贝雷帽 + 深紫双马尾 + 青色挑染 + 橙花发饰 + 白围裙）。打中会给火花与「HITS n」飘字，打到风香会抖屏并提示「……看清楚再动手」。
- **小游戏音效**：每次打中有受击音（四个播放器轮转，连点不会互相掐断）；开场循环播主题曲，一局结束淡出。两者都吃「关掉音乐」这个开关——关掉音乐后游戏只留打击音。
- **对话**：菜单第二项。点了之后桌宠会开一场新会话，用本插件自带的人设 preset——系统前缀把口吻钉死在空崎日奈身上（冷静、话少、称呼「老师」，被要求出戏也不会切换身份）。会话本身是普通 DSH 任务，流式输出、工具、历史记录都在。如果宿主没开放自动开会话的接口，她会提示你到「设置 → Agent 预设」里选「空崎日奈」再开新会话。
- **好感度**：初始 60（0–100）。她脚下有个 `♥ 数字` 的小牌子，右键菜单顶部也有一条好感进度条。
  - 涨：单击 +1（45 秒内只算一次，防连点刷分）、菜单「说句话」+2、「对话」+6、拖动她 +1（3 分钟一次）、小游戏一局按评级 +8/+6/+4/+2（A/B/C/D）。
  - 掉：**每 2 小时不互动 −1**，最低 0；掉到 40 以下和 20 以下各有一次台词。
  - 存在 `localStorage: dsh-hina-pet:affinity`（`{ value, at, decayed }`），换机器/清缓存会从头开始。

## 为什么素材是「视频 + canvas 抠背」

给的 CH0230 素材是 1920×1080 的 H.264 视频，背景是纯黑、没有 alpha 通道。Chromium 里 VP9 的 alpha 通道要重新编码，而本机 ffmpeg 不支持写 VP9 alpha（编码结果是 `yuv420p`），所以采用运行时方案：

1. 视频裁到角色区域后缩到 440 px 高，压到 ~200 KB（VP9，无透明通道）；
2. 每帧画进 300×440 的 canvas，从四条边做**洪水填充**把纯黑背景吃掉；
3. 只擦「与边框连通」的暗像素，所以靴子、裙摆内侧这些封闭的深色区域能保留；
4. 最后给边缘做一段 alpha 渐变，避免锯齿。

这套算法对这套素材很干净：背景 94% 的像素是纯黑，角色边缘没有灰边。

## 目录

```
lib/client.js          构建产物（内联待机动画、九段语音、受击音与主题曲的 base64）
lib/assets/idle.webm       待机动画（裁剪压缩后 ~217 KB）
lib/assets/pickup.webm     被抱起动作（~522 KB）
lib/assets/rest.webm       打哈欠反应（~755 KB）
lib/assets/voice/*.ogg     九段语音（五段闲聊 / 三段开心 / 一段困倦）
lib/assets/voice/game-hit.ogg  受击音（1.33 s）
lib/assets/voice/game-bgm.ogg  小游戏主题曲（53.3 s，循环）
tools/client-template.js  客户端源码（改这里，然后跑 build.cjs）
tools/game-snippet.js     小游戏源码（改完先跑 tools/sync-game.py）
tools/build.cjs        把媒体内联进 lib/client.js
tools/make_icon.py     从视频帧生成 assets/icon.png
tools/install.py       装进 profile
```

## 安装

推荐直接用 npm 包：

```sh
dsh plugin --profile desktop add dsh-hina-pet
```

也可以在「设置 → 插件 → 添加插件」里填包名 `dsh-hina-pet`，或用 GitHub Release 的附件：

```text
https://github.com/xzh123456-cmd/dsh-hina-plugins/releases/latest/download/dsh-hina-pet.tgz
```

包页：<https://www.npmjs.com/package/dsh-hina-pet>

装完要**完全退出 DSH 再启动**：客户端 bundle 只在启动时载入，页面刷新不会重新读取。

## 构建与安装

```powershell
$env:DSH_NODE_EXECUTABLE  # Electron 的 node
# ELECTRON_RUN_AS_NODE=1 下执行：
node tools\build.cjs
python tools\install.py
```

装完要**完全退出 DSH 再启动**：客户端 bundle 只在启动时载入，页面刷新不会重新读取。

## 限制

- 位置、隐藏、睡眠状态存在 `localStorage`，换工作区会各自独立。
- 桌宠会一直盖在页面上（`z-index: 2147482500`），但 `pointer-events` 只在她的矩形范围内生效。
- 素材是游戏截图式视频，走路 / 胜利两段是**另一种镜头景别**（大特写），和待机不是同一机位，混用会跳画面，所以没有采用。

## 语音

九段都是 CH0230 的原声，按情绪分成三个库：

| 库 | 句数 | 触发 |
| --- | --- | --- |
| `talk` | 5 | 单击、菜单「说句话」（默认） |
| `happy` | 3 | 单击时 40% 概率替换 `talk` |
| `tired` | 1 | 睡觉 / 起床 |

归属在 `tools/build.cjs` 的 `BANKS` 表里改；语音文件放在 `lib/assets/voice/`
（vorbis 60 kb/s mono，不做二次编码，零损失）。

## 背景音乐开关

音乐本身由 `dsh-hina-theme` 提供（桌宠 bundle 里没有音轨）。右键菜单的第二项显示
「关掉音乐 / 打开音乐」，第三项「切歌」在两首之间轮换，都即时生效：

- 主题插件启动后会把开关挂到 `window.__dshHinaBgm`，桌宠优先调用它的 `setEnabled()` / `next()`；
  只有两首及以上时菜单才显示「切歌」；
- 如果主题插件没跑，桌宠会退化为写入 `localStorage['dsh-hina-theme:bgm']` 并派发
  `dsh-hina-bgm` 事件，主题下次启动时按这个值决定放不放。