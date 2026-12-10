import { SortingProvider } from "../SortingGenerator";
import { compare, swap } from "../instructions";

export const bubbleSort: SortingProvider = function* (from, to) {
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
	} while (swapped);
  }