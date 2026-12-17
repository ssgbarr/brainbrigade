import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Sparkles, X } from 'lucide-react';
import { Onboarding } from './components/Onboarding';
import { Shell } from './components/Shell';
import { HomePage } from './components/HomePage';
import { GamesPage } from './components/GamesPage';
import { RewardsPage } from './components/RewardsPage';
import { SquadPage } from './components/SquadPage';
import { GamePlayer } from './components/GamePlayer';
import { ResultModal } from './components/ResultModal';
import { ShareModal } from './components/ShareModal';
import { StartGameModal } from './components/StartGameModal';
import { useSquad } from './hooks/useSquad';
import type {
  AvatarId,
  ChallengeTarget,
  Difficulty,
  GameId,
  GameResult,
  Profile,
  Progress,
  RewardSummary,
  SharePayload,
  SoloResultState,
  View,
} from './types';
import { BADGE_BY_ID, DIFFICULTIES, DIFFICULTY_LABELS, GAME_BY_ID, GAME_IDS, type MissionDef } from './data/games';
import {
  applyGameResult,
  claimMission,
  createProfile,
  ensureDaily,
  levelInfo,
  loadProfile,
  loadProgress,
  saveProfile,
  saveProgress,
  todayKey,
} from './lib/progress';
import { dailyGameId, dailySeed, randomSeed } from './lib/gameEngine';
import { appUrl, copyText } from './lib/share';

interface SoloSession {
  key: string;
  gameId: GameId;
  difficulty: Difficulty;
  seed: number;
  isDaily: boolean;
  challenge?: ChallengeTarget;
}

function makeChallengeSession(target: ChallengeTarget, suffix: string | number): SoloSession {
  return {
    key: `challenge-${target.gameId}-${suffix}`,
    gameId: target.gameId,
    difficulty: target.difficulty,
    seed: target.seed,
    isDaily: false,
    challenge: target,
  };
}

interface ToastState {
  id: number;
  title: string;
  detail?: string;
  tone: 'default' | 'celebrate';
}

const SHARE_TITLES: Record<GameId, string> = {
  memory: 'Sharp recall!',
  math: 'Number crunched!',
  focus: 'Laser focus!',
  sequence: 'Pattern cracked!',
  reaction: 'Lightning reflexes!',
  words: 'Word wave ridden!',
};

function readRoomCodeFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const raw = new URLSearchParams(window.location.search).get('room') ?? '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

const CHALLENGE_URL_KEYS = ['challenge', 'result', 'game', 'difficulty', 'score', 'accuracy', 'name', 'daily', 'seed'];

function readChallengeFromUrl(): ChallengeTarget | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const isGameId = (value: string | null): value is GameId => Boolean(value) && GAME_IDS.includes(value as GameId);
  const challengeParam = (params.get('challenge') ?? '').trim().toLowerCase();
  const resultParam = (params.get('result') ?? '').trim().toLowerCase();
  let gameId: GameId | null = null;
  if (isGameId(challengeParam)) gameId = challengeParam;
  else if (challengeParam === 'daily' && isGameId(params.get('game'))) gameId = params.get('game') as GameId;
  else if (isGameId(resultParam)) gameId = resultParam;
  if (!gameId) return null;

  const scoreRaw = params.get('score');
  if (scoreRaw === null || scoreRaw.trim() === '') return null;
  const scoreValue = Number(scoreRaw);
  if (!Number.isFinite(scoreValue)) return null;

  const difficultyRaw = (params.get('difficulty') ?? '').trim().toLowerCase();
  const difficulty: Difficulty = DIFFICULTIES.includes(difficultyRaw as Difficulty)
    ? (difficultyRaw as Difficulty)
    : 'normal';

  const seedRaw = params.get('seed');
  const parsedSeed = seedRaw !== null && seedRaw.trim() !== '' ? Number(seedRaw) : NaN;
  const seed = Number.isFinite(parsedSeed) && parsedSeed >= 0 ? Math.floor(parsedSeed) >>> 0 : randomSeed();

  const accuracyRaw = params.get('accuracy');
  const parsedAccuracy = accuracyRaw !== null && accuracyRaw.trim() !== '' ? Number(accuracyRaw) : NaN;
  const senderName = (params.get('name') ?? '').replace(/\s+/g, ' ').trim().slice(0, 18) || 'A friend';

  return {
    gameId,
    difficulty,
    seed,
    targetScore: Math.min(999_999, Math.max(0, Math.round(scoreValue))),
    senderName,
    accuracy: Number.isFinite(parsedAccuracy) ? Math.min(100, Math.max(0, Math.round(parsedAccuracy))) : undefined,
    daily: params.get('daily') === '1' || params.get('daily') === 'true',
  };
}

function clearChallengeParamsFromUrl(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  let changed = false;
  for (const key of CHALLENGE_URL_KEYS) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }
  if (changed) window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

function makeRematchShare(
  result: GameResult,
  challenge: ChallengeTarget,
  playerName: string,
): SharePayload {
  const meta = GAME_BY_ID[challenge.gameId];
  const accuracy = result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0;
  const difficultyLabel = DIFFICULTY_LABELS[challenge.difficulty];
  const rematchUrl = appUrl({
    challenge: challenge.gameId,
    difficulty: challenge.difficulty,
    score: result.score,
    accuracy,
    name: playerName,
    daily: challenge.daily || undefined,
    seed: challenge.seed,
  });
  const senderFirstName = challenge.senderName.trim().split(/\s+/)[0] || 'friend';
  return {
    eyebrow: `${meta.name} · Rematch · ${difficultyLabel}`,
    title: 'Challenge back!',
    score: `${result.score.toLocaleString()} pts`,
    subtitle: `${playerName} · Same puzzle · ${difficultyLabel}`,
    caption: `${playerName} scored ${result.score.toLocaleString()} points on the same ${meta.name} puzzle. Beat that score, ${senderFirstName}!`,
    accent: meta.accent,
    url: rematchUrl,
    challengeUrl: rematchUrl,
  };
}

function makeSoloShare(
  result: GameResult,
  reward: RewardSummary,
  isDaily: boolean,
  playerName: string,
  seed: number,
): SharePayload {
  const meta = GAME_BY_ID[result.gameId];
  const accuracy = result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0;
  const difficultyLabel = DIFFICULTY_LABELS[result.difficulty];
  const linkDetails = {
    difficulty: result.difficulty,
    score: result.score,
    accuracy,
    name: playerName,
    daily: isDaily || undefined,
    seed,
  };
  return {
    eyebrow: `${meta.name} · ${difficultyLabel} · ${isDaily ? 'Daily challenge' : 'Solo session'}`,
    title: SHARE_TITLES[result.gameId],
    score: `${result.score.toLocaleString()} pts`,
    subtitle: `${playerName} · ${accuracy}% accuracy · +${reward.xpEarned} XP`,
    caption: `${isDaily && reward.dailyBonus > 0 ? 'Daily challenge done! ' : ''}I scored ${result.score.toLocaleString()} points in ${meta.name} (${difficultyLabel}) with ${accuracy}% accuracy on BrainBrigade. Think you can beat me?`,
    accent: meta.accent,
    url: appUrl({ result: result.gameId, ...linkDetails }),
    challengeUrl: appUrl({ challenge: result.gameId, ...linkDetails }),
  };
}

export default function App() {
  const [profile, setProfile] = useState<Profile | null>(() => loadProfile());
  const [progress, setProgress] = useState<Progress>(() => loadProgress());
  const [view, setView] = useState<View>('home');
  const [soloSession, setSoloSession] = useState<SoloSession | null>(() => {
    const target = readChallengeFromUrl();
    return target ? makeChallengeSession(target, 'initial') : null;
  });
  const [pickerGame, setPickerGame] = useState<GameId | null>(null);
  const [lastDifficulty, setLastDifficulty] = useState<Difficulty>(() => readChallengeFromUrl()?.difficulty ?? 'normal');
  const [lastResult, setLastResult] = useState<
    (SoloResultState & { playerName: string; seed: number; challenge?: ChallengeTarget }) | null
  >(null);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [pendingInvite, setPendingInvite] = useState<string>(() => (readChallengeFromUrl() ? '' : readRoomCodeFromUrl()));
  const [toast, setToast] = useState<ToastState | null>(null);
  const [teamRewards, setTeamRewards] = useState<Record<string, RewardSummary>>({});
  const [submittedRounds, setSubmittedRounds] = useState<Record<string, { score: number; accuracy: number }>>({});

  const progressRef = useRef(progress);
  const submittedRoundsRef = useRef(submittedRounds);
  const toastTimerRef = useRef<number | null>(null);
  const sessionCounterRef = useRef(0);
  const inviteTriedRef = useRef(false);

  const commitProgress = useCallback((next: Progress) => {
    progressRef.current = next;
    saveProgress(next);
    setProgress(next);
  }, []);

  const showToast = useCallback((title: string, detail?: string, tone: 'default' | 'celebrate' = 'default') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), title, detail, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
  }, []);

  const level = levelInfo(progress.xp).level;
  const squadPlayer = useMemo(
    () => (profile ? { id: profile.id, name: profile.name, avatar: profile.avatar, level } : null),
    [profile, level],
  );
  const squad = useSquad(squadPlayer);

  /* Reset daily state if the app stays open past midnight. */
  useEffect(() => {
    const sync = () => {
      const current = progressRef.current;
      const next = ensureDaily(current);
      if (next !== current) commitProgress(next);
    };
    sync();
    window.addEventListener('focus', sync);
    const timer = window.setInterval(sync, 60_000);
    return () => {
      window.removeEventListener('focus', sync);
      window.clearInterval(timer);
    };
  }, [commitProgress]);

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  useEffect(
    () => () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    },
    [],
  );

  /* Follow an invite link once the profile and live server are ready. */
  useEffect(() => {
    if (!profile || !pendingInvite || inviteTriedRef.current) return;
    if (!squad.connected) return;
    inviteTriedRef.current = true;
    setView('squad');
    void squad.joinRoom(pendingInvite).then((result) => {
      if (!result.ok) {
        const url = new URL(window.location.href);
        url.searchParams.delete('room');
        window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      }
    });
  }, [profile, pendingInvite, squad.connected, squad.joinRoom]);

  /* Keep the room code in the address bar so a refresh can rejoin. */
  useEffect(() => {
    const code = squad.room?.code ?? '';
    const url = new URL(window.location.href);
    let changed = false;
    if (code) {
      if (url.searchParams.get('room') !== code) {
        url.searchParams.set('room', code);
        changed = true;
      }
    } else if ((!pendingInvite || inviteTriedRef.current) && url.searchParams.has('room')) {
      url.searchParams.delete('room');
      changed = true;
    }
    if (changed) window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }, [squad.room?.code, pendingInvite]);

  const roundId = squad.room?.round?.id ?? null;
  useEffect(() => {
    if (roundId && !soloSession) setView('squad');
  }, [roundId, soloSession]);

  const navigate = useCallback((next: View) => {
    setView(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const startSolo = useCallback((gameId: GameId, difficulty: Difficulty = 'normal', isDaily = false) => {
    sessionCounterRef.current += 1;
    setLastResult(null);
    if (!isDaily) setLastDifficulty(difficulty);
    setSoloSession({
      key: `${gameId}-${sessionCounterRef.current}`,
      gameId,
      difficulty,
      seed: isDaily ? dailySeed(todayKey()) : randomSeed(),
      isDaily,
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const startDaily = useCallback(() => {
    startSolo(dailyGameId(todayKey()), 'normal', true);
  }, [startSolo]);

  const startChallenge = useCallback((target: ChallengeTarget) => {
    sessionCounterRef.current += 1;
    setLastResult(null);
    setPickerGame(null);
    setLastDifficulty(target.difficulty);
    setSoloSession(makeChallengeSession(target, sessionCounterRef.current));
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  /* Remove challenge details from the address bar once the puzzle has started. */
  useEffect(() => {
    if (soloSession?.challenge) clearChallengeParamsFromUrl();
  }, [soloSession]);

  const handleOnboard = (name: string, avatar: AvatarId) => {
    const nextProfile = createProfile(name, avatar);
    setProfile(nextProfile);
    showToast(
      nextProfile.name === 'Guest' ? 'Welcome, Guest!' : `Welcome to the brigade, ${nextProfile.name}!`,
      'Your daily missions are ready.',
      'celebrate',
    );
  };

  const handleSaveGuestProfile = (name: string, avatar: AvatarId) => {
    const nextProfile = createProfile(name, avatar);
    setProfile(nextProfile);
    setLastResult((current) => (current ? { ...current, playerName: nextProfile.name } : current));
    showToast(
      nextProfile.name === 'Guest' ? 'Progress saved, Guest!' : `Progress saved, ${nextProfile.name}!`,
      'Your XP, badges and streak stay on this device.',
      'celebrate',
    );
  };

  const handleSoloComplete = (result: GameResult) => {
    if (!soloSession) return;
    const applied = applyGameResult(progressRef.current, result, { mode: 'solo', isDaily: soloSession.isDaily });
    commitProgress(applied.progress);
    setLastResult({
      result,
      reward: applied.reward,
      isDaily: soloSession.isDaily,
      playerName: profile?.name ?? 'Guest',
      seed: soloSession.seed,
      challenge: soloSession.challenge,
    });
    setSoloSession(null);
  };

  const handleTeamComplete = (result: GameResult) => {
    const round = squad.room?.round;
    if (!round || round.status !== 'playing' || submittedRoundsRef.current[round.id]) return;
    const accuracy = result.total > 0 ? Math.min(1, result.correct / result.total) : 0;
    const applied = applyGameResult(progressRef.current, result, { mode: 'team' });
    commitProgress(applied.progress);
    const nextSubmitted = { ...submittedRoundsRef.current, [round.id]: { score: result.score, accuracy } };
    submittedRoundsRef.current = nextSubmitted;
    setSubmittedRounds(nextSubmitted);
    setTeamRewards((previous) => ({ ...previous, [round.id]: applied.reward }));
    void squad.submitScore(round.id, result.score, accuracy);
  };

  const handleSoloExit = () => {
    setSoloSession(null);
  };

  const handleChallengeBack = async () => {
    if (!lastResult?.challenge) return;
    const challenge = lastResult.challenge;
    const payload = makeRematchShare(lastResult.result, challenge, profile?.name ?? lastResult.playerName);
    const rematchUrl = payload.challengeUrl ?? payload.url ?? appUrl();
    const senderName = challenge.senderName;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${payload.title} · ${GAME_BY_ID[challenge.gameId].name} · BrainBrigade`,
          text: payload.caption,
          url: rematchUrl,
        });
        showToast('Rematch sent!', `${senderName} can play the same puzzle.`, 'celebrate');
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    const ok = await copyText(`${payload.caption}\n${rematchUrl}`);
    if (ok) {
      showToast('Rematch link copied!', `Send it to ${senderName} to play the same puzzle.`, 'celebrate');
      return;
    }
    setSharePayload(payload);
  };

  const handleLeftRoom = () => {
    setPendingInvite('');
    inviteTriedRef.current = true;
    submittedRoundsRef.current = {};
    setSubmittedRounds({});
    setTeamRewards({});
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleClaim = (missionId: MissionDef['id']) => {
    const result = claimMission(progressRef.current, missionId);
    if (!result) return;
    commitProgress(result.progress);
    const badgeNames = result.newBadges.map((id) => BADGE_BY_ID[id]?.name).filter(Boolean).join(', ');
    const detail = badgeNames
      ? `New badge: ${badgeNames}.`
      : result.levelAfter > result.levelBefore
        ? `Level up! You reached level ${result.levelAfter}.`
        : 'Keep your streak going.';
    showToast(`+${result.xpGained} XP claimed!`, detail, 'celebrate');
  };

  const shareProgress = () => {
    if (!profile) return;
    const info = levelInfo(progress.xp);
    const badgeCount = Object.keys(progress.badges).length;
    setSharePayload({
      eyebrow: 'My BrainBrigade progress',
      title: `Level ${info.level}: ${info.title}`,
      score: `${progress.xp.toLocaleString()} XP`,
      subtitle: `${profile.name} · ${progress.streak}-day streak · ${badgeCount} badges · ${progress.sessions} sessions`,
      caption: `I’m a Level ${info.level} ${info.title} on BrainBrigade with ${progress.xp.toLocaleString()} XP, a ${progress.streak}-day streak and ${badgeCount} badges. Train your brain with me!`,
      accent: '#1F6F5C',
      url: appUrl({
        result: 'progress',
        name: profile.name,
        level: info.level,
        xp: progress.xp,
        streak: progress.streak,
        badges: badgeCount,
        sessions: progress.sessions,
      }),
    });
  };

  const activeRound = profile && squad.room?.round?.status === 'playing' ? squad.room.round : null;
  const hasMyRoundScore =
    activeRound && profile ? Boolean(squad.room?.round?.scores[profile.id] ?? submittedRounds[activeRound.id]) : false;
  const showTeamGame = Boolean(activeRound && profile && !hasMyRoundScore);

  let content: ReactNode;
  if (soloSession) {
    content = (
      <GamePlayer
        key={soloSession.key}
        gameId={soloSession.gameId}
        difficulty={soloSession.difficulty}
        seed={soloSession.seed}
        mode="solo"
        isDaily={soloSession.isDaily}
        challengeTarget={soloSession.challenge}
        onComplete={handleSoloComplete}
        onExit={handleSoloExit}
      />
    );
  } else if (!profile) {
    content = <Onboarding onDone={handleOnboard} />;
  } else if (showTeamGame && activeRound) {
    content = (
      <GamePlayer
        key={activeRound.id}
        gameId={activeRound.gameId}
        difficulty={activeRound.difficulty}
        seed={activeRound.seed}
        mode="team"
        teamName={squad.room?.name}
        onComplete={handleTeamComplete}
      />
    );
  } else {
    content = (
      <Shell view={view} onNavigate={navigate} profile={profile} progress={progress}>
        {view === 'home' && (
          <HomePage
            profile={profile}
            progress={progress}
            onStartDaily={startDaily}
            onStartGame={(gameId) => setPickerGame(gameId)}
            onGoGames={() => navigate('games')}
            onGoSquad={() => navigate('squad')}
            onGoRewards={() => navigate('rewards')}
          />
        )}
        {view === 'games' && (
          <GamesPage
            progress={progress}
            onStartGame={(gameId) => setPickerGame(gameId)}
            onStartDaily={startDaily}
            onGoSquad={() => navigate('squad')}
          />
        )}
        {view === 'squad' && (
          <SquadPage
            profile={profile}
            progress={progress}
            squad={squad}
            pendingInvite={pendingInvite}
            teamRewards={teamRewards}
            submittedRounds={submittedRounds}
            onLeftRoom={handleLeftRoom}
            onShareRound={setSharePayload}
          />
        )}
        {view === 'rewards' && (
          <RewardsPage
            profile={profile}
            progress={progress}
            onClaim={handleClaim}
            onShareProgress={shareProgress}
            onPlayGame={(gameId) => setPickerGame(gameId)}
          />
        )}
      </Shell>
    );
  }

  return (
    <>
      {content}

      {lastResult && (
        <ResultModal
          playerName={profile?.name ?? lastResult.playerName}
          result={lastResult.result}
          reward={lastResult.reward}
          isDaily={lastResult.isDaily}
          challenge={lastResult.challenge}
          progress={progress}
          needsProfile={!profile}
          onSaveProfile={handleSaveGuestProfile}
          onClose={() => setLastResult(null)}
          onPlayAgain={() => {
            const finished = lastResult;
            setLastResult(null);
            if (finished.challenge) startChallenge(finished.challenge);
            else startSolo(finished.result.gameId, finished.result.difficulty, false);
          }}
          onChallengeBack={() => {
            void handleChallengeBack();
          }}
          onShare={() =>
            setSharePayload(
              makeSoloShare(lastResult.result, lastResult.reward, lastResult.isDaily, profile?.name ?? lastResult.playerName, lastResult.seed),
            )
          }
          onGoRewards={() => {
            setLastResult(null);
            navigate('rewards');
          }}
        />
      )}

      {pickerGame && (
        <StartGameModal
          key={pickerGame}
          gameId={pickerGame}
          initialDifficulty={lastDifficulty}
          progress={progress}
          onStart={(difficulty) => {
            const gameId = pickerGame;
            setPickerGame(null);
            startSolo(gameId, difficulty);
          }}
          onClose={() => setPickerGame(null)}
        />
      )}

      {sharePayload && <ShareModal payload={sharePayload} onClose={() => setSharePayload(null)} />}

      {toast && (
        <div className={`app-toast ${toast.tone === 'celebrate' ? 'is-celebrate' : ''}`} role="status" key={toast.id}>
          <span className="toast-icon">
            <Sparkles size={18} />
          </span>
          <div className="toast-copy">
            <strong>{toast.title}</strong>
            {toast.detail && <span>{toast.detail}</span>}
          </div>
          <button type="button" className="toast-close" onClick={() => setToast(null)} aria-label="Dismiss notification">
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}
