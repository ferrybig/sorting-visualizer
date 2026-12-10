import type { Plugin } from "vite";

const ALGORITHM_FILE = /\/src\/sorting-system\/algoritms\/([^/]+\.ts)$/;
const CALL = /(?<![\w$.])(compareAdvanced|swapAdvanced|getAdvanced|compare|swap|get)\(/g;

/** Tags every instruction call in the algorithm files with its file and line. See sourceSite.ts. */
export function sortingSourceLines(): Plugin {
	return {
		name: "sorting-source-lines",
		enforce: "pre",
		transform(code, id) {
			const [path, query] = id.split("?");
			const match = ALGORITHM_FILE.exec(path);
			if (query || !match) return;
			const file = JSON.stringify(match[1]);
			const lines = code.split("\n").map((line, i) => line.replace(CALL, (_, name) => `(__at(${file}, ${i + 1}), ${name})(`));
			// Prepended on line 1 itself, so every line number stays the same
			return { code: `import { __at } from "../sourceSite"; ${lines.join("\n")}`, map: null };
		},
	};
}
