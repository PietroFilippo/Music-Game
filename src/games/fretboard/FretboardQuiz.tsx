import type { ReactNode } from 'react';
import { AnswerBank } from '../../components/AnswerBank';
import { chartLayout } from '../../components/chart-layout';
import { ChartNotation } from '../../components/ChartNotation';
import { Fretboard, type FretMarker } from '../../components/Fretboard';
import { GuitarTab } from '../../components/GuitarTab';
import { HearButton } from '../../components/HearButton';
import { Said } from '../../components/Said';
import { MeasureNotation, RhythmChoice } from '../../components/MeasureNotation';
import { lineLayout, openLineWidth, STAFF_ONLY_HEIGHT } from '../../components/notation';
import { PlayableChart } from '../../components/PlayableChart';
import { PositionNotation } from '../../components/PositionNotation';
import { RhythmFigure } from '../../components/RhythmFigure';
import { BoardSlot, StageNotation, useStage } from '../../components/Stage';
import { Staff } from '../../components/Staff';
import { StaffDiagram } from '../../components/StaffDiagram';
import { TapAnswer, tapText } from '../../components/TapAnswer';
import { useI18n } from '../../hooks/useI18n';
import type { QuizRound } from '../../hooks/useQuizRound';
import { parsePositionKey, positionKey, samePosition, soundingMidi, type FretPosition } from '../../music/guitar';
import { describeSignatureStaff, describeStaffNote } from '../../music/staff-place';
import { readTapScore } from '../../music/tapping';
import { countLine, proseCounts, spokenCounts } from '../../music/timing';
import { HearPattern } from '../../practice/HearPattern';
import { PatternChoice } from '../../practice/PatternStaff';
import type { QuizItem } from '../../review/registry';
import type { GameId } from '../../types';
import { DeckQuiz, type DeckRound } from '../DeckQuiz';
import { NECK_FRETS, type BoardView, type Choice, type QuizQuestion, type QuestionSound, type QuestionVisual } from './model';
import { QuestionPattern } from './QuestionPattern';

type BoardRoom = 'interactive' | 'plain';

/** The most marked positions the results name one by one: a seventh-chord arpeggio with its root an octave up. */
const ASKED_MARKS = 5;

/** Up to four notes on one staff, with room for the numbers or names under it. */
const NOTES_SIZE = { width: 340, height: 165 };

/** The share of the stage pane a line of measures may take, and a chart. */
const RHYTHM_SHARE = 0.85;
const CHART_SHARE = 0.92;

// In the two-pane stage notation is drawn larger, keeping room for the neck
// that is or will be shown under it.
function QuestionIllustration({ visual, board }: { visual: QuestionVisual; board?: BoardRoom }) {
  const { t, lang } = useI18n();
  const { wide, width: pane } = useStage();
  switch (visual.kind) {
    case 'tab': return (
      <StageNotation width={220} height={140} max={520} board={board} share={board === 'interactive' ? 0.4 : 0.6}>
        <GuitarTab positions={[visual.position]} width={220} label={t('fretboard.tab', { fret: visual.position.fret, line: visual.position.string + 1 })} />
      </StageNotation>
    );
    case 'staff': return (
      <StageNotation width={280} height={180} max={720} board={board} share={board === 'interactive' ? 0.45 : 0.7}>
        {/* Screen readers hear where the note sits, not its name: reading it is the question. */}
        <Staff noteVexKey={visual.vexKey} height={180} ottava={visual.ottava} clef={visual.clef} signature={visual.signature}
          label={describeStaffNote(visual.vexKey, lang, visual)} />
      </StageNotation>
    );
    case 'notes': return (
      <StageNotation width={NOTES_SIZE.width} height={NOTES_SIZE.height} max={760} board={board} share={board === 'interactive' ? 0.5 : 0.75}>
        <StaffDiagram {...NOTES_SIZE} clef={visual.clef} notes={visual.notes} label={visual.label} />
      </StageNotation>
    );
    case 'figure': return <div className="question-figure"><RhythmFigure value={visual.value} label={visual.label} /></div>;
    case 'signature': return (
      <StageNotation width={220} height={140} max={620} board={board} share={0.6}>
        <Staff signature={visual.signature} width={220} label={describeSignatureStaff(visual.signature, lang)} />
      </StageNotation>
    );
    case 'measure': return (
      <StageNotation width={500} height={visual.tab === false ? STAFF_ONLY_HEIGHT : 310} max={900} board={board} share={0.8}>
        <MeasureNotation notes={visual.notes} label={visual.label} highlightIndex={visual.highlight} tab={visual.tab} />
      </StageNotation>
    );
    case 'rhythm': {
      // Room for counts not yet drawn is kept only in the two-pane stage, where the drawing with the
      // counts replaces this one in place; stacked, the feedback draws it below instead.
      const countRoom = !!visual.countRoom && wide;
      // In the stage the line is laid out from the pane's room (85 % of it, rounded), not from the box around the
      // drawing, which is shrink-wrapped to the previous round's drawing; the question and its feedback share it.
      const available = wide && pane ? Math.floor((pane * RHYTHM_SHARE) / 10) * 10 : undefined;
      // A line without bar lines never wraps and keeps its width; in the stage, the same line drawn again with its
      // bar lines and counts keeps that width too, so it replaces it in place. Stacked, that drawing wraps as usual.
      const open = visual.barLines === false;
      const width = open || (wide && visual.openWidth) ? openLineWidth(visual.line) : undefined;
      const size = lineLayout(visual.line, { tab: open ? false : visual.tab ?? true, counts: visual.counts || !!visual.names || countRoom, available, width });
      return (
        <StageNotation width={size.width} height={size.height} max={900} board={board} share={RHYTHM_SHARE}>
          <MeasureNotation line={visual.line} label={visual.label} highlightIndex={visual.highlight} placeholder={visual.placeholder}
            tab={visual.tab} counts={visual.counts} names={visual.names} countRoom={countRoom} available={available} width={width}
            barLines={visual.barLines} signature={visual.signature} spacing={width && !open ? 'values' : undefined} />
        </StageNotation>
      );
    }
    case 'listen': return (
      // The rhythm to hear before answering: the meter and length in words, then Listen, which counts in first.
      // Answering does not cut it short; the next round stops it.
      <div className="listen-panel">
        <p className="listen-caption">{visual.label}</p>
        <HearButton rhythm={visual.rhythm} keepPlaying />
      </div>
    );
    case 'chart': {
      // Laid out for the pane, as a line of measures is, and no wider than four measures to a line need.
      const available = wide && pane ? Math.min(900, Math.floor((pane * CHART_SHARE) / 10) * 10) : undefined;
      const size = chartLayout(visual.chart, available);
      const { kind: _, tempo, order, ...drawing } = visual;
      return (
        <StageNotation width={size.width} height={size.height + (tempo ? 110 : 0)} max={1000} board={board} share={CHART_SHARE}>
          {tempo ? <PlayableChart {...drawing} available={available} tempo={tempo} showOrder={order} /> : <ChartNotation {...drawing} available={available} />}
        </StageNotation>
      );
    }
    case 'pattern': return <QuestionPattern pattern={visual.pattern} neck={board === 'interactive'} />;
    case 'listen-pattern': return (
      <div className="listen-panel">
        <p className="listen-caption">{visual.label}</p>
        <HearPattern sound={visual.pattern} keepPlaying />
      </div>
    );
    case 'text': return <div className="note-sequence question-text">{visual.text}</div>;
    case 'board': return <Fretboard frets={NECK_FRETS} {...visual.board} />;
  }
}

/** A question to hear before it is answered. */
const isListening = (visual: QuestionVisual): visual is Extract<QuestionVisual, { kind: 'listen' | 'listen-pattern' }> =>
  visual.kind === 'listen' || visual.kind === 'listen-pattern';

// Choices with a rhythm, a pattern or a figure drawn in their button, made once per question, so the bank's keys are not
// re-bound on every render (the round's timer renders it many times a second).
const isDrawn = (choices: Choice[]) => choices.some(c => c.notation || c.pattern || c.figure);
const drawn = new WeakMap<Choice[], (Omit<Choice, 'figure'> & { figure?: ReactNode })[]>();
function drawnChoices(choices: Choice[]) {
  if (!isDrawn(choices)) return choices;
  let mapped = drawn.get(choices);
  if (!mapped) {
    mapped = choices.map(({ figure, ...c }) => (c.notation ? { ...c, figure: <RhythmChoice line={c.notation} bars={c.bars} /> }
      : c.pattern ? { ...c, figure: <PatternChoice bars={c.pattern} /> }
        : figure ? { ...c, figure: <RhythmFigure value={figure} /> } : c));
    drawn.set(choices, mapped);
  }
  return mapped;
}

/** What the feedback's Listen button plays: the question's sound, or its notated position. */
export function questionSound(q: QuizQuestion): QuestionSound | undefined {
  return q.sound ?? (q.notation ? { notes: [soundingMidi(q.notation)] } : undefined);
}

interface RoundProps {
  question: QuizQuestion;
  quiz: QuizRound<string>;
}

// After a fretboard answer, mark the selected position: on the question board and on the solution.
function pickedMarkers({ question, quiz }: RoundProps): FretMarker[] {
  return question.answer.kind === 'board' && quiz.picked !== undefined
    ? [{ ...parsePositionKey(quiz.picked), label: quiz.correct ? '✓' : '✗', tone: quiz.correct ? 'accent' : 'wrong' }]
    : [];
}

// The solution board: the reveal (or, without one, the answer's own neck) with the picked position marked.
// Questions answered by choice without a reveal, such as rhythm questions, have none.
function solutionBoard(props: RoundProps): BoardView | undefined {
  const { reveal, answer } = props.question;
  const board = reveal ?? (answer.kind === 'board' ? answer.board : undefined);
  return board && { ...board, markers: [...(board.markers ?? []), ...pickedMarkers(props)] };
}

// The question's visual. In the two-pane stage an answered round draws its
// solution on the question's own neck (disabled), so the learner compares their
// tap with the answer in place; stacked, the feedback shows it on a second neck.
function FretboardVisual({ question, quiz }: RoundProps) {
  const { t } = useI18n();
  const { wide } = useStage();
  const { answer } = question;
  const solved = wide && quiz.answered;
  if (answer.kind === 'board') {
    const board = solved
      ? { ...answer.board, ...solutionBoard({ question, quiz })! }
      : { ...answer.board, markers: [...(answer.board.markers ?? []), ...pickedMarkers({ question, quiz })] };
    // In the stage, an answered line of music may be drawn again in place with more on it, such as its notes' names.
    const visual = solved && question.feedbackVisual ? question.feedbackVisual : answer.visual;
    return (
      <>
        {visual && <QuestionIllustration visual={visual} board="interactive" />}
        <Fretboard
          frets={NECK_FRETS}
          {...board}
          onSelect={p => quiz.pick(positionKey(p), answer.accepts.some(a => samePosition(a, p)))}
          disabled={quiz.answered}
          label={t('fretboard.answerLabel')}
        />
      </>
    );
  }
  const solution = solved ? solutionBoard({ question, quiz }) : undefined;
  if (answer.visual.kind === 'board') {
    return solution ? <Fretboard frets={NECK_FRETS} {...solution} /> : <QuestionIllustration visual={answer.visual} />;
  }
  // An answered round may draw its visual again with more on it, such as a measure with its counts:
  // in place in the stage; stacked, in the feedback, so the music is shown once and beside its explanation.
  // Stacked, a rhythm to hear stays where it was, so the drawn choices under it do not move.
  if (quiz.answered && question.feedbackVisual && !wide && !question.reveal) {
    return isListening(answer.visual) ? <QuestionIllustration visual={answer.visual} /> : null;
  }
  const shown = solved && question.feedbackVisual ? question.feedbackVisual : answer.visual;
  // A rhythm heard before answering can still be heard where it was, under its counted drawing.
  if (solved && isListening(answer.visual)) {
    const { visual } = answer;
    return (
      <>
        <QuestionIllustration visual={shown} />
        <div className="listen-again">{visual.kind === 'listen' ? <HearButton rhythm={visual.rhythm} /> : <HearPattern sound={visual.pattern} />}</div>
      </>
    );
  }
  if (!question.reveal) return <QuestionIllustration visual={shown} />;
  return (
    <>
      <QuestionIllustration visual={shown} board="plain" />
      {solution ? <Fretboard frets={NECK_FRETS} {...solution} /> : wide && <BoardSlot fretNumbers={question.reveal.showFretNumbers} />}
    </>
  );
}

// Stacked, the feedback draws the solution under the explanation: the feedback visual, the neck, the position.
// In the two-pane stage the first two are drawn in the visual pane instead.
function FretboardFeedback({ question, quiz }: RoundProps) {
  const { wide } = useStage();
  const sound = questionSound(question);
  // A wrong choice may say which misreading leads to it.
  const why = question.answer.kind === 'choice' && quiz.picked !== undefined && quiz.picked !== question.answer.correct
    ? question.answer.choices.find(c => c.value === quiz.picked)?.why : undefined;
  const visual = wide ? undefined : question.feedbackVisual;
  const board = wide ? undefined : solutionBoard({ question, quiz });
  return (
    <>
      {/* Listen first, so it stays in view above a long explanation in the stage's column. */}
      {sound && <div className="feedback-listen">{sound.pattern ? <HearPattern sound={sound.pattern} />
        : <HearButton notes={sound.notes} spacing={sound.spacing} rhythm={sound.rhythm} />}</div>}
      {why && <p className="feedback-why">{why}</p>}
      <p className="feedback-explanation"><Said text={question.explanation} spoken={question.explanationSpoken} /></p>
      {(visual || board || question.notation) && (
        <div className="feedback-visual">
          {visual && <QuestionIllustration visual={visual} />}
          {board && <Fretboard frets={NECK_FRETS} {...board} />}
          {question.notation && <PositionNotation position={question.notation} flat={question.notation.flat} signature={question.notation.signature} />}
        </div>
      )}
    </>
  );
}

/**
 * Shows a fretboard question, answered with choices or by tapping the neck.
 * Feedback shows the solution on the neck, as tab and staff, and can play it;
 * a rhythm question shows its measure again with the counts instead of a neck.
 * In the two-pane stage the solution is drawn in the question's visual pane.
 */
export function fretboardRound({ question }: { question: QuizQuestion }): DeckRound {
  return {
    question: quiz => {
      const { answer } = question;
      return {
        prompt: question.prompt,
        visual: <FretboardVisual question={question} quiz={quiz} />,
        answers: answer.kind === 'choice' ? (
          <AnswerBank choices={drawnChoices(answer.choices)}
            correctValue={answer.correct} lastPick={quiz.picked}
            reveal={quiz.expired} disabled={quiz.answered} onPick={value => quiz.pick(value, value === answer.correct)} />
        ) : answer.kind === 'tap' ? (
          <TapAnswer key={question.id} line={answer.line} tempo={answer.tempo} rival={answer.rival} disabled={quiz.answered} paused={quiz.paused}
            onHold={quiz.setHeld} onAnswer={quiz.pick} />
        ) : undefined,
        choices: answer.kind === 'choice' ? answer.choices.length : 0,
        pad: answer.kind === 'tap',
      };
    },
    feedback: quiz => <FretboardFeedback question={question} quiz={quiz} />,
    describe: (picked, t, language) => {
      const where = (p: FretPosition) => (p.fret === 0
        ? t('fretboard.openCell', { string: p.string + 1 })
        : t('fretboard.cell', { string: p.string + 1, fret: p.fret }));
      const { answer } = question;
      const marked = (markers: FretMarker[] = [], least = 1) => (markers.length >= least && markers.length <= ASKED_MARKS
        ? markers.map(m => `${where(m)}${m.label ? ` (${m.label})` : ''}`).join(' · ') : undefined);
      // What was asked about, when the prompt points at a picture that a few words can stand for.
      const asked = () => {
        const { visual } = answer;
        if (!visual) return answer.kind === 'board' ? marked(answer.board.markers) : undefined;
        switch (visual.kind) {
          case 'text': return visual.asked ? visual.text : undefined;
          case 'tab': return where(visual.position);
          case 'staff': return describeStaffNote(visual.vexKey, language, visual);
          case 'figure': return visual.label;
          // Where a single note sits is the question itself.
          case 'notes': return visual.notes.length > 1 ? visual.label : undefined;
          case 'signature': return describeSignatureStaff(visual.signature, language);
          // A single marked note is located by the prompt itself.
          case 'board': return marked(visual.board.markers, 2);
          default: return undefined;
        }
      };
      if (answer.kind === 'tap') {
        return {
          prompt: question.prompt, correct: proseCounts(countLine(answer.line, language), language), spokenCorrect: spokenCounts(answer.line, language),
          given: picked === undefined ? undefined : tapText(t, readTapScore(picked)),
          // The feedback draws the line again with its counts.
          answerShown: true,
        };
      }
      const label = (value: string) => (answer.kind === 'choice'
        ? answer.choices.find(c => c.value === value)?.label ?? value
        : where(parsePositionKey(value)));
      const correct = answer.kind === 'choice' ? label(answer.correct) : answer.accepts.map(where).join(' / ');
      const spoken = (value: string | undefined) => (answer.kind === 'choice' && value !== undefined
        ? answer.choices.find(c => c.value === value)?.spoken : undefined);
      return {
        prompt: question.prompt, asked: asked(), correct, given: picked === undefined ? undefined : label(picked),
        spokenCorrect: answer.kind === 'choice' ? spoken(answer.correct) : undefined, spokenGiven: spoken(picked),
        // A drawn answer is marked on its button; the feedback need not name it again.
        answerShown: answer.kind === 'choice' && isDrawn(answer.choices),
      };
    },
  };
}

interface Props {
  gameId: GameId;
  /** A fresh ten-question deck; called at the start and on every restart. */
  createDeck: () => QuizQuestion[];
  onExit: () => void;
}

// A ten-round quiz of one fretboard topic.
export function FretboardQuiz({ gameId, createDeck, onExit }: Props) {
  const { t } = useI18n();
  return (
    <DeckQuiz title={t(`games.${gameId}`)} scoreAs={gameId} onExit={onExit} render={fretboardRound}
      createDeck={() => createDeck().map((question): QuizItem => ({ gameId, question }))} />
  );
}
