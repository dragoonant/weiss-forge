import React, { useEffect, useState } from 'react';
import type { CardInstance, PendingDecision } from '../engine/types';
import { CardFace, type ZoomRequest } from './CardFace';

export interface PendingModalProps {
  pending: PendingDecision;
  onSubmit: (choiceIds: string[]) => void;
  onZoomStart: (req: ZoomRequest) => void;
  onZoomEnd: () => void;
}

export const PendingModal: React.FC<PendingModalProps> = ({
  pending,
  onSubmit,
  onZoomStart,
  onZoomEnd,
}) => {
  const [selected, setSelected] = useState<string[]>([]);
  const [peeking, setPeeking] = useState(false);

  useEffect(() => {
    setSelected([]);
    setPeeking(false);
  }, [pending.id]);

  const toggle = (id: string) => {
    setSelected(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      if (pending.max === 1) return [id];
      if (prev.length >= pending.max) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const canConfirm = selected.length >= pending.min && selected.length <= pending.max;
  const chosenLabels = selected
    .map(id => pending.candidates.find(c => c.id === id)?.label)
    .filter(Boolean);

  // Rule 33: named confirm button
  const confirmText =
    selected.length === 1 && chosenLabels[0]
      ? `${pending.confirmLabel}: ${chosenLabels[0]}`
      : selected.length > 1
      ? `${pending.confirmLabel} (${selected.length})`
      : pending.min === 0
      ? pending.kind === 'MULLIGAN'
        ? 'Keep All 5 Cards'
        : 'Confirm (None Selected)'
      : pending.confirmLabel;

  if (peeking) {
    return (
      <div className="wf-peek-bar">
        <span>Inspecting board — {pending.prompt}</span>
        <button type="button" className="wf-btn wf-btn-gold" onClick={() => setPeeking(false)}>
          Return to Prompt
        </button>
      </div>
    );
  }

  const isVisualCardGrid = pending.candidates.some(c => Boolean(c.cardId));

  return (
    <div className="wf-modal-backdrop" role="dialog" aria-modal="true">
      <div className="wf-modal-panel wf-pending-panel">
        <div className="wf-modal-header">
          <div>
            <div className="wf-modal-kicker">{pending.kind.replace(/_/g, ' ')}</div>
            <h3 className="wf-modal-title">{pending.prompt}</h3>
          </div>
          <button type="button" className="wf-btn wf-btn-ghost" onClick={() => setPeeking(true)}>
            Peek Board
          </button>
        </div>

        {isVisualCardGrid ? (
          <div className="wf-card-picker-grid">
            {pending.candidates.map(cand => {
              const isSel = selected.includes(cand.id);
              if (cand.cardId) {
                return (
                  <div
                    key={cand.id}
                    className={`wf-picker-item ${isSel ? 'is-selected' : ''}`}
                    onClick={() => toggle(cand.id)}
                  >
                    <CardFace
                      cardId={cand.cardId}
                      size="md"
                      selected={isSel}
                      onZoomStart={onZoomStart}
                      onZoomEnd={onZoomEnd}
                    />
                    <div className="wf-picker-caption">{cand.label}</div>
                    {cand.sublabel && <div className="wf-picker-sub">{cand.sublabel}</div>}
                  </div>
                );
              }
              return (
                <button
                  key={cand.id}
                  type="button"
                  className={`wf-choice-tile ${isSel ? 'is-selected' : ''}`}
                  onClick={() => toggle(cand.id)}
                >
                  <strong>{cand.label}</strong>
                  {cand.sublabel && <span>{cand.sublabel}</span>}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="wf-choice-list">
            {pending.candidates.map(cand => {
              const isSel = selected.includes(cand.id);
              return (
                <button
                  key={cand.id}
                  type="button"
                  className={`wf-choice-tile ${isSel ? 'is-selected' : ''}`}
                  onClick={() => toggle(cand.id)}
                >
                  <strong>{cand.label}</strong>
                  {cand.sublabel && <span>{cand.sublabel}</span>}
                </button>
              );
            })}
          </div>
        )}

        <div className="wf-modal-footer">
          <span className="wf-modal-hint">
            Hover (mouse) or tap-and-hold (touch) any card to inspect full details.
          </span>
          <button
            type="button"
            className="wf-btn wf-btn-gold"
            disabled={!canConfirm}
            onClick={() => {
              onZoomEnd();
              onSubmit(selected);
            }}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export interface PileViewerProps {
  heading: string;
  subtitle: string;
  cards: CardInstance[];
  onClose: () => void;
  onZoomStart: (req: ZoomRequest) => void;
  onZoomEnd: () => void;
}

export const PileViewerModal: React.FC<PileViewerProps> = ({
  heading,
  subtitle,
  cards,
  onClose,
  onZoomStart,
  onZoomEnd,
}) => {
  return (
    <div className="wf-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="wf-modal-panel wf-pile-panel" onClick={e => e.stopPropagation()}>
        <div className="wf-modal-header">
          <div>
            <div className="wf-modal-kicker">Open Information Pile Viewer</div>
            <h3 className="wf-modal-title">
              {heading} ({cards.length})
            </h3>
            <div className="wf-modal-sub">{subtitle}</div>
          </div>
          <button type="button" className="wf-btn wf-btn-gold" onClick={onClose}>
            Close
          </button>
        </div>

        {cards.length === 0 ? (
          <div className="wf-empty-pile">This zone is currently empty.</div>
        ) : (
          <div className="wf-card-picker-grid">
            {cards.map((c, idx) => (
              <div key={`${c.uid}-${idx}`} className="wf-picker-item">
                <CardFace
                  cardId={c.cardId}
                  size="sm"
                  onZoomStart={onZoomStart}
                  onZoomEnd={onZoomEnd}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
