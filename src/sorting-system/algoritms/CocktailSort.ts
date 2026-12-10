import { SortingProvider } from "../SortingGenerator";
import { compare, swap } from "../instructions";

export const cocktailSort: SortingProvider = function* (from, to) {
    let swapped: boolean;
    do {
        swapped = false;
        to -= 1; // decrement by 1 EACH loop, as we know the last element will be in place
        for (let j = from; j < to; j++) {
            if ((yield compare(j, j + 1)) > 0) {
                yield swap(j, j + 1);
                swapped = true;
            }
        }
        if (!swapped) {
            break;
        }
        swapped = false;
        from += 1; // increment by 1 EACH loop, as we know the first element will be in place
        for (let j = to - 1; j >= from; j--) {
            if ((yield compare(j, j - 1)) < 0) {
                yield swap(j, j - 1);
                swapped = true;
            }
        }
    } while (swapped);
};