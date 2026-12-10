import { SortingProvider } from "../SortingGenerator";
import { compare, swap } from "../instructions";

export const shellSort: SortingProvider = function* (from, to) {
    const gaps = [701, 301, 132, 57, 23, 10, 4, 1];
    for (const gap of gaps) {
        for (let i = from + gap; i < to; i++) {
            let j = i;
            for (; j >= from + gap && (yield compare(j, j - gap)) < 0; j -= gap) {
                yield swap(j, j - gap);
            }
        }
    }
};