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

class AudioDirector {
  private prefs: AudioPrefs = { muted: false, sfxVolume: 0.78, musicVolume: 0.42 };
  private lastTake: Partial<Record<SfxKind, number>> = {};
  private currentMood: MusicMood | null = null;
  private musicEl: HTMLAudioElement | null = null;
  private unlocked = false;

  setPrefs(next: Partial<AudioPrefs>): void {
    this.prefs = { ...this.prefs, ...next };
    if (this.musicEl) {
      this.musicEl.muted = this.prefs.muted;
      this.musicEl.volume = this.prefs.musicVolume;
    }
  }

  getPrefs(): AudioPrefs {
    return { ...this.prefs };
  }

  unlock(): void {
    this.unlocked = true;
    if (this.currentMood && (!this.musicEl || this.musicEl.paused)) {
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

  playMusic(mood: MusicMood): void {
    this.currentMood = mood;
    if (typeof Audio === 'undefined') return;
    const url = AUDIO_MANIFEST.music[mood];
    if (!url) {
      this.stopMusic();
      return;
    }
    if (this.musicEl && this.musicEl.dataset.mood === mood) {
      this.musicEl.muted = this.prefs.muted;
      this.musicEl.volume = this.prefs.musicVolume;
      if (this.unlocked && this.musicEl.paused) {
        void this.musicEl.play().catch(() => {});
      }
      return;
    }
    this.stopMusic();
    try {
      const a = new Audio(url);
      a.loop = mood !== 'victory' && mood !== 'defeat';
      a.muted = this.prefs.muted;
      a.volume = this.prefs.musicVolume;
      a.dataset.mood = mood;
      this.musicEl = a;
      if (this.unlocked) {
        void a.play().catch(() => {});
      }
    } catch {
      // Ignore
    }
  }

  stopMusic(): void {
    if (this.musicEl) {
      try {
        this.musicEl.pause();
        this.musicEl.currentTime = 0;
      } catch {
        // Ignore
      }
      this.musicEl = null;
    }
  }
}

export const audio = new AudioDirector();
