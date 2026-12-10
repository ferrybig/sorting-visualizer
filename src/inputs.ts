export const shapes = {
	random: "Random",
	reversed: "Reversed",
	nearlySorted: "Nearly sorted",
	fewUnique: "Few unique values",
	sorted: "Already sorted",
} as const;
export type Shape = keyof typeof shapes;

export const sizes = [8, 16, 32, 48, 64, 100, 128, 200, 256];

/** Small seeded PRNG (mulberry32) so a link reproduces the same input. */
function random(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function shuffle(array: number[], rnd: () => number) {
	for (let i = 0; i < array.length - 1; i++) {
		const index = Math.floor(rnd() * (array.length - i)) + i;
		const tmp = array[index];
		array[index] = array[i];
		array[i] = tmp;
	}
}

export function makeInput(length: number, shape: Shape, seed: number): number[] {
	const rnd = random(seed);
	const array = Array.from({ length }, (_, i) => i);
	switch (shape) {
		case "random":
			shuffle(array, rnd);
			break;
		case "reversed":
			array.reverse();
			break;
		case "nearlySorted":
			for (let k = Math.max(1, Math.round(length / 16)); k > 0; k--) {
				const i = Math.floor(rnd() * length);
				const j = Math.min(length - 1, i + 1 + Math.floor(rnd() * 3));
				[array[i], array[j]] = [array[j], array[i]];
			}
			break;
		case "fewUnique": {
			const levels = 5;
			for (let i = 0; i < length; i++) array[i] = Math.floor((array[i] * levels) / length) * Math.ceil(length / levels);
			shuffle(array, rnd);
			break;
		}
		case "sorted":
			break;
	}
	return array;
}

export function newSeed(): number {
	return Math.floor(Math.random() * 0xffffffff);
}
