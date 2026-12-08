# Hina Desk Pet — how it works

Sorasaki Hina (the CH0230 sprite set) idles in the corner of the DSH window. Everything
runs as a single client plugin; the host half is an empty bundle that only registers the
patch layer.

## The clip

`lib/assets/idle.webm` is one loop of her café idle animation, cropped to `396×760` and
scaled to `440` px tall with VP9 at 15 fps (≈217 KB). The source material is a 1920×1080
H.264 screen capture on a **pure black** background — it carries no alpha channel, and the
ffmpeg build on this machine cannot write VP9 alpha (`yuva420p` comes back as `yuv420p`).

So the transparency is produced at runtime, in `keyBackground()`:

1. `drawImage` puts the frame into a 300×440 canvas (letterboxed, bottom-aligned).
2. A **flood fill** seeded from all four canvas borders walks the pixels whose brightest
   channel is below the threshold (30/255) and sets their alpha to 0.
3. Because the fill only travels connected regions, enclosed dark areas — boots, the
   inside of the dress, the space between her horns — are left untouched.
4. Remaining pixels below `threshold × 2.2` get a soft alpha ramp (`(v/soft)^0.6`), which
   removes the cut-out look on the silhouette.

`requestVideoFrameCallback` drives the compositing loop when available (otherwise a 66 ms
timer), so the work happens once per decoded frame rather than once per rAF.

## Widget

| Piece | Behaviour |
| --- | --- |
| `.hina-pet` | fixed, 210×282, `z-index: 2147482500`, `touch-action: none` |
| `.hina-pet-canvas` | the keyed sprite; `filter: drop-shadow(...)` gives her contact with the page |
| `.hina-pet-bubble` | `width: max-content` so the text is not squeezed by the 210 px parent |
| `.hina-pet-menu` | 说句话 / 休息 / 隐藏, solid `#1c142c` so it reads on the navy UI |
| `.hina-pet-zzz` | floats while `.is-sleeping` |

Interaction:

- **drag** — pointer capture on the stage; under 4 px of travel counts as a click, and a
  real drag writes `dsh-hina-pet:pos`.
- **click** — random line + random voice clip, and a `.is-hop` class for 620 ms.
- **double-click** — toggles `dsh-hina-pet:sleep`; the video is paused, so the frame freezes.
- **right-click** — menu; hiding writes `dsh-hina-pet:hidden` and shows the「唤」restore button.
- **resize** — re-clamps the box into the viewport.

The video element itself is attached but pushed offscreen (`left:-9999px`); a detached
`<video>` does not reliably decode in Chromium.

## Voice

`lib/assets/voice/` holds nine CH0230 lines straight from the game (vorbis, 60 kb/s mono —
copied, not re-encoded). `tools/build.cjs` groups them into three banks:

| bank | clips | used by |
| --- | --- | --- |
| `talk` | lobby-2, login-1, login-2, event-login, memorial-1 | clicks and the menu line |
| `happy` | relationship-3, relationship-4, growup | 40 % of clicks |
| `tired` | memorial-2 | sleep / wake |

`playVoice()` picks one at random from the requested bank and fades the previous clip out
over 90 ms, so two quick clicks never overlap.

## Media in the bundle

`tools/build.cjs` inlines `idle.webm` and the three voice clips as base64 data URLs,
because the host asset route only resolves image extensions. Running total is ≈396 KB —
about a quarter of the theme plugin's bundle.

## Not shipped

The walk and victory clips have completely different camera framing (tight close-ups),
so they cannot be mixed with the full-body idle loop without jump cuts. They were measured
and left out of `lib/assets`.
