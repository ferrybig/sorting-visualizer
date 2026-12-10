import { SortingProvider } from "../SortingGenerator";
import { compare, swap } from "../instructions";

export const selectionSort: SortingProvider = function* (from, to) {
    for (let i = from; i < to - 1; i++) {
        let smallestIndex = i;
        for (let j = i + 1; j < to; j++) {
            if ((yield compare(smallestIndex, j)) > 0) {
                smallestIndex = j;
            }
        }
        if (smallestIndex !== i) {
            yield swap(smallestIndex, i);
        }
    }
};