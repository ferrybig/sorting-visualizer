import { SortingProvider } from "../SortingGenerator";
import { compare, swap } from "../instructions";

export const gnomeSort: SortingProvider = function* (from, to) {
    let pos = from;
    while (pos < to) {
        if (pos === from || (yield compare(pos, pos - 1)) >= 0) {
            pos = pos + 1;
        } else {
            yield swap(pos, pos - 1);
            pos = pos - 1;
        }
    }
};