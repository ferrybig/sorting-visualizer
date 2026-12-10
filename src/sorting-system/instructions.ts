import { ArrayPointer } from "./microinstructions";

export type Instruction =
	| readonly ["compare", number, number, ArrayPointer, ArrayPointer]
	| readonly ["swap", number, number, ArrayPointer, ArrayPointer, number]
	| readonly ["get", number, ArrayPointer];

export function compare(srcIndex: number, dstIndex: number): Instruction {
	return ["compare", srcIndex, dstIndex, 0, 0] as const;
}
export function compareAdvanced(src: ArrayPointer, srcIndex: number, dst: ArrayPointer, dstIndex: number): Instruction {
	return ["compare", srcIndex, dstIndex, src, dst] as const;
}
export function swap(srcIndex: number, dstIndex: number): Instruction {
	return ["swap", srcIndex, dstIndex, 0, 0, 1] as const;
}
export function swapAdvanced(src: ArrayPointer, srcIndex: number, dst: ArrayPointer, dstIndex: number, length: number = 1): Instruction {
	return ["swap", srcIndex, dstIndex, src, dst, length] as const;
}
/** Reads the value in a slot. Only for algorithms that need the value itself, like radix sort. */
export function get(index: number): Instruction {
	return ["get", index, 0] as const;
}
export function getAdvanced(src: ArrayPointer, index: number): Instruction {
	return ["get", index, src] as const;
}
