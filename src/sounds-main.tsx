import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import { AUDIO_MANIFEST, type MusicMood, type SfxKind } from './audio/audio';

const SFX_LABELS: Record<SfxKind, string> = {
  'card-play': 'Card Play (Stage Slap)',
  'card-draw': 'Card Draw (Sleeve Slide)',
  'clock-tick': 'Clock Phase Placement',
  'level-up': 'Level Up Spotlight Fanfare',
  'climax-cutin': 'Climax Cut-In Stinger',
  'trigger-reveal': 'Trigger Check Reveal',
  'attack-slash': 'Attack Clash Strike',
  'damage-hit': 'Soul / Burn Damage Impact',
  'climax-cancel': 'Climax Cancel Barrier',
  'reverse-shatter': 'Battle Reverse Shatter',
  'heal-chime': 'Clock Heal Chime',
  'deck-shuffle': 'Deck Refresh Shuffle',
};

const MUSIC_LABELS: Record<MusicMood, string> = {
  title: 'Title — Dual-Stage Overture',
  calm: 'Early Stage — Ivory Spotlight',
  battle: 'Mid-Game — Encore Tempo',
  tense: 'Level 3 Climax — Curtain Call',
  victory: 'Victory Stinger',
  defeat: 'Defeat Stinger',
};

function SoundsAudition() {
  const [nowPlaying, setNowPlaying] = useState<string | null>(null);
  const [activeAudio, setActiveAudio] = useState<HTMLAudioElement | null>(null);

  const playUrl = (label: string, url: string) => {
    if (activeAudio) {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    }
    const a = new Audio(url);
    a.volume = 0.85;
    a.onended = () => setNowPlaying(null);
    void a.play();
    setActiveAudio(a);
    setNowPlaying(label);
  };

  const stopAll = () => {
    if (activeAudio) {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    }
    setActiveAudio(null);
    setNowPlaying(null);
  };

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', background: '#110f1a', color: '#f7f1e3', minHeight: '100vh', padding: '24px 32px' }}>
      <div style={{ maxWidth: 960, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 28, color: '#f3d9a4' }}>Weiss Forge — Audio Audition</h1>
            <p style={{ margin: '6px 0 0', color: '#b7aec9', fontSize: 14 }}>
              Status: {AUDIO_MANIFEST.verifiedByEar ? 'Verified & Approved by Ear' : 'Not verified by ear (pending owner review — KB Rule 9)'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={stopAll} style={{ padding: '8px 16px', borderRadius: 8, background: '#2e2542', color: '#fff', border: '1px solid #6b5891', cursor: 'pointer' }}>
              Stop Playback
            </button>
            <a href="./index.html" style={{ padding: '8px 16px', borderRadius: 8, background: '#d4af64', color: '#14111c', textDecoration: 'none', fontWeight: 700 }}>
              Back to Weiss Forge
            </a>
          </div>
        </div>

        {nowPlaying && (
          <div style={{ padding: '10px 16px', marginBottom: 18, borderRadius: 10, background: 'rgba(192,132,252,0.16)', border: '1px solid #c084fc' }}>
            Now playing: <strong>{nowPlaying}</strong>
          </div>
        )}

        <h2 style={{ color: '#f3d9a4', marginTop: 24 }}>Music Tracks (Stereo, -16 LUFS)</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
          {(Object.keys(MUSIC_LABELS) as MusicMood[]).map(mood => {
            const url = AUDIO_MANIFEST.music[mood];
            return (
              <div key={mood} style={{ padding: 14, borderRadius: 12, background: '#1a1626', border: '1px solid #352c4a' }}>
                <div style={{ fontWeight: 700, marginBottom: 8 }}>{MUSIC_LABELS[mood]}</div>
                {url ? (
                  <button
                    onClick={() => playUrl(MUSIC_LABELS[mood], url)}
                    style={{ padding: '7px 14px', borderRadius: 8, background: '#7c3aed', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 600 }}
                  >
                    Play Track
                  </button>
                ) : (
                  <span style={{ color: '#8a809e', fontSize: 13 }}>Not generated yet</span>
                )}
              </div>
            );
          })}
        </div>

        <h2 style={{ color: '#f3d9a4', marginTop: 28 }}>Sound Effects (Mono, -18 LUFS, Multi-Take)</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 12 }}>
          {(Object.keys(SFX_LABELS) as SfxKind[]).map(kind => {
            const takes = AUDIO_MANIFEST.sfx[kind] || [];
            return (
              <div key={kind} style={{ padding: 14, borderRadius: 12, background: '#1a1626', border: '1px solid #352c4a' }}>
                <div style={{ fontWeight: 700, marginBottom: 8 }}>{SFX_LABELS[kind]}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {takes.length === 0 ? (
                    <span style={{ color: '#8a809e', fontSize: 13 }}>Not generated yet</span>
                  ) : (
                    takes.map((u, idx) => (
                      <button
                        key={u}
                        onClick={() => playUrl(`${SFX_LABELS[kind]} #${idx + 1}`, u)}
                        style={{ padding: '6px 12px', borderRadius: 7, background: '#2d2540', color: '#f7f1e3', border: '1px solid #5c4b80', cursor: 'pointer' }}
                      >
                        Take {idx + 1}
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SoundsAudition />
  </React.StrictMode>
);
