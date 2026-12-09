/**
 * Text shown as written but read by screen readers in another form: a count
 * line such as "1 (2) 3 4" is said "1, 2 silent, 3, 4", since screen readers
 * skip parentheses. Without `spoken` (or when it is the same) the text is
 * plain. For static text only: a control keeps its visible text as its name
 * (see AnswerBank).
 */
export function Said({ text, spoken }: { text: string; spoken?: string }) {
  if (!spoken || spoken === text) return <>{text}</>;
  return (
    <>
      <span aria-hidden="true">{text}</span>
      <span className="visually-hidden">{spoken}</span>
    </>
  );
}
