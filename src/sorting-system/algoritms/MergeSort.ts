import { SortingGenerator } from "../SortingGenerator";
import { compareAdvanced, swapAdvanced } from "../instructions";
import { ArrayPointer } from "../microinstructions";

export const mergeSortInMemory = function* (from: number, to: number, fromArray: ArrayPointer, toArray = fromArray): SortingGenerator {
    const length = to - from;
    // An array with the length of 1 or smaller is always sorted
    if (length < 1) {
        return;
    } else if (length == 1) {
        if (fromArray != toArray) {
            yield swapAdvanced(fromArray, from, toArray, from);
        }
        return;
    }

    // divide
    const split = from + Math.floor(length / 2);
    yield* mergeSortInMemory(from, split, fromArray, toArray === 0 ? 1 : 0);
    yield* mergeSortInMemory(split, to, fromArray, toArray === 0 ? 1 : 0);
    // The halves were sorted into the other array, merge them back into toArray
    yield* mergeInMemory(from, to, split, toArray === 0 ? 1 : 0);
};

export function* mergeInMemory(from: number, to: number, split: number, fromArray: ArrayPointer): SortingGenerator {
    const toArray: ArrayPointer = fromArray === 0 ? 1 : 0
    let a = from;
    let b = split;
    let newIndex = from;
    while (a < split && b < to) {
        if ((yield compareAdvanced(fromArray, a, fromArray, b)) <= 0) {
            yield swapAdvanced(fromArray, a, toArray, newIndex);
            newIndex++;
            a++;
        } else {
            yield swapAdvanced(fromArray, b, toArray, newIndex);
            newIndex++;
            b++;
        }
    }
    for (; a < split; a++) {
        yield swapAdvanced(fromArray, a, toArray, newIndex);
        newIndex++;
    }
    for (; b < to; b++) {
        yield swapAdvanced(fromArray, b, toArray, newIndex);
        newIndex++;
    }
}