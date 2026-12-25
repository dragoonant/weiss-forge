#!/usr/bin/env node
/**
 * Local Flux Studio Playmat Generator for Weiss Forge (Dual-Stage Theater: Ivory Weiß & Obsidian Schwarz)
 * Generates a 16:9 full-bleed top-down woven neoprene playmat texture -> public/art/playmat/dual-stage-mat.webp
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const FLUX_URL = process.env.FLUX_URL || 'http://127.0.0.1:7880';
const args = process.argv.slice(2);
const force = args.includes('--force');
const seedIdx = args.indexOf('--seed');
const seed = seedIdx >= 0 ? Number(args[seedIdx + 1]) : 77412903;

const MASTER_PATH = path.resolve('art/masters/dual-stage-mat.png');
const OUT_DIR = path.resolve('public/art/playmat');
const OUT_PATH = path.join(OUT_DIR, 'dual-stage-mat.webp');
fs.mkdirSync(path.dirname(MASTER_PATH), { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const PROMPT = [
  'Seamless full-bleed overhead background surface texture of a luxury anime card theater tabletop playmat filling 100 percent of the frame,',
  'deep obsidian velvet and dark amethyst-indigo upper half transitioning across a sleek champagne-gold luminous horizon line into a warm dusky pearl-ivory and charcoal lower half,',
  'subtle woven neoprene fabric micro-grain with delicate geometric stage spotlight arcs and a refined central golden compass diamond dead-center on the horizontal divider,',
  'symmetrical left-to-right, rich dark atmospheric corners for crisp readability behind cards, clean uncluttered surface, wordless and untitled, full-bleed edge-to-edge.',
].join(' ');

async function generateFluxPlaymat(prompt, useSeed) {
  console.log(`Submitting Flux Dual-Stage playmat job (seed=${useSeed}, 16:9, 2 MP)...`);
  const postRes = await fetch(`${FLUX_URL}/api/jobs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'klein',
      mode: 't2i',
      prompt,
      aspect: '16:9',
      megapixels: 2,
      batch: 1,
      seed: useSeed,
    }),
  });
  if (!postRes.ok) throw new Error(`Flux POST failed: HTTP ${postRes.status} ${await postRes.text()}`);
  const job = await postRes.json();
  const id = job.id;

  const deadline = Date.now() + 900_000;
  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, 1500));
    const stRes = await fetch(`${FLUX_URL}/api/jobs/${id}`);
    const st = await stRes.json();
    if (st.status === 'done' && st.images && st.images.length > 0) {
      const imgRes = await fetch(`${FLUX_URL}/files/${id}/${st.images[0]}`);
      if (!imgRes.ok) throw new Error(`Image fetch failed: HTTP ${imgRes.status}`);
      return Buffer.from(await imgRes.arrayBuffer());
    }
    if (st.status === 'error' || st.status === 'failed' || st.status === 'cancelled') {
      throw new Error(`Flux job ${id} failed: ${JSON.stringify(st.log?.slice(-5) || st)}`);
    }
  }
  throw new Error('Flux playmat job timed out');
}

function wirePlaymat() {
  const manifestPath = path.resolve('src/client/artManifest.ts');
  let src = fs.readFileSync(manifestPath, 'utf8');
  const hash = crypto.createHash('sha1').update(fs.readFileSync(OUT_PATH)).digest('hex').slice(0, 8);
  const block = `export const PLAYMAT_ART_MANIFEST: Record<string, string> = {\n  "dual-stage": "./art/playmat/dual-stage-mat.webp?v=${hash}"\n};`;
  src = src.replace(/export const PLAYMAT_ART_MANIFEST: Record<string, string> = \{[\s\S]*?\};/, block);
  fs.writeFileSync(manifestPath, src, 'utf8');
  console.log(`Wired PLAYMAT_ART_MANIFEST['dual-stage'] -> ./art/playmat/dual-stage-mat.webp?v=${hash}`);
}

async function main() {
  if (!force && fs.existsSync(OUT_PATH) && fs.statSync(OUT_PATH).size > 10_000) {
    console.log(`Playmat already exists at ${OUT_PATH}`);
    wirePlaymat();
    return;
  }
  const pngBuf = await generateFluxPlaymat(PROMPT, seed);
  fs.writeFileSync(MASTER_PATH, pngBuf);
  const meta = await sharp(pngBuf).metadata();
  const w = meta.width || 1920;
  const h = meta.height || 1080;
  const cropH = Math.floor(h * 0.96);
  await sharp(pngBuf)
    .extract({ left: 0, top: 0, width: w, height: cropH })
    .resize(1280, 720, { fit: 'cover', position: 'centre' })
    .webp({ quality: 85 })
    .toFile(OUT_PATH);
  console.log(`Encoded ${OUT_PATH} (${(fs.statSync(OUT_PATH).size / 1024).toFixed(1)} KB).`);
  wirePlaymat();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
