# 空崎日奈 · Gehenna Violet

A DeepSeek Harness theme plugin inspired by **Sorasaki Hina** (空崎日奈) from *Blue Archive*:
porcelain-lavender surfaces, plum ink, violet accents, crimson danger — and, behind all of it,
the wallpaper of Hina under the moon, drifting under a slow snow.

![Light preview](assets/preview-light.png)
![Dark preview](assets/preview-dark.png)

*(Both previews are real Chromium renders of [`tools/sandbox-light.html`](tools/sandbox-light.html)
and [`tools/sandbox-dark.html`](tools/sandbox-dark.html) — the mock uses the plugin's generated
token table and its actual stylesheet, so what you see is what the app paints.)*

## What it does

The plugin registers **134 design tokens** — every static colour ramp DSH uses, the
literal-valued alias tokens, and a set of deliberately translucent surfaces — through the
client-side `theme` service, so the whole app is re-coloured in both appearances:

- **Light** — porcelain white with a violet undertone, lavender sidebar and cards, plum text,
  over the wallpaper lifted into daylight, like a print behind frosted glass.
- **Dark** — plum-ink night with lifted lavender surfaces, never flat black, over the untouched
  wallpaper: moon, snow, Hina and her halo.
- **Accents** — violet links and focus rings, crimson errors, mossy green success, amber warnings.
- **Both appearances follow the system / Appearance setting automatically**; there is nothing to
  switch on, and it does not touch any other theme or plugin.

The palette is generated from DSH's stock token sheet by re-tinting each colour ramp in
OKLCH, then hand-tuning the special cases (bubble, menu glass, hover washes, JSON-tree
colours). Contrast is checked at build time against WCAG AA for body text and status colours.

## The backdrop

```text
html::before   gradient bed — the fallback sky if the art ever fails to load
.hina-sky      the wallpaper: a fixed <img> of lib/assets/hina-loop.png (an 8 s palindromic APNG), falling back to sky-poster.jpg
.hina-flurry   a drifting snow field over the art
html::after    a conic orbit arc turning over the wallpaper's own halo
```

All four layers sit at `z-index: -1` or below, i.e. **behind** the frame, sidebar and cards. The
theme's translucent surface tokens (`--dsw-alias-bg-base` and friends carry an alpha channel) let
the art read through the chrome: strongest in empty space, muted under cards.

The motion is CSS-only: the image itself drifts through a 96 s Ken-Burns leg (scale 1.06 → 1.11 with
a 1.4% pan), a snow layer falls for 34 s, and the orbit arc turns once every 84 s. Reduced-motion
users get the still image — the `hina-still` class stops all three animations, and
`@media (prefers-reduced-motion: reduce)` covers the pre-JS paint.

**Why not the original video?** DSH's package asset route publishes images only
(`.svg .png .webp .jpg .jpeg`), so a `.webm`/`.mp4` under `lib/assets/` answers 404 and the layer
stays empty. The still frame plus CSS motion keeps the look without touching the host, and the
animated loop is 1.2 MB instead of 11 MB, and the still frame stays 76 KB as a fallback.

Everything is tunable from CSS without touching the JS:

| Variable | Default | Effect |
| --- | --- | --- |
| `--hina-sky-opacity` | `0.85` light / `0.95` dark | how strongly the wallpaper shows |
| `--hina-sky-filter` | `brightness(1.22) saturate(1.14)` light / `saturate(1.05)` dark | grade of the art |
| `--hina-sky-blur` | `0px` | soften it |
| `--hina-sky-position` | `50% 32%` | crop focus (raise it to look higher) |
| `--hina-sky-scale` | `1.06` | base overscan |
| `--hina-sky-zoom` | `1.05` | extra scale at the far end of the drift |
| `--hina-sky-drift` | `150s` | one Ken-Burns leg; `0s` freezes it |
| `--hina-snow-opacity` | `0.10` light / `0.50` dark | drifting snow |
| `--hina-halo-opacity` | `0.40` light / `0.65` dark | the orbit arc; `0` hides it |
| `--hina-orbit-dur` | `120s` | arc orbit period |
| `--hina-enter-dur` | `1.6s` | iris-in entrance; `0s` skips it |
| `--hina-veil-opacity` | `0.55` light / `0.80` dark | vignette + top glow |
| `--hina-enter-origin` | `62% 30%` | where the art opens from (the halo) |
| `--hina-boot-dur` | `2.2s` | how long the boot crest holds before it fades |
| `--hina-boot-voice` | `1` | the title callout that plays with the crest; `0` mutes it |

Want the wallpaper **sharp in light mode too**? Drop this into your own stylesheet:

```css
html:not(:has(body[data-ds-dark-theme])) {
  --hina-sky-opacity: .95;
  --hina-sky-filter: none;
  --hina-sky-blur: 0px;
}
```

## Boot crest

The stock "Loading plugins…" screen is replaced by a Gehenna Academy crest while the profile
boots:

```text
.hina-boot   fixed, z-index 2147483000, near-black starfield with a red core glow
  ::after    a conic light streak turning once every 3.6 s
  <img>      lib/assets/gehenna-emblem.png — traced Gehenna crest, 18.4 KB
  <p>        格黑娜学院, glowing white
  <em>       GEHENNA ACADEMY, letter-spaced open
```

It mounts on the first `ctx.effect` after the bundle runs, holds `--hina-boot-dur` (2.2 s), fades
0.55 s, then the wallpaper plays its own entrance underneath. Click it to skip. It refuses to
mount when the page is already 8 s old, so a late plugin reload can never cover a live session.

The crest also plays a 1.53 s title callout (`lib/assets/hina-title.ogg`, 13 KB mono Vorbis) at
55% volume: Hina announcing the academy. Ogg is not one of the extensions the host asset route
publishes, so the clip is base64-inlined into `lib/client.js` by `tools/build-tokens.cjs`
(`__AUDIO_B64__`) rather than fetched — the bundle grows by ~18 KB. If Chromium blocks the
first `play()` under its autoplay policy, it retries on the first click or key press; dismissing
the crest early fades the audio out over ~0.5 s. `--hina-boot-voice: 0` disables it entirely.

## Entrance

Every time the web app boots the backdrop plays a short arrival, in this order:

| time | what happens |
| --- | --- |
| 0 ms | the sky bed is already painted, the art is still clipped away |
| 0 → 1600 ms | the art opens out of the halo with an iris wipe (`@keyframes hina-iris`) |
| 0 → 1600 ms | a soft bloom flashes at the same origin (`@keyframes hina-flare`) |
| 250 → 1700 ms | the orbit arc scales and fades in (`@keyframes hina-halo-in`) |
| 450 → 2250 ms | the snow field fades up (`@keyframes hina-snow-in`) |

`prefers-reduced-motion: reduce`, a hidden tab, or `html.hina-still` skip the whole sequence and
paint the final frame immediately. `--hina-enter-dur: 0s` does the same without touching the
media query.

## Callouts

Two short Hina voice lines are inlined into `lib/client.js` (the asset route publishes images only,
so ogg files ship as base64 data URIs built by `tools/build-tokens.cjs`):

| File | Length | When |
| --- | --- | --- |
| `lib/assets/hina-title.ogg` | 1.53 s | when the Gehenna boot crest mounts |
| `lib/assets/hina-new-session.ogg` | 2.00 s | when "新会话 / New conversation" is clicked |
| `lib/assets/hina-send.ogg` | 5.95 s | the composer send button (not while it shows the stop square) |
| `lib/assets/hina-close.ogg` | 4.23 s | any close/dismiss button (✕), matched by class or 关闭/Close label |
| `lib/assets/hina-bgm.ogg` | 1 min 39 s | looping background music, switchable while running |

The new-session line is triggered by a capture-phase click listener that recognises either the
sidebar button's hashed `*_newSession` class or an `aria-label` of 新会话 / New conversation, so it
survives restyling and localisation. Both clips stop with a short fade, and every listener/timer is
removed on dispose. Replacing a clip: drop a new mono Vorbis `.ogg` in `lib/assets/` with the same
name and rebuild.

## Swapping the wallpaper

Replace `lib/assets/sky-poster.jpg` with your own still (any aspect ratio; it is cropped with
`object-fit: cover`, and 1600×900 keeps the file small). The current one is a frame from a
3840×2160 Wallpaper Engine clip (*日奈*, workshop id 3373116008):

```powershell
ffmpeg -ss 0.2 -i "your clip.mp4" -frames:v 1 -vf "scale=1600:900:flags=lanczos" `
  -q:v 4 -y lib/assets/sky-poster.jpg
```

Then adjust `--hina-sky-position` so the subject sits where you want it.

## Install

**npm (recommended)**

```sh
dsh plugin --profile desktop add dsh-hina-theme
```

Or paste the package name `dsh-hina-theme` into **Settings → Plugins → Add plugin**.
Package page: <https://www.npmjs.com/package/dsh-hina-theme>

**GitHub release**

```text
https://github.com/xzh123456-cmd/dsh-hina-plugins/releases/latest/download/dsh-hina-theme.tgz
```

**Manual, from a checkout**

The plugin is a local DSH bundle. To install it into the `desktop` profile:

1. Copy this folder into the profile's `node_modules`:

   ```text
   C:\Users\<you>\.dsh\profiles\desktop\node_modules\dsh-hina-theme\
   ```

2. In the profile's `package.json`, add it to both `dependencies` and `dsh.profile.bundles`:

   ```json
   {
     "dependencies": { "dsh-hina-theme": "1.7.1" },
     "dsh": { "profile": { "bundles": ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "dsh-hina-theme"] } }
   }
   ```

3. Restart DeepSeek Harness. The palette applies to every session of that profile. Client
   bundles are read when the app starts, so after editing `lib/client.js` quit and reopen the
   app — a page reload may keep serving the bundle loaded at boot.

To remove it, drop the entry from `dsh.profile.bundles`, restart, and delete the folder.

## How it works

```text
package.json        bundle manifest: dsh.bundle.patch, dsh.client (platform web, immediately)
cordis.patch.yml    inserts this bundle into the profile's Cordis plugin graph
lib/index.js        host half: a no-op plugin (the theme is browser-side)
lib/client.js       browser half: tokens + backdrop layers, two ctx.effect calls
locale/{zh,en}.json plugin title, description and this detail page
assets/             icon and rendered previews
lib/assets/         hina-loop.png (animation) + sky-poster.jpg (fallback) + brand-mark.png + gehenna-emblem.png + hina-title.ogg (boot voice source)
```

`apply(ctx)` starts three effects: one calls `ctx.theme.overrideTokens('dsh-hina-theme', TOKENS)`,
one mounts the Gehenna boot crest, and one appends the scene `<style>`, the art `<img>`, the snow
field, the veil and the entrance bloom to the document. Every node and timer is removed on dispose.

The asset route only publishes what the manifest declares: package files under `lib/assets/`
plus `"exports": { "./assets/*": "./lib/assets/*" }`, referenced as
`plugins/dsh-hina-theme/assets/<name>`. Without that export the route answers 404 and the
backdrop stays empty — the gradient bed is there so that failure is never a white page.

Rebuild and verify after editing:

```text
node tools/build-tokens.cjs      # writes lib/client.js + tools/resolved.json
node tools/verify-tokens.cjs     # contrast + var() integrity checks
node tools/verify-bundle.cjs     # bundle contract, token shape, backdrop layers, disposal
node tools/verify-manifest.cjs   # exports, asset existence, locale metadata
node tools/make_sandbox.cjs      # writes the two HTML mocks used for the previews
```

`tools/make_icon.py` regenerates the icon; screenshot the mocks with any Chromium:

```powershell
chrome --headless=new --hide-scrollbars --allow-file-access-from-files `
  --window-size=1280,800 --virtual-time-budget=5000 `
  --screenshot=tools/shot-dark.png tools/sandbox-dark.html
```

Do not use PowerShell `Set-Content` on these UTF-8 files — it re-encodes them.

## Palette at a glance

Surfaces carry alpha so the wallpaper shows through; values below are `light` / `dark`.

| Role | Light | Dark |
| --- | --- | --- |
| Base surface | `#fdfbff70` | `#1510205e` |
| Sidebar | `#faf7fe70` | `#1b152666` |
| Card | `#faf8fcd1` | `#241e2fcc` |
| User bubble | `#f3effed9` | `#272036db` |
| Text | `#100c19` | `#faf7fe` |
| Link | `#7d55e8` | `#a98df3` |
| Done | `#7a4be0` | `#b79cff` |
| Error | `#c22d4f` | `#ef7089` |
| Success | `#279a63` | `#5cc98d` |
| Warning | `#e0992a` | `#eab24d` |

## Notes on the character

Hina is the prefect of Gehenna's Disciplinary Committee: pale lilac hair, a black-white halo,
a violet eye with a crimson lower lid. The palette keeps her restraint rather than her horns —
ink-first controls, violet only where the UI already speaks in accents, and a crimson that is
used for danger only, never for decoration. The icon is the halo-and-eye mark.

Palette and artwork are original; the wallpaper is a Wallpaper Engine workshop item
(*日奈*, id 3373116008) repackaged for local use. *Blue Archive* and Sorasaki Hina belong to
their rights holders.

## License

MIT for the plugin code; the wallpaper keeps its author's rights.
## 背景音乐

进站会循环播放歌单里的第一首（`lib/assets/hina-bgm.ogg`，1 分 39 秒）。开关和切歌都在
**桌宠的右键菜单**里：「关掉音乐 / 打开音乐」即时淡出淡入，「切歌」在两首之间轮换，都不用重启。

歌单：

| 序号 | 文件 | 时长 |
| --- | --- | --- |
| 1 | `lib/assets/hina-bgm.ogg` | 1:39 |
| 2 | `lib/assets/hina-bgm-2.ogg` | 1:30 |

两首都由 `tools/build-tokens.cjs` 以 base64 内联进 `lib/client.js`（`__AUDIO_BGM_1__` / `__AUDIO_BGM_2__`），因为宿主资源路由只发图片。
加歌：往 `lib/assets/` 放 ogg、在 `VOICES.bgm` 里加一行、重建即可。

- 状态存在 `localStorage['dsh-hina-theme:bgm']`（`on` / `off`），当前曲目存在 `localStorage['dsh-hina-theme:bgm-track']`，重启后都保持；
- 主题插件把开关暴露成 `window.__dshHinaBgm = { enabled, track, tracks, setEnabled(bool), toggle(), next(), setTrack(i) }`，
  并监听 `dsh-hina-bgm`（`detail: { enabled }`）与 `dsh-hina-bgm-track`（`detail: { delta }` 或 `{ index }`），所以别的插件也能控制；
- 音量用 `--hina-bgm-volume` 调，默认 `0.35`。