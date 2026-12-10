import type { SortingProvider } from "./SortingGenerator";
import { site } from "./sourceSite";

/** Above this many recorded operations the run is cut off (bogo sort never ends). */
export const MAX_OPS = 1_000_000;
/** Lanes an algorithm may use, lane 0 included. */
export const MAX_LANES = 16;

export const OP_COMPARE = 0;
export const OP_SWAP = 1;
export const OP_GET = 2;

export const EMPTY = -1;

/**
 * Lane contents: per lane, per slot, the id of the item in it or EMPTY.
 * Item ids index into the `values` array of the input.
 */
export type Lanes = Int32Array[];

/**
 * Every operation an algorithm performed on one input, stored column-wise so a
 * million operations stay small. A swap of a block with empty slots is a move
 * between lanes. Because a compare changes nothing and a swap undoes itself,
 * the run can be played back in both directions without snapshots.
 */
export class Recording {
	length = 0;
	kind = new Uint8Array(1024);
	laneA = new Uint8Array(1024);
	indexA = new Int32Array(1024);
	laneB = new Uint8Array(1024);
	indexB = new Int32Array(1024);
	size = new Int32Array(1024);
	/** For compares: -1, 0 or 1, what the algorithm was told. */
	result = new Int8Array(1024);
	/** Source line that produced the op, as an index into `files` and a 1-based line (0 = unknown). */
	siteFile = new Uint8Array(1024);
	siteLine = new Uint16Array(1024);
	files: string[] = [];
	/** Element-level running totals; entry i counts what happened in ops 0..i-1. */
	compares = new Uint32Array(1025);
	swaps = new Uint32Array(1025);
	moves = new Uint32Array(1025);
	reads = new Uint32Array(1025);

	laneCount = 1;
	truncated = false;
	error: string | null = null;
	/** Whether lane 0 ended full and in order. */
	sorted = false;
	/** Wall-clock time the recording took, in ms. */
	millis = 0;

	constructor(
		readonly values: readonly number[],
		readonly initial: Int32Array,
	) {}

	get totalOps(): number {
		const i = this.length;
		return this.compares[i] + this.reads[i] + this.swaps[i] + this.moves[i];
	}

	private grow() {
		const capacity = this.kind.length * 2;
		const resize = <T extends Uint8Array | Int8Array | Uint16Array | Int32Array | Uint32Array>(array: T, extra = 0): T => {
			const next = new (array.constructor as new (length: number) => T)(capacity + extra);
			next.set(array);
			return next;
		};
		this.kind = resize(this.kind);
		this.laneA = resize(this.laneA);
		this.indexA = resize(this.indexA);
		this.laneB = resize(this.laneB);
		this.indexB = resize(this.indexB);
		this.size = resize(this.size);
		this.result = resize(this.result);
		this.siteFile = resize(this.siteFile);
		this.siteLine = resize(this.siteLine);
		this.reads = resize(this.reads, 1);
		this.compares = resize(this.compares, 1);
		this.swaps = resize(this.swaps, 1);
		this.moves = resize(this.moves, 1);
	}

	push(kind: number, laneA: number, indexA: number, laneB: number, indexB: number, size: number, result: number, swapped: number, moved: number) {
		if (this.length === this.kind.length) this.grow();
		const i = this.length++;
		this.kind[i] = kind;
		this.laneA[i] = laneA;
		this.indexA[i] = indexA;
		this.laneB[i] = laneB;
		this.indexB[i] = indexB;
		this.size[i] = size;
		this.result[i] = result;
		this.compares[i + 1] = this.compares[i] + (kind === OP_COMPARE ? 1 : 0);
		this.reads[i + 1] = this.reads[i] + (kind === OP_GET ? 1 : 0);
		let file = this.files.indexOf(site.file);
		if (file < 0) file = this.files.push(site.file) - 1;
		this.siteFile[i] = file;
		this.siteLine[i] = site.line;
		site.line = 0;
		this.swaps[i + 1] = this.swaps[i] + swapped;
		this.moves[i + 1] = this.moves[i] + moved;
	}
}

export function makeLanes(count: number, length: number): Lanes {
	return Array.from({ length: count }, () => new Int32Array(length).fill(EMPTY));
}

/** Applies (or, called again, undoes) swap operation `i` of a recording. */
export function applySwap(lanes: Lanes, rec: Recording, i: number) {
	const a = lanes[rec.laneA[i]];
	const b = lanes[rec.laneB[i]];
	const ia = rec.indexA[i];
	const ib = rec.indexB[i];
	for (let k = rec.size[i] - 1; k >= 0; k--) {
		const tmp = a[ia + k];
		a[ia + k] = b[ib + k];
		b[ib + k] = tmp;
	}
}

class AlgorithmError extends Error {}

/** Runs an algorithm to completion (or MAX_OPS) on `values` and records every operation. */
export function record(algorithm: SortingProvider, values: readonly number[], maxOps = MAX_OPS): Recording {
	const started = performance.now();
	const n = values.length;
	const initial = Int32Array.from(values, (_, i) => i);
	const rec = new Recording(values, initial);
	const lanes = makeLanes(1, n);
	lanes[0].set(initial);

	const lane = (pointer: number, what: string): Int32Array => {
		if (!Number.isInteger(pointer) || pointer < 0 || pointer >= MAX_LANES) {
			throw new AlgorithmError(`${what}: array ${pointer} does not exist (use 0 to ${MAX_LANES - 1})`);
		}
		while (lanes.length <= pointer) lanes.push(new Int32Array(n).fill(EMPTY));
		return lanes[pointer];
	};
	const checkRange = (pointer: number, index: number, size: number, what: string) => {
		if (!Number.isInteger(index) || index < 0 || index + size > n) {
			const range = size === 1 ? `index ${index}` : `range ${index}..${index + size - 1}`;
			throw new AlgorithmError(`${what}: ${range} is outside array ${pointer} (length ${n})`);
		}
	};

	const generator = algorithm(0, n, 0);
	let answer = 0;
	try {
		for (;;) {
			if (rec.length >= maxOps) {
				rec.truncated = true;
				break;
			}
			site.line = 0;
			const step = generator.next(answer);
			if (step.done) break;
			const instruction = step.value;
			if (instruction[0] === "compare") {
				const [, indexA, indexB, pointerA, pointerB] = instruction;
				const what = `compare(${pointerA}:${indexA}, ${pointerB}:${indexB})`;
				const la = lane(pointerA, what);
				const lb = lane(pointerB, what);
				checkRange(pointerA, indexA, 1, what);
				checkRange(pointerB, indexB, 1, what);
				const itemA = la[indexA];
				const itemB = lb[indexB];
				if (itemA === EMPTY || itemB === EMPTY) {
					throw new AlgorithmError(`${what}: reads an empty slot`);
				}
				const a = values[itemA];
				const b = values[itemB];
				answer = a > b ? 1 : a < b ? -1 : 0;
				rec.push(OP_COMPARE, pointerA, indexA, pointerB, indexB, 1, answer, 0, 0);
			} else if (instruction[0] === "swap") {
				const [, indexA, indexB, pointerA, pointerB, size] = instruction;
				const what = `swap(${pointerA}:${indexA}, ${pointerB}:${indexB}, length ${size})`;
				if (!Number.isInteger(size) || size < 1) throw new AlgorithmError(`${what}: length must be 1 or more`);
				const la = lane(pointerA, what);
				const lb = lane(pointerB, what);
				checkRange(pointerA, indexA, size, what);
				checkRange(pointerB, indexB, size, what);
				if (pointerA === pointerB && indexA !== indexB && Math.abs(indexA - indexB) < size) {
					throw new AlgorithmError(`${what}: the two blocks overlap`);
				}
				let swapped = 0;
				let moved = 0;
				for (let k = 0; k < size; k++) {
					const fullA = la[indexA + k] !== EMPTY;
					const fullB = lb[indexB + k] !== EMPTY;
					if (fullA && fullB) swapped++;
					else if (fullA || fullB) moved++;
				}
				// Swapping a slot with itself changes nothing, but the algorithm did ask for it
				if (swapped + moved === 0 && pointerA === pointerB && indexA === indexB) swapped = size;
				rec.push(OP_SWAP, pointerA, indexA, pointerB, indexB, size, 0, swapped, moved);
				applySwap(lanes, rec, rec.length - 1);
				answer = 0;
			} else if (instruction[0] === "get") {
				const [, index, pointer] = instruction;
				const what = `get(${pointer}:${index})`;
				const la = lane(pointer, what);
				checkRange(pointer, index, 1, what);
				if (la[index] === EMPTY) throw new AlgorithmError(`${what}: reads an empty slot`);
				answer = values[la[index]];
				rec.push(OP_GET, pointer, index, pointer, index, 1, 0, 0, 0);
			} else {
				throw new AlgorithmError(`Unknown instruction ${JSON.stringify(instruction)}`);
			}
		}
	} catch (e) {
		rec.error = e instanceof Error ? e.message : String(e);
		if (!(e instanceof AlgorithmError)) console.error(e);
	}

	rec.laneCount = lanes.length;
	let sorted = !rec.error;
	for (let i = 0; sorted && i < n; i++) {
		const item = lanes[0][i];
		if (item === EMPTY || (i > 0 && values[lanes[0][i - 1]] > values[item])) sorted = false;
	}
	rec.sorted = sorted;
	rec.millis = performance.now() - started;
	return rec;
}

/** Holds the lanes at one point in a recording and moves that point. */
export class Player {
	readonly lanes: Lanes;
	cursor = 0;

	constructor(readonly rec: Recording) {
		this.lanes = makeLanes(rec.laneCount, rec.values.length);
		this.lanes[0].set(rec.initial);
	}

	get atEnd() {
		return this.cursor >= this.rec.length;
	}

	seek(target: number) {
		target = Math.max(0, Math.min(this.rec.length, Math.round(target)));
		const rec = this.rec;
		while (this.cursor < target) {
			if (rec.kind[this.cursor] === OP_SWAP) applySwap(this.lanes, rec, this.cursor);
			this.cursor++;
		}
		while (this.cursor > target) {
			this.cursor--;
			if (rec.kind[this.cursor] === OP_SWAP) applySwap(this.lanes, rec, this.cursor);
		}
	}
}
