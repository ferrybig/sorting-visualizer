/** A short blip per frame, pitched by the value that was touched (low value, low note). */
export class Sound {
	private ctx: AudioContext | null = null;
	enabled = false;

	/** Must be called from a user gesture the first time, browsers block audio otherwise. */
	setEnabled(enabled: boolean) {
		this.enabled = enabled;
		if (enabled && !this.ctx) this.ctx = new AudioContext();
		if (enabled) void this.ctx?.resume();
	}

	play(fraction: number, kind: "compare" | "swap" | "move", duration: number) {
		const ctx = this.ctx;
		if (!this.enabled || !ctx) return;
		const now = ctx.currentTime;
		const length = Math.min(0.12, Math.max(0.03, duration));
		const osc = ctx.createOscillator();
		const gain = ctx.createGain();
		osc.type = kind === "compare" ? "triangle" : "square";
		osc.frequency.value = 160 * 2 ** (fraction * 3);
		gain.gain.setValueAtTime(kind === "compare" ? 0.07 : 0.035, now);
		gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
		osc.connect(gain).connect(ctx.destination);
		osc.start(now);
		osc.stop(now + length);
	}
}
