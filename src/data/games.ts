import type { AvatarId, Difficulty, GameId } from '../types';

export const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard',
};

export interface GameMeta {
  id: GameId;
  name: string;
  skill: string;
  tagline: string;
  description: string;
  howTo: string[];
  duration: string;
  accent: string;
  accentSoft: string;
  ink: string;
}

export const GAMES: GameMeta[] = [
  {
    id: 'memory',
    name: 'Memory Grid',
    skill: 'Memory',
    tagline: 'Watch. Blink. Rebuild.',
    description: 'Tiles light up for a moment. Tap the same tiles to rebuild the pattern.',
    howTo: ['Watch the tiles light up.', 'Wait for them to hide.', 'Tap the same tiles to rebuild the pattern.'],
    duration: 'About 1 min',
    accent: '#C6E85C',
    accentSoft: '#E9F5BF',
    ink: '#24320A',
  },
  {
    id: 'math',
    name: 'Number Crunch',
    skill: 'Speed',
    tagline: 'Quick sums, quicker taps.',
    description: 'Solve arithmetic problems against the clock. Faster answers score more.',
    howTo: ['Read the problem.', 'Tap the correct answer.', 'Answer faster to earn a bigger bonus.'],
    duration: 'About 1 min',
    accent: '#FF7A4D',
    accentSoft: '#FFD9C7',
    ink: '#3D1608',
  },
  {
    id: 'focus',
    name: 'Colour Clash',
    skill: 'Focus',
    tagline: 'Say what you see, not what you read.',
    description: 'A colour word appears in a different ink. Tap the ink colour, not the word.',
    howTo: ['Read the question: what is the ink colour?', 'Ignore what the word says.', 'Tap the ink colour before time runs out.'],
    duration: 'About 1 min',
    accent: '#B7A6FF',
    accentSoft: '#E4DDFF',
    ink: '#24175C',
  },
  {
    id: 'sequence',
    name: 'Pattern Pulse',
    skill: 'Logic',
    tagline: 'Find the rule. Pick the next number.',
    description: 'Study each number pattern and choose the number that comes next.',
    howTo: ['Look at the number pattern.', 'Work out the rule.', 'Choose the number that comes next.'],
    duration: 'About 1 min',
    accent: '#7CC7F2',
    accentSoft: '#CFE8F9',
    ink: '#0D3249',
  },
  {
    id: 'reaction',
    name: 'Reflex Rush',
    skill: 'Reaction',
    tagline: 'Wait for green. Tap fast.',
    description: 'The pad turns green after a short wait. Tap it as fast as you can to score.',
    howTo: ['Tap the pad only when it turns green.', 'Do not tap early. An early tap scores zero.', 'Tap faster to earn more points.'],
    duration: 'About 20 sec',
    accent: '#FFD166',
    accentSoft: '#FFF0C2',
    ink: '#3D2B00',
  },
  {
    id: 'words',
    name: 'Word Wave',
    skill: 'Word recall',
    tagline: 'Study the list. Type it back.',
    description: 'Memorize a short list of words. Then type every word you remember before time runs out.',
    howTo: ['Study the word list.', 'Wait for the list to hide.', 'Type the words you remember and press Enter.'],
    duration: 'About 1 min',
    accent: '#F7A8C4',
    accentSoft: '#FCE0EA',
    ink: '#4B1228',
  },
];

export const GAME_BY_ID: Record<GameId, GameMeta> = Object.fromEntries(
  GAMES.map((game) => [game.id, game]),
) as Record<GameId, GameMeta>;

export const GAME_IDS: GameId[] = ['memory', 'math', 'focus', 'sequence', 'reaction', 'words'];

export interface AvatarOption {
  id: AvatarId;
  emoji: string;
  label: string;
  bg: string;
}

export const AVATARS: AvatarOption[] = [
  { id: 'fox', emoji: '🦊', label: 'Fox', bg: '#FFD8C2' },
  { id: 'panda', emoji: '🐼', label: 'Panda', bg: '#DDE7E3' },
  { id: 'octo', emoji: '🐙', label: 'Octopus', bg: '#FFD1DC' },
  { id: 'owl', emoji: '🦉', label: 'Owl', bg: '#E3D4FF' },
  { id: 'frog', emoji: '🐸', label: 'Frog', bg: '#D7F0A8' },
  { id: 'bee', emoji: '🐝', label: 'Bee', bg: '#FFE69A' },
  { id: 'unicorn', emoji: '🦄', label: 'Unicorn', bg: '#CDE8FF' },
  { id: 'koala', emoji: '🐨', label: 'Koala', bg: '#E7E2DA' },
];

export const AVATAR_BY_ID: Record<AvatarId, AvatarOption> = Object.fromEntries(
  AVATARS.map((avatar) => [avatar.id, avatar]),
) as Record<AvatarId, AvatarOption>;

export const AVATAR_IDS: AvatarId[] = AVATARS.map((a) => a.id);

export interface MissionDef {
  id: 'play' | 'highScore' | 'squadRound';
  title: string;
  description: string;
  reward: number;
  target: number;
}

export const MISSIONS: MissionDef[] = [
  {
    id: 'play',
    title: 'Warm up',
    description: 'Finish one training session.',
    reward: 30,
    target: 1,
  },
  {
    id: 'highScore',
    title: 'High scorer',
    description: 'Score 700 or more in one session.',
    reward: 50,
    target: 700,
  },
  {
    id: 'squadRound',
    title: 'Team player',
    description: 'Finish one round with your squad.',
    reward: 70,
    target: 1,
  },
];

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  icon: 'spark' | 'grid' | 'calc' | 'eye' | 'sigma' | 'bolt' | 'book' | 'users' | 'check' | 'flame' | 'crown' | 'star';
  color: string;
  bg: string;
}

export const BADGES: BadgeDef[] = [
  {
    id: 'first-game',
    name: 'First Steps',
    description: 'Finish your first training session.',
    icon: 'spark',
    color: '#3D2A0A',
    bg: '#FFE08A',
  },
  {
    id: 'memory-master',
    name: 'Memory Master',
    description: 'Score 1,000 or more in Memory Grid.',
    icon: 'grid',
    color: '#24320A',
    bg: '#D3F07A',
  },
  {
    id: 'number-ninja',
    name: 'Number Ninja',
    description: 'Score 800 or more in Number Crunch.',
    icon: 'calc',
    color: '#4A1707',
    bg: '#FFC4A8',
  },
  {
    id: 'focus-champion',
    name: 'Focus Champion',
    description: 'Score 1,000 or more in Colour Clash.',
    icon: 'eye',
    color: '#2A1A66',
    bg: '#D4C9FF',
  },
  {
    id: 'pattern-pro',
    name: 'Pattern Pro',
    description: 'Score 800 or more in Pattern Pulse.',
    icon: 'sigma',
    color: '#0D3249',
    bg: '#B9E0FA',
  },
  {
    id: 'quick-reflex',
    name: 'Quick Reflex',
    description: 'Score 700 or more in Reflex Rush.',
    icon: 'bolt',
    color: '#5A3B00',
    bg: '#FFE08A',
  },
  {
    id: 'word-wizard',
    name: 'Word Wizard',
    description: 'Score 1,000 or more in Word Wave.',
    icon: 'book',
    color: '#4B1228',
    bg: '#FBD3E1',
  },
  {
    id: 'team-player',
    name: 'Team Player',
    description: 'Finish a live round with your squad.',
    icon: 'users',
    color: '#0D3B2E',
    bg: '#B7E4D2',
  },
  {
    id: 'flawless',
    name: 'Flawless Mind',
    description: 'Get every answer right in one session.',
    icon: 'star',
    color: '#5A3B00',
    bg: '#FFE69A',
  },
  {
    id: 'daily-doer',
    name: 'Daily Dynamo',
    description: 'Claim all three daily missions.',
    icon: 'check',
    color: '#3A1B00',
    bg: '#FFD1A8',
  },
  {
    id: 'streak-3',
    name: 'On a Roll',
    description: 'Train three days in a row.',
    icon: 'flame',
    color: '#5C1109',
    bg: '#FFC0B5',
  },
  {
    id: 'level-3',
    name: 'Rising Mind',
    description: 'Reach level 3.',
    icon: 'crown',
    color: '#3D2A0A',
    bg: '#FFE08A',
  },
];

export const BADGE_BY_ID: Record<string, BadgeDef> = Object.fromEntries(BADGES.map((b) => [b.id, b]));

export const CHEER_PRESETS = ['Let’s go!', 'Nice one!', 'Big brain!', 'So close!', '🔥', '🎉'];
