import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import { ArrowRight, Check, RotateCcw, Send, Share2, Sparkles, Target, X } from 'lucide-react';
import type { AvatarId, ChallengeTarget, GameResult, Progress, RewardSummary } from '../types';
import { AVATARS, BADGE_BY_ID, DIFFICULTY_LABELS, GAME_BY_ID } from '../data/games';
import { levelInfo } from '../lib/progress';
import { BadgeIcon, GameIcon } from './ui';

const PRAISE: Record<GameResult['gameId'], [string, string]> = {
  memory: ['Sharp recall', 'Memory on point'],
  math: ['Number crunched', 'Quick thinking'],
  focus: ['Laser focus', 'Eyes on the prize'],
  sequence: ['Pattern cracked', 'Logic locked in'],
  reaction: ['Lightning fast', 'Quick hands'],
  words: ['Word wave ridden', 'Sharp recall'],
};

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 38 }, (_, index) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.45,
        duration: 2.1 + Math.random() * 1.5,
        color: ['#FF6B3D', '#C6E85C', '#B7A6FF', '#7CC7F2', '#FFD166', '#1F6F5C'][index % 6],
        size: 7 + Math.random() * 8,
        rotate: Math.random() * 360,
        round: index % 3 === 0,
      })),
    [],
  );

  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((piece, index) => (
        <span
          key={index}
          style={
            {
              left: `${piece.left}%`,
              animationDelay: `${piece.delay}s`,
              animationDuration: `${piece.duration}s`,
              background: piece.color,
              width: piece.size,
              height: piece.round ? piece.size : piece.size * 0.45,
              borderRadius: piece.round ? '50%' : 2,
              transform: `rotate(${piece.rotate}deg)`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function ResultModal({
  playerName,
  result,
  reward,
  isDaily,
  challenge,
  progress,
  needsProfile = false,
  onSaveProfile,
  onClose,
  onPlayAgain,
  onShare,
  onChallengeBack,
  onGoRewards,
}: {
  playerName: string;
  result: GameResult;
  reward: RewardSummary;
  isDaily: boolean;
  challenge?: ChallengeTarget;
  progress: Progress;
  needsProfile?: boolean;
  onSaveProfile?: (name: string, avatar: AvatarId) => void;
  onClose: () => void;
  onPlayAgain: () => void;
  onShare: () => void;
  onChallengeBack?: () => void;
  onGoRewards: () => void;
}) {
  const [profileName, setProfileName] = useState('');
  const [profileAvatar, setProfileAvatar] = useState<AvatarId>('fox');
  const meta = GAME_BY_ID[result.gameId];
  const level = levelInfo(progress.xp);
  const accuracy = result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0;
  const firstName = playerName.split(' ')[0] || 'Friend';
  const praisePair = PRAISE[result.gameId];
  const headline = accuracy >= 70 ? praisePair[0] : accuracy >= 40 ? praisePair[1] : 'Good effort';
  const levelUp = reward.levelAfter > reward.levelBefore;
  const missionReady = reward.missionsCompleted.length > 0;
  const challengeOutcome = challenge
    ? result.score > challenge.targetScore
      ? 'won'
      : result.score === challenge.targetScore
        ? 'tied'
        : 'lost'
    : null;
  const showProfilePrompt = needsProfile && Boolean(onSaveProfile);

  const saveProfile = (event: FormEvent) => {
    event.preventDefault();
    onSaveProfile?.(profileName.trim() || 'Guest', profileAvatar);
  };

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <div className="modal-backdrop result-backdrop">
      <div className="result-modal" role="dialog" aria-modal="true" aria-labelledby="result-title">
        <Confetti />
        <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="Close result">
          <X size={20} />
        </button>

        <div className="result-head">
          <span className="result-emblem" style={{ background: meta.accent }}>
            <GameIcon id={result.gameId} size={28} />
          </span>
          <span className="eyebrow">
            {meta.name} · {challenge ? `Challenge · ${DIFFICULTY_LABELS[result.difficulty]}` : isDaily ? 'Daily challenge' : `${DIFFICULTY_LABELS[result.difficulty]} session`}
          </span>
          <h2 id="result-title">
            {headline}, {firstName}!
          </h2>
          <p>{accuracy >= 70 ? 'Strong session. Here is your haul.' : 'Every session builds the habit. Here is your haul.'}</p>
        </div>

        <div className="result-score-row">
          <strong className="result-score">{result.score.toLocaleString()}</strong>
          <span className="result-score-unit">/ {result.maxScore.toLocaleString()} pts</span>
        </div>

        <div className="result-stats">
          <div>
            <small>Correct</small>
            <strong>
              {result.correct}/{result.total}
            </strong>
          </div>
          <div>
            <small>Accuracy</small>
            <strong>{accuracy}%</strong>
          </div>
          <div className="result-xp-stat">
            <small>XP earned</small>
            <strong>+{reward.xpEarned}</strong>
          </div>
        </div>

        {challenge && challengeOutcome && (
          <div className={`result-challenge is-${challengeOutcome}`}>
            <Target size={18} />
            <span>
              {challengeOutcome === 'won' && (
                <>
                  <strong>Challenge won!</strong> You beat {challenge.senderName}’s {challenge.targetScore.toLocaleString()} pts.
                </>
              )}
              {challengeOutcome === 'tied' && (
                <>
                  <strong>Dead heat!</strong> You matched {challenge.senderName} at {challenge.targetScore.toLocaleString()} pts.
                </>
              )}
              {challengeOutcome === 'lost' && (
                <>
                  <strong>So close!</strong> {challenge.senderName} scored {challenge.targetScore.toLocaleString()} pts. Try again to beat it.
                </>
              )}
            </span>
          </div>
        )}

        {showProfilePrompt && (
          <form className="result-profile" onSubmit={saveProfile}>
            <div className="result-profile-head">
              <span className="result-profile-icon" aria-hidden="true">
                <Sparkles size={16} />
              </span>
              <div>
                <strong>Save your progress</strong>
                <p>Pick a name and avatar to keep your XP, badges and streak.</p>
              </div>
            </div>
            <label className="field-label" htmlFor="result-profile-name">
              Display name
            </label>
            <input
              id="result-profile-name"
              className="text-input"
              value={profileName}
              onChange={(event) => setProfileName(event.target.value)}
              maxLength={18}
              placeholder="e.g. Maya"
              autoComplete="nickname"
            />
            <div className="avatar-picker result-profile-avatars" role="radiogroup" aria-label="Pick an avatar">
              {AVATARS.map((option) => {
                const selected = profileAvatar === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={option.label}
                    className={`avatar-choice ${selected ? 'is-selected' : ''}`}
                    style={{ background: option.bg }}
                    onClick={() => setProfileAvatar(option.id)}
                  >
                    <span aria-hidden="true">{option.emoji}</span>
                    {selected && (
                      <span className="avatar-check" aria-hidden="true">
                        <Check size={11} strokeWidth={3.4} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <button type="submit" className="btn btn-primary btn-lg btn-full result-profile-submit">
              Save my profile <ArrowRight size={18} />
            </button>
          </form>
        )}

        {reward.dailyBonus > 0 && (
          <div className="result-bonus">
            <Sparkles size={16} /> Daily challenge bonus included: +{reward.dailyBonus} XP
          </div>
        )}

        {reward.difficultyBonus > 0 && (
          <div className="result-bonus result-bonus-hard">
            <Sparkles size={16} /> Hard mode bonus included: +{reward.difficultyBonus} XP
          </div>
        )}

        <div className="result-xp-card">
          <div className="result-xp-top">
            <span>
              Level {level.level} · {level.title}
            </span>
            <span>{progress.xp.toLocaleString()} XP</span>
          </div>
          <div className="xp-bar" aria-hidden="true">
            <span style={{ width: `${level.pct}%` }} />
          </div>
          <small>
            {levelUp
              ? `Level up! You reached level ${level.level}.`
              : level.toNext > 0
                ? `${level.toNext.toLocaleString()} XP to level ${level.level + 1}`
                : 'Top level reached.'}
          </small>
        </div>

        {reward.newBadges.length > 0 && (
          <div className="result-badges">
            {reward.newBadges.map((badgeId) => {
              const badge = BADGE_BY_ID[badgeId];
              if (!badge) return null;
              return (
                <div key={badgeId} className="result-badge" style={{ background: badge.bg, color: badge.color }}>
                  <span className="result-badge-icon">
                    <BadgeIcon icon={badge.icon} size={20} />
                  </span>
                  <div>
                    <small>New badge</small>
                    <strong>{badge.name}</strong>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {missionReady && !showProfilePrompt && (
          <button type="button" className="result-mission-link" onClick={onGoRewards}>
            <Sparkles size={16} /> Daily mission complete. Claim your bonus XP in Rewards.
          </button>
        )}

        {challenge && onChallengeBack && (
          <div className="result-rematch">
            <button type="button" className="btn btn-primary btn-lg btn-full" onClick={onChallengeBack}>
              <Send size={18} /> Challenge back
            </button>
            <small>Send {challenge.senderName} the same game, difficulty and puzzle.</small>
          </div>
        )}

        <div className="result-actions">
          <button type="button" className={`btn ${challenge && onChallengeBack ? 'btn-outline' : 'btn-primary'} btn-lg`} onClick={onShare}>
            <Share2 size={18} /> Share result
          </button>
          <button type="button" className="btn btn-outline btn-lg" onClick={onPlayAgain}>
            <RotateCcw size={18} /> Play again
          </button>
        </div>
      </div>
    </div>
  );
}
