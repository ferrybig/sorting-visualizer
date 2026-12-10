import { SortingProvider } from "../SortingGenerator";
import { compare, swap } from "../instructions";

export const bogoSort: SortingProvider = function* (from, to) {
    while (true) {
        let isSorted = true;
        for (let i = from + 1; i < to; i++) {
            if ((yield compare(i - 1, i)) > 0) {
                isSorted = false;
                break;
            }
        }
        if (isSorted) {
            return;
        }
        for (let i = from; i < to - 1; i++) {
            const index = Math.floor(Math.random() * (to - from - i)) + i;
            yield swap(index, i);
        }
    }
};
bogoSort.description = "A joke of a sorting algorithm. It shuffles the array until it is sorted. It is not guaranteed to ever finish.";