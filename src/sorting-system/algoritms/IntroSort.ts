import { SortingProvider } from "../SortingGenerator";
import { Instruction, compare, swap } from "../instructions";

type Sub<T> = Generator<Instruction, T, number>;

/** Ranges smaller than this are left to the final insertion sort. */
const INSERTION_THRESHOLD = 16;

/**
 * Introsort: the sort behind C++ std::sort. Quick sort with a middle pivot and
 * Hoare partition, but when the recursion gets deeper than 2·log2(n) the range
 * falls back to heapsort, so an unlucky pivot can no longer cause O(n²).
 * Ranges below the threshold are finished by one final insertion sort.
 */
export const introSort: SortingProvider = function* (from, to) {
    const depthLimit = 2 * Math.floor(Math.log2(to - from));
    yield* introSortRange(from, to, depthLimit);
    yield* insertionSortRange(from, to);
};

function* introSortRange(from: number, to: number, depth: number): Sub<void> {
    if (to - from < INSERTION_THRESHOLD) {
        return; // Finished by the final insertion sort
    }
    if (depth <= 0) {
        yield* heapSortRange(from, to);
        return;
    }
    const split = yield* partition(from, to);
    yield* introSortRange(from, split, depth - 1);
    yield* introSortRange(split, to, depth - 1);
}

/** Hoare partition around the middle slot. Returns the start of the right part. */
function* partition(from: number, to: number): Sub<number> {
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
    return j + 1;
}

/** Heapsort of one range, used as the fallback when the recursion gets too deep. */
function* heapSortRange(from: number, to: number): Sub<void> {
    const n = to - from;
    for (let i = from + Math.floor(n / 2) - 1; i >= from; i--) {
        yield* siftDown(from, i, to);
    }
    for (let end = to - 1; end > from; end--) {
        yield swap(from, end);
        yield* siftDown(from, from, end);
    }
}

function* siftDown(base: number, root: number, end: number): Sub<void> {
    for (;;) {
        let largest = root;
        const left = base + 2 * (root - base) + 1;
        const right = left + 1;
        if (left < end && (yield compare(left, largest)) > 0) {
            largest = left;
        }
        if (right < end && (yield compare(right, largest)) > 0) {
            largest = right;
        }
        if (largest === root) {
            return;
        }
        yield swap(root, largest);
        root = largest;
    }
}

function* insertionSortRange(from: number, to: number): Sub<void> {
    for (let i = from + 1; i < to; i++) {
        for (let j = i; j > from && (yield compare(j, j - 1)) < 0; j--) {
            yield swap(j, j - 1);
        }
    }
}
