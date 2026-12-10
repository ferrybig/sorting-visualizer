import { SortingProvider } from "../SortingGenerator";
import { Instruction, compare, swap } from "../instructions";

type Sub<T> = Generator<Instruction, T, number>;

/**
 * Heapsort. The array itself is the heap: the children of slot i are 2i+1 and
 * 2i+2 (counted from the start of the heap), and every parent is larger than
 * its children. Building the heap sifts every non-leaf down, from the last one
 * up to the root. Then each step swaps the root — the largest value — to the
 * end of the heap and sifts the new root down in the part that shrank.
 */
export const heapSort: SortingProvider = function* (from, to) {
    const n = to - from;
    if (n < 2) {
        return; // An array with the length of 1 or smaller is always sorted
    }
    // Build the heap, starting at the last slot that has children
    for (let i = from + Math.floor(n / 2) - 1; i >= from; i--) {
        yield* siftDown(from, i, to);
    }
    // Swap the root to the end of the unsorted part, then shrink the heap
    for (let end = to - 1; end > from; end--) {
        yield swap(from, end);
        yield* siftDown(from, from, end);
    }
};

/** Lets the value at slot `root` sink down until both its children are smaller. The heap occupies base..end. */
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
