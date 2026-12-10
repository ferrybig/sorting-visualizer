import type { SortingProvider } from "./sorting-system/SortingGenerator";
import { binaryInsertionSort } from "./sorting-system/algoritms/BinaryInsertionSort";
import { bogoSort } from "./sorting-system/algoritms/BogoSort";
import { bubbleSort } from "./sorting-system/algoritms/BubbleSort";
import { bucketSort, BUCKETS } from "./sorting-system/algoritms/BucketSort";
import { cocktailSort } from "./sorting-system/algoritms/CocktailSort";
import { combSort } from "./sorting-system/algoritms/CombSort";
import { countingSort } from "./sorting-system/algoritms/CountingSort";
import { gnomeSort } from "./sorting-system/algoritms/GnomeSort";
import { heapSort } from "./sorting-system/algoritms/HeapSort";
import { insertionSort } from "./sorting-system/algoritms/InsertionSort";
import { introSort } from "./sorting-system/algoritms/IntroSort";
import { mergeSortInMemory } from "./sorting-system/algoritms/MergeSort";
import { mergeSortInPlace } from "./sorting-system/algoritms/MergeSortInPlace";
import { oddEvenSort } from "./sorting-system/algoritms/OddEvenSort";
import { pancakeSort } from "./sorting-system/algoritms/PancakeSort";
import { quickSort } from "./sorting-system/algoritms/QuickSort";
import { quickSortHoare } from "./sorting-system/algoritms/QuickSortHoare";
import { radixSort, RADIX } from "./sorting-system/algoritms/RadixSort";
import { selectionSort } from "./sorting-system/algoritms/SelectionSort";
import { shellSort } from "./sorting-system/algoritms/ShellSort";
import { timSort } from "./sorting-system/algoritms/TimSort";

const sources = import.meta.glob<string>("./sorting-system/algoritms/*.ts", {
	query: "?raw",
	import: "default",
	eager: true,
});

const WIKI = "https://en.wikipedia.org/wiki/";
export const STABLE_URL = `${WIKI}Sorting_algorithm#Stability`;

export interface AlgorithmEntry {
	/** Used in the URL. */
	id: string;
	name: string;
	run: SortingProvider;
	/** Plain text; `[words](url)` becomes a link. */
	description: string;
	/** Short facts shown under the name. "stable" is added from `stable`. */
	facts: string[];
	/** Equal values keep their order. Checked by the tests. */
	stable: boolean;
	/** File name in src/sorting-system/algoritms, shown as source. */
	file: string;
	wikipedia: string;
	/** Label for an extra array (lane 1 and up). */
	laneLabel?: (lane: number) => string;
	/**
	 * Left out of the ranking: never recorded in the background and never sets the
	 * bar scale. For bogo sort, whose run is so long it would flatten every other bar.
	 */
	unranked?: boolean;
}

export const algorithms: AlgorithmEntry[] = [
	{
		id: "bubbleSort", name: "Bubble sort", run: bubbleSort, file: "BubbleSort.ts", stable: true,
		facts: ["O(n²)", "in place"],
		wikipedia: `${WIKI}Bubble_sort`,
		description: "Walks the array and swaps each pair of neighbours that is out of order. Every pass carries the largest value still unsorted to the right end, so the sorted part grows from the right.",
	},
	{
		id: "cocktailSort", name: "Cocktail sort", run: cocktailSort, file: "CocktailSort.ts", stable: true,
		facts: ["O(n²)", "in place"],
		wikipedia: `${WIKI}Cocktail_shaker_sort`,
		description: "Bubble sort that also walks back from right to left. Small values stuck near the end no longer need one full pass per step to reach the front.",
	},
	{
		id: "oddEvenSort", name: "Odd-even sort", run: oddEvenSort, file: "OddEvenSort.ts", stable: true,
		facts: ["O(n²)", "in place"],
		wikipedia: `${WIKI}Odd%E2%80%93even_sort`,
		description: "Compares pairs (1,2), (3,4), … then pairs (0,1), (2,3), … and repeats. The pairs in one half-pass never touch each other, so on parallel hardware they could all be compared at the same moment.",
	},
	{
		id: "gnomeSort", name: "Gnome sort", run: gnomeSort, file: "GnomeSort.ts", stable: true,
		facts: ["O(n²)", "in place"],
		wikipedia: `${WIKI}Gnome_sort`,
		description: "One pointer walks forward while neighbours are in order. When it finds a pair out of order it swaps it and steps back, carrying the value left until it fits. Insertion sort with a single loop.",
	},
	{
		id: "insertionSort", name: "Insertion sort", run: insertionSort, file: "InsertionSort.ts", stable: true,
		facts: ["O(n²)", "in place", "fast on nearly sorted input"],
		wikipedia: `${WIKI}Insertion_sort`,
		description: "Keeps a sorted part on the left. Each next value is swapped leftwards until the value before it is smaller. Try it on the nearly sorted input.",
	},
	{
		id: "binaryInsertionSort", name: "Binary insertion sort", run: binaryInsertionSort, file: "BinaryInsertionSort.ts", stable: false,
		facts: ["O(n²) swaps", "O(n log n) compares", "in place"],
		wikipedia: `${WIKI}Insertion_sort#Variants`,
		description: `Insertion sort that finds the spot for each value with a [binary search](${WIKI}Binary_search) over the sorted part. Far fewer compares, but the value still has to be swapped there one slot at a time.`,
	},
	{
		id: "selectionSort", name: "Selection sort", run: selectionSort, file: "SelectionSort.ts", stable: false,
		facts: ["O(n²)", "in place", "at most n swaps"],
		wikipedia: `${WIKI}Selection_sort`,
		description: "Scans the unsorted part for the smallest value and swaps it to the front. Always does the same number of compares, whatever the input looks like.",
	},
	{
		id: "combSort", name: "Comb sort", run: combSort, file: "CombSort.ts", stable: false,
		facts: ["≈O(n log n) in practice", "in place"],
		wikipedia: `${WIKI}Comb_sort`,
		description: "Bubble sort over a gap that shrinks by a factor of 1.3 each pass. Large gaps move small values from the far end forward in a few big jumps.",
	},
	{
		id: "shellSort", name: "Shell sort", run: shellSort, file: "ShellSort.ts", stable: false,
		facts: ["≈O(n^1.3) with these gaps", "in place"],
		wikipedia: `${WIKI}Shellsort`,
		description: "Insertion sort over every gap from a fixed list (701, 301, 132, 57, 23, 10, 4, 1). By the time the gap is 1 the array is nearly sorted, which is where insertion sort is fast.",
	},
	{
		id: "heapSort", name: "Heap sort", run: heapSort, file: "HeapSort.ts", stable: false,
		facts: ["O(n log n) worst case", "in place"],
		wikipedia: `${WIKI}Heapsort`,
		description: "The array itself becomes a max-heap: the children of slot i are 2i+1 and 2i+2, and every parent is larger than its children. Building the heap sifts every non-leaf down; each sorting step then swaps the root — the largest value — to the end and sifts the new root down. Unlike quick sort, the worst case stays O(n log n) whatever the input.",
	},
	{
		id: "quickSort", name: "Quick sort, Lomuto", run: quickSort, file: "QuickSort.ts", stable: false,
		facts: ["O(n log n) average", "O(n²) worst", "in place"],
		wikipedia: `${WIKI}Quicksort#Lomuto_partition_scheme`,
		description: `Takes the last value as pivot. One pointer scans the range; every value smaller than the pivot is swapped back to a second pointer that marks where the smaller part ends. This is the [Lomuto partition scheme](${WIKI}Quicksort#Lomuto_partition_scheme). On already sorted input this pivot is the worst choice: try it.`,
	},
	{
		id: "quickSortHoare", name: "Quick sort, Hoare", run: quickSortHoare, file: "QuickSortHoare.ts", stable: false,
		facts: ["O(n log n) average", "O(n²) worst", "in place"],
		wikipedia: `${WIKI}Quicksort#Hoare_partition_scheme`,
		description: `Takes the middle value as pivot. Two pointers start at both ends and walk towards each other, each stopping at a value on the wrong side, and those two are swapped. The [Hoare partition scheme](${WIKI}Quicksort#Hoare_partition_scheme) does about three times fewer swaps than Lomuto, and the middle pivot copes well with sorted input.`,
	},
	{
		id: "introSort", name: "Introsort", run: introSort, file: "IntroSort.ts", stable: false,
		facts: ["O(n log n) worst case", "in place"],
		wikipedia: `${WIKI}Introsort`,
		description: `The sort behind C++ std::sort. Quick sort with a middle pivot and [Hoare partition](${WIKI}Quicksort#Hoare_partition_scheme), but when the recursion gets deeper than 2·log2(n) the range is finished with [heap sort](${WIKI}Heapsort), so an unlucky pivot can no longer cause O(n²). Ranges below 16 values are left to one final [insertion sort](${WIKI}Insertion_sort).`,
	},
	{
		id: "mergeSortInPlace", name: "Merge sort, in place", run: mergeSortInPlace, file: "MergeSortInPlace.ts", stable: true,
		facts: ["O(n log n) compares", "O(n²) swaps", "in place"],
		wikipedia: `${WIKI}Merge_sort#In-place_merge_sort`,
		description: "Sorts both halves, then merges them without extra memory: each value from the right half that belongs earlier is swapped all the way down to its spot.",
	},
	{
		id: "mergeSortInMemory", name: "Merge sort, two arrays", run: mergeSortInMemory, file: "MergeSort.ts", stable: true,
		facts: ["O(n log n)", "uses a second array"],
		wikipedia: `${WIKI}Merge_sort`,
		description: "Sorts both halves into the other array, then merges them back by always taking the smaller front value. Every level of the recursion moves the values to the other array and back.",
	},
	{
		id: "timSort", name: "Timsort", run: timSort, file: "TimSort.ts", stable: true,
		facts: ["O(n log n)", "O(n) on sorted input", "uses a second array"],
		wikipedia: `${WIKI}Timsort`,
		laneLabel: () => "temp",
		description: `Python's sort. Finds runs that are already in order, extends short runs with binary insertion sort, and merges runs from a stack so the merges stay balanced. A merge moves the shorter run to the temp array and merges back. When one run keeps winning it starts [galloping](${WIKI}Timsort#Galloping_mode_during_merge): an [exponential search](${WIKI}Exponential_search) that moves whole blocks at once. Below 64 values it is a single binary insertion sort; try 100 or more, or the nearly sorted input.`,
	},
	{
		id: "radixSort", name: "Radix sort", run: radixSort, file: "RadixSort.ts", stable: true,
		facts: ["O(n·k) for k digits", "no compares", "uses a second array"],
		wikipedia: `${WIKI}Radix_sort#Least_significant_digit`,
		description: `Never compares two values. Each pass is a [counting sort](${WIKI}Counting_sort) on one base-${RADIX} digit, starting with the last one. First it reads every value and counts how often each digit occurs, which tells where the group for each digit starts. Then it moves every value to the other array, straight into its group. Values within a group keep their order, so after the pass for the leftmost digit everything is in order.`,
	},
	{
		id: "countingSort", name: "Counting sort", run: countingSort, file: "CountingSort.ts", stable: true,
		facts: ["O(n + k) for k distinct values", "no compares", "uses a second array"],
		wikipedia: `${WIKI}Counting_sort`,
		laneLabel: () => "sorted",
		description: "Never compares two values. It reads every value once and counts how often each value occurs, which tells where the group for each value starts in the output. Then it moves every value to the second array, straight into its group. Values within a group keep their order, so the result is stable.",
	},
	{
		id: "bucketSort", name: "Bucket sort", run: bucketSort, file: "BucketSort.ts", stable: true,
		facts: ["O(n) average on uniform values", "uses extra arrays"],
		wikipedia: `${WIKI}Bucket_sort`,
		laneLabel: (lane) => `bucket ${lane}`,
		description: `Each value is moved to the array of its bucket — value × ${BUCKETS} ÷ (max + 1) — so similar values land together. Every bucket is then sorted with [insertion sort](${WIKI}Insertion_sort) and the buckets are copied back in order. With values spread evenly, as in the random input, every bucket stays small.`,
	},
	{
		id: "pancakeSort", name: "Pancake sort", run: pancakeSort, file: "PancakeSort.ts", stable: false,
		facts: ["O(n²)", "in place", "only flips prefixes"],
		wikipedia: `${WIKI}Pancake_sorting`,
		description: "The only allowed move is flipping the top of the stack: reversing the first k values. To sort, the largest value of the unsorted part is flipped to the front, and flipping the whole unsorted part then drops it at the end, where it stays.",
	},
	{
		id: "bogoSort", name: "Bogo sort", run: bogoSort, file: "BogoSort.ts", stable: false,
		facts: ["O(n·n!) average", "may never finish"],
		wikipedia: `${WIKI}Bogosort`,
		description: bogoSort.description ?? "",
		unranked: true,
	},
];

export function sourceOf(file: string): string {
	return sources[`./sorting-system/algoritms/${file}`] ?? "";
}

export function findAlgorithm(id: string | null): AlgorithmEntry | null {
	return algorithms.find((a) => a.id === id) ?? null;
}
