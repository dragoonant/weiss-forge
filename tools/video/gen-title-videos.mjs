#!/usr/bin/env node
/**
 * Gemini Omni 1.2 Flash Title-Screen Anime Battle Video Generator for Weiss Forge (M11)
 * - Uses the installed Gemini API plugin's generate_video.py
 * - Runs all 3 Weiß vs Schwarz clash videos in parallel (--batch --concurrency 3)
 * - Uses our Glossy 2D Anime card illustrations as character appearance references
 * - Encodes web-ready muted fast-start 720p 24fps H.264 MP4s into public/video/battle-1..3.mp4
 * - Wires src/client/titleVideos.ts with content-hashed URLs
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';

const envPath = path.resolve('.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const force = args.includes('--force');

const RAW_DIR = path.resolve('video/raw');
const OUT_DIR = path.resolve('public/video');
fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const PLUGIN_SCRIPT = path.join(
  os.homedir(),
  '.gemini',
  'config',
  'plugins',
  'gemini-api',
  'skills',
  'gemini-omni-flash-api',
  'scripts',
  'video',
  'generate_video.py'
);

const VIDEO_SPECS = [
  {
    id: 'battle-1',
    label: 'Hololive vs Frieren',
    leftCardId: 'HOL/W104-E123',
    rightCardId: 'SFN/S108-E083',
    refs: [
      path.resolve('public/art/cards/hol-w104-e123.webp'),
      path.resolve('public/art/cards/sfn-s108-e083.webp'),
    ],
    duration: 10,
    resolution: '720p',
    prompt:
      'In a single continuous unbroken sweeping camera orbit with crisp fluid animation, a high-budget glossy 2D Japanese anime showcase battle inside a grand dual-stage theater bathed in warm champagne-ivory spotlights on the left and deep obsidian-amethyst starlight on the right. On the left, the blue-haired idol singer in royal sapphire and gold stage dress from the first reference image leaps gracefully summoning swirling shooting-star comets of golden light; on the right, the violet-haired mage girl in a dark traveler coat from the second reference image raises her wooden staff unleashing blazing crystalline violet-cyan mana beams. Their radiant energy waves collide dead-center in a dazzling burst of shimmering petals, prism sparks, and floating stardust. Use the reference images strictly as character appearance and glossy 2D anime art style references rather than starting frames. Vibrant cel-shading, dynamic rim lighting, wordless and untitled, full-bleed.',
  },
  {
    id: 'battle-2',
    label: 'Bocchi vs 【OSHI NO KO】',
    leftCardId: 'BTR/W107-E070',
    rightCardId: 'OSK/S107-TE10',
    refs: [
      path.resolve('public/art/cards/btr-w107-e070.webp'),
      path.resolve('public/art/cards/osk-s107-te10.webp'),
    ],
    duration: 10,
    resolution: '720p',
    prompt:
      'In a single continuous unbroken dramatic low-angle tracking shot, a high-budget glossy 2D Japanese anime live-stage showdown inside a glittering grand concert hall with ivory-gold beams on the left and neon magenta-violet velvet curtains on the right. On the left, the pink-haired guitarist girl in a pink track jacket from the first reference image strums her black-and-gold electric guitar unleashing roaring golden-pink sonic shockwaves; on the right, the radiant violet-haired pop idol in a sparkling crimson-and-white concert dress from the second reference image spins gracefully projecting cascading starlight ribbons and glowing prism spotlights. Soundwaves and starlight collide dead-center in an exhilarating shower of shimmering confetti and glowing embers. Use the reference images strictly as character appearance and glossy 2D anime style references rather than starting frames. Crisp fine linework, luminous cel-shading, wordless and untitled, full-bleed.',
  },
  {
    id: 'battle-3',
    label: 'Lycoris vs Fate/stay night',
    leftCardId: 'LRC/W105-E003',
    rightCardId: 'FS/S77-E003',
    refs: [
      path.resolve('public/art/cards/lrc-w105-e003.webp'),
      path.resolve('public/art/cards/fs-s77-e003.webp'),
    ],
    duration: 10,
    resolution: '720p',
    prompt:
      'In a single continuous unbroken sweeping cinematic anime tracking shot, a high-budget glossy 2D Japanese anime duel across a moonlit grand stage plaza split between warm ivory-crimson twilight light on the left and radiant golden-sapphire magic on the right. On the left, the agile blonde-and-black-haired uniformed anime duo from the first reference image vault smoothly through swirling crimson sparks and rose petals; on the right, the golden-haired knight heroine in silver-and-royal-blue armored gown from the second reference image swings her luminous golden holy blade releasing a towering wave of champagne-gold light. Crimson twilight sparks and golden holy light clash dead-center in a dramatic prismatic shockwave as the camera sweeps smoothly around them. Use the reference images strictly as character appearance and glossy 2D anime style references rather than starting frames. Vivid cel-shading, dramatic lighting, wordless and untitled, full-bleed.',
  },
];

function transcodeWebMp4(inFile, outFile) {
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      inFile,
      '-an',
      '-vf',
      'scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,fps=24',
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      '25',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      outFile,
    ],
    { stdio: 'inherit' }
  );
  return fs.statSync(outFile).size;
}

function updateManifest() {
  const entries = [];
  for (const spec of VIDEO_SPECS) {
    const outPath = path.join(OUT_DIR, `${spec.id}.mp4`);
    if (fs.existsSync(outPath) && fs.statSync(outPath).size > 16384) {
      const hash = crypto.createHash('sha1').update(fs.readFileSync(outPath)).digest('hex').slice(0, 8);
      entries.push({
        id: spec.id,
        label: spec.label,
        leftCardId: spec.leftCardId,
        rightCardId: spec.rightCardId,
        src: `./video/${spec.id}.mp4?v=${hash}`,
      });
    }
  }
  const manifestPath = path.resolve('src/client/titleVideos.ts');
  const content = `export interface TitleVideoSpec {
  id: string;
  label: string;
  leftCardId: string;
  rightCardId: string;
  src: string;
}

export const TITLE_VIDEOS: TitleVideoSpec[] = ${JSON.stringify(entries, null, 2)};
`;
  fs.writeFileSync(manifestPath, content, 'utf8');
  console.log(`Updated src/client/titleVideos.ts (${entries.length} battle videos wired).`);
}

if (dryRun) {
  console.log(`Dry run: plugin exists=${fs.existsSync(PLUGIN_SCRIPT)}, specs=${VIDEO_SPECS.length}`);
  process.exit(0);
}

if (!fs.existsSync(PLUGIN_SCRIPT)) {
  console.error(`Gemini Omni Flash plugin script missing at ${PLUGIN_SCRIPT}`);
  process.exit(1);
}
if (!process.env.GEMINI_API_KEY) {
  console.error('Missing GEMINI_API_KEY in .env');
  process.exit(1);
}

const jobs = [];
for (const spec of VIDEO_SPECS) {
  const rawOut = path.join(RAW_DIR, `${spec.id}.mp4`);
  const webOut = path.join(OUT_DIR, `${spec.id}.mp4`);
  if (!force && fs.existsSync(rawOut) && fs.statSync(rawOut).size > 50_000) {
    const sz = transcodeWebMp4(rawOut, webOut);
    console.log(`[VIDEO cached] ${spec.id}.mp4 (${(sz / 1024 / 1024).toFixed(2)} MB)`);
    continue;
  }
  for (const ref of spec.refs) {
    if (!fs.existsSync(ref)) throw new Error(`Missing reference card art: ${ref}`);
  }
  jobs.push({
    prompt: spec.prompt,
    image: spec.refs,
    duration: spec.duration,
    resolution: spec.resolution,
    aspect_ratio: '16:9',
    output: rawOut,
  });
}

if (jobs.length > 0) {
  const batchFile = path.join(RAW_DIR, 'jobs.json');
  fs.writeFileSync(batchFile, JSON.stringify(jobs, null, 2), 'utf8');
  console.log(`Launching ${jobs.length} Gemini Omni 1.2 Flash video jobs in parallel...`);
  const res = spawnSync(
    'python',
    [PLUGIN_SCRIPT, '--batch', batchFile, '--concurrency', String(jobs.length), '--timeout', '600'],
    { stdio: 'inherit', env: process.env }
  );
  if (res.status !== 0) {
    console.error(`generate_video.py exited with code ${res.status}`);
    process.exit(res.status || 1);
  }
  for (const spec of VIDEO_SPECS) {
    const rawOut = path.join(RAW_DIR, `${spec.id}.mp4`);
    const webOut = path.join(OUT_DIR, `${spec.id}.mp4`);
    if (fs.existsSync(rawOut) && fs.statSync(rawOut).size > 50_000) {
      const sz = transcodeWebMp4(rawOut, webOut);
      console.log(`[VIDEO ready] ${spec.id}.mp4 (${(sz / 1024 / 1024).toFixed(2)} MB)`);
    }
  }
}

updateManifest();
