import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { AUDIO_MANIFEST, type MusicMood, type SfxKind } from '../src/audio/audio';

describe('Audio Manifest Integrity (Rule 35)', () => {
  it('all wired SFX and music manifest entries exist on disk', () => {
    for (const kind of Object.keys(AUDIO_MANIFEST.sfx) as SfxKind[]) {
      for (const relUrl of AUDIO_MANIFEST.sfx[kind]) {
        const clean = relUrl.replace(/^\.\//, '').split('?')[0];
        const full = path.resolve('public', clean);
        expect(fs.existsSync(full), `Missing SFX file: ${full}`).toBe(true);
      }
    }
    for (const mood of Object.keys(AUDIO_MANIFEST.music) as MusicMood[]) {
      const relUrl = AUDIO_MANIFEST.music[mood];
      if (!relUrl) continue;
      const clean = relUrl.replace(/^\.\//, '').split('?')[0];
      const full = path.resolve('public', clean);
      expect(fs.existsSync(full), `Missing Music file: ${full}`).toBe(true);
    }
  });
});
