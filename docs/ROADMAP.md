# Guitar curriculum roadmap

Updated 2026-12-22. Guitar and electric guitar are the primary instruments for this project.

## Original plan and present scope

The README at commit `09d4ca7` planned **four modules**: complete the remaining six topics of module 1, then build modules 2–4. It did not specify the topics of those later modules. The sequence below is a new proposal based on the guitar focus and the two teacher handouts reviewed on 2026-09-22.

| Module | Focus | Status |
| --- | --- | --- |
| 1 | First notes on the staff and the guitar: from sound to a first written melody | Nine bilingual lesson/quiz pairs available, rebuilt on 2026-12-22; see [below](#2026-12-22-module-1-rebuilt-around-the-guitar) |
| 2 | Guitar fretboard, intervals and scale foundations | Interactive fretboard and six bilingual lesson/quiz pairs available |
| 3 | Triads, chord shapes and triad arpeggios | Four bilingual lesson/quiz pairs available |
| 4 | Tetrads/seventh chords, four-note arpeggios and harmonic application | Four bilingual lesson/quiz pairs available |
| 5 | Reading on the guitar: notes above and below the staff, positions, rests, counting, meters and key signatures | Ten bilingual lesson/quiz pairs available, built in three phases; see [Module 5](#module-5-reading-on-the-guitar) |
| 6 | Reading real charts: sixteenths, triplets, technique marks, chord symbols and road maps | Nine bilingual lesson/quiz pairs available; see [Module 6](#module-6-reading-real-charts) |

All six sections can be expanded or collapsed independently, and the browser remembers the selection. In one column, only the module of the suggested topic starts open. Learner and real-instrument testing is pending for every module.

## Milestones

### 2026-10-06: Module 2 foundations

1. **Interactive guitar fretboard.** Positions can be selected with a pointer or keyboard. Labeled markers can show note names, roots or interval degrees, and strings can be highlighted. The Natural Notes lesson includes an explorer that shows any position's name, tablature and written note, every natural note, or one note repeated across the neck.
2. **Six of Module 2's bilingual lesson/quiz pairs**, using the existing practice settings and score tracking:
   - **Strings and Tuning**: string numbering, tab orientation, standard tuning, checking the tuning at the 5th fret (4th fret on string 3), and open strings on the staff.
   - **Natural Notes on the Neck**: semitones per fret, counting up from the open string, the octave at fret 12, and landmarks on the E strings.
   - **Sharps and Flats**: the frets between natural notes, a sharp as one fret up and a flat as one fret down, two names for one sound, accidentals on the staff, and a chromatic exercise on the 6th string.
   - **Octaves on the Neck**: the octave at fret 12, octave shapes two strings over, the extra fret when crossing the 3rd and 2nd strings, the same pitch on two strings, and an explorer with every octave highlighted.
   - **Intervals**: semitone distances, interval number and quality, interval shapes across strings, major against minor 3rds, and degrees leading to triads. Listen buttons play every example with the plucked-string synth.
   - **Major and Minor Scales**: the whole/half-step patterns, scale degrees, a three-notes-per-string shape that moves to other roots, the natural minor, and relative scales.

   Each lesson ends with a short exercise to play on a real guitar.
3. **Guitar notation correction.** Fretboard and tab feedback treat the treble staff as written guitar pitch, one octave above the sound. Module 1 lessons that named guitar positions were corrected to match. For example, the E on the bottom line is the 4th string at fret 2, and the open 1st string is the E in the top space.

### 2026-10-15: the remaining modules and spaced review

1. **Staff, Tab and Rhythm** completes Module 2. It covers written notes that can be played in several places, tab with rhythm stems, and counting 4/4 measures with whole, half, quarter and eighth notes.
2. **Module 3**, with four topics on triads; see [Module 3](#module-3-triads-and-arpeggios).
3. **Module 4**, with four topics on seventh chords; see [Module 4](#module-4-tetrads-and-harmonic-application).
4. **Review weak spots** and **Review these N**, scheduled with Leitner boxes; see [spaced review](#spaced-review-of-weak-notes).
5. **Listen in feedback.** Every fretboard question can play its answer: one note, an interval, a scale, a strummed chord or an arpeggio.
6. **Shared quiz engine.** Modules 2–4 share one fretboard quiz (`src/games/fretboard/`) and one chord-theory module (`src/music/chords.ts`). Every question has a stable ID, so a running quiz is redrawn when the language or notation changes.
7. **An audit of all existing content and code.** It enumerated every generated question in both languages and all notation modes and checked each answer independently; no wrong answers were found. It led to fixes in these areas:
   - the tuner's reference tones, which were up to 8 cents sharp;
   - timers that a stalled page could stretch, or that ran behind the Settings sheet;
   - microphone release after a failed audio setup;
   - accessibility of the reset dialog;
   - handling of malformed saved data;
   - several Portuguese and English wording errors;
   - distractors that gave answers away in Modules 3 and 4.

8. **Desktop app for Windows** (2026-10-16). A Tauri build has a frameless window with the app's own caption buttons, and lives in the tray: about 5 MB when idle, with the window rebuilt on demand. It also has a tray menu, starting with Windows, and progress export/import to move scores and answer history between the browser and the desktop app. See the README and `docs/design/DESKTOP.md`.

**Next step:** test all four modules with learners, on real guitars and on phones, where the fretboard's touch targets are small. Test the tuner with real guitars and setups before starting play-to-answer. Use the feedback to refine explanations, difficulty and navigation.

### 2026-12-07: Reference screen and the handouts compared

1. **Reference**, a header icon on Home, for looking things up outside lessons and quizzes: every note on the neck (frets 0–12), and the two teacher handouts redrawn from any root, with the selected shape on the whole neck and Listen buttons. See the README.
2. **The handouts, transcribed and compared.** The scanned pages are still not in the repository; `src/music/handouts.ts` holds their shapes as data, and `handouts.test.ts` checks every printed dot of the triad sheet and the degree order of every seventh-chord voicing in all twelve keys.
   - **Arpejos de Tríades.pdf** holds the five CAGED positions of the major and the minor triad, in the order A, G, E, D, C, which is also their order up the neck. Each diagram is every chord tone within four or five frets, on all six strings, with the roots drawn hollow. Module 3's arpeggio questions use a different, smaller shape: one octave from the root, on adjacent strings.
   - **Tétrades.pdf** has four rows of seven qualities (7M, m7, m7(♭5), 7, 7M(♯5), m7M, °), all with the root in the bass: 1–7–3–5 on strings 6–4–3–2, 1–5–7–3 on 4–3–2–1, 1–3–5–7 on 5–4–3–2 and 1–5–7–3 on 5–4–3–2. In the 1–3–5–7 row the m7 and 7 shapes are redrawn by hand as R–♭3–♭7–R and R–3–♭7–R, without the fifth, and the handout marks barres on three shapes.
   - **Module 4 now follows the handout.** It matched three of those layouts but built 1–3–5–7 on strings 4–3–2–1 instead of 5–4–3–2, and added 1–7–3–5 on strings 5–3–2–1, which the handout does not have. Its layouts are now read from the handout data. The quiz leaves out the two hand-drawn shapes and the 1–3–5–7 °7, whose six-fret stretch is over the quiz's limit. The 108 dropped shapes retired 540 of the voicing topic's 1,510 question IDs; the questions on the 194 shapes it kept keep their IDs (`legacy-degree-ids.json` guards this), and the other Module 4 topics take their shapes from the unchanged 6–4–3–2 row.
3. **Answers to dropped questions are left out of review counts.** Review sessions already skipped question IDs a topic no longer builds, but Home kept counting them as due. Answer history stays one store that only answers, imports and Reset change; nothing moves or deletes records. Once the question banks have loaded, a moment after start, the app knows which questions this build asks (`src/review/eligibility.ts`), and Home, Stats and due dates count only answers to those; until then Home holds back review counts. The test is about questions, not records, so it holds for answers an import or another tab writes later, and nothing about it is saved. If the banks fail to load three times, counts are shown unfiltered for that page. Three review rounds shaped this: two earlier designs, which moved records between stores or saved a list of hidden IDs, could lose records or show stale counts when tabs of different builds interleaved. It relies on every topic building the same complete set of question IDs each time, in every language and notation, which `registry.test.ts` checks.
4. **Known gaps in stored progress, older than this work:** two tabs saving at the same moment can overwrite each other's latest answer or score (localStorage has no transactions; the Web Locks API could serialize writes); a full storage drops a new answer (since 2026-12-21 the results screen says so); importing scores can merge two plays that share a date and percentage; and importing answer history keeps, for each question, the record whose last answer is later, so a backup made on a device whose clock ran fast, or a second device used later, replaces the other record even when it has fewer answers. Combining two histories that diverged would need the player to choose, which the import does not offer yet.

### 2026-12-07: themes

1. **Appearance and themes** in Settings: System, Light or Dark, and five built-in themes (Mint, Ocean, Ember, Iris, Graphite), each with a light and a dark version, plus a Custom theme derived from two picked colors. Mint's dark version is the stock palette unchanged.
2. **Every color is a token.** The palette is derived from a canvas and an accent color (`src/theme/`); tests hold every built-in theme and fifty random custom pairs to the contrast targets, and keep the accent, the root marker and wrong apart. The design is in [REDESIGN.md, section 11](design/REDESIGN.md#11-themes).
3. **Next step:** check the light themes on real phones in daylight, and the desktop window's background in a Windows build.

### 2026-12-21: audit of the whole project

No new topics; every part of the app was read, run or measured, and what was wrong was fixed.

1. **Teaching content.** No question marked a wrong answer as right. Twenty corrections: prompts that accepted one octave while asking for any, a 4th above F written as A♯, choices that gave the answer away, phrases that did not play as described, terms used before they were explained, and wording in both languages.
2. **Review.** A question moves up a box only when it was due, so one evening of playing a topic many times no longer schedules it two weeks away.
3. **Quizzes.** A miss or a timeout always waits for Continue; the automatic delay was too short to read an explanation. Enter on the neck no longer skips the feedback. Results say what each missed question was about, and when something could not be saved.
4. **Navigation.** Back and reload stay in the app, screens open at the top, Home returns to where it was, a failed screen shows a message, and focus goes to the new screen, question or result.
5. **Small windows.** Necks narrower than 500 px show the frets around their notes instead of labels 6 px high, short windows show the lesson's steps as a row of numbers, and on phones the staff stays in view over the split neck.
6. **Desktop and tuner.** Continue in the tray works again after the window is released, and CI now tests the shell. The tuner releases the microphone when hidden.
7. **Tests that failed at random** were question banks taking longer than Vitest's 5 seconds on a busy machine; the limit is now 30.

Left as they are: after changing the language mid-quiz, the results keep the misses answered before it in the old language; and the gaps in stored progress listed under Reference above.

### 2026-12-22: Module 1 rebuilt around the guitar

The first Module 1 followed the ten topics of another site's first module, in its order. It is now a sequence of its own, nine topics long:

1. **Sound before names.** From Sound to Paper starts with what the page shows (time runs to the right, higher is higher) on the staff, by ear and on the neck. Note Names follows, with the order in both directions, since melodies go down as often as up.
2. **The guitar from the first lesson.** Strings and Tuning moved here from Module 2, before the staff, and its lesson gained a step on the frets. The staff's landmarks are three open strings (G, B and high E), and From the Staff to the Neck covers E4 to G5 in first position.
3. **Rhythm as counting.** How Long Notes Last keeps the five values the course uses and compares them; Beat and Measure counts them in 4/4, completes measures and recognizes a rhythm by ear.
4. **A melody at the end.** First Melodies reads pitch and rhythm together on strings 1 to 3.
5. **Dropped**: Staff II, Clefs, Descending Notes, Sound Properties and Keyboard Notes. What a beginner needs from them is inside the new topics; the rest does not help start reading on a guitar. Their scores and answers stay in storage and exports.

Module 1 now runs on the same question model as the other modules, so one renderer shows every quiz and review; the question model gained a staff with several notes and single rhythm figures, drawn in the question or in the answers.

## Module 2: fretboard and intervals

Establish the knowledge needed to understand chord shapes:

- Standard tuning, string numbering, natural notes and accidentals on all six strings; octave relationships and repeated notes across the neck.
- Semitones, whole tones, intervals and scale degrees, including the tuning difference between the G and B strings.
- Major and natural minor scale construction, connected to note locations rather than only memorized patterns.
- Short rhythm and reading exercises that connect staff notation, tablature and the fretboard.

Suggested games: locate a named note, find its octave, identify the interval between two positions, and build a scale from its interval pattern.

**Status (2026-10-15):** all topics are implemented, including the reading topic, Staff, Tab and Rhythm. Strings and Tuning moved to Module 1 on 2026-12-22, which leaves six.

## Module 3: triads and arpeggios

A triad has three distinct chord tones. Introduce major and minor first, then diminished and augmented. Connect each shape to its root, third and fifth, and show how changing an interval changes the chord quality.

- Play chord tones together as a chord and successively as an arpeggio.
- Explore root-position shapes and inversions on practical string groups.
- Learn major and minor arpeggios in multiple positions, then connect and transpose them.
- Apply the same notes to rhythm-guitar accompaniment and short lead-guitar phrases over simple progressions.

The teacher's **Arpejos de Tríades.pdf** is a one-page reference containing five major and five minor arpeggio diagrams. It belongs primarily here. It provides shapes; lessons should also explain their notes and degrees, and practice should vary the root/key.

Suggested games: build a triad, identify its quality, select its chord tones on the fretboard, and complete an ascending or descending arpeggio.

**Status (2026-10-15):** four topics are implemented: Building Triads, Inversions and String Sets, Triad Arpeggios, and Triads in Progressions. Shapes are generated and tested rather than copied from the handout:
- close voicings on the string sets 1–2–3 to 4–5–6, with the inversion set by the lowest note;
- introductory arpeggios with roots on strings 6, 5 and 4, skipping no strings and stretching at most three frets.

The progressions topic covers the harmonized major scale (I, IIm, IIIm, IV, V, VIm, VIIm(♭5) / I, ii, iii, IV, V, vi, vii°), I–IV–V, I–V–vi–IV and ii–V–I, transposition and common tones. The handout was compared on 2026-12-07: it teaches the five full-position (CAGED) shapes, which the Reference screen draws; these quizzes keep their one-octave shapes.

## Module 4: tetrads and harmonic application

Extend triads with a fourth chord tone. Begin with major seventh, dominant seventh and minor seventh; then introduce half-diminished and diminished seventh, minor-major seventh, and augmented major seventh.

- Learn formulas and recognize how changing one degree changes the chord.
- Explore practical voicings with roots on strings 6, 5 and 4.
- Play the same four chord tones as arpeggios across positions.
- Connect chords through small movements of individual voices and target chord tones in solos.

The teacher's **Tétrades.pdf** is a two-page chord-voicing reference. It includes `7M`, `m7`, `m7(b5)`, `7`, `7M(#5)`, `m7M` and diminished symbols, with roots on strings 6, 5 and 4. Its layouts include degree orders `1–7–3–5`, `1–3–5–7` and `1–5–7–3`. These are different voicings with the root in the bass; changing the order above the bass does not by itself create an inversion. This handout belongs primarily in module 4.

Suggested games: identify a seventh-chord quality, find a missing chord tone, match a chord to its arpeggio, and choose a nearby voicing for the next chord.

**Status (2026-10-15):** four topics are implemented: Building Seventh Chords, Seventh-Chord Voicings on Strings 6, 5 and 4, Seventh-Chord Arpeggios, and Seventh Chords in Progressions.
- **Qualities and symbols.** The formulas cover `7M`/maj7, `7`, `m7`, `m7(♭5)`/m7♭5, `°`/°7, `m7M`/m(maj7) and `7M(♯5)`/maj7♯5, with Brazilian and American symbols side by side.
- **Voicings.** Since 2026-12-07 they are generated in the handout's four layouts: 1–7–3–5 on strings 6–4–3–2, 1–5–7–3 on 4–3–2–1 and on 5–4–3–2, and 1–3–5–7 on 5–4–3–2 (without m7 and 7, which the handout redraws by hand, or °7, which needs a six-fret stretch). Each has the root in the bass, every chord tone once, frets 0–12 and a span of at most five frets.
- **Progressions.** They cover the harmonized major scale in tetrads, ii–V–I in eight keys, guide tones (the 7th falling by step to the next 3rd) and chord-tone targets in solos.

The handout was not available when this was built; after [the comparison](#2026-12-07-reference-screen-and-the-handouts-compared) on 2026-12-07 the layouts were changed to match it. The voicings should still be tried on real guitars, especially for the five-fret stretches and the muting of skipped strings.

## Module 5: reading on the guitar

Planned 2026-12-08. Module 1 reads natural notes on the staff (E4–G5) and counts 4/4 with whole, half and quarter notes, and Module 2 counts 4/4 with whole, half, quarter and eighth notes. Module 5 takes the learner from there to reading real guitar melodies. Its topics alternate between pitch and rhythm. All pitches are written guitar pitch, as everywhere in the app. Two reviews shaped the plan before any code: one of the music and the teaching order, one of how each topic fits the code.

| # | Topic | What is new | Quiz questions |
| --- | --- | --- | --- |
| 1 | Low notes: ledger lines below | E3–D4; ledger lines below read C, A, F going down, the spaces D, B, G, E | Name the note; tap it on the neck; the same letter in two or three octaves: which string and fret in first position |
| 2 | First position: the full map | E3–G♯5, one finger per fret on frets 1–4; B4 has two places | Tap a note in first position; which finger; tap a ringed note of a short phrase |
| 3 | Rests | Whole, half, quarter and eighth rests; rests follow the beats; on guitar a rest is stopped by easing the fretting finger's pressure, not by lifting it off | Which beat the next note starts on; choose the count; which rest completes the measure |
| 4 | Counting eighths | "1 e 2 e", offbeats, eighth rests, beaming in 4/4 | Choose the count; which count a note falls on; listen and pick the notation |
| 5 | Dots and ties | Dotted half; dotted quarter and eighth; ties within a measure and over the barline, which is how syncopation is written | How many times you pick; which count the next note starts on |
| 6 | Time signatures | 2/4, 3/4, C and ¢; 6/8 told from 3/4 by its beaming; pickup measures | Where the barline goes; 3/4 or 6/8; which beat a note falls on in 6/8 |
| 7 | Key signatures | Up to four sharps and one or two flats, with relative minors; the signature applies in every octave | Tap a note under a signature in several octaves; what the real note is |
| 8 | Accidentals in the measure | An accidental lasts to the barline, on its own line or space only; the natural sign; a tie carries it over the barline; courtesy accidentals | The pitch of a given note in a mixed measure |
| 9 | High notes, 8va and the treble clef with an 8 | G5–E6; 8va lasts until "loco" or the end of its line; the 8 under the clef is the guitar's octave transposition, not an instruction | Name and tap the note; 8va or clef 8: where you play it |
| 10 | Fifth position, one phrase in two positions | Frets 5–8, with stretches to frets 4 and 9 (B4 needs one) | Which position holds the phrase; which finger, stretches included |

**Phases.** Unbuilt topics were listed on the module card as upcoming topics, so Module 5 appeared before all of them existed.

1. **Topics 1, 2 and 9.** They use the existing staff and neck questions, plus a staff without tab (a tab would give the answer away), an 8va bracket and the treble clef with an 8. Module 2's reading topic already asks for E3, A3 and C4; its questions stay as they are, so their IDs and answer history do not change.
2. **Topics 3–6.** These need shared groundwork first:
   - a note-timing model (`src/music/timing.ts`) with rests, dots and ties;
   - a notation drawing that can show the staff alone, with rests, dots, ties, and time and key signatures, and that wraps onto a second line on phones;
   - playback that follows the rhythm (feedback in Module 2's reading topic used to play its notes evenly spaced; it now plays them in rhythm);
   - beat labels that follow the meter;
   - questions that do not end on a fretboard.
3. **Topics 7, 8 and 10.** These need note spelling that follows the key: today a written B♭ would be named A♯.

**Decisions (2026-12-08).**

- All ten topics, shipped in the three phases above.
- Home's Continue card suggests Module 5 topics alongside Modules 3 and 4 instead of after them, since sight-reading is the learner's main goal: once Module 2 is played, it alternates between a Module 5 topic and the next topic of Modules 3–4. The module cards keep their numbers.
- Rhythm questions are multiple choice. Answering by tapping the rhythm trains reading better, but it is a separate feature, planned for Module 6.

**Status (2026-12-08):** Phase 1 is built. Topics 1, 2 and 9 (Low Notes — Ledger Lines Below, First Position, and High Notes, 8va and the Clef with an 8) have six-step lessons and ten-round quizzes in both languages, and the module card lists the seven other topics as coming next. Home suggests them alongside Modules 3 and 4 as decided, alternating by the side played last. The notation gained an 8va bracket (with "loco" after a passage), the treble clef with an 8, a measure on the staff alone, a first-position tint on the neck, and screen-reader descriptions of where a staff note sits. Three review rounds by two reviewers checked every question (no wrong answers). They led to 8va drills on written C5–E5 only; 8va and clef-8 questions answered on the neck, because every list of choices for them, however arranged, let a learner pick the note an octave above another choice without reading the staff; First Position decks without repeated notes or phrases; screen-reader descriptions for Module 2's rhythm question; and corrected lesson wording. Phases 2 and 3 are not started.

**Status, phase 2 (2026-12-10):** Phase 2 is complete, built in three stages: A, the shared groundwork and topic 3; B, topics 4 and 5; C, topic 6. All three stages were reviewed by independent music and code reviews and their findings fixed before merging.

- **Groundwork for all of phase 2.** A timing model (`src/music/timing.ts`) counting in integer ticks (48 to a quarter, so sixteenths and later triplets add up exactly): notes and rests with dots and ties; 4/4, 3/4, 2/4, 6/8, C and ¢; a pickup measure. It gives each event's onset, checks that measures fill their meter, counts attacks (a tie is one note of one pitch, wherever each is played), names the syllable at an onset in both languages ("1", "e"/"&"; 6/8 counted 1–6, ¢ in 2 with quarters on "&": ¢ material keeps to halves and quarters until Stage C), writes count lines with silent counts in parentheses and says them for screen readers, checks that rests keep the beats visible (half a 4/4 measure, one rest per silent beat, a silent dotted-quarter beat of 6/8 as one dotted quarter rest and silence inside a 6/8 beat in eighth rests, never a quarter rest; no dotted rests in simple time, a house rule; in 3/4 one quarter rest per silent beat, though a half rest on beats 1–2 is accepted), that a pickup starts with a note, and that a tie joins two notes of the same written spelling, and schedules playback at a tempo in the meter's beat (ties merged, rests silent, a measure of clicks to count in, louder clicks on main beats). The notation draws lines of measures in any of those meters, with rests, dots (in the tab too), ties over the barline, eighths beamed by beat, a pickup and the counts under the staff; measures share a line while the container has room, wrap as many per line as fit, and a wrapped line is only as tall as its notes. In the quiz a line is laid out for the width of the stage, measured before the first paint, so it does not jump when the feedback appears; the page keeps its scrollbar's room even when nothing scrolls, so an answer that makes the page scroll does not narrow the stage either. A single measure on a phone fills the screen width (320 to 500 units). The single 4/4 measure is drawn exactly as before. Listen plays a measure in its rhythm; a new Listen, a new round or leaving the screen stops the one before. Module 2's reading measures play in rhythm too, and their explanation no longer says the audio is evenly spaced. A fretboard question may have no neck: its feedback draws the measure again with its counts (once, in the feedback below 1000 px), it may ask for more answer time, and after a miss it waits for Continue even when rounds advance by themselves.
- **Topic 3, Rests.** A six-step lesson and four question types, all 4/4 in first position on the staff alone: on which beat a ringed note starts (24 lines), choose the count ("1 (2) 3 4", against miscounts, some two mistakes away; 14 lines), which rest completes the measure in place of a "?" box (24 lines) and which rest is ringed (16 lines). Every answer comes from the timing model, and a test checks that no simple rule (the number of measures, where the ring or box is, how long the line is) predicts it. The box takes the same room whatever it hides. Beat questions are chosen so that no misreading of what comes before the ring (every value as one beat, every rest as one beat, rests skipped) answers more than 9 of the 24. Count choices combine one or two real miscounts in shapes chosen so that no rule (the most or fewest silent beats, the line farthest from or closest to the others) finds the right line more than a third of the time; counting each value as one beat is always offered where it is wrong, and is right for 5 of the 14 lines. A lone eighth note beside the "?" box leaves a half, a quarter or an eighth rest. Reading questions get 1.5 to 2.5 times the answer time; screen readers hear each value by its look, not its name, and count lines with their silent beats named, in the buttons (whose written text stays their name), the answer, the results and the explanations; Portuguese prose quotes the offbeat “e”. The lesson's rest chart names each rest under its staff in page text. Two review rounds, each by two reviewers (music and teaching, code), recomputed every answer and found no wrong ones; their points are fixed.
- **Stage B, shared.** A question may ask to listen first: Listen sits in the question area (the visual pane in two panes) and counts in; its four choices are drawn in the answer buttons as one measure on a staff without clef or time signature, all the same size, in the button's text color, named for screen readers by the rhythm in words ("quarter note, two beamed eighth notes, half note"); the check or cross sits in a margin kept for it, so nothing moves when the round is answered. Count choices for eighths and dots come from one or two real misreadings on different values (an eighth as a beat, a rest read as a note or the reverse, the rest and note of a beat swapped, a pair on the wrong beat, a dot read as nothing or as a beat, a dotted pair reversed), chosen over each bank so that every simple rule (most or fewest silent counts or offbeats, farthest from or closest to the others, one beat per value) finds the right line at most 40 % of the time. Onset choices are four neighboring counts that include the commonest misreadings (a dot read as nothing, a tied note skipped), the answer's place among them balanced after that. Listening choices are built so that one wrong choice is a step from another wrong one, not from the right one: neither the drawing most like the other three nor the one least like them, by written values or by when the notes start, finds the answer more than 40 % of the time (19–32 % today). A listening round gets time to hear the measure twice at every difficulty, lets its playback finish when it is answered, and keeps Listen under its counted drawing. In two panes, after an answer the page scrolls by what the pinned Continue bar hides (never past the verdict), Listen comes before the explanation, and a drawn answer is not repeated as an "Answer:" line; this helps Rests and the older topics too. A language change keeps a round's choices in the order shown. MeasureNotation also draws slurs.
- **Topic 4, Counting Eighths.** A six-step lesson (the beat in two, eighths grouped by the beat, as charts also beam four across half a measure, a rest on the beat and a note on the "e", alternate picking with a stroke strip, a line, a real-guitar exercise) and three question types: on which count a ringed note starts (21 lines, three on each count from "1 e" to "4 e"), choose the count (16 lines) and listen and pick the notation (14 rhythms on one note). Eighths always come in twos within a beat.
- **Topic 5, Dots and Ties.** A six-step lesson (the dot, dotted quarter and eighth counted "1 2 e", the tie inside the measure and over the barline with its tab, syncopation written with a tie, tie or slur, a real-guitar exercise) and four question types: how many times you pick (19 lines, 0 to 3 ties), on which count a ringed note starts after dots and ties (19 lines, two or three on each count from "1 e" to "4 e"), choose the count (15 lines) and listen and pick a dotted, tied or plain writing (13 rhythms). Every tie lands on a beat, so a held "e" never has to be written, and only ties a chart would write appear: over the barline, across the middle of the measure, from an offbeat into the beat, for 2½ or 3½ beats, or a quarter tied to an eighth (the dotted quarter's long form). Most pick lines repeat a note without a tie, so only the curve tells one pick from two; where a tie crosses the barline the explanation says it counts once even when a phone breaks the line there. Each ringed note has a dot or tie before it in its measure and, in most lines, after it. The lesson also says that many method books put a held count in parentheses, where here they mean silence; that a dotted quarter on 2 still counts the 3; that a quarter tied to an eighth equals a dotted quarter; and that on a tied-over beat the picking hand still comes down without touching the string.
- **Stage B review.** Two reviewers (music and teaching, code) recomputed all 111 questions of the first build and found no wrong answers; their points are fixed, and the lines rewritten since are checked by tests that recompute every answer from the rhythm text.
- **Topic 6, Time Signatures (Stage C).** A six-step lesson (the two numbers, C and ¢, 6/8 in two beats of three, 3/4 or 6/8, pickups, the same six eighths accented in 3/4 and in 6/8 on the guitar) and three question types: where the bar lines go (16 lines in 2/4, 3/4, 4/4, C and ¢, nine with a pickup, drawn on one staff without bar lines against four drawn barrings), which time signature goes in the box (21 lines, seven 6/8 and eight 3/4; dotted quarters and lone eighths appear in both, so neither decides) and on which count of 6/8 a ringed note starts (15 lines, all six counts offered). Wrong barrings are one or two real misreadings, some counted back from the end, never cutting a beam, and a wrong pick is told what it misread; Listen plays each meter at its own tempo (60 dotted quarters in 6/8, 60 halves in ¢), and the lesson plays 3/4 beside 6/8 at one speed of eighths. A review by two reviewers (music and teaching, code) found no wrong answers; its points are fixed.

**Status, phase 3 (2026-12-22):** Phase 3 is complete, and with it Module 5.

- **Groundwork.** A line may have a key (`src/music/keys.ts`: up to four sharps and two flats, major and relative minor). It gives each note's real pitch, and the drawing works out the signs from the rules: none where the signature or an earlier sign on the same line or space already gives the note, a natural to cancel one, nothing new on a note tied over the barline, and reminders in parentheses where a line asks for them. So the staff and the answer cannot disagree, and the names in explanations, on the neck and under the notes come from the key: in F, string 3 at fret 3 is B♭, not A♯. The notation also draws signatures at the start of every wrapped line, and note names under a line. Screen readers hear the number of sharps or flats, each note's line or space and the sign before it, never its name.
- **Topic 7, Key Signatures.** A six-step lesson (one sign for the whole piece, every octave, the order of the sharps and of the flats, major or minor, a line to read on the guitar) and four question types: which note it is (30), tap it (31), which key has the signature (12) and how many notes of a line it changes (20). A note the signature leaves alone is offered beside one it changes, and the four keys always have four different signatures, so neither can be crossed out without reading.
- **Topic 8, Accidentals in the Measure.** A six-step lesson (until the barline, its own line or space only, the natural sign, a tie over the barline, reminders, a line to read) and three question types: name the ringed note (28), tap it (18) and which sign it needs, if any (22). Forgetting earlier signs, or keeping every sign for good, finds the ringed note about six times in ten; choosing a sign by the signature alone is right half the time.
- **Topic 10, Fifth Position.** A six-step lesson (the hand at fret 5, the map, the four stretches, one phrase in two positions, which position to choose, a scale and a line to read) and four question types: find a note (28), which finger, stretches included (32), which position holds a phrase (24, six for each answer) and tap a note of a phrase (68). Frets 5–8 come first; frets 4 and 9 count only for the four notes those do not have. Open strings are left out, and so is E3 in the phrases, since the open 6th string plays it from any position.
- **Review.** Two reviewers (music and teaching, code) checked the phase; the first recomputed all 311 questions from the drawings and found no wrong answers, and the points of both are fixed.
- **First visit.** Home now greets a learner with no finished quiz: what the app is, the first lesson as the main button and a note on the staff beside its place on the neck. The app starts in the browser's language when that is Portuguese or English. See [REDESIGN.md, 7.1](design/REDESIGN.md).

**Next:** learner and real-instrument testing of all six modules.

## Module 6: reading real charts

Planned and built 2026-12-24. Module 5 ends with melodies in two positions, in keys, with eighths, dots and ties. What still separates the learner from a printed guitar chart is finer rhythm, the marks that say how a note is played, and the signs that say what to play next. Nine topics, alternating as Module 5 does, this time between rhythm and marks, and ending on whole charts.

| # | Topic | What is new | Quiz questions |
| --- | --- | --- | --- |
| 1 | Counting sixteenths | "1 i e a" ("1 e & a" in English); four in a beat, an eighth with two sixteenths, sixteenth rests | On which count a ringed note starts; listen and pick the notation; tap the rhythm |
| 2 | Dotted eighths and syncopation | The dotted eighth with its sixteenth, both ways round; sixteenth–eighth–sixteenth; ties across the beat | The same three |
| 3 | Accents, staccato and muting | Accent, staccato, tenuto, palm muting, muted notes, let ring | What a mark asks for; which notes a P.M. line covers; listen and pick the marks |
| 4 | Triplets | "1 tri pla" ("1 trip let"); eighth triplets, with a rest or a longer note inside; quarter triplets | On which count; listen and pick; tap the rhythm |
| 5 | Swing and shuffle | The swing mark; written eighths played long and short; how it differs from a dotted eighth and from triplets written out | Where the ringed note sounds; what you heard, straight or swung; tap it as marked |
| 6 | Slurs, slides and bends | Hammer-on and pull-off under a slur, slides, bends of a half and a whole step, release, vibrato | How many times you pick; name the mark; which fret a bend must sound like |
| 7 | Chord symbols and slashes | A symbol lasts until the next one; slashes for free strumming, rhythm slashes for a written rhythm; slash chords; N.C. | Which chord sounds here; how many times you strum; which note is in the bass |
| 8 | Repeats and jumps | Repeat signs, 1st and 2nd endings, D.C., D.S., Fine, Coda, repeated measures (%) | The order of the measures; how many you play; what comes next |
| 9 | Reading a whole chart | All of it on one page, eight to twelve measures long | What sounds, where to go next, where to put the finger |

**Decisions (2026-12-24).**

- **Tapping the rhythm** is an answer of its own, in the rhythm topics: a measure of clicks counts in, the learner taps the rhythm on the screen or with the space bar, and sees each tap early, late or on its note. A steady delay is forgiven, since phones and Bluetooth speakers add one; two tries, and one good one is enough. It is offered in Module 6 only for now, so the scores and answer history of the earlier topics stay comparable.
- **Rhythm keeps to 4/4, 3/4 and 2/4** in Module 6. Sixteenths in 6/8 and swung sixteenths are left out.
- **Marks are drawn with the tab under the staff**, by the drawing the practice section uses, since that is where a guitarist meets them.
- **Home suggests Module 6 last**, after Modules 3 to 5: its charts use the chords of the first two and the reading of the third.

**How it is built.** Shared groundwork first (timing with triplets, sixteenths and swing; their drawing and wording; the tapped answer), then the topics in three groups: rhythm (1, 2, 4, 5), marks (3, 6) and charts (7, 8, 9).

**Status.**

- **Groundwork.** The timing model has triplets (an eighth triplet in a beat, a quarter triplet in two, with a rest or a note of two thirds inside), counts sixteenths "1 i e a" ("1 e & a") and triplets "1 tri pla" ("1 trip let"), and plays a line marked swing with the first eighth of each beat twice as long as the second. In prose a split beat is joined, "1-i-e-a 2", so its syllables never read as words. Measures with short notes are spaced by time, so that neither they nor the counts under a long note crowd on a phone, where the syllables also shrink before they touch; the plainer lines of Module 5 are drawn exactly as before. A tapped answer (`src/music/tapping.ts`, `TapAnswer`) runs on the loop player's clock, which allows for the delay of the speakers. It looks for the steady delay that puts the most taps on notes, up to a tenth of a second and never enough to move a rhythm by a sixteenth; a note may then be off by 0.07 to 0.14 s, depending on how close its neighbors are. A question may name the rhythm it is easily taken for (a swung line played straight). A tap then has to be nearer to its note than halfway to that rhythm's, and the taps as a whole have to fit the line better than they fit the other one, each with the delay that suits it: otherwise the forgiven delay would let one pass for the other. The quiz timer stands still during a try and, once one has counted, until the round is answered; a try cut short or without taps does not count, and a finger still tapping at the end cannot press Continue.
- **Charts.** `src/music/chart.ts` holds a chart as measures of melody, slashes, written strums or %, with chord symbols, repeats, endings, segno, coda, Fine and jumps, and works out the order they are played in, the chord at any moment and the sound. `ChartNotation` draws up to four measures to a line, two on a phone; Listen plays the chart as written, with a light on the measure being played. A chord that is pushed ahead of the bar line has its symbol over the strum it comes in on, never over a note that is only held; a check of every chart enforces it. After a D.C. or D.S. repeats are not taken again, the usual convention; the lesson says that a chart may ask for them.
- **Topic 1, Counting Sixteenths.** A six-step lesson (four sounds in a beat, the second beam, the sixteenth rest, the hand going twice as fast with a stroke strip, reading by the beat, a gallop riff on the low strings) and three question types: on which count a ringed note starts (24 lines, six on each syllable), listen and pick the notation (18) and tap the rhythm (18 lines in 4/4 and 2/4, at 60). A wrong pick that matches a known misreading is told what it misread, and an eighth and two sixteenths tapped the other way round is recognized. No simple rule finds a listening answer more than 30 % of the time.
- **Topic 2, Dotted Eighths and Syncopation.** A six-step lesson (the dotted eighth, the pair turned around, sixteenth–eighth–sixteenth, the same attacks with a rest, the anticipation with its tab, a riff) and the same three types (24, 18, 18). Ties go only from the last sixteenth of a beat into the next beat or measure. Two writings with the same attacks are never offered together, and the explanation says so.
- **Topic 4, Triplets.** A six-step lesson (three in the time of two, two against an even and an uneven three, rests and quarters inside the bracket, quarter triplets as every other note of six, two ways of picking, a blues phrase) and the same three types (24, 18, 18). Onset choices are the beat, its two thirds and its half. Listening choices differ by at least a sixth of a beat, and a triplet's long-short is never set beside a dotted eighth. Every tapped triplet is judged against the same line split in halves: with the steady delay forgiven, one could otherwise pass for the other.
- **Topic 5, Swing and Shuffle.** A six-step lesson (the mark, the outer two of a triplet, what moves and what stays, two to one as a rule of thumb, the shuffle on two strings in tab, a line to play both ways) and three types: where the ringed note sounds (24 lines, ten marked, four of them shown both ways), listen and pick the rhythm and the feel (18, two rhythms each with and without the mark) and tap it as marked (17 lines at 66, each judged against its other reading).
- **Marks.** The practice section's patterns gained what a printed chart needs: accents (played about 7 dB louder), tenuto, slides that are picked again, "let ring" over part of a line, an arrow with "½", "full" or "1" for a bend, one slur over everything a stroke sounds, and a ring on a note. The 44 exercises are drawn and sound exactly as before, checked at three widths. In questions and lessons a slurred note has no pick attack, so the ear can check a count.
- **Topic 3, Accents, Staccato and Muting.** A six-step lesson (the accent, staccato beside the eighth and rest it sounds like, P.M. and its dashed line, the x, tenuto against let ring, a riff to play) and three question types: how a ringed note's mark says to play it (21), which notes are played one way, by their counts (18), and listen and pick the marks (14). Each step joins the sign, both hands and the sound. Wrong choices are real misreadings, such as the dot that lengthens a note, a > read as a diminuendo or the x of a chord diagram, and a wrong pick is told what its own sign looks like. Listening choices differ only where the ear can tell: palm muting and staccato sound too alike in this synth to be offered on the same notes, and a tenuto sounds like a plain note.
- **Topic 6, Slurs, Slides and Bends.** A six-step lesson (slur against tie, hammer-on and pull-off by direction, slides with and without a curve, bends of ½ and full, release and vibrato, a lick) and three question types: how many times the picking hand plays (20), how a ringed note is sounded (23) and which fret a bend must sound like, tapped anywhere on the neck with that pitch (17). The lesson says where editions differ ("full" or "1", letters or none, whether a slide without a curve is picked again) and mentions the short form the exercises use (7b9).
- **Topic 7, Chord Symbols and Slashes.** A six-step lesson (how long a symbol lasts, free slashes, written strums, slash chords, power chords with % and N.C., a chart to play with the arm that keeps counting) and four question types: which chord sounds at a ringed slash (18 lines; the first, last, next or nearest symbol is right at most half the time), how many times a written rhythm is strummed (16), the lowest note of a chord (18, slash chords among plain ones, shown on the neck and strummed after answering) and what a marked part asks for (14).
- **Topic 8, Repeats and Jumps.** A six-step lesson, a sign at a time, each with a chart to follow by ear, and four question types over 20 charts: the order of the measures, how many are played in all, which one comes next at every moment a sign decides (66), and what a sign asks for (12). Wrong orders are what misreading one sign gives (both endings in a row, stopping at Fine the first time, going to the start at a D.S.…), and the feedback says which.
- **Topic 9, Reading a Whole Chart.** Eight charts of eight or nine measures written for the app, in seven keys, with sixteenths, triplets, swing, ties and every kind of repeat, and a six-step lesson that follows one of them from the first look to playing it. Four question types: where a ringed note is played (24), which chord goes with it (24), which count it starts on (24) and which measure comes next (22).
- **Review.** Two council reviewers (a third was unavailable) read the module in two rounds, recomputed most of its answers and found no wrong one. What they did find is fixed: a chord change written over a strum that is only held, a forgiven delay that let a swung line tapped straight pass, triplets left out of a chart's description for screen readers, and a timer that could run out between two tries. All questions but the tapped ones were also opened and answered in Chrome at 360 and 1280 px. Nobody has played these topics on a real guitar yet, and how accents and palm muting come out of a phone's speaker was only simulated.

## Practice sessions: warm-ups and exercises

A section outside the course for what to play on the guitar: warm-ups and exercises, each shown and taught, with a button that picks one at random. Proposed on 2026-12-10, researched on 2026-12-22 ([PRACTICE-RESEARCH.md](PRACTICE-RESEARCH.md)) and, after the user's answers, phase 1 built the same day. What was built and why is in [design/PRACTICE.md](design/PRACTICE.md).

**Phases:**
1. **Built (2026-12-22).** 38 exercises in six sections with labels (technique, level, time, style), search and filters, "Pick one for me", the exercise page with Listen and Play along, best clean tempos, a metronome, and free play with notes. The screen stays awake while something plays.
2. **Built (2026-12-22).** Sessions of 10, 20 or 30 minutes as timed blocks (warm-up, one skill, another one from the neck or rhythm, music) that move on by themselves, with a note for next time; in Stats, the tempo history of each exercise and the time practiced lately, with no streaks. The reading block came with phase 3.
3. **Built (2026-12-22).** Drills made from the course: new lines of rhythm and of melody to read at first sight, in first and in fifth position and in keys up to four sharps and two flats; the teacher's ten triad shapes and six scale shapes in any key; a reading block in the sessions. The lines take more of the notes missed in the quizzes, and the random pick leans to the topics missed there.
4. **Research.** Feedback through the microphone, first pitch on slow single-note exercises with the tuner's detection, later timing; depends on the tuner's tests on real guitars.

Still needed for phase 1: someone to play the tabs on a guitar. Fingers and tempos are judgment until then.

## Practice features across modules

These features change how every module is practiced rather than adding curriculum. Spaced review is implemented; play-to-answer is not.

### Spaced review of weak notes

Track which notes and positions a player misses, and bring those back more often until they stick. Normal quiz decks stay random and evenly balanced; review is a separate mode.

- **Record results per question** (implemented 2026-10-06). Every quiz stores each answer or timeout under its question's stable ID: times seen, times correct, correct streak, last result and average answer time. The four original games derive IDs from the note, clef or counting step asked. They now have question banks that keep those IDs.
- **Schedule with Leitner boxes** (implemented 2026-10-15). A correct answer moves an item up a box and shows it less often (since 2026-12-21 only when it was due); a miss or timeout sends it back to the first box. Boxes 1–5 are due after 0, 1, 3, 7 and 14 calendar days. Full algorithms such as SM-2 or FSRS are more than ten-round quizzes need.
- **A separate "Review weak spots" mode** (implemented 2026-10-15) rather than changes to the normal quizzes, so their scores stay comparable over time. Each module card opens an unscored session of up to ten due questions across the module's topics; with fewer due, the session is shorter. Results also offer Review these N, which replays a quiz's misses once each.
- **Group weakness by note as well as by question** (open). Missing B on the 2nd string in several games should count together. That also enables a fretboard accuracy map in Stats.
- Reset controls clear the per-question history too, including topics with history but no finished play.

### Play the note: microphone pitch detection

Let players answer by playing on the guitar instead of clicking. The browser detects the played pitch with the Web Audio API and a pitch algorithm: YIN, or the McLeod method used by the small `pitchy` library. Audio is processed on the device and never uploaded.

- **Start with a tuner screen** (implemented 2026-10-06). Grading assumes standard tuning (E A D G B E, A4 = 440 Hz), and a tuner is useful on its own. It also tests detection with each player's real microphone, amplifier or audio interface. The Tuner tab uses YIN detection (`src/audio/pitch.ts`) and a reusable microphone hook (`useMicrophonePitch`). It passed tests with generated waveforms and a Chrome fake-microphone check; it still needs testing on real guitars.
- **Compare sounding pitch.** The guitar sounds an octave below its notation, so a written E4 is graded against a sounding E3. Accept a cents tolerance (about ±40) instead of perfect intonation.
- **Know the limits:**
  - Microphone access needs HTTPS (or localhost) and the player's permission.
  - Disable the browser's echo cancellation, noise suppression and automatic gain, since they distort musical signals.
  - An unplugged electric guitar is quiet, so detection needs an amplifier or an audio interface.
  - Detectors sometimes report a note an octave too high, especially on the low strings.
- **Grade pitch, not position.** The same pitch can come from several strings, so the microphone cannot confirm which string or fret was used. It fits exercises like "play this written note" or "play the open strings from 6 to 1". "Find G on string 5" stays an on-screen answer.
- **Offer it as an optional answer mode** on existing quizzes; clicking still works. Timed rounds may need longer limits when playing.
- Test the pitch algorithm with generated waveforms (a fundamental plus harmonics, including low E at 82 Hz) in Vitest. Check microphone handling by hand on real instruments.

### Hear notes and chords

The quizzes already play short plucked-string sound effects for right and wrong answers. The same synthesized pluck plays the music itself, with no audio files:

- **Listen in feedback** (implemented 2026-10-15). Every fretboard question's feedback has a Listen button that plays the answer's sounding pitch, an octave below the written note: one note, both notes of an interval, a scale, a strummed chord or an arpeggio. It plays on request rather than automatically, so it does not overlap the right/wrong sound effect. The tuner plays each open string as a reference.
- In modules 3 and 4, lessons and feedback strum chords and play arpeggios, so players hear major against minor, or 7 against maj7. Ear-training questions such as "which chord did you hear?" are not built yet.

### Recommended order

1. ~~Start recording per-question results~~ (done).
2. ~~Build the tuner as a contained prototype of pitch detection~~ (done; test it on real guitars and setups).
3. ~~Add the "Review weak spots" mode~~ (done).
4. Add the play-to-answer mode to reading quizzes if the tuner works reliably on real setups. This waits for that testing.
5. Group weakness by note and add a fretboard accuracy map to Stats.

## Interface refresh (implemented 2026-10-06)

Design mockups are in [`docs/design/`](design/README.md). They show three directions: A (Session), B (Map) and C (Plain). Direction A is built:
- A Continue-first home with module progress cards.
- Header icons for Stats, Tuner and Settings.
- A settings sheet that is also usable mid-quiz.
- A quiz header with a round strip, counts and a countdown ring.
- A feedback bottom sheet.
- A results screen with missed rounds.
- A split fretboard on phones.
- A lesson step strip and Stats grouped by module.

The mockups' "Review weak spots" entry and the results screen's "Review these N" are built.

## Redesign for large windows (implemented 2026-10-16)

The spec and its approved decisions are in [`docs/design/REDESIGN.md`](design/REDESIGN.md), with the desktop window chrome in [`DESKTOP.md`](design/DESKTOP.md). Direction A (Stage) is built:
- New palette, type scale and spacing, with greys that take a trace of green, sentence-case labels and Bahnschrift for numbers.
- Two panes from 1000 px. Quizzes put the neck (up to 1160 px) or staff on the left and the question, answers and feedback in a right-hand column, so feedback no longer covers the board. Lessons get a step list and a visual panel.
- Home as a course board, Stats as tiles and per-module tables, a tuner with a large readout, Settings as a dialog on wide screens.
- Notation in the app's colors instead of white cards, tabs drawn like the neck's strings, and staves that grow with the room.
- Keys 1–9 to answer and Enter or Space to continue, a Lesson button on results, and the target string marked in "find X on string N" questions.

## Teaching and implementation principles

- Use the guitar fretboard as the main visual in future modules, supported by tablature and staff notation. The keyboard lesson of the first Module 1 was dropped on 2026-12-22.
- Explain notes and interval functions alongside finger positions. A fingering pattern should always have a musical meaning.
- Use both chord accompaniment and melodic applications; arpeggios recur in modules 3 and 4 as the harmony becomes richer.
- Preserve Portuguese and English support. Explain the equivalence of symbols such as `7M` and `maj7`.
- Keep written guitar pitch and sounding pitch explicit when extending notation or adding audio: standard guitar notation sounds an octave below the written pitch. `src/music/guitar.ts` maps fretboard positions to written notes on this basis; audio would need the sounding pitch.
- Treat the teacher PDFs as curriculum references. Their scanned pages have not been embedded in the app or added to the repository; the Reference screen redraws their shapes from data transcribed in `src/music/handouts.ts`. The Module 3 and 4 games generate their own shapes, compared with the handouts on 2026-12-07.

The progression is consistent with the topics in [Berklee's Guitar Fundamentals syllabus](https://online.berklee.edu/courses/guitar-fundamentals), which connects fretboard knowledge, scales, reading, triads and seventh chords. This is supporting background, not the source of the project's original module plan.
