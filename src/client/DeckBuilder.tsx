import React, { useMemo, useState } from 'react';
import { getAllSeries, getCardsBySeries, validateDeckList } from '../data/index';
import type { DeckDef } from '../engine/types';
import { CardFace, type ZoomRequest } from './CardFace';
import { SideBadge } from './WsIcon';

export interface DeckBuilderProps {
  customDecks: DeckDef[];
  onSaveDeck: (deck: DeckDef) => void;
  onDeleteDeck: (id: string) => void;
  onBack: () => void;
  onZoomStart: (req: ZoomRequest) => void;
  onZoomEnd: () => void;
}

export const DeckBuilder: React.FC<DeckBuilderProps> = ({
  customDecks,
  onSaveDeck,
  onDeleteDeck,
  onBack,
  onZoomStart,
  onZoomEnd,
}) => {
  const seriesList = useMemo(() => getAllSeries(), []);
  const [selectedSeries, setSelectedSeries] = useState(seriesList[0].series);
  const [deckName, setDeckName] = useState('Custom Neo-Standard');
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const pool = useMemo(
    () =>
      getCardsBySeries(selectedSeries).sort(
        (a, b) => a.level - b.level || a.type.localeCompare(b.type) || a.name.localeCompare(b.name)
      ),
    [selectedSeries]
  );

  const entries = useMemo(
    () =>
      Object.entries(counts)
        .filter(([, n]) => n > 0)
        .map(([id, count]) => ({ id, count })),
    [counts]
  );

  const validation = useMemo(() => validateDeckList(entries), [entries]);
  const seriesMeta = seriesList.find(s => s.series === selectedSeries) ?? seriesList[0];

  const adjust = (cardId: string, delta: number) => {
    setCounts(prev => {
      const nextVal = Math.max(0, Math.min(4, (prev[cardId] ?? 0) + delta));
      const copy = { ...prev, [cardId]: nextVal };
      if (nextVal === 0) delete copy[cardId];
      return copy;
    });
    setStatusMsg(null);
  };

  const autoFill = () => {
    const next: Record<string, number> = {};
    let total = 0;
    let cx = 0;
    for (const c of pool) {
      if (c.type === 'Climax' && cx < 8) {
        const add = Math.min(4, 8 - cx);
        next[c.id] = add;
        cx += add;
        total += add;
      }
    }
    for (const c of pool) {
      if (c.type !== 'Climax' && total < 50) {
        const add = Math.min(4, 50 - total);
        next[c.id] = add;
        total += add;
      }
    }
    setCounts(next);
    setStatusMsg('Auto-filled legal 50-card Neo-Standard base.');
  };

  const handleSave = () => {
    if (!validation.valid) {
      setStatusMsg(validation.errors[0]);
      return;
    }
    const colors = [...new Set(entries.map(e => pool.find(p => p.id === e.id)?.color).filter(Boolean))] as DeckDef['colors'];
    const cxIds = entries.filter(e => pool.find(p => p.id === e.id)?.type === 'Climax').map(e => e.id);
    const featured = entries.find(e => pool.find(p => p.id === e.id)?.level === 3)?.id ?? entries[0].id;
    const deck: DeckDef = {
      id: editingId ?? `custom-${Date.now()}`,
      name: deckName.trim() || `${seriesMeta.seriesName} Custom`,
      series: seriesMeta.series,
      seriesName: seriesMeta.seriesName,
      side: seriesMeta.side,
      colors,
      archetype: 'Custom Neo-Standard',
      tagline: `Custom 50-card ${seriesMeta.seriesName} build.`,
      featuredCardId: featured,
      climaxIds: cxIds,
      cards: entries,
    };
    onSaveDeck(deck);
    setEditingId(deck.id);
    setStatusMsg(`Saved "${deck.name}"! Available in Quick Duel & Cup.`);
  };

  const loadExisting = (d: DeckDef) => {
    setSelectedSeries(d.series);
    setDeckName(d.name);
    setEditingId(d.id);
    const map: Record<string, number> = {};
    for (const c of d.cards) map[c.id] = c.count;
    setCounts(map);
    setStatusMsg(`Loaded "${d.name}".`);
  };

  return (
    <div className="wf-screen wf-builder-screen">
      <div className="wf-screen-topbar">
        <button type="button" className="wf-btn wf-btn-ghost" onClick={onBack}>
          ← Back to Stage
        </button>
        <div>
          <div className="wf-modal-kicker">NEO-STANDARD DECK BUILDER</div>
          <h2 className="wf-screen-title">
            {seriesMeta.seriesName} • {validation.totalCards}/50 Cards • {validation.climaxCount}/8 CX
          </h2>
        </div>
        <div className="wf-builder-actions">
          <button type="button" className="wf-btn wf-btn-ghost" onClick={autoFill}>
            Auto-Fill 50
          </button>
          <button type="button" className="wf-btn wf-btn-gold" disabled={!validation.valid} onClick={handleSave}>
            Save Deck
          </button>
        </div>
      </div>

      <div className="wf-builder-controls">
        <label className="wf-field">
          <span>Title (Neo-Standard):</span>
          <select
            value={selectedSeries}
            onChange={e => {
              setSelectedSeries(e.target.value);
              setCounts({});
              setEditingId(null);
            }}
          >
            {seriesList.map(s => (
              <option key={s.series} value={s.series}>
                [{s.side}] {s.seriesName}
              </option>
            ))}
          </select>
        </label>
        <label className="wf-field">
          <span>Deck Name:</span>
          <input value={deckName} onChange={e => setDeckName(e.target.value)} maxLength={40} />
        </label>
        <SideBadge side={seriesMeta.side} />
        {statusMsg && <span className="wf-builder-status">{statusMsg}</span>}
      </div>

      {!validation.valid && (
        <div className="wf-builder-errors">{validation.errors.join(' • ')}</div>
      )}

      {customDecks.length > 0 && (
        <div className="wf-saved-decks-bar">
          <span>Saved Decks:</span>
          {customDecks.map(d => (
            <span key={d.id} className="wf-saved-deck-chip">
              <button type="button" onClick={() => loadExisting(d)}>{d.name}</button>
              <button type="button" className="wf-del-x" onClick={() => onDeleteDeck(d.id)}>×</button>
            </span>
          ))}
        </div>
      )}

      <div className="wf-builder-grid">
        {pool.map(card => {
          const cnt = counts[card.id] ?? 0;
          return (
            <div key={card.id} className={`wf-builder-tile ${cnt > 0 ? 'has-copies' : ''}`}>
              <CardFace
                cardId={card.id}
                size="md"
                countBadge={cnt > 0 ? cnt : undefined}
                onZoomStart={onZoomStart}
                onZoomEnd={onZoomEnd}
              />
              <div className="wf-builder-stepper">
                <button type="button" disabled={cnt <= 0} onClick={() => adjust(card.id, -1)}>−</button>
                <strong>{cnt} / 4</strong>
                <button type="button" disabled={cnt >= 4} onClick={() => adjust(card.id, 1)}>+</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
