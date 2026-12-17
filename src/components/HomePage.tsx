import type { CSSProperties } from 'react';
import {
  ArrowRight,
  Brain,
  Check,
  Flame,
  Medal,
  Play,
  Sparkles,
  Target,
  Users,
  Zap,
} from 'lucide-react';
import type { GameId, Profile, Progress } from '../types';
import { BADGES, GAMES, GAME_BY_ID } from '../data/games';
import { dailyGameId } from '../lib/gameEngine';
import { levelInfo, missionStates } from '../lib/progress';
import { Avatar, Eyebrow, GameIcon } from './ui';
import { GameCard } from './GameCard';

interface HomePageProps {
  profile: Profile;
  progress: Progress;
  onStartDaily: () => void;
  onStartGame: (gameId: GameId) => void;
  onGoGames: () => void;
  onGoSquad: () => void;
  onGoRewards: () => void;
}

const HERO_NODES: { id: GameId; label: string; className: string }[] = [
  { id: 'memory', label: 'Memory', className: 'node-1' },
  { id: 'math', label: 'Speed', className: 'node-2' },
  { id: 'focus', label: 'Focus', className: 'node-3' },
  { id: 'sequence', label: 'Logic', className: 'node-4' },
  { id: 'reaction', label: 'Reflex', className: 'node-5' },
  { id: 'words', label: 'Words', className: 'node-6' },
];

export function HomePage({ profile, progress, onStartDaily, onStartGame, onGoGames, onGoSquad, onGoRewards }: HomePageProps) {
  const level = levelInfo(progress.xp);
  const today = progress.dailyChallenge.date;
  const dailyId = dailyGameId(today);
  const dailyMeta = GAME_BY_ID[dailyId];
  const dailyBest = progress.dailyChallenge.bestScore;
  const missions = missionStates(progress);
  const missionsDone = missions.filter((mission) => mission.done).length;
  const earnedBadges = BADGES.filter((badge) => progress.badges[badge.id]).length;
  const dateLine = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <div className="home page-enter">
      <section className="hero">
        <div className="hero-copy">
          <span className="hero-date">
            <span className="pulse-dot" /> {dateLine} · Your brain gym
          </span>
          <h1>
            Sharpen your mind.
            <br />
            <em>Together.</em>
          </h1>
          <p className="hero-lead">
            Quick games that build memory, focus, logic, speed, reactions and word recall. Pick a difficulty, team up with friends, earn rewards and share your wins.
          </p>
          <div className="hero-actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={onStartDaily}>
              <Play size={19} fill="currentColor" />
              {dailyBest === null ? 'Play daily challenge' : 'Play daily again'}
              {dailyBest === null && <span className="btn-tag">+25 XP</span>}
            </button>
            <button type="button" className="btn btn-outline btn-lg" onClick={onGoSquad}>
              <Users size={19} /> Team up
            </button>
          </div>
          <ul className="hero-proof">
            <li>
              <Check size={15} strokeWidth={3} /> 6 brain skills
            </li>
            <li>
              <Check size={15} strokeWidth={3} /> 60-second sessions
            </li>
            <li>
              <Check size={15} strokeWidth={3} /> Live squad rooms
            </li>
          </ul>
        </div>

        <div className="hero-art" aria-label="Your training snapshot">
          <div className="hero-art-ring ring-one" aria-hidden="true" />
          <div className="hero-art-ring ring-two" aria-hidden="true" />
          <div className="hero-art-ring ring-three" aria-hidden="true" />
          <div className="hero-brain">
            <Brain size={74} strokeWidth={1.5} />
          </div>
          {HERO_NODES.map((node) => (
            <span key={node.id} className={`hero-node ${node.className}`}>
              <GameIcon id={node.id} size={16} /> {node.label}
            </span>
          ))}
          <div className="hero-float hero-float-streak">
            <span className="float-icon float-fire">
              <Flame size={19} strokeWidth={2.3} />
            </span>
            <div>
              <small>Day streak</small>
              <strong>{progress.streak}</strong>
            </div>
          </div>
          <div className="hero-float hero-float-level">
            <span className="float-icon float-lime">
              <Zap size={19} strokeWidth={2.3} />
            </span>
            <div className="hero-level-body">
              <small>
                Level {level.level} · {level.title}
              </small>
              <div className="mini-bar" aria-hidden="true">
                <span style={{ width: `${level.pct}%` }} />
              </div>
              <strong>{level.toNext > 0 ? `${level.toNext} XP to level ${level.level + 1}` : 'Top level reached'}</strong>
            </div>
          </div>
          <div className="hero-float hero-float-missions">
            <div>
              <small>Daily missions</small>
              <strong>
                {missionsDone}/{missions.length} done
              </strong>
            </div>
            <button type="button" className="hero-float-link" onClick={onGoRewards} aria-label="Open rewards">
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </section>

      <section className="stats-strip" aria-label="Your stats">
        <button type="button" className="stat-card" onClick={onGoRewards}>
          <span className="stat-icon stat-fire">
            <Flame size={20} />
          </span>
          <span className="stat-copy">
            <small>Day streak</small>
            <strong>{progress.streak}</strong>
            <em>{progress.streak > 0 ? 'Keep it alive today' : 'Play today to start one'}</em>
          </span>
        </button>
        <button type="button" className="stat-card" onClick={onGoRewards}>
          <span className="stat-icon stat-lime">
            <Zap size={20} />
          </span>
          <span className="stat-copy">
            <small>Total XP</small>
            <strong>{progress.xp.toLocaleString()}</strong>
            <em>
              Level {level.level} · {level.title}
            </em>
          </span>
        </button>
        <button type="button" className="stat-card" onClick={onGoGames}>
          <span className="stat-icon stat-sky">
            <Target size={20} />
          </span>
          <span className="stat-copy">
            <small>Sessions</small>
            <strong>{progress.sessions}</strong>
            <em>Games finished</em>
          </span>
        </button>
        <button type="button" className="stat-card" onClick={onGoRewards}>
          <span className="stat-icon stat-lilac">
            <Medal size={20} />
          </span>
          <span className="stat-copy">
            <small>Badges</small>
            <strong>
              {earnedBadges}
              <span className="stat-of">/{BADGES.length}</span>
            </strong>
            <em>Rewards unlocked</em>
          </span>
        </button>
      </section>

      <section
        className={`daily-banner tone-${dailyId}`}
        style={{ '--daily-accent': dailyMeta.accent, '--daily-soft': dailyMeta.accentSoft, '--daily-ink': dailyMeta.ink } as CSSProperties}
      >
        <div className="daily-emblem" aria-hidden="true">
          <GameIcon id={dailyId} size={34} />
        </div>
        <div className="daily-copy">
          <span className="daily-tag">
            <Sparkles size={14} /> Daily challenge
          </span>
          <h2>
            {dailyMeta.name}: <em>{dailyMeta.tagline}</em>
          </h2>
          <p>Everyone gets the same puzzle today. Finish it once for a +25 XP bonus.</p>
        </div>
        <div className="daily-action">
          {dailyBest !== null && (
            <span className="daily-best">
              <Check size={14} strokeWidth={3} /> Done today · {dailyBest.toLocaleString()} pts
            </span>
          )}
          <button type="button" className="btn btn-dark" onClick={onStartDaily}>
            {dailyBest === null ? 'Start challenge' : 'Beat your score'} <ArrowRight size={18} />
          </button>
        </div>
        <div className="daily-shape" aria-hidden="true" />
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <Eyebrow>Choose your training</Eyebrow>
            <h2>
              Six games. <em>All brain.</em>
            </h2>
          </div>
          <button type="button" className="text-link" onClick={onGoGames}>
            See all games <ArrowRight size={16} />
          </button>
        </div>
        <div className="game-grid">
          {GAMES.map((game) => (
            <GameCard key={game.id} game={game} best={progress.bests[game.id]} onPlay={() => onStartGame(game.id)} />
          ))}
        </div>
      </section>

      <section className="squad-callout">
        <div className="squad-callout-copy">
          <Eyebrow light>Live squad rooms</Eyebrow>
          <h2>
            Team up. <em>Score big.</em>
          </h2>
          <p>
            Create a room, share the code and play the same challenge at the same time. Every score adds to your squad total.
          </p>
          <button type="button" className="btn btn-lime btn-lg" onClick={onGoSquad}>
            <Users size={19} /> Open a squad room <ArrowRight size={18} />
          </button>
        </div>
        <div className="squad-callout-art" aria-hidden="true">
          <div className="squad-avatar-stack">
            <Avatar id="fox" size="lg" />
            <Avatar id="panda" size="lg" />
            <Avatar id="octo" size="lg" />
            <Avatar id="owl" size="lg" />
            <span className="avatar avatar-lg squad-more">+8</span>
          </div>
          <div className="squad-bubble squad-bubble-score">
            <small>Squad goal</small>
            <strong>5,000</strong>
            <span>points together</span>
            <div className="squad-bubble-bar">
              <span />
            </div>
          </div>
          <div className="squad-bubble squad-bubble-cheer">
            <Avatar id="frog" size="xs" /> “Big brain!” <span>🎉</span>
          </div>
          <div className="squad-dots">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      </section>

      <section className="home-profile-strip">
        <div className="profile-strip-avatar">
          <Avatar id={profile.avatar} size="md" />
        </div>
        <div className="profile-strip-copy">
          <strong>{profile.name}, your missions are waiting.</strong>
          <span>Claim XP for finishing sessions, scoring big and playing with your squad.</span>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={onGoRewards}>
          View rewards <ArrowRight size={16} />
        </button>
      </section>
    </div>
  );
}
