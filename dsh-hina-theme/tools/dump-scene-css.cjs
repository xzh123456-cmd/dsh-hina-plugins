'use strict'
// Extracts the scene stylesheet out of the generated bundle so a plain HTML page can
// preview it (boot splash, entrance frames) with the exact CSS the app will get.
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const source = fs.readFileSync(path.join(root, 'lib', 'client.js'), 'utf8')
const match = source.match(/const SCENE_CSS = `([\s\S]*?)`\n/)
if (!match) throw new Error('SCENE_CSS not found in lib/client.js')

const css = match[1].replace(/\\\\/g, '\\')
fs.writeFileSync(path.join(root, 'tools', 'scene.css'), css)
console.log('wrote tools/scene.css', css.length, 'chars')
