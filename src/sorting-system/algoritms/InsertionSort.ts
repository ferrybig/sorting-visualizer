import { SortingProvider } from "../SortingGenerator";
import { compare, swap } from "../instructions";

export const insertionSort: SortingProvider = function* (from, to) {
    for (let i = from + 1; i < to; i++) {
        for (let j = i; j > from && (yield compare(j, j - 1)) < 0; j--) {
            yield swap(j, j - 1);
        }
    }
};