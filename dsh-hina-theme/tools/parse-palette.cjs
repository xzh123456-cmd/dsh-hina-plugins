// Parse dsh-hina-theme/tools/palette.css into ordered CSS rules with custom properties.
'use strict'
const fs = require('node:fs')
const path = require('node:path')

const file = path.join(__dirname, 'palette.css')
const css = fs.readFileSync(file, 'utf8')
const rules = []
let selector = ''
let ruleDepth = 0
let decl = ''
let depth = 0
for (let i = 0; i < css.length; i++) {
  const ch = css[i]
  if (ch === '{') {
    depth++
    if (depth === 1) {
      selector = decl.trim()
      decl = ''
      ruleDepth = 1
    }
    continue
  }
  if (ch === '}') {
    depth--
    if (depth === 0) {
      const vars = {}
      for (const part of decl.split(';')) {
        const colon = part.indexOf(':')
        if (colon === -1) continue
        const name = part.slice(0, colon).trim()
        if (!name.startsWith('--')) continue
        vars[name] = part.slice(colon + 1).trim()
      }
      if (Object.keys(vars).length) rules.push({ selector, vars })
      selector = ''
      decl = ''
      continue
    }
  }
  if (depth <= 1) decl += ch
}
const report = rules.map((r) => `${r.selector}  (${Object.keys(r.vars).length} vars)`)
console.log(report.join('\n'))
fs.writeFileSync(path.join(__dirname, 'palette.rules.json'), JSON.stringify(rules, null, 1))
const statics = new Set()
const aliases = new Set()
for (const r of rules) {
  for (const name of Object.keys(r.vars)) {
    if (name.startsWith('--dsw-static-')) statics.add(name)
    if (name.startsWith('--dsw-alias-')) aliases.add(name)
  }
}
console.log('statics', statics.size, 'aliases', aliases.size)
