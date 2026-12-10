import { SortingProvider } from "../SortingGenerator";
import { get, swapAdvanced } from "../instructions";

/**
 * Counting sort for non-negative integers. Never compares two values: it reads
 * every value once and counts how often each value occurs, which tells where
 * the group for each value starts in the output. Then it moves every value to
 * the second array, straight into its group. Values within a group keep their
 * order, so the result ends up fully sorted and stable.
 */
export const countingSort: SortingProvider = function* (from, to) {
    if (to - from < 1) {
        return;
    }
    // Counting pass: read every value once and count each value
    const values: number[] = [];
    let max = 0;
    for (let i = from; i < to; i++) {
        const value = yield get(i);
        values[i] = value;
        if (value > max) {
            max = value;
        }
    }
    const counts = new Array<number>(max + 1).fill(0);
    for (let i = from; i < to; i++) {
        counts[values[i]]++;
    }
    // Where each group starts in the output
    const starts: number[] = [];
    let next = from;
    for (let value = 0; value <= max; value++) {
        starts[value] = next;
        next += counts[value];
    }
    // Fill the second array, using the starts array to know where to put each value
    const fill = [...starts];
    for (let i = from; i < to; i++) {
        yield swapAdvanced(0, i, 1, fill[values[i]]++);
    }
    // Copy the sorted result back to the first array
    yield swapAdvanced(1, from, 0, from, to - from);
};
