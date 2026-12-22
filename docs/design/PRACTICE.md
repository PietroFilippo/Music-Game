# Practice section: decisions

The warm-ups and exercises behind the metronome icon on Home. The research they come from is in [PRACTICE-RESEARCH.md](../PRACTICE-RESEARCH.md); this page records what was built and why. Phases 1 and 2 were built on 2026-12-22.

## What the user decided

- **For everyone, not for one player's weak spots.** Every area of the guitar is covered, with a pick and with the fingers.
- **Labels instead of one style.** Each exercise says its technique, level, time and the styles that use it most (rock, metal, blues, jazz, funk, country, folk, classical). An exercise that belongs to no style in particular has no style label, so filtering by a style shows only what is typical of it.
- **Time is a label too.** Exercises take from 2 to 8 minutes; the timed sessions are a choice beside the list, not the way in.
- **An icon next to Reference**, no off-guitar stretches, and free play is a clock with a place for notes.
- **A search bar** over the list.

## The library

38 exercises in six sections (fretting hand, picking hand, arpeggios and sweep, chords, scales and the neck, rhythm and time), with 128 parts: steps or versions, each with its own tab, starting tempo and goal. Reading drills, the seventh section of the research, wait for phase 3, when they can be generated.

- The content is in `src/practice/library/`, one file per section. Patterns are short text (`src/practice/pattern.ts` describes it) read into events; the same events draw the tab, draw the staff and are played, so they cannot disagree.
- The tests check what a program can: every bar adds up, hammer-ons go up and pull-offs down on the same string, sweeps move in one direction with the same stroke, the notes named are the notes in the tab, the fingers match the chord charts, and both languages name the same notes. Fingers, tempos and wording are judgment. **No tab has been played on a real guitar yet.**
- **Nothing is copied from a book.** The teacher also sent Frank Gambale's *Chop Builder* booklet. It is under copyright and this repository is public, so it is not in the repository and none of its examples are. What was taken is the idea of keeping the notes and moving the rhythm: *Three and four* does that with our own line on the A minor pentatonic box.

## Reading the pattern

The user reads the numbers of a tab and not the staff, which hides the difference between two examples with the same notes and another rhythm. So the drawing puts the time above the numbers:

- Every beat has the same width, on every line, so the distance between two numbers is the time between them.
- Above the tab: chord names, a bracket with how many notes each click holds (in the exercises about subdivision), the count, and stems and beams. Below: strokes, fingers and chord degrees.
- The staff is above the tab and can be turned off. A bar stays whole when there is room and is split at a beat on phones; the pattern is drawn as large as its lines allow.
- "What the marks mean" explains only the marks that the exercise uses.

## Practicing

- **Listen** plays the pattern with its clicks. **Play along** counts in one bar and then clicks; hearing the notes too is a switch, off at first.
- A play-along lasts about 20 seconds (three times through at least), then asks "Was it clean?". The app cannot hear the guitar, so the player is the judge. Clean: about 6% faster, up to the goal. Not yet: the same tempo once more, and after a second miss in a row 10% slower. A clean try of one measure leads back to the whole pattern and is never a best.
- The rule of raising the tempo only after a clean try is teachers' practice, not a result of the studies; the research page says what evidence there is.
- "Pick one for me" is random, weighted toward what was not practiced lately; the last three are left out. It picks from what the search and the filters leave.
- Left out on purpose: streaks, points, minutes as an achievement, reminders, and any promise about preventing injuries.

## Sessions

- **The division** follows what teachers and publishers do for short sessions ([EVIDENCE.md, part 2](../practice/EVIDENCE.md)); no study compares ways to divide one. In minutes, for 10, 20 and 30: warm-up 2, 3, 4; the skill 5, 6, 8; another skill 0, 4, 6; music 3, 7, 12. The skill of a 30-minute session is two exercises, unless the first is a long one or no second one suits.
- **The plan is built backward.** The skill comes first; the warm-up is the gentle side of it where there is one, and the other skill comes from the neck or rhythm after hands and chords, and the other way round. Nothing is above the level asked for, and where a level has only a few exercises the ones below it join in. The first time, the level is "easy": a hard sweep is no welcome. The skill leaves the warm-up exercises to the warm-up, unless only one other exercise would be left: the same one would come up in every session. An exercise of six minutes or more never gets a shorter block. Swapping the skill for one of another section brings its own warm-up and contrast along.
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

- Phase 3: drills made from the course (sight-reading lines, rhythm lines, scales and arpeggios in any key), and with them a reading block in the sessions.
