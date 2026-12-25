import React from 'react';

export const CardBack: React.FC<{ className?: string; style?: React.CSSProperties }> = ({
  className = '',
  style,
}) => (
  <div className={`wf-card-back-svg ${className}`} style={style} aria-hidden="true">
    <svg viewBox="0 0 44 62" width="100%" height="100%" fill="none">
      <defs>
        <linearGradient id="wf-cb-bg" x1="0" y1="0" x2="44" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#26193f" />
          <stop offset="50%" stopColor="#120d20" />
          <stop offset="100%" stopColor="#3c2b16" />
        </linearGradient>
        <linearGradient id="wf-cb-gold" x1="6" y1="6" x2="38" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f7f0df" />
          <stop offset="50%" stopColor="#e6c67c" />
          <stop offset="100%" stopColor="#c084fc" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="42" height="60" rx="5" fill="url(#wf-cb-bg)" stroke="url(#wf-cb-gold)" strokeWidth="1.5" />
      <rect x="4.5" y="4.5" width="35" height="53" rx="3" stroke="rgba(230,198,124,0.4)" strokeWidth="0.9" />
      {/* Dual-Stage Ivory Weiß & Obsidian Schwarz mirrored diamond */}
      <polygon points="22,14 33,31 22,48 11,31" fill="rgba(168,85,247,0.22)" stroke="url(#wf-cb-gold)" strokeWidth="1.2" />
      <polygon points="22,14 22,48 11,31" fill="rgba(247,240,223,0.78)" />
      <polygon points="22,14 33,31 22,48" fill="rgba(16,11,28,0.88)" />
      <circle cx="22" cy="31" r="3.4" fill="#e6c67c" />
      <circle cx="22" cy="10" r="1.4" fill="#f7f0df" opacity="0.7" />
      <circle cx="22" cy="52" r="1.4" fill="#c084fc" opacity="0.7" />
    </svg>
  </div>
);
