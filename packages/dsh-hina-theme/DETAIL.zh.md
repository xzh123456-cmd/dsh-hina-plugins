# 空崎日奈 · 格黑娜紫罗兰 — 实现说明

这个插件做两件事：把 DSH 的整套颜色令牌换成"薰衣草瓷底 + 梅墨正文 + 紫罗兰点缀"的格黑娜配色，
再在界面最底层铺一张日奈的壁纸，用 CSS 让它缓慢漂移。

## 一、配色层

`ctx.theme.overrideTokens('dsh-hina-theme', TOKENS)` 把 **134 个令牌**折叠进当前主题快照，
`{ light, dark }` 两套值同时提交，所以明暗切换、跟随系统都不需要额外处理。

令牌由 `tools/build-tokens.cjs` 从 DSH 原始 token 表生成：

- **82 个静态色阶**（`--dsw-static-*`）：把原色阶在 OKLCH 里重新着色到同样亮度的薰衣草/梅色系，
  保留原有的阶梯关系，深浅色界面都能直接用。
- **37 个字面值别名**（`bubble`、菜单玻璃、`interactive-bg-hover` 等原作者写死颜色的地方）显式给值。
- **15 个表面令牌改成半透明**，这是壁纸能透出来的关键：

```text
--dsw-alias-bg-base            #fdfbff70 / #1510205e   （浅色 44% / 深色 37%）
--dsw-alias-bg-layer-1/2/3     逐层增加不透明度
--dsw-alias-card-fill          #faf8fcb3 / #241e2fa6
--dsw-specific-sidebar-fill    #faf7fe70 / #1b152666
--dsw-specific-bubble          #f3effed9 / #272036db
--dsw-alias-button-floating    #f6f2ffe8 / #2a2338e8
```

对比度在构建时校验（`tools/verify-tokens.cjs`），正文、次级文字、链接、成功/错误各自
对 `bg-base` 取最坏情况合成色，低于 WCAG AA 就报错退出。

## 二、壁纸层

```text
html::before   z-index:-2   渐变底：图片加载失败时的兜底，也是壁纸没加载时的"天空"
.hina-sky      z-index:-1   <img>，object-fit:cover 充满窗口，96s 缓慢推近 + 圆形展开入场
.hina-flurry   z-index:-1   飘雪层，34s 循环下落
.hina-veil     z-index:-1   顶部辉光 + 四角压暗，保证文字压在照片上依然清楚
.hina-flare    z-index:-1   入场闪光，screen 混合，只播一次
html::after    z-index:-1   光环弧线（带一条彗尾），84s 绕一圈
```

五层都在 `z-index: -1` 及以下，界面自己的 frame / sidebar / card 叠在上面，靠半透明表面
透出壁纸：空白区最明显，卡片下最淡。

动效全部由 CSS 完成，没有视频解码开销：

- `.hina-sky` 在 96 秒里把缩放从 1.06 推到 1.11，同时平移 1.4%，`alternate` 往返；
- `.hina-flurry` 用四层 `radial-gradient` 小点做雪，34 秒循环下落；
- `html::after` 是 conic-gradient 弧线段，靠 `@property --hina-angle` 转完整圆，另有一层
  偏移 34° 的暗弧做彗尾；
- 入场：`.hina-sky` 以 `--hina-enter-origin`（光环处）为圆心做圆形展开，同时 `.hina-flare`
  闪一下、`html::after` 从 0.72 倍缩放淡入、飘雪延后 0.45 秒浮现，总时长 `--hina-enter-dur`
  （1.6 秒）；
- 窗口隐藏或 `prefers-reduced-motion: reduce` 时给 `<html>` 加 `hina-still`，所有动画一起停
  并直接给出终态（`clip-path: none`），`@media` 规则覆盖 JS 执行前的首帧。

浅色模式不是简单的"同一张图减淡"：`--hina-sky-filter: brightness(1.22) saturate(1.14)`
把画面提亮成白昼版，再叠在瓷白表面上，看起来像磨砂玻璃后面的画；深色模式只做
`saturate(1.05)`，保留原始夜景。

## 三、启动徽标

DSH 外壳在任何插件执行之前就会画出自己的加载页（`HARNESS` + 转圈 + `Loading plugins…`），
所以这里做的是"第二层"启动页：bundle 一执行就挂上去盖住它，等应用就绪再淡出。

```text
.hina-boot        固定定位、z-index 2147483000，近黑星空 + 中心红色辉光
  ::after         conic 光带，3.6 秒转一圈，模糊成彗尾
  <img>           lib/assets/gehenna-emblem.png，官方徽标的 4 倍重采样描摹
  <p>             格黑娜学院
  <em>            GEHENNA ACADEMY，字距从 0.95em 收到 0.62em
```

徽标是**从官图描摹的位图**，不是手绘矢量：`tools/make_emblem.py` 取参考截图，按"到深藏青色的
颜色距离"把徽标抠成 alpha 遮罩，用连通域面积丢掉噪点，4 倍重采样后用红色纵向渐变重新上色
（`lib/assets/gehenna-emblem.png`，323×293）。用位图是因为参考图本身只有 189×144，描摹能保住
真实轮廓，而启动页上它也就 320 px 宽。

所有动效都放在宿主元素上——缩放登场、辉光呼吸、背后旋转的光带。通过 `<img>` 载入的 SVG 内部
CSS 动画在部分渲染器里不执行（无头截图里完全不推进），这也是徽标本身保持静止的原因。

时长 `--hina-boot-dur`（2.2 秒）+ 0.55 秒淡出；点击可提前关掉；`performance.now() > 8000`

徽标出现时会同时播放 1.53 秒的标题语音（`lib/assets/hina-title.ogg`，13 KB，单声道 Vorbis，音量 0.55）。.ogg 不在宿主资源路由的白名单里，所以构建时由 `tools/build-tokens.cjs` 把它以 base64 内联进 `lib/client.js`（占位符 `__AUDIO_B64__`），bundle 因此多出约 18 KB。若 Chromium 的自动播放策略拦下第一次 `play()`，会在首次点击或按键时重试；提前关掉徽标则用约 0.5 秒淡出静音。`--hina-boot-voice: 0` 可整体关闭。
时不再挂载，避免热重载把已经进入的会话盖住。

## 四、为什么不用视频

DSH 的资源路由白名单只有图片类型（`assets.ts` 里的 `PACKAGE_ASSET_MEDIA_TYPES`：
`.svg .png .webp .jpg .jpeg`）。往 `lib/assets/` 放 `.webm` / `.mp4`，请求会直接 404——
插件会装上、配色也生效，但底层始终空白，排查起来很绕。所以壁纸层用**静帧 + CSS 动效**：
观感接近原片，体积从 11 MB 降到 76 KB，也不依赖系统编解码器。

## 五、资源发布

DSH 的插件资源路由只认清单里声明过的路径：

```json
"exports": { "./assets/*": "./lib/assets/*" }
```

宿主把 `plugins/dsh-hina-theme/assets/<name>` 解析成
`createRequire(manifestPath).resolve('dsh-hina-theme/assets/<name>')`，解析不到就 404。
所以壁纸必须放在 `lib/assets/` 下，并通过 `./assets/*` 导出；`files` 里也要列上
`lib/assets`。这也是 `tools/verify-manifest.cjs` 会检查的项目。

## 六、取舍

- **不做主题注册项**：插件用 `immediately` 在启动时就挂载并 override，用户不需要在
  Appearance 里选 "Custom"；这样即使有人切了 Light/Dark，插件依然生效。
- **静帧 + CSS 而不是视频**：受资源路由限制（见第三节）；顺带省掉解码与首帧等待。
- **光环保留但降透明度**：壁纸自带光环，程序弧线只做"转起来"的提示，
  `--hina-halo-opacity: 0` 可完全关掉。

## 七、校验

```text
node tools/verify-bundle.cjs     bundle 契约、134 个令牌形状、壁纸/飘雪层、卸载清理
node tools/verify-tokens.cjs     对比度与 var() 完整性
node tools/verify-manifest.cjs   exports、资源存在、locale 元数据
node tools/make_sandbox.cjs      生成两份 HTML 模拟页，用 Chromium 截图验证真实渲染
```

## 动画壁纸与品牌替换（1.6.0）

宿主资源路由只放行 `.svg/.png/.webp/.jpg/.jpeg`，`<video>` 和 `.webm` 都走不通，所以动起来用的是
**APNG**——扩展名仍是 `.png`，走的是普通图片解码管线：

    ffmpeg -ss 6 -t 2 -i 日奈.mp4 -filter_complex \
      "[0:v]fps=8,scale=512:-1:flags=lanczos,split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[seq];\
       [seq]split[c][d];[c]palettegen=max_colors=64:stats_mode=diff[p];[d][p]paletteuse=dither=none[out]" \
      -map "[out]" -f apng -plays 0 -y lib/assets/hina-loop.png

* 512×288、8fps、32 帧，原本 1/8 秒/帧共 4 秒；用 `tools/slow-apng.cjs` 把每帧延时改成 1/4 秒 → 8 秒循环（像素不变、体积不变）；正放拼倒放，循环点看不出来；
* 64 色、不做抖动——抖动对 PNG 的 deflate 是纯噪声，压缩率会掉一半；
* 1.2 MB。更大的版本（560/720、带抖动、128 色）分别到 2.4 MB / 15 MB，放弃。

`<img>` 上仍保留 Ken-Burns 漂移，镜头运动和角色动作是两层独立动画。`error` 时 `<img>` 会换成
`sky-poster.jpg`，解码器不支持 APNG 也只是退回静帧，不会留一片空白。

左上角品牌是**纯 CSS 替换**：宿主在 `.wtg9ga_brandMark` 里画 `FishLogo`、在 `.wtg9ga_brandName` 里
画构建名，两个位置都由 `sidebar.brand.mark` / `sidebar.brand.name` 插槽提供。样式的做法是隐藏
logo SVG、把 `brand-mark.png` 铺成 mark 的背景、再在名称后追加 `空崎日奈`。将来宿主改哈希类名，
顶多是覆盖失效，不会破坏组件——这也是为什么不走插槽注册（那需要本 bundle 没有的 React `h`）。
