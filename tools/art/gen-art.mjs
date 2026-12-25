#!/usr/bin/env node
/**
 * Local Flux Studio Glossy 2D Anime Card Art Generator for Weiss Forge (M5)
 * Usage:
 *   node tools/art/gen-art.mjs --dry-run
 *   node tools/art/gen-art.mjs --audition
 *   node tools/art/gen-art.mjs [--sample N] [--only CARD_ID] [--force] [--sheet] [--manifest]
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { AUDITION_STYLES, buildFullPrompt, DEFAULT_STYLE_ID } from './subjects.mjs';

const FLUX_URL = process.env.FLUX_URL || 'http://127.0.0.1:7880';
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const runAudition = args.includes('--audition');
const force = args.includes('--force');
const onlySheet = args.includes('--sheet');
const onlyManifest = args.includes('--manifest');
const sampleIdx = args.indexOf('--sample');
const limit = sampleIdx >= 0 ? Number(args[sampleIdx + 1]) : Infinity;
const onlyIdx = args.indexOf('--only');
const onlyId = onlyIdx >= 0 ? args[onlyIdx + 1] : null;
const styleIdx = args.indexOf('--style');
const styleId = styleIdx >= 0 ? args[styleIdx + 1] : DEFAULT_STYLE_ID;

const MASTERS_DIR = path.resolve('art/masters');
const AUDITION_DIR = path.resolve('art/audition');
const OUT_DIR = path.resolve('public/art/cards');
fs.mkdirSync(MASTERS_DIR, { recursive: true });
fs.mkdirSync(AUDITION_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const cardsTs = fs.readFileSync('src/data/cards.generated.ts', 'utf8');
const cardsMap = JSON.parse(cardsTs.slice(cardsTs.indexOf('= {') + 2, cardsTs.lastIndexOf('}') + 1));
const allCards = Object.values(cardsMap);

function slugOf(cardId) {
  return cardId.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function deterministicSeed(str, offset = 0) {
  const h = crypto.createHash('sha256').update(str).digest();
  return ((h.readUInt32BE(0) + offset * 9973) >>> 0) % 2_000_000_000;
}

async function setFreeAfter(flag) {
  await fetch(`${FLUX_URL}/api/settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ freeAfter: flag }),
  }).catch(() => {});
}

const FEATURED_PRIORITY = [
  'HOL/W104-E123',
  'SFN/S108-E083',
  'BTR/W107-E070',
  'OSK/S107-TE10',
  'LRC/W105-E003',
  'FS/S77-E003',
];

async function generateFluxImageOnce(prompt, seed, aspect = '3:4') {
  const postRes = await fetch(`${FLUX_URL}/api/jobs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'klein',
      mode: 't2i',
      prompt,
      aspect,
      megapixels: 1,
      batch: 1,
      seed,
    }),
  });
  if (!postRes.ok) {
    throw new Error(`Flux POST failed: HTTP ${postRes.status} ${await postRes.text()}`);
  }
  const job = await postRes.json();
  const id = job.id;

  const deadline = Date.now() + 900_000;
  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, 1200));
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
  throw new Error(`Flux job ${id} timed out`);
}

async function generateFluxImage(prompt, seed, aspect = '3:4') {
  let lastErr = null;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      return await generateFluxImageOnce(prompt, seed + (attempt - 1) * 31, aspect);
    } catch (err) {
      lastErr = err;
      console.warn(`  [retry ${attempt}/4] Flux error: ${String(err).slice(0, 140)} — waiting 10s...`);
      await new Promise(r => setTimeout(r, 10_000));
    }
  }
  throw lastErr;
}

async function encodeCardWebp(pngBuf, outPath, isClimax) {
  const meta = await sharp(pngBuf).metadata();
  const w = meta.width || 768;
  const h = meta.height || 1024;
  // Crop bottom 4% to strip any edge artifacts
  const cropH = Math.floor(h * 0.96);
  const targetW = isClimax ? 512 : 384;
  const targetH = isClimax ? 384 : 512;

  await sharp(pngBuf)
    .extract({ left: 0, top: 0, width: w, height: cropH })
    .resize(targetW, targetH, { fit: 'cover', position: 'centre' })
    .webp({ quality: 84 })
    .toFile(outPath);
}

function updateManifest() {
  const manifestPath = path.resolve('src/client/artManifest.ts');
  const existing = fs.readFileSync(manifestPath, 'utf8');
  const playmatMatch = existing.match(/export const PLAYMAT_ART_MANIFEST: Record<string, string> = \{[\s\S]*?\};/);
  const playmatBlock = playmatMatch ? playmatMatch[0] : 'export const PLAYMAT_ART_MANIFEST: Record<string, string> = {};';

  const entries = [];
  for (const card of allCards) {
    const slug = slugOf(card.id);
    const outFile = path.join(OUT_DIR, `${slug}.webp`);
    if (fs.existsSync(outFile)) {
      const hash = crypto.createHash('sha1').update(fs.readFileSync(outFile)).digest('hex').slice(0, 8);
      entries.push(`  "${card.id}": "./art/cards/${slug}.webp?v=${hash}"`);
    }
  }

  const src = `// Auto-updated by tools/art/gen-art.mjs — content-hashed Flux Studio WebP assets
export const CARD_ART_MANIFEST: Record<string, string> = {\n${entries.join(',\n')}\n};

${playmatBlock}

export function getCardArtUrl(cardId: string): string | null {
  return CARD_ART_MANIFEST[cardId] ?? null;
}

export function getPlaymatUrl(): string | null {
  return PLAYMAT_ART_MANIFEST['dual-stage'] ?? null;
}
`;
  fs.writeFileSync(manifestPath, src, 'utf8');
  console.log(`Updated src/client/artManifest.ts (${entries.length}/${allCards.length} cards wired).`);
}

async function buildContactSheets() {
  const perSheet = 16;
  const cols = 4;
  const cellW = 240;
  const cellH = 310;
  const available = allCards.filter(c => fs.existsSync(path.join(OUT_DIR, `${slugOf(c.id)}.webp`)));
  const sheetCount = Math.ceil(available.length / perSheet);

  for (let s = 0; s < sheetCount; s++) {
    const slice = available.slice(s * perSheet, (s + 1) * perSheet);
    const rows = Math.ceil(slice.length / cols);
    const composites = [];
    for (let i = 0; i < slice.length; i++) {
      const card = slice[i];
      const slug = slugOf(card.id);
      const col = i % cols;
      const row = Math.floor(i / cols);
      const thumb = await sharp(path.join(OUT_DIR, `${slug}.webp`))
        .resize(cellW - 12, cellH - 42, { fit: 'cover' })
        .png()
        .toBuffer();
      composites.push({ input: thumb, left: col * cellW + 6, top: row * cellH + 6 });
      const safeLabel = `${card.id} ${card.name}`.slice(0, 30).replace(/&/g, '&amp;').replace(/</g, '&lt;');
      const labelSvg = Buffer.from(
        `<svg width="${cellW}" height="32"><rect width="${cellW}" height="32" fill="#120e1c"/><text x="8" y="21" font-family="Arial" font-size="11" fill="#f7f0df">${safeLabel}</text></svg>`
      );
      composites.push({ input: labelSvg, left: col * cellW, top: row * cellH + cellH - 34 });
    }
    const outSheet = path.join(AUDITION_DIR, `cards-sheet-${s + 1}.png`);
    await sharp({
      create: { width: cols * cellW, height: rows * cellH, channels: 4, background: { r: 16, g: 13, b: 26, alpha: 1 } },
    })
      .composite(composites)
      .png()
      .toFile(outSheet);
  }
  console.log(`Built ${sheetCount} labeled 4x4 QC contact sheets in art/audition/ (${available.length} cards).`);
}

async function doAudition() {
  const sampleCards = [
    cardsMap['HOL/W104-E123'], // Weiß iconic idol (Suisei)
    cardsMap['SFN/S108-E083'], // Schwarz iconic mage (Fern)
    cardsMap['FS/S77-E014'],   // Climax widescreen (Excalibur)
  ];
  await setFreeAfter(false);
  const cols = AUDITION_STYLES.length;
  const rows = sampleCards.length;
  const cellW = 280;
  const cellH = 360;
  const composites = [];

  for (let r = 0; r < rows; r++) {
    const card = sampleCards[r];
    for (let c = 0; c < cols; c++) {
      const st = AUDITION_STYLES[c];
      const prompt = buildFullPrompt(card, st.id);
      const seed = deterministicSeed(`${card.id}|${st.id}`);
      const aspect = card.type === 'Climax' ? '4:3' : '3:4';
      console.log(`Audition [${st.id}] -> ${card.name} (${aspect})...`);
      const buf = await generateFluxImage(prompt, seed, aspect);
      const thumb = await sharp(buf).resize(cellW - 12, cellH - 44, { fit: 'cover' }).png().toBuffer();
      composites.push({ input: thumb, left: c * cellW + 6, top: r * cellH + 6 });
      const label = `${st.id} | ${card.name}`.slice(0, 34).replace(/&/g, '&amp;').replace(/</g, '&lt;');
      const svg = Buffer.from(
        `<svg width="${cellW}" height="34"><rect width="${cellW}" height="34" fill="#120e1c"/><text x="8" y="22" font-family="Arial" font-size="11" fill="#fde68a">${label}</text></svg>`
      );
      composites.push({ input: svg, left: c * cellW, top: r * cellH + cellH - 36 });
    }
  }
  const sheetPath = path.join(AUDITION_DIR, 'style-audition-4x3.png');
  await sharp({
    create: { width: cols * cellW, height: rows * cellH, channels: 4, background: { r: 14, g: 11, b: 22, alpha: 1 } },
  })
    .composite(composites)
    .png()
    .toFile(sheetPath);
  console.log(`Saved 4-style audition contact sheet to ${sheetPath}`);
}

async function main() {
  if (onlyManifest) {
    updateManifest();
    return;
  }
  if (onlySheet) {
    await buildContactSheets();
    return;
  }
  if (runAudition) {
    await doAudition();
    return;
  }

  let targets = allCards;
  if (onlyId) {
    targets = allCards.filter(c => c.id === onlyId || c.name === onlyId);
    if (targets.length === 0) throw new Error(`Card not found: ${onlyId}`);
  } else {
    targets = allCards
      .filter(c => force || !fs.existsSync(path.join(OUT_DIR, `${slugOf(c.id)}.webp`)))
      .sort((a, b) => {
        const pa = FEATURED_PRIORITY.indexOf(a.id);
        const pb = FEATURED_PRIORITY.indexOf(b.id);
        if (pa >= 0 && pb >= 0) return pa - pb;
        if (pa >= 0) return -1;
        if (pb >= 0) return 1;
        return 0;
      });
  }
  if (Number.isFinite(limit)) targets = targets.slice(0, limit);

  console.log(`Flux Studio Card Art Plan: ${targets.length} card(s) to render using style "${styleId}".`);
  if (dryRun) {
    for (const c of targets.slice(0, 5)) {
      console.log(`  [${c.id}] ${c.name} -> ${buildFullPrompt(c, styleId).slice(0, 140)}...`);
    }
    return;
  }

  await setFreeAfter(false);
  const t0 = Date.now();
  let done = 0;

  for (const card of targets) {
    const slug = slugOf(card.id);
    const outPath = path.join(OUT_DIR, `${slug}.webp`);
    const masterPath = path.join(MASTERS_DIR, `${slug}.png`);

    let seedOffset = 0;
    if (force && fs.existsSync(masterPath)) {
      const prevName = `${slug}.prev-${Date.now()}.png`;
      fs.renameSync(masterPath, path.join(MASTERS_DIR, prevName));
      seedOffset = Math.floor(Date.now() % 1000) + 1;
    }

    const prompt = buildFullPrompt(card, styleId);
    const seed = deterministicSeed(`${card.id}|${styleId}`, seedOffset);
    const aspect = card.type === 'Climax' ? '4:3' : '3:4';

    const c0 = Date.now();
    const pngBuf = await generateFluxImage(prompt, seed, aspect);
    fs.writeFileSync(masterPath, pngBuf);
    await encodeCardWebp(pngBuf, outPath, card.type === 'Climax');
    done++;
    const sec = ((Date.now() - c0) / 1000).toFixed(1);
    const avg = ((Date.now() - t0) / 1000 / done).toFixed(1);
    console.log(`[${done}/${targets.length}] ${card.id} (${card.name}) -> ${sec}s (avg ${avg}s)`);

    // Update manifest every 20 cards so progress is always resumable & live
    if (done % 20 === 0) updateManifest();
  }

  updateManifest();
  await buildContactSheets();
  await setFreeAfter(true);
  console.log(`Batch complete: ${done} cards rendered in ${((Date.now() - t0) / 1000).toFixed(1)}s.`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
