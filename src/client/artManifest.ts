// Populated with content-hashed WebP paths in M5 (tools/art/gen-cards.mjs & gen-playmat.mjs)
export const CARD_ART_MANIFEST: Record<string, string> = {};

export const PLAYMAT_ART_MANIFEST: Record<string, string> = {};

export function getCardArtUrl(cardId: string): string | null {
  return CARD_ART_MANIFEST[cardId] ?? null;
}

export function getPlaymatUrl(): string | null {
  return PLAYMAT_ART_MANIFEST['dual-stage'] ?? null;
}
