import { SortingProvider } from "../SortingGenerator";
import { compare, swap } from "../instructions";

export const binaryInsertionSort: SortingProvider = function* (from, to) {
    for (let i = from + 1; i < to; i++) {
        let low = from;
        let high = i;
        while (low < high - 1) {
            const mid = low + Math.floor((high - low) / 2);
            if ((yield compare(i, mid)) > 0) {
                low = mid;
            } else {
                high = mid;
            }
        }
        for (let k = i; k > high; k--) {
            yield swap(k, k - 1);
        }
        if ((yield compare(high, low)) < 0) {
            yield swap(high, low);
        }
    }
};