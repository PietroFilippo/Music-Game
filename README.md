# musicgame

Sight-reading practice for electric guitar, built with React, TypeScript, Vite and VexFlow. The first version of Module 1 followed the topics of [jogosdemusica.com.br](https://jogosdemusica.com.br); on 2026-12-22 it was replaced by a sequence of its own, built around the guitar. Lessons and questions in this repository are written for this app.

The course has six module sections. On phones and narrow windows each can be expanded independently, and the menu remembers the selection; until then only the suggested topic's module is open. The [guitar curriculum roadmap](docs/ROADMAP.md) distinguishes the original four-module plan from the topics proposed for modules 2–4, and records Module 5, reading on the guitar, whose ten topics were built in three phases, and Module 6, reading real charts.

## Interface

The layout follows [docs/design/REDESIGN.md](docs/design/REDESIGN.md). From 1000 px wide, quizzes, lessons and results use two panes; narrower windows and phones get one column.

- **Home** is a course board. On a first visit, before any quiz is finished, the band on top says what the app is and leads to the first lesson. After that it recommends the most recent topic if its last score was under 80%, otherwise the next unplayed topic, otherwise the weakest one: a topic not played yet offers its lesson first, one already played its quiz. Unplayed topics come in order (`nextUnplayed` in `src/curriculum.ts`): Modules 1 and 2 first; then Module 5's reading topics alongside those of Modules 3 and 4, taking the next one from whichever side was not played most recently (reading first), and Module 6 last. Below it, every module has a progress ring, a due-for-review badge and its topics, each with Learn and Practice; topics still to come, when a module has any, are listed after them. On wide windows the modules sit side by side (two columns from 1000 px, three from 1600 px; a last card alone in its row spans two columns and lists its topics in two) with every topic listed; in one column, only the recommended topic's module starts open.
- **Review weak spots:** once a module has answer history, its card offers Review weak spots with the number of questions due, or says "Nothing to review today" and when the next review comes. A session takes up to ten due questions across the module's topics, missed ones first, and does not change scores. When a topic stops asking a question (Module 4 changed its voicings on 2026-12-07, and Module 1 was rebuilt on 2026-12-22), review counts, due dates and Stats leave that question's answers out; they appear a moment after start, once the question banks have loaded. The answers stay stored and exported, and count again if the question returns.
- **The header** opens the Exercises, the Reference, Stats, the Tuner and Settings: icons with their names from 1000 px, icons alone below.
- **Reference** is for looking things up rather than practicing, in three views:
  - **Notes** labels every position from the open strings to fret 12, sharps and flats in a quieter style, with a switch to naturals only and to flat names. Pick a note name, or tap a position, to light up every place that note is played; a tapped position also shows its tab, its written note and a Listen button.
  - **Triads** and **Seventh chords** redraw the teacher's two handouts (*Arpejos de Tríades* and *Tétrades*) from any of twelve roots: rows of small diagrams as on the printed page, labeled with degrees, note names or plain dots (the root hollow, as printed). The selected shape is shown on the whole neck (a large diagram on phones), with its barre if the handout draws one, the chord formula, the notes it plays from the lowest up, and Listen buttons for the chord and the arpeggio. On tall wide windows it stays in view while the sheet scrolls; elsewhere, choosing a shape scrolls to it, and a button leads back to the shape on the sheet. Note names keep the letter of their degree, written with two signs when needed (B♭♭ is the ♭♭7 of C).
  - The screen reopens on the last view, root and labels.
- **Exercises and warm-ups** are for playing the guitar rather than answering questions; see [below](#exercises-and-warm-ups).
- **Settings** opens as a centered dialog on wide screens and as a bottom sheet on phones, also during a quiz.
  - **Appearance** is System (the default, following the device's light or dark mode as it changes), Light or Dark. **Theme** is a set of colors with a light and a dark version: Mint (the stock look), Ocean, Ember, Iris, Graphite, or Custom, derived from a background and an accent color the player picks, with a reset. Each theme's card previews it in the current appearance, and changes apply at once.
  - In every theme the accent marks selection, correct answers and the highlighted note, the root marker and wrong keep colors of their own (wrong is a red unless the accent is one: then a rose or violet); text, lines and markers keep their contrast (see [REDESIGN.md, section 11](docs/design/REDESIGN.md#11-themes)). The palette is cached with the settings it belongs to: when they still match, the next start paints the theme before the app loads; otherwise it shows Mint until the app has applied the theme.
- **Quizzes:**
  - The header shows a round strip, correct and wrong counts, a countdown ring when timed, and a sound toggle.
  - In two panes the neck, staff or text is on the left (the neck up to 1160 px wide) and the question, answers and feedback are in a column on the right. After an answer the solution is drawn on the same neck and Continue stays at the bottom of the column; when the feedback is longer than the window, the page scrolls it into view above Continue. In one column the feedback follows the question, with Continue pinned to the bottom of the screen.
  - Fretboard topics add a Listen button that plays the answer: one note, both notes of an interval, a scale, a strummed chord or an arpeggio. A measure plays in its rhythm, each note held for its value and rests silent; Module 5's rhythm topics count in one measure of clicks and click every count, louder on the main beats, at the meter's tempo: 80 quarter notes a minute, 60 dotted quarters in 6/8 and 60 half notes in ¢. A new Listen, a new round or leaving the screen stops the sound. Listening questions (three topics of Module 1, Counting Eighths, Dots and Ties) put Listen in the question, to hear before answering, and draw their four choices as short melodies or one-measure rhythms, named for screen readers in words; Time Signatures draws its four barrings of a line the same way, every value at the same place in each.
  - Keys 1–9 pick the matching answer; with a mouse, the answers show their number keys. On the neck, the arrow keys move and Enter selects. Enter or Space continues after an answer, and in automatic mode skips the wait. Each new question takes the keyboard focus, so a screen reader reads it and Tab goes on to the answers or the neck; answering on the neck round after round keeps the focus there.
  - Opening Settings mid-quiz pauses the timer and any automatic advance.
  - Results compare the score with the previous best and last play, list each missed round with what it asked about and the right answer, and offer Play again, Lesson and Back to course. They also say when something could not be saved. After misses, Review these N replays the missed questions once each, without changing scores. After a perfect score, the next recommended topic is offered.
- **Lessons:** in two panes, the step list, explanation and Previous/Next are on the left and the diagram, fretboard and Listen buttons in a panel on the right; in windows up to 800 px high the step list is a row of numbers, so the text has room. In one column, there is a step strip and a sticky Previous/Next bar. The ← and → keys change steps (inside the fretboard explorer they move its cursor).
- **Notation** is drawn in the app's colors, without a white card: staff lines in a quiet grey, notes in the text color, a highlighted note in the theme's accent color with a ring and a bold label. Tabs draw their six lines like the fretboard's strings, named E B G D A E from string 1 at the top (or in solfège), with the played string lit. Staves grow with the room they have, about twice as large in the lesson panel.
- **Back and reload:** the browser's Back button (the back gesture on phones) closes an open dialog, or returns to Home from any screen, where it was scrolled to; reloading keeps the screen, starting its quiz or lesson again. If a screen fails, a message offers Home or a reload instead of a blank page, and saved progress is untouched.
- **Stats** shows totals (plays, average, topics played, due for review) and one table per module; scores under 60% are marked "low". With exercises practiced, it also shows the time on the guitar in the last 7 and 30 days and, for each exercise, a chart of the tempo of each part day by day with its goal: a filled point is a clean try, a hollow one not yet. There are no streaks and no targets for time.
- **Phones:** a selectable fretboard splits into frets 0–6 and 7–12, so each fret is a large touch target, and a staff to read stays in view above both halves. Wherever a neck is drawn narrower than 500 px (phones, lesson cards side by side), it shows only the frets around its notes, numbered, so the labels stay readable.

## Module 1

Nine topics take a complete beginner from sound to a first written melody, in Portuguese and English. Each has a six-step lesson, whose last step is something to play on a real guitar, and a ten-round quiz drawn evenly from three or four kinds of question.

| Topic | Practice |
| --- | --- |
| From Sound to Paper | Follow a melody up and down on the staff; hear four notes and pick their drawing; find the highest and lowest of four notes, and of four places on the neck |
| Note Names | The seven names in order: the next one up or down, a missing one, one skipped; letters and solfège in both directions |
| Strings and Tuning | Name the highlighted string, name open-string notes, find the string tuned to a note, and tap the place that a tab shows |
| The Staff: Lines and Spaces | Name a note's line or space, find the note on a line or space, and tell a step from a skip |
| Treble Clef and Landmark Notes | Name notes from three landmarks that are also open strings (G, B and high E), find a named note, and match the landmarks with their strings |
| From the Staff to the Neck | E4 to G5 in first position: name a written note, tap it on the neck, and find the written note for a string and fret |
| How Long Notes Last | Name whole to sixteenth notes, say how many beats each lasts, pick the figure for a length, and count how many of one fit in another |
| Beat and Measure | In 4/4 with whole, half and quarter notes: the beat a note starts on, the value that completes a measure, the one measure that adds up to four, and a rhythm heard |
| First Melodies | Short melodies on strings 1 to 3: name and tap the ringed note, say which note sounds on a given beat, and pick the notation of a melody heard |

Names wait until direction and distance are clear, and the staff is read from landmarks instead of a memorized list of lines and spaces. Bass and alto clefs, the piano keyboard, sixty-fourth notes and the properties of sound, which the first version taught, are gone: a guitarist does not need them to start reading. Scores and answers of topics that no longer exist stay stored and exported, and questions that still exist keep their IDs, so their history goes on.

Staff notes follow standard guitar notation, which is written one octave above the sounding pitch. The bottom line (E) is therefore the 4th string at fret 2, the landmarks G, B and E are the open 3rd, 2nd and 1st strings, and Listen plays every example an octave below what is written.

## Module 2

All six topics of the fretboard module are available in Portuguese and English, each with a six-step lesson and a ten-round quiz. Every lesson ends with a short exercise to play on a real guitar. The Intervals, Scales and Staff, Tab and Rhythm lessons have listen buttons that play each example.

| Topic | Practice |
| --- | --- |
| Natural Notes on the Neck | Name a marked position or a tab number, and tap a requested note on a given string (highlighted on the neck), frets 0–12 |
| Sharps and Flats | Name the frets between natural notes (with both spellings); name the note one or two frets up (with sharps) or down (with flats); find a sharp or flat on a string; read sharps and flats on the staff |
| Octaves on the Neck | Tap the octave two strings over (two frets up, or three when crossing the 3rd and 2nd strings); tap the same pitch on the next string; classify two marked positions as one octave, two octaves, the same pitch or different notes |
| Intervals | Name the interval between a root and a marked note; tap a requested interval on a given string; name the interval between two spelled notes, such as C → E♭ (minor 2nd to octave) |
| Major and Minor Scales | Name a degree of a major or natural minor key, with its whole/half-step pattern as a hint; tap a degree above a marked root; identify a scale from its notes among its parallel and relative scales |
| Staff, Tab and Rhythm | Tap every position that plays a written note; match a staff note to its tab fret, at any of the places it is played; read how long a note lasts in a 4/4 measure shown as staff and rhythmic tab |

The fretboard is interactive. Positions can be selected with a pointer, or with the arrow keys, Home, End and Enter. Answers that need a position are given by tapping the board. After each answer, the feedback shows the position as tablature and as written notation. The Natural Notes lesson includes an explorer: select any position to see its name, tab and written note, show every natural note, or highlight one note everywhere it appears. The board accepts labeled markers in several highlight colors, which Modules 3 and 4 use for roots, degrees, chord shapes and arpeggios.

Each quiz deck draws evenly from its question types. Answers are checked on screen; there is no microphone grading.

## Module 3

Four topics on triads are available in Portuguese and English, each with a six-step lesson and a ten-round quiz. Lessons label every shape with its degrees (R, 3, ♭3, 5, ♭5, ♯5) and can play it as a chord or an arpeggio.

| Topic | Practice |
| --- | --- |
| Building Triads | Spell the 3rd or 5th of a chord; identify major, minor, diminished or augmented from the notes; choose the chord symbol; tap a missing 3rd or 5th above a root |
| Inversions and String Sets | Tell root position from the 1st and 2nd inversions by the bass note; name the degree of a marked note; tap the root of a shape; name the chord from its three notes, against the chords one gets by taking the 3rd or the 5th for the root |
| Triad Arpeggios | Complete an ascending or descending arpeggio; name a marked degree; tell major from minor with the roots marked; move a shape to a new root |
| Triads in Progressions | Name the chord on a degree of a major key, among chords of the same quality; transpose I–IV–V, I–V–vi–IV and ii–V–I; choose the voicing that moves least; find the common tone; tap the root of a degree's chord |

Triad voicings and arpeggio shapes are generated and tested rather than copied: every chord tone appears once, the inversion follows the lowest note, frets stay within 0–12, and introductory arpeggios skip no strings and stretch at most three frets. Chord symbols use letter names in both languages, following Brazilian practice in Portuguese (C, Cm, Cm(♭5), C(♯5)) and American practice in English (C, Cm, C°, C+). Degrees are written I, IIm, IIIm, IV, V, VIm, VIIm(♭5) in Portuguese and I, ii, iii, IV, V, vi, vii° in English.

## Module 4

Four topics on seventh chords (tetrads) are available in Portuguese and English, each with a six-step lesson and a ten-round quiz.

| Topic | Practice |
| --- | --- |
| Building Seventh Chords | Spell any tone of maj7, 7, m7, m7♭5, °7, m(maj7) and maj7♯5 chords; identify a quality from its notes; match a symbol to its degrees; name the one degree that changes between two chords; tap the 7th above a root |
| Seventh-Chord Voicings on Strings 6, 5 and 4 | Name a voicing's degree order (1–7–3–5, 1–5–7–3 or 1–3–5–7); name a marked degree; tap the 3rd or the 7th of a shape; identify a shape's quality |
| Seventh-Chord Arpeggios | Complete an ascending or descending arpeggio; name a marked degree; identify a quality with the roots marked; move a shape to a new root |
| Seventh Chords in Progressions | Name the chord on a degree of a major key; transpose ii–V–I; resolve the 7th of one chord to the 3rd of the next; find the closest next chord tone; name the degree a phrase lands on |

The voicings are the four rows of the teacher's handout (*Tétrades*, also drawn in Reference): the root is always the lowest note, played on string 6 (1–7–3–5 on strings 6–4–3–2), string 5 (1–3–5–7 and 1–5–7–3 on 5–4–3–2) or string 4 (1–5–7–3 on 4–3–2–1). The quiz leaves three shapes of the 1–3–5–7 row out: m7 and 7, which the handout redraws by hand without the fifth, and °7, which needs a six-fret stretch. Reordering the upper notes does not make an inversion. Shapes are generated and tested: each chord tone appears once, frets stay within 0–12 and voicings span at most five frets; skipped strings must be muted. Symbols follow Brazilian practice in Portuguese (C7M, C7, Cm7, Cm7(♭5), C°, Cm7M, C7M(♯5)) and American practice in English (Cmaj7, C7, Cm7, Cm7♭5, C°7, Cm(maj7), Cmaj7♯5).

## Module 5

Module 5, reading on the guitar, has ten topics in Portuguese and English ([roadmap](docs/ROADMAP.md#module-5-reading-on-the-guitar)), each with a six-step lesson that ends with an exercise on a real guitar, and a ten-round quiz. All pitches are written guitar pitch.

| Topic | Practice |
| --- | --- |
| Low Notes — Ledger Lines Below | Name E3–D4 (ledger lines C, A, F going down; spaces D, B, G, E), against the notes one ledger line or space away; tap a low note, sharps and flats included, anywhere on frets 0–12; tell octaves apart: where a note is played in first position, against the same letter's other octaves |
| First Position | Tap any note from E3 to G♯5 in first position (frets 0–4; B4 on the open 2nd string or string 3, fret 4); name the finger, one per fret; read a four-note phrase on the staff alone and tap its ringed note |
| Rests | On which beat a ringed note starts after rests; choose the count, silent beats in parentheses ("1 (2) 3 4"), against one or two miscounts together; which rest completes the measure in place of a "?"; which rest is ringed (the whole rest hangs from the 4th line, the half rest sits on the 3rd). One or two 4/4 measures of first-position notes on the staff alone; the feedback writes the counts under the measure and plays it in rhythm with a click on each beat |
| Counting Eighths | On which count a ringed note starts ("2", "2 e" / "2 &", among four neighboring counts); choose the count, every beat written and the offbeat only where something starts ("1 (e) 2 3 4"), against one or two misreadings; listen and pick the notation among four drawn measures that each sound different. Eighths beamed in pairs per beat, eighth rests on the beat and on the "e"; the lesson ties the count to alternate picking, down on the numbers and up on the "e" |
| Dots and Ties | How many times you pick (a tie is one sound, picked once; up to three ties, over the barline too); on which count the ringed note starts after dotted values and ties; choose the count ("1 2 e 3 4" for a dotted quarter and eighth); listen and pick a dotted, tied or plain writing, never a dotted value beside the same tie. Dotted halves and quarters only; every tie lands on a beat; the lesson shows the tie in tab, syncopation written with a tie, and a tie beside a slur |
| Time Signatures | Where the bar lines go: a line in 2/4, 3/4, 4/4, C or ¢ drawn on one staff without bar lines, against four drawn barrings of the same values (the line ends with a full measure, so a pickup is what is left at the start when counting back); which time signature goes in the box: measures with bar lines and a "?" in place of the signature, 2/4, 3/4, 4/4 or 6/8, 3/4 told from 6/8 by the beaming (pairs or threes) and by where values and rests fall, not by dotted quarters or lone eighths, which appear in both; on which count of 6/8 a ringed note starts, among all six counts, pickups counted from where they fall. Wrong barrings are real misreadings (a pickup counted from 1, ¢ read as 2/4, the bottom number taken as the beats, a dot read as nothing…, some counted back from the end, so the last measure alone does not decide), drawn only where no beam is cut, and a wrong pick is told what it misread; the lesson covers the two numbers, C and ¢, 6/8 in two, 3/4 or 6/8, pickups, and the same six eighths accented in 3/4 and in 6/8 |
| Key Signatures | Under up to four sharps or two flats: which note a line or space really is, and tap it in first position, often in another octave than the one the sign is written in; which of four major and minor keys has a signature; how many notes of a line the signature changes |
| Accidentals in the Measure | Name or tap a ringed note after signs earlier in its measure: a sign lasts to the barline, on its own line or space only, a natural cancels it, a tie carries it over the barline; which sign, if any, a note needs to sound as named. In keys of up to four sharps or two flats, with some courtesy signs in parentheses |
| High Notes, 8va and the Clef with an 8 | Name G5–E6 (ledger lines A, C, E going up); tap a high note on frets 0–12; under an 8va, play an octave higher (written C5–E5, tapped as C6–E6 on string 1, frets 8–12); on the treble clef with an 8 below, play as written. All three are asked in the same words, so the sign on the staff decides |
| Fifth Position | Find any note from A3 to C6 on frets 5–8, stretching to fret 4 or 9 for the four notes they do not have (C♯4, F♯4, B4, G♯5); which finger plays it, stretches included; which position holds a whole phrase without moving the hand (only first, only fifth, both or neither); tap a ringed note of a phrase |

Notes between the naturals are spelled as common keys spell them (F♯, C♯, G♯, B♭, E♭). The quiz draws an 8va bracket and the treble clef with an 8, a measure on the staff without its tab (which would give the answer away), and tints first position on the neck. The 8va and clef-8 questions are answered by tapping the neck: a list holding both the written note and its octave would show which pair to pick. In Low Notes' octave questions every choice plays a different pitch. A First Position deck asks about each note and each phrase once. Screen readers hear where a staff question's note sits ("on the 2nd ledger line below the staff, with a sharp"), its octave sign, or which note of a phrase is ringed, without its name; the same description names Module 2's staff questions.

## Module 6

Module 6, reading real charts, has nine topics in Portuguese and English ([roadmap](docs/ROADMAP.md#module-6-reading-real-charts)), each with a lesson that ends on the guitar and a ten-round quiz. Home suggests it after Modules 3 to 5.

| Topic | Practice |
| --- | --- |
| Counting Sixteenths | On which count a ringed note starts ("2 e" is the second sixteenth of beat 2; in Portuguese, "2 i"); listen and pick the notation among four drawn measures; tap the rhythm. Four sixteenths, an eighth with two sixteenths both ways round, and sixteenth rests, in 4/4 and 2/4 |
| Dotted Eighths and Syncopation | The same three kinds of question on the dotted eighth with its sixteenth, both ways round, sixteenth–eighth–sixteenth, and ties from the last sixteenth of a beat into the next |
| Triplets | The same three on eighth triplets, with a rest or a longer note inside, and quarter triplets, against notes split in two and in four |
| Swing and Shuffle | Where a ringed note sounds in a line with or without the swing mark; listen and pick the rhythm and whether it was swung; tap the line as it is marked |
| Accents, Staccato and Muting | How the mark of a ringed note says to play it (accent, staccato, tenuto, palm mute, muted note, let ring); which notes of a line a mark covers, by their counts; listen and pick the marks among four drawings of the same notes |
| Slurs, Slides and Bends | How many times the picking hand plays, with ties, hammer-ons, pull-offs and slides; how a ringed note is sounded, with the letters h and p left out so the direction has to be read; which fret a bend must sound like, tapped on the neck |
| Chord Symbols and Slashes | Which chord sounds at a ringed slash, where a symbol lasts until the next one, over bar lines too; how many times a written rhythm is strummed, with ties and rests; the lowest note of a chord, slash chords among plain ones; what free slashes, written strums, N.C., % and a power chord ask for |
| Repeats and Jumps | In charts with repeat signs, first and second endings, D.C., D.S., Fine and Coda: the order the measures are played in, how many that makes, which measure comes next after one played for the first, second or third time, and what each sign asks for. Wrong orders come from misreading one sign, and the feedback says which one |
| Reading a Whole Chart | Eight short charts with a melody in first position, chord symbols, a key, and repeats or jumps: where a ringed note is played, which chord goes with it, on which count it starts, and which measure comes next |

**Tapped rhythms.** Some questions of the rhythm topics are answered by tapping: after a measure of clicks, tap where each note starts, on the screen or with the space bar. The result shows each tap on or beside its note. A steady delay is forgiven, two tries are given and one good one is enough. **Charts** can be heard after answering and in the lessons: Listen plays the repeats and jumps as written, and a light follows the measure.

## Exercises and warm-ups

The metronome icon on Home opens 44 exercises in seven sections: sight-reading, fretting hand, picking hand, arpeggios and sweep, chords, scales and the neck, rhythm and time. The decisions behind them are in [docs/design/PRACTICE.md](docs/design/PRACTICE.md).

- **The list** shows what each exercise is for and its labels: technique, level, time, warm-up, and the styles that use it most. A search and filters narrow it, and are kept for the next visit (the search only while an exercise is open). **Pick one for me** chooses at random from what is listed, more often what was not practiced lately or what the quizzes were missed on, and leaves out the last three.
- **An exercise** has one or more parts, each with a tab that shows the rhythm above the numbers (count, beams, and how many notes each click holds where that is the point) and the strokes, fingers and chord degrees below, with the staff above it if wanted. Listen plays it; Play along counts in and loops it for about 20 seconds with a line that follows the sound, with only the clicks or with the notes too, whole or one measure at a time. It then asks whether it was clean: the tempo goes up a little after a clean try and down after two misses. The best clean tempo of each part is kept. *Two chords, one minute* counts chord changes against the clock instead.
- **Sight-reading:** four exercises whose four-measure lines are new each time: rhythm on one note, melodies in first position, melodies with a key signature, and fifth position. Only the staff is shown, and the line is played once, to the click alone; then its tab appears, it can be heard, and the player says whether it was right. Only the first time through counts for the tempo; after that, the line is practice. Notes missed in the quizzes come up more often in the melodies.
- **In any key:** the five shapes of the teacher's triad sheet, major and then minor, and six scale shapes, played from a root the player chooses or draws. The staff spells each key the way it is written.
- **Session** plans 10, 20 or 30 minutes to follow: a warm-up, one skill, a block of sight-reading (from 20 minutes, and it can be turned off), another skill (in 30 minutes, or in 20 without the reading) and music, with the time of each block in proportion to how teachers divide a short session. Choose the skill, the level and whether you play with a pick or the fingers; it proposes the exercises, again leaning toward what was not practiced lately, and one that does not suit can be swapped before it starts, where there is another of its kind. It then moves on by itself, with a sound and the next block's name, but lets a try and its question finish first. It can be paused, skipped ahead or left, and it waits where it was, also after a reload or in another tab; in the Windows app, closing the window pauses it. At the end it lists what was practiced and keeps a note for next time, shown before the next session.
- **Metronome:** 30–240 bpm, 2–7 beats, up to four clicks a beat, tap tempo, and clicks on 2 and 4 or only on 1.
- **Free play** is a clock and a place for notes. The clock goes on while another screen is open, for three hours at most.
- The screen stays awake while something plays, where the browser allows it. The app does not listen to the guitar here: the player says how a try went.

The tabs were checked by tests and reviews, not yet on a real guitar.

## Tuner

The tuner (in the header of the home screen) checks standard tuning (E A D G B E, A = 440 Hz) through the microphone:
- It names the nearest open string on a large readout and whether to tighten or loosen it.
- It shows a cents meter with ticks; within ±5 cents counts as in tune. The readout keeps its size while idle, so nothing moves when listening starts.
- Each open string can be played as a plucked reference tone, synthesized within 1 cent of the target. On wide screens the six strings are a list beside the readout, and the string being heard is outlined.

Pitch detection uses the YIN algorithm with the browser's voice processing turned off. Audio is analyzed on the device and never recorded or sent, and the microphone is released when the tuner is left or its window or tab is hidden. The microphone needs a secure page (HTTPS or localhost) and the player's permission. An unplugged electric guitar is quiet, so an amp or audio interface works best.

## Desktop app (Windows)

A Tauri build runs the same app in its own window (`src-tauri/`).
- **Window:** frameless, with Windows 11 caption buttons drawn by the app in the top-right corner (Minimize, Maximize/Restore, Close). The top bar and the window margins drag the window, and double-clicking them maximizes. The design and its decisions are in [docs/design/DESKTOP.md](docs/design/DESKTOP.md).
- **Tray:** closing the window hides it to the tray; the first time, a short note says so. After five minutes hidden, the window and its web view are destroyed, so the idle app uses about 5 MB instead of about 180 MB. Clicking the tray icon rebuilds it in under a second.
- **Tray menu:** Open musicgame; Continue: ‹topic› or Up next: ‹topic› (the recommended topic, disabled during a quiz, on an exercise and in a session); Tuner; Start with Windows; Quit. It follows the app's language, and the tray icon follows the taskbar's light or dark theme.
- **Start with Windows** is off by default. When on, the app starts in the tray without a window. It can be switched in the tray menu or in Settings.
- **Other behavior:** a second launch brings the running app forward, and the window remembers its size, position and maximized state.
- **Storage:** separate from the browser version. Settings → Progress exports and imports scores, answer history and practice to move them between the two.

Build it on Windows with Node.js 22, Rust (stable, MSVC) and the Visual Studio C++ build tools; WebView2 ships with Windows 11.

```sh
npm run desktop:dev     # the app with live reload
npm run desktop:build   # a per-user installer in src-tauri/target/release/bundle/nsis/
npm run desktop:icons   # render the app and tray icons from src-tauri/icons/source/*.svg
```

The installer is about 1.8 MB. It installs per user, without administrator rights.

## Settings and progress

All settings live in one sheet, opened from the header of the home screen or during a quiz.

- English or Portuguese, starting with whichever the browser or Windows prefers (English when neither is); letter names, solfege, or both. The lessons of Modules 1 and 2 are written with letters in English and solfège in Portuguese, and switch to the other names when only those are chosen (Note Names, which teaches both, always shows both).
- Fixed note-name mapping: C = Dó/Do and B = Si (PT) / Ti (EN). Note Names uses the question's requested format so the answer is not revealed by the notation preference.
- Automatic advance after a right answer, with a configurable 0.5–2 second delay, or manual Continue. A miss or a timeout always waits for Continue, so its explanation can be read.
- Untimed practice, or 15-second Easy, 8-second Medium, and 4-second Hard rounds. Difficulty changes the time limit, not the question bank. A timeout counts as incorrect and the next round receives a fresh timer. Rounds count down to a deadline, so a busy or throttled page cannot stretch them.
- Changing the language or notation mid-quiz keeps the rounds and redraws the questions in the new format.
- Sound effects for correct and wrong answers, timeouts and finished quizzes, on by default. They are plucked-string sounds synthesized in the browser, so the app ships no audio files. Browsers usually play sound only after the page has been clicked or tapped.
- Local best/last scores, completed play counts, and per-play date/difficulty history.
- Progress: Export progress… saves scores, answer history and practice (tries, tempos, sessions and free play with their notes) as one `.json` file (settings stay per device); Import progress… merges such a file after a confirmation. Importing never replaces anything: play histories are combined by date, best scores keep the higher value, the more recent record of each question wins, practice is combined by date, and importing the same file twice adds nothing. Use it to move progress between the browser and the desktop app.
- Stats shows total plays, the overall average and topics played. Each module lists every topic's plays, average, best and last score, with low scores highlighted, and the number of questions due for review. Per-topic and global resets ask for confirmation, clear the answer history too (also for topics never finished), and preserve settings. The global one also clears the exercise history, which the list of exercises can clear on its own; sessions and free play are deleted one by one.

Progress lives in `localStorage` under `musicgame.scores`, with settings under `musicgame.settings`. Every answer is also recorded per question under `musicgame.attempts`: times seen, times correct, current correct streak, last result, average answer time and a Leitner box (1–5). A correct answer moves a question up a box if the question was due; answered early, it stays in its box and its wait starts again, so playing a topic many times in one day does not count as remembering it for weeks. A miss or timeout sends it back to box 1. Review weak spots uses the box to schedule questions: box 1 is due at once, then after 1, 3, 7 and 14 calendar days. Existing scores from before play-history support are preserved; averages use only plays with recorded history. Saved settings with unknown values fall back to the defaults, and malformed saved scores or answer records are skipped rather than trusted. There is no account or cloud sync. Leaving an unfinished quiz does not record a score, and any pending automatic advance is cancelled.

The practice section keeps its tries, tempos, timed sessions and free play under `musicgame.practice` (200 tries per exercise, and all of the last month's up to 1,000), the timed session under way under `musicgame.practiceTimed`, the free play under way under `musicgame.practiceSession`, and how it was last left under `musicgame.practicePrefs`. A try made while one of the two clocks runs is marked with it, so its time is counted once.

Expanded module sections are stored separately under `musicgame.modules`. Score resets preserve this preference.

If browser storage is blocked or full, the app still works, but settings, scores and module sections are not saved between visits; the results screen says so.

## Development

Use Node.js 22 (also used by CI) and npm.

```sh
npm install
npm run dev
```

The development server uses port 5173. To preview a production build:

```sh
npm run build
npm run preview
```

Run all checks:

```sh
npm run check
```

Individual commands:

```sh
npm run typecheck
npm test
npm run test:watch
```

Tests use Vitest and React Testing Library. They cover:

- Quiz flow: timeouts and the next round's timer, deadline-based countdowns, pausing behind Settings, automatic and manual advance, cancelling pending work on exit, completion and restart.
- Question banks: validity in both languages and all notation modes, balanced decks, independent checks of the musical answers (positions, intervals, scale and chord spellings, inversions, harmonized scales, voice leading) and plausible distractors.
- Chord theory and shapes: formulas, spelling, symbols, voicings and arpeggio shapes.
- Review: Leitner scheduling, unscored sessions, Review these N and rebuilding questions from their IDs.
- Audio: the synthesized reference tones are tuned within 1 cent; the microphone is released if audio setup fails.
- Fretboard: pointer and keyboard selection, the frets shown where there is little room, its description for screen readers, and the written-pitch guitar mapping.
- Exercises: every pattern adds up and is playable as marked, the named notes are those in the tab, the loop player keeps time and changes tempo without a jump, and what each try changes.
- Storage: score and history compatibility, malformed records, invalid settings and blocked storage.
- Navigation: Back, reload and dialogs in the browser history, and the error screen.
- The menu's module sections, Stats resets, and where the focus goes in dialogs, between screens and between rounds.
- Notation: VexFlow draws to SVG in jsdom, which checks values, bar lines, widths and labels.
- Texts: both languages have the same strings, and lesson copy follows the chosen note names.

How the notation looks is still checked by eye in a real browser, since jsdom has no layout. GitHub Actions runs type checking, tests and a production build on pushes and pull requests, and the desktop shell's Rust tests on Windows when `src-tauri/` changes. Run those locally, after `npm run build`, with `cargo test --lib` in `src-tauri/`.

## Project structure

```text
src-tauri/               Desktop shell (Rust): tray, window lifecycle, autostart, icons
scripts/render-icons.mjs Renders the desktop icons from their SVG sources
src/
  audio/                 Plucked-string synth, the loop player of the exercises and metronome
                         (loop.ts), pitch detection and tuning math
  desktop/               Desktop-only pieces: tray bridge, caption buttons, autostart setting
  curriculum.ts          Module order, game membership, upcoming topics and practice order
  components/            Shared UI, notation, rhythm and fretboard diagrams
    Fretboard.tsx        Display and interactive fretboard with labeled markers
    FretboardExplorer.tsx  Free exploration of positions, names, tab and staff
    MeasureNotation.tsx  A 4/4 measure over rhythmic tab, or a line of measures in any meter with
                         rests, dots, ties, a pickup and the counts, wrapped one measure per line on phones
    notation.ts          Shared VexFlow drawing: colors, rings, tab strings, scaling, line layout
    Stage.tsx            The two-pane quiz layout and notation sizing in its left pane
    ErrorBoundary.tsx    The message shown in place of a screen that failed
  games/index.tsx        Lazy-loaded game registry
  games/DeckQuiz.tsx     Quiz runner for a topic's deck or a review across topics
  games/fretboard/       Shared fretboard quiz: question model, balanced decks, renderer
  games/module-one/      Module 1 question banks, one file per topic
  games/module-two/      Module 2 question banks
  games/module-three/    Module 3 question banks
  games/module-four/     Module 4 question banks
  games/module-five/     Module 5 question banks (reading on the guitar)
  games/module-six/      Module 6 question banks (reading real charts)
  lessons/index.ts       Lazy-loaded lesson registry
  lessons/               Module 1–6 lessons
  review/                Review weak spots: topic registry, deck builder and session screen
  hooks/                 Quiz rounds, progress, timers, microphone pitch, translations, and the
                         current screen in the browser history (useRoute.ts), with its scroll
                         position and focus (screen.ts)
  i18n/                  Shared UI strings
  music/                 Notes, rhythm, guitar positions, intervals, scales, chords,
                         chord shapes and harmonized scales
    timing.ts            When notes and rests start and end: meters, onsets, counts, triplets, swing,
                         rest rules, playback schedules
    tapping.ts           Judging a rhythm tapped along to clicks
    chart.ts             Guitar charts: chords, repeats and jumps, the order they are played in, their sound
  practice/              Exercises and warm-ups: the pattern text and its tab, the pages, the
                         timed sessions, the metronome and free play
    library/             The exercises, one file per section
  store/                 Browser-local scores, answers and practice, and safe storage access
  styles.css, styles/    Design tokens (styles/base.css) and one stylesheet per screen
  test/                  Test environment setup and helpers
```

To add a topic, register its ID in `src/types.ts`, its title in both i18n dictionaries, its game and lesson in their registries, and its question pool in `src/review/registry.ts` (one line), so its questions can be reviewed and redrawn when the language changes. Assign it to exactly one module in `src/curriculum.ts`; the menu uses that membership, while Stats lists all registered game IDs. Fretboard topics only need a question bank: `FretboardQuiz` shows any `FretboardQuestion` deck. Quizzes run on `DeckQuiz` and `useQuizRound`, which handle answers, timeouts, pausing, advancing, score recording and Review these N. Keep question generation independent from presentation, give every question a stable, language-independent ID, and add gameplay tests for new behavior.

Games and lessons load on demand. VexFlow is imported with only its Bravura music font. It is the largest chunk, about 570 kB (160 kB gzipped), and is not part of the initial menu download; on a first visit it loads after Home is on screen, for the picture in the welcome band. Starting any quiz loads every question bank (about 370 kB, 126 kB gzipped), because review and mid-quiz language changes rebuild questions from their IDs.

## Current status

All six modules are playable: 42 lesson/quiz pairs in Portuguese and English. Beside them, the [exercises and warm-ups](#exercises-and-warm-ups) have 44 exercises.
- Module 1: nine first-steps topics, from sound to a first written melody.
- Module 2: six fretboard topics, from the natural notes to staff, tab and rhythm.
- Module 3: four triad topics.
- Module 4: four seventh-chord topics.
- Module 5: ten reading topics (low notes, first position, rests, counting eighths, dots and ties, time signatures, key signatures, accidentals in the measure, high notes with 8va and the clef with an 8, fifth position).
- Module 6: nine topics on reading real charts (sixteenths, dotted eighths and syncopation, accents and muting, triplets, swing, slurs, slides and bends, chord symbols and slashes, repeats and jumps, a whole chart).

Review weak spots (Leitner-scheduled, per module) and Review these N are implemented, and fretboard feedback can play its answer. Answering by playing into the microphone waits for the tuner to be tested on real guitars, and an accuracy map grouped by note is still open; see the [roadmap](docs/ROADMAP.md#practice-features-across-modules). A visible play-history view and syncing progress between devices are other possible extensions.

The next step is testing with learners, on real guitars and on phones. The chord shapes were compared with the teacher's handouts on 2026-12-07: Module 4 now quizzes the handout's seventh-chord voicings, and Reference draws both handouts; see the [roadmap](docs/ROADMAP.md#2026-12-07-reference-screen-and-the-handouts-compared).

Rhythm examples use a quarter-note beat; the displayed beat counts are not universal across all meters. English rhythm names follow American terminology.
