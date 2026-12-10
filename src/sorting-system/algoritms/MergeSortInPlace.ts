import { SortingProvider } from "../SortingGenerator";
import { compare, swap } from "../instructions";

export const mergeSortInPlace: SortingProvider = function* (from, to) {
	const length = to - from;
	if (length <= 1) {
		return; // An array with the length of 1 or smaller is always sorted
	}
	// divide
	const split = from + Math.floor(length / 2);
	yield* mergeSortInPlace(from, split, 0);
	yield* mergeSortInPlace(split, to, 0);
	let start = from;
	let mid = split;
	let start2 = split;
	while (start < mid && start2 < to) {
		// If element 1 is in right place
		if ((yield compare(start, start2)) <= 0) {
			start++;
		} else {
			let index = start2;

			// Shift all the elements between element 1
			// element 2, right by 1.
			while (index != start) {
				yield swap(index - 1, index);
				index--;
			}
			yield swap(start, index);

			// Update all the pointers
			start++;
			mid++;
			start2++;
		}
	}
};
