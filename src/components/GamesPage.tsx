import type { CSSProperties } from 'react';
import { ArrowRight, Check, Clock, Lightbulb, Sparkles, Users } from 'lucide-react';
import type { GameId, Progress } from '../types';
import { GAMES, GAME_BY_ID } from '../data/games';
import { dailyGameId } from '../lib/gameEngine';
import { Eyebrow, GameIcon } from './ui';
import { GameCard } from './GameCard';

export function GamesPage({
  progress,
  onStartGame,
  onStartDaily,
  onGoSquad,
}: {
  progress: Progress;
  onStartGame: (gameId: GameId) => void;
  onStartDaily: () => void;
  onGoSquad: () => void;
}) {
  const dailyId = dailyGameId(progress.dailyChallenge.date);
  const dailyMeta = GAME_BY_ID[dailyId];
  const dailyBest = progress.dailyChallenge.bestScore;
  const totalBest = Object.values(progress.bests).reduce((sum, value) => sum + (value ?? 0), 0);

  return (
    <div className="games-page page-enter">
      <header className="page-head">
        <div>
          <Eyebrow>Training floor</Eyebrow>
          <h1>
            Pick your <em>workout.</em>
          </h1>
          <p>Six quick games for different brain skills. Pick Easy, Normal or Hard for more challenge. Play solo, take the daily challenge, or bring your squad.</p>
        </div>
        <div className="page-head-stat">
          <span className="stat-icon stat-lime">
            <Sparkles size={20} />
          </span>
          <div>
            <small>Personal bests added up</small>
            <strong>{totalBest.toLocaleString()} pts</strong>
          </div>
        </div>
      </header>

      <section
        className={`daily-strip tone-${dailyId}`}
        style={{ '--daily-accent': dailyMeta.accent, '--daily-soft': dailyMeta.accentSoft, '--daily-ink': dailyMeta.ink } as CSSProperties}
      >
        <div className="daily-emblem" aria-hidden="true">
          <GameIcon id={dailyId} size={32} />
        </div>
        <div className="daily-copy">
          <span className="daily-tag">
            <Sparkles size={14} /> Today’s daily challenge
          </span>
          <h2>
            {dailyMeta.name}: <em>{dailyMeta.tagline}</em>
          </h2>
          <p>Same puzzle for everyone. Finish it once today for a +25 XP bonus.</p>
        </div>
        <div className="daily-action">
          {dailyBest !== null ? (
            <span className="daily-best">
              <Check size={14} strokeWidth={3} /> Done today · {dailyBest.toLocaleString()} pts
            </span>
          ) : (
            <span className="daily-best daily-best-muted">
              <Clock size={14} /> {dailyMeta.duration}
            </span>
          )}
          <button type="button" className="btn btn-dark" onClick={onStartDaily}>
            {dailyBest === null ? 'Start daily' : 'Beat your score'} <ArrowRight size={18} />
          </button>
        </div>
      </section>

      <section className="games-list" aria-label="All games">
        {GAMES.map((game) => (
          <GameCard key={game.id} game={game} best={progress.bests[game.id]} onPlay={() => onStartGame(game.id)} detailed />
        ))}
      </section>

      <section className="games-bottom">
        <div className="tip-card">
          <span className="tip-icon">
            <Lightbulb size={22} />
          </span>
          <div>
            <h3>Training tip</h3>
            <p>Short sessions on most days beat one long cram. A quick game keeps your streak alive and your missions moving.</p>
          </div>
        </div>
        <div className="tip-card tip-card-team">
          <span className="tip-icon">
            <Users size={22} />
          </span>
          <div>
            <h3>Better with your squad</h3>
            <p>In a squad room, everyone plays the same puzzle at the same time. Scores add up toward a shared goal.</p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onGoSquad}>
            Team up <ArrowRight size={15} />
          </button>
        </div>
      </section>
    </div>
  );
}
