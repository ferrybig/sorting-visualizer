import { sourceOf } from "../catalog";
import { EMPTY, OP_COMPARE, OP_GET, type Player, type Recording } from "../sorting-system/recorder";

interface FileView {
	code: DocumentFragment | null;
	lines: HTMLElement[];
	tab: HTMLButtonElement;
}

/**
 * Shows the algorithm's source like a debugger paused on a line: the line that
 * produced the current step is marked, and a status line says what it did.
 * When the step came from another file (Timsort's helpers, say), that file's
 * tab opens.
 */
export class SourceView {
	private files = new Map<string, FileView>();
	private shown: string | null = null;
	private current: HTMLElement | null = null;
	private rec: Recording | null = null;

	constructor(
		private readonly tabs: HTMLElement,
		private readonly pre: HTMLElement,
		private readonly status: HTMLElement,
		private readonly fileName: HTMLElement,
	) {}

	load(rec: Recording, mainFile: string) {
		this.rec = rec;
		this.files.clear();
		this.shown = null;
		this.current = null;
		const names = [mainFile, ...rec.files.filter((f) => f && f !== mainFile)];
		this.tabs.replaceChildren(
			...names.map((name) => {
				const tab = document.createElement("button");
				tab.type = "button";
				tab.className = "tab";
				tab.textContent = name.replace(/\.ts$/, "");
				tab.addEventListener("click", () => this.show(name));
				this.files.set(name, { code: null, lines: [], tab });
				return tab;
			}),
		);
		this.tabs.hidden = names.length < 2;
		this.show(mainFile);
	}

	private build(name: string, view: FileView) {
		const fragment = document.createDocumentFragment();
		sourceOf(name)
			.replace(/\t/g, "    ")
			.replace(/\n$/, "")
			.split("\n")
			.forEach((text, i) => {
				const line = document.createElement("span");
				line.className = "line";
				const number = document.createElement("span");
				number.className = "line__no";
				number.textContent = String(i + 1);
				const code = document.createElement("span");
				code.className = "line__code";
				code.textContent = text || " ";
				line.append(number, code, "\n");
				view.lines.push(line);
				fragment.append(line);
			});
		view.code = fragment;
	}

	private show(name: string) {
		if (this.shown === name) return;
		const view = this.files.get(name);
		if (!view) return;
		if (!view.code) this.build(name, view);
		// The fragment empties when inserted, so keep the lines and re-append them
		this.pre.replaceChildren(...view.lines);
		this.shown = name;
		this.fileName.textContent = `src/sorting-system/algoritms/${name}`;
		for (const [other, { tab }] of this.files) tab.setAttribute("aria-pressed", String(other === name));
	}

	/** Marks the line of the step that was just played (or, at the start, the first step). */
	update(player: Player, laneName: (lane: number) => string) {
		const rec = this.rec;
		if (!rec) return;
		this.current?.classList.remove("is-current");
		this.current = null;
		if (rec.length === 0) {
			this.status.textContent = "Nothing to do";
			return;
		}
		const atStart = player.cursor === 0;
		const op = atStart ? 0 : player.cursor - 1;
		const file = rec.files[rec.siteFile[op]];
		const lineNo = rec.siteLine[op];
		if (file && this.files.has(file)) this.show(file);
		const line = file === this.shown ? this.files.get(file)?.lines[lineNo - 1] : undefined;
		if (line) {
			line.classList.add("is-current");
			this.current = line;
			this.scrollTo(line);
		}
		const where = lineNo ? `${file}:${lineNo}` : "";
		this.status.textContent = `${atStart ? "Next" : "Did"} ${describe(rec, player, op, laneName)}${where ? `  ·  ${where}` : ""}`;
	}

	private scrollTo(line: HTMLElement) {
		const pre = this.pre;
		const top = line.offsetTop - pre.offsetTop;
		const margin = pre.clientHeight * 0.25;
		if (top < pre.scrollTop + margin || top > pre.scrollTop + pre.clientHeight - margin) {
			pre.scrollTop = Math.max(0, top - pre.clientHeight / 2);
		}
	}
}

/** One step in words, e.g. "compare a[3] = 12 with a[4] = 40 → -1". */
function describe(rec: Recording, player: Player, op: number, laneName: (lane: number) => string): string {
	const cell = (lane: number, index: number) => `${lane === 0 ? "a" : laneName(lane).replace(/\s+/g, "")}[${index}]`;
	const range = (lane: number, index: number, size: number) =>
		size === 1 ? cell(lane, index) : `${cell(lane, index).slice(0, -1)}..${index + size - 1}]`;
	const valueAt = (lane: number, index: number) => {
		const item = player.lanes[lane][index];
		return item === EMPTY ? "empty" : String(rec.values[item]);
	};
	const la = rec.laneA[op];
	const lb = rec.laneB[op];
	const ia = rec.indexA[op];
	const ib = rec.indexB[op];
	const size = rec.size[op];
	if (rec.kind[op] === OP_COMPARE) {
		return `compare ${cell(la, ia)} = ${valueAt(la, ia)} with ${cell(lb, ib)} = ${valueAt(lb, ib)} → ${rec.result[op]}`;
	}
	if (rec.kind[op] === OP_GET) {
		return `get ${cell(la, ia)} → ${valueAt(la, ia)}`;
	}
	const moved = rec.moves[op + 1] - rec.moves[op];
	if (moved > 0) {
		const count = size === 1 ? "" : `${size} values `;
		// After the step the values sit in the slots that were empty before it
		const filledIsA = player.cursor > op ? player.lanes[la][ia] !== EMPTY : player.lanes[la][ia] === EMPTY;
		const [from, to] = filledIsA ? [[lb, ib], [la, ia]] : [[la, ia], [lb, ib]];
		return `move ${count}${range(from[0], from[1], size)} → ${range(to[0], to[1], size)}`;
	}
	return `swap ${range(la, ia, size)} ⇄ ${range(lb, ib, size)}`;
}
