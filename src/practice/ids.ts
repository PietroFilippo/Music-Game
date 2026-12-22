// The exercises of the practice section, in the order each section lists them.
// Kept apart from their content (library/), which loads with the screen, so the
// history entry of an exercise can be checked without it.
export const PRACTICE_IDS = [
  // Reading at first sight
  'read-rhythm', 'read-first', 'read-keys', 'read-fifth',
  // Fretting hand
  'pressure', 'one-finger-per-fret', 'finger-pairs', 'slides', 'bend-to-target', 'vibrato',
  // Picking hand
  'alternate-one-string', 'outside-inside', 'palm-mute', 'gallop', 'hybrid', 'thumb-and-fingers', 'tapping',
  // Arpeggios and sweep
  'triad-shape', 'major-to-minor', 'arpeggio-any-key', 'sevenths', 'sweep-motion', 'sweep-three', 'sweep-turn', 'sweep-long',
  // Chords
  'two-chords', 'change-on-click', 'power-chords', 'barre', 'triad-inversions', 'shells', 'octaves',
  // Scales and the neck
  'one-note-six-strings', 'fifth-position', 'scale-any-key', 'three-per-string', 'box-to-box', 'question-answer',
  // Rhythm and time
  'one-to-four', 'three-and-four', 'fewer-clicks', 'strumming', 'sixteenth-hits', 'swing',
] as const;
export type PracticeId = typeof PRACTICE_IDS[number];

export const isPracticeId = (value: string): value is PracticeId => (PRACTICE_IDS as readonly string[]).includes(value);
