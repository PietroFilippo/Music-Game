import { useEffect, useRef, useState } from 'react';
import { playEffect, type SoundEffect } from '../audio/sound';
import { useSettings } from '../SettingsContext';
import { recordAttempt, type AttemptResult } from '../store/attempts';
import type { GameId } from '../types';
import { DIFFICULTY_SECONDS, useAnswerTimer } from './useAnswerTimer';
import { useGameProgress, type GameProgress } from './useGameProgress';

interface Answer<V> {
  value: V;
  correct: boolean;
}

/** What a round asked and how it was answered, for the results screen. */
export interface RoundReview {
  prompt: string;
  /** What the prompt was asked about, when it does not say: a scenario, a marked position, where a note sat. */
  asked?: string;
  correct: string;
  /** The player's answer; absent when time ran out. */
  given?: string;
  /** The answers as screen readers should say them, when the written form reads wrongly ("1 (2) 3 4"). */
  spokenCorrect?: string;
  spokenGiven?: string;
  /** The answer is shown in the choices themselves (a drawn rhythm marked right), so the feedback does not repeat it. */
  answerShown?: boolean;
}

export interface ReviewedRound extends RoundReview {
  round: number;
  result: AttemptResult;
}

export interface QuizRound<V> {
  progress: GameProgress;
  picked: V | undefined;
  expired: boolean;
  answered: boolean;
  correct: boolean;
  /** Seconds per round, or null when untimed. */
  seconds: number | null;
  timerFraction: number;
  /** The round waits for Continue: manual advance mode, or a miss, so its feedback can be read. */
  needsContinue: boolean;
  /** Every answered round of the current play, in order. */
  reviews: ReviewedRound[];
  /** True while something covers the quiz, such as the settings sheet. */
  paused: boolean;
  /** Stops the answer timer and holds any automatic advance until unpaused. */
  setPaused: (paused: boolean) => void;
  /** Stops the answer timer while an answer is being given: a rhythm tapped to its end. A new round lets go of it. */
  setHeld: (held: boolean) => void;
  pick: (value: V, correct: boolean) => void;
  next: () => void;
}

interface Options<V> {
  /** Stable ID of the question shown in the current round, for answer history. */
  itemId?: () => string;
  /** Game whose answer history the current round updates; defaults to the scored game. Reviews mix games. */
  itemGameId?: () => GameId;
  /** Describes the current round for the results screen. */
  review?: (picked: V | undefined) => RoundReview;
  /** A round's answer time as a share of the difficulty's, for questions with more to read; 1 by default. */
  timeScale?: (round: number) => number;
  /** Seconds added to a timed round, whatever the difficulty, e.g. to hear a rhythm twice; 0 by default. */
  extraSeconds?: (round: number) => number;
  onRestart?: () => void;
}

// One answer or timeout per round, then the round is submitted once: after the
// configured delay for a right answer in automatic mode, otherwise by `next`:
// a miss is explained, and the explanation takes longer to read. Pending
// timers are cleared when the round changes or the game unmounts. Answers,
// timeouts and the finished quiz play feedback sounds unless sound is off.
// Each answer or timeout is recorded against the question's stable ID. The
// finished play is scored under `gameId`; null makes it an unscored review.
// While paused, the round cannot time out and an automatic advance waits; it
// restarts its full delay on resume so the feedback is visible again first.
export function useQuizRound<V>(gameId: GameId | null, rounds: number, options: Options<V> = {}): QuizRound<V> {
  const { settings } = useSettings();
  const progress = useGameProgress(gameId, rounds);
  const [answer, setAnswer] = useState<Answer<V> | null>(null);
  const [expired, setExpired] = useState(false);
  const [reviews, setReviews] = useState<ReviewedRound[]>([]);
  const [paused, setPaused] = useState(false);
  const [timerHeld, setHeld] = useState(false);
  const locked = useRef(false);
  const submittedRound = useRef<number | null>(null);
  const answered = answer !== null || expired;
  const base = DIFFICULTY_SECONDS[settings.difficulty];
  const scale = progress.done ? 1 : options.timeScale?.(progress.round) ?? 1;
  const extra = progress.done ? 0 : options.extraSeconds?.(progress.round) ?? 0;
  const seconds = base === null ? null : Math.round(base * scale + extra);
  const sound = (effect: SoundEffect) => {
    if (settings.sound) playEffect(effect);
  };
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const roundStartedAt = useRef(Date.now());

  useEffect(() => {
    roundStartedAt.current = Date.now();
    setHeld(false);
  }, [progress.round]);

  const record = (result: AttemptResult, picked?: V) => {
    const itemId = optionsRef.current.itemId?.();
    const itemGameId = optionsRef.current.itemGameId?.() ?? gameId;
    if (itemId && itemGameId) recordAttempt(itemGameId, itemId, result, Date.now() - roundStartedAt.current);
    const review = optionsRef.current.review?.(picked);
    if (review) {
      const round = progress.round + 1;
      setReviews(previous => [...previous.filter(r => r.round !== round), { ...review, round, result }]);
    }
  };

  useEffect(() => {
    if (progress.done) soundRef.current('complete');
  }, [progress.done]);

  const next = () => {
    if (!answered || submittedRound.current === progress.round) return;
    submittedRound.current = progress.round;
    progress.submit(answer?.correct ?? false);
    setAnswer(null);
    setExpired(false);
    locked.current = false;
  };
  const nextRef = useRef(next);
  nextRef.current = next;

  // A missed round holds its feedback until Continue; a right answer advances as set.
  const held = answered && !(answer?.correct ?? false) && !progress.done;
  useEffect(() => {
    if (!answered || paused || held || settings.advanceMode !== 'auto') return;
    const timeout = window.setTimeout(() => nextRef.current(), settings.autoAdvanceDelayMs);
    return () => window.clearTimeout(timeout);
  }, [answered, paused, held, settings.advanceMode, settings.autoAdvanceDelayMs, progress.round]);

  // Time spent paused does not count toward the recorded answer time.
  const pausedAt = useRef<number | null>(null);
  const pause = (value: boolean) => {
    if (value && pausedAt.current === null) pausedAt.current = Date.now();
    if (!value && pausedAt.current !== null) {
      roundStartedAt.current += Date.now() - pausedAt.current;
      pausedAt.current = null;
    }
    setPaused(value);
  };

  const timer = useAnswerTimer({
    seconds,
    running: !answered && !progress.done && !paused && !timerHeld,
    resetKey: progress.round,
    onExpire: () => {
      if (locked.current) return;
      locked.current = true;
      setExpired(true);
      sound('wrong');
      record('timeout');
    },
  });

  const pick = (value: V, correct: boolean) => {
    if (locked.current) return;
    locked.current = true;
    setAnswer({ value, correct });
    sound(correct ? 'correct' : 'wrong');
    record(correct ? 'correct' : 'wrong', value);
  };

  const restart = () => {
    setAnswer(null);
    setExpired(false);
    setReviews([]);
    locked.current = false;
    submittedRound.current = null;
    roundStartedAt.current = Date.now();
    optionsRef.current.onRestart?.();
    progress.restart();
  };

  return {
    progress: { ...progress, restart },
    picked: answer?.value,
    expired,
    answered,
    correct: answer?.correct ?? false,
    seconds,
    timerFraction: timer.fraction,
    needsContinue: answered && (settings.advanceMode === 'manual' || held),
    reviews,
    paused,
    setPaused: pause,
    setHeld,
    pick,
    next,
  };
}
