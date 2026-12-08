'use strict'
// Verifies the generated palette: every alias var() target is overridden, alias values
// resolve, and the important text/background pairs keep WCAG contrast.
const fs = require('node:fs')
const path = require('node:path')
const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'resolved.json'), 'utf8'))
const { tokens, lightAliases, darkAliases } = data

let failures = 0
const fail = (message) => {
  failures += 1
  console.log('FAIL ' + message)
}

const overridden = new Set(Object.keys(tokens))
const aliasNames = new Set([...Object.keys(lightAliases), ...Object.keys(darkAliases), ...overridden])
for (const [mode, aliases] of [
  ['light', lightAliases],
  ['dark', darkAliases],
]) {
  for (const [name, value] of Object.entries(aliases)) {
    for (const match of String(value).matchAll(/var\((--[a-z0-9-]+)\)/g)) {
      if (!aliasNames.has(match[1])) fail(`${mode}: ${name} references unknown ${match[1]}`)
    }
  }
}

const modeValue = (name, mode) => {
  const entry = tokens[name]
  return entry === undefined ? undefined : entry[mode]
}

// Resolve an alias value to a concrete color (single-level var() substitution).
function resolve(mode, value) {
  const source = mode === 'light' ? lightAliases : darkAliases
  let out = String(value)
  for (let depth = 0; depth < 6 && out.includes('var('); depth += 1) {
    out = out.replace(/var\((--[a-z0-9-]+)\)/g, (_m, name) => {
      const direct = modeValue(name, mode)
      if (direct !== undefined) return direct
      const alias = source[name] ?? lightAliases[name] ?? darkAliases[name]
      if (alias !== undefined) return alias
      const stock = (mode === 'light' ? data.lightStatics : data.darkStatics)[name]
      return stock ?? 'transparent'
    })
  }
  return out
}

function parseColor(value) {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(value.trim())
  if (!m) return null
  const int = parseInt(m[1], 16)
  return {
    r: (int >> 16) & 255,
    g: (int >> 8) & 255,
    b: int & 255,
    a: m[2] === undefined ? 1 : parseInt(m[2], 16) / 255,
  }
}

function luminance({ r, g, b }) {
  const lin = (c) => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

// Flatten a translucent color over an opaque backdrop.
function over(fg, bg) {
  const a = fg.a
  return {
    r: Math.round(fg.r * a + bg.r * (1 - a)),
    g: Math.round(fg.g * a + bg.g * (1 - a)),
    b: Math.round(fg.b * a + bg.b * (1 - a)),
    a: 1,
  }
}

function contrast(fgValue, bgValue, canvas) {
  let fg = parseColor(fgValue)
  let bg = parseColor(bgValue)
  if (fg === null || bg === null) return null
  // Translucent surfaces sit above the generated sky; the canvas approximates the
  // window/backdrop tone behind them (light: paper white, dark: night ink).
  if (bg.a < 1) bg = over(bg, canvas)
  if (fg.a < 1) fg = over(fg, bg)
  const l1 = luminance(fg)
  const l2 = luminance(bg)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

const PAIRS = [
  ['--dsw-alias-label-primary', '--dsw-alias-bg-base', 7],
  ['--dsw-alias-label-secondary', '--dsw-alias-bg-base', 4.5],
  ['--dsw-alias-label-tertiary', '--dsw-alias-bg-base', 3],
  ['--dsw-alias-label-primary-foreground', '--dsw-alias-brand-primary', 4.5],
  ['--dsw-alias-link', '--dsw-alias-bg-base', 3.5],
  ['--dsw-alias-state-error-primary', '--dsw-alias-bg-base', 3.5],
  ['--dsw-alias-state-success-primary', '--dsw-alias-bg-base', 3],
  ['--dsw-alias-label-primary', '--dsw-alias-card-fill', 6.5],
]

const CANVAS = {
  light: { r: 255, g: 253, b: 255, a: 1 },
  dark: { r: 11, g: 8, b: 19, a: 1 },
}

for (const mode of ['light', 'dark']) {
  const source = mode === 'light' ? lightAliases : darkAliases
  const canvas = CANVAS[mode]
  console.log(`\n== ${mode} ==`)
  for (const [fgName, bgName, min] of PAIRS) {
    const fg = resolve(mode, tokens[fgName]?.[mode] ?? source[fgName] ?? '')
    const bg = resolve(mode, tokens[bgName]?.[mode] ?? source[bgName] ?? '')
    const ratio = contrast(fg, bg, canvas)
    const shown = `${fgName.replace('--dsw-alias-', '')} on ${bgName.replace('--dsw-alias-', '')}`
    console.log(`${shown.padEnd(44)} ${ratio === null ? 'n/a' : ratio.toFixed(2)} (min ${min})  fg=${fg} bg=${bg}`)
    if (ratio === null) fail(`${mode}: ${shown} did not resolve to an opaque color (${fg} / ${bg})`)
    else if (ratio < min) fail(`${mode}: ${shown} is ${ratio.toFixed(2)} < ${min}`)
  }
  for (const name of ['--dsw-alias-bg-base', '--dsw-alias-bg-layer-1', '--dsw-alias-card-fill', '--dsw-alias-brand-primary', '--dsw-specific-sidebar-fill', '--dsw-alias-label-primary']) {
    console.log(`${name.replace('--dsw-', '').padEnd(26)} ${resolve(mode, source[name])}`)
  }
}

console.log(failures === 0 ? '\nOK: palette verified' : `\n${failures} failure(s)`)
process.exitCode = failures === 0 ? 0 : 1
