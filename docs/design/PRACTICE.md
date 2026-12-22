# Practice section: decisions

The warm-ups and exercises behind the metronome icon on Home. The research they come from is in [PRACTICE-RESEARCH.md](../PRACTICE-RESEARCH.md); this page records what was built and why. Phases 1, 2 and 3 were built on 2026-12-22.

## What the user decided

- **For everyone, not for one player's weak spots.** Every area of the guitar is covered, with a pick and with the fingers.
- **Labels instead of one style.** Each exercise says its technique, level, time and the styles that use it most (rock, metal, blues, jazz, funk, country, folk, classical). An exercise that belongs to no style in particular has no style label, so filtering by a style shows only what is typical of it.
- **Time is a label too.** Exercises take from 2 to 8 minutes; the timed sessions are a choice beside the list, not the way in.
- **An icon next to Reference**, no off-guitar stretches, and free play is a clock with a place for notes.
- **A search bar** over the list.

## The library

44 exercises in seven sections (sight-reading, fretting hand, picking hand, arpeggios and sweep, chords, scales and the neck, rhythm and time), with 156 parts: steps or versions, each with its own tab, starting tempo and goal. The lines to read and the shapes in any key are made by the app instead of written out.

- The content is in `src/practice/library/`, one file per section. Patterns are short text (`src/practice/pattern.ts` describes it) read into events; the same events draw the tab, draw the staff and are played, so they cannot disagree.
- The tests check what a program can: every bar adds up, hammer-ons go up and pull-offs down on the same string, sweeps move in one direction with the same stroke, the notes named are the notes in the tab, the fingers match the chord charts, and both languages name the same notes. Fingers, tempos and wording are judgment. **No tab has been played on a real guitar yet.**
- **Nothing is copied from a book.** The teacher also sent Frank Gambale's *Chop Builder* booklet. It is under copyright and this repository is public, so it is not in the repository and none of its examples are. What was taken is the idea of keeping the notes and moving the rhythm: *Three and four* does that with our own line on the A minor pentatonic box.

## Reading the pattern

The user reads the numbers of a tab and not the staff, which hides the difference between two examples with the same notes and another rhythm. So the drawing puts the time above the numbers:

- Every beat has the same width, on every line, so the distance between two numbers is the time between them.
- Above the tab: chord names, a bracket with how many notes each click holds (in the exercises about subdivision), the count, and stems and beams. Below: strokes, fingers and chord degrees.
- The staff is above the tab and can be turned off. A bar stays whole when there is room and is split at a beat on phones; the pattern is drawn as large as its lines allow.
- "What the marks mean" explains only the marks that the exercise uses.

## Reading at first sight

The course teaches reading by questions about one note or one measure. These four exercises are where it is put together: a line nobody has seen, played in time.

- **The tab is hidden.** The user reads numbers sooner than notes, so a tab beside the staff would be what gets read. It appears, with the count, once the line has been played, to check it. Hearing the line first, or looking the tab up, is allowed, and makes it a line that has been seen.
- **Only the first time counts.** A play-along goes through the line once and does not loop. A clean first try raises the tempo and can be a best; a clean second one leads to a new line at the same tempo. The history leaves those later tries out, and the tempo they are practiced at is not the one the next new line is read at. A line is new until some of it has sounded, so stopping in the count-in costs nothing.
- **To the end, whatever happens.** The usual advice for sight-reading is to keep going, so the words on the screen ask whether it was right the first time and tell the player to go on after a mistake, not to repeat until clean.
- **Lines are made, not drawn from a list** (`src/practice/lines.ts`), four measures of 4/4 that end on a long note. Rhythms are put together from halves of a measure, so its middle can always be seen except under a tie, and at least three halves are about what the part is for. Melodies start on a note of the home chord, have a chord note on every strong beat that is played, move mostly by step, turn back after a leap of a fourth or more, avoid the tritone and the sevenths, and end at home. What breaks a rule is thrown away and made again.
- **Rhythm is read on one note, not on muted strings** as the roadmap had it: a muted string has no length, so a half note, a tie and a rest would all feel the same. Only the sixteenths are muted, where the attack is the point.
- **Weak spots.** A note whose question was missed the last time (box 1 of the review) is weak. A melody is the best of eight for such notes, so the rules above still hold. The page says that there are some, and names them only with the tab.
- **Notes stand closer together** than over a tab, since no fret there has two digits: only as far apart as their heads, flags and signs need. A line to read is also drawn smaller before one of its measures is split, so a phone 360 pixels wide shows whole measures.

## In any key

The shapes are written once, in one key, with their fingers, and moved along the neck (`src/practice/shapes.ts`). None has an open string, so the fingers stay the same; each is played as low as that allows. The triads are the ten of the teacher's sheet, and the tests compare them with the ones Reference draws. Keys are named as they are usually written (D♭ major, C♯ minor), and the staff writes signs beside the notes instead of a signature: the course teaches signatures up to four sharps and two flats, and five of the twelve major keys have more. The tempo is kept for each shape, not for each key. A key that is drawn never takes the hand past fret 14, in any part of the exercise; one that is chosen can.

## Practicing

- **Listen** plays the pattern with its clicks. **Play along** counts in one bar and then clicks; hearing the notes too is a switch, off at first.
- A play-along lasts about 20 seconds (three times through at least), then asks "Was it clean?". The app cannot hear the guitar, so the player is the judge. Clean: about 6% faster, up to the goal. Not yet: the same tempo once more, and after a second miss in a row 10% slower. A clean try of one measure leads back to the whole pattern and is never a best.
- The rule of raising the tempo only after a clean try is teachers' practice, not a result of the studies; the research page says what evidence there is.
- "Pick one for me" is random, weighted toward what was not practiced lately and, three times over, toward what the quizzes were missed on (three questions or more of its topics); the last three are left out. It picks from what the search and the filters leave.
- Left out on purpose: streaks, points, minutes as an achievement, reminders, and any promise about preventing injuries.

## Sessions

- **The division** follows what teachers and publishers do for short sessions ([EVIDENCE.md, part 2](../practice/EVIDENCE.md)); no study compares ways to divide one. In minutes, for 10, 20 and 30: warm-up 2, 3, 4; the skill 5, 6, 8; another skill 0, 4, 6; music 3, 7, 12. The skill of a 30-minute session is two exercises, unless the first is a long one or no second one suits. With reading: 4 minutes of it, in place of the other skill in 20 minutes and beside a shorter one in 30, where the music has 10; ten minutes have no room for it.
- **The plan is built backward.** The skill comes first; the warm-up is the gentle side of it where there is one, and the other skill comes from the neck or rhythm after hands and chords, and the other way round. Nothing is above the level asked for, and where a level has only a few exercises the ones below it join in. The first time, the level is "easy": a hard sweep is no welcome. Reading comes after the skill, when the hands can use a rest from it; it is on unless it is turned off, since reading is what the course is about, and it is the skill of the session only when asked for. The skill leaves the warm-up exercises to the warm-up, unless only one other exercise would be left: the same one would come up in every session. An exercise of six minutes or more never gets a shorter block. Swapping the skill for one of another section brings its own warm-up and contrast along.
- **It moves on by itself,** since the hands are busy, but not in the middle of a try: when the time is up it waits for the try and its answer, 90 seconds at most, and leaves a moment to read what is said of it. The sound that marks a new block is heard whatever the quiz sounds are set to, like the clicks.
- **Its clock counts practice, not time.** Pausing, leaving the screen, closing the page, the Windows app going to the tray or a sleeping computer stops it; a browser tab in the background does not, since the music may be there. Going on takes one tap; after a reload it waits for that tap. Two tabs do not count twice: the one that begins or goes on takes the session, and the other stops.
- **Each minute is counted once.** Free play stops when a session begins, and a session when free play does; a try says which clock it was played under. A session is dated when it was last practiced, however late it is ended. Removing one removes its time, but not its tries: those stay in the history of each exercise, and count by themselves again.
- **The end** lists the tries and the tempo to go on from, and asks for a note. That note is what the next session opens with. A session under half a minute leaves nothing behind, though its tries still count; one that cannot be saved stays under way, to be ended again or discarded.
- **Stats** shows time in the last 7 and 30 days as plain numbers, and a chart per part with a point for each day practiced. Points are evenly spaced, so a week without playing does not show as a hole.

## Sound

Everything is synthesized (`src/audio/`), like the rest of the app. `loop.ts` schedules a moment ahead of the audio clock, so the time does not drift and a tempo change is heard at the next note. Recorded in Chrome and measured on 2026-12-22: pitches within 1 cent (5 at the end of a bend), rhythm as written, no clipping.

## Speed

Measured in Chrome with the processor slowed down four times (2026-12-22). Staves are the slow part, so they are drawn one line at a time after the first, and VexFlow loads while the list is being read. During a play-along only the line that follows the sound moves, as a transform; the pattern itself is not rendered again at every beat. A long pattern on a phone takes about 140 ms to switch to, and a play-along keeps the page about 18% busy, against 29% before.

## Next

- Phase 4: feedback through the microphone, first on slow single notes; it depends on the tuner's tests on real guitars.
- Someone has to play all of this on a guitar: fingers, tempos and the difficulty of the lines are judgment until then.
