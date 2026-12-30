import type { FlightEvent } from '@/game/flight';
import {
  BOSS_PACE,
  SONGS,
  phrase,
  pitch,
  newMood,
  settleMood,
  type Mood,
  type Song,
  type SongId,
} from './songs';

const note = (semitones: number) => 55 * 2 ** (semitones / 12);

export class Sound {
  private context: AudioContext | null = null;
  private effects!: GainNode;
  private music!: GainNode;
  private noise!: AudioBuffer;
  private song: SongId = 'hangar';
  private mood: Mood = newMood();
  private load = 0;
  /** Nástroje pribúdajú len na dobu, nie uprostred nej. */
  private heat = 0;
  private boss = false;
  private paused = false;
  private beat = 0;
  private nextAt = 0;
  /** Dĺžka doby, ktorú udáva Dirigent; hudba sa mu prispôsobí, aby hráč útoky počul vopred. */
  private led = 0;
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
    this.music.gain.value = 0;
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
    this.blend();
  }
  private blend() {
    if (!this.context) return;
    const level = this.volume.music ? (this.paused ? 0.14 : 0.32) : 0;
    this.music.gain.setTargetAtTime(level, this.context.currentTime, 0.08);
  }
  /** Počas pauzy hrá len tichý pokojný podklad, aj pri bossovi; potom hudba pokračuje tam, kde bola. */
  pause(on: boolean) {
    if (on === this.paused) return;
    this.paused = on;
    this.blend();
  }

  play(song: string) {
    const next = song in SONGS ? (song as SongId) : 'hangar';
    if (next !== this.song) this.beat = 0;
    this.song = next;
    this.boss = false;
    this.pause(false);
    this.load = this.heat = this.led = 0;
    this.mood = newMood();
  }
  /** Koľko je toho na obrazovke, pozri `crowd`. */
  feel(load: number) {
    this.load = load;
  }

  private schedule() {
    const { context } = this;
    if (!context || context.state !== 'running') return;
    // Po uspaní karty sa zmeškané doby nedobiehajú.
    if (this.nextAt < context.currentTime) this.nextAt = context.currentTime + 0.05;
    const song: Song = SONGS[this.song];
    while (this.nextAt < context.currentTime + 0.2) {
      const boss = this.boss && !this.paused;
      const sixteenth =
        boss && this.led ? this.led / 4 : 60 / (song.tempo * (boss ? BOSS_PACE : 1)) / 4;
      if (this.paused) this.heat = 0;
      else if (this.beat % 4 === 0) this.heat = boss ? 1 : this.mood.heat;
      this.sixteenth(song, this.nextAt, sixteenth, boss);
      if (!this.paused) settleMood(this.mood, this.load, sixteenth);
      this.nextAt += sixteenth;
      this.beat++;
    }
  }

  private sixteenth(song: Song, at: number, length: number, boss: boolean) {
    const { beat, heat, music } = this;
    const bar = song.kick.length;
    const step = beat % bar;
    const turn = Math.floor(beat / (bar * 2));
    const chord = song.chords[turn % song.chords.length]!;
    /** Boss hrá to isté o poltón vyššie. */
    const tone = (degree: number, octaves = 0) =>
      note(pitch(song, chord + degree) + octaves * 12 + (boss ? 1 : 0));
    const hangar = this.song === 'hangar';

    const { arpVoice, leadVoice } = song;
    if (hangar ? beat % 2 === 0 : heat > 0.2 || beat % 2 === 0)
      this.tone(
        music,
        arpVoice.wave,
        tone(song.arp[beat % song.arp.length]!, 2),
        at,
        length * arpVoice.length,
        arpVoice.volume * (hangar ? 1 : 0.7 + 0.3 * heat),
        arpVoice.cut * (0.7 + 0.5 * heat),
      );

    // V pokoji znie melódia len občas, v boji skoro stále.
    const round = Math.floor(turn / song.chords.length);
    const place = beat % (bar * 2);
    const sung =
      place % 2 === 0 && (heat > 0.55 ? round % 4 !== 3 : round % 2 === 1)
        ? phrase(song.lead[turn % 2]!)[place / 2]
        : null;
    if (sung != null) {
      const volume = leadVoice.volume * (0.7 + 0.5 * heat);
      const [pitched, long] = [tone(sung, 2), length * leadVoice.length];
      this.tone(music, leadVoice.wave, pitched, at, long, volume, leadVoice.cut);
      this.tone(music, leadVoice.wave, pitched, at + length * 3, long, volume * 0.3, leadVoice.cut);
    }

    const low = song.bass[step]!;
    if (hangar || heat <= 0.2) {
      if (step === 0) this.tone(music, 'sawtooth', tone(0), at, length * 14, 0.24, 240);
    } else if (low !== '.')
      this.tone(
        music,
        'sawtooth',
        tone(0, low === 'o' ? 1 : 0),
        at,
        length * 1.8,
        low === 'X' ? 0.3 : 0.23,
        300 + 260 * heat,
      );

    const kick = song.kick[step]!;
    if (kick === 'X' || (kick === 'x' && heat > 0.2))
      this.drop(music, 130, 42, at, 0.16, heat > 0.2 ? 0.6 : 0.35);
    // Boss má bubon na každú dobu.
    else if (boss && step % 4 === 0) this.drop(music, 130, 42, at, 0.14, 0.5);
    if (song.snare[step] !== '.' && heat > 0.45)
      this.hiss(music, at, 0.12, song.snare[step] === 'X' ? 0.3 : 0.2, 1800);
    if (song.hat[step] !== '.' && heat > 0.3) this.hiss(music, at, 0.03, 0.05 + 0.05 * heat, 7000);

    if (place === 0)
      for (const up of [0, 2, 4])
        this.tone(
          music,
          'sawtooth',
          tone(up, 2),
          at,
          length * (bar * 2 - 2),
          0.045 - 0.015 * heat,
          900,
        );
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
        this.led = 0;
        for (let i = 0; i < 3; i++)
          this.tone(effects, 'sawtooth', note(12), at + i * 0.5, 0.35, 0.3, 900);
        break;
      case 'beat': {
        this.led = event.length;
        // Najbližšia štvrťka skladby sa pomaly posúva na dobu Dirigenta.
        const due = this.nextAt + (((4 - (this.beat % 4)) % 4) * this.led) / 4 - at;
        const off = due - Math.round(due / this.led) * this.led;
        this.nextAt -= off * 0.3;
        this.tone(
          effects,
          'triangle',
          event.strong ? 660 : 440,
          at,
          0.07,
          event.strong ? 0.16 : 0.07,
        );
        break;
      }
      case 'still':
        this.drop(effects, 900, 60, at, 0.9, 0.2, 'triangle');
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
      case 'unplug':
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
        this.boss = false;
        if (event.won) this.reward();
        break;
    }
  }
}
