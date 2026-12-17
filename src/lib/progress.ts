import { BADGE_BY_ID, BADGES, MISSIONS, type MissionDef } from '../data/games';
import { xpForResult } from './gameEngine';
import type {
  AvatarId,
  DailyChallengeState,
  DailyMissions,
  GameMode,
  GameResult,
  Profile,
  Progress,
  RewardSummary,
} from '../types';
import { AVATAR_IDS } from '../data/games';

const PROFILE_KEY = 'brainbrigade:profile:v1';
const PROGRESS_KEY = 'brainbrigade:progress:v1';

/* ---------- Dates ---------- */

export function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayKey(): string {
  return dateKey(new Date());
}

export function yesterdayKey(): string {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return dateKey(date);
}

/* ---------- Levels ---------- */

const LEVEL_TITLES = ['Bright Spark', 'Sharp Mind', 'Quick Thinker', 'Focus Pro', 'Strategist', 'Mastermind', 'Brain Legend'];

export function xpForLevel(level: number): number {
  const n = Math.max(0, level - 1);
  return 250 * n + 75 * n * (n - 1);
}

export interface LevelInfo {
  level: number;
  title: string;
  floor: number;
  next: number;
  pct: number;
  toNext: number;
}

export function levelInfo(xp: number): LevelInfo {
  let level = 1;
  while (level < 99 && xp >= xpForLevel(level + 1)) level += 1;
  const floor = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const pct = next > floor ? Math.min(100, Math.round(((xp - floor) / (next - floor)) * 100)) : 100;
  return {
    level,
    title: LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, level - 1)],
    floor,
    next,
    pct,
    toNext: Math.max(0, next - xp),
  };
}

/* ---------- Defaults and storage ---------- */

function emptyMissions(date: string): DailyMissions {
  return { date, played: false, highScore: 0, squadRound: false, claimed: [] };
}

function emptyDaily(date: string): DailyChallengeState {
  return { date, bestScore: null };
}

export function defaultProgress(): Progress {
  const today = todayKey();
  return {
    xp: 0,
    streak: 0,
    lastPlayedDate: null,
    sessions: 0,
    totalScore: 0,
    perfectGames: 0,
    bests: {},
    bestsByDifficulty: {},
    badges: {},
    dailyMissions: emptyMissions(today),
    dailyChallenge: emptyDaily(today),
  };
}

/** Reset daily missions and the daily challenge when the calendar day changes. */
export function ensureDaily(progress: Progress, today = todayKey()): Progress {
  const missionsOk = progress.dailyMissions?.date === today;
  const dailyOk = progress.dailyChallenge?.date === today;
  if (missionsOk && dailyOk) return progress;
  return {
    ...progress,
    dailyMissions: missionsOk ? progress.dailyMissions : emptyMissions(today),
    dailyChallenge: dailyOk ? progress.dailyChallenge : emptyDaily(today),
  };
}

export function loadProfile(): Profile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Profile>;
    if (!parsed || typeof parsed.id !== 'string' || typeof parsed.name !== 'string' || !parsed.name.trim()) return null;
    const avatar = AVATAR_IDS.includes(parsed.avatar as AvatarId) ? (parsed.avatar as AvatarId) : 'fox';
    return {
      id: parsed.id,
      name: parsed.name.trim().slice(0, 18),
      avatar,
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveProfile(profile: Profile | null): void {
  try {
    if (profile) localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    else localStorage.removeItem(PROFILE_KEY);
  } catch {
    /* Storage can be full or blocked. The app still works for this visit. */
  }
}

export function loadProgress(): Progress {
  const base = defaultProgress();
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Progress>;
    if (!parsed || typeof parsed !== 'object') return base;
    const merged: Progress = {
      ...base,
      ...parsed,
      xp: Number.isFinite(parsed.xp) ? Math.max(0, Number(parsed.xp)) : 0,
      streak: Number.isFinite(parsed.streak) ? Math.max(0, Number(parsed.streak)) : 0,
      sessions: Number.isFinite(parsed.sessions) ? Math.max(0, Number(parsed.sessions)) : 0,
      totalScore: Number.isFinite(parsed.totalScore) ? Math.max(0, Number(parsed.totalScore)) : 0,
      perfectGames: Number.isFinite(parsed.perfectGames) ? Math.max(0, Number(parsed.perfectGames)) : 0,
      bests: parsed.bests && typeof parsed.bests === 'object' ? parsed.bests : {},
      bestsByDifficulty:
        parsed.bestsByDifficulty && typeof parsed.bestsByDifficulty === 'object' ? parsed.bestsByDifficulty : {},
      badges: parsed.badges && typeof parsed.badges === 'object' ? parsed.badges : {},
      dailyMissions: parsed.dailyMissions && typeof parsed.dailyMissions === 'object' ? parsed.dailyMissions : base.dailyMissions,
      dailyChallenge: parsed.dailyChallenge && typeof parsed.dailyChallenge === 'object' ? parsed.dailyChallenge : base.dailyChallenge,
    };
    return ensureDaily(merged);
  } catch {
    return base;
  }
}

export function saveProgress(progress: Progress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    /* Ignore storage errors. */
  }
}

export function createProfile(name: string, avatar: AvatarId): Profile {
  let id = '';
  try {
    id = crypto.randomUUID();
  } catch {
    id = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
  return {
    id,
    name: name.trim().slice(0, 18) || 'Guest',
    avatar,
    createdAt: new Date().toISOString(),
  };
}

/* ---------- Missions ---------- */

export interface MissionState {
  def: MissionDef;
  current: number;
  done: boolean;
  claimed: boolean;
  claimable: boolean;
}

export function missionStates(progress: Progress): MissionState[] {
  return MISSIONS.map((def) => {
    let current = 0;
    if (def.id === 'play') current = progress.dailyMissions.played ? 1 : 0;
    if (def.id === 'highScore') current = progress.dailyMissions.highScore;
    if (def.id === 'squadRound') current = progress.dailyMissions.squadRound ? 1 : 0;
    const done = current >= def.target;
    const claimed = progress.dailyMissions.claimed.includes(def.id);
    return { def, current: Math.min(current, def.target), done, claimed, claimable: done && !claimed };
  });
}

function missionDone(progress: Progress, id: MissionDef['id']): boolean {
  if (id === 'play') return progress.dailyMissions.played;
  if (id === 'highScore') return progress.dailyMissions.highScore >= 700;
  return progress.dailyMissions.squadRound;
}

/* ---------- Badges ---------- */

const GAME_BADGES: Partial<Record<GameResult['gameId'], { badge: string; threshold: number }>> = {
  memory: { badge: 'memory-master', threshold: 1000 },
  math: { badge: 'number-ninja', threshold: 800 },
  focus: { badge: 'focus-champion', threshold: 1000 },
  sequence: { badge: 'pattern-pro', threshold: 800 },
  reaction: { badge: 'quick-reflex', threshold: 700 },
  words: { badge: 'word-wizard', threshold: 1000 },
};

export interface BadgeView {
  id: string;
  earned: boolean;
  earnedAt: string | null;
  progressText: string;
}

export function badgeStates(progress: Progress): BadgeView[] {
  const level = levelInfo(progress.xp).level;
  return BADGES.map((badge) => {
    let progressText = '';
    if (badge.id === 'first-game') progressText = `${Math.min(progress.sessions, 1)}/1 session`;
    if (badge.id === 'memory-master') progressText = `${(progress.bests.memory ?? 0).toLocaleString()}/1,000 pts`;
    if (badge.id === 'number-ninja') progressText = `${(progress.bests.math ?? 0).toLocaleString()}/800 pts`;
    if (badge.id === 'focus-champion') progressText = `${(progress.bests.focus ?? 0).toLocaleString()}/1,000 pts`;
    if (badge.id === 'pattern-pro') progressText = `${(progress.bests.sequence ?? 0).toLocaleString()}/800 pts`;
    if (badge.id === 'quick-reflex') progressText = `${(progress.bests.reaction ?? 0).toLocaleString()}/700 pts`;
    if (badge.id === 'word-wizard') progressText = `${(progress.bests.words ?? 0).toLocaleString()}/1,000 pts`;
    if (badge.id === 'team-player') progressText = progress.badges['team-player'] ? 'Done' : 'Play a live squad round';
    if (badge.id === 'flawless') progressText = progress.perfectGames > 0 ? 'Done' : '100% accuracy in one session';
    if (badge.id === 'daily-doer') {
      progressText = `${progress.dailyMissions.claimed.length}/3 missions claimed today`;
    }
    if (badge.id === 'streak-3') progressText = `${Math.min(progress.streak, 3)}/3 day streak`;
    if (badge.id === 'level-3') progressText = `Level ${Math.min(level, 3)}/3`;
    return {
      id: badge.id,
      earned: Boolean(progress.badges[badge.id]),
      earnedAt: progress.badges[badge.id] ?? null,
      progressText,
    };
  });
}

function grantBadge(progress: Progress, badgeId: string, newBadges: string[]): void {
  if (!BADGE_BY_ID[badgeId] || progress.badges[badgeId]) return;
  progress.badges[badgeId] = new Date().toISOString();
  newBadges.push(badgeId);
}

/* ---------- Recording a finished game ---------- */

export interface ApplyGameOptions {
  mode: GameMode;
  isDaily?: boolean;
}

export function applyGameResult(
  current: Progress,
  result: GameResult,
  options: ApplyGameOptions,
): { progress: Progress; reward: RewardSummary } {
  const today = todayKey();
  const daily = ensureDaily(current, today);
  const previousDifficultyBests = daily.bestsByDifficulty[result.gameId] ?? {};
  const progress: Progress = {
    ...daily,
    bests: { ...current.bests },
    bestsByDifficulty: {
      ...daily.bestsByDifficulty,
      [result.gameId]: {
        ...previousDifficultyBests,
        [result.difficulty]: Math.max(previousDifficultyBests[result.difficulty] ?? 0, result.score),
      },
    },
    badges: { ...current.badges },
    dailyMissions: { ...daily.dailyMissions },
    dailyChallenge: { ...daily.dailyChallenge },
  };

  const accuracy = result.total > 0 ? Math.min(1, Math.max(0, result.correct / result.total)) : 0;
  const { baseXp, perfectBonus } = xpForResult(result.score, result.maxScore, accuracy);

  let dailyBonus = 0;
  if (options.isDaily) {
    const previousBest = progress.dailyChallenge.bestScore;
    if (previousBest === null) dailyBonus = 25;
    if (previousBest === null || result.score > previousBest) {
      progress.dailyChallenge = { ...progress.dailyChallenge, bestScore: result.score };
    }
  }

  progress.bests[result.gameId] = Math.max(progress.bests[result.gameId] ?? 0, result.score);
  progress.sessions += 1;
  progress.totalScore += result.score;
  if (accuracy === 1 && result.total > 0) progress.perfectGames += 1;

  progress.dailyMissions = {
    ...progress.dailyMissions,
    played: true,
    highScore: Math.max(progress.dailyMissions.highScore, result.score),
    squadRound: progress.dailyMissions.squadRound || options.mode === 'team',
  };

  if (progress.lastPlayedDate !== today) {
    progress.streak = progress.lastPlayedDate === yesterdayKey() ? progress.streak + 1 : 1;
    progress.lastPlayedDate = today;
  }

  const difficultyBonus = result.difficulty === 'hard' ? 20 : 0;
  const levelBefore = levelInfo(progress.xp).level;
  const xpEarned = baseXp + perfectBonus + dailyBonus + difficultyBonus;
  progress.xp += xpEarned;

  const newBadges: string[] = [];
  const gameBadge = GAME_BADGES[result.gameId];
  if (progress.sessions >= 1) grantBadge(progress, 'first-game', newBadges);
  if (gameBadge && result.score >= gameBadge.threshold) grantBadge(progress, gameBadge.badge, newBadges);
  if (accuracy === 1 && result.total > 0) grantBadge(progress, 'flawless', newBadges);
  if (options.mode === 'team') grantBadge(progress, 'team-player', newBadges);
  if (progress.streak >= 3) grantBadge(progress, 'streak-3', newBadges);
  if (levelInfo(progress.xp).level >= 3) grantBadge(progress, 'level-3', newBadges);

  const missionsCompleted = MISSIONS.filter((m) => missionDone(progress, m.id) && !progress.dailyMissions.claimed.includes(m.id)).map(
    (m) => m.id,
  );

  return {
    progress,
    reward: {
      xpEarned,
      baseXp,
      perfectBonus,
      dailyBonus,
      difficultyBonus,
      levelBefore,
      levelAfter: levelInfo(progress.xp).level,
      newBadges,
      missionsCompleted,
    },
  };
}


export interface ClaimResult {
  progress: Progress;
  xpGained: number;
  newBadges: string[];
  levelBefore: number;
  levelAfter: number;
}

export function claimMission(current: Progress, missionId: MissionDef['id']): ClaimResult | null {
  const progress: Progress = {
    ...ensureDaily(current),
    dailyMissions: { ...ensureDaily(current).dailyMissions, claimed: [...ensureDaily(current).dailyMissions.claimed] },
    badges: { ...current.badges },
  };
  const mission = MISSIONS.find((m) => m.id === missionId);
  if (!mission) return null;
  if (progress.dailyMissions.claimed.includes(missionId)) return null;
  if (!missionDone(progress, missionId)) return null;

  const levelBefore = levelInfo(progress.xp).level;
  progress.dailyMissions.claimed.push(missionId);
  progress.xp += mission.reward;

  const newBadges: string[] = [];
  const allClaimed = MISSIONS.every((m) => progress.dailyMissions.claimed.includes(m.id));
  if (allClaimed) grantBadge(progress, 'daily-doer', newBadges);
  if (levelInfo(progress.xp).level >= 3) grantBadge(progress, 'level-3', newBadges);

  return {
    progress,
    xpGained: mission.reward,
    newBadges,
    levelBefore,
    levelAfter: levelInfo(progress.xp).level,
  };
}
