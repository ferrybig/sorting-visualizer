import { getAdvanced, swapAdvanced } from "../instructions";
import type { SortingProvider } from "../SortingGenerator";

/** Number of subdivisions */
export const RADIX = 10;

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
    let src = 0;
    let dst = 1;
    do {
        // Counting pass: read every value once and count each digit
        const counts = new Array<number>(RADIX).fill(0);
        for (let i = from; i < to; i++) {
            const value = yield getAdvanced(src, i);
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
        // Fill to the second array in sorted-by-this-digit order, using the starts array to know where to put each value
        const fill = [...starts];
        for (let i = from; i < to; i++) {
            const digit = digits[i];
            yield swapAdvanced(src, i, dst, fill[digit]);
            fill[digit]++;
        }
        place *= RADIX;
        [src, dst] = [dst, src];
    } while (place <= max);

    if (src !== 0 && to - from > 0) {
        // We had an odd number of passes, so the sorted result is in the second array. Copy it back to the first array.
        yield swapAdvanced(src, from, dst, from, to - from);
    }
};
