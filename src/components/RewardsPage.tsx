import type { CSSProperties } from 'react';
import {
  ArrowUpRight,
  Check,
  Flame,
  Lock,
  Play,
  Share2,
  Sparkles,
  Target,
  Users,
  Zap,
} from 'lucide-react';
import type { GameId, Profile, Progress } from '../types';
import { BADGES, GAMES, type MissionDef } from '../data/games';
import { badgeStates, levelInfo, missionStates } from '../lib/progress';
import { Avatar, BadgeIcon, Eyebrow, GameIcon } from './ui';

const MISSION_ICONS: Record<MissionDef['id'], typeof Zap> = {
  play: Play,
  highScore: Target,
  squadRound: Users,
};

function earnedDateLabel(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function RewardsPage({
  profile,
  progress,
  onClaim,
  onShareProgress,
  onPlayGame,
}: {
  profile: Profile;
  progress: Progress;
  onClaim: (missionId: MissionDef['id']) => void;
  onShareProgress: () => void;
  onPlayGame: (gameId: GameId) => void;
}) {
  const level = levelInfo(progress.xp);
  const missions = missionStates(progress);
  const badges = badgeStates(progress);
  const earnedBadges = badges.filter((badge) => badge.earned).length;
  const allClaimed = missions.every((mission) => mission.claimed);

  return (
    <div className="rewards-page page-enter">
      <header className="page-head">
        <div>
          <Eyebrow>Your gains</Eyebrow>
          <h1>
            Rewards that keep you <em>sharp.</em>
          </h1>
          <p>Earn XP for every session. Complete daily missions for bonus XP. Collect badges as you hit new goals.</p>
        </div>
        <button type="button" className="btn btn-outline btn-lg page-head-action" onClick={onShareProgress}>
          <Share2 size={18} /> Share my progress
        </button>
      </header>

      <section className="level-hero">
        <div className="level-hero-main">
          <Avatar id={profile.avatar} size="xl" ring />
          <div>
            <span className="eyebrow eyebrow-light">
              Level {level.level} · {level.title}
            </span>
            <h2>{profile.name}’s brain report</h2>
            <p>
              {level.toNext > 0
                ? `${level.toNext.toLocaleString()} XP to reach level ${level.level + 1}.`
                : 'You reached the top level. Keep playing to stay sharp.'}
            </p>
          </div>
        </div>
        <div className="level-hero-bar">
          <div className="level-hero-bar-top">
            <span>{progress.xp.toLocaleString()} XP</span>
            <span>
              Level {level.level + 1} at {level.next.toLocaleString()} XP
            </span>
          </div>
          <div className="xp-bar xp-bar-light" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={level.pct} aria-label="Progress to next level">
            <span style={{ width: `${level.pct}%` }} />
          </div>
        </div>
        <div className="level-hero-stats">
          <div>
            <span className="hero-mini-icon">
              <Flame size={18} />
            </span>
            <small>Day streak</small>
            <strong>{progress.streak}</strong>
          </div>
          <div>
            <span className="hero-mini-icon">
              <Zap size={18} />
            </span>
            <small>Sessions</small>
            <strong>{progress.sessions}</strong>
          </div>
          <div>
            <span className="hero-mini-icon">
              <Sparkles size={18} />
            </span>
            <small>Badges</small>
            <strong>
              {earnedBadges}/{BADGES.length}
            </strong>
          </div>
        </div>
        <div className="level-hero-shape" aria-hidden="true" />
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <Eyebrow>Daily missions</Eyebrow>
            <h2>
              Three small wins, <em>every day.</em>
            </h2>
          </div>
          <span className="reset-chip">Resets each day</span>
        </div>
        <div className="missions-grid">
          {missions.map(({ def, current, done, claimed, claimable }) => {
            const Icon = MISSION_ICONS[def.id];
            const pct = Math.min(100, Math.round((current / def.target) * 100));
            return (
              <article key={def.id} className={`mission-card ${claimed ? 'is-claimed' : ''} ${claimable ? 'is-ready' : ''}`}>
                <div className="mission-top">
                  <span className="mission-icon">
                    <Icon size={21} />
                  </span>
                  <span className="mission-reward">
                    <Zap size={13} /> +{def.reward} XP
                  </span>
                </div>
                <h3>{def.title}</h3>
                <p>{def.description}</p>
                <div className="mission-progress">
                  <div className="mission-progress-top">
                    <span>{def.id === 'highScore' ? `${Math.min(progress.dailyMissions.highScore, def.target).toLocaleString()} / ${def.target} pts` : `${current} / ${def.target}`}</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="mission-bar">
                    <span style={{ width: `${pct}%` }} />
                  </div>
                </div>
                {claimed ? (
                  <span className="mission-claimed">
                    <Check size={16} strokeWidth={3} /> Claimed
                  </span>
                ) : (
                  <button
                    type="button"
                    className={`btn btn-sm btn-full ${claimable ? 'btn-dark' : 'btn-muted'}`}
                    disabled={!claimable}
                    onClick={() => onClaim(def.id)}
                  >
                    {claimable ? `Claim +${def.reward} XP` : done ? 'Ready' : 'Keep going'}
                  </button>
                )}
              </article>
            );
          })}
        </div>
        {allClaimed && (
          <div className="missions-complete" role="status">
            <Sparkles size={18} /> All three missions claimed today. Come back tomorrow for more.
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <Eyebrow>Badge shelf</Eyebrow>
            <h2>
              Proof of <em>progress.</em>
            </h2>
          </div>
          <span className="reset-chip">
            {earnedBadges} of {BADGES.length} earned
          </span>
        </div>
        <div className="badges-grid">
          {badges.map((state) => {
            const badge = BADGES.find((item) => item.id === state.id);
            if (!badge) return null;
            return (
              <article
                key={badge.id}
                className={`badge-card ${state.earned ? 'is-earned' : 'is-locked'}`}
                style={{ '--badge-bg': badge.bg, '--badge-color': badge.color } as CSSProperties}
              >
                <div className="badge-top">
                  <span className="badge-medal">
                    <BadgeIcon icon={badge.icon} size={24} />
                  </span>
                  {state.earned ? (
                    <span className="badge-earned-tag">
                      <Check size={12} strokeWidth={3} /> Earned
                    </span>
                  ) : (
                    <span className="badge-lock" aria-label="Locked">
                      <Lock size={15} />
                    </span>
                  )}
                </div>
                <h3>{badge.name}</h3>
                <p>{badge.description}</p>
                <div className="badge-foot">
                  {state.earned ? (
                    <span>Unlocked {earnedDateLabel(state.earnedAt)}</span>
                  ) : (
                    <span className="badge-progress">
                      <span className="badge-progress-bar">
                        <span style={{ width: `${badgeProgressPct(state.id, progress)}%` }} />
                      </span>
                      {state.progressText}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <Eyebrow>Personal bests</Eyebrow>
            <h2>
              Your records to <em>beat.</em>
            </h2>
          </div>
        </div>
        <div className="bests-grid">
          {GAMES.map((game) => (
            <article key={game.id} className={`best-card tone-${game.id}`} style={{ '--best-accent': game.accent, '--best-soft': game.accentSoft } as CSSProperties}>
              <span className="best-icon">
                <GameIcon id={game.id} size={22} />
              </span>
              <div className="best-copy">
                <small>{game.skill}</small>
                <strong>{game.name}</strong>
                <span>{progress.bests[game.id] ? `${progress.bests[game.id]!.toLocaleString()} pts` : 'No score yet'}</span>
              </div>
              <button type="button" className="best-play" onClick={() => onPlayGame(game.id)} aria-label={`Play ${game.name}`}>
                <ArrowUpRight size={19} />
              </button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function badgeProgressPct(id: string, progress: Progress): number {
  const level = levelInfo(progress.xp).level;
  switch (id) {
    case 'first-game':
      return Math.min(100, progress.sessions * 100);
    case 'memory-master':
      return Math.min(100, ((progress.bests.memory ?? 0) / 1000) * 100);
    case 'number-ninja':
      return Math.min(100, ((progress.bests.math ?? 0) / 800) * 100);
    case 'focus-champion':
      return Math.min(100, ((progress.bests.focus ?? 0) / 1000) * 100);
    case 'pattern-pro':
      return Math.min(100, ((progress.bests.sequence ?? 0) / 800) * 100);
    case 'quick-reflex':
      return Math.min(100, ((progress.bests.reaction ?? 0) / 700) * 100);
    case 'word-wizard':
      return Math.min(100, ((progress.bests.words ?? 0) / 1000) * 100);
    case 'team-player':
      return progress.badges['team-player'] ? 100 : 0;
    case 'flawless':
      return progress.perfectGames > 0 ? 100 : 0;
    case 'daily-doer':
      return Math.min(100, (progress.dailyMissions.claimed.length / 3) * 100);
    case 'streak-3':
      return Math.min(100, (progress.streak / 3) * 100);
    case 'level-3':
      return Math.min(100, (level / 3) * 100);
    default:
      return 0;
  }
}
