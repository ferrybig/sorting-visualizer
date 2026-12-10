import { Instruction } from "./instructions";
import { ArrayPointer } from "./microinstructions";

export type SortingGenerator = Generator<Instruction, void, number>;
export interface SortingProvider {
	(start: number, end: number, array: ArrayPointer): SortingGenerator
	description?: string
}
