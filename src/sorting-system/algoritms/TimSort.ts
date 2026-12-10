import { swapAdvanced } from "../instructions";
import { SortingProvider } from "../SortingGenerator";
import { insertionSort } from "./InsertionSort";
import { mergeInMemory } from "./MergeSort";

export const timSort: SortingProvider = function* (from, to, array) {
    const length = to - from;
    const run = 32; // More common values are 32 and 64
    for (let i = from; i < to; i += run) {
        yield* insertionSort(i, Math.min(to, i + run), array);
    }
    for (let size = run; size < length; size = 2 * size) {
        for (let beg = 0; beg < length; beg += 2 * size) {
            const mid = Math.min(beg + size, length);
            const end = Math.min(beg + 2 * size, length);

            yield* mergeInMemory(from + beg, from + end, from + mid, array);
        }
        array = array === 0 ? 1 : 0;
    }
    if (array === 1) {
        yield swapAdvanced(1, from, 0, from, to - from);
    }
};