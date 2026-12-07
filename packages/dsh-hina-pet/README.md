# dsh-hina-pet

空崎日奈（CH0230 立绘）桌宠，跑在 DSH 窗口右下角。

![待机](assets/pet-idle.jpg)

![右键菜单](assets/pet-menu.jpg)

- **待机**：游戏里的咖啡馆待机动作，15 fps 循环。
- **拖动**：按住就能拖到任意位置，松手后位置记住（`localStorage: dsh-hina-pet:pos`）。
- **单击**：她轻轻跳一下 + 气泡台词 + 从「闲聊」语音库里随机放一句。
- **双击**：坐下休息（定格 + zzz），再双击叫醒。
- **右键**：说句话 / 背景音乐开关 / 休息 / 隐藏（隐藏后右下角出现「唤」按钮）。

## 为什么素材是「视频 + canvas 抠背」

给的 CH0230 素材是 1920×1080 的 H.264 视频，背景是纯黑、没有 alpha 通道。Chromium 里 VP9 的 alpha 通道要重新编码，而本机 ffmpeg 不支持写 VP9 alpha（编码结果是 `yuv420p`），所以采用运行时方案：

1. 视频裁到角色区域后缩到 440 px 高，压到 ~200 KB（VP9，无透明通道）；
2. 每帧画进 300×440 的 canvas，从四条边做**洪水填充**把纯黑背景吃掉；
3. 只擦「与边框连通」的暗像素，所以靴子、裙摆内侧这些封闭的深色区域能保留；
4. 最后给边缘做一段 alpha 渐变，避免锯齿。

这套算法对这套素材很干净：背景 94% 的像素是纯黑，角色边缘没有灰边。

## 目录

```
lib/client.js          构建产物（内联待机动画与九段语音的 base64）
lib/assets/idle.webm       待机动画（裁剪压缩后 ~217 KB）
lib/assets/voice/*.ogg     九段语音（五段闲聊 / 三段开心 / 一段困倦）
tools/client-template.js  客户端源码（改这里，然后跑 build.cjs）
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

音乐本身由 `dsh-hina-theme` 提供（桌宠 bundle 里没有音轨）。右键菜单的第二项会显示
「关掉音乐」或「打开音乐」，点一下即时生效：

- 主题插件启动后会把开关挂到 `window.__dshHinaBgm`，桌宠优先调用它的 `setEnabled()`；
- 如果主题插件没跑，桌宠会退化为写入 `localStorage['dsh-hina-theme:bgm']` 并派发
  `dsh-hina-bgm` 事件，主题下次启动时按这个值决定放不放。
