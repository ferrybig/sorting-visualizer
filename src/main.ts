import "@fontsource-variable/sofia-sans-extra-condensed";
import "./style.css";
import { algorithms, findAlgorithm, STABLE_URL, type AlgorithmEntry } from "./catalog";
import { makeInput, newSeed, shapes, sizes, type Shape } from "./inputs";
import { MAX_OPS, Player, record, type Recording } from "./sorting-system/recorder";
import { Sound } from "./view/sound";
import { SourceView } from "./view/source";
import { marksFor, Stage, type Mark } from "./view/stage";
import { Strip } from "./view/strip";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** How many of the latest operations stay highlighted while playing fast. */
const TRAIL = 24;
/** Cap per frame, so the highest speed never freezes the page. */
const MAX_OPS_PER_FRAME = 4000;

const INDEX_TEXT =
	"Pick one to watch it sort. They all get the same input; each strip is a whole run from start to end, " +
	"pale where the algorithm compares or reads, cyan where it swaps, violet where it moves values to another array. " +
	"The number is how many operations it took.";

const state = {
	algorithm: null as AlgorithmEntry | null,
	size: 64,
	shape: "random" as Shape,
	seed: newSeed(),
	speedSlider: 40,
	playing: false,
};

let values: number[] = [];
let inputKey = "";
const recordings = new Map<string, Recording>();
let rec: Recording | null = null;
let player: Player | null = null;
let costing = 0;
let lastMarks = new Map<number, Mark>();

const app = $("app");
const stage = new Stage($("stage"));
const sound = new Sound();
const strip = new Strip($<HTMLCanvasElement>("strip"), (op, dragging) => {
	$("stage").classList.toggle("is-scrubbing", dragging);
	jump(op);
});
const source = new SourceView($("source-tabs"), $("source"), $("source-status"), $("source-file"));

// ---- URL: #algo=mergeSortInMemory&n=64&shape=random&seed=123, no algo = the list ----

function hashFor(algorithm: AlgorithmEntry | null) {
	const params = new URLSearchParams();
	if (algorithm) params.set("algo", algorithm.id);
	params.set("n", String(state.size));
	params.set("shape", state.shape);
	params.set("seed", String(state.seed));
	return `#${params}`;
}

function readHash() {
	const params = new URLSearchParams(location.hash.slice(1));
	state.algorithm = findAlgorithm(params.get("algo"));
	const n = Number(params.get("n"));
	if (sizes.includes(n)) state.size = n;
	const shape = params.get("shape");
	if (shape && shape in shapes) state.shape = shape as Shape;
	const seed = Number(params.get("seed"));
	if (params.has("seed") && Number.isFinite(seed)) state.seed = seed;
}

/** Input changes replace the history entry, picking an algorithm adds one so Back returns to the list. */
function replaceHash() {
	history.replaceState(null, "", hashFor(state.algorithm));
	updateLinks();
}

function route() {
	readHash();
	$<HTMLSelectElement>("size").value = String(state.size);
	$<HTMLSelectElement>("shape").value = state.shape;
	const key = `${state.size}/${state.shape}/${state.seed}`;
	if (key !== inputKey) loadInput();
	if (state.algorithm) showDetail(state.algorithm);
	else showIndex();
	replaceHash();
}

// ---- Speed ----

function opsPerSecond() {
	return Math.round(10 ** ((state.speedSlider / 100) * 4)); // 1 … 10 000
}

function applySpeed() {
	const speed = opsPerSecond();
	$("speed-out").textContent = `${speed.toLocaleString("en")} / s`;
	// Slow enough to watch a value travel, fast enough to keep up with the next step
	const seconds = Math.min(0.45, Math.max(0.09, 1.6 / speed));
	$("stage").style.setProperty("--t", `${seconds}s`);
}

// ---- Input and recordings ----

function loadInput() {
	inputKey = `${state.size}/${state.shape}/${state.seed}`;
	values = makeInput(state.size, state.shape, state.seed);
	recordings.clear();
	rec = null;
	player = null;
	buildLists();
	costAll();
}

function recordingFor(entry: AlgorithmEntry): Recording {
	let found = recordings.get(entry.id);
	if (!found) {
		found = record(entry.run, values);
		recordings.set(entry.id, found);
		updateLists();
	}
	return found;
}

function skipsCosting(entry: AlgorithmEntry) {
	return !!entry.maxSizeForCosting && state.size > entry.maxSizeForCosting;
}

/** Records every algorithm on the current input in the background, for the lists. */
function costAll() {
	const run = ++costing;
	const queue = algorithms.filter((a) => !recordings.has(a.id) && !skipsCosting(a));
	const next = () => {
		if (run !== costing) return;
		const entry = queue.shift();
		if (!entry) return;
		recordingFor(entry);
		setTimeout(next, 0);
	};
	setTimeout(next, 0);
}

// ---- The two algorithm lists: the index page and the ranking next to a run ----

interface Row {
	entry: AlgorithmEntry;
	links: HTMLAnchorElement[];
	costs: HTMLElement[];
	bars: HTMLElement[];
	strip: Strip;
	stripShown: Recording | null;
}
let rows: Row[] = [];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) {
	const node = document.createElement(tag);
	node.className = className;
	if (text !== undefined) node.textContent = text;
	return node;
}

function buildLists() {
	const indexList = $("index-list");
	const sideList = $("algos");
	indexList.replaceChildren();
	sideList.replaceChildren();
	rows = algorithms.map((entry) => {
		// Index page: name and facts, the run as a strip, the cost
		const big = el("a", "entry");
		const head = el("span", "entry__head");
		head.append(el("span", "entry__name", entry.name), el("span", "entry__facts", factsOf(entry).join(" · ")));
		const canvas = el("canvas", "strip strip--mini");
		canvas.setAttribute("aria-hidden", "true");
		const bigCost = el("span", "entry__cost");
		const bigBar = el("span", "algo__bar");
		big.append(head, canvas, bigCost, bigBar);
		indexList.append(wrap(big));

		// Next to a run: compact ranking
		const small = el("a", "algo");
		const smallCost = el("span", "algo__cost");
		const smallBar = el("span", "algo__bar");
		small.append(el("span", "algo__name", entry.name), smallCost, smallBar);
		sideList.append(wrap(small));

		return { entry, links: [big, small], costs: [bigCost, smallCost], bars: [bigBar, smallBar], strip: new Strip(canvas), stripShown: null };
	});
	updateLinks();
	updateLists();
}

function wrap(child: HTMLElement) {
	const li = document.createElement("li");
	li.append(child);
	return li;
}

function updateLinks() {
	for (const row of rows) {
		for (const link of row.links) {
			link.href = hashFor(row.entry);
			if (row.entry === state.algorithm) link.setAttribute("aria-current", "page");
			else link.removeAttribute("aria-current");
		}
	}
	$<HTMLAnchorElement>("crumb").href = hashFor(null);
}

function updateLists() {
	let max = 1;
	for (const r of recordings.values()) if (!r.truncated && !r.error) max = Math.max(max, r.totalOps);
	for (const row of rows) {
		const r = recordings.get(row.entry.id);
		// Gave up, or too slow to even try: same mark either way
		const endless = r ? r.truncated : skipsCosting(row.entry);
		const text = r?.error ? "error" : endless ? "∞" : r ? r.totalOps.toLocaleString("en") : "…";
		for (const cost of row.costs) cost.textContent = text;
		for (const bar of row.bars) {
			bar.classList.toggle("algo__bar--off", endless || !!r?.error);
			bar.style.width = endless || r?.error ? "100%" : r ? `${(r.totalOps / max) * 100}%` : "0";
		}
		if (r && row.stripShown !== r) {
			row.stripShown = r;
			row.strip.load(r);
		}
	}
}

function factsOf(entry: AlgorithmEntry) {
	return [...entry.facts, entry.stable ? "stable" : "not stable"];
}

// ---- Views ----

function setText(node: HTMLElement, text: string) {
	// `[words](url)` becomes a link, the rest stays text
	node.replaceChildren();
	const pattern = /\[([^\]]+)\]\(([^)]+)\)/g;
	let last = 0;
	for (const match of text.matchAll(pattern)) {
		node.append(text.slice(last, match.index));
		const link = Object.assign(document.createElement("a"), { href: match[2], textContent: match[1], target: "_blank", rel: "noopener" });
		node.append(link);
		last = match.index + match[0].length;
	}
	node.append(text.slice(last));
}

function showIndex() {
	setPlaying(false);
	app.dataset.view = "index";
	$("index-input-slot").append($("input"));
	$("algo-name").textContent = "Sorting algorithms";
	setText($("algo-desc"), INDEX_TEXT);
	$("algo-facts").replaceChildren();
	document.title = "Sorting, one swap at a time";
}

function laneLabelFor(entry: AlgorithmEntry) {
	return (lane: number) => (lane === 0 ? "array 0" : entry.laneLabel?.(lane) ?? `array ${lane}`);
}

function showDetail(entry: AlgorithmEntry) {
	setPlaying(false);
	app.dataset.view = "detail";
	document.querySelector(".pick")!.prepend($("input"));
	const nextRec = recordingFor(entry);
	if (nextRec === rec && player) return;
	rec = nextRec;
	player = new Player(rec);
	lastMarks = new Map();
	app.style.setProperty("--lanes", String(rec.laneCount));
	stage.load(rec, player, laneLabelFor(entry));
	strip.load(rec);
	source.load(rec, entry.file);

	$("algo-name").textContent = entry.name;
	setText($("algo-desc"), entry.description);
	$<HTMLAnchorElement>("wiki").href = entry.wikipedia;
	$("algo-facts").replaceChildren(
		...factsOf(entry).map((fact) => {
			const li = document.createElement("li");
			if (fact === "stable" || fact === "not stable") {
				li.append(Object.assign(document.createElement("a"), { href: STABLE_URL, textContent: fact, target: "_blank", rel: "noopener" }));
			} else {
				li.textContent = fact;
			}
			return li;
		}),
	);
	$("stat-read-box").hidden = rec.reads[rec.length] === 0;
	document.title = `${entry.name} · Sorting, one swap at a time`;

	const notice = $("notice");
	notice.hidden = true;
	if (rec.error) {
		notice.hidden = false;
		notice.textContent = `The algorithm stopped with an error after ${rec.length.toLocaleString("en")} steps: ${rec.error}`;
	} else if (rec.truncated) {
		notice.hidden = false;
		notice.textContent = `Gave up recording after ${MAX_OPS.toLocaleString("en")} steps. With ${state.size} values this could take longer than the universe has left.`;
	} else if (!rec.sorted) {
		notice.hidden = false;
		notice.textContent = "The algorithm finished, but array 0 is not sorted.";
	}
	updateLinks();
	update(0, 0);
}

// ---- Playback ----

function update(from: number, steps: number) {
	if (!rec || !player || !state.algorithm) return;
	const to = player.cursor;
	if (to > from) {
		lastMarks = marksFor(rec, player, Math.max(from, to - Math.min(steps || 1, TRAIL)), to);
	} else if (to < from) {
		lastMarks = marksFor(rec, player, to, to + 1);
	} else if (steps === 0 && to === 0) {
		lastMarks = new Map();
	}
	const done = player.atEnd && rec.sorted && rec.length > 0;
	stage.render(player, lastMarks, done);
	strip.draw(to);
	source.update(player, laneLabelFor(state.algorithm));

	const format = (n: number) => n.toLocaleString("en");
	$("stat-compare").textContent = format(rec.compares[to]);
	$("stat-read").textContent = format(rec.reads[to]);
	$("stat-swap").textContent = format(rec.swaps[to]);
	$("stat-move").textContent = format(rec.moves[to]);
	$("stat-step").textContent = `${format(to)} / ${format(rec.length)}`;

	if (to !== from && lastMarks.size > 0) {
		const op = Math.max(0, to > from ? to - 1 : to);
		const item = player.lanes[rec.laneB[op]][rec.indexB[op]];
		const [first] = lastMarks;
		const value = item >= 0 ? rec.values[item] : rec.values[first[0]];
		sound.play(value / Math.max(1, values.length - 1), first[1], 1 / opsPerSecond());
	}
}

function jump(target: number) {
	if (!player) return;
	const from = player.cursor;
	player.seek(target);
	update(from, 1);
}

function setPlaying(playing: boolean) {
	if (playing && !player) return;
	if (playing && player?.atEnd) jump(0);
	state.playing = playing;
	const button = $("btn-play");
	button.textContent = playing ? "Pause" : "Play";
	button.setAttribute("aria-pressed", String(playing));
}

let carry = 0;
let last = performance.now();
function frame(now: number) {
	const dt = Math.min(0.1, (now - last) / 1000);
	last = now;
	if (state.playing && player) {
		carry += dt * opsPerSecond();
		const steps = Math.min(MAX_OPS_PER_FRAME, Math.floor(carry));
		carry -= Math.floor(carry);
		if (steps > 0) {
			const from = player.cursor;
			player.seek(from + steps);
			update(from, steps);
			if (player.atEnd) setPlaying(false);
		}
	} else {
		carry = 0;
	}
	requestAnimationFrame(frame);
}

// ---- Controls ----

function setup() {
	const size = $<HTMLSelectElement>("size");
	size.replaceChildren(...sizes.map((n) => new Option(String(n), String(n))));
	size.addEventListener("change", () => {
		state.size = Number(size.value);
		replaceHash();
		route();
	});

	const shape = $<HTMLSelectElement>("shape");
	shape.replaceChildren(...Object.entries(shapes).map(([key, label]) => new Option(label, key)));
	shape.addEventListener("change", () => {
		state.shape = shape.value as Shape;
		replaceHash();
		route();
	});

	const newInput = () => {
		state.seed = newSeed();
		replaceHash();
		route();
	};
	$("btn-new").addEventListener("click", newInput);

	const speed = $<HTMLInputElement>("speed");
	speed.value = String(state.speedSlider);
	speed.addEventListener("input", () => {
		state.speedSlider = Number(speed.value);
		applySpeed();
	});
	applySpeed();

	const soundBox = $<HTMLInputElement>("sound");
	soundBox.addEventListener("change", () => sound.setEnabled(soundBox.checked));

	const pauseThen = (action: () => void) => () => {
		setPlaying(false);
		action();
	};
	$("btn-play").addEventListener("click", () => setPlaying(!state.playing));
	$("btn-step").addEventListener("click", pauseThen(() => jump((player?.cursor ?? 0) + 1)));
	$("btn-back").addEventListener("click", pauseThen(() => jump((player?.cursor ?? 0) - 1)));
	$("btn-start").addEventListener("click", pauseThen(() => jump(0)));
	$("btn-end").addEventListener("click", pauseThen(() => jump(rec?.length ?? 0)));

	document.addEventListener("keydown", (event) => {
		const target = event.target as HTMLElement;
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		if (target.matches("input[type=range], select, textarea")) return;
		const detail = app.dataset.view === "detail";
		const actions: Record<string, () => void> = {
			n: newInput,
			...(detail && {
				" ": () => setPlaying(!state.playing),
				ArrowRight: () => $("btn-step").click(),
				ArrowLeft: () => $("btn-back").click(),
				Home: () => $("btn-start").click(),
				End: () => $("btn-end").click(),
				Escape: () => (location.hash = hashFor(null)),
			}),
		};
		const action = actions[event.key];
		if (action && !(event.key === " " && target.matches("button, a"))) {
			event.preventDefault();
			action();
		}
	});

	window.addEventListener("hashchange", route);
	route();
	requestAnimationFrame(frame);
}

setup();
