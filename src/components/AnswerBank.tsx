import { Fragment, useEffect, useId, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';
import { useStage } from './Stage';

interface Choice<V extends string | number> {
  value: V;
  /** The visible text; with a `figure`, the button's name instead (e.g. a rhythm in words). */
  label: string;
  /** Said by screen readers after the label, which stays the button's name (voice control uses what is shown). */
  spoken?: string;
  /** A drawing shown in place of the label, such as a rhythm: the picture is the choice. */
  figure?: ReactNode;
}

interface Props<V extends string | number> {
  choices: Choice<V>[];
  onPick: (value: V) => void;
  disabled?: boolean;
  lastPick?: V;
  correctValue?: V;
  reveal?: boolean;
  /** A two-column grid, or one column with text on the left; defaults to one column in the two-pane stage. */
  layout?: 'grid' | 'column';
  /** Shows each button's number key (only with a mouse or trackpad); defaults to the column layout. */
  keyHints?: boolean;
}

/** A key press meant for something else: a text field, a shortcut or an open dialog. */
export function keyIsTaken(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null;
  return event.ctrlKey || event.metaKey || event.altKey || event.repeat
    || !!target?.closest?.('input, textarea, select, [contenteditable="true"]')
    || !!document.querySelector('[aria-modal="true"]');
}

/**
 * A focused control that acts on Enter and Space itself. Disabled controls,
 * such as the answered neck's cells, leave the keys to the quiz.
 */
export function ownsKey(target: EventTarget | null) {
  return !!(target as HTMLElement | null)?.closest?.(
    'button:not(:disabled), a[href], summary, [role="button"]:not([aria-disabled="true"]), [role="link"], [role="switch"], [role="checkbox"], [role="radio"], [role="tab"]',
  );
}

// Answer buttons in a two-column grid (one column for long labels), or in one
// column with text on the left in the two-pane stage. After an answer, the
// right choice and a wrong pick get an icon as well as a color, and the others
// dim. Number keys 1–9 pick the matching button. Drawn choices (a rhythm in
// each button) always take one column; the drawing is the button's content,
// named by its label, and its check or cross sits in a margin kept for it, so
// the drawing does not move when the round is answered.
export function AnswerBank<V extends string | number>({
  choices,
  onPick,
  disabled,
  lastPick,
  correctValue,
  reveal: forceReveal,
  layout,
  keyHints,
}: Props<V>) {
  const { wide } = useStage();
  const column = (layout ?? (wide ? 'column' : 'grid')) === 'column';
  const showKeys = keyHints ?? column;
  const reveal = forceReveal || lastPick !== undefined;
  const drawn = choices.some(c => c.figure !== undefined);
  const long = drawn || choices.some(c => c.label.length > 14);
  const spokenId = useId();
  const pick = useRef(onPick);
  pick.current = onPick;

  useEffect(() => {
    if (disabled) return;
    const onKey = (event: KeyboardEvent) => {
      const n = Number(event.key);
      if (!Number.isInteger(n) || n < 1 || n > choices.length || keyIsTaken(event)) return;
      event.preventDefault();
      pick.current(choices[n - 1].value);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [choices, disabled]);

  return (
    <div className={`answers${column ? ' answers-col' : long ? ' answers-wide' : ''}${drawn ? ' answers-drawn' : ''}`}>
      {choices.map((c, i) => {
        const isCorrect = reveal && c.value === correctValue;
        const isWrongPick = reveal && c.value === lastPick && lastPick !== correctValue;
        const figure = c.figure !== undefined;
        return (
          <Fragment key={String(c.value)}>
          <button
            type="button"
            className={`answer${figure ? ' answer-figure' : ''}${isCorrect ? ' answer-ok' : isWrongPick ? ' answer-bad' : ''}`}
            disabled={disabled}
            aria-label={figure ? c.label : undefined}
            aria-keyshortcuts={i < 9 ? String(i + 1) : undefined}
            aria-describedby={c.spoken ? `${spokenId}-${i}` : undefined}
            onClick={() => onPick(c.value)}
          >
            {isCorrect && <Icon name="check" size={18} />}
            {isWrongPick && <Icon name="cross" size={18} />}
            {figure ? <span className="answer-drawing" aria-hidden="true">{c.figure}</span> : <span className="answer-label">{c.label}</span>}
            {showKeys && i < 9 && <span className="kbd" aria-hidden="true">{i + 1}</span>}
          </button>
          {c.spoken && <span id={`${spokenId}-${i}`} hidden>{c.spoken}</span>}
          </Fragment>
        );
      })}
    </div>
  );
}
