import type {
  AnyChallenge,
  ColorKey,
  Difficulty,
  FocusChallenge,
  FocusRoundData,
  GameId,
  MathChallenge,
  MathRoundData,
  MemoryChallenge,
  ReactionChallenge,
  ReactionRoundData,
  SequenceChallenge,
  SequenceRoundData,
  WordsChallenge,
  WordsRoundData,
} from '../types';
import { GAME_IDS } from '../data/games';

/* ---------- Deterministic random helpers ---------- */

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;

function randInt(rng: Rng, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pick<T>(rng: Rng, items: T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function shuffle<T>(rng: Rng, items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function dailySeed(dateKey: string): number {
  return hashString(`brainbrigade:daily:${dateKey}`);
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 2_000_000_000) + 1;
}

/* ---------- Memory Grid ---------- */

function buildMemoryChallenge(rng: Rng, difficulty: Difficulty): MemoryChallenge {
  const config = {
    easy: { lengths: [3, 3, 4, 4], offset: 250 },
    normal: { lengths: [3, 4, 4, 5, 6], offset: 0 },
    hard: { lengths: [4, 4, 5, 5, 6, 6], offset: -120 },
  }[difficulty];
  const tileIds = Array.from({ length: 16 }, (_, i) => i);
  const rounds = config.lengths.map((length, index) => {
    const pattern = shuffle(rng, tileIds).slice(0, length);
    return {
      pattern,
      showMs: Math.max(900, 1150 + length * 220 + index * 40 + config.offset),
    };
  });
  const maxScore = config.lengths.reduce((sum, length) => sum + length * 100 + 60, 0);
  return { gameId: 'memory', rounds, maxScore };
}

/* ---------- Number Crunch ---------- */

function uniqueOptions(answer: number, candidates: number[]): number[] {
  const chosen = new Set<number>([answer]);
  for (const candidate of candidates) {
    if (chosen.size >= 4) break;
    if (Number.isInteger(candidate) && candidate >= 0 && candidate !== answer) chosen.add(candidate);
  }
  let extra = 3;
  while (chosen.size < 4) {
    if (answer + extra >= 0 && !chosen.has(answer + extra)) chosen.add(answer + extra);
    if (chosen.size >= 4) break;
    if (answer - extra >= 0 && !chosen.has(answer - extra)) chosen.add(answer - extra);
    extra += 1;
  }
  return [...chosen].sort((a, b) => a - b);
}

function buildNormalMathRound(rng: Rng, index: number): MathRoundData {
  let prompt = '';
  let answer = 0;

  switch (index) {
    case 0: {
      const a = randInt(rng, 14, 49);
      const b = randInt(rng, 6, 29);
      prompt = `${a} + ${b}`;
      answer = a + b;
      break;
    }
    case 1: {
      const a = randInt(rng, 34, 96);
      const b = randInt(rng, 8, 29);
      prompt = `${a} − ${b}`;
      answer = a - b;
      break;
    }
    case 2: {
      const a = randInt(rng, 3, 9);
      const b = randInt(rng, 3, 9);
      prompt = `${a} × ${b}`;
      answer = a * b;
      break;
    }
    case 3: {
      const a = randInt(rng, 23, 68);
      const b = randInt(rng, 17, 58);
      prompt = `${a} + ${b}`;
      answer = a + b;
      break;
    }
    case 4: {
      const b = randInt(rng, 12, 39);
      const a = b + randInt(rng, 16, 70);
      prompt = `${a} − ${b}`;
      answer = a - b;
      break;
    }
    case 5: {
      const a = randInt(rng, 11, 19);
      const b = randInt(rng, 3, 7);
      prompt = `${a} × ${b}`;
      answer = a * b;
      break;
    }
    case 6: {
      const b = randInt(rng, 3, 9);
      const quotient = randInt(rng, 3, 12);
      prompt = `${b * quotient} ÷ ${b}`;
      answer = quotient;
      break;
    }
    default: {
      const a = randInt(rng, 2, 9);
      const b = randInt(rng, 2, 9);
      const c = randInt(rng, 5, 24);
      prompt = `${a} × ${b} + ${c}`;
      answer = a * b + c;
      break;
    }
  }

  const offsets = [1, -1, 2, -2, 10, -10, 3, -3, 5, -5];
  const candidates = shuffle(rng, offsets).map((offset) => answer + offset);
  const options = uniqueOptions(answer, candidates);
  return { prompt, answer, options, timeLimit: 9000 };
}

function makeMathRound(rng: Rng, prompt: string, answer: number, timeLimit: number): MathRoundData {
  const offsets = [1, -1, 2, -2, 3, -3, 5, -5, 9, -9, 10, -10, 11, -11, 20, -20];
  const candidates = shuffle(rng, offsets).map((offset) => answer + offset);
  return { prompt, answer, options: uniqueOptions(answer, candidates), timeLimit };
}

function buildEasyMathRound(rng: Rng, index: number, timeLimit: number): MathRoundData {
  switch (index % 4) {
    case 0: {
      const a = randInt(rng, 2, 9);
      const b = randInt(rng, 2, 9);
      return makeMathRound(rng, `${a} + ${b}`, a + b, timeLimit);
    }
    case 1: {
      const a = randInt(rng, 7, 18);
      const b = randInt(rng, 1, a - 2);
      return makeMathRound(rng, `${a} − ${b}`, a - b, timeLimit);
    }
    case 2: {
      const a = randInt(rng, 2, 6);
      const b = randInt(rng, 2, 6);
      return makeMathRound(rng, `${a} × ${b}`, a * b, timeLimit);
    }
    default: {
      const a = randInt(rng, 2, 9);
      const b = randInt(rng, 1, 9);
      return makeMathRound(rng, `${a} + ? = ${a + b}`, b, timeLimit);
    }
  }
}

function buildHardMathRound(rng: Rng, index: number, timeLimit: number): MathRoundData {
  switch (index % 10) {
    case 0:
    case 8: {
      const pct = pick(rng, [10, 20, 25, 50]);
      const base = pct === 25 ? randInt(rng, 8, 30) * 4 : randInt(rng, 4, 18) * 10;
      return makeMathRound(rng, `${pct}% of ${base}`, (base * pct) / 100, timeLimit);
    }
    case 1: {
      const a = randInt(rng, 12, 29);
      const b = randInt(rng, 3, 9);
      return makeMathRound(rng, `${a} × ${b}`, a * b, timeLimit);
    }
    case 2: {
      const a = randInt(rng, 120, 680);
      const b = randInt(rng, 110, 290);
      return makeMathRound(rng, `${a} + ${b}`, a + b, timeLimit);
    }
    case 3: {
      const b = randInt(rng, 110, 420);
      const a = b + randInt(rng, 150, 520);
      return makeMathRound(rng, `${a} − ${b}`, a - b, timeLimit);
    }
    case 4: {
      const b = randInt(rng, 3, 9);
      const quotient = randInt(rng, 11, 24);
      return makeMathRound(rng, `${b * quotient} ÷ ${b}`, quotient, timeLimit);
    }
    case 5: {
      const a = randInt(rng, 3, 9);
      const b = randInt(rng, 4, 11);
      const c = randInt(rng, 3, 7);
      return makeMathRound(rng, `(${a} + ${b}) × ${c}`, (a + b) * c, timeLimit);
    }
    case 6: {
      const a = randInt(rng, 23, 68);
      const b = randInt(rng, 17, 59);
      return makeMathRound(rng, `${a} + ? = ${a + b}`, b, timeLimit);
    }
    case 7: {
      const a = randInt(rng, 23, 49);
      const b = randInt(rng, 4, 9);
      return makeMathRound(rng, `${a} × ${b}`, a * b, timeLimit);
    }
    default: {
      const a = randInt(rng, 12, 20);
      const b = randInt(rng, 3, 9);
      const c = randInt(rng, 3, 8);
      return makeMathRound(rng, `(${a} − ${b}) × ${c}`, (a - b) * c, timeLimit);
    }
  }
}

function buildMathChallenge(rng: Rng, difficulty: Difficulty): MathChallenge {
  const config = {
    easy: { rounds: 6, time: 11000 },
    normal: { rounds: 8, time: 9000 },
    hard: { rounds: 10, time: 7000 },
  }[difficulty];
  const rounds = Array.from({ length: config.rounds }, (_, index) =>
    difficulty === 'easy'
      ? buildEasyMathRound(rng, index, config.time)
      : difficulty === 'hard'
        ? buildHardMathRound(rng, index, config.time)
        : { ...buildNormalMathRound(rng, index), timeLimit: config.time },
  );
  return { gameId: 'math', rounds, maxScore: rounds.length * 150 };
}

/* ---------- Colour Clash ---------- */

const FOCUS_KEYS: ColorKey[] = ['red', 'blue', 'green', 'yellow'];
const FOCUS_WORD: Record<ColorKey, string> = { red: 'Red', blue: 'Blue', green: 'Green', yellow: 'Yellow' };

function buildFocusChallenge(rng: Rng, difficulty: Difficulty): FocusChallenge {
  const config = {
    easy: { rounds: 8, time: 4500, congruent: 0.5 },
    normal: { rounds: 12, time: 3600, congruent: 0.28 },
    hard: { rounds: 16, time: 2800, congruent: 0.1 },
  }[difficulty];
  const rounds: FocusRoundData[] = [];
  let previousInk: ColorKey | null = null;
  for (let i = 0; i < config.rounds; i += 1) {
    const ink = pick(
      rng,
      FOCUS_KEYS.filter((key) => key !== previousInk),
    );
    previousInk = ink;
    const match = rng() < config.congruent;
    const word = match ? ink : pick(rng, FOCUS_KEYS.filter((key) => key !== ink));
    rounds.push({ word: FOCUS_WORD[word], ink, timeLimit: config.time });
  }
  return { gameId: 'focus', rounds, maxScore: rounds.length * 120 };
}

/* ---------- Pattern Pulse ---------- */

type SequenceKind = 'add' | 'subtract' | 'multiply' | 'alternate' | 'squares' | 'doublePlusOne' | 'growing' | 'fibonacci';

function buildSequence(kind: SequenceKind, rng: Rng): { sequence: number[]; answer: number; hint: string } {
  switch (kind) {
    case 'add': {
      const start = randInt(rng, 2, 14);
      const step = randInt(rng, 3, 9);
      const sequence = Array.from({ length: 5 }, (_, i) => start + i * step);
      return { sequence, answer: start + 5 * step, hint: `Add ${step} each time.` };
    }
    case 'subtract': {
      const step = randInt(rng, 2, 7);
      const start = step * 6 + randInt(rng, 3, 14);
      const sequence = Array.from({ length: 5 }, (_, i) => start - i * step);
      return { sequence, answer: start - 5 * step, hint: `Subtract ${step} each time.` };
    }
    case 'multiply': {
      const base = pick(rng, [2, 3]);
      const start = base === 2 ? randInt(rng, 2, 5) : randInt(rng, 1, 3);
      const sequence = Array.from({ length: 5 }, (_, i) => start * base ** i);
      return { sequence, answer: start * base ** 5, hint: `Multiply by ${base} each time.` };
    }
    case 'alternate': {
      const start = randInt(rng, 4, 15);
      const add = randInt(rng, 6, 11);
      const sub = randInt(rng, 2, add - 2);
      const sequence = [start];
      for (let i = 0; i < 4; i += 1) {
        sequence.push(sequence[sequence.length - 1] + (i % 2 === 0 ? add : -sub));
      }
      const answer = sequence[4] + add;
      return { sequence, answer, hint: `Add ${add}, subtract ${sub}, and repeat.` };
    }
    case 'squares': {
      const start = randInt(rng, 3, 9);
      const sequence = Array.from({ length: 5 }, (_, i) => (start + i) ** 2);
      return { sequence, answer: (start + 5) ** 2, hint: 'These are square numbers: 1×1, 2×2, 3×3…' };
    }
    case 'doublePlusOne': {
      const start = randInt(rng, 2, 6);
      const sequence = [start];
      for (let i = 0; i < 4; i += 1) sequence.push(sequence[sequence.length - 1] * 2 + 1);
      return { sequence, answer: sequence[4] * 2 + 1, hint: 'Double the number, then add 1.' };
    }
    case 'growing': {
      const start = randInt(rng, 3, 12);
      const sequence = [start];
      for (let i = 0; i < 4; i += 1) sequence.push(sequence[sequence.length - 1] + (i + 1));
      return { sequence, answer: sequence[4] + 5, hint: 'Add 1, then 2, then 3, and so on.' };
    }
    default: {
      const a = randInt(rng, 1, 5);
      const b = randInt(rng, a + 1, a + 6);
      const sequence = [a, b];
      for (let i = 0; i < 3; i += 1) sequence.push(sequence[sequence.length - 1] + sequence[sequence.length - 2]);
      return { sequence, answer: sequence[4] + sequence[3], hint: 'Add the two numbers before it.' };
    }
  }
}

function buildSequenceOptions(rng: Rng, sequence: number[], answer: number): number[] {
  const lastGap = Math.abs(sequence[sequence.length - 1] - sequence[sequence.length - 2]) || 2;
  const candidates = shuffle(rng, [
    answer + lastGap,
    answer - lastGap,
    answer + 1,
    answer - 1,
    answer + 2,
    answer - 2,
    answer + lastGap * 2,
    answer - lastGap * 2,
    answer + lastGap - 1,
    answer + lastGap + 1,
    answer + 5,
    answer - 5,
  ]);
  return uniqueOptions(answer, candidates);
}

function buildSequenceChallenge(rng: Rng, difficulty: Difficulty): SequenceChallenge {
  const config = {
    easy: {
      kinds: ['add', 'add', 'subtract', 'subtract', 'squares', 'growing'] as SequenceKind[],
      time: 22000,
    },
    normal: {
      kinds: ['add', 'subtract', 'multiply', 'alternate', 'squares', 'doublePlusOne', 'growing', 'fibonacci'] as SequenceKind[],
      time: 16000,
    },
    hard: {
      kinds: ['multiply', 'alternate', 'doublePlusOne', 'fibonacci', 'growing', 'squares', 'multiply', 'alternate', 'doublePlusOne', 'fibonacci'] as SequenceKind[],
      time: 14000,
    },
  }[difficulty];
  const order = difficulty === 'normal' ? shuffle(rng, config.kinds) : config.kinds;
  const rounds: SequenceRoundData[] = order.map((kind) => {
    const built = buildSequence(kind, rng);
    return {
      sequence: built.sequence,
      answer: built.answer,
      options: buildSequenceOptions(rng, built.sequence, built.answer),
      hint: built.hint,
      timeLimit: config.time,
    };
  });
  return { gameId: 'sequence', rounds, maxScore: rounds.length * 150 };
}

/* ---------- Reflex Rush ---------- */

function buildReactionChallenge(rng: Rng, difficulty: Difficulty): ReactionChallenge {
  const config = {
    easy: { rounds: 4, min: 1800, max: 4000, time: 3200 },
    normal: { rounds: 5, min: 1400, max: 3600, time: 3000 },
    hard: { rounds: 6, min: 900, max: 2800, time: 2800 },
  }[difficulty];
  const rounds: ReactionRoundData[] = Array.from({ length: config.rounds }, () => ({
    delayMs: randInt(rng, config.min, config.max),
    timeLimit: config.time,
  }));
  return { gameId: 'reaction', rounds, maxScore: config.rounds * 200 };
}

/* ---------- Word Wave ---------- */

const WORD_BANKS: Record<Difficulty, string[]> = {
  easy: [
    'cat', 'tree', 'book', 'moon', 'star', 'fish', 'frog', 'milk', 'rain', 'wind', 'leaf', 'ship',
    'kite', 'bear', 'cake', 'door', 'hand', 'lamp', 'nest', 'ring', 'sand', 'snow', 'song', 'tent',
    'bird', 'boat', 'drum', 'gold',
  ],
  normal: [
    'apple', 'river', 'cloud', 'chair', 'tiger', 'music', 'garden', 'pencil', 'rocket', 'monkey', 'ocean', 'silver',
    'candle', 'forest', 'planet', 'puzzle', 'bridge', 'summer', 'window', 'dragon', 'magnet', 'island', 'travel', 'orange',
  ],
  hard: [
    'harmony', 'journey', 'mystery', 'freedom', 'gravity', 'quantum', 'volcano', 'dolphin', 'library', 'lantern',
    'compass', 'thunder', 'whisper', 'crystal', 'creature', 'festival', 'mountain', 'notebook', 'painting', 'starfish',
    'treasure', 'sandwich', 'backpack', 'daydream', 'calendar', 'umbrella', 'midnight', 'sunlight', 'elephant', 'birthday',
  ],
};

function buildWordsChallenge(rng: Rng, difficulty: Difficulty): WordsChallenge {
  const config = {
    easy: { rounds: 3, words: 4, study: 7000, recall: 22000 },
    normal: { rounds: 4, words: 5, study: 6000, recall: 18000 },
    hard: { rounds: 4, words: 6, study: 5000, recall: 16000 },
  }[difficulty];
  const pool = shuffle(rng, WORD_BANKS[difficulty]);
  const rounds: WordsRoundData[] = Array.from({ length: config.rounds }, (_, index) => ({
    words: pool.slice(index * config.words, (index + 1) * config.words),
    studyMs: config.study,
    recallMs: config.recall,
  }));
  const maxScore = config.rounds * (config.words * 100 + 50);
  return { gameId: 'words', rounds, maxScore };
}

/* ---------- Entry points ---------- */

export function buildChallenge(gameId: GameId, seed: number, difficulty: Difficulty = 'normal'): AnyChallenge {
  const rng = mulberry32(seed);
  switch (gameId) {
    case 'memory':
      return buildMemoryChallenge(rng, difficulty);
    case 'math':
      return buildMathChallenge(rng, difficulty);
    case 'focus':
      return buildFocusChallenge(rng, difficulty);
    case 'sequence':
      return buildSequenceChallenge(rng, difficulty);
    case 'reaction':
      return buildReactionChallenge(rng, difficulty);
    case 'words':
      return buildWordsChallenge(rng, difficulty);
  }
}

export interface DifficultyInfo {
  label: string;
  summary: string;
  specs: string[];
}

export function difficultyInfo(gameId: GameId, difficulty: Difficulty): DifficultyInfo {
  const label = difficulty === 'easy' ? 'Easy' : difficulty === 'hard' ? 'Hard' : 'Normal';
  const tag: Record<Difficulty, string> = {
    easy: 'A gentle start with more time.',
    normal: 'The standard challenge.',
    hard: 'Fewer breaks and tougher questions.',
  };
  let specs: string[] = [];
  if (gameId === 'memory') {
    const lengths = { easy: [3, 3, 4, 4], normal: [3, 4, 4, 5, 6], hard: [4, 4, 5, 5, 6, 6] }[difficulty];
    specs = [`${lengths.length} rounds`, `Patterns of ${Math.min(...lengths)} to ${Math.max(...lengths)} tiles`, difficulty === 'easy' ? 'Longer look time' : difficulty === 'hard' ? 'Shorter look time' : 'Steady look time'];
  } else if (gameId === 'math') {
    const cfg = { easy: { rounds: 6, time: 11 }, normal: { rounds: 8, time: 9 }, hard: { rounds: 10, time: 7 } }[difficulty];
    specs = [`${cfg.rounds} problems`, `${cfg.time} seconds per problem`, difficulty === 'easy' ? 'Small numbers' : difficulty === 'normal' ? 'Mixed operations' : 'Big numbers and two steps'];
  } else if (gameId === 'focus') {
    const cfg = { easy: { rounds: 8, time: '4.5' }, normal: { rounds: 12, time: '3.6' }, hard: { rounds: 16, time: '2.8' } }[difficulty];
    specs = [`${cfg.rounds} prompts`, `${cfg.time} seconds each`, difficulty === 'easy' ? 'Most words match their ink' : difficulty === 'normal' ? 'Some words trick you' : 'Almost every word tricks you'];
  } else if (gameId === 'sequence') {
    const cfg = { easy: { rounds: 6, time: 22 }, normal: { rounds: 8, time: 16 }, hard: { rounds: 10, time: 14 } }[difficulty];
    specs = [`${cfg.rounds} patterns`, `${cfg.time} seconds each`, difficulty === 'easy' ? 'Simple add and subtract rules' : difficulty === 'normal' ? 'Mixed rules' : 'Tougher rules and less time'];
  } else if (gameId === 'reaction') {
    const cfg = { easy: { rounds: 4, wait: '1.8–4', time: '3.2' }, normal: { rounds: 5, wait: '1.4–3.6', time: '3.0' }, hard: { rounds: 6, wait: '0.9–2.8', time: '2.8' } }[difficulty];
    specs = [`${cfg.rounds} rounds`, `Waits of ${cfg.wait} seconds`, `${cfg.time} seconds to tap after green`];
  } else {
    const cfg = { easy: { rounds: 3, words: 4, study: 7, recall: 22 }, normal: { rounds: 4, words: 5, study: 6, recall: 18 }, hard: { rounds: 4, words: 6, study: 5, recall: 16 } }[difficulty];
    specs = [`${cfg.rounds} rounds of ${cfg.words} words`, `${cfg.study} seconds to study`, `${cfg.recall} seconds to type`];
  }
  return { label, summary: difficulty === 'hard' ? `${tag[difficulty]} Hard mode adds +20 XP.` : tag[difficulty], specs };
}

export function roundCount(challenge: AnyChallenge): number {
  return challenge.rounds.length;
}

/** One fixed game per day, so every player gets the same daily challenge. */
export function dailyGameId(dateKey: string): GameId {
  return GAME_IDS[hashString(`brainbrigade:daily-pick:${dateKey}`) % GAME_IDS.length];
}

/** XP comes from how well you did, plus a bonus for a perfect session. */
export function xpForResult(score: number, maxScore: number, accuracy: number): { baseXp: number; perfectBonus: number } {
  const ratio = maxScore > 0 ? Math.min(1, Math.max(0, score / maxScore)) : 0;
  const baseXp = 20 + Math.round(80 * ratio);
  const perfectBonus = accuracy === 1 ? 15 : 0;
  return { baseXp, perfectBonus };
}
