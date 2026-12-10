import { EMPTY, OP_SWAP, type Player, type Recording } from "../sorting-system/recorder";

const LABEL_SPACE = 22;

export type Mark = "compare" | "swap" | "move";

/**
 * Draws every lane of a recording and one bar per item. Bars are positioned with
 * transforms; CSS transitions do the in-between frames, so an item that changes
 * lanes flies there.
 */
export class Stage {
	private bars: HTMLDivElement[] = [];
	private laneEls: HTMLDivElement[] = [];
	private x = new Float64Array(0);
	private y = new Float64Array(0);
	private heights = new Float64Array(0);
	private marked = new Set<number>();
	private rec: Recording | null = null;
	private laneHeight = 0;
	private barWidth = 0;

	constructor(private readonly root: HTMLElement) {
		new ResizeObserver(() => this.layout()).observe(root);
	}

	load(rec: Recording, player: Player, laneLabel: (lane: number) => string) {
		this.rec = rec;
		this.root.replaceChildren();
		this.root.classList.remove("is-done");
		this.root.style.setProperty("--lanes", String(rec.laneCount));
		this.laneEls = Array.from({ length: rec.laneCount }, (_, i) => {
			const lane = document.createElement("div");
			lane.className = "lane";
			const label = document.createElement("span");
			label.className = "lane__label";
			label.textContent = laneLabel(i);
			lane.append(label);
			this.root.append(lane);
			return lane;
		});
		this.bars = rec.values.map((value) => {
			const bar = document.createElement("div");
			bar.className = "bar";
			bar.title = `Value ${value}`;
			this.root.append(bar);
			return bar;
		});
		this.x = new Float64Array(rec.values.length).fill(NaN);
		this.y = new Float64Array(rec.values.length).fill(NaN);
		this.heights = new Float64Array(rec.values.length);
		this.marked.clear();
		this.layout(player);
	}

	private player: Player | null = null;

	layout(player = this.player) {
		const rec = this.rec;
		if (!rec || !player) return;
		this.player = player;
		const width = this.root.clientWidth;
		const height = this.root.clientHeight;
		const n = rec.values.length;
		this.laneHeight = height / rec.laneCount;
		this.barWidth = width / n;
		this.root.style.setProperty("--slot", `${this.barWidth}px`);
		this.laneEls.forEach((lane, i) => {
			lane.style.top = `${i * this.laneHeight}px`;
			lane.style.height = `${this.laneHeight}px`;
		});
		let max = 0;
		for (const v of rec.values) max = Math.max(max, v);
		const usable = this.laneHeight - LABEL_SPACE;
		const gap = this.barWidth >= 5 ? 1 : 0;
		this.bars.forEach((bar, item) => {
			bar.style.width = `${Math.max(1, this.barWidth - gap)}px`;
			this.heights[item] = Math.max(2, ((rec.values[item] + 1) / (max + 1)) * usable);
			bar.style.height = `${this.heights[item]}px`;
		});
		this.x.fill(NaN);
		this.place(player, true);
	}

	/** Moves bars to where the player says they are and sets the highlight marks. */
	render(player: Player, marks: Map<number, Mark>, done: boolean) {
		this.place(player, false);
		for (const item of this.marked) {
			if (!marks.has(item)) this.bars[item].className = "bar";
		}
		for (const [item, mark] of marks) this.bars[item].className = `bar bar--${mark}`;
		this.marked = new Set(marks.keys());
		this.root.classList.toggle("is-done", done);
	}

	private place(player: Player, instant: boolean) {
		const rec = this.rec!;
		if (instant) this.root.classList.add("is-instant");
		const n = rec.values.length;
		for (let lane = 0; lane < player.lanes.length; lane++) {
			const slots = player.lanes[lane];
			const bottom = (lane + 1) * this.laneHeight;
			for (let index = 0; index < n; index++) {
				const item = slots[index];
				if (item === EMPTY) continue;
				const bar = this.bars[item];
				const x = index * this.barWidth;
				const y = bottom - this.heights[item];
				if (x !== this.x[item] || y !== this.y[item]) {
					this.x[item] = x;
					this.y[item] = y;
					bar.style.transform = `translate(${x}px, ${y}px)`;
				}
				if (lane === 0) bar.style.setProperty("--i", String(index));
			}
		}
		if (instant) {
			void this.root.offsetWidth; // commit positions before transitions come back
			this.root.classList.remove("is-instant");
		}
	}
}

/** Items touched by operations [from, to) of a recording, at the player's current position. */
export function marksFor(rec: Recording, player: Player, from: number, to: number): Map<number, Mark> {
	const marks = new Map<number, Mark>();
	for (let op = Math.max(0, from); op < to; op++) {
		const isCompare = rec.kind[op] !== OP_SWAP; // compares and reads only look
		const size = rec.size[op];
		const a = player.lanes[rec.laneA[op]];
		const b = player.lanes[rec.laneB[op]];
		const ia = rec.indexA[op];
		const ib = rec.indexB[op];
		const crossLane = rec.laneA[op] !== rec.laneB[op];
		for (let k = 0; k < size; k++) {
			const itemA = a[ia + k];
			const itemB = b[ib + k];
			const mark: Mark = isCompare ? "compare" : itemA === EMPTY || itemB === EMPTY || crossLane ? "move" : "swap";
			if (itemA !== EMPTY) marks.set(itemA, mark);
			if (itemB !== EMPTY) marks.set(itemB, mark);
		}
	}
	return marks;
}
