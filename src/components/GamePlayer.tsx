import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { ArrowLeft, Check, Lightbulb, Target, Users, X } from 'lucide-react';
import type {
  ChallengeTarget,
  ColorKey,
  Difficulty,
  FocusChallenge,
  GameId,
  GameResult,
  MathChallenge,
  MathRoundData,
  MemoryChallenge,
  ReactionChallenge,
  SequenceChallenge,
  SequenceRoundData,
  WordsChallenge,
} from '../types';
import { DIFFICULTY_LABELS, GAME_BY_ID } from '../data/games';
import { buildChallenge } from '../lib/gameEngine';

type Scope = 'solo' | 'team' | 'daily' | 'challenge';

interface GamePlayerProps {
  gameId: GameId;
  difficulty: Difficulty;
  seed: number;
  mode: 'solo' | 'team';
  isDaily?: boolean;
  teamName?: string;
  challengeTarget?: ChallengeTarget;
  onComplete: (result: GameResult) => void;
  onExit?: () => void;
}

const INSTRUCTIONS: Record<GameId, string> = {
  memory: 'Watch the tiles light up. Then tap the same tiles to rebuild the pattern.',
  math: 'Tap the right answer. Faster answers score more.',
  focus: 'Tap the colour of the ink. Do not read the word.',
  sequence: 'Find the rule in each pattern and choose the next number.',
  reaction: 'Wait for the pad to turn green. Then tap it as fast as you can.',
  words: 'Memorize the words. Then type every word you remember before time runs out.',
};

export function GamePlayer({
  gameId,
  difficulty,
  seed,
  mode,
  isDaily = false,
  teamName,
  challengeTarget,
  onComplete,
  onExit,
}: GamePlayerProps) {
  const meta = GAME_BY_ID[gameId];
  const challenge = useMemo(() => buildChallenge(gameId, seed, difficulty), [gameId, seed, difficulty]);
  const startedAtRef = useRef(Date.now());
  const scope: Scope = challengeTarget ? 'challenge' : isDaily && mode === 'solo' ? 'daily' : mode;

  const finish = (score: number, correct: number, total: number) => {
    onComplete({
      gameId,
      score,
      maxScore: challenge.maxScore,
      correct,
      total,
      durationMs: Date.now() - startedAtRef.current,
      difficulty,
    });
  };

  const style = {
    '--game-accent': meta.accent,
    '--game-soft': meta.accentSoft,
    '--game-ink': meta.ink,
  } as CSSProperties;

  return (
    <div className={`game-screen theme-${gameId}`} style={style}>
      <header className="game-top">
        {mode === 'solo' ? (
          <button type="button" className="game-quit" onClick={onExit}>
            <ArrowLeft size={18} /> Quit
          </button>
        ) : (
          <span className="team-mode-chip">
            <Users size={16} /> {teamName ?? 'Squad round'}
          </span>
        )}
        <span className="game-top-title">
          {meta.skill} <span aria-hidden="true">·</span>{' '}
          {scope === 'daily' ? 'Daily challenge' : scope === 'team' ? 'Live round' : scope === 'challenge' ? 'Challenge' : 'Solo'}
        </span>
        <span className="game-top-spacer" aria-hidden="true" />
      </header>

      {challengeTarget && (
        <div className="challenge-banner" role="status">
          <span className="challenge-banner-label">
            <Target size={16} />
            {challengeTarget.daily ? 'Daily challenge from' : 'Challenge from'} <strong>{challengeTarget.senderName}</strong>
          </span>
          <span className="challenge-banner-goal">
            Beat <strong>{challengeTarget.targetScore.toLocaleString()} pts</strong>
          </span>
        </div>
      )}

      <main className="game-main">
        {challenge.gameId === 'memory' && (
          <MemoryGame challenge={challenge} meta={meta} scope={scope} difficulty={difficulty} instruction={INSTRUCTIONS.memory} finish={finish} />
        )}
        {challenge.gameId === 'math' && (
          <MathGame challenge={challenge} meta={meta} scope={scope} difficulty={difficulty} instruction={INSTRUCTIONS.math} finish={finish} />
        )}
        {challenge.gameId === 'focus' && (
          <FocusGame challenge={challenge} meta={meta} scope={scope} difficulty={difficulty} instruction={INSTRUCTIONS.focus} finish={finish} />
        )}
        {challenge.gameId === 'sequence' && (
          <SequenceGame challenge={challenge} meta={meta} scope={scope} difficulty={difficulty} instruction={INSTRUCTIONS.sequence} finish={finish} />
        )}
        {challenge.gameId === 'reaction' && (
          <ReactionGame challenge={challenge} meta={meta} scope={scope} difficulty={difficulty} instruction={INSTRUCTIONS.reaction} finish={finish} />
        )}
        {challenge.gameId === 'words' && (
          <WordsGame challenge={challenge} meta={meta} scope={scope} difficulty={difficulty} instruction={INSTRUCTIONS.words} finish={finish} />
        )}
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared stage pieces                                                 */
/* ------------------------------------------------------------------ */

interface StageProps {
  meta: (typeof GAME_BY_ID)[GameId];
  scope: Scope;
  difficulty: Difficulty;
  instruction: string;
  roundIndex: number;
  total: number;
  score: number;
}

function StageHeader({
  meta,
  scope,
  difficulty,
  instruction,
  roundIndex,
  total,
  score,
  timeLeft,
  timeLimit,
  timerActive,
}: StageProps & { timeLeft?: number; timeLimit?: number; timerActive?: boolean }) {
  const showTimer = typeof timeLimit === 'number' && timeLimit > 0;
  const pct = showTimer && typeof timeLeft === 'number' ? Math.max(0, Math.min(100, (timeLeft / timeLimit) * 100)) : 100;
  const low = showTimer && typeof timeLeft === 'number' && timeLeft <= 2200;
  return (
    <div className="stage-head">
      <div className="stage-head-row">
        <div className="stage-title">
          <span className="eyebrow">
            {meta.skill} · {scope === 'daily' ? 'Daily challenge · Normal' : scope === 'team' ? `Squad round · ${DIFFICULTY_LABELS[difficulty]}` : scope === 'challenge' ? `Challenge · ${DIFFICULTY_LABELS[difficulty]}` : `${DIFFICULTY_LABELS[difficulty]} session`}
          </span>
          <h1>{meta.name}</h1>
          <p>{instruction}</p>
        </div>
        <div className="score-pill" aria-live="polite">
          <span>Score</span>
          <strong>{score.toLocaleString()}</strong>
        </div>
      </div>
      <div className="stage-meta-row">
        <span className="stage-round-label">
          Round {roundIndex + 1} of {total}
        </span>
        <div className="progress-dots" aria-hidden="true">
          {Array.from({ length: total }, (_, index) => (
            <span
              key={index}
              className={`progress-dot ${index < roundIndex ? 'is-done' : ''} ${index === roundIndex ? 'is-current' : ''}`}
            />
          ))}
        </div>
      </div>
      {showTimer && (
        <div className={`timer-track ${low && timerActive ? 'is-low' : ''}`} aria-hidden="true">
          <div className="timer-fill" style={{ width: `${timerActive ? pct : 0}%` }} />
        </div>
      )}
    </div>
  );
}

function FeedbackLine({
  visible,
  isCorrect,
  timedOut,
  gained,
  correctLabel,
  hint,
}: {
  visible: boolean;
  isCorrect: boolean;
  timedOut: boolean;
  gained: number;
  correctLabel: string;
  hint?: string;
}) {
  return (
    <div className="game-feedback" aria-live="polite">
      {visible ? (
        isCorrect ? (
          <span className="feedback-pill feedback-good">
            <Check size={16} strokeWidth={3} /> Correct{gained > 0 ? ` · +${gained} pts` : ''}
          </span>
        ) : (
          <span className="feedback-pill feedback-bad">
            <X size={16} strokeWidth={3} /> {timedOut ? 'Time is up!' : 'Not quite.'} Answer: {correctLabel}
          </span>
        )
      ) : (
        <span className="feedback-hint">{hint ?? 'Take your time and trust your first instinct.'}</span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Memory Grid                                                         */
/* ------------------------------------------------------------------ */

function MemoryGame({
  challenge,
  meta,
  scope,
  difficulty,
  instruction,
  finish,
}: {
  challenge: MemoryChallenge;
  meta: (typeof GAME_BY_ID)[GameId];
  scope: Scope;
  difficulty: Difficulty;
  instruction: string;
  finish: (score: number, correct: number, total: number) => void;
}) {
  const rounds = challenge.rounds;
  const total = rounds.length;
  const [roundIndex, setRoundIndex] = useState(0);
  const round = rounds[roundIndex];
  const [phase, setPhase] = useState<'show' | 'input' | 'feedback'>('show');
  const [selected, setSelected] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<{ perfect: boolean; hits: number; gained: number } | null>(null);

  const scoreRef = useRef(0);
  const correctRef = useRef(0);
  const lockedRef = useRef(false);
  const finishedRef = useRef(false);
  const advanceRef = useRef<number | null>(null);

  useEffect(() => {
    setSelected([]);
    setFeedback(null);
    setPhase('show');
    lockedRef.current = false;
    const timer = window.setTimeout(() => {
      setPhase('input');
    }, round.showMs);
    return () => window.clearTimeout(timer);
  }, [roundIndex, round.showMs]);

  useEffect(
    () => () => {
      if (advanceRef.current) window.clearTimeout(advanceRef.current);
    },
    [],
  );

  const chooseTile = (index: number) => {
    if (phase !== 'input' || lockedRef.current || selected.includes(index)) return;
    const next = [...selected, index];
    setSelected(next);
    if (next.length < round.pattern.length) return;

    lockedRef.current = true;
    const hits = next.filter((tile) => round.pattern.includes(tile)).length;
    const misses = round.pattern.length - hits;
    const perfect = misses === 0;
    const gained = Math.max(0, hits * 100 - misses * 40 + (perfect ? 60 : 0));

    scoreRef.current += gained;
    setScore(scoreRef.current);
    if (perfect) correctRef.current += 1;
    setFeedback({ perfect, hits, gained });
    setPhase('feedback');

    advanceRef.current = window.setTimeout(() => {
      if (roundIndex === total - 1) {
        if (!finishedRef.current) {
          finishedRef.current = true;
          finish(scoreRef.current, correctRef.current, total);
        }
      } else {
        setRoundIndex((current) => current + 1);
      }
    }, 1250);
  };

  const tiles = Array.from({ length: 16 }, (_, index) => index);
  const length = round.pattern.length;

  return (
    <div className="game-stage">
      <StageHeader meta={meta} scope={scope} difficulty={difficulty} instruction={instruction} roundIndex={roundIndex} total={total} score={score} />
      <div className={`memory-prompt memory-${phase}`} aria-live="polite">
        {phase === 'show' && (
          <>
            <span className="prompt-dot" /> Memorize the pattern
            <div className="watch-track">
              <div className="watch-fill" style={{ animationDuration: `${round.showMs}ms` }} />
            </div>
          </>
        )}
        {phase === 'input' && (
          <>
            <strong>{selected.length}</strong> of {length} tiles picked
            <span className="prompt-sub">Tap the tiles you remember.</span>
          </>
        )}
        {phase === 'feedback' && feedback && (
          <>
            {feedback.perfect ? 'Perfect recall!' : `You found ${feedback.hits} of ${length}.`}
            <span className="prompt-sub">{feedback.gained > 0 ? `+${feedback.gained} pts` : 'No points this time.'}</span>
          </>
        )}
      </div>
      <div className={`memory-board phase-${phase}`}>
        {tiles.map((index) => {
          const inPattern = round.pattern.includes(index);
          const isPicked = selected.includes(index);
          let state = '';
          if (phase === 'show' && inPattern) state = 'is-lit';
          if (phase === 'input' && isPicked) state = 'is-picked';
          if (phase === 'feedback') {
            if (inPattern && isPicked) state = 'is-correct';
            else if (inPattern && !isPicked) state = 'is-missed';
            else if (!inPattern && isPicked) state = 'is-wrong';
          }
          return (
            <button
              key={index}
              type="button"
              className={`memory-tile ${state}`}
              disabled={phase !== 'input'}
              aria-label={`Tile ${index + 1}${isPicked ? ', picked' : ''}`}
              onClick={() => chooseTile(index)}
            >
              {state === 'is-correct' && <Check size={30} strokeWidth={3} />}
              {state === 'is-wrong' && <X size={30} strokeWidth={3} />}
              {state === 'is-missed' && <span className="tile-miss-dot" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Timed-round hook for Number Crunch, Colour Clash and Pattern Pulse  */
/* ------------------------------------------------------------------ */

interface TimedFeedback<A> {
  choice: A | null;
  isCorrect: boolean;
  gained: number;
  correctAnswer: A;
  explanation?: string;
}

function useTimedGame<R extends { timeLimit: number }, A>({
  rounds,
  finish,
  feedbackMs,
  evaluate,
}: {
  rounds: R[];
  finish: (score: number, correct: number, total: number) => void;
  feedbackMs: number;
  evaluate: (round: R, choice: A | null, remainingMs: number) => { isCorrect: boolean; gained: number; correctAnswer: A; explanation?: string };
}) {
  const total = rounds.length;
  const [roundIndex, setRoundIndex] = useState(0);
  const [phase, setPhase] = useState<'ask' | 'feedback'>('ask');
  const [timeLeft, setTimeLeft] = useState(rounds[0].timeLimit);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<TimedFeedback<A> | null>(null);

  const round = rounds[roundIndex];
  const scoreRef = useRef(0);
  const correctRef = useRef(0);
  const lockedRef = useRef(false);
  const finishedRef = useRef(false);
  const deadlineRef = useRef(0);
  const advanceRef = useRef<number | null>(null);
  const answerRef = useRef<(choice: A | null) => void>(() => undefined);
  const evaluateRef = useRef(evaluate);
  evaluateRef.current = evaluate;

  answerRef.current = (choice: A | null) => {
    if (lockedRef.current || finishedRef.current) return;
    lockedRef.current = true;
    const remainingMs = deadlineRef.current > 0 ? Math.max(0, deadlineRef.current - performance.now()) : round.timeLimit;
    const outcome = evaluateRef.current(round, choice, remainingMs);
    scoreRef.current += outcome.gained;
    if (outcome.isCorrect) correctRef.current += 1;
    setScore(scoreRef.current);
    setFeedback({ choice, ...outcome });
    setPhase('feedback');

    advanceRef.current = window.setTimeout(() => {
      if (roundIndex >= total - 1) {
        if (!finishedRef.current) {
          finishedRef.current = true;
          finish(scoreRef.current, correctRef.current, total);
        }
      } else {
        lockedRef.current = false;
        setFeedback(null);
        setPhase('ask');
        setRoundIndex((current) => current + 1);
      }
    }, feedbackMs);
  };

  useEffect(() => {
    if (phase !== 'ask') return;
    const limit = rounds[roundIndex].timeLimit;
    const start = performance.now();
    deadlineRef.current = start + limit;
    setTimeLeft(limit);
    const timer = window.setInterval(() => {
      const left = deadlineRef.current - performance.now();
      if (left <= 0) {
        window.clearInterval(timer);
        setTimeLeft(0);
        answerRef.current(null);
      } else {
        setTimeLeft(left);
      }
    }, 50);
    return () => window.clearInterval(timer);
  }, [phase, roundIndex, rounds]);

  useEffect(
    () => () => {
      if (advanceRef.current) window.clearTimeout(advanceRef.current);
    },
    [],
  );

  return {
    round,
    roundIndex,
    total,
    phase,
    timeLeft,
    score,
    feedback,
    answer: (choice: A | null) => answerRef.current(choice),
  };
}

function useTimeLimitOf(round: { timeLimit: number }): number {
  return round.timeLimit;
}

/* ------------------------------------------------------------------ */
/* Number Crunch                                                       */
/* ------------------------------------------------------------------ */

function MathGame({
  challenge,
  meta,
  scope,
  difficulty,
  instruction,
  finish,
}: {
  challenge: MathChallenge;
  meta: (typeof GAME_BY_ID)[GameId];
  scope: Scope;
  difficulty: Difficulty;
  instruction: string;
  finish: (score: number, correct: number, total: number) => void;
}) {
  const game = useTimedGame<MathRoundData, number>({
    rounds: challenge.rounds,
    feedbackMs: 900,
    finish,
    evaluate: (round, choice, remaining) => {
      const isCorrect = choice === round.answer;
      const gained = isCorrect ? 100 + Math.round(50 * Math.min(1, remaining / round.timeLimit)) : 0;
      return { isCorrect, gained, correctAnswer: round.answer };
    },
  });
  const limit = useTimeLimitOf(game.round);
  const active = game.phase === 'ask';

  return (
    <div className="game-stage">
      <StageHeader
        meta={meta}
        scope={scope}
        difficulty={difficulty}
        instruction={instruction}
        roundIndex={game.roundIndex}
        total={game.total}
        score={game.score}
        timeLeft={game.timeLeft}
        timeLimit={limit}
        timerActive={active}
      />
      <div className="question-card math-card">
        <div className={`math-prompt ${game.phase === 'feedback' && !game.feedback?.isCorrect ? 'is-shake' : ''}`}>
          {game.round.prompt} <span>=</span> <em>?</em>
        </div>
        <div className="answer-grid math-grid">
          {game.round.options.map((option) => {
            let state = '';
            if (game.phase === 'feedback' && game.feedback) {
              if (option === game.feedback.correctAnswer) state = 'is-correct';
              else if (game.feedback.choice === option) state = 'is-wrong';
            }
            return (
              <button
                key={option}
                type="button"
                className={`answer-option math-option ${state}`}
                disabled={!active}
                onClick={() => game.answer(option)}
              >
                {option}
                {state === 'is-correct' && <Check size={22} strokeWidth={3} />}
                {state === 'is-wrong' && <X size={22} strokeWidth={3} />}
              </button>
            );
          })}
        </div>
      </div>
      <FeedbackLine
        visible={game.phase === 'feedback' && Boolean(game.feedback)}
        isCorrect={Boolean(game.feedback?.isCorrect)}
        timedOut={game.feedback?.choice === null}
        gained={game.feedback?.gained ?? 0}
        correctLabel={String(game.round.answer)}
        hint="Tap an answer, or press 1–4 on your keyboard."
      />
      <KeyboardAnswers
        enabled={active}
        count={game.round.options.length}
        onPick={(index) => game.answer(game.round.options[index])}
      />
    </div>
  );
}

function KeyboardAnswers({ enabled, count, onPick }: { enabled: boolean; count: number; onPick: (index: number) => void }) {
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  useEffect(() => {
    if (!enabled) return;
    const handler = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const value = Number(event.key);
      if (value >= 1 && value <= count) {
        event.preventDefault();
        pickRef.current(value - 1);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [enabled, count]);
  return null;
}

/* ------------------------------------------------------------------ */
/* Colour Clash                                                        */
/* ------------------------------------------------------------------ */

const FOCUS_COLORS: Record<ColorKey, { label: string; hex: string }> = {
  red: { label: 'Red', hex: '#E5484D' },
  blue: { label: 'Blue', hex: '#2F6FED' },
  green: { label: 'Green', hex: '#1C9A6C' },
  yellow: { label: 'Yellow', hex: '#E8A400' },
};
const FOCUS_ORDER: ColorKey[] = ['red', 'blue', 'green', 'yellow'];

function FocusGame({
  challenge,
  meta,
  scope,
  difficulty,
  instruction,
  finish,
}: {
  challenge: FocusChallenge;
  meta: (typeof GAME_BY_ID)[GameId];
  scope: Scope;
  difficulty: Difficulty;
  instruction: string;
  finish: (score: number, correct: number, total: number) => void;
}) {
  const game = useTimedGame<FocusChallenge['rounds'][number], ColorKey>({
    rounds: challenge.rounds,
    feedbackMs: 950,
    finish,
    evaluate: (round, choice, remaining) => {
      const isCorrect = choice === round.ink;
      const gained = isCorrect ? 80 + Math.round(40 * Math.min(1, remaining / round.timeLimit)) : 0;
      return { isCorrect, gained, correctAnswer: round.ink };
    },
  });
  const limit = useTimeLimitOf(game.round);
  const active = game.phase === 'ask';

  return (
    <div className="game-stage">
      <StageHeader
        meta={meta}
        scope={scope}
        difficulty={difficulty}
        instruction={instruction}
        roundIndex={game.roundIndex}
        total={game.total}
        score={game.score}
        timeLeft={game.timeLeft}
        timeLimit={limit}
        timerActive={active}
      />
      <div className="question-card focus-card">
        <p className="focus-question">What colour is the ink?</p>
        <div className="focus-word" style={{ color: FOCUS_COLORS[game.round.ink].hex }}>
          {game.round.word.toUpperCase()}
        </div>
        <p className="focus-reminder">Ignore the word. Tap the ink colour below.</p>
      </div>
      <div className="answer-grid focus-grid">
        {FOCUS_ORDER.map((key, index) => {
          let state = '';
          if (game.phase === 'feedback' && game.feedback) {
            if (key === game.feedback.correctAnswer) state = 'is-correct';
            else if (game.feedback.choice === key) state = 'is-wrong';
          }
          return (
            <button
              key={key}
              type="button"
              className={`answer-option color-option ${state}`}
              disabled={!active}
              onClick={() => game.answer(key)}
            >
              <span className="color-swatch" style={{ background: FOCUS_COLORS[key].hex }} />
              <span>{FOCUS_COLORS[key].label}</span>
              {state === 'is-correct' && <Check size={20} strokeWidth={3} />}
              {state === 'is-wrong' && <X size={20} strokeWidth={3} />}
              <kbd>{index + 1}</kbd>
            </button>
          );
        })}
      </div>
      <FeedbackLine
        visible={game.phase === 'feedback' && Boolean(game.feedback)}
        isCorrect={Boolean(game.feedback?.isCorrect)}
        timedOut={game.feedback?.choice === null}
        gained={game.feedback?.gained ?? 0}
        correctLabel={FOCUS_COLORS[game.round.ink].label}
        hint="Keys 1–4 work here too. Go with your eyes, not the word."
      />
      <KeyboardAnswers enabled={active} count={4} onPick={(index) => game.answer(FOCUS_ORDER[index])} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pattern Pulse                                                       */
/* ------------------------------------------------------------------ */

function SequenceGame({
  challenge,
  meta,
  scope,
  difficulty,
  instruction,
  finish,
}: {
  challenge: SequenceChallenge;
  meta: (typeof GAME_BY_ID)[GameId];
  scope: Scope;
  difficulty: Difficulty;
  instruction: string;
  finish: (score: number, correct: number, total: number) => void;
}) {
  const game = useTimedGame<SequenceRoundData, number>({
    rounds: challenge.rounds,
    feedbackMs: 1100,
    finish,
    evaluate: (round, choice, remaining) => {
      const isCorrect = choice === round.answer;
      const gained = isCorrect ? 100 + Math.round(50 * Math.min(1, remaining / round.timeLimit)) : 0;
      return { isCorrect, gained, correctAnswer: round.answer };
    },
  });
  const limit = useTimeLimitOf(game.round);
  const active = game.phase === 'ask';
  const showingFeedback = game.phase === 'feedback' && Boolean(game.feedback);

  return (
    <div className="game-stage">
      <StageHeader
        meta={meta}
        scope={scope}
        difficulty={difficulty}
        instruction={instruction}
        roundIndex={game.roundIndex}
        total={game.total}
        score={game.score}
        timeLeft={game.timeLeft}
        timeLimit={limit}
        timerActive={active}
      />
      <div className="question-card sequence-card">
        <p className="sequence-question">What comes next?</p>
        <div className="sequence-row">
          {game.round.sequence.map((value, index) => (
            <span key={`${index}-${value}`} className="sequence-chip">
              {value}
            </span>
          ))}
          <span className="sequence-chip sequence-q">?</span>
        </div>
        <div className="answer-grid sequence-grid">
          {game.round.options.map((option) => {
            let state = '';
            if (showingFeedback && game.feedback) {
              if (option === game.feedback.correctAnswer) state = 'is-correct';
              else if (game.feedback.choice === option) state = 'is-wrong';
            }
            return (
              <button
                key={option}
                type="button"
                className={`answer-option sequence-option ${state}`}
                disabled={!active}
                onClick={() => game.answer(option)}
              >
                {option}
                {state === 'is-correct' && <Check size={20} strokeWidth={3} />}
                {state === 'is-wrong' && <X size={20} strokeWidth={3} />}
              </button>
            );
          })}
        </div>
        {showingFeedback ? (
          <div className="rule-note">
            <Lightbulb size={17} /> <span>The rule: {game.round.hint}</span>
          </div>
        ) : null}
      </div>
      <FeedbackLine
        visible={showingFeedback}
        isCorrect={Boolean(game.feedback?.isCorrect)}
        timedOut={game.feedback?.choice === null}
        gained={game.feedback?.gained ?? 0}
        correctLabel={String(game.round.answer)}
        hint="Look for a rule that works for every number in the row."
      />
      <KeyboardAnswers enabled={active} count={game.round.options.length} onPick={(index) => game.answer(game.round.options[index])} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Reflex Rush                                                         */
/* ------------------------------------------------------------------ */

function ReactionGame({
  challenge,
  meta,
  scope,
  difficulty,
  instruction,
  finish,
}: {
  challenge: ReactionChallenge;
  meta: (typeof GAME_BY_ID)[GameId];
  scope: Scope;
  difficulty: Difficulty;
  instruction: string;
  finish: (score: number, correct: number, total: number) => void;
}) {
  const rounds = challenge.rounds;
  const total = rounds.length;
  const [roundIndex, setRoundIndex] = useState(0);
  const [phase, setPhase] = useState<'wait' | 'go' | 'feedback'>('wait');
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<{ tone: 'hit' | 'early' | 'miss'; ms: number | null; gained: number } | null>(null);
  const scoreRef = useRef(0);
  const correctRef = useRef(0);
  const lockedRef = useRef(false);
  const finishedRef = useRef(false);
  const phaseRef = useRef<'wait' | 'go' | 'feedback'>('wait');
  const goAtRef = useRef(0);
  const missTimerRef = useRef<number | null>(null);
  const advanceRef = useRef<number | null>(null);

  function resolveTap(valid: boolean, ms = 0) {
    if (lockedRef.current || finishedRef.current) return;
    lockedRef.current = true;
    if (missTimerRef.current) {
      window.clearTimeout(missTimerRef.current);
      missTimerRef.current = null;
    }
    let outcome: { tone: 'hit' | 'early' | 'miss'; ms: number | null; gained: number };
    if (!valid) {
      outcome = phaseRef.current === 'go' ? { tone: 'miss', ms: null, gained: 0 } : { tone: 'early', ms: null, gained: 0 };
    } else {
      const gained = Math.max(0, Math.min(200, Math.round(((1500 - ms) / 1500) * 200)));
      scoreRef.current += gained;
      correctRef.current += 1;
      setScore(scoreRef.current);
      outcome = { tone: 'hit', ms, gained };
    }
    phaseRef.current = 'feedback';
    setResult(outcome);
    setPhase('feedback');
    advanceRef.current = window.setTimeout(() => {
      if (roundIndex >= total - 1) {
        if (!finishedRef.current) {
          finishedRef.current = true;
          finish(scoreRef.current, correctRef.current, total);
        }
      } else {
        setRoundIndex((current) => current + 1);
      }
    }, 1200);
  }

  useEffect(() => {
    phaseRef.current = 'wait';
    setPhase('wait');
    setResult(null);
    lockedRef.current = false;
    const activeRound = rounds[roundIndex];
    const waitTimer = window.setTimeout(() => {
      phaseRef.current = 'go';
      setPhase('go');
      goAtRef.current = performance.now();
      missTimerRef.current = window.setTimeout(() => resolveTap(false), activeRound.timeLimit);
    }, activeRound.delayMs);
    return () => {
      window.clearTimeout(waitTimer);
      if (missTimerRef.current) window.clearTimeout(missTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundIndex, rounds]);

  useEffect(
    () => () => {
      if (missTimerRef.current) window.clearTimeout(missTimerRef.current);
      if (advanceRef.current) window.clearTimeout(advanceRef.current);
    },
    [],
  );

  const tap = () => {
    if (lockedRef.current || finishedRef.current) return;
    if (phaseRef.current === 'wait') {
      resolveTap(false);
      return;
    }
    if (phaseRef.current !== 'go') return;
    const ms = Math.max(0, Math.round(performance.now() - goAtRef.current));
    resolveTap(true, ms);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.code !== 'Space' && event.key !== ' ' && event.key !== 'Enter') return;
      event.preventDefault();
      tap();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="game-stage">
      <StageHeader
        meta={meta}
        scope={scope}
        difficulty={difficulty}
        instruction={instruction}
        roundIndex={roundIndex}
        total={total}
        score={score}
      />
      <div className="reaction-stage">
        <button
          type="button"
          className={`reaction-pad phase-${phase} ${result ? `is-${result.tone}` : ''}`}
          onClick={tap}
          disabled={phase === 'feedback'}
          aria-label="Reaction pad"
        >
          {phase === 'wait' && (
            <>
              <span className="reaction-ring" aria-hidden="true" />
              <strong>Wait for green…</strong>
              <small>Do not tap yet</small>
            </>
          )}
          {phase === 'go' && (
            <>
              <strong>TAP NOW!</strong>
              <small>Tap the pad or press Space</small>
            </>
          )}
          {phase === 'feedback' && result && (
            result.tone === 'hit' ? (
              <>
                <span className="reaction-result">{result.ms} ms</span>
                <strong>+{result.gained} pts</strong>
              </>
            ) : (
              <>
                <strong>{result.tone === 'early' ? 'Too soon!' : 'Too slow!'}</strong>
                <small>{result.tone === 'early' ? 'Wait for green. Score 0.' : 'Time is up. Score 0.'}</small>
              </>
            )
          )}
        </button>
      </div>
      <div className="game-feedback" aria-live="polite">
        {phase === 'feedback' && result ? (
          result.tone === 'hit' ? (
            <span className="feedback-pill feedback-good">
              <Check size={16} strokeWidth={3} /> Nice reflexes!
            </span>
          ) : (
            <span className="feedback-pill feedback-bad">
              <X size={16} strokeWidth={3} /> {result.tone === 'early' ? 'Early tap' : 'Missed the green'}
            </span>
          )
        ) : (
          <span className="feedback-hint">
            {phase === 'wait' ? 'Breathe. Wait for the green.' : 'Go! Tap as fast as you can.'}
          </span>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Word Wave                                                           */
/* ------------------------------------------------------------------ */

function WordsGame({
  challenge,
  meta,
  scope,
  difficulty,
  instruction,
  finish,
}: {
  challenge: WordsChallenge;
  meta: (typeof GAME_BY_ID)[GameId];
  scope: Scope;
  difficulty: Difficulty;
  instruction: string;
  finish: (score: number, correct: number, total: number) => void;
}) {
  const rounds = challenge.rounds;
  const total = rounds.length;
  const totalWords = rounds.reduce((sum, roundData) => sum + roundData.words.length, 0);
  const [roundIndex, setRoundIndex] = useState(0);
  const round = rounds[roundIndex];
  const [phase, setPhase] = useState<'study' | 'recall' | 'done'>('study');
  const [found, setFound] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [note, setNote] = useState<{ tone: 'good' | 'bad' | 'info'; text: string } | null>(null);
  const [score, setScore] = useState(0);
  const [recallLeft, setRecallLeft] = useState(round.recallMs);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scoreRef = useRef(0);
  const correctRef = useRef(0);
  const foundRef = useRef<string[]>([]);
  const lockedRef = useRef(false);
  const finishedRef = useRef(false);
  const recallDeadlineRef = useRef(0);
  const advanceRef = useRef<number | null>(null);

  function endRound(timedOut: boolean) {
    if (lockedRef.current || finishedRef.current) return;
    lockedRef.current = true;
    const activeRound = rounds[roundIndex];
    let bonus = 0;
    if (!timedOut && foundRef.current.length >= activeRound.words.length) {
      const remaining = Math.max(0, recallDeadlineRef.current - performance.now());
      bonus = Math.round(50 * Math.min(1, remaining / activeRound.recallMs));
    }
    if (bonus > 0) {
      scoreRef.current += bonus;
      setScore(scoreRef.current);
    }
    setPhase('done');
    setNote(
      timedOut
        ? { tone: 'info', text: `Time is up! You found ${foundRef.current.length} of ${activeRound.words.length} words.` }
        : { tone: 'good', text: `All ${activeRound.words.length} words found! +${bonus} bonus pts` },
    );
    advanceRef.current = window.setTimeout(() => {
      if (roundIndex >= total - 1) {
        if (!finishedRef.current) {
          finishedRef.current = true;
          finish(scoreRef.current, correctRef.current, totalWords);
        }
      } else {
        setRoundIndex((current) => current + 1);
      }
    }, 1450);
  }

  useEffect(() => {
    setFound([]);
    foundRef.current = [];
    setInput('');
    setNote(null);
    setPhase('study');
    setRecallLeft(rounds[roundIndex].recallMs);
    lockedRef.current = false;
    const timer = window.setTimeout(() => setPhase('recall'), rounds[roundIndex].studyMs);
    return () => window.clearTimeout(timer);
  }, [roundIndex, rounds]);

  useEffect(() => {
    if (phase !== 'recall') return;
    const activeRound = rounds[roundIndex];
    const deadline = performance.now() + activeRound.recallMs;
    recallDeadlineRef.current = deadline;
    setRecallLeft(activeRound.recallMs);
    const timer = window.setInterval(() => {
      const left = deadline - performance.now();
      if (left <= 0) {
        window.clearInterval(timer);
        setRecallLeft(0);
        endRound(true);
      } else {
        setRecallLeft(left);
      }
    }, 50);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, roundIndex, rounds]);

  useEffect(() => {
    if (phase === 'recall') inputRef.current?.focus();
  }, [phase]);

  useEffect(
    () => () => {
      if (advanceRef.current) window.clearTimeout(advanceRef.current);
    },
    [],
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (phase !== 'recall' || lockedRef.current) return;
    const guess = input.trim().toLowerCase().replace(/[^a-z]/g, '');
    if (!guess) return;
    if (foundRef.current.includes(guess)) {
      setNote({ tone: 'info', text: `You already found “${guess}”.` });
      setInput('');
      return;
    }
    if (!round.words.includes(guess)) {
      setNote({ tone: 'bad', text: `“${guess}” is not on the list. Try another.` });
      setInput('');
      return;
    }
    const nextFound = [...foundRef.current, guess];
    foundRef.current = nextFound;
    setFound(nextFound);
    correctRef.current += 1;
    scoreRef.current += 100;
    setScore(scoreRef.current);
    setInput('');
    if (nextFound.length >= round.words.length) {
      endRound(false);
      return;
    }
    setNote({ tone: 'good', text: `+100 pts · ${nextFound.length} of ${round.words.length} found` });
    inputRef.current?.focus();
  };

  return (
    <div className="game-stage">
      <StageHeader
        meta={meta}
        scope={scope}
        difficulty={difficulty}
        instruction={instruction}
        roundIndex={roundIndex}
        total={total}
        score={score}
        timeLeft={recallLeft}
        timeLimit={round.recallMs}
        timerActive={phase === 'recall'}
      />
      {phase === 'study' ? (
        <div className="question-card words-card words-study">
          <p className="words-kicker">Memorize these words</p>
          <div className="words-grid">
            {round.words.map((word) => (
              <span key={word} className="word-chip">
                {word}
              </span>
            ))}
          </div>
          <div className="watch-track">
            <div className="watch-fill" style={{ animationDuration: `${round.studyMs}ms` }} />
          </div>
          <p className="words-reminder">
            The list hides after {Math.round(round.studyMs / 1000)} seconds. Then type all {round.words.length} words from memory.
          </p>
        </div>
      ) : (
        <div className="question-card words-card words-recall">
          <div className="words-recall-head">
            <div>
              <p className="words-kicker">Type the words you remember</p>
              <span className="words-count">
                {found.length} of {round.words.length} found
              </span>
            </div>
            <div className="words-found-slots" aria-label="Words found">
              {round.words.map((word, index) => (
                <span key={word} className={`word-slot ${index < found.length ? 'is-found' : ''}`}>
                  {index < found.length ? found[index] : '•'}
                </span>
              ))}
            </div>
          </div>
          {phase === 'recall' && (
            <form className="words-form" onSubmit={submit}>
              <input
                ref={inputRef}
                className="words-input"
                value={input}
                onChange={(event) => {
                  setInput(event.target.value);
                  if (note?.tone === 'bad') setNote(null);
                }}
                placeholder="Type a word…"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={20}
                aria-label="Type a word you remember"
              />
              <button type="submit" className="btn btn-dark" disabled={!input.trim()}>
                Add word
              </button>
            </form>
          )}
          {note && (
            <div className={`words-note is-${note.tone}`} aria-live="polite">
              {note.text}
            </div>
          )}
        </div>
      )}
      <div className="game-feedback" aria-live="polite">
        {phase === 'study' ? (
          <span className="feedback-hint">Group the words into a short story to remember them.</span>
        ) : phase === 'recall' ? (
          <span className="feedback-hint">Each new word earns 100 pts. Find all words for a time bonus.</span>
        ) : (
          <span className="feedback-hint">Next round is loading…</span>
        )}
      </div>
    </div>
  );
}
