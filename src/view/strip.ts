import type { Recording } from "../sorting-system/recorder";

/**
 * The whole run as one band: each pixel column covers a slice of operations and
 * is split by how many of them were compares, swaps and moves between arrays.
 * Click or drag on it to jump to that point.
 */
export class Strip {
	private rec: Recording | null = null;
	private ctx: CanvasRenderingContext2D;
	private cursor = 0;
	private colors = { compare: "#fff", swap: "#08f", move: "#80f", ink: "#fff", rest: "#000" };

	constructor(
		private readonly canvas: HTMLCanvasElement,
		private readonly onSeek?: (op: number, dragging: boolean) => void,
	) {
		this.ctx = canvas.getContext("2d")!;
		new ResizeObserver(() => this.draw(this.cursor)).observe(canvas);
		matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => this.draw(this.cursor));
		if (onSeek) this.listen(onSeek);
	}

	private listen(onSeek: (op: number, dragging: boolean) => void) {
		const canvas = this.canvas;

		const seekAt = (event: PointerEvent, dragging: boolean) => {
			if (!this.rec) return;
			const box = canvas.getBoundingClientRect();
			const fraction = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
			onSeek(Math.round(fraction * this.rec.length), dragging);
		};
		canvas.addEventListener("pointerdown", (event) => {
			canvas.setPointerCapture(event.pointerId);
			seekAt(event, true);
		});
		canvas.addEventListener("pointermove", (event) => {
			if (canvas.hasPointerCapture(event.pointerId)) seekAt(event, true);
		});
		canvas.addEventListener("pointerup", (event) => seekAt(event, false));
		canvas.addEventListener("keydown", (event) => {
			if (!this.rec) return;
			const big = Math.max(1, Math.round(this.rec.length / 20));
			const target = { ArrowLeft: -1, ArrowRight: 1, PageDown: -big, PageUp: big }[event.key];
			if (target !== undefined) {
				event.preventDefault();
				event.stopPropagation();
				onSeek(this.cursor + target, false);
			}
		});
	}

	load(rec: Recording) {
		this.rec = rec;
		if (this.onSeek) this.canvas.setAttribute("aria-valuemax", String(rec.length));
		this.draw(this.onSeek ? 0 : rec.length);
	}

	draw(cursor: number) {
		this.cursor = cursor;
		const rec = this.rec;
		const canvas = this.canvas;
		const dpr = window.devicePixelRatio || 1;
		const width = Math.round(canvas.clientWidth * dpr);
		const height = Math.round(canvas.clientHeight * dpr);
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
		}
		if (this.onSeek) {
			this.canvas.setAttribute("aria-valuenow", String(cursor));
			this.canvas.setAttribute("aria-valuetext", `Step ${cursor} of ${rec?.length ?? 0}`);
		}
		const ctx = this.ctx;
		const style = getComputedStyle(canvas);
		for (const key of Object.keys(this.colors) as (keyof typeof this.colors)[]) {
			this.colors[key] = style.getPropertyValue(`--strip-${key}`).trim() || this.colors[key];
		}
		ctx.clearRect(0, 0, width, height);
		if (!rec || rec.length === 0 || width === 0) return;

		const total = rec.length;
		const playedUntil = (cursor / total) * width;
		for (let x = 0; x < width; x++) {
			const start = Math.floor((x / width) * total);
			const end = Math.max(start + 1, Math.floor(((x + 1) / width) * total));
			const c = rec.compares[end] - rec.compares[start] + rec.reads[end] - rec.reads[start];
			const s = rec.swaps[end] - rec.swaps[start];
			const m = rec.moves[end] - rec.moves[start];
			const sum = c + s + m || 1;
			ctx.globalAlpha = x < playedUntil ? 1 : 0.28;
			let y = 0;
			for (const [count, color] of [[m, this.colors.move], [s, this.colors.swap], [c, this.colors.compare]] as const) {
				const h = (count / sum) * height;
				ctx.fillStyle = color;
				ctx.fillRect(x, y, 1, h + 0.5);
				y += h;
			}
		}
		ctx.globalAlpha = 1;
		if (this.onSeek) {
			ctx.fillStyle = this.colors.ink;
			ctx.fillRect(Math.min(width - 2 * dpr, playedUntil), 0, 2 * dpr, height);
		}
	}
}
