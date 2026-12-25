#!/usr/bin/env node
/**
 * Local Video Studio (HunyuanVideo 1.5 / Wan 2.2) Title-Screen Anime Battle Video Generator
 * Fallback used when Gemini AI Studio monthly spend cap blocks Gemini Omni 1.2 Flash.
 * Encodes web-ready muted fast-start 720p 24fps H.264 MP4s into public/video/battle-1..3.mp4
 * and wires src/client/titleVideos.ts with content-hashed URLs.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const VIDEO_URL = process.env.VIDEO_URL || 'http://127.0.0.1:7870';
const RAW_DIR = path.resolve('video/raw-local');
const OUT_DIR = path.resolve('public/video');
fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const force = process.argv.includes('--force');

const VIDEO_SPECS = [
  {
    id: 'battle-1',
    label: 'Hololive vs Frieren',
    leftCardId: 'HOL/W104-E123',
    rightCardId: 'SFN/S108-E083',
    seed: 7104123,
    prompt:
      'High-budget 2D Japanese anime theatrical stage battle inside a grand dual-stage theater bathed in warm champagne-ivory spotlights on the left and deep obsidian-amethyst starlight on the right. On the left, a glossy azure-blue-haired anime idol singer in a royal sapphire-and-gold stage dress leaps gracefully summoning swirling shooting-star comets of golden light; on the right, a deep-violet-haired anime mage girl in a dark traveler coat raises her wooden staff unleashing blazing crystalline violet-cyan mana beams. Their radiant energy waves collide dead-center in a dazzling burst of shimmering petals, prism sparks, and floating stardust. Smooth sweeping cinematic camera orbit, crisp anime cel shading, vibrant rim lighting, wordless and untitled.',
  },
  {
    id: 'battle-2',
    label: 'Bocchi vs 【OSHI NO KO】',
    leftCardId: 'BTR/W107-E070',
    rightCardId: 'OSK/S107-TE10',
    seed: 7107070,
    prompt:
      'High-budget 2D Japanese anime live-stage showdown inside a glittering grand concert theater with warm ivory-gold beams on the left and neon magenta-violet velvet curtains on the right. On the left, a bubblegum-pink-haired anime guitarist girl in a pink track jacket strums a glossy black-and-gold electric guitar unleashing roaring golden-pink sonic shockwaves; on the right, a violet-magenta-haired anime pop idol in a sparkling crimson-and-white concert dress spins gracefully projecting cascading starlight ribbons and prism spotlights. Soundwaves and starlight collide dead-center in a radiant shower of shimmering confetti and embers. Dramatic low-angle tracking shot, crisp anime linework, luminous cel shading, wordless and untitled.',
  },
  {
    id: 'battle-3',
    label: 'Lycoris vs Fate/stay night',
    leftCardId: 'LRC/W105-E003',
    rightCardId: 'FS/S77-E003',
    seed: 7105003,
    prompt:
      'High-budget 2D Japanese anime clash across a moonlit grand stage plaza split between warm ivory-crimson twilight light on the left and radiant golden-sapphire magic on the right. On the left, a blonde bob-haired girl in a scarlet uniform and a long black-haired girl in a navy uniform vault gracefully through swirling crimson sparks and rose petals; on the right, a braided golden-blonde anime knight heroine in silver-and-royal-blue armored gown swings her luminous golden holy sword releasing a towering wave of champagne-gold light. Crimson twilight sparks and golden holy light clash dead-center in a prismatic shockwave. Sweeping cinematic anime camera tracking shot, vivid cel shading, wordless and untitled.',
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
      '24',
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

async function pickBestModel() {
  const r = await fetch(`${VIDEO_URL}/api/status`);
  if (!r.ok) throw new Error(`Video Studio status HTTP ${r.status}`);
  const st = await r.json();
  const models = st.models || {};
  // Prefer Wan 2.2 14B 4-step LoRA or HunyuanVideo 1.5 4-step LoRA (fast + high quality)
  if (models.hunyuan?.installed?.t2v) {
    return { model: 'hunyuan', preset: 'draft', seconds: 5, upscale: false };
  }
  if (models.wan14b?.installed?.t2v) {
    return { model: 'wan14b', preset: 'draft', seconds: 5, upscale: false };
  }
  if (models.wan5b?.installed?.t2v) {
    return { model: 'wan5b', preset: 'draft', seconds: 5, upscale: false };
  }
  throw new Error(`No T2V video weights installed in Video Studio: ${JSON.stringify(models)}`);
}

async function generateOne(spec, cfg) {
  const rawOut = path.join(RAW_DIR, `${spec.id}.mp4`);
  const webOut = path.join(OUT_DIR, `${spec.id}.mp4`);
  if (!force && fs.existsSync(rawOut) && fs.statSync(rawOut).size > 50_000) {
    const sz = transcodeWebMp4(rawOut, webOut);
    console.log(`[cached] ${spec.id}.mp4 (${(sz / 1024 / 1024).toFixed(2)} MB)`);
    return;
  }

  console.log(`[start] ${spec.id} (${spec.label}) via ${cfg.model}/${cfg.preset} ${cfg.seconds}s...`);
  const t0 = Date.now();
  const res = await fetch(`${VIDEO_URL}/api/jobs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: cfg.model,
      mode: 't2v',
      preset: cfg.preset,
      aspect: '16:9',
      seconds: cfg.seconds,
      upscale: cfg.upscale,
      seed: spec.seed,
      prompt: spec.prompt,
    }),
  });
  if (!res.ok) throw new Error(`POST /api/jobs HTTP ${res.status}: ${await res.text()}`);
  const job = await res.json();

  const deadline = Date.now() + 900_000;
  let lastPhase = '';
  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, 3000));
    const stRes = await fetch(`${VIDEO_URL}/api/jobs/${job.id}`);
    const st = await stRes.json();
    if (st.phase && st.phase !== lastPhase) {
      lastPhase = st.phase;
      console.log(`  [${spec.id}] ${st.phase} (${Math.round((st.progress || 0) * 100)}%)`);
    }
    if (st.status === 'done' && st.video) {
      const vr = await fetch(`${VIDEO_URL}/files/${job.id}/${st.video}`);
      if (!vr.ok) throw new Error(`Fetch video failed HTTP ${vr.status}`);
      fs.writeFileSync(rawOut, Buffer.from(await vr.arrayBuffer()));
      const sz = transcodeWebMp4(rawOut, webOut);
      console.log(`[done] ${spec.id}.mp4 in ${((Date.now() - t0) / 1000).toFixed(1)}s (${(sz / 1024 / 1024).toFixed(2)} MB)`);
      return;
    }
    if (st.status === 'failed' || st.status === 'cancelled') {
      throw new Error(`Video job ${job.id} ${st.status}: ${st.error || JSON.stringify(st.log?.slice(-5))}`);
    }
  }
  throw new Error(`Video job ${job.id} timed out`);
}

async function main() {
  const cfg = await pickBestModel();
  console.log(`Video Studio ready: using ${JSON.stringify(cfg)}`);
  for (const spec of VIDEO_SPECS) {
    await generateOne(spec, cfg);
  }
  updateManifest();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
