import "@fontsource-variable/sofia-sans-extra-condensed";
import "./style.css";
import { algorithms, findAlgorithm, sourceOf, type AlgorithmEntry } from "./catalog";
import { makeInput, newSeed, shapes, sizes, type Shape } from "./inputs";
import { MAX_OPS, Player, record, type Recording } from "./sorting-system/recorder";
import { Sound } from "./view/sound";
import { marksFor, Stage, type Mark } from "./view/stage";
import { Strip } from "./view/strip";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** How many of the latest operations stay highlighted while playing fast. */
const TRAIL = 24;
/** Cap per frame, so the highest speed never freezes the page. */
const MAX_OPS_PER_FRAME = 4000;

const state = {
	algorithm: algorithms[0],
	size: 64,
	shape: "random" as Shape,
	seed: newSeed(),
	speedSlider: 40,
	playing: false,
};

let values: number[] = [];
const recordings = new Map<string, Recording>();
let rec!: Recording;
let player!: Player;
let costing = 0;
let lastMarks = new Map<number, Mark>();

const stage = new Stage($("stage"));
const sound = new Sound();
const strip = new Strip($<HTMLCanvasElement>("strip"), (op, dragging) => {
	$("stage").classList.toggle("is-scrubbing", dragging);
	jump(op);
});

// ---- URL: #algo=mergeSortInMemory&n=64&shape=random&seed=123 ----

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

function writeHash() {
	const params = new URLSearchParams({
		algo: state.algorithm.id,
		n: String(state.size),
		shape: state.shape,
		seed: String(state.seed),
	});
	history.replaceState(null, "", `#${params}`);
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

// ---- Loading ----

function loadInput() {
	values = makeInput(state.size, state.shape, state.seed);
	recordings.clear();
	select(state.algorithm);
	costAll();
}

function recordingFor(entry: AlgorithmEntry): Recording {
	let found = recordings.get(entry.id);
	if (!found) {
		found = record(entry.run, values);
		recordings.set(entry.id, found);
	}
	return found;
}

function select(entry: AlgorithmEntry) {
	setPlaying(false);
	state.algorithm = entry;
	rec = recordingFor(entry);
	player = new Player(rec);
	lastMarks = new Map();
	stage.load(rec, player);
	strip.load(rec);

	$("algo-name").textContent = entry.name;
	$("algo-desc").textContent = entry.description;
	$("algo-facts").replaceChildren(
		...entry.facts.map((fact) => Object.assign(document.createElement("li"), { textContent: fact })),
	);
	$("source").textContent = sourceOf(entry).replace(/\t/g, "    ");
	$("source-file").textContent = `src/sorting-system/algoritms/${entry.file}`;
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

	renderList();
	update(0, 0);
	writeHash();
}

/** Records every algorithm on the current input in the background, for the cost list. */
function costAll() {
	const run = ++costing;
	const queue = algorithms.filter((a) => !recordings.has(a.id));
	const next = () => {
		if (run !== costing) return;
		const entry = queue.shift();
		if (!entry) return;
		if (!entry.maxSizeForCosting || state.size <= entry.maxSizeForCosting) recordingFor(entry);
		renderList();
		setTimeout(next, 0);
	};
	setTimeout(next, 0);
}

function renderList() {
	const list = $("algos");
	let max = 1;
	for (const r of recordings.values()) if (!r.truncated && !r.error) max = Math.max(max, r.totalOps);
	list.replaceChildren(
		...algorithms.map((entry) => {
			const r = recordings.get(entry.id);
			const li = document.createElement("li");
			const button = document.createElement("button");
			button.type = "button";
			button.className = "algo";
			button.setAttribute("aria-pressed", String(entry === state.algorithm));
			const name = document.createElement("span");
			name.className = "algo__name";
			name.textContent = entry.name;
			const cost = document.createElement("span");
			cost.className = "algo__cost";
			const bar = document.createElement("span");
			bar.className = "algo__bar";
			if (!r) {
				cost.textContent = entry.maxSizeForCosting && state.size > entry.maxSizeForCosting ? "∞" : "…";
			} else if (r.truncated || r.error) {
				cost.textContent = r.error ? "error" : "∞";
				bar.style.width = "100%";
				bar.classList.add("algo__bar--off");
			} else {
				cost.textContent = r.totalOps.toLocaleString("en");
				bar.style.width = `${(r.totalOps / max) * 100}%`;
			}
			button.append(name, cost, bar);
			button.addEventListener("click", () => select(entry));
			li.append(button);
			return li;
		}),
	);
}

// ---- Playback ----

function update(from: number, steps: number) {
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

	const format = (n: number) => n.toLocaleString("en");
	$("stat-compare").textContent = format(rec.compares[to]);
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
	const from = player.cursor;
	player.seek(target);
	update(from, 1);
}

function setPlaying(playing: boolean) {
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
	if (state.playing) {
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
	readHash();

	const size = $<HTMLSelectElement>("size");
	size.replaceChildren(...sizes.map((n) => new Option(String(n), String(n))));
	size.value = String(state.size);
	size.addEventListener("change", () => {
		state.size = Number(size.value);
		loadInput();
	});

	const shape = $<HTMLSelectElement>("shape");
	shape.replaceChildren(...Object.entries(shapes).map(([key, label]) => new Option(label, key)));
	shape.value = state.shape;
	shape.addEventListener("change", () => {
		state.shape = shape.value as Shape;
		loadInput();
	});

	const newInput = () => {
		state.seed = newSeed();
		loadInput();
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

	$("btn-play").addEventListener("click", () => setPlaying(!state.playing));
	$("btn-step").addEventListener("click", () => {
		setPlaying(false);
		jump(player.cursor + 1);
	});
	$("btn-back").addEventListener("click", () => {
		setPlaying(false);
		jump(player.cursor - 1);
	});
	$("btn-start").addEventListener("click", () => {
		setPlaying(false);
		jump(0);
	});
	$("btn-end").addEventListener("click", () => {
		setPlaying(false);
		jump(rec.length);
	});

	document.addEventListener("keydown", (event) => {
		const target = event.target as HTMLElement;
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		if (target.matches("input[type=range], select, textarea")) return;
		const actions: Record<string, () => void> = {
			" ": () => setPlaying(!state.playing),
			ArrowRight: () => $("btn-step").click(),
			ArrowLeft: () => $("btn-back").click(),
			Home: () => $("btn-start").click(),
			End: () => $("btn-end").click(),
			n: newInput,
		};
		const action = actions[event.key];
		if (action && !(event.key === " " && target.matches("button"))) {
			event.preventDefault();
			action();
		}
	});

	window.addEventListener("hashchange", () => {
		const before = `${state.size}/${state.shape}/${state.seed}`;
		readHash();
		size.value = String(state.size);
		shape.value = state.shape;
		if (before !== `${state.size}/${state.shape}/${state.seed}`) loadInput();
		else select(state.algorithm);
	});

	loadInput();
	requestAnimationFrame(frame);
}

setup();
