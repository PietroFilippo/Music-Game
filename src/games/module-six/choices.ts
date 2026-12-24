// Wrong choices for the chart topics: each is what a real misreading gives,
// and which three are offered is settled over the whole bank, so that no
// simple rule ("the longest", "the largest number") finds the right one often.

/** A rule a learner might answer by without reading: it scores a choice among all of them, and the best score wins. */
export type Rule<T> = (choice: T, all: readonly T[]) => number;

/** How often a rule finds the right choice of one question: 1, 0, or a share when several choices tie. */
export function ruleScore<T>(rule: Rule<T>, right: T, all: readonly T[]): number {
  const scores = all.map(choice => rule(choice, all));
  const best = Math.max(...scores);
  const winners = scores.filter(score => score === best).length;
  return rule(right, all) === best ? 1 / winners : 0;
}

const triplesOf = (count: number): number[][] => {
  const all: number[][] = [];
  for (let a = 0; a < count; a++) for (let b = a + 1; b < count; b++) for (let c = b + 1; c < count; c++) all.push([a, b, c]);
  return all;
};

/**
 * Three of each question's wrong candidates (the commonest misreadings first),
 * by their places. Question by question, the three are taken that keep every
 * rule nearest to finding a quarter of the answers so far, the earlier
 * candidates when it makes no difference.
 */
export function pickWrong<T>(questions: readonly { right: T; wrong: readonly T[] }[], rules: readonly Rule<T>[]): number[][] {
  const totals = rules.map(() => 0);
  return questions.map(({ right, wrong }, n) => {
    if (wrong.length < 3) throw new Error(`Question ${n + 1} has ${wrong.length} wrong choices`);
    const target = (n + 1) / 4;
    const cost = (three: number[]) => {
      const all = [right, ...three.map(i => wrong[i])];
      return rules.reduce((sum, rule, r) => sum + (totals[r] + ruleScore(rule, right, all) - target) ** 2, 0) + three.reduce((sum, i) => sum + i, 0) * 0.002;
    };
    const best = triplesOf(wrong.length).reduce((a, b) => (cost(b) < cost(a) - 1e-9 ? b : a));
    const all = [right, ...best.map(i => wrong[i])];
    rules.forEach((rule, r) => { totals[r] += ruleScore(rule, right, all); });
    return best;
  });
}

/** Rules about a number: the largest, the smallest, and the two in the middle. */
export const NUMBER_RULES: Record<string, Rule<number>> = {
  largest: n => n,
  smallest: n => -n,
  'second largest': (n, all) => -Math.abs(all.filter(other => other > n).length - 1),
  'second smallest': (n, all) => -Math.abs(all.filter(other => other < n).length - 1),
};
