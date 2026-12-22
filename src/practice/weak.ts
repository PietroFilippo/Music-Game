import { parsePositionKey, writtenVexKey } from '../music/guitar';
import { inSignature, KEY_SIGNATURES, type KeyId } from '../music/keys';
import { weakItems } from '../store/attempts';
import type { GameId } from '../types';
import type { PracticeId } from './ids';

// What the quizzes say needs work: the notes and topics whose questions were
// missed the last time they came up (box 1 of the review). The lines to read
// take more of those notes, and the random pick leans to those topics.

/** Topics whose questions show a written note, or ask for one. */
const NOTE_TOPICS: readonly GameId[] = [
  'pauta-i', 'clave-sol', 'nome-notas', 'sustenidos-bemois', 'leitura-braco', 'notas-graves', 'primeira-posicao', 'armaduras', 'notas-agudas', 'quinta-posicao',
];

const NOTE = /^(?:(?:find|which|tap|name|open|octave|staff|staff-position|staff-tab|finger|finger-\d)-)?([a-g][#b]?\/\d)$/;
/** The natural note of a place on the neck, to be written: "written-3:2". */
const AT_PLACE = /^written-(\d:\d+)$/;
/** One note of a phrase, by its number: "phrase-e3.f3.g3.a3-2". */
const IN_PHRASE = /^phrase-([a-g#b\d.]+)-(\d+)$/;
/** A note under a signature, written without the sign it has: "tap-G-f/4" is F sharp. */
const IN_KEY = /^(?:real|tap)-([A-G]b?)-([a-g]\/\d)$/;

/** The written note a question is about, from its id; undefined when it is about something else. */
export function noteAsked(itemId: string): string | undefined {
  const phrase = itemId.match(IN_PHRASE);
  if (phrase) return phrase[1].split('.')[Number(phrase[2]) - 1]?.replace(/(\d)$/, '/$1');
  const keyed = itemId.match(IN_KEY);
  if (keyed) return keyed[1] in KEY_SIGNATURES ? inSignature(keyed[1] as KeyId, keyed[2]) : undefined;
  const place = itemId.match(AT_PLACE);
  if (place) return writtenVexKey(parsePositionKey(place[1]));
  return itemId.match(NOTE)?.[1];
}

const missed = (topic: GameId) => weakItems([topic]).filter(({ record }) => record.box === 1).map(({ itemId }) => itemId);

/** The written notes missed the last time a quiz asked for them. */
export const weakNotes = (): string[] => [...new Set(NOTE_TOPICS.flatMap(missed).flatMap(id => noteAsked(id) ?? []))];

/** The topics of the course that an exercise puts to use. */
const TOPICS: Partial<Record<PracticeId, readonly GameId[]>> = {
  'read-rhythm': ['nome-figuras', 'pulso-compasso', 'pausas', 'colcheias', 'ponto-ligadura'],
  'read-first': ['clave-sol', 'nome-notas', 'primeiras-melodias', 'notas-graves', 'primeira-posicao'],
  'read-keys': ['sustenidos-bemois', 'armaduras', 'acidentes-compasso'],
  'read-fifth': ['notas-agudas', 'quinta-posicao'],
  'one-note-six-strings': ['notas-braco'],
  octaves: ['oitavas'],
  'scale-any-key': ['escalas'],
  'arpeggio-any-key': ['triades', 'arpejos-triades'],
  'triad-inversions': ['inversoes-triades'],
  sevenths: ['tetrades', 'arpejos-tetrades'],
  shells: ['tetrades-formacoes'],
};
/** One slip is no weakness. */
const ENOUGH = 3;

/** Whether the quizzes on what this exercise puts to use have a few questions that were last missed. */
export const needsWork = (id: PracticeId): boolean => (TOPICS[id] ?? []).reduce((sum, topic) => sum + missed(topic).length, 0) >= ENOUGH;
