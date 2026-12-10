import { defineConfig } from "vite";
import { sortingSourceLines } from "./vite-plugin-source-lines.ts";

export default defineConfig({
	// Relative asset URLs, so the built `dist` folder works from any path on any host
	base: "./",
	build: {
		// Never inline fonts as data: URLs (Vite does that below 4 KB), so the CSP can stay at font-src 'self'
		assetsInlineLimit: (file) => (file.endsWith(".woff2") || file.endsWith(".woff") ? false : undefined),
	},
	plugins: [sortingSourceLines()],
});
