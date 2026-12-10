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
| `get(i)`, `getAdvanced(array, i)` | Returns the value itself. Only for algorithms that need it, like radix sort. |

Array 0 holds the input. Any other array number is an extra array of the same length that
starts empty and appears on screen the first time it is used (up to 16). An algorithm has to
end with everything back in array 0, in order.

Because compares and reads change nothing and a swap undoes itself, each run is recorded once
(`src/sorting-system/recorder.ts`) and can then be played forwards, backwards or scrubbed on the
timeline without snapshots. The recording stops at 1,000,000 operations, which only bogo sort reaches.

The source panel marks the line that produced each step. The algorithm files are not changed
for that: `vite-plugin-source-lines.ts` rewrites every `compare(`, `swap(`, … call at build time to
`(__at("File.ts", 12), compare)(`, which tells the recorder the file and line.

## Adding an algorithm

1. Add a file in `src/sorting-system/algoritms/` exporting a `SortingProvider`.
2. Add an entry for it in `src/catalog.ts` (name, facts, description, file name).

The test in `test/algorithms.test.ts` picks it up automatically.

`RadixSort.ts` shows `get` and moving values between two arrays. For stable algorithms set `stable: true`
in the catalog; the test then checks that equal values keep their order.

## Keys

Space play/pause, ← → step, Home/End jump, Esc back to the list, N new input. The timeline takes ← → and
Page Up/Down when focused.
