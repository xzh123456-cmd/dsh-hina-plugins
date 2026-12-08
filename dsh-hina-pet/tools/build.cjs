'use strict'

/**
 * Build lib/client.js: inline the idle clip and the three voice banks (base64)
 * into tools/client-template.js.
 *
 * The host asset route serves images only, so the media has to travel inside the
 * bundle as data URLs.
 */

const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.resolve(__dirname, '..')
const TEMPLATE = path.join(ROOT, 'tools', 'client-template.js')
const OUT = path.join(ROOT, 'lib', 'client.js')

const CLIPS = [
	['__VIDEO_IDLE__', 'idle.webm'],
	['__VIDEO_PICKUP__', 'pickup.webm'],
	['__VIDEO_REST__', 'rest.webm'],
]

/* Voice banks: idle chatter, happy reactions, sleepy lines. */
const BANKS = {
	talk: [
		'hina-lobby-2.ogg',
		'hina-login-1.ogg',
		'hina-login-2.ogg',
		'hina-event-login.ogg',
		'hina-memorial-1.ogg',
	],
	happy: ['hina-relationship-3.ogg', 'hina-relationship-4.ogg', 'hina-growup.ogg'],
	tired: ['hina-memorial-2.ogg'],
}

const PLACEHOLDER = { talk: '__VOICE_TALK__', happy: '__VOICE_HAPPY__', tired: '__VOICE_TIRED__' }

/* Minigame audio: hit feedback + looping theme. */
const SFX = [
	['__AUDIO_HIT__', 'game-hit.ogg'],
	['__AUDIO_GAME_BGM__', 'game-bgm.ogg'],
]

function dataUrl(name) {
	const file = path.join(ROOT, 'lib', 'assets', 'voice', name)
	const bytes = fs.readFileSync(file)
	if (bytes.length === 0) throw new Error(`client-build: ${name} is empty`)
	return `data:audio/ogg;base64,${bytes.toString('base64')}`
}

let source = fs.readFileSync(TEMPLATE, 'utf8')

for (const [placeholder, file] of CLIPS) {
	if (!source.includes(placeholder)) throw new Error(`client-build: template has no ${placeholder} placeholder`)
	source = source.replace(placeholder, () =>
		fs.readFileSync(path.join(ROOT, 'lib', 'assets', file)).toString('base64'),
	)
}

let bytes = 0
for (const [bank, files] of Object.entries(BANKS)) {
	const placeholder = PLACEHOLDER[bank]
	if (!source.includes(placeholder)) throw new Error(`client-build: template has no ${placeholder} placeholder`)
	const urls = files.map((file) => {
		bytes += fs.statSync(path.join(ROOT, 'lib', 'assets', 'voice', file)).size
		return dataUrl(file)
	})
	source = source.replace(placeholder, () => `[\n\t\t\t${urls.map((url) => `'${url}'`).join(',\n\t\t\t')},\n\t\t]`)
}

for (const [placeholder, file] of SFX) {
	if (!source.includes(placeholder)) throw new Error(`client-build: template has no ${placeholder} placeholder`)
	bytes += fs.statSync(path.join(ROOT, 'lib', 'assets', 'voice', file)).size
	source = source.replace(placeholder, () => dataUrl(file))
}

if (/__[A-Z_]+__/.test(source)) throw new Error('client-build: an unreplaced placeholder survived')

fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, source, 'utf8')

const talk = BANKS.talk.map((file) => `${file} ${fs.statSync(path.join(ROOT, 'lib', 'assets', 'voice', file)).size}`)
console.log(`wrote lib/client.js ${Buffer.byteLength(source)} bytes`)
for (const [, file] of CLIPS) {
	console.log(`video  ${file} ${fs.statSync(path.join(ROOT, 'lib', 'assets', file)).size}`)
}
console.log(`voice  ${Object.keys(BANKS).map((bank) => `${bank}×${BANKS[bank].length}`).join(' ')}`)
for (const [, file] of SFX) {
	console.log(`sfx    ${file} ${fs.statSync(path.join(ROOT, 'lib', 'assets', 'voice', file)).size}`)
}
console.log(`audio total ${bytes}`)
