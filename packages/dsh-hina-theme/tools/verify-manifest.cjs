'use strict'
const fs = require('node:fs')
const path = require('node:path')
const yaml = require('C:/Users/xzh666/.dsh/profiles/desktop/node_modules/js-yaml')

const root = path.resolve(__dirname, '..')
const patch = yaml.load(fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8'))
console.log('patch:', JSON.stringify(patch))

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
console.log('bundle.patch:', JSON.stringify(manifest.dsh.bundle.patch))
console.log('client:', JSON.stringify(manifest.dsh.client))
console.log('exports ./client:', manifest.exports['./client'])
console.log('icon exists:', fs.existsSync(path.join(root, manifest.icon)))
console.log('icon bytes:', fs.statSync(path.join(root, manifest.icon)).size)

for (const [key, rel] of Object.entries(manifest.exports)) {
  if (key.includes('*')) continue
  const file = path.join(root, rel)
  console.log(rel, fs.existsSync(file) ? 'ok' : 'MISSING')
}
// The asset route resolves `dsh-hina-theme/assets/<path>` through the `./assets/*`
// export, so the skies must live under lib/assets/ and be published by that key.
const assetExport = manifest.exports['./assets/*']
console.log('exports ./assets/*:', assetExport)
if (assetExport !== './lib/assets/*') {
  console.log('FAIL ./assets/* must map to ./lib/assets/*')
  process.exitCode = 1
}
const clientJs = fs.readFileSync(path.join(root, 'lib/client.js'), 'utf8')
for (const name of ['sky-poster.jpg', 'hina-loop.png', 'brand-mark.png', 'gehenna-emblem.png']) {
  const file = path.join(root, 'lib/assets', name)
  const exists = fs.existsSync(file)
  const referenced = clientJs.includes(`plugins/dsh-hina-theme/assets/${name}`)
  console.log(`lib/assets/${name}`, exists ? `${fs.statSync(file).size} bytes` : 'MISSING', '| referenced:', referenced)
  if (!exists || !referenced) process.exitCode = 1
}
for (const lang of ['zh', 'en']) {
  const meta = JSON.parse(fs.readFileSync(path.join(root, 'locale', `${lang}.json`), 'utf8')).meta
  console.log(lang, '| title:', meta.title, '| detail:', meta.detail, fs.existsSync(path.join(root, meta.detail)) ? 'ok' : 'MISSING')
}
