import { seeded, shuffle } from '../../music/theory';

export const ROUNDS = 10;

// Banks pick some wrong choices at random each time they are built. The deal is the seed they are built from: a round
// redrawn in another language is built from the deal of its deck, so its choices stay the ones on the screen.
let deal = 1;
export const currentDeal = (): number => deal;
export const newDeal = (): number => (deal = Math.floor(Math.random() * 2 ** 31));

/** A deck from a topic's question groups, with a deal of its own. */
export const dealDeck = <T>(groups: () => T[][], rounds = ROUNDS, subject?: (question: T) => string): T[] =>
  balancedDeck(seeded(newDeal(), groups), rounds, subject);

/**
 * Take questions from each type in turn so a large group cannot crowd out the others.
 * With `subject`, a deck asks about each subject (a note, a phrase…) at most once:
 * a group whose next question repeats a subject takes its following one instead.
 */
export function balancedDeck<T>(groups: T[][], rounds = ROUNDS, subject?: (question: T) => string): T[] {
  const shuffled = shuffle(groups).map(group => shuffle(group));
  if (!subject) {
    // Unchanged from before subjects existed, so existing decks are drawn exactly as they were.
    const longest = Math.max(...shuffled.map(group => group.length));
    const interleaved = Array.from({ length: longest }, (_, i) => shuffled.map(group => group[i]))
      .flat()
      .filter((q): q is T => q !== undefined);
    return shuffle(interleaved.slice(0, rounds));
  }
  const next = shuffled.map(() => 0);
  const used = new Set<string>();
  const picked: T[] = [];
  for (let progressed = true; progressed && picked.length < rounds;) {
    progressed = false;
    shuffled.forEach((group, g) => {
      while (picked.length < rounds && next[g] < group.length) {
        const question = group[next[g]++];
        if (question === undefined) continue;
        const key = subject(question);
        if (used.has(key)) continue;
        used.add(key);
        picked.push(question);
        progressed = true;
        return;
      }
    });
  }
  return shuffle(picked);
}
