import type { CSSProperties } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { GameMeta } from '../data/games';
import { GameIcon } from './ui';

function Motif({ id }: { id: GameMeta['id'] }) {
  if (id === 'memory') {
    return (
      <div className="motif-grid" aria-hidden="true">
        {Array.from({ length: 9 }, (_, index) => (
          <span key={index} className={[0, 4, 5, 8].includes(index) ? 'on' : ''} />
        ))}
      </div>
    );
  }
  if (id === 'math') {
    return (
      <div className="motif-equation" aria-hidden="true">
        7 <span>×</span> 8
      </div>
    );
  }
  if (id === 'focus') {
    return (
      <div className="motif-swatches" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>
    );
  }
  if (id === 'sequence') {
    return (
      <div className="motif-sequence" aria-hidden="true">
        <span>3</span>
        <span>6</span>
        <span>12</span>
        <span className="q">?</span>
      </div>
    );
  }
  if (id === 'reaction') {
    return (
      <div className="motif-reaction" aria-hidden="true">
        <span className="reaction-dot" />
        <strong>214 ms</strong>
      </div>
    );
  }
  return (
    <div className="motif-words" aria-hidden="true">
      <span>W</span>
      <span>O</span>
      <span>R</span>
      <span>D</span>
    </div>
  );
}

export function GameCard({
  game,
  best,
  onPlay,
  detailed = false,
}: {
  game: GameMeta;
  best: number | undefined;
  onPlay: () => void;
  detailed?: boolean;
}) {
  const style = {
    '--card-accent': game.accent,
    '--card-soft': game.accentSoft,
    '--card-deep': game.ink,
  } as CSSProperties;

  return (
    <article className={`game-card tone-${game.id} ${detailed ? 'is-detailed' : ''}`} style={style}>
      <div className="game-card-top">
        <span className="game-icon">
          <GameIcon id={game.id} size={detailed ? 26 : 22} />
        </span>
        <span className="game-skill">{game.skill}</span>
        <div className="game-motif">
          <Motif id={game.id} />
        </div>
      </div>

      <div className="game-card-body">
        <span className="game-tagline">{game.tagline}</span>
        <h3>{game.name}</h3>
        <p>{game.description}</p>
        {detailed && (
          <ol className="game-how">
            {game.howTo.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        )}
      </div>

      <div className="game-card-foot">
        <div className="game-best">
          <span>Personal best</span>
          <strong>{best ? `${best.toLocaleString()} pts` : 'Not played yet'}</strong>
        </div>
        <button type="button" className="game-play" onClick={onPlay} aria-label={`Play ${game.name}`}>
          Play <ArrowUpRight size={18} strokeWidth={2.4} />
        </button>
      </div>
    </article>
  );
}
