import { SortingProvider } from "../SortingGenerator";
import { get, swapAdvanced } from "../instructions";

/** Number of buckets, one extra array per bucket. 10 is decimal digits but needs 11 arrays on screen. */
export const RADIX = 4;

/**
 * Least significant digit radix sort for non-negative integers. Never compares
 * two values: it reads each value, sorts by its last digit, then by the digit
 * before that, and so on. Each pass keeps the order of the previous one, which
 * is why the result ends up fully sorted.
 */
export const radixSort: SortingProvider = function* (from, to) {
    const digits: number[] = [];
    let max = 0;
    let place = 1;
    do {
        // Counting pass: read every value once and count each digit
        const counts = new Array<number>(RADIX).fill(0);
        for (let i = from; i < to; i++) {
            const value = yield get(i);
            if (place === 1) {
                max = Math.max(max, value);
            }
            const digit = Math.floor(value / place) % RADIX;
            digits[i] = digit;
            counts[digit]++;
        }
        // Where each bucket starts in the sorted-by-this-digit order
        const starts: number[] = [];
        let next = from;
        for (let digit = 0; digit < RADIX; digit++) {
            starts[digit] = next;
            next += counts[digit];
        }
        // Drop every value into the array of its digit, at the slot it will end up in
        const fill = [...starts];
        for (let i = from; i < to; i++) {
            const digit = digits[i];
            yield swapAdvanced(0, i, 1 + digit, fill[digit]);
            fill[digit]++;
        }
        // Lift each bucket straight back up, it is already in the right place
        for (let digit = 0; digit < RADIX; digit++) {
            if (counts[digit] > 0) {
                yield swapAdvanced(1 + digit, starts[digit], 0, starts[digit], counts[digit]);
            }
        }
        place *= RADIX;
    } while (place <= max);
};
