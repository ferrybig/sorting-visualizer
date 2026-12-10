import { SortingProvider } from "../SortingGenerator";
import { compare, swap } from "../instructions";

function newgap(gap: number): number {
    gap = Math.floor((gap * 10) / 13);
    if (gap == 9 || gap == 10) gap = 11;
    if (gap < 1) gap = 1;
    return gap;
}

export const combSort: SortingProvider = function* (from, to) {
    let gap = to - from;
    while (true) {
        gap = newgap(gap);
        let swapped = false;
        for (let i = from; i < to - gap; i++) {
            const j = i + gap;
            if ((yield compare(i, j)) > 0) {
                yield swap(i, j);
                swapped = true;
            }
        }
        if (gap === 1 && !swapped) break;
    }
};