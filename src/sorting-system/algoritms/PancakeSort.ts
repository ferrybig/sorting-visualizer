import { SortingProvider } from "../SortingGenerator";
import { Instruction, compare, swap } from "../instructions";

type Sub<T> = Generator<Instruction, T, number>;

/**
 * Pancake sort. The only allowed move is flipping the top of the stack:
 * reversing the first k values. To sort, the largest value of the unsorted
 * part is flipped to the front, and flipping the whole unsorted part then drops
 * it at the end, where it stays.
 */
export const pancakeSort: SortingProvider = function* (from, to) {
    for (let end = to; end > from + 1; end--) {
        // Find the largest value in the unsorted part
        let maxIndex = from;
        for (let i = from + 1; i < end; i++) {
            if ((yield compare(i, maxIndex)) > 0) {
                maxIndex = i;
            }
        }
        if (maxIndex === end - 1) {
            continue; // Already at the end of the unsorted part
        }
        yield* flip(from, maxIndex + 1); // Bring the largest value to the front
        yield* flip(from, end - from); // Flip the unsorted part: it lands at the end
    }
};

/** Reverses the first `length` values starting at `from`. */
function* flip(from: number, length: number): Sub<void> {
    for (let i = 0; i < length / 2; i++) {
        yield swap(from + i, from + length - 1 - i);
    }
}
