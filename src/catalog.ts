import type { SortingProvider } from "./sorting-system/SortingGenerator";
import { binaryInsertionSort } from "./sorting-system/algoritms/BinaryInsertionSort";
import { bogoSort } from "./sorting-system/algoritms/BogoSort";
import { bubbleSort } from "./sorting-system/algoritms/BubbleSort";
import { cocktailSort } from "./sorting-system/algoritms/CocktailSort";
import { combSort } from "./sorting-system/algoritms/CombSort";
import { gnomeSort } from "./sorting-system/algoritms/GnomeSort";
import { insertionSort } from "./sorting-system/algoritms/InsertionSort";
import { mergeSortInMemory } from "./sorting-system/algoritms/MergeSort";
import { mergeSortInPlace } from "./sorting-system/algoritms/MergeSortInPlace";
import { oddEvenSort } from "./sorting-system/algoritms/OddEvenSort";
import { quickSort } from "./sorting-system/algoritms/QuickSort";
import { selectionSort } from "./sorting-system/algoritms/SelectionSort";
import { shellSort } from "./sorting-system/algoritms/ShellSort";
import { timSort } from "./sorting-system/algoritms/TimSort";

const sources = import.meta.glob<string>("./sorting-system/algoritms/*.ts", {
	query: "?raw",
	import: "default",
	eager: true,
});

export interface AlgorithmEntry {
	/** Used in the URL. */
	id: string;
	name: string;
	run: SortingProvider;
	description: string;
	/** Short facts shown under the name. */
	facts: string[];
	/** File name in src/sorting-system/algoritms, shown as source. */
	file: string;
	/** Skipped when costing every algorithm for the list unless the input is this small. */
	maxSizeForCosting?: number;
}

function entry(
	id: string,
	name: string,
	run: SortingProvider,
	file: string,
	facts: string[],
	description: string,
	extra: Partial<AlgorithmEntry> = {},
): AlgorithmEntry {
	return { id, name, run, file, facts, description: run.description ?? description, ...extra };
}

export const algorithms: AlgorithmEntry[] = [
	entry("bubbleSort", "Bubble sort", bubbleSort, "BubbleSort.ts", ["O(n²)", "in place", "stable"],
		"Walks the array and swaps each pair of neighbours that is out of order. Every pass carries the largest value still unsorted to the right end, so the sorted part grows from the right."),
	entry("cocktailSort", "Cocktail sort", cocktailSort, "CocktailSort.ts", ["O(n²)", "in place", "stable"],
		"Bubble sort that also walks back from right to left. Small values stuck near the end no longer need one full pass per step to reach the front."),
	entry("oddEvenSort", "Odd-even sort", oddEvenSort, "OddEvenSort.ts", ["O(n²)", "in place", "stable"],
		"Compares pairs (1,2), (3,4), … then pairs (0,1), (2,3), … and repeats. The pairs in one half-pass never touch each other, so on parallel hardware they could all be compared at the same moment."),
	entry("gnomeSort", "Gnome sort", gnomeSort, "GnomeSort.ts", ["O(n²)", "in place", "stable"],
		"One pointer walks forward while neighbours are in order. When it finds a pair out of order it swaps it and steps back, carrying the value left until it fits. Insertion sort with a single loop."),
	entry("insertionSort", "Insertion sort", insertionSort, "InsertionSort.ts", ["O(n²)", "in place", "stable", "fast on nearly sorted input"],
		"Keeps a sorted part on the left. Each next value is swapped leftwards until the value before it is smaller. Try it on the nearly sorted input."),
	entry("binaryInsertionSort", "Binary insertion sort", binaryInsertionSort, "BinaryInsertionSort.ts", ["O(n²) swaps", "O(n log n) compares", "in place"],
		"Insertion sort that finds the spot for each value by binary search over the sorted part. Far fewer compares, but the value still has to be swapped there one slot at a time."),
	entry("selectionSort", "Selection sort", selectionSort, "SelectionSort.ts", ["O(n²)", "in place", "at most n swaps"],
		"Scans the unsorted part for the smallest value and swaps it to the front. Always does the same number of compares, whatever the input looks like."),
	entry("combSort", "Comb sort", combSort, "CombSort.ts", ["≈O(n log n) in practice", "in place"],
		"Bubble sort over a gap that shrinks by a factor of 1.3 each pass. Large gaps move small values from the far end forward in a few big jumps."),
	entry("shellSort", "Shell sort", shellSort, "ShellSort.ts", ["≈O(n^1.3) with these gaps", "in place"],
		"Insertion sort over every gap from a fixed list (701, 301, 132, 57, 23, 10, 4, 1). By the time the gap is 1 the array is nearly sorted, which is where insertion sort is fast."),
	entry("quickSort", "Quick sort", quickSort, "QuickSort.ts", ["O(n log n) average", "O(n²) worst", "in place"],
		"Takes the last value as pivot, moves everything smaller to the left of it, then sorts both sides the same way. On already sorted input this pivot is the worst choice: try it."),
	entry("mergeSortInPlace", "Merge sort, in place", mergeSortInPlace, "MergeSortInPlace.ts", ["O(n log n) compares", "O(n²) swaps", "in place"],
		"Sorts both halves, then merges them without extra memory: each value from the right half that belongs earlier is swapped all the way down to its spot."),
	entry("mergeSortInMemory", "Merge sort, two arrays", mergeSortInMemory, "MergeSort.ts", ["O(n log n)", "uses a second array"],
		"Sorts both halves into the other array, then merges them back by always taking the smaller front value. Every level of the recursion moves the values to the other array and back."),
	entry("timSort", "Tim sort, simplified", timSort, "TimSort.ts", ["O(n log n)", "uses a second array"],
		"Insertion sort on runs of 32, then merges runs of 32, 64, 128, … bottom up. Each merge pass moves every value to the other array. The real Tim sort also finds runs that are already in order."),
	entry("bogoSort", "Bogo sort", bogoSort, "BogoSort.ts", ["O(n·n!) average", "may never finish"],
		"", { maxSizeForCosting: 8 }),
];

export function sourceOf(entry: AlgorithmEntry): string {
	return sources[`./sorting-system/algoritms/${entry.file}`] ?? "";
}

export function findAlgorithm(id: string | null): AlgorithmEntry {
	return algorithms.find((a) => a.id === id) ?? algorithms.find((a) => a.id === "mergeSortInMemory")!;
}
