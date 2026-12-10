import { SortingProvider } from "../SortingGenerator";
import { compare, swap } from "../instructions";

/**
 * Quicksort with the Hoare partition scheme: two pointers walk towards each
 * other from both ends and swap pairs that are on the wrong side of the pivot.
 */
export const quickSortHoare: SortingProvider = function* (from, to) {
    if (to - from <= 1) {
        return; // An array with the length of 1 or smaller is always sorted
    }
    // Pick the middle element as pivot. Compares go against the pivot's slot,
    // so follow the pivot when a swap moves it.
    let pivot = from + Math.floor((to - from - 1) / 2);
    let i = from - 1;
    let j = to;
    for (;;) {
        do {
            i++;
        } while ((yield compare(i, pivot)) < 0);
        do {
            j--;
        } while ((yield compare(j, pivot)) > 0);
        if (i >= j) {
            break;
        }
        yield swap(i, j);
        if (pivot === i) {
            pivot = j;
        } else if (pivot === j) {
            pivot = i;
        }
    }
    // Everything in from..j is <= pivot, everything after j is >= pivot
    yield* quickSortHoare(from, j + 1, 0);
    yield* quickSortHoare(j + 1, to, 0);
};
