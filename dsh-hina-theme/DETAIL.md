# Hina · Gehenna Violet — how it works

The plugin does two things: it swaps DSH's whole token sheet for a Gehenna palette
(porcelain-lavender surfaces, plum ink, violet accents), and it lays the Hina wallpaper
underneath the entire interface, drifting slowly.

## 1. The palette layer

`ctx.theme.overrideTokens('dsh-hina-theme', TOKENS)` folds **134 tokens** into the active theme
snapshot, submitting `{ light, dark }` together so light/dark switching and "follow system" need
no extra handling.

`tools/build-tokens.cjs` derives them from DSH's stock sheet:

- **82 static ramps** (`--dsw-static-*`) re-tinted in OKLCH to the same lightness in a
  lavender/plum hue family, so every step relationship the UI relies on survives;
- **37 literal aliases** — the places stock DSH hard-codes a colour (`bubble`, menu glass,
  `interactive-bg-hover`, …);
- **15 surfaces made translucent**, which is what lets the wallpaper read through:

```text
--dsw-alias-bg-base            #fdfbff70 / #1510205e   (44% light / 37% dark)
--dsw-alias-bg-layer-1/2/3     progressively less transparent
--dsw-alias-card-fill          #faf8fcb3 / #241e2fa6
--dsw-specific-sidebar-fill    #faf7fe70 / #1b152666
--dsw-specific-bubble          #f3effed9 / #272036db
--dsw-alias-button-floating    #f6f2ffe8 / #2a2338e8
```

Contrast is verified at build time (`tools/verify-tokens.cjs`): body text, secondary text,
links, success and error each get a worst-case composite against `bg-base` and the build fails
below WCAG AA.

## 2. The backdrop layer

```text
html::before   z-index:-2   gradient bed — the sky before (or instead of) the art
.hina-sky      z-index:-1   <img>, object-fit:cover, 96 s Ken-Burns leg, iris entrance
.hina-flurry   z-index:-1   drifting snow, 34 s loop
.hina-veil     z-index:-1   top glow + vignette, keeps chrome readable over the art
.hina-flare    z-index:-1   entrance bloom, screen blend, one shot
html::after    z-index:-1   orbit arc with a comet tail, one turn every 84 s
```

All five sit at `z-index: -1` or below; DSH's frame, sidebar and cards paint above them and the
translucent surfaces decide how much of the artwork shows — most in empty space, least under
cards.

The motion is pure CSS, so there is no decode cost and no first-frame wait:

- `.hina-sky` drifts from scale 1.06 to 1.11 with a 1.4% pan over 96 s, `alternate`;
- `.hina-flurry` paints snow as four `radial-gradient` dot layers falling over 34 s;
- `html::after` is a conic-gradient arc segment turned by `@property --hina-angle`, plus a
  second, dimmer conic layer offset 34° behind it for the tail;
- the arrival is an iris wipe of `.hina-sky` from `--hina-enter-origin`, a `hina-flare` bloom, a
  scaling `hina-halo-in` and a delayed `hina-snow-in`, all on `--hina-enter-dur` (1.6 s);
- a hidden window or `prefers-reduced-motion: reduce` puts `hina-still` on `<html>`, which stops
  every animation and paints the final frame (art `clip-path: none`), with a `@media` rule for
  the paint before the plugin runs.

Light mode is not just "the same frame, faded": `--hina-sky-filter: brightness(1.22)
saturate(1.14)` lifts it into daylight before the white surfaces wash it, which reads as a print
behind frosted glass. Dark mode only lifts saturation slightly and keeps the night grade.

## 3. The boot crest

The stock shell paints its own loading screen (`HARNESS` + a spinner + `Loading plugins…`)
before any plugin runs, so the crest is a second, self-made splash that mounts as soon as the
bundle executes and covers that screen until the app is ready:

```text
.hina-boot        fixed, z-index 2147483000, near-black starfield with a red core glow
  ::after         conic light streak, one turn per 3.6 s, blurred to a soft comet
  <img>           lib/assets/gehenna-emblem.png, 4x trace of the official crest
  <p>             格黑娜学院
  <em>            GEHENNA ACADEMY, letter-spacing opens from 0.95em to 0.62em
```

The emblem is a raster trace, not hand-drawn vector art: `tools/make_emblem.py` takes the official
crest screenshot, keeps the dark-navy ink as an alpha mask by colour distance, drops specks by
connected-component area, upscales 4x and repaints it with a red vertical gradient (`lib/assets/
gehenna-emblem.png`, 323×293). Raster rather than SVG because the reference was a low-res
screenshot — a trace keeps the exact silhouette, and the splash only needs it at ~320 px.

All the movement lives on the host element: a scale pop, a glow that breathes, and the rotating
streak behind it. CSS animations inside an SVG loaded through `<img>` are not dependable across
renderers (headless screenshots do not advance them at all), which is the other reason the crest
itself is static.

Timing is `--hina-boot-dur` (2.2 s) plus a 0.55 s fade; a click dismisses it early, and the mount
gives up when `performance.now() > 8000` so a hot reload can never cover a live session.

## 4. Why not the video

DSH's package asset route has a fixed media-type whitelist (`PACKAGE_ASSET_MEDIA_TYPES` in
`assets.ts`: `.svg .png .webp .jpg .jpeg`). A `.webm`/`.mp4` under `lib/assets/` answers 404:
the plugin loads, the palette applies, and the backdrop silently stays empty — a confusing
failure to debug. A still frame plus CSS motion keeps the look, drops the payload from 11 MB to
76 KB, and needs no codec support.

## 5. Publishing the assets

DSH's plugin asset route only serves files the manifest declares:

```json
"exports": { "./assets/*": "./lib/assets/*" }
```

The host resolves `plugins/dsh-hina-theme/assets/<name>` as
`createRequire(manifestPath).resolve('dsh-hina-theme/assets/<name>')` and answers 404 when that
throws. The wallpaper therefore lives in `lib/assets/`, is exported through `./assets/*`, and
`files` lists `lib/assets`. `tools/verify-manifest.cjs` enforces all three.

## 6. Trade-offs

- **No theme registration**: the plugin mounts with `immediately` and overrides at boot, so users
  never have to pick "Custom" in Appearance — and switching Light/Dark keeps the palette.
- **Still frame over video**: forced by the asset route whitelist (section 3); it also removes
  decoding and the black first frame.
- **Halo kept but dimmed**: the wallpaper already has a halo, so the procedural arc only hints at
  motion — `--hina-halo-opacity: 0` turns it off.

## 7. Verification

```text
node tools/verify-bundle.cjs     bundle contract, 134 token shape, backdrop layers, disposal
node tools/verify-tokens.cjs     contrast + var() integrity
node tools/verify-manifest.cjs   exports, asset existence, locale metadata
node tools/make_sandbox.cjs      writes the two HTML mocks used for Chromium screenshots
```

## Animated wallpaper + brand mark (1.6.0)

The host asset route only serves `.svg/.png/.webp/.jpg/.jpeg`, so `<video>` and `.webm` are dead
ends. The motion instead ships as an **animated PNG** — same `.png` extension, still decoded by the
normal image pipeline:

    ffmpeg -ss 6 -t 2 -i 日奈.mp4 -filter_complex \
      "[0:v]fps=8,scale=512:-1:flags=lanczos,split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[seq];\
       [seq]split[c][d];[c]palettegen=max_colors=64:stats_mode=diff[p];[d][p]paletteuse=dither=none[out]" \
      -map "[out]" -f apng -plays 0 -y lib/assets/hina-loop.png

* 512×288, 8 fps, 32 frames. Encoded at 1/8 s per frame it ran 4 s; `tools/slow-apng.cjs` rewrites the fcTL delays to 1/4 s so the same pixels loop over 8 s. Palindromic (forward + reversed), so the loop point is invisible;
* 64-colour palette, no dither — dithering is pure noise for PNG's deflate pass and roughly halves
  the compression;
* 1.2 MB. Bigger variants (560 px / 720 px, dithered, 128 colours) came out at 2.4 MB / 15 MB.

The `<img>` keeps its Ken-Burns drift on top, so camera movement and character movement are
independent. `error` on the `<img>` swaps it to `sky-poster.jpg`, so a decoder that refuses APNG
degrades to the still frame instead of an empty backdrop.

The sidebar brand is replaced with CSS only: the host renders `FishLogo` inside
`.wtg9ga_brandMark` and the build label inside `.wtg9ga_brandName`, both fed from
`sidebar.brand.mark` / `sidebar.brand.name` slots. The stylesheet hides the logo SVG, paints
`brand-mark.png` as the mark's background and appends `空崎日奈` after the label. If a future
release renames those hashed classes the override simply stops matching — it cannot break the
component, which is why this is not a slot registration (that would need a React `h` this bundle
does not carry).
