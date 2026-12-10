import { describe, expect, it } from "vitest";
import { algorithms } from "../src/catalog";
import { makeInput, shapes, type Shape } from "../src/inputs";
import { OP_COMPARE, Player, record } from "../src/sorting-system/recorder";

const sizes = [1, 2, 3, 7, 8, 33, 64, 100, 200, 256];
const byId = (id: string) => algorithms.find((a) => a.id === id)!;

/** Item ids of array 0 at the end of a recording, in slot order. */
function finalOrder(rec: ReturnType<typeof record>) {
	const player = new Player(rec);
	player.seek(rec.length);
	return Array.from(player.lanes[0]);
}

describe.each(algorithms.filter((a) => a.id !== "bogoSort"))("$name", (algorithm) => {
	for (const shape of Object.keys(shapes) as Shape[]) {
		it.each(sizes)(`sorts ${shape} input of %i`, (size) => {
			const rec = record(algorithm.run, makeInput(size, shape, 1234 + size));
			expect(rec.error).toBeNull();
			expect(rec.truncated).toBe(false);
			expect(rec.sorted).toBe(true);
		});
	}

	it("knows the source line of every step", () => {
		const rec = record(algorithm.run, makeInput(100, "random", 5));
		for (let i = 0; i < rec.length; i++) {
			expect(rec.siteLine[i]).toBeGreaterThan(0);
		}
		expect(rec.files).toContain(algorithm.file);
	});

	if (algorithm.stable) {
		it.each([7, 64, 100, 256])("keeps equal values in their order with %i values", (size) => {
			for (const seed of [1, 2, 3]) {
				const rec = record(algorithm.run, makeInput(size, "fewUnique", seed));
				const order = finalOrder(rec);
				for (let i = 1; i < order.length; i++) {
					if (rec.values[order[i - 1]] === rec.values[order[i]]) {
						// Item ids are the original positions
						expect(order[i - 1]).toBeLessThan(order[i]);
					}
				}
			}
		});
	}
});

it("bogo sort sorts a tiny input", () => {
	const rec = record(byId("bogoSort").run, makeInput(5, "random", 7));
	expect(rec.error).toBeNull();
	expect(rec.sorted).toBe(true);
});

it("plays a recording forwards and back to the same state", () => {
	const rec = record(byId("mergeSortInMemory").run, makeInput(64, "random", 99));
	const player = new Player(rec);
	expect(rec.laneCount).toBe(2);
	player.seek(rec.length);
	const values = Array.from(player.lanes[0], (item) => rec.values[item]);
	expect(values).toEqual([...rec.values].sort((a, b) => a - b));
	expect(player.lanes[1].every((slot) => slot === -1)).toBe(true);
	player.seek(0);
	expect(Array.from(player.lanes[0])).toEqual(Array.from(rec.initial));
});

it("radix sort never compares", () => {
	const rec = record(byId("radixSort").run, makeInput(100, "random", 1));
	expect(rec.compares[rec.length]).toBe(0);
	expect(rec.reads[rec.length]).toBeGreaterThan(0);
});

it("timsort is linear on sorted and reversed input", () => {
	for (const shape of ["sorted", "reversed"] as const) {
		const rec = record(byId("timSort").run, makeInput(256, shape, 1));
		expect(rec.compares[rec.length]).toBe(255);
	}
});

it("timsort gallops when runs interleave in blocks", () => {
	// Two sorted runs that take turns in blocks of 16: 0-15 in run 1, 16-31 in run 2, 32-47 in run 1, …
	const all = Array.from({ length: 256 }, (_, i) => i);
	const values = [...all.filter((v) => (v >> 4) % 2 === 0), ...all.filter((v) => (v >> 4) % 2 === 1)];
	const rec = record(byId("timSort").run, values);
	expect(rec.sorted).toBe(true);
	let blockMoves = 0;
	for (let i = 0; i < rec.length; i++) if (rec.kind[i] !== OP_COMPARE && rec.size[i] > 1) blockMoves++;
	expect(blockMoves).toBeGreaterThan(5);
	// Finding the runs costs 255 compares, a plain merge would add up to 255 more
	expect(rec.compares[rec.length]).toBeLessThan(255 + 200);
});

it("Hoare quick sort swaps less than Lomuto on random input", () => {
	const values = makeInput(256, "random", 3);
	const lomuto = record(byId("quickSort").run, values);
	const hoare = record(byId("quickSortHoare").run, values);
	expect(hoare.swaps[hoare.length]).toBeLessThan(lomuto.swaps[lomuto.length] / 2);
});
