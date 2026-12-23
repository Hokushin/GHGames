/** Every sound effect, described as tones and filtered noise that the browser generates on the spot. */

interface Shape {
  /** Seconds after the sound starts. */
  at?: number;
  length: number;
  /** Peak volume, 0 to 1. */
  gain: number;
  /** Seconds to reach the peak. */
  attack?: number;
  /** Seconds to stay at the peak before fading. */
  hold?: number;
}

interface Tone extends Shape {
  /** Pitches in Hz, glided through evenly over the length. */
  pitch: number[];
  wave?: OscillatorType;
  /** Frequencies in Hz a band-pass filter glides through, which makes a voice-like sound. */
  mouth?: number[];
  /** Fast volume wobble in Hz, for growls. */
  growl?: number;
}

interface Noise extends Shape {
  filter: BiquadFilterType;
  /** Filter frequencies in Hz, glided through evenly over the length. */
  color: number[];
  sharpness?: number;
}

/** A few seconds of white noise, shared by everything that hisses, splashes or thuds. */
export function makeNoise(context: BaseAudioContext, seconds = 4): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

function glide(param: AudioParam, points: number[], start: number, length: number): void {
  param.setValueAtTime(points[0], start);
  points.slice(1).forEach((value, i) => param.exponentialRampToValueAtTime(value, start + (length * (i + 1)) / (points.length - 1)));
}

/** Plays the parts of one sound effect into `output`, starting at `start`. */
export class Voice {
  constructor(
    private readonly context: BaseAudioContext,
    private readonly output: AudioNode,
    private readonly noiseBuffer: AudioBuffer,
    private readonly start: number,
  ) {}

  tone({ pitch, wave = "sine", mouth, growl, ...shape }: Tone): void {
    const { context } = this;
    const start = this.start + (shape.at ?? 0);
    const source = context.createOscillator();
    source.type = wave;
    glide(source.frequency, pitch, start, shape.length);
    let last: AudioNode = source;
    if (mouth) {
      const filter = context.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 2.5;
      glide(filter.frequency, mouth, start, shape.length);
      last = last.connect(filter);
    }
    if (growl) {
      const wobble = context.createGain();
      const speed = context.createOscillator();
      const depth = context.createGain();
      wobble.gain.value = 0.6;
      depth.gain.value = 0.4;
      speed.frequency.value = growl;
      speed.connect(depth).connect(wobble.gain);
      speed.start(start);
      speed.stop(start + shape.length);
      last = last.connect(wobble);
    }
    this.finish(source, last, start, shape);
  }

  noise({ filter: type, color, sharpness = 0.8, ...shape }: Noise): void {
    const start = this.start + (shape.at ?? 0);
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    source.loopStart = Math.random(); // a different stretch each time, so repeats do not sound identical
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.Q.value = sharpness;
    glide(filter.frequency, color, start, shape.length);
    this.finish(source, source.connect(filter), start, shape);
  }

  private finish(source: AudioScheduledSourceNode, last: AudioNode, start: number, { length, gain, attack = 0.006, hold = 0 }: Shape): void {
    const envelope = this.context.createGain();
    envelope.gain.setValueAtTime(0.0001, start);
    const peak = start + Math.min(attack, length / 2);
    envelope.gain.exponentialRampToValueAtTime(gain, peak);
    if (hold > 0) envelope.gain.setValueAtTime(gain, Math.min(peak + hold, start + length * 0.9));
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);
    last.connect(envelope).connect(this.output);
    source.start(start);
    source.stop(start + length);
  }
}

/** Notes of a scale without sour combinations, so any run of them sounds pleasant. */
const SCALE = [0, 2, 4, 7, 9];
function note(step: number, base = 392): number {
  const octave = Math.floor(step / SCALE.length);
  return base * 2 ** (octave + SCALE[step - octave * SCALE.length] / 12);
}

/** A bell-like note. */
function chime(voice: Voice, pitch: number, at: number, length: number, gain: number): void {
  voice.tone({ pitch: [pitch, pitch], at, length, gain });
  voice.tone({ pitch: [pitch * 2, pitch * 2], at, length: length * 0.6, gain: gain * 0.3 });
}

const vary = (amount: number): number => 1 + (Math.random() - 0.5) * amount;

/** `level` means whatever suits the sound: size of a merged piece, combo length, position in a word. */
type Recipe = (voice: Voice, level: number) => void;

export const RECIPES = {
  // The pet
  stepGrass: (voice) => voice.noise({ filter: "bandpass", color: [1500 * vary(0.4), 700], length: 0.07, gain: 0.1 }),
  stepHard: (voice) => {
    voice.noise({ filter: "bandpass", color: [2600 * vary(0.3), 1500], length: 0.035, gain: 0.09, sharpness: 1.5 });
    voice.tone({ pitch: [190 * vary(0.2), 110], length: 0.05, gain: 0.09 });
  },
  stepWater: (voice) => {
    voice.noise({ filter: "bandpass", color: [700, 2200 * vary(0.4)], length: 0.16, gain: 0.14, attack: 0.02 });
    voice.tone({ pitch: [420 * vary(0.3), 900], length: 0.07, gain: 0.05, at: 0.03 });
  },
  jump: (voice) => voice.tone({ pitch: [280, 620], length: 0.17, gain: 0.13, wave: "triangle" }),
  land: (voice) => {
    voice.tone({ pitch: [150, 65], length: 0.12, gain: 0.25 });
    voice.noise({ filter: "lowpass", color: [900, 300], length: 0.08, gain: 0.12 });
  },
  meow: (voice) => {
    const size = vary(0.15);
    const pitch = [470, 720, 690, 430].map((hz) => hz * size);
    voice.tone({ pitch, mouth: [900, 1900, 1500, 800], length: 0.68, gain: 0.34, attack: 0.09, hold: 0.32, wave: "sawtooth" });
    voice.tone({ pitch, length: 0.64, gain: 0.06, attack: 0.09, hold: 0.3 });
  },
  bark: (voice) => {
    const size = vary(0.15);
    for (const at of [0, 0.24]) {
      voice.tone({ pitch: [260 * size, 400 * size, 170 * size], mouth: [700, 1150, 600], length: 0.17, gain: 0.55, hold: 0.06, wave: "sawtooth", at });
      voice.noise({ filter: "bandpass", color: [1100, 600], length: 0.1, gain: 0.16, at });
    }
  },
  chirp: (voice) => {
    const base = 2300 + Math.random() * 1500;
    const count = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < count; i++) voice.tone({ pitch: [base, base * 1.3, base * 0.95], at: i * 0.13, length: 0.09, gain: 0.03, attack: 0.02 });
  },

  // Towns
  arrive: (voice) => [0, 2, 4].forEach((step, i) => chime(voice, note(step, 523), i * 0.11, 0.7, 0.1)),
  enter: (voice) => {
    voice.noise({ filter: "bandpass", color: [400, 3200], length: 0.45, gain: 0.1, attack: 0.2, sharpness: 2 });
    [0, 2, 3, 5].forEach((step, i) => chime(voice, note(step, 440), 0.05 + i * 0.07, 0.5, 0.09));
  },
  leave: (voice) => [3, 0].forEach((step, i) => chime(voice, note(step, 440), i * 0.1, 0.4, 0.09)),

  // Shared by the games
  tap: (voice) => voice.tone({ pitch: [900, 620], length: 0.05, gain: 0.1, wave: "triangle" }),
  refuse: (voice) => [0, 0.11].forEach((at) => voice.tone({ pitch: [170, 140], at, length: 0.1, gain: 0.14, wave: "triangle" })),
  win: (voice) => [0, 1, 2, 3, 5].forEach((step, i) => chime(voice, note(step, 523), i * 0.1, i === 4 ? 1.1 : 0.4, 0.14)),
  lose: (voice) => [392, 349, 311, 233].forEach((hz, i) => voice.tone({ pitch: [hz, hz * 0.97], at: i * 0.17, length: i === 3 ? 0.8 : 0.28, gain: 0.16, wave: "triangle" })),

  // Word Guess
  type: (voice) => voice.tone({ pitch: [560 * vary(0.08), 430], length: 0.045, gain: 0.12, wave: "triangle" }),
  erase: (voice) => voice.tone({ pitch: [380, 300], length: 0.05, gain: 0.1, wave: "triangle" }),
  absent: (voice) => voice.tone({ pitch: [220, 190], length: 0.13, gain: 0.16, wave: "triangle" }),
  present: (voice, level) => chime(voice, note(level, 392), 0, 0.3, 0.12),
  correct: (voice, level) => chime(voice, note(level, 659), 0, 0.45, 0.14),

  // Fruit Merge
  drop: (voice) => voice.tone({ pitch: [520, 260], length: 0.11, gain: 0.14 }),
  merge: (voice, level) => {
    // Bigger pieces pop lower and longer.
    const pitch = 760 * 0.87 ** level;
    voice.tone({ pitch: [pitch * 0.6, pitch * 1.5], length: 0.1 + level * 0.012, gain: 0.2 });
    chime(voice, pitch * 1.5, 0.06, 0.25 + level * 0.04, 0.1);
  },
  roar: (voice, level) => {
    // Hatchlings squeak, Brachiosaurus rumbles.
    const pitch = 560 * 0.845 ** level * vary(0.1);
    const length = 0.22 + level * 0.075;
    const mouth = [pitch * 2.5, pitch * 5, pitch * 2].map((hz) => Math.max(hz, 260));
    voice.tone({ pitch: [pitch, pitch * 1.35, pitch * 0.7], mouth, growl: level > 3 ? 27 : undefined, length, gain: 0.3 + level * 0.025, attack: 0.05, hold: length * 0.45, wave: "sawtooth" });
    if (level > 4) voice.noise({ filter: "lowpass", color: [500, 1100, 300], length, gain: 0.16, attack: 0.08, hold: length * 0.4 });
  },

  // 2048
  slide: (voice) => voice.noise({ filter: "bandpass", color: [500, 1100], length: 0.09, gain: 0.1, attack: 0.02 }),

  // Minesweeper
  dig: (voice) => {
    voice.noise({ filter: "bandpass", color: [1300 * vary(0.3), 600], length: 0.06, gain: 0.16 });
    voice.tone({ pitch: [300 * vary(0.1), 200], length: 0.05, gain: 0.1, wave: "triangle" });
  },
  sweep: (voice) => {
    voice.noise({ filter: "bandpass", color: [500, 2600], length: 0.28, gain: 0.14, attack: 0.05 });
    [0, 1, 2].forEach((step, i) => chime(voice, note(step, 523), i * 0.05, 0.2, 0.06));
  },
  flag: (voice) => voice.tone({ pitch: [440, 880], length: 0.08, gain: 0.12, wave: "triangle" }),
  boom: (voice) => {
    voice.noise({ filter: "lowpass", color: [1800, 120], length: 0.9, gain: 0.5, attack: 0.01 });
    voice.tone({ pitch: [130, 32], length: 0.7, gain: 0.45 });
  },

  // Snake
  munch: (voice, level) => voice.tone({ pitch: [420 + level * 40, 760 + level * 60], length: 0.055, gain: 0.07, wave: "triangle" }),

  // Block Puzzle
  pick: (voice) => voice.tone({ pitch: [420, 640], length: 0.06, gain: 0.1, wave: "triangle" }),
  place: (voice) => {
    voice.tone({ pitch: [240, 130], length: 0.09, gain: 0.26 });
    voice.noise({ filter: "bandpass", color: [1800, 900], length: 0.03, gain: 0.1 });
  },
  clear: (voice, level) => {
    // Each move of a combo starts one note higher.
    [0, 1, 2, 3].forEach((step, i) => chime(voice, note(step + Math.min(level, 8), 440), i * 0.055, 0.35, 0.12));
    voice.noise({ filter: "highpass", color: [2500, 6000], length: 0.3, gain: 0.04, attack: 0.05 });
  },
} satisfies Record<string, Recipe>;

export type SoundName = keyof typeof RECIPES;
