'use strict'
/**
 * Executes the generated client bundle in a sandbox that mimics the browser module
 * loader, then checks the factory contract, the palette payload and that the wallpaper
 * backdrop (style + art image + snow layer) is installed and removed again on dispose.
 */
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const source = fs.readFileSync(path.join(root, 'lib', 'client.js'), 'utf8')

let registered = null
const appended = []
const removed = []
function makeNode(tag) {
  const node = {
    tagName: String(tag).toUpperCase(),
    attributes: {},
    children: [],
    textContent: '',
    className: '',
    setAttribute(key, value) {
      node.attributes[key] = value
    },
    appendChild(child) {
      node.children.push(child)
      return child
    },
    remove() {
      removed.push(node)
    },
    addEventListener() {},
    removeEventListener() {},
  }
  return node
}
function makeClassList() {
  const classes = new Set()
  return {
    add: (name) => classes.add(name),
    remove: (name) => classes.delete(name),
    contains: (name) => classes.has(name),
  }
}
const listeners = []
const htmlClasses = makeClassList()
const document = {
  hidden: false,
  head: { appendChild: (node) => appended.push(node) },
  documentElement: { appendChild: (node) => appended.push(node), classList: htmlClasses },
  body: { appendChild: (node) => appended.push(node) },
  addEventListener: (type, fn) => listeners.push({ type, fn }),
  removeEventListener: (type, fn) => {
    const i = listeners.findIndex((l) => l.type === type && l.fn === fn)
    if (i >= 0) listeners.splice(i, 1)
  },
  createElement: (tag) => makeNode(tag),
}
const sandbox = {
  window: {
    __ModuleLoader__: {
      load(entry) {
        if (registered !== null) throw new Error('bundle registered twice')
        registered = entry
      },
    },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  },
  document,
  console,
  setTimeout,
  clearTimeout,
}
vm.createContext(sandbox)
new vm.Script(source, { filename: 'lib/client.js' }).runInContext(sandbox)

if (!registered) throw new Error('bundle did not register with the module loader')
if (registered.id !== 'dsh-hina-theme') throw new Error(`unexpected bundle id ${registered.id}`)
const exported = registered.factory((spec) => {
  throw new Error(`unexpected require(${spec}) from a self-contained bundle`)
})
if (typeof exported !== 'object' || exported === null) throw new Error('factory did not return an object')
if (typeof exported.apply !== 'function') throw new Error('apply is not a function')
if (!Array.isArray(exported.inject) || !exported.inject.includes('theme')) throw new Error('theme service not declared')
if (typeof exported.name !== 'string' || exported.name.length === 0) throw new Error('name missing')

const calls = []
const disposers = []
const ctx = {
  effect(fn, label) {
    calls.push({ label })
    const dispose = fn()
    if (typeof dispose === 'function') disposers.push(dispose)
    return () => {}
  },
  theme: {
    overrideTokens(sourceName, tokens) {
      calls.push({ sourceName, tokens })
      return () => {}
    },
  },
}
exported.apply(ctx)

const override = calls.find((call) => call.sourceName === 'dsh-hina-theme')
if (!override) throw new Error('apply did not call overrideTokens')
const names = Object.keys(override.tokens)
const bad = names.filter((name) => {
  const entry = override.tokens[name]
  return !name.startsWith('--dsw-') || typeof entry !== 'object' || typeof entry.light !== 'string' || typeof entry.dark !== 'string'
})
if (bad.length > 0) throw new Error(`malformed tokens: ${bad.slice(0, 5).join(', ')}`)

const scene = appended.find((node) => node.attributes['data-dsh-hina-theme'] === 'scene')
if (!scene) throw new Error('scene stylesheet was not appended to the document')
for (const needle of [
  '.hina-sky',
  '.hina-flurry',
  '.hina-veil',
  '.hina-flare',
  'html::before',
  '--hina-sky-opacity',
  '--hina-halo-opacity',
  '--hina-snow-opacity',
  '--hina-enter-dur',
  '--hina-veil-opacity',
  '@keyframes hina-drift',
  '@keyframes hina-fall',
  '@keyframes hina-orbit',
  '@keyframes hina-iris',
  '@keyframes hina-flare',
  '@keyframes hina-halo-in',
  '.hina-boot',
  '@keyframes hina-boot-pop',
]) {
  if (!scene.textContent.includes(needle)) throw new Error(`scene stylesheet misses ${needle}`)
}
for (const stale of ['backdrop-light.webp', 'sky-1080p.webm', '<video']) {
  if (scene.textContent.includes(stale)) throw new Error(`scene still references ${stale}`)
}

const art = appended.find((node) => node.attributes['data-dsh-hina-theme'] === 'sky')
if (!art) throw new Error('wallpaper <img> was not appended to the document')
if (art.tagName !== 'IMG') throw new Error(`wallpaper node is <${art.tagName.toLowerCase()}>, expected <img>`)
if (art.attributes.src !== 'plugins/dsh-hina-theme/assets/hina-loop.png') throw new Error('wallpaper src missing or wrong')
if (art.attributes.alt !== '') throw new Error('wallpaper should be decorative (empty alt)')

const flurry = appended.find((node) => node.attributes['data-dsh-hina-theme'] === 'flurry')
if (!flurry) throw new Error('snow layer was not appended to the document')

const veil = appended.find((node) => node.attributes['data-dsh-hina-theme'] === 'veil')
if (!veil) throw new Error('vignette layer was not appended to the document')

const flare = appended.find((node) => node.attributes['data-dsh-hina-theme'] === 'flare')
if (!flare) throw new Error('entrance bloom was not appended to the document')

const boot = appended.find((node) => node.attributes['data-dsh-hina-theme'] === 'boot')
if (!boot) throw new Error('Gehenna boot crest was not appended to the document')
const emblem = boot.children.find((child) => child.tagName === 'IMG')
if (!emblem) throw new Error('boot crest is missing its emblem image')
if (emblem.attributes.src !== 'plugins/dsh-hina-theme/assets/gehenna-emblem.png') throw new Error('boot emblem src missing or wrong')
const caption = boot.children.find((child) => child.tagName === 'EM')
if (!caption || !/Gehenna Academy/.test(caption.textContent)) throw new Error('boot crest is missing its caption')
const crestName = boot.children.find((child) => child.className === 'hina-boot-name')
if (!crestName || !/格黑娜学院/.test(crestName.textContent)) throw new Error('boot crest is missing its Chinese name')

if (listeners.length === 0) throw new Error('visibilitychange listener was not registered')
if (disposers.length === 0) throw new Error('scene effect did not return a disposer')
disposers.forEach((dispose) => dispose())
if (!removed.includes(scene)) throw new Error('disposer did not remove the scene stylesheet')
if (!removed.includes(art)) throw new Error('disposer did not remove the wallpaper')
if (!removed.includes(flurry)) throw new Error('disposer did not remove the snow layer')
if (!removed.includes(veil)) throw new Error('disposer did not remove the vignette layer')
if (!removed.includes(flare)) throw new Error('disposer did not remove the entrance bloom')
if (!removed.includes(boot)) throw new Error('disposer did not remove the boot crest')
if (listeners.length !== 0) throw new Error('disposer leaked a listener')
if (htmlClasses.contains('hina-still')) throw new Error('disposer left the still class behind')

const surface = override.tokens['--dsw-alias-bg-base']
if (!surface) throw new Error('bg-base surface override missing')
if (!/^#[0-9a-f]{8}$/i.test(surface.light)) throw new Error('bg-base is not translucent')

const posterPath = path.join(root, 'lib', 'assets', 'sky-poster.jpg')
if (!fs.existsSync(posterPath)) throw new Error('sky-poster.jpg missing from lib/assets')

console.log('bundle id      :', registered.id)
console.log('exported name  :', exported.name)
console.log('inject         :', exported.inject.join(', '))
console.log('effects        :', calls.map((c) => c.sourceName || c.label).join('  |  '))
console.log('tokens         :', names.length)
console.log('scene style    :', scene.textContent.length, 'chars')
console.log('wallpaper      :', Math.round(fs.statSync(posterPath).size / 1024) + ' KB jpg + css drift/snow/orbit, disposed cleanly')
console.log('OK')
