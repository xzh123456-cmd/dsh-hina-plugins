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
	const CLIP_PICKUP = 'data:video/webm;base64,__VIDEO_PICKUP__'
const CLIP_REST = 'data:video/webm;base64,__VIDEO_REST__'

	/* Voice banks, filled with base64 data URLs by tools/build.cjs. */
	const SFX = {
	hit: '__AUDIO_HIT__',
	gameBgm: '__AUDIO_GAME_BGM__',
}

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
.hina-pet.is-sleeping.is-resting .hina-pet-zzz { opacity: 0; animation: none; }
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
		.hina-pet-menu button[hidden] { display: none; }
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

	// ==== 小游戏：宴会前的热身运动 ====
//
// 复刻参考视频里的「点击击败捣乱成员」小游戏：
//   3x3 石台；成员弹出；点头盔团得分并累计 Combo；
//   特殊成员（重甲）要连点三下；风香是同伴，点到要扣分并清空 Combo；
//   Combo 满 30 点亮 FEVER，8 秒双倍分、出怪更快。
//
// 全部用 DOM + CSS 画，不引入图片，随窗口缩放。

const GAME_CSS = `
.hina-game {
	position: fixed;
	inset: 0;
	z-index: 2147483100;
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 3vh 3vw;
	background: rgba(12, 8, 18, 0.66);
	backdrop-filter: blur(8px);
	-webkit-backdrop-filter: blur(8px);
	font-family: inherit;
	color: #f4ecff;
	animation: hina-game-in 0.22s ease-out;
}
@keyframes hina-game-in { from { opacity: 0 } to { opacity: 1 } }
.hina-game-panel {
	position: relative;
	width: min(900px, 96vw);
	height: min(88vh, 700px);
	max-height: 94vh;
	display: flex;
	flex-direction: column;
	border-radius: 22px;
	overflow: hidden;
	background:
		radial-gradient(120% 90% at 50% 0%, #8f7aa8 0%, #6d5c88 42%, #4a3d60 100%);
	box-shadow: 0 30px 80px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.12) inset;
}
.hina-game-head {
	display: flex;
	align-items: center;
	gap: 14px;
	padding: 12px 18px;
	background: linear-gradient(180deg, rgba(28, 20, 40, 0.55), rgba(28, 20, 40, 0.15));
	border-bottom: 1px solid rgba(255, 255, 255, 0.12);
}
.hina-game-title {
	display: flex;
	flex-direction: column;
	line-height: 1.15;
}
.hina-game-title b { font-size: 15px; letter-spacing: 0.12em; }
.hina-game-title span { font-size: 11px; opacity: 0.62; letter-spacing: 0.18em; }
.hina-game-score {
	margin-left: auto;
	display: flex;
	gap: 18px;
	align-items: center;
	font-variant-numeric: tabular-nums;
}
.hina-game-stat { display: flex; flex-direction: column; align-items: flex-end; line-height: 1.1; }
.hina-game-stat em { font-size: 10px; letter-spacing: 0.16em; opacity: 0.6; font-style: normal; }
.hina-game-stat b { font-size: 20px; font-weight: 600; }
.hina-game-close {
	width: 30px; height: 30px;
	border-radius: 50%;
	border: 1px solid rgba(255, 255, 255, 0.2);
	background: rgba(20, 14, 30, 0.4);
	color: inherit;
	font-size: 15px;
	line-height: 1;
	cursor: pointer;
}
.hina-game-close:hover { background: rgba(255, 96, 126, 0.35); }
.hina-game-body {
	position: relative;
	flex: 1;
	min-height: 0;
	display: grid;
	grid-template-columns: 1fr 54px;
	min-height: 0;
}
.hina-game-field {
	position: relative;
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	grid-template-rows: repeat(3, minmax(0, 1fr));
	gap: 4px 10px;
	padding: 16px 10px 20px 20px;
	background-image:
		repeating-linear-gradient(115deg, rgba(255, 255, 255, 0.055) 0 2px, transparent 2px 74px),
		radial-gradient(120% 100% at 50% 0%, rgba(255, 255, 255, 0.1), transparent 60%);
}
.hina-game-field::before {
	content: "";
	position: absolute;
	left: 0; right: 0; top: 0;
	height: 34%;
	background: linear-gradient(180deg, #a697bb, #8b7aa4);
	border-bottom: 3px solid rgba(60, 42, 78, 0.45);
	box-shadow: 0 2px 0 rgba(255, 255, 255, 0.25) inset;
}
.hina-game-field::after {
	content: "";
	position: absolute;
	left: 0; right: 0; top: 34%;
	height: 5px;
	background: repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.35) 0 26px, transparent 26px 52px);
	opacity: 0.5;
}
.hina-slot {
	position: relative;
	overflow: hidden;
	padding-top: 10px;
	display: flex;
	align-items: flex-end;
	justify-content: center;
	padding-bottom: 6px;
	z-index: 1;
}
.hina-spot {
	position: relative;
	width: 100%;
	max-width: 168px;
	aspect-ratio: 5 / 3.6;
	cursor: pointer;
	-webkit-tap-highlight-color: transparent;
}
.hina-spot .member {
	position: absolute;
	left: 50%;
	bottom: 4%;
	z-index: 1;
	translate: -50% 0;
	transform: scale(0.4);
	opacity: 0;
	transition: transform 0.12s ease-out, opacity 0.12s ease-out;
	pointer-events: none;
}
.hina-spot.is-live .member { transform: scale(1); opacity: 1; pointer-events: auto; }
.hina-spot.is-hit .member { animation: hina-spot-hit 0.22s ease-out; }
@keyframes hina-spot-hit {
	0% { filter: brightness(2.2); transform: scale(1.06) rotate(-3deg) }
	100% { filter: none; transform: scale(1) }
}
.hina-cover {
	position: absolute;
	left: 0;
	right: 0;
	bottom: 0;
	height: 42%;
	z-index: 2;
	border-radius: 14px 14px 18px 18px;
	background: linear-gradient(180deg, #f6eefb 0%, #e6d8ef 46%, #cdb9dd 100%);
	box-shadow:
		0 6px 0 #9d86b4,
		0 10px 18px rgba(30, 16, 46, 0.45),
		0 1px 0 rgba(255, 255, 255, 0.9) inset;
	overflow: hidden;
}
.hina-cover::before {
	content: "";
	position: absolute;
	left: 8%; right: 8%; top: 8%;
	height: 26%;
	border-radius: 10px;
	background: linear-gradient(180deg, #ffffff, #efe4f8);
	box-shadow: 0 1px 0 rgba(255, 255, 255, 0.8) inset, 0 2px 4px rgba(90, 64, 116, 0.18);
}
.hina-cover::after {
	content: "";
	position: absolute;
	left: 27%; right: 27%; bottom: 16%;
	height: 22%;
	border-radius: 6px;
	background: linear-gradient(180deg, #7c4ba6, #5a2f7d);
	box-shadow: 0 0 0 3px rgba(120, 76, 156, 0.55), 0 1px 0 rgba(255, 255, 255, 0.4) inset;
}
/* --- 成员：按参考视频重画 --- */
.hina-member {
	position: relative;
	display: flex;
	flex-direction: column;
	align-items: center;
	width: 96px;
}
.hina-member .tag {
	position: absolute;
	top: -15px;
	left: 50%;
	translate: -50% 0;
	font-size: 9px;
	letter-spacing: 0.08em;
	padding: 1px 6px;
	border-radius: 6px;
	background: rgba(20, 14, 30, 0.66);
	white-space: nowrap;
	z-index: 3;
}
/* 头盔团 */
.fh { position: relative; display: flex; flex-direction: column; align-items: center; }
.fh-helmet {
	position: relative;
	width: 74px;
	height: 66px;
	border-radius: 46% 46% 42% 42%;
	background: linear-gradient(180deg, #3a3540, #23202a);
	box-shadow: 0 0 0 3px #17141c, 0 0 0 4px rgba(255, 255, 255, 0.1) inset;
	overflow: hidden;
}
.fh-stripe {
	position: absolute;
	left: 50%;
	top: -4px;
	translate: -50% 0;
	width: 15px;
	height: 56px;
	background: #f4eef2;
	opacity: 0.94;
}
.fh-skull {
	position: absolute;
	right: 9px;
	top: 16px;
	width: 17px;
	height: 18px;
	border-radius: 50% 50% 44% 44%;
	background: #efe6ef;
}
.fh-skull::before,
.fh-skull::after {
	content: "";
	position: absolute;
	top: 5px;
	width: 4px;
	height: 5px;
	border-radius: 50%;
	background: #2b2731;
}
.fh-skull::before { left: 3px; }
.fh-skull::after { right: 3px; }
.fh-visor {
	position: absolute;
	left: 4px;
	right: 4px;
	bottom: 5px;
	height: 20px;
	border-radius: 44% 44% 38% 38% / 60% 60% 42% 42%;
	background: linear-gradient(180deg, #ea6f66, #cf4a49);
	box-shadow: 0 2px 0 rgba(0, 0, 0, 0.25) inset;
}
.fh-body {
	position: relative;
	margin-top: -6px;
	width: 66px;
	height: 38px;
	border-radius: 14px 14px 10px 10px;
	background: linear-gradient(180deg, #383340, #221e28);
	box-shadow: 0 0 0 3px #17141c inset;
}
.fh-collar {
	position: absolute;
	left: 50%;
	top: -3px;
	translate: -50% 0;
	width: 26px;
	height: 16px;
	background: #b9b2c0;
	clip-path: polygon(0 0, 100% 0, 50% 100%);
}
.fh-collar::after {
	content: "";
	position: absolute;
	left: 50%;
	top: 8px;
	translate: -50% 0;
	width: 7px;
	height: 9px;
	background: #e7bf6a;
	clip-path: polygon(50% 0, 100% 40%, 50% 100%, 0 40%);
}
.fh-hand {
	position: absolute;
	bottom: 4px;
	width: 15px;
	height: 15px;
	border-radius: 50%;
	background: #efe8f1;
	box-shadow: 0 0 0 2px #17141c;
}
.fh-hand.is-l { left: -4px; }
.fh-hand.is-r { right: -4px; }
/* 特殊成员：红袍 + 金环 */
.fr { position: relative; display: flex; flex-direction: column; align-items: center; }
.fr-halo {
	width: 40px;
	height: 12px;
	border-radius: 50%;
	border: 3px solid #e6b95a;
	box-shadow: 0 0 10px rgba(230, 185, 90, 0.55);
	margin-bottom: -4px;
}
.fr-hood {
	position: relative;
	width: 78px;
	height: 64px;
	border-radius: 48% 48% 30% 30%;
	background: linear-gradient(180deg, #8d3038, #6d2028);
	box-shadow: 0 0 0 3px #45121a, 0 0 0 5px rgba(255, 255, 255, 0.06) inset;
	overflow: hidden;
}
.fr-face {
	position: absolute;
	left: 50%;
	top: 16px;
	translate: -50% 0;
	width: 40px;
	height: 40px;
	border-radius: 50%;
	background: #2a2530;
}
.fr-face::before,
.fr-face::after {
	content: "";
	position: absolute;
	top: 16px;
	width: 5px;
	height: 5px;
	border-radius: 50%;
	background: #f4e6c8;
}
.fr-face::before { left: 12px; }
.fr-face::after { right: 12px; }
.fr-body {
	position: relative;
	margin-top: -10px;
	width: 80px;
	height: 46px;
	border-radius: 16px 16px 8px 8px;
	background: linear-gradient(180deg, #85303a, #631c25);
	box-shadow: 0 0 0 3px #45121a;
}
.fr-trim {
	position: absolute;
	top: 4px;
	width: 8px;
	height: 34px;
	border-radius: 4px;
	background: linear-gradient(180deg, #f0c877, #d29a3c);
}
.fr-trim.is-l { left: 8px; }
.fr-trim.is-r { right: 8px; }
.fr-fist {
	position: absolute;
	bottom: -6px;
	width: 20px;
	height: 20px;
	border-radius: 50%;
	background: radial-gradient(circle at 38% 32%, #ffe1a0, #d9a63f);
	box-shadow: 0 0 0 2px #45121a;
}
.fr-fist.is-l { left: -8px; }
.fr-fist.is-r { right: -8px; }
/* 风香 */
.fk { position: relative; display: flex; flex-direction: column; align-items: center; }
.fk-hat {
	width: 62px;
	height: 26px;
	border-radius: 50% 50% 44% 44% / 90% 90% 40% 40%;
	background: linear-gradient(180deg, #f2cf74, #d9ad4c);
	box-shadow: 0 0 0 2px #3a2f3f;
	z-index: 2;
}
.fk-hair {
	position: relative;
	margin-top: -8px;
	width: 76px;
	height: 62px;
	border-radius: 48% 48% 34% 34%;
	background: linear-gradient(180deg, #4a3f57, #322a3d);
	box-shadow: 0 0 0 2px #241e2c;
	overflow: hidden;
}
.fk-hair::before,
.fk-hair::after {
	content: "";
	position: absolute;
	bottom: 0;
	width: 9px;
	height: 34px;
	border-radius: 5px;
	background: #6fc3c6;
	opacity: 0.85;
}
.fk-hair::before { left: 6px; }
.fk-hair::after { right: 6px; }
.fk-face {
	position: absolute;
	left: 50%;
	top: 30px;
	translate: -50% 0;
	display: flex;
	align-items: center;
	justify-content: center;
	width: 52px;
	height: 34px;
	border-radius: 42%;
	background: #fdf2e6;
}
.fk-face::before,
.fk-face::after {
	content: "";
	position: absolute;
	top: 14px;
	width: 13px;
	height: 4px;
	border-radius: 3px;
	background: #3c3048;
}
.fk-face::before { left: 10px; }
.fk-face::after { right: 10px; }
.fk-flower {
	position: absolute;
	left: 4px;
	top: -4px;
	width: 13px;
	height: 13px;
	border-radius: 50%;
	background: #f2823f;
	box-shadow: 0 0 0 3px rgba(242, 130, 63, 0.35);
}
.fk-body {
	position: relative;
	margin-top: -6px;
	width: 62px;
	height: 42px;
	border-radius: 12px 12px 8px 8px;
	background: linear-gradient(180deg, #4d4159, #362d42);
	box-shadow: 0 0 0 2px #241e2c;
}
.fk-apron {
	position: absolute;
	left: 50%;
	top: 6px;
	translate: -50% 0;
	width: 44px;
	height: 34px;
	border-radius: 8px 8px 6px 6px;
	background: #fbf5ef;
	box-shadow: 0 0 0 2px rgba(60, 48, 72, 0.35);
}
.fk-bow {
	position: absolute;
	left: 50%;
	top: 1px;
	translate: -50% 0;
	width: 26px;
	height: 12px;
	background: #ef7a45;
	clip-path: polygon(0 0, 50% 40%, 100% 0, 78% 100%, 50% 62%, 22% 100%);
}
.hina-member .pips {
	position: absolute;
	top: -26px;
	left: 50%;
	translate: -50% 0;
	display: flex;
	gap: 3px;
	opacity: 0;
	transition: opacity 0.12s;
}
.hina-spot.is-live .hina-member .pips { opacity: 1; }
.pips i {
	width: 6px;
	height: 6px;
	border-radius: 50%;
	background: #ffd36b;
	box-shadow: 0 0 6px #ffb347;
}
.pips i.is-spent { background: rgba(255, 255, 255, 0.22); box-shadow: none; }

/* --- 飘字 / 火花 --- */
.hina-float {
	position: absolute;
	translate: -50% -50%;
	pointer-events: none;
	font-weight: 700;
	font-size: 17px;
	letter-spacing: 0.06em;
	color: #ffd36b;
	text-shadow: 0 2px 0 rgba(60, 20, 30, 0.55), 0 0 12px rgba(255, 160, 60, 0.65);
	animation: hina-float-up 0.72s ease-out forwards;
}
@keyframes hina-float-up {
	0% { opacity: 0; transform: translateY(6px) scale(0.9) }
	18% { opacity: 1; transform: translateY(-2px) scale(1.06) }
	100% { opacity: 0; transform: translateY(-34px) scale(1) }
}
.hina-float.is-bad { color: #ff7b8d; text-shadow: 0 2px 0 rgba(60, 10, 20, 0.6), 0 0 12px rgba(255, 60, 80, 0.6); }
.hina-spark {
	position: absolute;
	width: 26px; height: 26px;
	translate: -50% -50%;
	border-radius: 50%;
	background: radial-gradient(circle, #fff 0%, #ffd36b 40%, transparent 70%);
	pointer-events: none;
	animation: hina-spark 0.34s ease-out forwards;
}
@keyframes hina-spark {
	0% { opacity: 0.95; scale: 0.4 }
	100% { opacity: 0; scale: 2.1 }
}
/* --- FEVER 侧栏 --- */
.hina-game-fever {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 8px;
	padding: 14px 8px 18px;
	background: linear-gradient(180deg, rgba(24, 16, 36, 0.42), rgba(24, 16, 36, 0.1));
	border-left: 1px solid rgba(255, 255, 255, 0.1);
}
.hina-fever-track {
	position: relative;
	flex: 1;
	width: 12px;
	border-radius: 8px;
	background: rgba(12, 8, 20, 0.55);
	box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.14) inset;
	overflow: hidden;
}
.hina-fever-fill {
	position: absolute;
	left: 0; right: 0; bottom: 0;
	height: 0%;
	background: linear-gradient(180deg, #ffd36b, #f2731f);
	box-shadow: 0 0 14px rgba(255, 140, 60, 0.75);
	transition: height 0.18s ease-out;
}
.hina-game-fever.is-ready .hina-fever-track { box-shadow: 0 0 0 1px #ffd36b inset, 0 0 16px rgba(255, 200, 90, 0.6); }
.hina-fever-btn {
	width: 40px;
	padding: 6px 0;
	border-radius: 10px;
	border: 1px solid rgba(255, 255, 255, 0.22);
	background: rgba(20, 14, 30, 0.6);
	color: rgba(255, 255, 255, 0.45);
	font-size: 9px;
	letter-spacing: 0.1em;
	cursor: default;
	writing-mode: vertical-rl;
}
.hina-game-fever.is-ready .hina-fever-btn {
	color: #2a1400;
	background: linear-gradient(180deg, #ffe08a, #f79b2d);
	border-color: #ffe9b0;
	cursor: pointer;
	animation: hina-fever-pulse 1.1s ease-in-out infinite;
}
@keyframes hina-fever-pulse {
	0%, 100% { box-shadow: 0 0 0 rgba(255, 200, 90, 0.5) }
	50% { box-shadow: 0 0 18px rgba(255, 200, 90, 0.85) }
}
/* --- 底栏 --- */
.hina-game-foot {
	display: flex;
	align-items: center;
	gap: 14px;
	padding: 10px 18px 14px;
	min-height: 52px;
	background: linear-gradient(180deg, rgba(20, 14, 30, 0.12), rgba(20, 14, 30, 0.4));
	border-top: 1px solid rgba(255, 255, 255, 0.1);
	font-size: 12px;
	line-height: 1.5;
	opacity: 0.92;
}
.hina-game-foot b { color: #ffd36b; font-weight: 600; }
.hina-game-start {
	margin-left: auto;
	padding: 8px 22px;
	border-radius: 999px;
	border: 1px solid rgba(255, 255, 255, 0.34);
	background: linear-gradient(180deg, #f0e6ff, #cbb6ea);
	color: #2b1a3f;
	font-weight: 600;
	letter-spacing: 0.08em;
	cursor: pointer;
	box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
}
.hina-game-start:hover { filter: brightness(1.06); }
.hina-game-foot .hina-game-hint { max-width: 62%; }
/* --- 结果 --- */
.hina-game-result {
	position: absolute;
	inset: 0;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 10px;
	background: rgba(14, 9, 22, 0.82);
	backdrop-filter: blur(4px);
	-webkit-backdrop-filter: blur(4px);
	text-align: center;
	padding: 24px;
}
.hina-game-result[hidden] { display: none; }
.hina-game-result h3 { margin: 0; font-size: 22px; letter-spacing: 0.14em; }
.hina-game-result .big { font-size: 40px; font-weight: 700; color: #ffd36b; font-variant-numeric: tabular-nums; }
.hina-game-result .sub { font-size: 12px; opacity: 0.7; letter-spacing: 0.1em; }
.hina-game-result .row { display: flex; gap: 10px; margin-top: 6px; }
.hina-game-result button {
	padding: 8px 20px;
	border-radius: 999px;
	border: 1px solid rgba(255, 255, 255, 0.28);
	background: rgba(40, 28, 58, 0.9);
	color: inherit;
	cursor: pointer;
}
.hina-game-result button.is-primary { background: linear-gradient(180deg, #f0e6ff, #cbb6ea); color: #2b1a3f; font-weight: 600; }
.hina-game.is-fever .hina-game-field { filter: saturate(1.18) brightness(1.06); }
.hina-game.is-fever .hina-game-panel { box-shadow: 0 30px 90px rgba(255, 120, 40, 0.35), 0 0 0 1px rgba(255, 200, 120, 0.4) inset; }
.hina-game.is-shake .hina-game-panel { animation: hina-game-shake 0.3s ease-out; }
@keyframes hina-game-shake {
	0%, 100% { translate: 0 0 }
	25% { translate: -7px 2px }
	50% { translate: 6px -2px }
	75% { translate: -3px 1px }
}
`;

const GAME_MARKUP = `
<div class="hina-game-mask" hidden></div>
<div class="hina-game" hidden>
	<div class="hina-game-panel">
		<div class="hina-game-head">
			<div class="hina-game-title"><b>宴会前的热身运动</b><span>GEHENNA BANQUET · WARM-UP</span></div>
			<div class="hina-game-score">
				<div class="hina-game-stat"><em>SCORE</em><b data-score>0</b></div>
				<div class="hina-game-stat"><em>COMBO</em><b data-combo>0</b></div>
				<div class="hina-game-stat"><em>TIME</em><b data-time>60</b></div>
			</div>
			<button type="button" class="hina-game-close" data-close aria-label="关闭">✕</button>
		</div>
		<div class="hina-game-body">
			<div class="hina-game-field" data-field></div>
			<div class="hina-game-fever" data-fever>
				<div class="hina-fever-track"><div class="hina-fever-fill" data-fever-fill></div></div>
				<button type="button" class="hina-fever-btn" data-fever-btn>FEVER</button>
			</div>
		</div>
		<div class="hina-game-foot">
			<span class="hina-game-hint" data-hint>点开始，帮日奈把捣乱的成员请出场。风香是来帮忙的，别打她。</span>
			<button type="button" class="hina-game-start" data-start>开始</button>
		</div>
		<div class="hina-game-result" hidden data-result>
			<div class="sub" data-result-tag>RESULT</div>
			<h3 data-result-title>热身结束</h3>
			<div class="big" data-result-score>0</div>
			<div class="sub" data-result-sub>最高连击 0</div>
			<div class="row">
				<button type="button" class="is-primary" data-again>再来一局</button>
				<button type="button" data-exit>关掉</button>
			</div>
		</div>
	</div>
</div>
`;

function installHinaGame(options) {
	const hosts = []
	let root = null
	let mask = null
	let field = null
	let feverBox = null
	let feverFill = null
	let scoreEl = null
	let comboEl = null
	let timeEl = null
	let hintEl = null
	let resultEl = null
	let resultScore = null
	let resultSub = null
	let resultTitle = null

	let spots = []
	let raf = 0
	let tickTimer = 0
	let spawnTimer = 0
	let running = false
	let ended = false
	let bgm = null
	const hitPool = []
	let hitCursor = 0
	let score = 0
	let combo = 0
	let best = 0
	let feverLeft = 0
	let spawnGap = 720
	let slotState = []

	const GAME_SECONDS = 60
	const FEVER_COST = 30
	const FEVER_SECONDS = 8

	const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

	/* --- 音效 --- */
	const musicAllowed = () => {
		try {
			return window.localStorage.getItem('dsh-hina-theme:bgm') !== 'off'
		} catch (error) {
			return true
		}
	}

	function playHitSound() {
		const source = typeof SFX !== 'undefined' ? SFX.hit : null
		if (!source) return
		if (!hitPool.length) {
			for (let i = 0; i < 4; i += 1) {
				const audio = new Audio(source)
				audio.preload = 'auto'
				audio.volume = 0.45
				hitPool.push(audio)
			}
		}
		const audio = hitPool[hitCursor % hitPool.length]
		hitCursor += 1
		try {
			audio.currentTime = 0
			void audio.play()
		} catch (error) {
			/* 被浏览器拦截时静默 */
		}
	}

	function startMusic() {
		const source = typeof SFX !== 'undefined' ? SFX.gameBgm : null
		if (!source || !musicAllowed()) return
		if (bgm) {
			if (bgm.paused) void bgm.play().catch(() => {})
			return
		}
		bgm = new Audio(source)
		bgm.loop = true
		bgm.volume = 0
		void bgm.play().catch(() => {})
		const step = 0.05
		const timer = window.setInterval(() => {
			if (!bgm || bgm.volume >= 0.4) {
				window.clearInterval(timer)
				return
			}
			bgm.volume = Math.min(0.4, bgm.volume + step)
		}, 90)
	}

	function stopMusic() {
		if (!bgm) return
		const audio = bgm
		bgm = null
		const timer = window.setInterval(() => {
			if (audio.volume <= 0.05) {
				window.clearInterval(timer)
				audio.pause()
				return
			}
			audio.volume = Math.max(0, audio.volume - 0.05)
		}, 60)
	}

	function addStyle() {
		const style = document.createElement('style')
		style.setAttribute('data-dsh-hina-theme', 'game')
		style.textContent = GAME_CSS
		document.head.appendChild(style)
		return style
	}

	function buildField() {
		field.textContent = ''
		spots = []
		slotState = []
		for (let i = 0; i < 9; i += 1) {
			const slot = document.createElement('div')
			slot.className = 'hina-slot'
			const spot = document.createElement('div')
			spot.className = 'hina-spot'
			spot.innerHTML = '<div class="hina-cover"></div><div class="member"></div>'
			slot.appendChild(spot)
			field.appendChild(slot)
			spots.push(spot)
			slotState.push(null)
			spot.addEventListener('pointerdown', (event) => {
				event.preventDefault()
				event.stopPropagation()
				hit(i, event)
			})
		}
	}

	const MEMBER_ART = {
	normal:
		'<div class="fh"><div class="fh-helmet"><i class="fh-stripe"></i><i class="fh-skull"></i><i class="fh-visor"></i></div>' +
		'<div class="fh-body"><i class="fh-collar"></i><i class="fh-hand is-l"></i><i class="fh-hand is-r"></i></div></div>',
	heavy:
		'<div class="fr"><i class="fr-halo"></i><div class="fr-hood"><i class="fr-face"></i></div>' +
		'<div class="fr-body"><i class="fr-trim is-l"></i><i class="fr-trim is-r"></i><i class="fr-fist is-l"></i><i class="fr-fist is-r"></i></div>' +
		'<div class="pips"><i></i><i></i><i></i></div></div>',
	friend:
		'<div class="fk"><div class="fk-hat"></div><div class="fk-hair"></div>' +
		'<div class="fk-face"><i class="fk-flower"></i></div><div class="fk-body"><i class="fk-bow"></i><i class="fk-apron"></i></div></div>' +
		'<div class="tag">\u98ce\u9999</div>',
}

function spawn() {
		if (!running) return
		const free = []
		for (let i = 0; i < 9; i += 1) if (!slotState[i]) free.push(i)
		if (!free.length) return
		const i = free[Math.floor(Math.random() * free.length)]
		const roll = Math.random()
		const forced = typeof window !== 'undefined' ? window.__hinaForceSpawn : ''
		const kind = forced === 'normal' || forced === 'heavy' || forced === 'friend'
			? forced
			: roll < 0.72 ? 'normal' : roll < 0.92 ? 'heavy' : 'friend'
		const hp = kind === 'heavy' ? 3 : 1
		const live = 1400 - (feverLeft > 0 ? 420 : 0) + Math.random() * 320
		const member = spots[i].querySelector('.member')
		member.className = 'member hina-member' + (kind === 'heavy' ? ' is-heavy' : '') + (kind === 'friend' ? ' is-friend' : '')
		member.innerHTML = MEMBER_ART[kind]
		slotState[i] = { kind, hp, hpMax: hp, until: now() + live }
		spots[i].classList.add('is-live')
		spots[i].classList.remove('is-hit')
	}

	function despawn(i) {
		const spot = spots[i]
		if (!spot) return
		spot.classList.remove('is-live', 'is-hit')
		slotState[i] = null
	}

	function floatText(host, text, bad) {
		const node = document.createElement('span')
		node.className = 'hina-float' + (bad ? ' is-bad' : '')
		node.textContent = text
		host.appendChild(node)
		setTimeout(() => node.remove(), 760)
	}

	function spark(host) {
		const node = document.createElement('span')
		node.className = 'hina-spark'
		host.appendChild(node)
		setTimeout(() => node.remove(), 360)
	}

	function hit(i, event) {
		if (!running || ended) return
		const state = slotState[i]
		if (!state) return
		const spot = spots[i]
		const rect = spot.getBoundingClientRect()
		const cx = event && event.clientX ? event.clientX - rect.left : rect.width / 2
		const cy = event && event.clientY ? event.clientY - rect.top : rect.height / 2
		const layer = document.createElement('div')
		layer.style.cssText = 'position:absolute;inset:0;pointer-events:none'
		spot.appendChild(layer)

		if (state.kind === 'friend') {
			score = Math.max(0, score - 60)
			combo = 0
			floatText(layer, '打错了 -60', true)
			despawn(i)
			flash(true)
			render()
			return
		}

		state.hp -= 1
		playHitSound()
		spark(layer)
		spot.classList.add('is-hit')
		setTimeout(() => spot.classList.remove('is-hit'), 230)
		if (state.kind === 'heavy') {
			const pips = spot.querySelectorAll('.pips i')
			pips.forEach((pip, index) => {
				if (index < state.hpMax - state.hp) pip.classList.add('is-spent')
			})
		}
		if (state.hp > 0) {
			combo += 1
			score += feverLeft > 0 ? 20 : 10
			render()
			return
		}

		combo += 1
		best = Math.max(best, combo)
		const gain = (state.kind === 'heavy' ? 300 : 120) + Math.min(combo, 12) * 10
		score += gain * (feverLeft > 0 ? 2 : 1)
		floatText(layer, 'HITS ' + combo)
		despawn(i)
		render()
	}

	function flash(bad) {
		if (!root) return
		root.classList.toggle('is-shake', true)
		setTimeout(() => root.classList.remove('is-shake'), 320)
		if (bad) {
			hintEl.textContent = '那是风香。……看清楚再动手。'
			setTimeout(() => {
				if (hintEl) hintEl.textContent = DEFAULT_HINT
			}, 1800)
		}
	}

	function render() {
		scoreEl.textContent = String(score)
		comboEl.textContent = String(combo)
		const pct = feverLeft > 0 ? Math.max(0, (feverLeft / FEVER_SECONDS) * 100) : Math.min(100, (combo / FEVER_COST) * 100)
		feverFill.style.height = pct.toFixed(1) + '%'
		const ready = feverLeft <= 0 && combo >= FEVER_COST && running
		feverBox.classList.toggle('is-ready', ready)
	}

	function startFever() {
		if (!running || feverLeft > 0 || combo < FEVER_COST) return
		feverLeft = FEVER_SECONDS
		root.classList.add('is-fever')
		combo = 0
		spawnGap = 380
		hintEl.textContent = '开演吧，伊施波设！——狂热阶段，双倍分数。'
		render()
	}

	function tick() {
		if (!running) return
		const t = now()
		if (feverLeft > 0) {
			feverLeft = Math.max(0, feverLeft - 0.1)
			if (feverLeft === 0) {
				root.classList.remove('is-fever')
				spawnGap = 720
				hintEl.textContent = DEFAULT_HINT
			}
		}
		for (let i = 0; i < 9; i += 1) {
			const state = slotState[i]
			if (state && t >= state.until) despawn(i)
		}
		render()
		if (ended) return
		tickTimer = setTimeout(tick, 100)
	}

	function countdown() {
		if (!running || ended) return
		const left = Math.max(0, Math.round((state_end_at - now()) / 1000))
		timeEl.textContent = String(left)
		if (left <= 0) {
			finish()
			return
		}
		setTimeout(countdown, 200)
	}

	let state_end_at = 0

	function startGame() {
		ended = false
		closeResult()
		score = 0
		combo = 0
		best = 0
		feverLeft = 0
		spawnGap = 720
		root.classList.remove('is-fever')
		field.querySelectorAll('.hina-float, .hina-spark').forEach((n) => n.remove())
		for (let i = 0; i < 9; i += 1) despawn(i)
		running = true
		startMusic()
		state_end_at = now() + GAME_SECONDS * 1000
		timeEl.textContent = String(GAME_SECONDS)
		hintEl.textContent = DEFAULT_HINT
		render()
		clearTimeout(tickTimer)
		tick()
		countdown()
		clearTimeout(spawnTimer)
		const loop = () => {
			if (!running || ended) return
			spawn()
			spawnTimer = setTimeout(loop, spawnGap * (0.72 + Math.random() * 0.6))
		}
		loop()
	}

	function finish() {
		ended = true
		running = false
		stopMusic()
		clearTimeout(tickTimer)
		clearTimeout(spawnTimer)
		for (let i = 0; i < 9; i += 1) despawn(i)
		const rank = score >= 9000 ? 'A' : score >= 6000 ? 'B' : score >= 3000 ? 'C' : 'D'

		if (options && typeof options.onFinish === 'function') {
			try {
				options.onFinish({ score, rank, best })
			} catch (error) {
				/* ignore a broken listener */
			}
		}
		resultTitle.textContent = rank === 'A' ? '风纪委员长，提前收工。' : '热身结束'
		resultScore.textContent = String(score)
		resultSub.textContent = '最高连击 ' + best + ' · 评级 ' + rank
		resultEl.hidden = false
		timeEl.textContent = '0'
	}

	function closeResult() {
		resultEl.hidden = true
	}

	const DEFAULT_HINT = '点开始，帮日奈把捣乱的成员请出场。风香是来帮忙的，别打她。'

	function open() {
		if (root) {
			root.hidden = false
			return
		}
		const style = addStyle()
		const wrap = document.createElement('div')
		wrap.innerHTML = GAME_MARKUP
		root = wrap.querySelector('.hina-game')
		mask = wrap.querySelector('.hina-game-mask')
		document.body.appendChild(root)
		hosts.push(style)

		field = root.querySelector('[data-field]')
		feverBox = root.querySelector('[data-fever]')
		feverFill = root.querySelector('[data-fever-fill]')
		scoreEl = root.querySelector('[data-score]')
		comboEl = root.querySelector('[data-combo]')
		timeEl = root.querySelector('[data-time]')
		hintEl = root.querySelector('[data-hint]')
		resultEl = root.querySelector('[data-result]')
		resultScore = root.querySelector('[data-result-score]')
		resultSub = root.querySelector('[data-result-sub]')
		resultTitle = root.querySelector('[data-result-title]')

		buildField()
		root.hidden = false
		root.addEventListener('keydown', (event) => {
			if (event.key === 'Escape') close()
		})
		root.querySelector('[data-close]').addEventListener('click', close)
		root.querySelector('[data-start]').addEventListener('click', startGame)
		root.querySelector('[data-fever-btn]').addEventListener('click', startFever)
		root.querySelector('[data-again]').addEventListener('click', startGame)
		root.querySelector('[data-exit]').addEventListener('click', close)
		root.setAttribute('tabindex', '-1')
		root.focus()
		root.addEventListener('pointerdown', (event) => {
			// 点面板外关掉，点面板内不关
			if (event.target === root) close()
		})
	}

	function close() {
		if (!root) return
		stopMusic()
		running = false
		ended = true
		clearTimeout(tickTimer)
		clearTimeout(spawnTimer)
		raf = 0
		root.remove()
		root = null
		field = null
		spots = []
		slotState = []
	}

	function dispose() {
		close()
		hosts.splice(0).forEach((node) => node.remove())
	}

	return { open, close, dispose, get isOpen() { return Boolean(root) } }
}

function installPet(ctx) {
		if (typeof document === 'undefined' || typeof window === 'undefined') return undefined
		if (document.querySelector('.hina-pet')) return undefined

		const POS_KEY = 'dsh-hina-pet:pos'
		const HIDE_KEY = 'dsh-hina-pet:hidden'
		const SLEEP_KEY = 'dsh-hina-pet:sleep'

		const style = document.createElement('style')
		style.dataset.dshHinaPet = 'style'
		style.textContent = STYLE + AFFINITY_CSS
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
	const menuGame = document.createElement('button')
	menuGame.type = 'button'
	menuGame.textContent = '小游戏'
		const menuChat = document.createElement('button')
		menuChat.type = 'button'
		menuChat.textContent = '对话'
		const menuTalk = document.createElement('button')
		menuTalk.type = 'button'
		menuTalk.textContent = '说句话'
		const menuBgm = document.createElement('button')
		menuBgm.type = 'button'
		menuBgm.textContent = '打开音乐'
		const menuNext = document.createElement('button')
		menuNext.type = 'button'
		menuNext.textContent = '切歌'
		const menuRest = document.createElement('button')
		menuRest.type = 'button'
		menuRest.textContent = '休息'
		const menuHide = document.createElement('button')
		menuHide.type = 'button'
		menuHide.textContent = '隐藏'
		const affRow = document.createElement('div')
		affRow.className = 'hina-pet-aff'
		affRow.innerHTML =
			'<span>好感</span><i><b data-aff-fill></b></i><em data-aff-num>60</em>'
		menu.append(affRow, menuGame, menuChat, menuTalk, menuBgm, menuNext, menuRest, menuHide)

		stage.append(canvas, bubble, zzz, menu)
		root.appendChild(stage)

		const affBadge = document.createElement('div')
		affBadge.className = 'hina-pet-aff-badge'
		affBadge.dataset.level = 'mid'
		affBadge.title = '与日奈的好感度'
		affBadge.textContent = '60'
		root.appendChild(affBadge)
		document.body.appendChild(root)

		const restore = document.createElement('button')
		restore.type = 'button'
		restore.className = 'hina-pet-restore'
		restore.title = '叫回日奈'
		restore.textContent = '唤'
		document.body.appendChild(restore)

		/* ---------------------------------------------------------------- clips */

		const context = canvas.getContext('2d', { willReadFrequently: true })
		const makeVideo = (source, loop) => {
			const node = document.createElement('video')
			node.src = source
			node.muted = true
			node.loop = loop
			node.playsInline = true
			node.preload = 'auto'
			node.setAttribute('aria-hidden', 'true')
			node.style.cssText =
				'position:absolute;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none'
			stage.appendChild(node)
			return node
		}
		const video = makeVideo(CLIP_IDLE, true)
		const grabVideo = makeVideo(CLIP_PICKUP, false)
		const restVideo = makeVideo(CLIP_REST, false)
		let active = video

		let frameHandle = 0
		let frameTimer = 0
		let running = false

		const drawFrame = () => {
			const node = active
			if (!context || node.readyState < 2) return
			context.clearRect(0, 0, STAGE_W, STAGE_H)
			/* Fit by height so the idle loop and the pickup clip keep the same
			   character scale; anything wider than the stage is clipped, which only
			   trims the rifle the pickup pose holds behind her. */
			const ratio = STAGE_H / node.videoHeight
			const w = node.videoWidth * ratio
			const h = STAGE_H
			context.drawImage(node, (STAGE_W - w) / 2, 0, w, h)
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
			if (typeof active.requestVideoFrameCallback === 'function') {
				frameHandle = active.requestVideoFrameCallback(pump)
			} else {
				frameTimer = window.setTimeout(pump, 66)
			}
		}

		const stopFrames = () => {
			if (frameHandle && typeof active.cancelVideoFrameCallback === 'function') {
				active.cancelVideoFrameCallback(frameHandle)
			}
			frameHandle = 0
			window.clearTimeout(frameTimer)
			frameTimer = 0
		}

		const switchClip = (next) => {
			if (next === active) return
			active.pause()
			stopFrames()
			active = next
			if (running) schedule()
			drawFrame()
		}

		const playActive = () => {
			const started = active.play()
			if (started && typeof started.catch === 'function') started.catch(() => {})
		}

		const start = () => {
			if (running) return
			running = true
			root.classList.remove('is-booting')
			playActive()
			schedule()
		}

		const freeze = () => {
			running = false
			stopFrames()
			for (const node of [video, grabVideo, restVideo]) node.pause()
		}

		/* Tired reaction: plays once when she is told to rest, then freezes on the
		   idle loop so the zzz overlay has a still frame to sit on. */
		const startRest = () => {
			if (hidden) return
			window.clearTimeout(grabTimer)
			root.classList.remove('is-grabbed')
			root.classList.add('is-resting')
			try {
				restVideo.currentTime = 0
			} catch {
				/* not seekable yet */
			}
			running = true
			root.classList.remove('is-booting')
			restVideo.play().catch(() => {})
			switchClip(restVideo)
			schedule()
		}

		const endRest = () => {
			if (active !== restVideo) return
			root.classList.remove('is-resting')
			restVideo.pause()
			switchClip(video)
			freeze()
		}

		restVideo.addEventListener('ended', endRest)

		/* Picked up: she switches to the "held" clip and starts over from frame 0. */
		const startGrab = () => {
			if (sleeping || hidden) return
			window.clearTimeout(grabTimer)
			try {
				grabVideo.currentTime = 0
			} catch {
				/* not seekable yet */
			}
			grabVideo.play().catch(() => {})
			switchClip(grabVideo)
			root.classList.add('is-grabbed')
		}

		const endGrab = () => {
			if (active !== grabVideo) return
			grabVideo.pause()
			switchClip(video)
			root.classList.remove('is-grabbed')
			if (running && video.paused) video.play().catch(() => {})
		}
		let grabTimer = 0

		video.addEventListener('loadeddata', () => {
			drawFrame()
			start()
		})
		grabVideo.addEventListener('loadeddata', () => {
			if (active === grabVideo) drawFrame()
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
			window.clearInterval(affinityTimer)
			bubbleTimer = window.setTimeout(() => bubble.classList.remove('is-open'), 4200)
			if (clip) playVoice(clip, 0.55)
		}

		const pick = (list) => list[Math.floor(Math.random() * list.length)]

		/* ------------------------------------------------------------- affinity */

		const AFF_KEY = 'dsh-hina-pet:affinity'
		const AFF_START = 60
		const AFF_MAX = 100
		const AFF_STEP_MS = 2 * 60 * 60 * 1000
		const clampAff = (value) => Math.max(0, Math.min(AFF_MAX, Math.round(value)))

		const readAffinity = () => {
			const stored = readStore(AFF_KEY, null)
			if (!stored || typeof stored.value !== 'number') {
				return { value: AFF_START, at: Date.now(), decayed: 0 }
			}
			return {
				value: clampAff(stored.value),
				at: Number(stored.at) || Date.now(),
				decayed: Number(stored.decayed) || 0,
			}
		}

		let affinity = readAffinity()

		const saveAffinity = () => {
			writeStore(AFF_KEY, { value: affinity.value, at: affinity.at, decayed: affinity.decayed })
		}

		const paintAffinity = () => {
			const level = affinity.value >= 80 ? 'high' : affinity.value >= 40 ? 'mid' : 'low'
			affBadge.textContent = String(affinity.value)
			affBadge.dataset.level = level
			const fill = affRow.querySelector('[data-aff-fill]')
			const num = affRow.querySelector('[data-aff-num]')
			if (fill) fill.style.width = `${affinity.value}%`
			if (num) num.textContent = String(affinity.value)
		}

		const popAffinity = () => {
			affBadge.classList.remove('is-pop')
			void affBadge.offsetWidth
			affBadge.classList.add('is-pop')
		}

		const bumpAffinity = (delta) => {
			const before = affinity.value
			affinity.value = clampAff(before + delta)
			affinity.at = Date.now()
			affinity.decayed = 0
			saveAffinity()
			paintAffinity()
			if (affinity.value !== before) popAffinity()
			return affinity.value - before
		}

		const lastBump = { poke: 0, drag: 0 }
		const bumpThrottled = (kind, delta, windowMs) => {
			if (Date.now() - lastBump[kind] < windowMs) return 0
			lastBump[kind] = Date.now()
			return bumpAffinity(delta)
		}

		const tickAffinity = () => {
			const idle = Date.now() - affinity.at
			const steps = Math.floor(idle / AFF_STEP_MS)
			const pending = steps - affinity.decayed
			if (pending <= 0) return
			affinity.decayed = steps
			const before = affinity.value
			affinity.value = clampAff(before - pending)
			saveAffinity()
			paintAffinity()
			if (affinity.value === before) return
			popAffinity()
			if (before >= 40 && affinity.value < 40) say('\u2026\u2026\u8001\u5e08\u6700\u8fd1\u90fd\u6ca1\u600e\u4e48\u7406\u6211\u3002', 'tired')
			else if (before >= 20 && affinity.value < 20) say('\u2026\u2026\u7b97\u4e86\u3002', 'tired')
		}

		paintAffinity()
		tickAffinity()
		const affinityTimer = window.setInterval(tickAffinity, 300000)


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

		const bgmTrackCount = () => {
			const bridge = bgmBridge()
			return bridge && typeof bridge.tracks === 'number' ? bridge.tracks : 1
		}
		const bgmNext = () => {
			const bridge = bgmBridge()
			if (bridge && typeof bridge.next === 'function') {
				bridge.next()
				return true
			}
			window.dispatchEvent(new CustomEvent('dsh-hina-bgm-track', { detail: { delta: 1 } }))
			return false
		}
		const bgmLabel = () => (bgmEnabled() ? '关掉音乐' : '打开音乐')

		/* ---------------------------------------------------------------- state */

		let sleeping = readStore(SLEEP_KEY, false)
		const applySleep = (animate = false) => {
			root.classList.toggle('is-sleeping', sleeping)
			menuRest.textContent = sleeping ? '起床' : '休息'
			if (sleeping) {
				if (animate) startRest()
				else freeze()
				return
			}
			root.classList.remove('is-resting')
			restVideo.pause()
			if (active === restVideo) switchClip(video)
			if (!hidden) start()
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
			if (!moved) startGrab()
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
				endGrab()
				const rect = root.getBoundingClientRect()
				writeStore(POS_KEY, { left: Math.round(rect.left), top: Math.round(rect.top) })
				bumpThrottled('drag', 1, 180000)
				return
			}
			if (spent < 320) {
				if (sleeping) {
					say(pick(SLEEP_LINES), 'tired')
					bumpThrottled('poke', 1, 45000)
					return
				}
				say(pick(LINES), Math.random() < 0.4 ? 'happy' : 'talk')
				bumpThrottled('poke', 1, 45000)
				root.classList.add('is-hop')
				window.setTimeout(() => root.classList.remove('is-hop'), 620)
			}
		}

		const onDoubleClick = (event) => {
			event.preventDefault()
			sleeping = !sleeping
			writeStore(SLEEP_KEY, sleeping)
			applySleep(true)
			say(sleeping ? pick(SLEEP_LINES) : pick(WAKE_LINES), sleeping ? 'tired' : 'talk')
		}

		const onContextMenu = (event) => {
			event.preventDefault()
			menuTalk.textContent = '说句话'
			menuBgm.textContent = bgmLabel()
			menuNext.hidden = bgmTrackCount() < 2
			menuRest.textContent = sleeping ? '起床' : '休息'
			menu.classList.add('is-open')
		}

		const closeMenu = (event) => {
			if (event && menu.contains(event.target)) return
			menu.classList.remove('is-open')
		}

		const HINA_PRESET = 'hina'
		const openHinaChat = async () => {
			const ui = ctx && (ctx.uiWorkspace || ctx.workspace)
			if (ui && typeof ui.startSession === 'function') {
				try {
					await ui.startSession({ agentPreset: HINA_PRESET })
					return 'opened'
				} catch (error) {
					/* fall through to the Remote call */
				}
			}
			const remote = ctx && ctx.remote && ctx.remote.session
			if (remote && typeof remote.create === 'function') {
				try {
					const created = await remote.create({ agentPreset: HINA_PRESET })
					if (created) return 'created'
				} catch (error) {
					/* fall through to the manual hint */
				}
			}
			return 'manual'
		}

		const game = installHinaGame({
			onFinish: ({ rank }) => {
				const bonus = rank === 'A' ? 8 : rank === 'B' ? 6 : rank === 'C' ? 4 : 2
				if (bumpAffinity(bonus) > 0 && rank === 'A') say('……还行。', 'happy')
			},
		})
		menuGame.addEventListener('click', () => {
			menu.classList.remove('is-open')
			game.open()
		})
		menuChat.addEventListener('click', () => {
			menu.classList.remove('is-open')
			say('\u2026\u2026\u7b49\u6211\u4e00\u4e0b\u3002', 'talk')
			void openHinaChat().then((mode) => {
				if (mode === 'opened') {
					bumpAffinity(6)
					say('\u8fdb\u6765\u4e86\uff0c\u8001\u5e08\u3002\u6709\u8bdd\u5c31\u8bf4\u3002', 'talk')
				} else if (mode === 'created') {
					bumpAffinity(6)
					say('\u623f\u95f4\u5f00\u597d\u4e86\uff0c\u5728\u5de6\u8fb9\u5217\u8868\u6700\u4e0a\u9762\u3002', 'talk')
				}
				else say('\u5728 \u8bbe\u7f6e \u2192 Agent \u9884\u8bbe \u91cc\u9009\u300c\u7a7a\u5d0e\u65e5\u5948\u300d\uff0c\u518d\u5f00\u65b0\u4f1a\u8bdd\u5c31\u884c\u3002', 'tired')
			})
		})
		menuTalk.addEventListener('click', () => {
			menu.classList.remove('is-open')
			bumpAffinity(2)
			say(pick(sleeping ? SLEEP_LINES : LINES), sleeping ? 'tired' : 'talk')
		})
		menuBgm.addEventListener('click', () => {
			menu.classList.remove('is-open')
			const next = !bgmEnabled()
			const live = bgmSet(next)
			menuBgm.textContent = bgmLabel()
			if (!live) say(next ? '音乐记下了，重开一次就有声音。' : '音乐关掉了，重开也不会自动放。')
		})
		menuNext.addEventListener('click', () => {
			menu.classList.remove('is-open')
			const live = bgmNext()
			say(live ? '换一首。' : '下次启动换一首。', 'happy')
		})
		menuRest.addEventListener('click', () => {
			menu.classList.remove('is-open')
			bumpAffinity(1)
			sleeping = !sleeping
			writeStore(SLEEP_KEY, sleeping)
			applySleep(true)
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
			game.dispose()
			running = false
			stopFrames()
			window.clearTimeout(bubbleTimer)
			if (player) player.stop(80)
			restVideo.removeEventListener('ended', endRest)
			for (const node of [video, grabVideo, restVideo]) {
				node.pause()
				node.removeAttribute('src')
				node.load()
			}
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

	const AFFINITY_CSS = `
.hina-pet-aff-badge {
	position: absolute;
	left: 50%;
	bottom: 0;
	transform: translateX(-50%);
	z-index: 3;
	pointer-events: none;
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding: 3px 9px;
	border-radius: 999px;
	background: rgba(24, 16, 38, 0.78);
	border: 1px solid rgba(255, 120, 150, 0.32);
	color: #f6e9ff;
	font: 600 11px/1.3 system-ui, "Microsoft YaHei", sans-serif;
	letter-spacing: 0.02em;
	box-shadow: 0 4px 14px rgba(12, 8, 20, 0.45);
}
.hina-pet-aff-badge::before {
	content: "\\2665";
	font-size: 10px;
	color: #ff6b8a;
}
.hina-pet-aff-badge[data-level="high"] { border-color: rgba(255, 120, 150, 0.55); }
.hina-pet-aff-badge[data-level="mid"]::before { color: #ff9db1; }
.hina-pet-aff-badge[data-level="low"]::before { color: #8b7aa3; }
.hina-pet-aff-badge.is-pop { animation: hina-aff-pop 0.42s cubic-bezier(0.3, 1.4, 0.5, 1); }
@keyframes hina-aff-pop {
	0% { transform: translateX(-50%) scale(1); }
	45% { transform: translateX(-50%) scale(1.22); }
	100% { transform: translateX(-50%) scale(1); }
}
.hina-pet-aff {
	display: flex;
	align-items: center;
	gap: 7px;
	padding: 5px 10px 7px;
	color: #d9c9ef;
	font: 500 11px/1 system-ui, "Microsoft YaHei", sans-serif;
}
.hina-pet-aff i {
	flex: 1;
	height: 4px;
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.14);
	overflow: hidden;
}
.hina-pet-aff b {
	display: block;
	height: 100%;
	width: 60%;
	border-radius: inherit;
	background: linear-gradient(90deg, #7d55e8, #ff6b8a);
	transition: width 0.3s ease;
}
.hina-pet-aff em {
	font-style: normal;
	min-width: 18px;
	text-align: right;
	color: #f6e9ff;
}
`

function makeFactory() {
		return (require) => {
			const module = { exports: {} }
			const name = 'hina-pet'
			const inject = []
			function apply(ctx) {
				ctx.effect(() => installPet(ctx), 'dsh-hina-pet: Hina desk pet')
			}
			module.exports = { apply, inject, name }
			return module.exports
		}
	}

	if (typeof window !== 'undefined' && window.__ModuleLoader__ !== undefined) {
		window.__ModuleLoader__.load({ id: SOURCE, factory: makeFactory() })
	}
})()
