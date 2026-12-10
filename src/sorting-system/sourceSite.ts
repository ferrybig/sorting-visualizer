/**
 * Where the last instruction was created. The `sortingSourceLines` Vite plugin
 * (vite.config.ts) rewrites every `compare(`, `swap(`, … call in the algorithm
 * files to `(__at("File.ts", 12), compare)(`, so the recorder can tell which
 * source line produced each step. The algorithm files themselves stay untouched.
 */
export const site = { file: "", line: 0 };

export function __at(file: string, line: number) {
	site.file = file;
	site.line = line;
}
