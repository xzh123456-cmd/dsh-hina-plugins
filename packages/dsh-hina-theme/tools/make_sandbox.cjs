'use strict'
/**
 * Builds two throwaway HTML mocks of the DSH shell (`tools\sandbox-light.html` /
 * `tools\sandbox-dark.html`) so the injected scene CSS can be screenshotted in a real
 * Chromium without booting DSH. The token table is taken from tools\resolved.json, so
 * the mock paints with exactly the values the plugin overrides.
 */
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const bundle = fs.readFileSync(path.join(root, 'lib', 'client.js'), 'utf8')
const start = bundle.indexOf('const SCENE_CSS = `')
const end = bundle.indexOf('\n`\n\tfunction installScene')
if (start < 0 || end < 0) throw new Error('could not locate SCENE_CSS in lib/client.js')
const scene = bundle
  .slice(start + 'const SCENE_CSS = `'.length, end)
  .replaceAll('plugins/dsh-hina-theme/assets/', '../lib/assets/')

const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'resolved.json'), 'utf8'))

function resolveValue(value, mode) {
  const match = /^var\((--[a-z0-9-]+)\)$/.exec(String(value))
  if (match === null) return value
  const name = match[1]
  const override = data.tokens[name]
  if (override) return override[mode]
  const aliases = mode === 'dark' ? data.darkAliases : data.lightAliases
  const statics = mode === 'dark' ? data.darkStatics : data.lightStatics
  if (aliases[name] !== undefined) return resolveValue(aliases[name], mode)
  if (statics[name] !== undefined) return statics[name]
  return value
}

function tokenBlock(mode) {
  const overrides = Object.entries(data.tokens)
    .map(([name, entry]) => `\t${name}: ${entry[mode]};`)
    .join('\n')
  const aliases = Object.entries(mode === 'dark' ? data.darkAliases : data.lightAliases)
    .filter(([name]) => data.tokens[name] === undefined)
    .map(([name, value]) => `\t${name}: ${resolveValue(value, mode)};`)
    .join('\n')
  return `${overrides}\n${aliases}`
}

function page(mode) {
  const dark = mode === 'dark'
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>dsh-hina-theme sandbox (${mode})</title>
<style>
* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; }
body {
\tfont-family: "Microsoft YaHei UI", "Segoe UI", system-ui, sans-serif;
\tcolor: var(--dsw-alias-label-primary);
\tbackground: var(--dsw-alias-bg-base);
${tokenBlock(mode)}
}
.frame { position: relative; height: 100%; display: grid; grid-template-columns: 286px minmax(0, 1fr); overflow: hidden; background: var(--dsw-alias-bg-base); }
.sidebar { padding: 22px 16px 18px; border-right: 1px solid var(--dsw-alias-border-l3); display: flex; flex-direction: column; gap: 10px; }
.brand { font-size: 21px; font-weight: 700; letter-spacing: .01em; }
.brand small { display: block; font-size: 12px; font-weight: 400; color: var(--dsw-alias-label-tertiary); margin-top: 3px; letter-spacing: .14em; text-transform: uppercase; }
.new-chat { margin-top: 10px; height: 38px; border-radius: 10px; background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-label-primary-foreground); display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 600; }
.nav-group { margin-top: 16px; font-size: 11px; color: var(--dsw-alias-label-tertiary); letter-spacing: .08em; }
.nav-item { height: 34px; display: flex; align-items: center; padding: 0 10px; border-radius: 8px; font-size: 13px; color: var(--dsw-alias-label-secondary); }
.nav-item.active { background: var(--dsw-alias-interactive-bg-active); color: var(--dsw-alias-label-primary); font-weight: 600; }
.spacer { flex: 1; }
.profile { display: flex; align-items: center; gap: 10px; padding: 10px; border-radius: 12px; border: 1px solid var(--dsw-alias-border-l3); }
.avatar { width: 30px; height: 30px; border-radius: 50%; background: var(--dsw-static-neutral-bluish-1000); }
.profile b { font-size: 13px; display: block; }
.profile span { font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.main { min-width: 0; display: flex; flex-direction: column; }
.header { height: 66px; display: flex; align-items: center; gap: 14px; padding: 0 26px; border-bottom: 1px solid var(--dsw-alias-border-l3); }
.header h1 { font-size: 20px; margin: 0; }
.header .sub { font-size: 12px; color: var(--dsw-alias-label-tertiary); }
.status { margin-left: auto; display: flex; gap: 8px; }
.pill { display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 11px; border-radius: 999px; font-size: 12px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); }
.dot { width: 7px; height: 7px; border-radius: 50%; }
.chat { flex: 1; padding: 26px 34px; display: flex; flex-direction: column; gap: 22px; overflow: hidden; }
.bubble { align-self: flex-end; max-width: 62%; background: var(--dsw-specific-bubble); border-radius: 14px; padding: 14px 18px; font-size: 14px; line-height: 1.65; }
.mark { font-size: 11px; color: var(--dsw-alias-label-tertiary); letter-spacing: .06em; }
.card { background: var(--dsw-alias-card-fill); border: 1px solid var(--dsw-alias-border-l3); border-radius: 14px; padding: 18px 20px; }
.card h2 { margin: 0 0 8px; font-size: 15px; }
.card p { margin: 0 0 10px; font-size: 13px; line-height: 1.7; color: var(--dsw-alias-label-secondary); }
.card a { color: var(--dsw-alias-link, #7d55e8); font-weight: 600; text-decoration: none; }
.code { margin-top: 6px; padding: 12px 14px; border-radius: 10px; background: var(--dsw-alias-bg-layer-2); font-family: "Cascadia Code", Consolas, monospace; font-size: 12px; line-height: 1.65; color: var(--dsw-alias-label-primary); }
.code i { color: var(--dsw-alias-json-tree-keyword, #7d55e8); font-style: normal; }
.foot { font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.composer { margin: 0 34px 26px; border: 1px solid var(--dsw-alias-border-l3); border-radius: 16px; background: var(--dsw-alias-card-fill); padding: 16px 18px; }
.composer .ph { font-size: 14px; color: var(--dsw-alias-label-tertiary); }
.composer .row { display: flex; gap: 8px; margin-top: 14px; align-items: center; }
.chip { height: 26px; padding: 0 12px; border-radius: 999px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 12px; display: inline-flex; align-items: center; }
.send { margin-left: auto; width: 30px; height: 30px; border-radius: 50%; background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-label-primary-foreground); display: flex; align-items: center; justify-content: center; font-size: 13px; }
</style>
<style>${scene}</style>
</head>
<body${dark ? ' data-ds-dark-theme' : ''}>
<img class="hina-sky" src="../lib/assets/sky-poster.jpg" alt="" draggable="false">
<div class="hina-flurry" aria-hidden="true"></div>
<div class="hina-veil" aria-hidden="true"></div>
<div class="hina-flare" aria-hidden="true"></div>
<div class="frame">
\t<aside class="sidebar">
\t\t<div class="brand">空崎日奈<small>Gehenna Violet</small></div>
\t\t<div class="new-chat">+ 新对话</div>
\t\t<div class="nav-group">今日会话</div>
\t\t<div class="nav-item active">主题与配色</div>
\t\t<div class="nav-item">插件安装</div>
\t\t<div class="nav-item">沙箱说明</div>
\t\t<div class="nav-group">更早</div>
\t\t<div class="nav-item">格黑娜风纪委员会</div>
\t\t<div class="nav-item">halo 配色笔记</div>
\t\t<div class="spacer"></div>
\t\t<div class="profile"><div class="avatar"></div><div><b>Hina</b><span>风纪委员长</span></div></div>
\t</aside>
\t<main class="main">
\t\t<header class="header">
\t\t\t<h1>主题与配色</h1><span class="sub">Gehenna Violet · 空崎日奈</span>
\t\t\t<div class="status">
\t\t\t\t<span class="pill"><i class="dot" style="background:var(--dsw-static-amber-500)"></i>进行中</span>
\t\t\t\t<span class="pill"><i class="dot" style="background:var(--dsw-static-green-500)"></i>已完成</span>
\t\t\t\t<span class="pill"><i class="dot" style="background:var(--dsw-static-red-500)"></i>异常</span>
\t\t\t</div>
\t\t</header>
\t\t<div class="chat">
\t\t\t<div class="bubble">把 DSH 换成日奈的配色：<br>薰衣草瓷底，梅墨正文，紫罗兰点缀。</div>
\t\t\t<div class="mark">DSH</div>
\t\t\t<div class="card">
\t\t\t\t<h2>配色已完成 · 底面换成日奈</h2>
\t\t\t\t<p>134 个 token 折叠进明暗两套主题，底面换成缓慢漂移的日奈壁纸。<a href="#">主题说明</a></p>
\t\t\t\t<div class="code"><i>hina-theme</i>.js<br>ctx.effect(() =&gt;<br>&nbsp;&nbsp;ctx.theme.overrideTokens(<br>&nbsp;&nbsp;&nbsp;&nbsp;'dsh-hina-theme', TOKENS))</div>
\t\t\t\t<p class="foot" style="margin-top:12px">· 已完成 3 个步骤 · 用时 1.2s</p>
\t\t\t</div>
\t\t</div>
\t\t<div class="composer">
\t\t\t<div class="ph">继续调整主题…</div>
\t\t\t<div class="row"><span class="chip">模型</span><span class="chip">深度思考</span><span class="send">↑</span></div>
\t\t</div>
\t</main>
</div>
</body>
</html>
`
}

for (const mode of ['light', 'dark']) {
  const file = path.join(__dirname, `sandbox-${mode}.html`)
  fs.writeFileSync(file, page(mode))
  console.log('wrote', path.relative(root, file))
}
