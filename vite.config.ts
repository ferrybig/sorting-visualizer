import { defineConfig } from "vite";
import { sortingSourceLines } from "./vite-plugin-source-lines.ts";

export default defineConfig({
	// Relative asset URLs, so the built `dist` folder works from any path on any host
	base: "./",
	plugins: [sortingSourceLines()],
});
