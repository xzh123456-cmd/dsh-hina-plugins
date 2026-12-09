'use strict'
// Generates lib/client.js for dsh-hina-theme from the stock DSH palette snapshot.
//
// Strategy: the stock palette keeps every *static* ramp token identical in light
// and dark mode (only the *alias* layer swaps which stop it points at). Re-tinting
// the whole static set therefore re-tints the entire UI coherently in both modes,
// and every alias that is written as `var(--dsw-static-...)` follows for free.
// Alias tokens whose value is a literal color are overridden explicitly.
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.join(__dirname, '..')
fs.mkdirSync(path.join(ROOT, 'lib'), { recursive: true })
const rules = JSON.parse(fs.readFileSync(path.join(__dirname, 'palette.rules.json'), 'utf8'))
const lightStatics = rules[0].vars
const darkStatics = rules[1].vars
const lightAliases = rules[2].vars
const darkAliases = rules[3].vars

// ---------------------------------------------------------------- color math
const clamp01 = (v) => Math.min(1, Math.max(0, v))
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

function parseHex(value) {
  const m = /^#([0-9a-f]{3,8})$/i.exec(String(value).trim())
  if (!m) return null
  let h = m[1]
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  if (h.length === 6) h += 'ff'
  if (h.length !== 8) return null
  return {
    r: parseInt(h.slice(0, 2), 16) / 255,
    g: parseInt(h.slice(2, 4), 16) / 255,
    b: parseInt(h.slice(4, 6), 16) / 255,
    a: parseInt(h.slice(6, 8), 16) / 255,
  }
}

function rgbToOklab({ r, g, b }) {
  const lr = toLinear(r)
  const lg = toLinear(g)
  const lb = toLinear(b)
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  }
}

function oklabToRgb({ L, a, b }) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return {
    r: toGamma(clamp01(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)),
    g: toGamma(clamp01(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)),
    b: toGamma(clamp01(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)),
  }
}

function toOklch(rgb) {
  const { L, a, b } = rgbToOklab(rgb)
  return { L, C: Math.hypot(a, b), h: (Math.atan2(b, a) * 180) / Math.PI }
}

/** OKLCH → RGB, reducing chroma until the color fits sRGB (no channel clipping). */
function fromOklch(lch) {
  const hue = (lch.h * Math.PI) / 180
  for (let c = Math.max(0, lch.C); ; c -= 0.002) {
    const rgb = oklabToRgb({
      L: clamp01(lch.L),
      a: Math.cos(hue) * c,
      b: Math.sin(hue) * c,
    })
    if (c <= 0) return rgb
    if (rgb.r > -0.0005 && rgb.r < 1.0005 && rgb.g > -0.0005 && rgb.g < 1.0005 && rgb.b > -0.0005 && rgb.b < 1.0005) return rgb
  }
}

const hex2 = (v) => Math.round(clamp01(v) * 255).toString(16).padStart(2, '0')

function formatHex(rgb, alpha) {
  const base = `#${hex2(rgb.r)}${hex2(rgb.g)}${hex2(rgb.b)}`
  return alpha === undefined || alpha >= 0.999 ? base : `${base}${hex2(alpha)}`
}

/** Hue/chroma/L transform in OKLCH; alpha preserved. */
function transform(value, { hue, chroma = 1, lightness = 0 }) {
  const rgb = parseHex(value)
  if (rgb === null) return value
  const lch = toOklch(rgb)
  const out = fromOklch({
    L: clamp01(lch.L + lightness),
    C: Math.max(0, lch.C * chroma),
    h: hue,
  })
  return formatHex(out, rgb.a)
}

// ------------------------------------------------------------ Hina palette
// Gehenna violet: lavender-tinted neutrals, violet accents, crimson danger.
const HUE = {
  neutralBluish: 303,
  neutral: 296,
  violet: 296,
  accent: 293,
  crimson: 353,
  green: 158,
  amber: 74,
}

// Pure endpoints and hand-tuned anchors (the transform alone cannot lift near-greys
// to a visible tint, and brand colors deserve exact values).
const EXACT = {
  '--dsw-static-neutral-bluish-00': '#fdfbff',
  '--dsw-static-neutral-bluish-50': '#faf7fe',
  '--dsw-static-neutral-bluish-55': '#f7f4fc',
  '--dsw-static-neutral-bluish-60': '#f5f1fb',
  '--dsw-static-neutral-bluish-75': '#efebf7',
  '--dsw-static-neutral-bluish-90': '#eae5f4',
  '--dsw-static-neutral-bluish-100': '#e5dff1',
  '--dsw-static-neutral-bluish-150': '#ddd6ec',
  '--dsw-static-neutral-bluish-200': '#d3cbe4',
  '--dsw-static-neutral-bluish-300': '#bbafd2',
  '--dsw-static-neutral-bluish-310': '#b3a7cc',
  '--dsw-static-neutral-bluish-400': '#9a8bb5',
  '--dsw-static-neutral-bluish-500': '#7e6f9c',
  '--dsw-static-neutral-bluish-600': '#655879',
  '--dsw-static-neutral-bluish-700': '#4c4160',
  '--dsw-static-neutral-bluish-750': '#3c3250',
  '--dsw-static-neutral-bluish-800': '#2e2740',
  '--dsw-static-neutral-bluish-850': '#272036',
  '--dsw-static-neutral-bluish-875': '#211a2e',
  '--dsw-static-neutral-bluish-900': '#1b1526',
  '--dsw-static-neutral-bluish-950': '#151020',
  '--dsw-static-neutral-bluish-1000': '#100c19',

  '--dsw-static-neutral-00': '#fefcff',
  '--dsw-static-neutral-50': '#faf8fc',
  '--dsw-static-neutral-100': '#f3f0f6',
  '--dsw-static-neutral-150': '#ece8f0',
  '--dsw-static-neutral-200': '#e4e0e9',
  '--dsw-static-neutral-250': '#dcd7e1',
  '--dsw-static-neutral-300': '#d2ccd8',
  '--dsw-static-neutral-400': '#a49dad',
  '--dsw-static-neutral-500': '#827a8d',
  '--dsw-static-neutral-550': '#676072',
  '--dsw-static-neutral-600': '#565066',
  '--dsw-static-neutral-700': '#3f3949',
  '--dsw-static-neutral-800': '#2b2536',
  '--dsw-static-neutral-850': '#241e2f',
  '--dsw-static-neutral-900': '#141019',
  '--dsw-static-neutral-1000': '#0b0810',

  // Brand: Gehenna violet. Light mode uses 500/600, dark mode 400/450.
  '--dsw-static-deepseek-50': '#f3effe',
  '--dsw-static-deepseek-100': '#e8e0fd',
  '--dsw-static-deepseek-200': '#d8cdfb',
  '--dsw-static-deepseek-300': '#c2b0f7',
  '--dsw-static-deepseek-400': '#a98df3',
  '--dsw-static-deepseek-450': '#9776ef',
  '--dsw-static-deepseek-500': '#7d55e8',
  '--dsw-static-deepseek-600': '#6841cf',
  '--dsw-static-deepseek-700-delete': '#5333ab',
  '--dsw-static-deepseek-800': '#452c8a',
  '--dsw-static-deepseek-900': '#34235f',

  '--dsw-static-blue-50': '#f4f1fe',
  '--dsw-static-blue-50p': '#f1edff',
  '--dsw-static-blue-75': '#eae5fd',
  '--dsw-static-blue-100': '#e0d9fc',
  '--dsw-static-blue-300': '#b9a4f7',
  '--dsw-static-blue-400': '#9d80f2',
  '--dsw-static-blue-450': '#8a68ee',
  '--dsw-static-blue-500': '#7a52e4',
  '--dsw-static-blue-600': '#6438c9',
  '--dsw-static-blue-800': '#4b2c98',
  '--dsw-static-blue-900': '#33205f',
  '--dsw-static-blue-950': '#241640',

  '--dsw-static-violet-400': '#b79cff',
  '--dsw-static-violet-600': '#7a4be0',

  // Danger: Hina's crimson trim.
  '--dsw-static-red-50': '#fdf1f3',
  '--dsw-static-red-100': '#fbe0e5',
  '--dsw-static-red-400': '#ef7089',
  '--dsw-static-red-400-a12': '#ef70891f',
  '--dsw-static-red-500': '#e04d6c',
  '--dsw-static-red-600': '#c22d4f',
  '--dsw-static-red-600-a08': '#c22d4f14',
  '--dsw-static-red-900': '#4d0f22',

  '--dsw-static-green-100': '#e6f7ee',
  '--dsw-static-green-400': '#5cc98d',
  '--dsw-static-green-500': '#279a63',
  '--dsw-static-green-500-a08': '#279a6314',
  '--dsw-static-green-500-a12': '#279a631f',
  '--dsw-static-green-900': '#173b2a',

  '--dsw-static-amber-100': '#fdf3e3',
  '--dsw-static-amber-400': '#f0b345',
  '--dsw-static-amber-500': '#e0992a',
  '--dsw-static-amber-600': '#c07d1c',
  '--dsw-static-amber-900': '#2b2216',
}

const FAMILY = [
  [/^--dsw-static-neutral-bluish-/, { hue: HUE.neutralBluish, chroma: 0.9 }],
  [/^--dsw-static-neutral-/, { hue: HUE.neutral, chroma: 0.6 }],
  [/^--dsw-static-deepseek-/, { hue: HUE.accent, chroma: 1.05 }],
  [/^--dsw-static-blue-/, { hue: HUE.accent, chroma: 1.0 }],
  [/^--dsw-static-violet-/, { hue: HUE.violet, chroma: 1.0 }],
  [/^--dsw-static-red-/, { hue: HUE.crimson, chroma: 1.0 }],
  [/^--dsw-static-green-/, { hue: HUE.green, chroma: 1.0 }],
  [/^--dsw-static-amber-/, { hue: HUE.amber, chroma: 1.0 }],
]

const tokens = {}

// 1. Every static ramp token: identical in both modes, tinted by family.
for (const [name, value] of Object.entries(lightStatics)) {
  let out = EXACT[name]
  if (out === undefined) {
    const rule = FAMILY.find(([pattern]) => pattern.test(name))
    out = transform(value, rule === undefined ? { hue: HUE.neutralBluish, chroma: 0.5 } : rule[1])
  }
  tokens[name] = { light: out, dark: out }
}

// 2. Alias tokens whose stock value is a literal color (they differ per mode).
const literalNames = new Set()
for (const source of [lightAliases, darkAliases]) {
  for (const [name, value] of Object.entries(source)) {
    if (!String(value).includes('var(')) literalNames.add(name)
  }
}

const pickHue = (name) => {
  if (/json-tree-(keyword|number)/.test(name)) return HUE.accent
  if (/json-tree-property/.test(name)) return 320
  if (/json-tree-string/.test(name)) return HUE.crimson
  if (/(red|danger|deleted)/.test(name)) return HUE.crimson
  if (/(green|added|success)/.test(name)) return HUE.green
  if (/(amber|warn)/.test(name)) return HUE.amber
  if (/(blue|deepseek|brand|link|trajectory)/.test(name)) return HUE.accent
  return HUE.neutralBluish
}

const ALIAS_EXACT = {
  '--dsw-alias-menu-surface-fill': { light: '#fbf7ffb8', dark: '#241c31b3' },
  '--dsw-alias-menu-group-header-fill': { light: '#f7f2fdf0', dark: '#241c31f0' },
  '--dsw-alias-interactive-bg-hover': { light: '#422f5e0f', dark: '#cbb8ff14' },
  '--dsw-alias-interactive-bg-hover-accent': { light: '#5c3fa824', dark: '#cbb8ff3d' },
  '--dsw-alias-interactive-bg-hover-danger': { light: '#c22d4f0d', dark: '#ff708914' },
  '--dsw-alias-interactive-bg-active': { light: '#422f5e1a', dark: '#cbb8ff24' },
  '--dsw-alias-brand-primary-new-colorprimary-new-color': { light: '#7d55e8', dark: '#a98df3' },
  '--dsw-alias-button-tool-bar-fill': { light: '#5c526e80', dark: '#5c526e99' },
  '--dsw-alias-button-tool-bar-fill-invisible': { light: '#241c315c', dark: '#241c315c' },
  '--dsw-alias-button-tool-bar-hover': { light: '#5c526e99', dark: '#7a6a94b3' },
  '--dsw-alias-json-tree-keyword': { light: '#6a3fe0', dark: '#b79cff' },
  '--dsw-alias-json-tree-number': { light: '#6a3fe0', dark: '#b79cff' },
  '--dsw-alias-json-tree-property': { light: '#9c3a9a', dark: '#e2a2e0' },
  '--dsw-alias-json-tree-string': { light: '#b32a49', dark: '#f294a8' },
  '--dsw-alias-json-tree-punctuation': { light: '#2a2135', dark: '#cfc4dd' },
  '--dsw-alias-json-tree-icon': { light: '#6c6478', dark: '#8d8499' },
  '--dsw-alias-json-tree-hover': { light: '#422f5e0a', dark: '#cbb8ff0f' },
  '--dsw-alias-file-diff-added-bg': { light: '#e9f6ef', dark: '#173328' },
  '--dsw-alias-file-diff-added-gutter': { light: '#eff9f4', dark: '#1b3a2d' },
  '--dsw-alias-file-diff-added-marker': { light: '#2faa70', dark: '#4ecf92' },
  '--dsw-alias-file-diff-deleted-bg': { light: '#fceef1', dark: '#3a1b24' },
  '--dsw-alias-file-diff-deleted-gutter': { light: '#fdf4f6', dark: '#43202b' },
  '--dsw-alias-file-diff-deleted-marker': { light: '#c22d4f', dark: '#ef7089' },
  '--dsw-specific-file-upload-track': { light: '#422f5e14', dark: '#cbb8ff14' },
}

for (const name of literalNames) {
  const light = lightAliases[name]
  const dark = darkAliases[name] === undefined ? light : darkAliases[name]
  if (ALIAS_EXACT[name] !== undefined) {
    tokens[name] = ALIAS_EXACT[name]
    continue
  }
  tokens[name] = {
    light: transform(light, { hue: pickHue(name), chroma: 0.9 }),
    dark: transform(dark, { hue: pickHue(name), chroma: 0.9 }),
  }
}

// 3. macOS-only sidebar glass washes keep their stock blue hue otherwise.
Object.assign(tokens, {
  '--dsw-specific-sidebar-glass-fill': { light: '#fdfbff8c', dark: '#ffffff26' },
  '--dsw-specific-sidebar-glass-hover': { light: '#fdfbff4d', dark: '#fff3' },
  '--dsw-specific-sidebar-wash-top': { light: '#8f7ad01a', dark: '#8f7ad014' },
  '--dsw-specific-sidebar-wash-top-clear': { light: '#8f7ad000', dark: '#8f7ad000' },
  '--dsw-specific-sidebar-wash-bottom': { light: '#8f7ad017', dark: '#8f7ad012' },
  '--dsw-specific-sidebar-wash-bottom-clear': { light: '#8f7ad000', dark: '#8f7ad000' },
})

// 4. Translucent surfaces: the backdrop sky (assets/backdrop-*.webp) is painted
//    behind the frame, so the big surfaces get an alpha channel. Cards stay the most
//    opaque (readability), the frame and sidebar the most transparent (atmosphere).
const SURFACE = {
  '--dsw-alias-bg-base': { light: '#fdfbff70', dark: '#1510205e' },
  '--dsw-alias-bg-layer-1': { light: '#fdfbff4d', dark: '#211a2e2e' },
  '--dsw-alias-bg-layer-2': { light: '#fdfbff57', dark: '#2720363d' },
  '--dsw-alias-bg-layer-3': { light: '#fdfbff61', dark: '#2e27404a' },
  '--dsw-alias-card-fill': { light: '#faf8fcb3', dark: '#241e2fa6' },
  '--dsw-alias-card-fill-hover': { light: '#faf8fcd9', dark: '#2b2536d4' },
  '--dsw-specific-sidebar-fill': { light: '#faf7fe70', dark: '#1b152666' },
  '--dsw-specific-bubble': { light: '#f3effed9', dark: '#272036db' },
  '--dsw-alias-button-floating-fill': { light: '#fdfbffe8', dark: '#241e2fe8' },
}
Object.assign(tokens, SURFACE)

// ------------------------------------------------------------------ emit
const sorted = Object.keys(tokens).sort()
const lines = sorted.map((name) => `\t'${name}': { light: '${tokens[name].light}', dark: '${tokens[name].dark}' },`)
const template = fs.readFileSync(path.join(__dirname, 'client-template.js'), 'utf8')

// Two short callouts ship as data URIs because the host asset route only serves
// svg/png/webp/jpg: one for the boot crest, one for "new conversation".
const readVoice = (name) => {
  const file = path.join(ROOT, 'lib', 'assets', name)
  if (!fs.existsSync(file)) {
    console.warn(`${name} missing — that callout is disabled`)
    return ''
  }
  return fs.readFileSync(file).toString('base64')
}

const bundle = template
  .replace('__TOKEN_COUNT__', String(sorted.length))
  .replace('__TOKENS__', () => lines.join('\n'))
  .replace('__AUDIO_BOOT__', () => readVoice('hina-title.ogg'))
  .replace('__AUDIO_NEW__', () => readVoice('hina-new-session.ogg'))
  .replace('__AUDIO_SEND__', () => readVoice('hina-send.ogg'))
  .replace('__AUDIO_CLOSE__', () => readVoice('hina-close.ogg'))
  .replace('__AUDIO_BGM_1__', () => readVoice('hina-bgm.ogg'))
  .replace('__AUDIO_BGM_2__', () => readVoice('hina-bgm-2.ogg'))
fs.writeFileSync(path.join(ROOT, 'lib', 'client.js'), bundle)

// verification data for the preview renderer
fs.writeFileSync(
  path.join(__dirname, 'resolved.json'),
  JSON.stringify(
    {
      tokens,
      lightAliases,
      darkAliases,
      lightStatics,
      darkStatics,
    },
    null,
    0,
  ),
)

console.log(`tokens: ${sorted.length} (statics ${Object.keys(lightStatics).length}, alias literals ${literalNames.size})`)
const unresolved = Object.entries(lightAliases)
  .filter(([, v]) => String(v).includes('var('))
  .map(([k, v]) => [k, /var\((--[a-z0-9-]+)\)/g])
  .filter(() => false)
console.log('written lib/client.js', fs.statSync(path.join(ROOT, 'lib', 'client.js')).size, 'bytes')
void unresolved
