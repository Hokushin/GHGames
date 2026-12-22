/** Slow, quiet background music, composed as it plays so it never loops the same way twice. */

const BEAT = 60 / 68;
const BEATS_PER_BAR = 4;
export const BAR_SECONDS = BEAT * BEATS_PER_BAR;

/** Chords as MIDI notes: a bass note, then the soft notes held above it. All in C major. */
const CHORDS = {
  C: [36, 55, 59, 64, 67],
  Am: [33, 55, 60, 64, 67],
  F: [29, 57, 60, 64, 67],
  G: [31, 55, 59, 62, 69],
  Em: [28, 55, 59, 62, 67],
  Dm: [38, 57, 60, 65, 69],
};
const PROGRESSIONS: (keyof typeof CHORDS)[][] = [
  ["C", "Am", "F", "G"],
  ["C", "Em", "F", "C"],
  ["Am", "F", "C", "G"],
  ["F", "C", "Dm", "G"],
];
/** Notes that sit well over every chord above. */
const MELODY = [67, 69, 72, 74, 76, 79, 81, 84];
/** Beats a melody note can land on; most bars leave plenty of silence. */
const RHYTHMS = [[0, 1.5, 3], [0.5, 2], [0, 1, 2.5], [1, 2, 3.5], [0], [2]];

const frequency = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

export class Composer {
  private bar = 0;
  private progression = PROGRESSIONS[0];
  private rhythm = RHYTHMS[0];
  private step = 3;
  private readonly input: GainNode;

  constructor(
    private readonly context: BaseAudioContext,
    output: AudioNode,
    private readonly random: () => number = Math.random,
  ) {
    this.input = context.createGain();
    this.input.connect(output);
    // Soft echoes give the notes some space.
    const echo = context.createDelay(2);
    echo.delayTime.value = BEAT * 0.75;
    const repeats = context.createGain();
    repeats.gain.value = 0.38;
    const dull = context.createBiquadFilter();
    dull.type = "lowpass";
    dull.frequency.value = 1500;
    this.input.connect(echo).connect(dull).connect(repeats);
    repeats.connect(echo);
    repeats.connect(output);
  }

  /** Adds the next bar, starting at `start` in the audio context's time. */
  playBar(start: number): void {
    const place = this.bar % 4;
    if (place === 0 && this.bar > 0) this.progression = this.pick(PROGRESSIONS);
    const [bass, ...notes] = CHORDS[this.progression[place]];

    // Held chord, overlapping the next one so they melt together
    for (const midi of notes) this.pad(frequency(midi), start, BAR_SECONDS * 1.35);
    this.pluck(frequency(bass + 12), start, 2.6, 0.13);
    if (this.random() < 0.5) this.pluck(frequency(bass + 19), start + BEAT * 2, 1.8, 0.07);

    // Two bars share a rhythm, which makes the wandering tune sound intended. Some phrases rest.
    if (place % 2 === 0) this.rhythm = this.pick(RHYTHMS);
    const resting = this.bar < 2 || (place === 3 && this.random() < 0.6);
    if (!resting) {
      for (const beat of this.rhythm) {
        const move = Math.floor(this.random() * 5) - 2;
        this.step = Math.min(MELODY.length - 1, Math.max(0, this.step + move));
        const late = this.random() * 0.025; // slightly loose, like a person playing
        this.pluck(frequency(MELODY[this.step]), start + beat * BEAT + late, 1.9, 0.085 + this.random() * 0.035);
      }
    }
    this.bar++;
  }

  private pick<T>(options: readonly T[]): T {
    return options[Math.floor(this.random() * options.length)];
  }

  /** Slow, breathy chord note. */
  private pad(pitch: number, start: number, length: number): void {
    const filter = this.context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(420, start);
    filter.frequency.linearRampToValueAtTime(950, start + length * 0.45);
    filter.frequency.linearRampToValueAtTime(420, start + length);
    const envelope = this.context.createGain();
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(0.03, start + length * 0.35);
    envelope.gain.linearRampToValueAtTime(0, start + length);
    filter.connect(envelope).connect(this.input);
    for (const detune of [-5, 5]) this.oscillator("triangle", pitch, start, length, filter, detune);
  }

  /** Mellow plucked note, somewhere between a kalimba and an electric piano. */
  private pluck(pitch: number, start: number, length: number, gain: number): void {
    for (const [multiple, share, fade] of [[1, 1, 1], [2, 0.18, 0.5], [4, 0.06, 0.15]]) {
      const envelope = this.context.createGain();
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(gain * share, start + 0.012);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + length * fade);
      envelope.connect(this.input);
      this.oscillator("sine", pitch * multiple, start, length * fade, envelope);
    }
  }

  private oscillator(type: OscillatorType, pitch: number, start: number, length: number, output: AudioNode, detune = 0): void {
    const source = this.context.createOscillator();
    source.type = type;
    source.frequency.value = pitch;
    source.detune.value = detune;
    source.connect(output);
    source.start(start);
    source.stop(start + length);
  }
}
