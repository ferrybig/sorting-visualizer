import { describe, expect, it } from "vitest";
import { algorithms } from "../src/catalog";
import { makeInput, shapes, type Shape } from "../src/inputs";
import { Player, record } from "../src/sorting-system/recorder";

const sizes = [1, 2, 3, 7, 8, 33, 64, 100, 256];

describe.each(algorithms.filter((a) => a.id !== "bogoSort"))("$name", (algorithm) => {
	for (const shape of Object.keys(shapes) as Shape[]) {
		it.each(sizes)(`sorts ${shape} input of %i`, (size) => {
			const rec = record(algorithm.run, makeInput(size, shape, 1234 + size));
			expect(rec.error).toBeNull();
			expect(rec.truncated).toBe(false);
			expect(rec.sorted).toBe(true);
		});
	}
});

it("bogo sort sorts a tiny input", () => {
	const bogo = algorithms.find((a) => a.id === "bogoSort")!;
	const rec = record(bogo.run, makeInput(5, "random", 7));
	expect(rec.error).toBeNull();
	expect(rec.sorted).toBe(true);
});

it("plays a recording forwards and back to the same state", () => {
	const merge = algorithms.find((a) => a.id === "mergeSortInMemory")!;
	const rec = record(merge.run, makeInput(64, "random", 99));
	const player = new Player(rec);
	expect(rec.laneCount).toBe(2);
	player.seek(rec.length);
	const values = Array.from(player.lanes[0], (item) => rec.values[item]);
	expect(values).toEqual([...rec.values].sort((a, b) => a - b));
	expect(player.lanes[1].every((slot) => slot === -1)).toBe(true);
	player.seek(0);
	expect(Array.from(player.lanes[0])).toEqual(Array.from(rec.initial));
});
