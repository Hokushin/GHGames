import { BAR_SECONDS, Composer } from "./music";
import { makeNoise, RECIPES, Voice, type SoundName } from "./sound-recipes";
import { load, save } from "./storage";

/** A sound requested while the browser is still switching audio on may start at most this late. */
const PATIENCE_MS = 400;
const FADE_SECONDS = 0.25;
const VOLUME = { sound: 1, music: 0.7 };

interface Surroundings {
  /** 0 inland to 1 at the water's edge. */
  sea: number;
  /** 0 out of earshot to 1 beside the fountain. */
  fountain: number;
  /** Side the fountain is on, -1 left to 1 right. */
  fountainSide: number;
}

interface Output {
  context: AudioContext;
  /** Effects and nature sounds. */
  sound: GainNode;
  music: GainNode;
  composer: Composer;
  ambience: GainNode;
  sea: GainNode;
  fountain: GainNode;
  fountainPan: StereoPannerNode;
  noise: AudioBuffer;
}

type Channel = "sound" | "music";

/** Plays effects, the island's background sounds and music. Silent until the player first clicks, taps or presses a key. */
class Sound {
  private output: Output | null = null;
  private readonly off = { sound: load("sound-off", false), music: load("music-off", false) };
  private ambienceLevel = 1;
  private nextBar = 0;

  constructor() {
    for (const channel of ["sound", "music"] as const) this.label(channel);
    // Browsers only allow audio after one of these. They stay on because phones can cut audio off later, e.g. for a call.
    for (const type of ["pointerdown", "pointerup", "keydown"]) {
      window.addEventListener(type, () => this.wake(), { capture: true });
    }
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) void this.output?.context.suspend();
      else if (this.output) this.wake();
    });
    setInterval(() => this.keepPlaying(), 500);
  }

  /** Switches effects and nature sounds, or the music, on or off. */
  toggle(channel: Channel): void {
    this.off[channel] = !this.off[channel];
    save(`${channel}-off`, this.off[channel]);
    this.label(channel);
    this.wake();
    if (this.output) this.fade(this.output[channel].gain, this.off[channel] ? 0 : VOLUME[channel], 0.08);
    this.play("tap");
  }

  play(name: SoundName, level = 0): void {
    const { output } = this;
    if (this.off.sound || document.hidden || !output) return;
    const start = (): void => {
      const { context, sound: channel, noise } = output;
      RECIPES[name](new Voice(context, channel, noise, context.currentTime + 0.005), level);
    };
    if (output.context.state === "running") return start();
    const asked = performance.now();
    void output.context.resume().then(() => {
      if (performance.now() - asked < PATIENCE_MS) start();
    });
  }

  /** Turns the island down while a town's game is open. */
  set distant(value: boolean) {
    this.ambienceLevel = value ? 0.25 : 1;
    if (this.output) this.fade(this.output.ambience.gain, this.ambienceLevel);
  }

  surround({ sea, fountain, fountainSide }: Surroundings): void {
    if (!this.output || this.off.sound) return;
    this.fade(this.output.sea.gain, 0.02 + sea * 0.2);
    this.fade(this.output.fountain.gain, fountain * 0.09);
    this.fade(this.output.fountainPan.pan, fountainSide * 0.7);
  }

  private fade(param: AudioParam, value: number, seconds = FADE_SECONDS): void {
    param.setTargetAtTime(value, this.output!.context.currentTime, seconds);
  }

  private label(channel: Channel): void {
    document.body.classList.toggle(`${channel}-off`, this.off[channel]);
  }

  /** Writes the music a little ahead of time, so a busy moment in the game cannot make it stutter. */
  private keepPlaying(): void {
    const { output } = this;
    if (!output || this.off.music || output.context.state !== "running") return;
    const now = output.context.currentTime;
    this.nextBar = Math.max(this.nextBar, now + 0.1);
    while (this.nextBar < now + 1.5) {
      output.composer.playBar(this.nextBar);
      this.nextBar += BAR_SECONDS;
    }
  }

  private wake(): void {
    if ((this.off.sound && this.off.music) || document.hidden) return;
    this.output ??= this.build();
    if (this.output.context.state !== "running") void this.output.context.resume();
  }

  private build(): Output {
    const context = new AudioContext();
    const noise = makeNoise(context);
    // Keeps several sounds at once from distorting.
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 12;
    limiter.connect(context.destination);
    const channel = (name: Channel): GainNode => {
      const gain = context.createGain();
      gain.gain.value = this.off[name] ? 0 : VOLUME[name];
      gain.connect(limiter);
      return gain;
    };
    const effects = channel("sound");
    const music = channel("music");
    const ambience = context.createGain();
    ambience.gain.value = this.ambienceLevel;
    ambience.connect(effects);

    const hiss = (type: BiquadFilterType, frequency: number): BiquadFilterNode => {
      const source = context.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      source.connect(filter);
      source.start();
      return filter;
    };
    const quiet = (): GainNode => {
      const gain = context.createGain();
      gain.gain.value = 0;
      return gain;
    };

    // Waves: two slow swells that drift in and out of step, so the pattern never quite repeats.
    const sea = quiet();
    const swell = context.createGain();
    swell.gain.value = 0.55;
    for (const [seconds, depth] of [[7.3, 0.28], [11.9, 0.17]]) {
      const wave = context.createOscillator();
      wave.frequency.value = 1 / seconds;
      const amount = context.createGain();
      amount.gain.value = depth;
      wave.connect(amount).connect(swell.gain);
      wave.start();
    }
    hiss("lowpass", 650).connect(swell).connect(sea).connect(ambience);

    const fountain = quiet();
    const fountainPan = context.createStereoPanner();
    hiss("bandpass", 2400).connect(fountain).connect(fountainPan).connect(ambience);
    return { context, sound: effects, music, composer: new Composer(context, music), ambience, sea, fountain, fountainPan, noise };
  }
}

export const sound = new Sound();
