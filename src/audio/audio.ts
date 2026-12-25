export type SfxKind =
  | 'card-play'
  | 'card-draw'
  | 'clock-tick'
  | 'level-up'
  | 'climax-cutin'
  | 'trigger-reveal'
  | 'attack-slash'
  | 'damage-hit'
  | 'climax-cancel'
  | 'reverse-shatter'
  | 'heal-chime'
  | 'deck-shuffle';

export type MusicMood = 'title' | 'calm' | 'battle' | 'tense' | 'victory' | 'defeat';

export interface AudioManifest {
  sfx: Record<SfxKind, string[]>;
  music: Record<MusicMood, string | null>;
  verifiedByEar: boolean;
}

// Populated with content-hashed ElevenLabs MP3s in M6 (tools/audio/gen-elevenlabs.mjs)
export const AUDIO_MANIFEST: AudioManifest = {
  "sfx": {
    "card-play": [
      "./audio/sfx/card-play-1.mp3?v=0f086af8",
      "./audio/sfx/card-play-2.mp3?v=0e7ece00",
      "./audio/sfx/card-play-3.mp3?v=0919339e"
    ],
    "card-draw": [
      "./audio/sfx/card-draw-1.mp3?v=a283a097",
      "./audio/sfx/card-draw-2.mp3?v=15e67ebd",
      "./audio/sfx/card-draw-3.mp3?v=aad0558a"
    ],
    "clock-tick": [
      "./audio/sfx/clock-tick-1.mp3?v=624e339f",
      "./audio/sfx/clock-tick-2.mp3?v=491e3cb8",
      "./audio/sfx/clock-tick-3.mp3?v=5dfd6702"
    ],
    "level-up": [
      "./audio/sfx/level-up-1.mp3?v=f7692b47",
      "./audio/sfx/level-up-2.mp3?v=240a095a"
    ],
    "climax-cutin": [
      "./audio/sfx/climax-cutin-1.mp3?v=76d7d385",
      "./audio/sfx/climax-cutin-2.mp3?v=f0ca5696",
      "./audio/sfx/climax-cutin-3.mp3?v=141bce4f"
    ],
    "trigger-reveal": [
      "./audio/sfx/trigger-reveal-1.mp3?v=7b2296e9",
      "./audio/sfx/trigger-reveal-2.mp3?v=cbbf5793",
      "./audio/sfx/trigger-reveal-3.mp3?v=5e3a66ce"
    ],
    "attack-slash": [
      "./audio/sfx/attack-slash-1.mp3?v=ef4d72db",
      "./audio/sfx/attack-slash-2.mp3?v=bed28794",
      "./audio/sfx/attack-slash-3.mp3?v=0d0e86ae"
    ],
    "damage-hit": [
      "./audio/sfx/damage-hit-1.mp3?v=5de1fce8",
      "./audio/sfx/damage-hit-2.mp3?v=f9bfad27",
      "./audio/sfx/damage-hit-3.mp3?v=21784b18"
    ],
    "climax-cancel": [
      "./audio/sfx/climax-cancel-1.mp3?v=8a9de71c",
      "./audio/sfx/climax-cancel-2.mp3?v=227c201e",
      "./audio/sfx/climax-cancel-3.mp3?v=5d40107b"
    ],
    "reverse-shatter": [
      "./audio/sfx/reverse-shatter-1.mp3?v=0e558845",
      "./audio/sfx/reverse-shatter-2.mp3?v=5c82603f",
      "./audio/sfx/reverse-shatter-3.mp3?v=b9ca12be"
    ],
    "heal-chime": [
      "./audio/sfx/heal-chime-1.mp3?v=c89dc551",
      "./audio/sfx/heal-chime-2.mp3?v=6d4dbae3"
    ],
    "deck-shuffle": [
      "./audio/sfx/deck-shuffle-1.mp3?v=26251a84",
      "./audio/sfx/deck-shuffle-2.mp3?v=7656e153"
    ]
  },
  "music": {
    "title": "./audio/music/title.mp3?v=1609cfeb",
    "calm": "./audio/music/calm.mp3?v=02c442fa",
    "battle": "./audio/music/battle.mp3?v=1b83f1ac",
    "tense": "./audio/music/tense.mp3?v=feeec758",
    "victory": "./audio/music/victory.mp3?v=fadc9750",
    "defeat": "./audio/music/defeat.mp3?v=8b280103"
  },
  "verifiedByEar": false
};

export interface AudioPrefs {
  muted: boolean;
  sfxVolume: number;
  musicVolume: number;
}

/**
 * Gundam Forge M8 Lesson: Trim leading/trailing silence & outro decay from decoded music buffers
 * and bake a 3.0s equal-power (sin/cos) crossfade overlap directly into the loop boundary so
 * looping tracks play continuously with zero audible track endings or restart hiccups.
 */
function bakeSeamlessLoopBuffer(ctx: AudioContext, raw: AudioBuffer): AudioBuffer {
  const sr = raw.sampleRate;
  const chCount = raw.numberOfChannels;
  const total = raw.length;
  if (total < sr * 8) return raw;

  const ch0 = raw.getChannelData(0);
  const ch1 = chCount > 1 ? raw.getChannelData(1) : ch0;
  const win = Math.max(1, Math.floor(sr * 0.05));
  const thresh = 0.014;

  // Trim leading silence
  let start = 0;
  for (let i = 0; i < Math.min(total - win, sr * 4); i += win) {
    let peak = 0;
    for (let k = 0; k < win; k++) {
      const a = Math.max(Math.abs(ch0[i + k]), Math.abs(ch1[i + k]));
      if (a > peak) peak = a;
    }
    if (peak >= thresh) {
      start = Math.max(0, i - Math.floor(sr * 0.05));
      break;
    }
  }

  // Trim trailing silence / fade-out tail (scan back from end)
  let end = total;
  const minEnd = Math.min(total, start + sr * 8);
  for (let i = total - win; i >= minEnd; i -= win) {
    let peak = 0;
    for (let k = 0; k < win; k++) {
      const a = Math.max(Math.abs(ch0[i + k]), Math.abs(ch1[i + k]));
      if (a > peak) peak = a;
    }
    if (peak >= thresh * 1.4) {
      end = Math.min(total, i + win);
      break;
    }
  }

  // Trim 1.2s of natural outro decay if track is long enough
  const trimmedLen = end - start;
  const effectiveEnd = trimmedLen > sr * 14 ? end - Math.floor(sr * 1.2) : end;
  const span = effectiveEnd - start;
  const xfade = Math.min(Math.floor(sr * 3.0), Math.floor(span * 0.2));
  const outLen = span - xfade;
  if (outLen < sr * 4 || xfade < sr * 0.25) return raw;

  const out = ctx.createBuffer(chCount, outLen, sr);
  for (let c = 0; c < chCount; c++) {
    const src = raw.getChannelData(c);
    const dst = out.getChannelData(c);
    // Copy main body
    for (let i = 0; i < outLen; i++) {
      dst[i] = src[start + i];
    }
    // Equal-power crossfade tail into loop start so sample [outLen-1] seamlessly flows into [0]
    for (let i = 0; i < xfade; i++) {
      const t = i / xfade; // 0 -> 1
      const fadeIn = Math.sin(t * Math.PI * 0.5);
      const fadeOut = Math.cos(t * Math.PI * 0.5);
      dst[i] = src[start + i] * fadeIn + src[start + outLen + i] * fadeOut;
    }
  }
  return out;
}

class AudioDirector {
  private prefs: AudioPrefs = { muted: false, sfxVolume: 0.78, musicVolume: 0.42 };
  private lastTake: Partial<Record<SfxKind, number>> = {};
  private currentMood: MusicMood | null = null;
  private unlocked = false;

  // Web Audio seamless crossfade music graph
  private ctx: AudioContext | null = null;
  private musicMasterGain: GainNode | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeGain: GainNode | null = null;
  private activeMood: MusicMood | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private loadingBuffers = new Map<string, Promise<AudioBuffer | null>>();
  private musicGen = 0;

  // Fallback element if Web Audio is unavailable
  private fallbackEl: HTMLAudioElement | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      const ctx = new AC();
      const master = ctx.createGain();
      master.gain.value = this.prefs.muted ? 0 : this.prefs.musicVolume;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.musicMasterGain = master;
      return ctx;
    } catch {
      return null;
    }
  }

  setPrefs(next: Partial<AudioPrefs>): void {
    this.prefs = { ...this.prefs, ...next };
    const targetVol = this.prefs.muted ? 0 : Math.max(0, Math.min(1, this.prefs.musicVolume));
    if (this.ctx && this.musicMasterGain) {
      try {
        this.musicMasterGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.06);
      } catch {
        this.musicMasterGain.gain.value = targetVol;
      }
    }
    if (this.fallbackEl) {
      this.fallbackEl.muted = this.prefs.muted;
      this.fallbackEl.volume = this.prefs.musicVolume;
    }
  }

  getPrefs(): AudioPrefs {
    return { ...this.prefs };
  }

  unlock(): void {
    this.unlocked = true;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().then(() => {
        if (this.currentMood && this.activeMood !== this.currentMood) {
          this.playMusic(this.currentMood);
        }
      }).catch(() => {});
    } else if (this.currentMood && this.activeMood !== this.currentMood) {
      this.playMusic(this.currentMood);
    }
  }

  variantsOf(kind: SfxKind): string[] {
    return AUDIO_MANIFEST.sfx[kind] || [];
  }

  playSfx(kind: SfxKind): void {
    if (this.prefs.muted || typeof Audio === 'undefined') return;
    const takes = this.variantsOf(kind);
    if (takes.length === 0) return;

    let idx = Math.floor(Math.random() * takes.length);
    if (takes.length > 1 && idx === this.lastTake[kind]) {
      idx = (idx + 1) % takes.length;
    }
    this.lastTake[kind] = idx;

    try {
      const a = new Audio(takes[idx]);
      a.volume = Math.max(0, Math.min(1, this.prefs.sfxVolume));
      void a.play().catch(() => {});
    } catch {
      // Ignore autoplay errors before user gesture
    }
  }

  private async loadMusicBuffer(url: string, shouldLoop: boolean): Promise<AudioBuffer | null> {
    const cacheKey = `${url}|${shouldLoop ? 'loop' : 'once'}`;
    const cached = this.bufferCache.get(cacheKey);
    if (cached) return cached;
    const inflight = this.loadingBuffers.get(cacheKey);
    if (inflight) return inflight;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    const promise = (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);
        const finalBuf = shouldLoop ? bakeSeamlessLoopBuffer(ctx, decoded) : decoded;
        this.bufferCache.set(cacheKey, finalBuf);
        return finalBuf;
      } catch {
        return null;
      } finally {
        this.loadingBuffers.delete(cacheKey);
      }
    })();

    this.loadingBuffers.set(cacheKey, promise);
    return promise;
  }

  playMusic(mood: MusicMood): void {
    this.currentMood = mood;
    if (typeof window === 'undefined') return;
    const url = AUDIO_MANIFEST.music[mood];
    if (!url) {
      this.stopMusic();
      return;
    }
    if (!this.unlocked) return;
    if (this.activeMood === mood && this.activeSource) return;

    const ctx = this.ensureContext();
    if (!ctx || !this.musicMasterGain) {
      this.playMusicFallback(mood, url);
      return;
    }

    const gen = ++this.musicGen;
    const shouldLoop = mood !== 'victory' && mood !== 'defeat';

    void (async () => {
      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {
          return;
        }
      }
      if (gen !== this.musicGen) return;

      const buf = await this.loadMusicBuffer(url, shouldLoop);
      if (!buf || gen !== this.musicGen || !this.musicMasterGain) return;

      const now = ctx.currentTime;
      const fadeSec = 0.45;

      // Crossfade out previous source cleanly
      if (this.activeSource && this.activeGain) {
        const prevSrc = this.activeSource;
        const prevGain = this.activeGain;
        try {
          prevGain.gain.cancelScheduledValues(now);
          prevGain.gain.setValueAtTime(prevGain.gain.value, now);
          prevGain.gain.linearRampToValueAtTime(0, now + fadeSec);
          prevSrc.stop(now + fadeSec + 0.05);
        } catch {
          // Ignore already stopped
        }
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = shouldLoop;
      const trackGain = ctx.createGain();
      trackGain.gain.setValueAtTime(0.0001, now);
      trackGain.gain.linearRampToValueAtTime(1.0, now + fadeSec);
      src.connect(trackGain);
      trackGain.connect(this.musicMasterGain);
      src.start(now);

      this.activeSource = src;
      this.activeGain = trackGain;
      this.activeMood = mood;
    })();
  }

  private playMusicFallback(mood: MusicMood, url: string): void {
    if (typeof Audio === 'undefined') return;
    if (this.fallbackEl && this.fallbackEl.dataset.mood === mood) {
      this.fallbackEl.muted = this.prefs.muted;
      this.fallbackEl.volume = this.prefs.musicVolume;
      if (this.fallbackEl.paused) void this.fallbackEl.play().catch(() => {});
      return;
    }
    this.stopMusic();
    try {
      const a = new Audio(url);
      a.loop = mood !== 'victory' && mood !== 'defeat';
      a.muted = this.prefs.muted;
      a.volume = this.prefs.musicVolume;
      a.dataset.mood = mood;
      this.fallbackEl = a;
      this.activeMood = mood;
      void a.play().catch(() => {});
    } catch {
      // Ignore
    }
  }

  stopMusic(): void {
    this.musicGen++;
    if (this.activeSource) {
      try {
        this.activeSource.stop();
      } catch {
        // Ignore
      }
      this.activeSource = null;
      this.activeGain = null;
    }
    if (this.fallbackEl) {
      try {
        this.fallbackEl.pause();
        this.fallbackEl.currentTime = 0;
      } catch {
        // Ignore
      }
      this.fallbackEl = null;
    }
    this.activeMood = null;
  }
}

export const audio = new AudioDirector();
