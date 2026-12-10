import { SortingProvider } from "../SortingGenerator";
import { compare, swap } from "../instructions";

export const quickSort: SortingProvider = function* (from, to) {
    if (to - from <= 1) {
        return; // An array with the length of 1 or smaller is always sorted
    }
    if (to - from === 2) {
        if ((yield compare(from, to - 1)) > 0) {
            yield swap(from, to - 1);
        }
        return;
    }
    // Pick pivot
    const pivot = to - 1;
    // Partition
    let i = from;
    for (let j = from; j < to; j++) {
        if ((yield compare(j, pivot)) < 0) {
            yield swap(i, j);
            i++;
        }
    }
    yield swap(i, pivot);
    yield* quickSort(from, i, 0);
    yield* quickSort(i + 1, to, 0);
};