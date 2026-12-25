#!/usr/bin/env node
/**
 * ElevenLabs Audio Generator & Loudness Leveller for Weiss Forge (M6)
 * - SFX:   eleven_text_to_sound_v3 (12 families, 3 takes each = 36 mono -18 LUFS takes)
 * - Music: music_v2_5 instrumental (6 Dual-Stage Theater tracks, stereo -16 LUFS)
 * - Loads .env before SDK import, IPv4-first DNS, auto-re-rolls near-silent takes
 * - Wires content-hashed URLs directly into src/audio/audio.ts AUDIO_MANIFEST
 */
import dns from 'node:dns';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';

dns.setDefaultResultOrder('ipv4first');

const envPath = path.resolve('.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const force = args.includes('--force');

const RAW_DIR = path.resolve('audio/raw-elevenlabs');
const OUT_SFX = path.resolve('public/audio/sfx');
const OUT_MUSIC = path.resolve('public/audio/music');
fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(OUT_SFX, { recursive: true });
fs.mkdirSync(OUT_MUSIC, { recursive: true });

const SFX_SPEC = [
  { id: 'card-play', takes: 3, seconds: 1.0, influence: 0.45, prompt: 'Single crisp sleeved anime trading card snapping sharply onto a thick luxury velvet neoprene playmat, tactile card slap foley, close microphone, full volume' },
  { id: 'card-draw', takes: 3, seconds: 0.8, influence: 0.45, prompt: 'Quick crisp friction whoosh of one plastic-sleeved playing card sliding swiftly off a deck, clean tabletop foley, close microphone, full volume' },
  { id: 'clock-tick', takes: 3, seconds: 1.1, influence: 0.5, prompt: 'Refined mechanical theater pocket-watch chime click followed by a resonant golden glass tick, crisp card game clock-phase UI sound, full volume' },
  { id: 'level-up', takes: 2, seconds: 2.2, influence: 0.55, prompt: 'Radiant ascending harp and brass theater spotlight fanfare chord with sparkling crystalline shimmer, triumphant anime card game level-up stinger, full volume' },
  { id: 'climax-cutin', takes: 3, seconds: 1.8, influence: 0.55, prompt: 'Dramatic Japanese anime widescreen cut-in flash whoosh with metallic katana-like chime and sweeping bass swell, theatrical climax activation sound, full volume' },
  { id: 'trigger-reveal', takes: 3, seconds: 1.1, influence: 0.5, prompt: 'Sparkling crystalline tarot-style reveal flip chime with upward prism shimmer, crisp anime card game trigger check sound, full volume' },
  { id: 'attack-slash', takes: 3, seconds: 1.0, influence: 0.5, prompt: 'Sharp anime energy blade slash whoosh with bright metallic ring and kinetic air cut, snappy combat strike sound, full volume' },
  { id: 'damage-hit', takes: 3, seconds: 1.2, influence: 0.5, prompt: 'Punchy resonant anime energy impact thud with crystalline crack and brief low sub-punch, crisp trading card damage hit sound, full volume' },
  { id: 'climax-cancel', takes: 3, seconds: 1.4, influence: 0.55, prompt: 'Shimmering crystalline barrier deflection clang that negates an incoming strike with bright glassy bell harmonic ring, anime shield cancel sound, full volume' },
  { id: 'reverse-shatter', takes: 3, seconds: 1.3, influence: 0.5, prompt: 'Crisp porcelain and prism glass shatter burst with brief downward tone, anime character reversed defeat sound, full volume' },
  { id: 'heal-chime', takes: 2, seconds: 1.5, influence: 0.5, prompt: 'Gentle warm ascending celesta and shimmering bell arpeggio with sparkling air chime, restorative anime heal sound, full volume' },
  { id: 'deck-shuffle', takes: 2, seconds: 1.4, influence: 0.5, prompt: 'Crisp rapid riffle shuffle of plastic-sleeved trading cards finishing with a clean square tap on a playmat, close microphone, full volume' },
];

const MUSIC_SPEC = [
  { id: 'title', durationSec: 36, prompt: 'Grand Japanese anime symphonic piano and strings overture blending luminous ivory harp arpeggios with sleek modern electronic pulse, dramatic theatrical elegance, looping instrumental, no vocals' },
  { id: 'calm', durationSec: 36, prompt: 'Refined stylish Japanese anime card game background music, crisp acoustic piano, warm pizzicato strings, subtle jazz-pop snare groove, poised salon showcase mood, looping instrumental, no vocals' },
  { id: 'battle', durationSec: 38, prompt: 'Energetic upbeat Japanese anime battle orchestral-rock soundtrack, driving strings ostinato, bright electric guitar melodies, crisp percussion, exhilarating duel tempo, looping instrumental, no vocals' },
  { id: 'tense', durationSec: 38, prompt: 'High-stakes final-act Japanese anime climax showdown orchestral soundtrack, urgent rapid violin arpeggios, soaring brass, pulsing synth bass, dramatic curtain-call tension, looping instrumental, no vocals' },
  { id: 'victory', durationSec: 16, prompt: 'Triumphant glittering Japanese anime victory fanfare with soaring orchestral strings, bright brass melody, and sparkling piano finale chord, instrumental, no vocals' },
  { id: 'defeat', durationSec: 16, prompt: 'Poignant bittersweet Japanese anime defeat curtain-call cue with solo piano and gentle fading cello chord, instrumental, no vocals' },
];

async function streamToBuffer(stream) {
  if (Buffer.isBuffer(stream)) return stream;
  if (stream instanceof Uint8Array) return Buffer.from(stream);
  const chunks = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

function measureAudio(filePath) {
  const res = spawnSync('ffmpeg', ['-hide_banner', '-i', filePath, '-af', 'ebur128=peak=true', '-f', 'null', '-'], {
    encoding: 'utf8',
  });
  const text = `${res.stdout || ''}\n${res.stderr || ''}`;
  const iMatches = [...text.matchAll(/I:\s*(-?\d+(?:\.\d+)?)\s*LUFS/g)];
  const pMatches = [...text.matchAll(/Peak:\s*(-?\d+(?:\.\d+)?)\s*dBFS/g)];
  const iMatch = iMatches.at(-1);
  const pMatch = pMatches.at(-1);
  return {
    lufs: iMatch ? Number(iMatch[1]) : -70,
    peakDb: pMatch ? Number(pMatch[1]) : -70,
  };
}

function levelAudio(inFile, outMp3, kind) {
  const raw = measureAudio(inFile);
  if (raw.lufs < -42 || raw.peakDb < -25) {
    return { ...raw, tooQuiet: true, outLufs: raw.lufs, bytes: 0 };
  }
  const filter =
    kind === 'sfx'
      ? 'aformat=channel_layouts=mono,aresample=48000,silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-18:TP=-1.5:LRA=9,alimiter=limit=0.95:level=false'
      : 'aresample=48000,loudnorm=I=-16:TP=-1.5:LRA=9,alimiter=limit=0.95:level=false';

  const tmpOut = `${outMp3}.tmp.mp3`;
  execFileSync(
    'ffmpeg',
    ['-y', '-hide_banner', '-loglevel', 'error', '-i', inFile, '-af', filter, '-c:a', 'libmp3lame', '-b:a', kind === 'sfx' ? '96k' : '128k', tmpOut],
    { stdio: 'inherit' }
  );
  fs.renameSync(tmpOut, outMp3);
  const out = measureAudio(outMp3);
  return { ...raw, outLufs: out.lufs, tooQuiet: false, bytes: fs.statSync(outMp3).size };
}

function updateAudioTs() {
  const sfxObj = {};
  for (const s of SFX_SPEC) {
    const files = [];
    for (let t = 1; t <= s.takes; t++) {
      const p = path.join(OUT_SFX, `${s.id}-${t}.mp3`);
      if (fs.existsSync(p) && fs.statSync(p).size > 512) {
        const h = crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex').slice(0, 8);
        files.push(`./audio/sfx/${s.id}-${t}.mp3?v=${h}`);
      }
    }
    sfxObj[s.id] = files;
  }
  const musicObj = {};
  for (const m of MUSIC_SPEC) {
    const p = path.join(OUT_MUSIC, `${m.id}.mp3`);
    if (fs.existsSync(p) && fs.statSync(p).size > 2048) {
      const h = crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex').slice(0, 8);
      musicObj[m.id] = `./audio/music/${m.id}.mp3?v=${h}`;
    } else {
      musicObj[m.id] = null;
    }
  }

  const audioTsPath = path.resolve('src/audio/audio.ts');
  const src = fs.readFileSync(audioTsPath, 'utf8');
  const start = src.indexOf('export const AUDIO_MANIFEST: AudioManifest = {');
  const end = src.indexOf('};\n', start) + 2;
  if (start < 0 || end < 2) throw new Error('Could not locate AUDIO_MANIFEST in src/audio/audio.ts');
  const manifestObj = { sfx: sfxObj, music: musicObj, verifiedByEar: false };
  const replacement = `export const AUDIO_MANIFEST: AudioManifest = ${JSON.stringify(manifestObj, null, 2)};`;
  fs.writeFileSync(audioTsPath, src.slice(0, start) + replacement + src.slice(end), 'utf8');
  const totalSfx = Object.values(sfxObj).reduce((a, b) => a + b.length, 0);
  const totalMusic = Object.values(musicObj).filter(Boolean).length;
  console.log(`Updated src/audio/audio.ts (${totalSfx} SFX takes + ${totalMusic} music tracks wired).`);
}

if (dryRun) {
  console.log(`Dry run: ${SFX_SPEC.length} SFX families (${SFX_SPEC.reduce((a, s) => a + s.takes, 0)} takes), ${MUSIC_SPEC.length} music tracks.`);
  process.exit(0);
}

if (!process.env.ELEVENLABS_API_KEY) {
  console.error('Missing ELEVENLABS_API_KEY in .env');
  process.exit(1);
}

const { ElevenLabsClient } = await import('@elevenlabs/elevenlabs-js');
const client = new ElevenLabsClient();

async function generateSfx(text, durationSeconds, promptInfluence) {
  for (const modelId of ['eleven_text_to_sound_v3', 'eleven_text_to_sound_v2']) {
    try {
      const s = await client.textToSoundEffects.convert({
        text,
        modelId,
        durationSeconds,
        promptInfluence,
        outputFormat: 'mp3_44100_128',
      });
      return { buf: await streamToBuffer(s), modelUsed: modelId };
    } catch (err) {
      const st = err?.statusCode ?? err?.status;
      if (st !== 400 && st !== 422) throw err;
    }
  }
  throw new Error('All SFX models failed');
}

async function generateMusic(prompt, durationSec) {
  for (const modelId of ['music_v2_5', 'music_v2', 'music_v1']) {
    try {
      const s = await client.music.compose({
        prompt,
        musicLengthMs: durationSec * 1000,
        forceInstrumental: true,
        modelId,
        outputFormat: 'auto',
      });
      return { buf: await streamToBuffer(s), modelUsed: modelId };
    } catch (err) {
      const st = err?.statusCode ?? err?.status;
      if (st !== 400 && st !== 422) throw err;
    }
  }
  throw new Error('All Music models failed');
}

const subBefore = await client.user.subscription.get();
console.log(`ElevenLabs before: ${subBefore.characterCount}/${subBefore.characterLimit}`);

for (const s of SFX_SPEC) {
  for (let t = 1; t <= s.takes; t++) {
    const outPath = path.join(OUT_SFX, `${s.id}-${t}.mp3`);
    const rawPath = path.join(RAW_DIR, `${s.id}-${t}.mp3`);
    if (!force && fs.existsSync(outPath) && fs.statSync(outPath).size > 512) {
      console.log(`[SFX cached] ${s.id}-${t}`);
      continue;
    }
    if (!force && fs.existsSync(rawPath) && fs.statSync(rawPath).size > 1024) {
      const m = levelAudio(rawPath, outPath, 'sfx');
      if (!m.tooQuiet) {
        console.log(`[SFX levelled from raw] ${s.id}-${t} -> ${m.outLufs.toFixed(1)} LUFS`);
        continue;
      }
    }
    const influence = Math.min(0.85, Math.max(0.25, s.influence + (t - 2) * 0.08));
    let res = await generateSfx(s.prompt, s.seconds, influence);
    fs.writeFileSync(rawPath, res.buf);
    let m = levelAudio(rawPath, outPath, 'sfx');
    if (m.tooQuiet) {
      console.log(`  [re-roll] ${s.id}-${t} quiet, retrying...`);
      res = await generateSfx(`${s.prompt}, loud crisp transient, close microphone`, s.seconds, 0.55);
      fs.writeFileSync(rawPath, res.buf);
      m = levelAudio(rawPath, outPath, 'sfx');
    }
    console.log(`[SFX] ${s.id}-${t} (${res.modelUsed}) -> ${m.outLufs.toFixed(1)} LUFS`);
  }
}

for (const mSpec of MUSIC_SPEC) {
  const outPath = path.join(OUT_MUSIC, `${mSpec.id}.mp3`);
  const rawPath = path.join(RAW_DIR, `${mSpec.id}.mp3`);
  if (!force && fs.existsSync(outPath) && fs.statSync(outPath).size > 2048) {
    console.log(`[MUSIC cached] ${mSpec.id}`);
    continue;
  }
  if (!force && fs.existsSync(rawPath) && fs.statSync(rawPath).size > 4096) {
    const lvl = levelAudio(rawPath, outPath, 'music');
    console.log(`[MUSIC levelled from raw] ${mSpec.id} -> ${lvl.outLufs.toFixed(1)} LUFS (${(lvl.bytes / 1024).toFixed(0)} KB)`);
    continue;
  }
  const res = await generateMusic(mSpec.prompt, mSpec.durationSec);
  fs.writeFileSync(rawPath, res.buf);
  const lvl = levelAudio(rawPath, outPath, 'music');
  console.log(`[MUSIC] ${mSpec.id} (${res.modelUsed}, ${mSpec.durationSec}s) -> ${lvl.outLufs.toFixed(1)} LUFS (${(lvl.bytes / 1024).toFixed(0)} KB)`);
}

updateAudioTs();
const subAfter = await client.user.subscription.get();
console.log(`ElevenLabs done! Credits delta: ${(subAfter.characterCount ?? 0) - (subBefore.characterCount ?? 0)}`);
