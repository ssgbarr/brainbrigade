export type GameId = 'memory' | 'math' | 'focus' | 'sequence' | 'reaction' | 'words';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type AvatarId = 'fox' | 'panda' | 'octo' | 'owl' | 'frog' | 'bee' | 'unicorn' | 'koala';

export type View = 'home' | 'games' | 'squad' | 'rewards';

export interface Profile {
  id: string;
  name: string;
  avatar: AvatarId;
  createdAt: string;
}

export interface DailyMissions {
  date: string;
  played: boolean;
  highScore: number;
  squadRound: boolean;
  claimed: string[];
}

export interface DailyChallengeState {
  date: string;
  bestScore: number | null;
}

export interface Progress {
  xp: number;
  streak: number;
  lastPlayedDate: string | null;
  sessions: number;
  totalScore: number;
  perfectGames: number;
  bests: Partial<Record<GameId, number>>;
  bestsByDifficulty: Partial<Record<GameId, Partial<Record<Difficulty, number>>>>;
  badges: Record<string, string>;
  dailyMissions: DailyMissions;
  dailyChallenge: DailyChallengeState;
}

export interface GameResult {
  gameId: GameId;
  score: number;
  maxScore: number;
  correct: number;
  total: number;
  durationMs: number;
  difficulty: Difficulty;
}

export type GameMode = 'solo' | 'team';

export interface RewardSummary {
  xpEarned: number;
  baseXp: number;
  perfectBonus: number;
  dailyBonus: number;
  difficultyBonus: number;
  levelBefore: number;
  levelAfter: number;
  newBadges: string[];
  missionsCompleted: string[];
}

export interface SoloResultState {
  result: GameResult;
  reward: RewardSummary;
  isDaily: boolean;
}

export interface SharePayload {
  eyebrow: string;
  title: string;
  score: string;
  subtitle: string;
  caption: string;
  accent: string;
  url?: string;
  challengeUrl?: string;
}

export interface ChallengeTarget {
  gameId: GameId;
  difficulty: Difficulty;
  seed: number;
  targetScore: number;
  senderName: string;
  accuracy?: number;
  daily?: boolean;
}

export interface RoundScore {
  score: number;
  accuracy: number;
  finishedAt: number;
}

export interface SquadMember {
  id: string;
  name: string;
  avatar: AvatarId;
  level: number;
  connected: boolean;
  isHost: boolean;
}

export interface SquadRound {
  id: string;
  gameId: GameId;
  difficulty: Difficulty;
  seed: number;
  startedAt: number;
  status: 'playing' | 'results';
  scores: Record<string, RoundScore>;
  finishedAt?: number;
  teamScore?: number;
  roundNumber: number;
}

export interface SquadRoom {
  code: string;
  name: string;
  hostId: string;
  selectedGameId: GameId;
  selectedDifficulty: Difficulty;
  goal: number;
  createdAt: number;
  members: SquadMember[];
  round: SquadRound | null;
  totalScore: number;
  roundsPlayed: number;
}

export interface Cheer {
  id: string;
  memberId: string;
  name: string;
  avatar: AvatarId;
  text: string;
  at: number;
}

export interface MemoryRoundData {
  pattern: number[];
  showMs: number;
}

export interface MemoryChallenge {
  gameId: 'memory';
  rounds: MemoryRoundData[];
  maxScore: number;
}

export interface MathRoundData {
  prompt: string;
  answer: number;
  options: number[];
  timeLimit: number;
}

export interface MathChallenge {
  gameId: 'math';
  rounds: MathRoundData[];
  maxScore: number;
}

export type ColorKey = 'red' | 'blue' | 'green' | 'yellow';

export interface FocusRoundData {
  word: string;
  ink: ColorKey;
  timeLimit: number;
}

export interface FocusChallenge {
  gameId: 'focus';
  rounds: FocusRoundData[];
  maxScore: number;
}

export interface SequenceRoundData {
  sequence: number[];
  answer: number;
  options: number[];
  hint: string;
  timeLimit: number;
}

export interface SequenceChallenge {
  gameId: 'sequence';
  rounds: SequenceRoundData[];
  maxScore: number;
}

export interface ReactionRoundData {
  delayMs: number;
  timeLimit: number;
}

export interface ReactionChallenge {
  gameId: 'reaction';
  rounds: ReactionRoundData[];
  maxScore: number;
}

export interface WordsRoundData {
  words: string[];
  studyMs: number;
  recallMs: number;
}

export interface WordsChallenge {
  gameId: 'words';
  rounds: WordsRoundData[];
  maxScore: number;
}

export type AnyChallenge = MemoryChallenge | MathChallenge | FocusChallenge | SequenceChallenge | ReactionChallenge | WordsChallenge;
