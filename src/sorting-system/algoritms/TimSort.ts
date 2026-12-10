import { SortingProvider } from "../SortingGenerator";
import { Instruction, compare, compareAdvanced, swap, swapAdvanced } from "../instructions";
import { ArrayPointer } from "../microinstructions";

/*
 * Timsort, following CPython's listsort (Objects/listsort.txt):
 * 1. Find runs that are already in order (reverse strictly descending ones).
 * 2. Extend short runs to `minRun` values with binary insertion sort.
 * 3. Keep the runs on a stack and merge them while the stack breaks its rules,
 *    so merges stay balanced.
 * 4. Merge by copying the smaller run to the second array and merging back.
 *    When one run keeps winning, switch to galloping and move whole blocks.
 */

type Sub<T> = Generator<Instruction, T, number>;

/** Arrays shorter than this are a single run, sorted by binary insertion sort. */
const MIN_MERGE = 64;
/** How many wins in a row before a merge starts galloping. */
const MIN_GALLOP = 7;
const MAIN: ArrayPointer = 0;
const TEMP: ArrayPointer = 1;

interface Run {
    base: number;
    length: number;
}
interface MergeState {
    minGallop: number;
}

/** Picks a run length between 32 and 64 so the number of runs is (close to) a power of 2. */
function minRunLength(n: number): number {
    let r = 0;
    while (n >= MIN_MERGE) {
        r |= n & 1;
        n >>= 1;
    }
    return n + r;
}

function* reverse(from: number, to: number): Sub<void> {
    for (let lo = from, hi = to - 1; lo < hi; lo++, hi--) {
        yield swap(lo, hi);
    }
}

/** Length of the run starting at `lo`. A strictly descending run is reversed, so the run is always ascending. */
function* countRun(lo: number, hi: number): Sub<number> {
    let runHi = lo + 1;
    if (runHi === hi) {
        return 1;
    }
    if ((yield compare(runHi, lo)) < 0) {
        // Strictly descending: equal values would swap order when reversed
        runHi++;
        while (runHi < hi && (yield compare(runHi, runHi - 1)) < 0) {
            runHi++;
        }
        yield* reverse(lo, runHi);
    } else {
        runHi++;
        while (runHi < hi && (yield compare(runHi, runHi - 1)) >= 0) {
            runHi++;
        }
    }
    return runHi - lo;
}

/** Binary insertion sort of lo..hi, where lo..start is already sorted. */
function* binarySort(lo: number, hi: number, start: number): Sub<void> {
    if (start === lo) {
        start++;
    }
    for (; start < hi; start++) {
        let left = lo;
        let right = start;
        while (left < right) {
            const mid = (left + right) >>> 1;
            if ((yield compare(start, mid)) < 0) {
                right = mid;
            } else {
                left = mid + 1; // equal values go after, which keeps the sort stable
            }
        }
        for (let k = start; k > left; k--) {
            yield swap(k, k - 1);
        }
    }
}

/**
 * Where `key` goes in the sorted block array[base..base+length): the offset of the
 * first value that is >= key. Starts looking at `hint`, then takes steps of 1, 3,
 * 7, 15, … and finishes with a binary search.
 */
function* gallopLeft(keyArray: ArrayPointer, key: number, array: ArrayPointer, base: number, length: number, hint: number): Sub<number> {
    let lastOfs = 0;
    let ofs = 1;
    if ((yield compareAdvanced(array, base + hint, keyArray, key)) < 0) {
        // array[hint] < key: gallop right
        const maxOfs = length - hint;
        while (ofs < maxOfs && (yield compareAdvanced(array, base + hint + ofs, keyArray, key)) < 0) {
            lastOfs = ofs;
            ofs = (ofs << 1) + 1;
        }
        ofs = Math.min(ofs, maxOfs);
        lastOfs += hint;
        ofs += hint;
    } else {
        // key <= array[hint]: gallop left
        const maxOfs = hint + 1;
        while (ofs < maxOfs && (yield compareAdvanced(array, base + hint - ofs, keyArray, key)) >= 0) {
            lastOfs = ofs;
            ofs = (ofs << 1) + 1;
        }
        ofs = Math.min(ofs, maxOfs);
        const tmp = lastOfs;
        lastOfs = hint - ofs;
        ofs = hint - tmp;
    }
    // array[lastOfs] < key <= array[ofs], binary search in between
    lastOfs++;
    while (lastOfs < ofs) {
        const m = lastOfs + ((ofs - lastOfs) >>> 1);
        if ((yield compareAdvanced(array, base + m, keyArray, key)) < 0) {
            lastOfs = m + 1;
        } else {
            ofs = m;
        }
    }
    return ofs;
}

/** Like gallopLeft, but returns the offset of the first value that is > key. */
function* gallopRight(keyArray: ArrayPointer, key: number, array: ArrayPointer, base: number, length: number, hint: number): Sub<number> {
    let lastOfs = 0;
    let ofs = 1;
    if ((yield compareAdvanced(keyArray, key, array, base + hint)) < 0) {
        // key < array[hint]: gallop left
        const maxOfs = hint + 1;
        while (ofs < maxOfs && (yield compareAdvanced(keyArray, key, array, base + hint - ofs)) < 0) {
            lastOfs = ofs;
            ofs = (ofs << 1) + 1;
        }
        ofs = Math.min(ofs, maxOfs);
        const tmp = lastOfs;
        lastOfs = hint - ofs;
        ofs = hint - tmp;
    } else {
        // array[hint] <= key: gallop right
        const maxOfs = length - hint;
        while (ofs < maxOfs && (yield compareAdvanced(keyArray, key, array, base + hint + ofs)) >= 0) {
            lastOfs = ofs;
            ofs = (ofs << 1) + 1;
        }
        ofs = Math.min(ofs, maxOfs);
        lastOfs += hint;
        ofs += hint;
    }
    // array[lastOfs] <= key < array[ofs], binary search in between
    lastOfs++;
    while (lastOfs < ofs) {
        const m = lastOfs + ((ofs - lastOfs) >>> 1);
        if ((yield compareAdvanced(keyArray, key, array, base + m)) < 0) {
            ofs = m;
        } else {
            lastOfs = m + 1;
        }
    }
    return ofs;
}

/**
 * Moves a block to empty slots in the same array. A block cannot be swapped
 * with a block it overlaps, so it moves in pieces the size of the gap.
 */
function* moveWithin(array: ArrayPointer, src: number, dst: number, length: number): Sub<void> {
    const gap = Math.abs(src - dst);
    if (length <= 0 || gap === 0) {
        return;
    }
    for (let done = 0; done < length; done += gap) {
        const size = Math.min(gap, length - done);
        // Moving left: start at the left end. Moving right: start at the right end.
        const offset = src > dst ? done : length - done - size;
        yield swapAdvanced(array, src + offset, array, dst + offset, size);
    }
}

/** Merges two neighbouring runs when run 1 is the shorter one: run 1 goes to TEMP, the merge fills MAIN from the left. */
function* mergeLo(state: MergeState, base1: number, len1: number, base2: number, len2: number): Sub<void> {
    yield swapAdvanced(MAIN, base1, TEMP, base1, len1);
    let cursor1 = base1; // in TEMP
    let cursor2 = base2; // in MAIN
    let dest = base1; // in MAIN

    const merge = function* (): Sub<"done" | "lastOfRun1"> {
        // The first value of run 2 is known to be the smallest
        yield swapAdvanced(MAIN, cursor2++, MAIN, dest++);
        if (--len2 === 0) return "done";
        if (len1 === 1) return "lastOfRun1";
        let minGallop = state.minGallop;
        for (;;) {
            let count1 = 0; // times in a row run 1 won
            let count2 = 0; // times in a row run 2 won
            do {
                if ((yield compareAdvanced(MAIN, cursor2, TEMP, cursor1)) < 0) {
                    yield swapAdvanced(MAIN, cursor2++, MAIN, dest++);
                    count2++;
                    count1 = 0;
                    if (--len2 === 0) return "done";
                } else {
                    yield swapAdvanced(TEMP, cursor1++, MAIN, dest++);
                    count1++;
                    count2 = 0;
                    if (--len1 === 1) return "lastOfRun1";
                }
            } while ((count1 | count2) < minGallop);

            // One run keeps winning: gallop, moving whole blocks at once
            minGallop++;
            do {
                minGallop -= minGallop > 1 ? 1 : 0;
                state.minGallop = minGallop;
                count1 = yield* gallopRight(MAIN, cursor2, TEMP, cursor1, len1, 0);
                if (count1 !== 0) {
                    yield swapAdvanced(TEMP, cursor1, MAIN, dest, count1);
                    dest += count1;
                    cursor1 += count1;
                    len1 -= count1;
                    if (len1 === 1) return "lastOfRun1";
                    if (len1 === 0) return "done";
                }
                yield swapAdvanced(MAIN, cursor2++, MAIN, dest++);
                if (--len2 === 0) return "done";

                count2 = yield* gallopLeft(TEMP, cursor1, MAIN, cursor2, len2, 0);
                if (count2 !== 0) {
                    yield* moveWithin(MAIN, cursor2, dest, count2);
                    dest += count2;
                    cursor2 += count2;
                    len2 -= count2;
                    if (len2 === 0) return "done";
                }
                yield swapAdvanced(TEMP, cursor1++, MAIN, dest++);
                if (--len1 === 1) return "lastOfRun1";
            } while (count1 >= MIN_GALLOP || count2 >= MIN_GALLOP);
            minGallop++; // leaving gallop mode costs a little, so it is entered less easily
            state.minGallop = minGallop;
        }
    };

    if ((yield* merge()) === "lastOfRun1") {
        // The last value of run 1 is larger than everything left of run 2
        yield* moveWithin(MAIN, cursor2, dest, len2);
        yield swapAdvanced(TEMP, cursor1, MAIN, dest + len2);
    } else if (len1 > 0) {
        yield swapAdvanced(TEMP, cursor1, MAIN, dest, len1);
    }
}

/** Merges two neighbouring runs when run 2 is the shorter one: run 2 goes to TEMP, the merge fills MAIN from the right. */
function* mergeHi(state: MergeState, base1: number, len1: number, base2: number, len2: number): Sub<void> {
    yield swapAdvanced(MAIN, base2, TEMP, base2, len2);
    let cursor1 = base1 + len1 - 1; // in MAIN
    let cursor2 = base2 + len2 - 1; // in TEMP
    let dest = base2 + len2 - 1; // in MAIN

    const merge = function* (): Sub<"done" | "firstOfRun2"> {
        // The last value of run 1 is known to be the largest
        yield swapAdvanced(MAIN, cursor1--, MAIN, dest--);
        if (--len1 === 0) return "done";
        if (len2 === 1) return "firstOfRun2";
        let minGallop = state.minGallop;
        for (;;) {
            let count1 = 0;
            let count2 = 0;
            do {
                if ((yield compareAdvanced(TEMP, cursor2, MAIN, cursor1)) < 0) {
                    yield swapAdvanced(MAIN, cursor1--, MAIN, dest--);
                    count1++;
                    count2 = 0;
                    if (--len1 === 0) return "done";
                } else {
                    yield swapAdvanced(TEMP, cursor2--, MAIN, dest--);
                    count2++;
                    count1 = 0;
                    if (--len2 === 1) return "firstOfRun2";
                }
            } while ((count1 | count2) < minGallop);

            minGallop++;
            do {
                minGallop -= minGallop > 1 ? 1 : 0;
                state.minGallop = minGallop;
                count1 = len1 - (yield* gallopRight(TEMP, cursor2, MAIN, base1, len1, len1 - 1));
                if (count1 !== 0) {
                    dest -= count1;
                    cursor1 -= count1;
                    len1 -= count1;
                    yield* moveWithin(MAIN, cursor1 + 1, dest + 1, count1);
                    if (len1 === 0) return "done";
                }
                yield swapAdvanced(TEMP, cursor2--, MAIN, dest--);
                if (--len2 === 1) return "firstOfRun2";

                count2 = len2 - (yield* gallopLeft(MAIN, cursor1, TEMP, base2, len2, len2 - 1));
                if (count2 !== 0) {
                    dest -= count2;
                    cursor2 -= count2;
                    len2 -= count2;
                    yield swapAdvanced(TEMP, cursor2 + 1, MAIN, dest + 1, count2);
                    if (len2 === 1) return "firstOfRun2";
                    if (len2 === 0) return "done";
                }
                yield swapAdvanced(MAIN, cursor1--, MAIN, dest--);
                if (--len1 === 0) return "done";
            } while (count1 >= MIN_GALLOP || count2 >= MIN_GALLOP);
            minGallop++;
            state.minGallop = minGallop;
        }
    };

    if ((yield* merge()) === "firstOfRun2") {
        // The first value of run 2 is smaller than everything left of run 1
        dest -= len1;
        cursor1 -= len1;
        yield* moveWithin(MAIN, cursor1 + 1, dest + 1, len1);
        yield swapAdvanced(TEMP, cursor2, MAIN, dest);
    } else if (len2 > 0) {
        yield swapAdvanced(TEMP, base2, MAIN, dest - len2 + 1, len2);
    }
}

/** Merges run i and i + 1 of the stack. */
function* mergeAt(state: MergeState, runs: Run[], i: number): Sub<void> {
    let { base: base1, length: len1 } = runs[i];
    const { base: base2 } = runs[i + 1];
    let len2 = runs[i + 1].length;
    runs[i] = { base: base1, length: len1 + len2 };
    runs.splice(i + 1, 1);

    // Values at the start of run 1 that are <= the first of run 2 are already in place
    const k = yield* gallopRight(MAIN, base2, MAIN, base1, len1, 0);
    base1 += k;
    len1 -= k;
    if (len1 === 0) return;
    // Values at the end of run 2 that are >= the last of run 1 are already in place
    len2 = yield* gallopLeft(MAIN, base1 + len1 - 1, MAIN, base2, len2, len2 - 1);
    if (len2 === 0) return;

    if (len1 <= len2) {
        yield* mergeLo(state, base1, len1, base2, len2);
    } else {
        yield* mergeHi(state, base1, len1, base2, len2);
    }
}

/** Merges runs until, from the top of the stack down, every run is longer than the two above it together. */
function* mergeCollapse(state: MergeState, runs: Run[]): Sub<void> {
    while (runs.length > 1) {
        let n = runs.length - 2;
        if (
            (n > 0 && runs[n - 1].length <= runs[n].length + runs[n + 1].length) ||
            (n > 1 && runs[n - 2].length <= runs[n - 1].length + runs[n].length)
        ) {
            if (runs[n - 1].length < runs[n + 1].length) {
                n--;
            }
        } else if (runs[n].length > runs[n + 1].length) {
            break;
        }
        yield* mergeAt(state, runs, n);
    }
}

function* mergeForceCollapse(state: MergeState, runs: Run[]): Sub<void> {
    while (runs.length > 1) {
        let n = runs.length - 2;
        if (n > 0 && runs[n - 1].length < runs[n + 1].length) {
            n--;
        }
        yield* mergeAt(state, runs, n);
    }
}

export const timSort: SortingProvider = function* (from, to) {
    let remaining = to - from;
    if (remaining < 2) {
        return;
    }
    if (remaining < MIN_MERGE) {
        // Small arrays: one run, finished by binary insertion sort
        const runLength = yield* countRun(from, to);
        yield* binarySort(from, to, from + runLength);
        return;
    }

    const state: MergeState = { minGallop: MIN_GALLOP };
    const runs: Run[] = [];
    const minRun = minRunLength(remaining);
    let lo = from;
    do {
        let runLength = yield* countRun(lo, to);
        if (runLength < minRun) {
            const forced = Math.min(remaining, minRun);
            yield* binarySort(lo, lo + forced, lo + runLength);
            runLength = forced;
        }
        runs.push({ base: lo, length: runLength });
        yield* mergeCollapse(state, runs);
        lo += runLength;
        remaining -= runLength;
    } while (remaining !== 0);
    yield* mergeForceCollapse(state, runs);
};
