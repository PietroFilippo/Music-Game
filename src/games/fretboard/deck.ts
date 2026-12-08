import { shuffle } from '../../music/theory';

export const ROUNDS = 10;

/**
 * Take questions from each type in turn so a large group cannot crowd out the others.
 * With `subject`, a deck asks about each subject (a note, a phrase…) at most once:
 * a group whose next question repeats a subject takes its following one instead.
 */
export function balancedDeck<T>(groups: T[][], rounds = ROUNDS, subject?: (question: T) => string): T[] {
  const shuffled = shuffle(groups).map(group => shuffle(group));
  const next = shuffled.map(() => 0);
  const used = new Set<string>();
  const picked: T[] = [];
  for (let progressed = true; progressed && picked.length < rounds;) {
    progressed = false;
    shuffled.forEach((group, g) => {
      while (picked.length < rounds && next[g] < group.length) {
        const question = group[next[g]++];
        const key = subject?.(question);
        if (key !== undefined && used.has(key)) continue;
        if (key !== undefined) used.add(key);
        picked.push(question);
        progressed = true;
        return;
      }
    });
  }
  return shuffle(picked);
}
