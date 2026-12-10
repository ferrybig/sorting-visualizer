import { SortingProvider } from "../SortingGenerator";
import { compare, swap } from "../instructions";

export const oddEvenSort: SortingProvider = function* (from, to) {
    let swapped: boolean;
    do {
        swapped = false;
        for (let j = from + 1; j + 1 < to; j += 2) {
            if ((yield compare(j, j + 1)) > 0) {
                yield swap(j, j + 1);
                swapped = true;
            }
        }
        for (let j = from; j + 1 < to; j += 2) {
            if ((yield compare(j, j + 1)) > 0) {
                yield swap(j, j + 1);
                swapped = true;
            }
        }
    } while (swapped);
};