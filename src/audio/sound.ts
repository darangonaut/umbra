import type { WorldId } from '@/game/campaign';
import type { FlightEvent } from '@/game/flight';

/** Molové postupy: základné tóny taktov v poltónoch od A1. */
const SONGS: Record<
  WorldId | 'hangar',
  { tempo: number; roots: number[]; arp: number[]; drums: boolean }
> = {
  hangar: { tempo: 76, roots: [0, -4, -7, -5], arp: [0, 7, 12, 15, 19, 15, 12, 7], drums: false },
  ice: { tempo: 122, roots: [0, 0, -4, -2], arp: [0, 12, 7, 15, 12, 19, 15, 7], drums: true },
  lava: { tempo: 132, roots: [-2, -2, 1, -4], arp: [0, 0, 12, 0, 7, 0, 13, 12], drums: true },
  colony: { tempo: 126, roots: [-5, -5, -1, -7], arp: [0, 7, 3, 12, 7, 15, 10, 3], drums: true },
};
const note = (semitones: number) => 55 * 2 ** (semitones / 12);

export class Sound {
  private context: AudioContext | null = null;
  private effects!: GainNode;
  private music!: GainNode;
  private noise!: AudioBuffer;
  private song: WorldId | 'hangar' = 'hangar';
  private boss = false;
  private beat = 0;
  private nextAt = 0;
  private last: Record<string, number> = {};
  private volume = { sound: true, music: true };

  /** Prehliadač dovolí zvuk až po prvom kliknutí. */
  start() {
    if (this.context) {
      void this.context.resume();
      return;
    }
    const context = new AudioContext();
    this.context = context;
    const out = context.createDynamicsCompressor();
    out.connect(context.destination);
    this.effects = context.createGain();
    this.music = context.createGain();
    this.effects.connect(out);
    this.music.connect(out);
    this.noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    this.noise.getChannelData(0).forEach((_, i, data) => (data[i] = Math.random() * 2 - 1));
    this.set(this.volume);
    this.nextAt = context.currentTime + 0.1;
    window.setInterval(() => this.schedule(), 60);
  }

  set(volume: { sound: boolean; music: boolean }) {
    this.volume = { ...volume };
    if (!this.context) return;
    this.effects.gain.value = volume.sound ? 0.5 : 0;
    this.music.gain.value = volume.music ? 0.32 : 0;
  }

  play(song: WorldId | 'hangar') {
    if (song !== this.song) this.beat = 0;
    this.song = song;
    this.boss = false;
  }

  private schedule() {
    const { context } = this;
    if (!context || context.state !== 'running') return;
    // Po uspaní karty sa zmeškané doby nedobiehajú.
    if (this.nextAt < context.currentTime) this.nextAt = context.currentTime + 0.05;
    const { tempo, roots, arp, drums } = SONGS[this.song];
    const sixteenth = 60 / (this.boss ? tempo * 1.12 : tempo) / 4;
    while (this.nextAt < context.currentTime + 0.2) {
      const at = this.nextAt;
      const step = this.beat % 16;
      const root = roots[Math.floor(this.beat / 32) % roots.length]! + (this.boss ? 1 : 0);
      const section = Math.floor(this.beat / 128) % 4;
      if (drums || this.beat % 2 === 0)
        this.tone(
          this.music,
          'square',
          note(root + 24 + arp[(drums ? this.beat : this.beat / 2) % 8]!),
          at,
          sixteenth * 1.6,
          0.05 + (section === 2 ? 0.03 : 0),
          1500,
        );
      if (drums ? step % 4 !== 0 && step % 2 === 0 : step === 0)
        this.tone(
          this.music,
          'sawtooth',
          note(root),
          at,
          drums ? sixteenth * 1.8 : sixteenth * 14,
          0.24,
          drums ? 420 : 240,
        );
      if (drums) {
        if (step % 4 === 0) this.drop(this.music, 130, 42, at, 0.16, 0.6);
        if (step === 4 || step === 12) this.hiss(this.music, at, 0.12, 0.22, 1800);
        if (step % 2 === 0 && section > 0) this.hiss(this.music, at, 0.03, 0.09, 7000);
      }
      if (step === 0 && this.beat % 32 === 0)
        for (const up of [24, 27, 31])
          this.tone(this.music, 'sawtooth', note(root + up), at, sixteenth * 30, 0.035, 900);
      this.nextAt += sixteenth;
      this.beat++;
    }
  }

  private tone(
    to: AudioNode,
    type: OscillatorType,
    frequency: number,
    at: number,
    length: number,
    volume: number,
    cut = 6000,
  ) {
    const { context } = this;
    if (!context) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    osc.type = type;
    osc.frequency.value = frequency;
    filter.frequency.value = cut;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + Math.min(0.02, length / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(filter).connect(gain).connect(to);
    osc.start(at);
    osc.stop(at + length);
  }
  private drop(
    to: AudioNode,
    from: number,
    down: number,
    at: number,
    length: number,
    volume: number,
    type: OscillatorType = 'sine',
  ) {
    const { context } = this;
    if (!context) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(down, at + length);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(to);
    osc.start(at);
    osc.stop(at + length);
  }
  private hiss(
    to: AudioNode,
    at: number,
    length: number,
    volume: number,
    cut: number,
    type: BiquadFilterType = 'highpass',
  ) {
    const { context } = this;
    if (!context) return;
    const source = context.createBufferSource();
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    source.buffer = this.noise;
    filter.type = type;
    filter.frequency.setValueAtTime(cut, at);
    if (type === 'lowpass') filter.frequency.exponentialRampToValueAtTime(60, at + length);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(filter).connect(gain).connect(to);
    source.start(at, Math.random() * 0.5, length);
  }

  /** Rovnaké zvuky tesne po sebe by sa zliali do hluku. */
  private often(name: string, gap: number): boolean {
    const now = this.context!.currentTime;
    if (now - (this.last[name] ?? -1) < gap) return false;
    this.last[name] = now;
    return true;
  }

  click() {
    if (this.context)
      this.tone(this.effects, 'square', 660, this.context.currentTime, 0.05, 0.08, 2500);
  }
  reward() {
    if (!this.context) return;
    const at = this.context.currentTime;
    [0, 4, 7, 12].forEach((n, i) =>
      this.tone(this.effects, 'triangle', note(36 + n), at + i * 0.07, 0.3, 0.2),
    );
  }

  hear(event: FlightEvent) {
    if (!this.context) return;
    const at = this.context.currentTime;
    const { effects } = this;
    switch (event.type) {
      case 'shoot':
        if (event.source !== 'front' || !this.often('shoot', 0.09)) break;
        if (event.base === 'plasma') this.drop(effects, 320, 90, at, 0.2, 0.14, 'triangle');
        else if (event.base === 'lance') this.drop(effects, 1500, 300, at, 0.16, 0.07, 'sawtooth');
        else if (event.base !== 'arc') this.drop(effects, 880, 280, at, 0.07, 0.05, 'square');
        break;
      case 'arc':
        if (this.often('arc', 0.12)) this.hiss(effects, at, 0.08, 0.1, 3500);
        break;
      case 'boom':
        if (event.tone === 'plasma') {
          if (this.often('plasma', 0.1)) this.hiss(effects, at, 0.14, 0.12, 900, 'lowpass');
        } else if (event.tone === 'enemy') {
          if (!this.often('boom', 0.045)) break;
          this.hiss(
            effects,
            at,
            0.22 + event.size * 0.12,
            0.22 + event.size * 0.08,
            1400,
            'lowpass',
          );
          this.drop(effects, 150, 40, at, 0.2, 0.2);
        } else {
          for (let i = 0; i < 5; i++) this.hiss(effects, at + i * 0.13, 0.7, 0.6, 1800, 'lowpass');
          this.drop(effects, 200, 25, at, 1.2, 0.7);
        }
        break;
      case 'hit':
        if (event.crit && this.often('crit', 0.08))
          this.tone(effects, 'square', 1500, at, 0.04, 0.05);
        break;
      case 'hurt':
        if (!this.often('hurt', 0.08)) break;
        if (event.hull) {
          this.drop(effects, 260, 60, at, 0.25, 0.4, 'sawtooth');
          this.hiss(effects, at, 0.2, 0.35, 1000, 'lowpass');
        } else this.drop(effects, 700, 300, at, 0.12, 0.14, 'triangle');
        break;
      case 'shieldBreak':
        this.drop(effects, 900, 80, at, 0.5, 0.25, 'sawtooth');
        break;
      case 'bomb':
        this.drop(effects, 90, 24, at, 1.3, 0.9);
        this.hiss(effects, at, 1.2, 0.6, 3000, 'lowpass');
        break;
      case 'pickup':
        if (event.kind === 'item') this.reward();
        else if (this.often('pickup', 0.05))
          this.tone(effects, 'triangle', event.kind === 'credits' ? 1320 : 880, at, 0.09, 0.09);
        break;
      case 'level':
        [0, 7, 12, 16, 19].forEach((n, i) =>
          this.tone(effects, 'triangle', note(31 + n), at + i * 0.08, 0.5, 0.22),
        );
        break;
      case 'boss':
        this.boss = true;
        for (let i = 0; i < 3; i++)
          this.tone(effects, 'sawtooth', note(12), at + i * 0.5, 0.35, 0.3, 900);
        break;
      case 'blast':
        if (!this.often('blast', 0.06)) break;
        this.drop(effects, 170, 32, at, 0.35, 0.32);
        this.hiss(effects, at, 0.35, 0.28, 1600, 'lowpass');
        break;
      case 'raze':
        if (!this.often('raze', 0.08)) break;
        this.hiss(effects, at, 0.5, event.kind === 'tank' ? 0.4 : 0.22, 900, 'lowpass');
        this.drop(effects, 130, 28, at, 0.4, event.kind === 'tank' ? 0.4 : 0.2);
        break;
      case 'reload':
      case 'fury':
        this.tone(effects, 'sawtooth', note(24), at, 0.5, 0.16, 1400);
        this.tone(effects, 'sawtooth', note(31), at + 0.08, 0.6, 0.16, 1800);
        break;
      case 'relic':
        this.drop(effects, 300, 1100, at, 0.3, 0.14, 'sawtooth');
        this.tone(effects, 'triangle', note(36), at + 0.05, 0.5, 0.18);
        break;
      case 'charged':
        this.tone(effects, 'triangle', note(43), at, 0.25, 0.09);
        break;
      case 'jam':
        this.drop(effects, 1200, 90, at, 0.6, 0.12, 'square');
        break;
      case 'secret':
        this.reward();
        break;
      case 'vent':
        this.drop(effects, 120, 30, at, 0.5, 0.4);
        this.hiss(effects, at, 0.45, 0.3, 1200, 'lowpass');
        break;
      case 'beam':
        if (this.often('beam', 0.2)) this.tone(effects, 'sine', 220, at, 1.1, 0.12);
        break;
      case 'end':
        if (event.won) this.reward();
        break;
    }
  }
}
