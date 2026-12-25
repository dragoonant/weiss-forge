#!/usr/bin/env node
/**
 * Rule 21 + Rule 8 + Rule 24 + Rule 29 automated look & UI hygiene check.
 * Ensures Weiss Forge uses its unique Dual-Stage Theater skin (Ivory Weiss / Obsidian Schwarz)
 * and contains zero sibling skin tokens, zero native tooltips, and zero pixel-look fonts.
 */
import fs from 'node:fs';
import path from 'node:path';

const errors = [];

const cssPath = 'src/client/styles.css';
if (fs.existsSync(cssPath)) {
  const css = fs.readFileSync(cssPath, 'utf8');
  const bannedCss = [
    { pattern: /Cinzel|Alegreya|Press Start 2P|Silkscreen|VT323/i, why: 'Sibling/pixel typeface not allowed in Dual-Stage Theater UI' },
    { pattern: /image-rendering:\s*pixelated/i, why: 'Rule 29: never pixel-look interface' },
    { pattern: /filigree|parchment|clockface|rec-ticker|stadium-mat|pf-arena|pokeball/i, why: 'Rule 21: must not look like Poke Forge / Lorecannae / Magitek Wars / Xross Forge' },
  ];
  for (const b of bannedCss) {
    if (b.pattern.test(css)) errors.push(`styles.css matched ${b.pattern}: ${b.why}`);
  }
  if (!css.includes('user-select: none') || !css.includes('-webkit-touch-callout: none')) {
    errors.push('styles.css missing Rule 24 mobile no-select block');
  }
}

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else if (ent.name.endsWith('.tsx')) {
      const txt = fs.readFileSync(p, 'utf8');
      if (/\btitle\s*=\s*["'{]/.test(txt)) {
        errors.push(`${p}: contains native title= tooltip attribute (Rule 8 violation)`);
      }
      if (/<title[\s>]/.test(txt)) {
        errors.push(`${p}: contains SVG/HTML <title> tooltip tag (Rule 8 violation)`);
      }
    }
  }
}
walk('src');

if (errors.length > 0) {
  console.error(`check-look FAILED (${errors.length} errors):`);
  for (const e of errors) console.error('  -', e);
  process.exit(1);
}
console.log('check-look OK: Dual-Stage Theater skin unique (Rule 21), zero native tooltips (Rule 8), Rule 24/29 verified.');
