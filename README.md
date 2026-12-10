# Sorting, one swap at a time

Watch sorting algorithms compare, swap and move values between arrays. Started as a
[CodePen](https://codepen.io/ferrybig/pen/OJbZvwO) in 2021 (original source in `codepen/`).

```sh
npm install
npm run dev      # local dev server
npm test         # every algorithm must sort every input shape
npm run build    # static site in dist/, host it from any folder
```

## How it works

An algorithm is a generator that never touches the values. It `yield`s instructions and
gets answers back:

| Instruction | Does |
| --- | --- |
| `compare(i, j)` | Compares slot `i` and `j` of array 0. Returns `-1`, `0` or `1`. |
| `swap(i, j)` | Swaps slot `i` and `j` of array 0. |
| `compareAdvanced(arrayA, i, arrayB, j)` | Compare across arrays. |
| `swapAdvanced(arrayA, i, arrayB, j, length = 1)` | Swaps a block of `length` slots between arrays. Swapping with empty slots is a move. |

Array 0 holds the input. Any other array number is an extra array of the same length that
starts empty and appears on screen the first time it is used (up to 16). An algorithm has to
end with everything back in array 0, in order.

Because a compare changes nothing and a swap undoes itself, each run is recorded once
(`src/sorting-system/recorder.ts`) and can then be played forwards, backwards or scrubbed on the
timeline without snapshots. The recording stops at 1,000,000 operations, which only bogo sort reaches.

## Adding an algorithm

1. Add a file in `src/sorting-system/algoritms/` exporting a `SortingProvider`.
2. Add an entry for it in `src/catalog.ts` (name, facts, description, file name).

The test in `test/algorithms.test.ts` picks it up automatically.

A bucket sort, for example, would `swapAdvanced(0, i, bucket, nextFree[bucket])` each value into
array 1…k after comparing it, then move the buckets back into array 0 in order.

## Keys

Space play/pause, ← → step, Home/End jump, N new input. The timeline takes ← → and
Page Up/Down when focused.
