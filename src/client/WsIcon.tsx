import React from 'react';
import type { TriggerIcon, WsColor, WsSide } from '../engine/types';
import { WS_COLOR_THEME } from './wsTheme';

export const TriggerGlyph: React.FC<{ icon: TriggerIcon; size?: number }> = ({ icon, size = 16 }) => {
  switch (icon) {
    case 'SOUL':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2L19 12L12 22L5 12Z" fill="#f8fafc" stroke="#f5c451" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="3.2" fill="#f5c451" />
        </svg>
      );
    case 'COMEBACK':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <rect x="5" y="3" width="14" height="18" rx="2" fill="#be123c" stroke="#fda4af" strokeWidth="1.6" />
          <path d="M9 12h6M12 9l3 3-3 3" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'GATE':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 7h16M7 7v13M17 7v13M4 11h16" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'TREASURE':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 16l3-8h10l3 8H4z" fill="#fbbf24" stroke="#fef3c7" strokeWidth="1.5" />
          <path d="M7 12h10" stroke="#92400e" strokeWidth="1.4" />
        </svg>
      );
    case 'STANDBY':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <rect x="4" y="5" width="16" height="14" rx="2" fill="#9f1239" stroke="#fb7185" strokeWidth="1.5" />
          <path d="M9 12h6M12 9v6" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'CHOICE':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3l8 5v8l-8 5-8-5V8l8-5z" fill="#ca8a04" stroke="#fef08a" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="3" fill="#fff" />
        </svg>
      );
    case 'DRAW':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 6c3 0 6 1 8 3 2-2 5-3 8-3v12c-3 0-6 1-8 3-2-2-5-3-8-3V6z" fill="#0369a1" stroke="#bae6fd" strokeWidth="1.5" />
        </svg>
      );
    case 'RETURN':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 10c4-4 10-4 14 0M6 15c3-3 8-3 12 0" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M15 7l4 3-4 3" stroke="#fde047" strokeWidth="2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'SHOT':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#f97316" stroke="#ffedd5" strokeWidth="1.4" />
        </svg>
      );
    case 'POOL':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="13" r="7" fill="#059669" stroke="#a7f3d0" strokeWidth="1.5" />
          <path d="M9 5h6l-1 3h-4z" fill="#a7f3d0" />
        </svg>
      );
  }
};

export const ColorOrb: React.FC<{ color: WsColor; size?: number }> = ({ color, size = 12 }) => {
  const th = WS_COLOR_THEME[color];
  return (
    <span
      className="wf-color-orb"
      style={{
        width: size,
        height: size,
        background: th.badgeBg,
        boxShadow: `0 0 8px ${th.glow}`,
      }}
    />
  );
};

export const SideBadge: React.FC<{ side: WsSide }> = ({ side }) => (
  <span className={`wf-side-badge wf-side-${side.toLowerCase()}`}>
    {side === 'W' ? 'WEIß' : 'SCHWARZ'}
  </span>
);

export const DualStageCrest: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="wf-crest-svg">
    <defs>
      <linearGradient id="wfCrestWeiss" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fffdf7" />
        <stop offset="100%" stopColor="#d8b878" />
      </linearGradient>
      <linearGradient id="wfCrestSchwarz" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#3b1d5e" />
        <stop offset="100%" stopColor="#0f0c18" />
      </linearGradient>
    </defs>
    <rect x="3" y="3" width="58" height="58" rx="14" fill="#100d18" stroke="#e4c580" strokeWidth="1.8" />
    <path d="M9 11 L53 11 L11 53 Z" fill="url(#wfCrestWeiss)" opacity="0.96" />
    <path d="M55 13 L55 53 L13 53 Z" fill="url(#wfCrestSchwarz)" stroke="#c084fc" strokeWidth="1.2" />
    <path d="M12 52 L52 12" stroke="#f5d996" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="32" cy="32" r="8" fill="#100d18" stroke="#f5d996" strokeWidth="2" />
    <path d="M32 27 L36 32 L32 37 L28 32 Z" fill="#e879f9" />
  </svg>
);
