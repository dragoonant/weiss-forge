import type { WsColor, WsSide } from '../engine/types';

export interface WsColorStyle {
  label: string;
  hex: string;
  soft: string;
  glow: string;
  border: string;
  badgeBg: string;
  badgeText: string;
}

export const WS_COLOR_THEME: Record<WsColor, WsColorStyle> = {
  YELLOW: {
    label: 'Yellow',
    hex: '#f5c451',
    soft: 'rgba(245, 196, 81, 0.18)',
    glow: 'rgba(245, 196, 81, 0.45)',
    border: '#eab308',
    badgeBg: 'linear-gradient(135deg, #fde68a, #ca8a04)',
    badgeText: '#1c1507',
  },
  GREEN: {
    label: 'Green',
    hex: '#34d399',
    soft: 'rgba(52, 211, 153, 0.18)',
    glow: 'rgba(52, 211, 153, 0.42)',
    border: '#10b981',
    badgeBg: 'linear-gradient(135deg, #6ee7b7, #059669)',
    badgeText: '#062116',
  },
  RED: {
    label: 'Red',
    hex: '#f43f5e',
    soft: 'rgba(244, 63, 94, 0.18)',
    glow: 'rgba(244, 63, 94, 0.45)',
    border: '#e11d48',
    badgeBg: 'linear-gradient(135deg, #fda4af, #be123c)',
    badgeText: '#fff5f7',
  },
  BLUE: {
    label: 'Blue',
    hex: '#38bdf8',
    soft: 'rgba(56, 189, 248, 0.18)',
    glow: 'rgba(56, 189, 248, 0.45)',
    border: '#0284c7',
    badgeBg: 'linear-gradient(135deg, #7dd3fc, #0369a1)',
    badgeText: '#f0f9ff',
  },
};

export const WS_SIDE_THEME: Record<WsSide, { name: string; subtitle: string; accent: string; surface: string }> = {
  W: {
    name: 'Weiß',
    subtitle: 'Ivory Spotlight',
    accent: '#f3d9a4',
    surface: 'rgba(251, 245, 232, 0.12)',
  },
  S: {
    name: 'Schwarz',
    subtitle: 'Obsidian Velvet',
    accent: '#c084fc',
    surface: 'rgba(139, 92, 246, 0.14)',
  },
};
