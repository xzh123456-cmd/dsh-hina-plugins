# 空崎日奈桌宠 —— 实现说明

空崎日奈（CH0230 立绘）的待机动作会一直跑在 DSH 窗口角落。整套东西是一个客户端插件，
宿主侧只有一个空 bundle，用来注册 patch 层。

## 素材

`lib/assets/idle.webm` 是咖啡馆待机动作的一轮循环，裁成 `396×760`、缩到高 440 px、
VP9 15 fps，约 217 KB。原始素材是 1920×1080 的 H.264 录屏，背景**纯黑、没有 alpha 通道**；
本机 ffmpeg 也写不出 VP9 的 alpha（`yuva420p` 出来还是 `yuv420p`）。

所以透明是运行时算出来的，在 `keyBackground()` 里：

1. `drawImage` 把当前帧画进 300×440 的 canvas（等比缩放、底部对齐）；
2. 从画布四条边做**洪水填充**，把最亮通道小于阈值（30/255）的像素 alpha 置 0；
3. 填充只沿连通区域走，所以靴子、裙子内侧、犄角之间这些**封闭的深色区域会被保留**；
4. 剩余像素若亮度低于 `阈值 × 2.2`，再叠一段 alpha 渐变（`(v/soft)^0.6`），去掉剪刀口。

合成循环用 `requestVideoFrameCallback`（不支持时退回 66 ms 定时器），因此是「每解码一帧算一次」，
而不是每帧刷新都算。

## 组件

| 部分 | 行为 |
| --- | --- |
| `.hina-pet` | 固定定位，210×282，`z-index: 2147482500`，`touch-action: none` |
| `.hina-pet-canvas` | 抠好背的立绘，`drop-shadow` 让她和页面有接触感 |
| `.hina-pet-bubble` | `width: max-content`，否则会被 210 px 的父容器挤成一行四个字 |
| `.hina-pet-menu` | 说句话 / 休息 / 隐藏，底色改成实色 `#1c142c`，深色界面上才看得清 |
| `.hina-pet-zzz` | 睡觉时浮动 |

交互：

- **拖动**：stage 上做 pointer capture；位移小于 4 px 算点击，真正拖动后写 `dsh-hina-pet:pos`；
- **单击**：随机台词 + 随机语音，并加 620 ms 的 `.is-hop`；
- **双击**：切换 `dsh-hina-pet:sleep`，同时暂停视频，画面定格；
- **右键**：菜单；隐藏后写 `dsh-hina-pet:hidden`，右下角出现「唤」；
- **窗口缩放**：重新把盒子夹回可视范围。

视频元素是**挂进 DOM 再挪到屏幕外**（`left:-9999px`）的；游离的 `<video>` 在 Chromium 里解码不可靠。

## 语音

`lib/assets/voice/` 里是九段 CH0230 原声（vorbis 60 kb/s mono，直接复制、没有二次编码）。
`tools/build.cjs` 按情绪分成三个库：

| 库 | 文件 | 用在哪 |
| --- | --- | --- |
| `talk` | lobby-2、login-1、login-2、event-login、memorial-1 | 单击、菜单「说句话」 |
| `happy` | relationship-3、relationship-4、growup | 单击时 40% 概率 |
| `tired` | memorial-2 | 睡觉 / 起床 |

`playVoice()` 从对应库里随机取一条，并让上一段在 90 ms 内淡出，连点不会叠音。

## 内联进 bundle

`tools/build.cjs` 把 `idle.webm` 和三段语音以 base64 data URL 内联，因为宿主资源路由只认图片扩展名。
bundle 约 396 KB，大概是主题插件 bundle 的四分之一。

## 没采用的部分

走路（Cafe_Walk）和胜利（Victory）两段视频是**另一种机位**的大特写，和全身待机不是同一景别，
混着播会跳画面，所以量完尺寸后没有放进 `lib/assets`。
