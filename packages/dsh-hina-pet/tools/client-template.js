/**
 * dsh-hina-pet — client half (source for lib/client.js).
 *
 * Sorasaki Hina (CH0230 sprite) lives in the corner of the window as a desk pet:
 *   - idle          → the café idle loop from the game;
 *   - drag          → she switches to the walk loop while being moved, the spot is remembered;
 *   - click         → a victory animation, a random line in a bubble and one of her voice clips;
 *   - double-click  → she stops to rest (frozen frame, zzz);
 *   - right-click   → a small menu (talk / rest / hide).
 *
 * The clips are VP9 files with a black studio background (the source videos carry no
 * alpha). Every frame is drawn to a canvas and the background is flood-filled away
 * from the borders, so she composites cleanly over any page behind her. The clips and
 * voice files are base64 data URLs because the host asset route only serves images.
 */
;(function () {
	const SOURCE = 'dsh-hina-pet'

	const CLIP_IDLE = 'data:video/webm;base64,__VIDEO_IDLE__'

	/* Voice banks, filled with base64 data URLs by tools/build.cjs. */
	const VOICES = {
		talk: __VOICE_TALK__,
		happy: __VOICE_HAPPY__,
		tired: __VOICE_TIRED__,
	}

	const LINES = [
		'老师，今天的账目我核过了。',
		'需要我做什么，直接说。',
		'……别一直盯着我看。',
		'格黑娜那边，暂时还算安静。',
		'茶要凉了。',
		'辛苦了。剩下的交给我。',
		'这个文件已经整理好了，放在桌上。',
		'风纪委员会的报告，我写完了。',
	]

	const SLEEP_LINES = ['那我先休息一会儿。', '……就一会儿。']
	const WAKE_LINES = ['嗯，我醒了。', '……已经这个时间了？']

	/* Canvas the sprite is composited into; every clip is fitted into it. */
	const STAGE_W = 300
	const STAGE_H = 440

	const STYLE = `
		.hina-pet {
			position: fixed;
			z-index: 2147482500;
			width: 210px;
			height: 282px;
			user-select: none;
			-webkit-user-select: none;
			touch-action: none;
			transition: opacity 180ms ease;
			font: 500 12px/1.5 system-ui, -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif;
		}
		.hina-pet[hidden] { display: none; }
		.hina-pet-stage {
			position: relative;
			width: 100%;
			height: 100%;
			display: flex;
			align-items: flex-end;
			justify-content: center;
			cursor: grab;
		}
		.hina-pet.is-dragging .hina-pet-stage { cursor: grabbing; }
		.hina-pet-canvas {
			display: block;
			width: 100%;
			height: 100%;
			object-fit: contain;
			filter: drop-shadow(0 12px 20px rgba(14, 8, 28, 0.5));
			transition: transform 220ms ease, opacity 200ms ease, filter 260ms ease;
		}
		.hina-pet.is-dragging .hina-pet-canvas { transform: scale(1.02); }
		.hina-pet.is-sleeping .hina-pet-canvas {
			transform: translateY(5px) scale(0.99);
			filter: drop-shadow(0 10px 16px rgba(14, 8, 28, 0.45)) saturate(0.88) brightness(0.93);
		}
		.hina-pet.is-booting .hina-pet-canvas { opacity: 0; }
		.hina-pet.is-hop .hina-pet-canvas { animation: hina-pet-hop 620ms cubic-bezier(0.3, 0.7, 0.3, 1); }
		@keyframes hina-pet-hop {
			0% { transform: translateY(0); }
			32% { transform: translateY(-13px) scale(1.015); }
			64% { transform: translateY(1px) scale(0.995); }
			100% { transform: translateY(0); }
		}
		.hina-pet-bubble {
			position: absolute;
			left: 50%;
			bottom: calc(100% - 16px);
			transform: translate(-50%, 6px);
			width: max-content;
			max-width: 190px;
			padding: 7px 10px;
			border-radius: 11px;
			background: #1f1731;
			border: 1px solid rgba(255, 96, 126, 0.36);
			color: #f5effc;
			box-shadow: 0 8px 20px rgba(12, 6, 24, 0.45);
			opacity: 0;
			transition: opacity 180ms ease, transform 180ms ease;
			pointer-events: none;
			white-space: pre-wrap;
			text-align: left;
			font-size: 12.5px;
			line-height: 1.55;
		}
		.hina-pet-bubble::after {
			content: "";
			position: absolute;
			left: 50%;
			bottom: -5px;
			width: 9px;
			height: 9px;
			margin-left: -4px;
			background: inherit;
			border-right: 1px solid rgba(255, 96, 126, 0.32);
			border-bottom: 1px solid rgba(255, 96, 126, 0.32);
			transform: rotate(45deg);
		}
		.hina-pet-bubble.is-open { opacity: 1; transform: translate(-50%, 0); }
		.hina-pet-zzz {
			position: absolute;
			right: 16%;
			top: 4%;
			color: #d9c8ff;
			font-weight: 700;
			font-size: 15px;
			letter-spacing: 1px;
			opacity: 0;
			transition: opacity 240ms ease;
			text-shadow: 0 0 10px rgba(160, 120, 255, 0.6);
		}
		.hina-pet.is-sleeping .hina-pet-zzz { opacity: 0.9; animation: hina-pet-float 3s ease-in-out infinite; }
		@keyframes hina-pet-float {
			0%, 100% { transform: translateY(0); opacity: 0.55; }
			50% { transform: translateY(-6px); opacity: 0.95; }
		}
		.hina-pet-menu {
			position: absolute;
			left: 50%;
			bottom: calc(100% - 6px);
			transform: translate(-50%, 4px);
			min-width: 108px;
			padding: 5px;
			border-radius: 10px;
			background: #1c142c;
			border: 1px solid rgba(255, 255, 255, 0.16);
			box-shadow: 0 10px 24px rgba(10, 5, 20, 0.55);
			opacity: 0;
			pointer-events: none;
			transition: opacity 140ms ease, transform 140ms ease;
		}
		.hina-pet-menu.is-open { opacity: 1; pointer-events: auto; transform: translate(-50%, 0); }
		.hina-pet-menu button {
			display: block;
			width: 100%;
			padding: 6px 9px;
			border: 0;
			border-radius: 7px;
			background: transparent;
			color: #f2eafc;
			font: inherit;
			text-align: left;
			cursor: pointer;
		}
		.hina-pet-menu button:hover { background: rgba(255, 96, 126, 0.16); }
		.hina-pet-restore {
			position: fixed;
			right: 22px;
			bottom: 22px;
			z-index: 2147482499;
			width: 38px;
			height: 38px;
			border-radius: 50%;
			border: 1px solid rgba(255, 96, 126, 0.4);
			background: rgba(28, 20, 44, 0.94);
			color: #ffd7df;
			font: 700 13px/1 system-ui, sans-serif;
			cursor: pointer;
			display: none;
			box-shadow: 0 6px 16px rgba(10, 5, 20, 0.5);
		}
		.hina-pet-restore.is-open { display: block; }
		@media (prefers-reduced-motion: reduce) {
			.hina-pet-canvas { transition: none; }
			.hina-pet.is-sleeping .hina-pet-zzz { animation: none; }
		}
	`

	function readStore(key, fallback) {
		try {
			const raw = window.localStorage.getItem(key)
			return raw === null ? fallback : JSON.parse(raw)
		} catch {
			return fallback
		}
	}

	function writeStore(key, value) {
		try {
			window.localStorage.setItem(key, JSON.stringify(value))
		} catch {
			/* private mode */
		}
	}

	/**
	 * Flood fill the studio background away, starting at the canvas borders.
	 * Enclosed dark areas (boots, the dress lining) survive because the fill never
	 * reaches them; a soft ramp keeps the silhouette from looking cut out.
	 */
	function keyBackground(image, threshold) {
		const { width, height, data } = image
		const total = width * height
		const stack = new Int32Array(total)
		const seen = new Uint8Array(total)
		let top = 0

		for (let x = 0; x < width; x += 1) {
			stack[top++] = x
			stack[top++] = (height - 1) * width + x
		}
		for (let y = 0; y < height; y += 1) {
			stack[top++] = y * width
			stack[top++] = y * width + width - 1
		}

		const soft = threshold * 2.2
		while (top > 0) {
			const p = stack[--top]
			if (seen[p] === 1) continue
			const offset = p * 4
			if (data[offset + 3] === 0) continue
			const value = Math.max(data[offset], data[offset + 1], data[offset + 2])
			if (value >= threshold) continue
			seen[p] = 1
			data[offset + 3] = 0
			const x = p % width
			const y = (p - x) / width
			if (x > 0) stack[top++] = p - 1
			if (x < width - 1) stack[top++] = p + 1
			if (y > 0) stack[top++] = p - width
			if (y < height - 1) stack[top++] = p + width
		}

		for (let p = 0; p < total; p += 1) {
			const offset = p * 4
			if (data[offset + 3] === 0) continue
			const value = Math.max(data[offset], data[offset + 1], data[offset + 2])
			if (value < soft) {
				data[offset + 3] = Math.round(255 * (value / soft) ** 0.6)
			}
		}
	}

	function installPet() {
		if (typeof document === 'undefined' || typeof window === 'undefined') return undefined
		if (document.querySelector('.hina-pet')) return undefined

		const POS_KEY = 'dsh-hina-pet:pos'
		const HIDE_KEY = 'dsh-hina-pet:hidden'
		const SLEEP_KEY = 'dsh-hina-pet:sleep'

		const style = document.createElement('style')
		style.dataset.dshHinaPet = 'style'
		style.textContent = STYLE
		document.head.appendChild(style)

		const root = document.createElement('div')
		root.className = 'hina-pet is-booting'
		root.dataset.dshHinaPet = 'pet'

		const stage = document.createElement('div')
		stage.className = 'hina-pet-stage'

		const canvas = document.createElement('canvas')
		canvas.className = 'hina-pet-canvas'
		canvas.width = STAGE_W
		canvas.height = STAGE_H
		canvas.setAttribute('aria-hidden', 'true')

		const bubble = document.createElement('div')
		bubble.className = 'hina-pet-bubble'
		const zzz = document.createElement('div')
		zzz.className = 'hina-pet-zzz'
		zzz.textContent = 'z z z'

		const menu = document.createElement('div')
		menu.className = 'hina-pet-menu'
		const menuTalk = document.createElement('button')
		menuTalk.type = 'button'
		menuTalk.textContent = '说句话'
		const menuBgm = document.createElement('button')
		menuBgm.type = 'button'
		menuBgm.textContent = '打开音乐'
		const menuRest = document.createElement('button')
		menuRest.type = 'button'
		menuRest.textContent = '休息'
		const menuHide = document.createElement('button')
		menuHide.type = 'button'
		menuHide.textContent = '隐藏'
		menu.append(menuTalk, menuBgm, menuRest, menuHide)

		stage.append(canvas, bubble, zzz, menu)
		root.appendChild(stage)
		document.body.appendChild(root)

		const restore = document.createElement('button')
		restore.type = 'button'
		restore.className = 'hina-pet-restore'
		restore.title = '叫回日奈'
		restore.textContent = '唤'
		document.body.appendChild(restore)

		/* ---------------------------------------------------------------- clips */

		const context = canvas.getContext('2d', { willReadFrequently: true })
		const video = document.createElement('video')
		video.src = CLIP_IDLE
		video.muted = true
		video.loop = true
		video.playsInline = true
		video.preload = 'auto'
		video.setAttribute('aria-hidden', 'true')
		video.style.cssText = 'position:absolute;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none'
		stage.appendChild(video)

		let frameHandle = 0
		let frameTimer = 0
		let running = false

		const drawFrame = () => {
			if (!context || video.readyState < 2) return
			context.clearRect(0, 0, STAGE_W, STAGE_H)
			const ratio = Math.min(STAGE_W / video.videoWidth, STAGE_H / video.videoHeight)
			const w = video.videoWidth * ratio
			const h = video.videoHeight * ratio
			context.drawImage(video, (STAGE_W - w) / 2, STAGE_H - h, w, h)
			const image = context.getImageData(0, 0, STAGE_W, STAGE_H)
			keyBackground(image, 30)
			context.putImageData(image, 0, 0)
		}

		const pump = () => {
			if (!running) return
			drawFrame()
			schedule()
		}

		const schedule = () => {
			stopFrames()
			if (typeof video.requestVideoFrameCallback === 'function') {
				frameHandle = video.requestVideoFrameCallback(pump)
			} else {
				frameTimer = window.setTimeout(pump, 66)
			}
		}

		const stopFrames = () => {
			if (frameHandle && typeof video.cancelVideoFrameCallback === 'function') {
				video.cancelVideoFrameCallback(frameHandle)
			}
			frameHandle = 0
			window.clearTimeout(frameTimer)
			frameTimer = 0
		}

		const start = () => {
			if (running) return
			running = true
			root.classList.remove('is-booting')
			const started = video.play()
			if (started && typeof started.catch === 'function') started.catch(() => {})
			schedule()
		}

		const freeze = () => {
			running = false
			stopFrames()
			video.pause()
		}

		video.addEventListener('loadeddata', () => {
			drawFrame()
			start()
		})

		/* ---------------------------------------------------------------- audio */

		let player = null
		const playVoice = (key, volume) => {
			const bank = VOICES[key]
			if (!bank || !bank.length) return
			const source = bank[Math.floor(Math.random() * bank.length)]
			if (player) player.stop(90)
			const audio = new Audio(source)
			audio.volume = volume
			const handle = {
				stop(fadeMs) {
					const step = 0.05
					const timer = window.setInterval(() => {
						if (audio.volume <= step) {
							window.clearInterval(timer)
							audio.pause()
							return
						}
						audio.volume = Math.max(0, audio.volume - step)
					}, Math.max(20, (fadeMs || 100) / 8))
					handle.timer = timer
				},
			}
			player = handle
			audio.addEventListener('ended', () => {
				if (player === handle) player = null
			})
			const played = audio.play()
			if (played && typeof played.catch === 'function') played.catch(() => {})
		}

		let bubbleTimer = 0
		const say = (text, clip) => {
			bubble.textContent = text
			bubble.classList.add('is-open')
			window.clearTimeout(bubbleTimer)
			bubbleTimer = window.setTimeout(() => bubble.classList.remove('is-open'), 4200)
			if (clip) playVoice(clip, 0.55)
		}

		const pick = (list) => list[Math.floor(Math.random() * list.length)]

		/* ------------------------------------------------------- background music */

		/*
		 * The music itself belongs to dsh-hina-theme (this bundle carries no track).
		 * The theme publishes window.__dshHinaBgm and listens for the `dsh-hina-bgm`
		 * event, so the switch works live; if the theme is missing we still flip the
		 * persisted flag and let it pick the change up on the next start.
		 */
		const bgmBridge = () => window.__dshHinaBgm
		const bgmEnabled = () => {
			const bridge = bgmBridge()
			if (bridge) return Boolean(bridge.enabled)
			try {
				return window.localStorage.getItem('dsh-hina-theme:bgm') !== 'off'
			} catch {
				return true
			}
		}
		const bgmSet = (next) => {
			const bridge = bgmBridge()
			if (bridge) {
				bridge.setEnabled(next)
				return true
			}
			try {
				window.localStorage.setItem('dsh-hina-theme:bgm', next ? 'on' : 'off')
			} catch {
				/* private mode */
			}
			window.dispatchEvent(new CustomEvent('dsh-hina-bgm', { detail: { enabled: next } }))
			return false
		}
		const bgmLabel = () => (bgmEnabled() ? '关掉音乐' : '打开音乐')

		/* ---------------------------------------------------------------- state */

		let sleeping = readStore(SLEEP_KEY, false)
		const applySleep = () => {
			root.classList.toggle('is-sleeping', sleeping)
			menuRest.textContent = sleeping ? '起床' : '休息'
			if (sleeping) freeze()
			else if (!hidden) start()
		}

		let hidden = readStore(HIDE_KEY, false)
		const applyHidden = () => {
			root.hidden = hidden
			restore.classList.toggle('is-open', hidden)
			if (hidden) freeze()
			else if (!sleeping) start()
		}

		applySleep()
		applyHidden()

		const size = () => ({ w: root.offsetWidth || 200, h: root.offsetHeight || 240 })
		const clamp = (left, top) => {
			const { w, h } = size()
			const maxLeft = Math.max(4, window.innerWidth - w - 4)
			const maxTop = Math.max(4, window.innerHeight - h - 4)
			return { left: Math.min(Math.max(4, left), maxLeft), top: Math.min(Math.max(4, top), maxTop) }
		}

		const saved = readStore(POS_KEY, null)
		const initial = saved ? clamp(saved.left, saved.top) : clamp(window.innerWidth - 236, window.innerHeight - 300)
		root.style.left = `${initial.left}px`
		root.style.top = `${initial.top}px`

		let drag = null
		let moved = false

		const onPointerDown = (event) => {
			if (event.button !== 0) return
			if (event.target.closest('.hina-pet-menu')) return
			const rect = root.getBoundingClientRect()
			drag = {
				id: event.pointerId,
				startX: event.clientX,
				startY: event.clientY,
				originLeft: rect.left,
				originTop: rect.top,
				at: Date.now(),
			}
			moved = false
			root.classList.add('is-dragging')
			stage.setPointerCapture?.(event.pointerId)
		}

		const onPointerMove = (event) => {
			if (!drag || event.pointerId !== drag.id) return
			const dx = event.clientX - drag.startX
			const dy = event.clientY - drag.startY
			if (!moved && Math.hypot(dx, dy) < 4) return
			moved = true
			const next = clamp(drag.originLeft + dx, drag.originTop + dy)
			root.style.left = `${next.left}px`
			root.style.top = `${next.top}px`
		}

		const onPointerUp = (event) => {
			if (!drag || event.pointerId !== drag.id) return
			const spent = Date.now() - drag.at
			root.classList.remove('is-dragging')
			drag = null
			if (moved) {
				const rect = root.getBoundingClientRect()
				writeStore(POS_KEY, { left: Math.round(rect.left), top: Math.round(rect.top) })
				return
			}
			if (spent < 320) {
				if (sleeping) {
					say(pick(SLEEP_LINES), 'tired')
					return
				}
				say(pick(LINES), Math.random() < 0.4 ? 'happy' : 'talk')
				root.classList.add('is-hop')
				window.setTimeout(() => root.classList.remove('is-hop'), 620)
			}
		}

		const onDoubleClick = (event) => {
			event.preventDefault()
			sleeping = !sleeping
			writeStore(SLEEP_KEY, sleeping)
			applySleep()
			say(sleeping ? pick(SLEEP_LINES) : pick(WAKE_LINES), sleeping ? 'tired' : 'talk')
		}

		const onContextMenu = (event) => {
			event.preventDefault()
			menuTalk.textContent = '说句话'
			menuBgm.textContent = bgmLabel()
			menuRest.textContent = sleeping ? '起床' : '休息'
			menu.classList.add('is-open')
		}

		const closeMenu = (event) => {
			if (event && menu.contains(event.target)) return
			menu.classList.remove('is-open')
		}

		menuTalk.addEventListener('click', () => {
			menu.classList.remove('is-open')
			say(pick(sleeping ? SLEEP_LINES : LINES), sleeping ? 'tired' : 'talk')
		})
		menuBgm.addEventListener('click', () => {
			menu.classList.remove('is-open')
			const next = !bgmEnabled()
			const live = bgmSet(next)
			menuBgm.textContent = bgmLabel()
			if (!live) say(next ? '音乐记下了，重开一次就有声音。' : '音乐关掉了，重开也不会自动放。')
		})
		menuRest.addEventListener('click', () => {
			menu.classList.remove('is-open')
			sleeping = !sleeping
			writeStore(SLEEP_KEY, sleeping)
			applySleep()
			say(sleeping ? pick(SLEEP_LINES) : pick(WAKE_LINES), sleeping ? 'tired' : 'talk')
		})
		menuHide.addEventListener('click', () => {
			menu.classList.remove('is-open')
			hidden = true
			writeStore(HIDE_KEY, true)
			applyHidden()
		})
		restore.addEventListener('click', () => {
			hidden = false
			writeStore(HIDE_KEY, false)
			applyHidden()
			say('……我在这儿。', 'talk')
		})

		const onWindowResize = () => {
			const rect = root.getBoundingClientRect()
			const next = clamp(rect.left, rect.top)
			root.style.left = `${next.left}px`
			root.style.top = `${next.top}px`
		}

		stage.addEventListener('pointerdown', onPointerDown)
		stage.addEventListener('pointermove', onPointerMove)
		stage.addEventListener('pointerup', onPointerUp)
		stage.addEventListener('pointercancel', onPointerUp)
		stage.addEventListener('dblclick', onDoubleClick)
		stage.addEventListener('contextmenu', onContextMenu)
		document.addEventListener('pointerdown', closeMenu, true)
		window.addEventListener('resize', onWindowResize)

		return () => {
			running = false
			stopFrames()
			window.clearTimeout(bubbleTimer)
			if (player) player.stop(80)
			video.pause()
			video.removeAttribute('src')
			video.load()
			stage.removeEventListener('pointerdown', onPointerDown)
			stage.removeEventListener('pointermove', onPointerMove)
			stage.removeEventListener('pointerup', onPointerUp)
			stage.removeEventListener('pointercancel', onPointerUp)
			stage.removeEventListener('dblclick', onDoubleClick)
			stage.removeEventListener('contextmenu', onContextMenu)
			document.removeEventListener('pointerdown', closeMenu, true)
			window.removeEventListener('resize', onWindowResize)
			root.remove()
			restore.remove()
			style.remove()
		}
	}

	function makeFactory() {
		return (require) => {
			const module = { exports: {} }
			const name = 'hina-pet'
			const inject = []
			function apply(ctx) {
				ctx.effect(installPet, 'dsh-hina-pet: Hina desk pet')
			}
			module.exports = { apply, inject, name }
			return module.exports
		}
	}

	if (typeof window !== 'undefined' && window.__ModuleLoader__ !== undefined) {
		window.__ModuleLoader__.load({ id: SOURCE, factory: makeFactory() })
	}
})()
