// Wrong choices for Module 6's topics about marks and charts: each is what a
// real misreading gives, and which three are offered is settled over the whole
// bank, so that no simple rule ("the longest", "the largest number") finds the
// right one often.

/** A way to choose without reading the music: it scores each choice, and the highest wins. */
export type ChoiceRule<T> = (choice: T, all: readonly T[]) => number;

/** How often a rule finds the right choice, the first of `all`: 1, 0, or a share where several tie. */
export function ruleFinds<T>(rule: ChoiceRule<T>, all: readonly T[]): number {
  const scores = all.map(choice => rule(choice, all));
  const best = Math.max(...scores);
  return scores[0] === best ? 1 / scores.filter(score => score === best).length : 0;
}

/**
 * Three wrong choices for each question of a bank, from the misreadings that
 * fit it, the commonest first. They are taken so that over the bank each rule
 * finds the right one about as often as chance: one that has found it too
 * often so far is steered away from. The same every time, in every language.
 */
export function balancedWrongs<T>(bank: readonly { right: T; wrongs: readonly T[] }[], rules: readonly ChoiceRule<T>[]): T[][] {
  const totals = rules.map(() => 0);
  return bank.map(({ right, wrongs }, n) => {
    const triples = wrongs.flatMap((a, i) => wrongs.slice(i + 1).flatMap((b, j) =>
      wrongs.slice(i + j + 2).map((c, k) => ({ picked: [a, b, c], late: 3 * i + 2 * j + k }))));
    if (!triples.length) throw new Error(`Question ${n + 1} has too few misreadings`);
    const cost = ({ picked, late }: typeof triples[number]) =>
      rules.reduce((sum, rule, r) => sum + (totals[r] + ruleFinds(rule, [right, ...picked]) - (n + 1) / 4) ** 2, 0) + late * 0.01;
    const best = triples.reduce((a, b) => (cost(b) < cost(a) - 1e-9 ? b : a));
    rules.forEach((rule, r) => { totals[r] += ruleFinds(rule, [right, ...best.picked]); });
    return best.picked;
  });
}

/** Rules about a number: the largest, the smallest, and the two in the middle. */
export const NUMBER_RULES: Record<string, ChoiceRule<number>> = {
  largest: n => n,
  smallest: n => -n,
  'second largest': (n, all) => -Math.abs(all.filter(other => other > n).length - 1),
  'second smallest': (n, all) => -Math.abs(all.filter(other => other < n).length - 1),
};
