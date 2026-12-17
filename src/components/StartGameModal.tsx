import { useEffect, useState, type CSSProperties } from 'react';
import { Play, X } from 'lucide-react';
import type { Difficulty, GameId, Progress } from '../types';
import { DIFFICULTIES, DIFFICULTY_LABELS, GAME_BY_ID } from '../data/games';
import { difficultyInfo } from '../lib/gameEngine';
import { GameIcon } from './ui';

export function StartGameModal({
  gameId,
  initialDifficulty,
  progress,
  onStart,
  onClose,
}: {
  gameId: GameId;
  initialDifficulty: Difficulty;
  progress: Progress;
  onStart: (difficulty: Difficulty) => void;
  onClose: () => void;
}) {
  const meta = GAME_BY_ID[gameId];
  const [difficulty, setDifficulty] = useState<Difficulty>(initialDifficulty);
  const info = difficultyInfo(gameId, difficulty);
  const style = {
    '--start-accent': meta.accent,
    '--start-soft': meta.accentSoft,
    '--start-ink': meta.ink,
  } as CSSProperties;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div
      className="modal-backdrop start-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="start-modal" role="dialog" aria-modal="true" aria-labelledby="start-title" style={style}>
        <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="Close start menu">
          <X size={20} />
        </button>

        <div className="start-head">
          <span className="start-icon">
            <GameIcon id={gameId} size={26} />
          </span>
          <div>
            <span className="eyebrow">
              {meta.skill} · {meta.duration}
            </span>
            <h2 id="start-title">{meta.name}</h2>
            <p>{meta.tagline}</p>
          </div>
        </div>

        <div className="start-difficulty" role="radiogroup" aria-label="Difficulty">
          {DIFFICULTIES.map((level) => {
            const active = level === difficulty;
            const best = progress.bestsByDifficulty[gameId]?.[level];
            return (
              <button
                key={level}
                type="button"
                role="radio"
                aria-checked={active}
                className={`difficulty-option ${active ? 'is-selected' : ''}`}
                onClick={() => setDifficulty(level)}
              >
                <span className="difficulty-radio" aria-hidden="true">
                  {active && <span className="difficulty-radio-dot" />}
                </span>
                <span className="difficulty-copy">
                  <strong>
                    {DIFFICULTY_LABELS[level]}
                    {level === 'hard' && <em className="difficulty-xp">+20 XP</em>}
                  </strong>
                  <small>{best ? `Best: ${best.toLocaleString()} pts` : 'No score yet'}</small>
                </span>
              </button>
            );
          })}
        </div>

        <div className="difficulty-detail" aria-live="polite">
          <p>{info.summary}</p>
          <ul>
            {info.specs.map((spec) => (
              <li key={spec}>{spec}</li>
            ))}
          </ul>
        </div>

        <div className="start-actions">
          <button type="button" className="btn btn-primary btn-lg btn-full" onClick={() => onStart(difficulty)}>
            <Play size={18} fill="currentColor" /> Start {DIFFICULTY_LABELS[difficulty].toLowerCase()} session
          </button>
        </div>
      </div>
    </div>
  );
}
