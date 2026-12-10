import { SortingProvider } from "../SortingGenerator";
import { Instruction, compareAdvanced, get, swapAdvanced } from "../instructions";
import { ArrayPointer } from "../microinstructions";

type Sub<T> = Generator<Instruction, T, number>;

/** Number of buckets. Each bucket gets its own extra array (lane 1 and up). */
export const BUCKETS = 8;

/**
 * Bucket sort for non-negative integers. Each value is moved to the array of
 * its bucket — value × BUCKETS ÷ (max + 1) — so similar values land together.
 * Every bucket is then sorted with insertion sort and the buckets are copied
 * back in order. With values spread evenly, every bucket stays small.
 */
export const bucketSort: SortingProvider = function* (from, to) {
    if (to - from < 2) {
        return; // An array with the length of 1 or smaller is always sorted
    }
    // Read every value once and remember the largest, to know how wide a bucket is
    const values: number[] = [];
    let max = 0;
    for (let i = from; i < to; i++) {
        const value = yield get(i);
        values[i] = value;
        if (value > max) {
            max = value;
        }
    }
    // Move every value to its bucket. Reading left to right keeps equal values in order
    const counts = new Array<number>(BUCKETS).fill(0);
    for (let i = from; i < to; i++) {
        const bucket = Math.min(BUCKETS - 1, Math.floor((values[i] * BUCKETS) / (max + 1)));
        yield swapAdvanced(0, i, bucket + 1, from + counts[bucket]++);
    }
    // Sort each bucket, then copy the buckets back in order
    let out = from;
    for (let bucket = 0; bucket < BUCKETS; bucket++) {
        const lane: ArrayPointer = bucket + 1;
        const count = counts[bucket];
        yield* insertionSortLane(lane, from, from + count);
        if (count > 0) {
            yield swapAdvanced(lane, from, 0, out, count);
        }
        out += count;
    }
};

/** Insertion sort of one bucket, inside its own array. */
function* insertionSortLane(lane: ArrayPointer, from: number, to: number): Sub<void> {
    for (let i = from + 1; i < to; i++) {
        for (let j = i; j > from && (yield compareAdvanced(lane, j, lane, j - 1)) < 0; j--) {
            yield swapAdvanced(lane, j, lane, j - 1);
        }
    }
}
