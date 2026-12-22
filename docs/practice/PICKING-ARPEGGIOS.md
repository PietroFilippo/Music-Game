# Picking hand, sweep and arpeggios: deep research (2026-12-22)

> Detailed report behind [PRACTICE-RESEARCH.md](../PRACTICE-RESEARCH.md), kept as delivered. The corrections below refer to the first version of that document and were applied on 2026-12-22. A second, independent script recomputed every tab with chord-tone labels (801 notes), the sweep directions and the corrected sweep table, with no errors. Nobody has played the tabs on a guitar yet.

Second pass behind `docs/PRACTICE-RESEARCH.md`, for one electric-guitar learner, beginner to intermediate.

**How each claim is marked**

- **READ**: the whole page was opened and read. Web pages were read through a page-reading agent that returned quotes and details; the thesis and the teacher's PDF were read directly.
- **SNIPPET**: only a search result was seen.
- **OWN**: my teaching judgment, or a pattern I wrote. No study or author stands behind it.
- Every tab here was written for this report. The simplest ones (one note per string, up and back) are common property, and the thesis has the same motion on open strings. All tabs were generated from data and checked by script (see [How the notes were checked](#how-the-notes-were-checked)). Nobody has played them on a guitar yet.

**Notation:** `5/7` is string 5, fret 7. Strings are numbered 1 (high E) to 6 (low E). In the tabs, `D` and `U` are down- and upstrokes, `h` hammer-on, `p` pull-off, `=` keep the note ringing, `r` rest. The numbers above are the beats.

---

## Corrections to PRACTICE-RESEARCH.md

**1. Petrucci's picking exercise is described wrongly.**
> "One note repeated, then 2, 3 and 4 notes on one string … Petrucci (same routine)"

The page says something else: "I'll start with one-note per-string exercises, then two-note per-string, then three, then four." These cross the strings; they do not stay on one. He alternate-picks them instead of sweeping because "it takes care of inside and outside the string picking". One-string repetition is still the right first exercise, but it needs another source or none. READ: [MusicRadar](https://www.musicradar.com/how-to/learn-john-petruccis-ultimate-guitar-warm-up-routine).

**2. The table of unbroken sweeps is too short in every row.**
> "a sweep runs through strings with one note and is interrupted where a string has two"

The note counts are all correct. The runs are not: a string with two notes belongs to **both** runs. Its lower note ends the run from the bass, and its upper note starts the run to the treble. The largest effect: major C and minor E contain a full **six-string** sweep with no slur in the middle, where the table gives 5–1. The corrected table is in [Part 4](#the-corrected-sweep-table). Source: computed from `handouts.ts`.

**3. Step 3 starts with harder shapes and leaves several out.**
> "**Strings 3–1.** Major A and E, minor A and D."

Eight of the ten shapes can be swept on strings 3–1 (all but major G and minor C). Major A and E both need a finger roll. Minor A, minor D and major D/C need none on those strings, so they should come first. Source: computed, plus OWN judgment on difficulty.

**4. Step 5 pairs an easy shape with the hardest one.**
> "**Strings 5–1.** Major C and minor E."

Major C has no roll at all on strings 5–1. Minor E needs two, one of them across three strings (3/5, 2/5, 1/5). The better minor partner is minor A, with a hammer-on on string 5 (5/12 to 5/15). Source: computed, plus OWN.

**5. Rolling is not always needed.**
> "All ten shapes have neighboring strings on the same fret. The finger has to roll from one to the next"

The first sentence is right for complete shapes. But the starting groups named above have no roll, and in others two fingers can share the fret (major E: 5/7 with finger 3, 4/7 with finger 4, as in the barre chord). Rolling can therefore be its own later step.

**6. The thesis supports less than the text suggests.**
> "The steps from two strings to six, and the pairing of each exercise with a real chord, follow a published master's thesis"

The order and the pairing are there. Three limits should be stated:

- It begins with alternate picking on one string, then on two.
- Its first sweep steps use **open** strings, not muted ones. I found no mention of rest strokes or finger rolling.
- The author leaves trying the exercises with students, to measure whether they work, for future research (section 6).

It is a reasoned method, not evidence. READ: [Brito, 2022](https://repositorio.ufu.br/bitstream/123456789/36459/1/T%C3%A9cnicaPalhetadaSweep.pdf), sections 4.3, 5.2, 5.3 and 6. About 20 of its middle pages are images without text; I viewed those with the two- and three-string exercises, not all of them.

**7. Two links do not support their cell.**

- *Sweep motion, "Two, then three muted strings"* links to Guitar World's "getting started" lesson. Its first exercise is a sounding Cmaj7 arpeggio on two strings. Muted-string sweeping is in [Helleshaar's lesson](https://guitarworld.com/lessons/diminished-arpeggios-using-small-arpeggio-shapes-and-inversions) (Ex. 1B) and on [TrueFire's practice page](https://truefire.com/learn/sweep-picking-practice). All READ.
- *Through a progression, "nearest chord tone"* links to Guitar Player's Tom Kolb lesson, which never says this. The sentence is in [Charlie Griffiths's lesson](https://www.guitarworld.com/lessons/how-to-solo-melodically-over-jazz-standards): "making each chord change as smooth as possible by going to the nearest arpeggio note." Both READ.

**8. The tapping exercise is not Van Halen's own.** The linked lesson is by Andy Aledort and quotes no Van Halen words. The exercise is described correctly. READ: [Guitar World](https://www.guitarworld.com/lessons/how-to-two-hand-tap-like-eddie-van-halen).

**9. Travis and Atkins are not the same technique.**
> "Travis picking and Chet Atkins †"

Travis used the thumb and one finger; Atkins used the thumb and three. Details in [Part 5](#part-5-claims-checked-and-players-own-words).

**Checked and correct:** the claim about slow sweeps ("Even guitarists who are able to get the sweeping motion happening just fine at quicker tempos … revert to picking each string individually as soon as they slow it down", [Ben Higgins](https://www.guitarworld.com/lessons/master-sweeping-learning-rest-stroke), READ), and Petrucci's order and his caution about fast bursts (READ, link in 1).

---

## Part 1. The picking hand

### Four rules that decide the order

1. **Outside or inside.** On two strings, *outside* picking is down on the thicker string and up on the thinner one. *Inside* is the reverse. ([Barnard](https://www.guitarworld.com/lessons/string-skipping-arpeggios-wide-interval-phrasing) defines it the same way, READ.)
2. **Notes per string decide the crossings.** Going up with alternate picking, two notes per string from a downstroke gives only inside crossings; from an upstroke, only outside ones. Three notes per string alternates the two. (OWN)
3. **A sweep turns around cleanly only on an even number of notes.** Gambale: "you need an even number of notes on the string where the reversal takes place" ([READ](https://www.slideshare.net/slideshow/sweep-picking/53130957); a scan of his magazine article, uploaded by a third party).
4. **Escape motion** is a picking motion "that moves away from the body of the guitar during part of its travel", so the pick can clear a string ([Troy Grady](https://troygrady.com/primer/understanding-escape-motion/), overview READ; the chapters are for members and were not read). "Stringhopping" is his name for the tiring version, where the same muscles lift the pick on both strokes (SNIPPET).

### Slow or fast? The teachers disagree

| Position | Who |
| --- | --- |
| Very slow, then +5 bpm after ten perfect repetitions | [Nita Strauss](https://www.premierguitar.com/lessons/drop-dead-shred-sweep-city), READ |
| +2–4 bpm at a time, back down at the first mistake | [TrueFire](https://truefire.com/learn/sweep-picking-practice), READ |
| Learn slowly, then bursts of double speed from about 60 bpm | [David Schneider](https://www.premierguitar.com/lessons/beginner/speed-burst-guitar), READ |
| Test the motion on one fast repeated note; "Starting slowly and building up speed does not work" | [Practicing Guitar](https://practicing-guitar.readthedocs.io/en/latest/part-1-on-technique/speed.html), READ |
| At a slow tempo, a sweep falls apart into separate strokes | [Ben Higgins](https://www.guitarworld.com/lessons/master-sweeping-learning-rest-stroke), READ |

**Recommendation (OWN):** the fretting hand learns slowly; the picking motion is tested early, in very short groups at a comfortable medium speed. That is why most sweep warm-ups below are "one stroke, then wait": the motion is real, but there is time to relax.

Tempos below are OWN unless a source is named, because few lessons print one. "Done" means three clean repetitions in a row, as in the first pass.

### 1.1 Alternate picking on one string

- **Trains:** equal down- and upstrokes, both hands arriving together.
- **First:** holding the pick, one clean fretted note.
- **Exercise:** four strokes per note, then two, then one, so only the fretting hand gets faster.

```
bar 1  Aaeol
         1  .  .  .  2  .  .  .  3  .  .  .  4  .  .  .
pick     D  U  D  U  D  U  D  U  D  U  D  U  D  U  D  U
e       |5--5--5--5--7--7--7--7--8--8--8--8--7--7--7--7--|
B       |------------------------------------------------|
G       |------------------------------------------------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   1  1  1  1  3  3  3  3  4  4  4  4  3  3  3  3
tone     R  R  R  R  2  2  2  2  b3 b3 b3 b3 2  2  2  2
bar 2  Aaeol
         1  .  .  .  2  .  .  .  3  .  .  .  4  .  .  .
pick     D  U  D  U  D  U  D  U  D  U  D  U  D  U  D  U
e       |5--5--7--7--8--8--7--7--5--5--7--7--8--8--7--7--|
B       |------------------------------------------------|
G       |------------------------------------------------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   1  1  3  3  4  4  3  3  1  1  3  3  4  4  3  3
tone     R  R  2  2  b3 b3 2  2  R  R  2  2  b3 b3 2  2
bar 3  Aaeol
         1  .  .  .  2  .  .  .  3  .  .  .  4  .  .  .
pick     D  U  D  U  D  U  D  U  D  U  D  U  D  U  D  U
e       |5--7--8--7--5--7--8--7--5--7--8--7--5--7--8--7--|
B       |------------------------------------------------|
G       |------------------------------------------------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   1  3  4  3  1  3  4  3  1  3  4  3  1  3  4  3
tone     R  2  b3 2  R  2  b3 2  R  2  b3 2  R  2  b3 2
```

- **Tempo:** 50 bpm in sixteenths. **Done:** 80 bpm, and up- and downstrokes sound the same with eyes closed.
- **Faults:** hands out of step (go back to two strokes per note); weak upstrokes (accent only the upstrokes for a bar); stiff forearm (play one bar, rest one bar).
- **Variations:** start on an upstroke; accent every third note; play each note of a triad twice ([Humphries](https://www.premierguitar.com/lessons/cram-session-alternate-picking), Ex. 4, READ); bursts (Schneider, above).
- **On form:** pick from the wrist, and "It's very important that your upstrokes and downstrokes sound the same" ([Barnard](https://www.guitarworld.com/lessons/easy-way-master-alternate-picking), READ).

### 1.2 Changing strings: outside, inside, skipping

- **Trains:** the string change. Gilbert: "The hardest thing about alternate picking is when you have to go to the next string" ([quoted by Troy Grady](https://guitarworld.com/lessons/intense-rock-picking-a-brief-look-at-paul-gilberts-alternate-picking-technique), READ).
- **First:** 1.1 at 70 bpm.
- **Order:** outside, inside, then a skipped string. The first two use the same notes, so only the stroke changes.

Outside:

```
Apent
         1  .  .  .  2  .  .  .  3  .  .  .  4  .  .  .
pick     D  U  D  U  D  U  D  U  D  U  D  U  D  U  D  U
e       |------------------------------------------------|
B       |---8--5--8-----8--5--8-----8--5--8-----8--5--8--|
G       |7-----------7-----------7-----------7-----------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   3  4  1  4  3  4  1  4  3  4  1  4  3  4  1  4
tone     4  b7 5  b7 4  b7 5  b7 4  b7 5  b7 4  b7 5  b7
```

Inside (same notes, starting with an upstroke):

```
Apent
         1  .  .  .  2  .  .  .  3  .  .  .  4  .  .  .
pick     U  D  U  D  U  D  U  D  U  D  U  D  U  D  U  D
e       |------------------------------------------------|
B       |---8--5--8-----8--5--8-----8--5--8-----8--5--8--|
G       |7-----------7-----------7-----------7-----------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   3  4  1  4  3  4  1  4  3  4  1  4  3  4  1  4
tone     4  b7 5  b7 4  b7 5  b7 4  b7 5  b7 4  b7 5  b7
```

Skipping string 2, all crossings outside:

```
Apent
         1  .  .  .  2  .  .  .  3  .  .  .  4  .  .  .
pick     D  U  D  U  D  U  D  U  D  U  D  U  D  U  D  U
e       |---8--5--8-----8--5--8-----8--5--8-----8--5--8--|
B       |------------------------------------------------|
G       |7-----------7-----------7-----------7-----------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   3  4  1  4  3  4  1  4  3  4  1  4  3  4  1  4
tone     4  b3 R  b3 4  b3 R  b3 4  b3 R  b3 4  b3 R  b3
```

- **Tempo:** 50 bpm in sixteenths. **Done:** outside at 80, inside at 70, skip at 65.
- **Faults:** the pick catches the next string (make the stroke smaller, use the outside version first); the change comes late (loop only the two notes around it); the idle string rings (rest a spare fretting finger on it).
- **Which is harder?** Rob Thorpe finds inside harder and asks for both ([READ](https://www.fundamental-changes.com/guitar-alternate-picking-technique/)). Gilbert prefers outside, above all for skips ([READ](https://intimateaudio.com/psycho_licks.gilbert.html)).
- **Variations:** one, two, three, then four notes per string across all six (Petrucci's order); octaves and sixths for skips (Barnard, rule 1).
- **Gilbert's easier way in:** pick only where the string changes and let hammer-ons and pull-offs play the rest. "Keep the tempo slow", in five-minute sessions ([his own column](https://www.premierguitar.com/lessons/shred-your-enthusiasm-how-to-practice-pole-vaulting), READ).

### 1.3 Economy picking

- **Trains:** alternate picking that becomes a two-string sweep at each change.
- **First:** 1.2 and the two-string sweep (Part 2, stage 2).
- **Exercise:** three notes per string. The last downstroke on a string continues into the next.

Going up:

```
Aaeol
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   U   D   D   U   D   D   U   D   D   =   =
e       |------------------------------------------------|
B       |------------------------------------------------|
G       |------------------------------------5-----------|
D       |------------------------5---7---9---------------|
A       |------------5---7---8---------------------------|
E       |5---7---8---------------------------------------|
finger   1   3   4   1   3   4   1   2   4   1
tone     R   2   b3  4   5   #5  b7  R   2   b3
```

Coming down:

```
Aaeol
         1   .   .   2   .   .   3   .   .   4   .   .
pick     U   D   U   U   D   U   U   D   U   =   =   =
e       |------------------------------------------------|
B       |------------------------------------------------|
G       |------------------------------------------------|
D       |9---7---5---------------------------------------|
A       |------------8---7---5---------------------------|
E       |------------------------8---7---5---------------|
finger   4   2   1   4   3   1   4   3   1
tone     2   R   b7  #5  5   4   b3  2   R
```

- **Tempo:** Gambale gives 60–100 bpm for sixteenths and says to practice only the ascending notes at first (READ, rule 3). For this learner: 50 bpm in triplets. **Done:** 80, with no louder note at the changes.
- **Faults:** two separate downstrokes (use a rest stroke at the change); rushing the change (accent the beat); stuck at the turn (play an even number of notes on the turning string).
- **Stretch:** 4/5 to 4/9 covers five frets. Move the pattern up the neck if it pulls.
- **Variations:** one and three notes on alternate strings; pentatonic; ascending only, then descending only ([Chris Brooks](https://www.guitarworld.com/lessons/how-to-use-economy-picking), READ).

### 1.4 Palm muting

- **Trains:** a short, thick note, and control of how short.
- **First:** steady downstrokes on an open string.
- **Exercise:** four eighths open, four muted, four half-muted, on string 5 or 6. Then mute the low note and let the chord ring.
- **Tempo:** 70 bpm in eighths. **Done:** three clearly different note lengths, same volume, no change of pitch.
- **Where the hand goes:** on the strings right where they cross the bridge. Too far from it and the notes "become dull thuds" ([Kirk Hammett, his words](https://www.guitarworld.com/lessons/playing-tips-metallicas-kirk-hammett), READ). A millimeter or two changes the sound ([Humphries](https://www.guitarworld.com/lessons/palm-muting-rhythm-guitar), READ).
- **Faults:** pressing hard (on a floating bridge the strings go sharp, Hammett); choking the note (move back toward the bridge); too much distortion (practice clean).

### 1.5 Downpicking, gallops and reverse gallops

- **Trains:** relaxed endurance and exact timing.
- **First:** 1.4.
- **Order:** quarters with a silent bar after each, eighths, short bursts with rests, gallop, reverse gallop. The start follows [Jamie Hunt's lesson](https://www.guitarworld.com/lessons/techniques/downpicking) (READ).

Gallop (`5/0` is the open A string, palm muted):

```
Apent
         1  .  .  .  2  .  .  .  3  .  .  .  4  .  .  .
pick     D  =  D  U  D  =  D  U  D  =  D  U  D  =  D  U
e       |------------------------------------------------|
B       |------------------------------------------------|
G       |------------------------------------------------|
D       |------------------------------------------------|
A       |0-----0--0--0-----0--0--0-----0--0--0-----0--0--|
E       |------------------------------------------------|
tone     R     R  R  R     R  R  R     R  R  R     R  R
```

Reverse gallop:

```
Apent
         1  .  .  .  2  .  .  .  3  .  .  .  4  .  .  .
pick     D  U  D  =  D  U  D  =  D  U  D  =  D  U  D  =
e       |------------------------------------------------|
B       |------------------------------------------------|
G       |------------------------------------------------|
D       |------------------------------------------------|
A       |0--0--0-----0--0--0-----0--0--0-----0--0--0-----|
E       |------------------------------------------------|
tone     R  R  R     R  R  R     R  R  R     R  R  R
```

- **Tempo:** downpicked eighths at 80 bpm, gallop at 60. No source read gives a beginner's tempo. The only number found for downpicked eighths is 175 bpm, in a [thrash lesson](https://www.premierguitar.com/lessons/cram-session-thrash-metal-rhythms) (READ): a distant target.
- **Dose:** 20–30 seconds of playing, the same of rest, four times. **Done:** the last bar sounds like the first and the forearm is loose.
- **Faults:** arm tension (move from the wrist, with "complete relaxation", [Griffiths](https://www.musicradar.com/how-to/guitar-skills-improve-your-metal-downpicking-speed), READ); squeezing the pick when tired ("resist this", [Brendon Small](https://www.premierguitar.com/shredmental-hell-bent-for-rhythm), READ); the gallop turning into a triplet (count "1 – and a", [Humphries](https://guitarworld.com/lessons/gallop-rhythms-heavy-metal-guitar-part-1), READ).
- **Stop** at burning or pain.

### 1.6 Hybrid picking (pick and fingers)

- **Trains:** notes on separate strings without crossing with the pick.
- **First:** a held chord and clean downstrokes. No speed needed.
- **Exercise:** pick on string 4, middle finger (`m`) on 3, ring finger (`a`) on 2. Hold the notes and let them ring.

```
Am
         1   .   2   .   3   .   4   .
pick     D   m   a   m   D   m   a   m
e       |--------------------------------|
B       |--------5---------------5-------|
G       |----5-------5-------5-------5---|
D       |7---------------7---------------|
A       |--------------------------------|
E       |--------------------------------|
finger   3   1   1   1   3   1   1   1
tone     R   b3  5   b3  R   b3  5   b3
```

- **Tempo:** 60 bpm in eighths. **Done:** 90, all three strings equally loud.
- **Faults:** the picked note is louder (play the pick softer, or mute it lightly with the palm); fingers snap the string (use the pad); the grip loosens (smaller motions).
- **Variations:** the same phrase picked, then hybrid ([Gibson](https://www.premierguitar.com/lessons/country/hybrid-picking-guitar-lesson), READ); rolls forward and back, triplets, then the little finger ([Leslie](https://www.guitarplayer.com/lessons/hybrid-picking-on-acoustic-how-to-take-your-first-steps), READ); sixths and banjo rolls ([Barnard](https://www.guitarworld.com/lessons/five-ways-to-improve-hybrid-picking), READ).

### 1.7 Fingerstyle on electric

- **Trains:** a thumb that keeps the beat while the fingers do something else.
- **First:** an A chord held cleanly.
- **Order:** thumb alone; fingers **on** the beat; fingers **between** beats; then a tune. Every lesson read that gives an order starts with the thumb, including [Tommy Emmanuel's](https://www.guitarworld.com/lessons/tommy-emmanuel-thumbpicking-masterclass) (READ).

Thumb alone (`t`), palm resting lightly on the bass strings:

```
A
         1   2   3   4
pick     t   t   t   t
e       |----------------|
B       |----------------|
G       |----------------|
D       |----2-------2---|
A       |0---------------|
E       |--------0-------|
finger       2       2
tone     R   5   5   5
```

Then one finger (`i`) after beats 2 and 4:

```
A
         1   .   2   .   3   .   4   .
pick     t   =   t   i   t   =   t   i
e       |--------------------------------|
B       |------------2---------------2---|
G       |--------------------------------|
D       |--------2---------------2-------|
A       |0-------------------------------|
E       |----------------0---------------|
finger           2   3           2   3
tone     R       5   3   5       5   3
```

- **Tempo:** 60 bpm. **Done:** 90, for one minute, while counting aloud.
- **Faults:** the thumb waits for the finger (return to thumb alone); bass louder than melody (light palm mute "just behind the bridge", [Weaver](https://www.premierguitar.com/lessons/country/chet-atkins-guitar-lesson), READ); syncopation too early (stay on the beat longer).
- **Variations:** pinch on beat 1; the same thumb on other chords; a middle-index-thumb-middle roll ([Emmanuel, his words](https://www.guitarworld.com/lessons/tommy-emmanuel-master-class-exclusive-tips-fingerpicking-flatpicking-harp-harmonics-more), READ).

### 1.8 Two-hand tapping

- **Trains:** hammer-ons and pull-offs without the pick, and muting.
- **First:** a pull-off as loud as the picked note.
- **Exercise:** tap 12 (`T`, with the middle finger, so the pick stays in the hand), pull off to 5, hammer 8. These are the three notes of A minor.

```
Am
         1   .   .   2   .   .   3   .   .   4   .   .
pick     T   p   h   T   p   h   T   p   h   T   p   h
e       |12--5---8---12--5---8---12--5---8---12--5---8---|
B       |------------------------------------------------|
G       |------------------------------------------------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger       1   4       1   4       1   4       1   4
tone     5   R   b3  5   R   b3  5   R   b3  5   R   b3
```

- **Tempo:** 60 bpm in triplets. **Done:** 100, all three notes equally loud, no other string sounding.
- **Faults:** weak pull-off (pull slightly sideways); uneven triplets (accent the tap); noise (palm on the bass strings, underside of the fretting fingers on the thinner ones, less gain). Sources, all READ: [Aledort](https://www.guitarworld.com/lessons/how-to-two-hand-tap-like-eddie-van-halen), [Goulding](https://www.guitarworld.com/lessons/last-licks-how-perform-fretboard-tapping), [Barnard](https://www.guitarworld.com/lessons/5-ways-to-make-two-hand-tapping-work-for-you).
- **Variations:** other strings; move the tap to 13 (now F major); change the fretting-hand notes; string skipping later.

### Order for this learner (OWN)

1. Now: 1.1 and 1.4.
2. Next: 1.2 outside, together with two-string sweep motion.
3. Whenever a softer sound is wanted: 1.6 or 1.7, which depend on nothing else.
4. After the three-string sweep: 1.3 and 1.8.
5. Only if the music asks for it: 1.5.

---

## Part 2. Sweep picking: the full order

| Stage | What | Why here | Move on when |
| --- | --- | --- | --- |
| 0 | One-string alternate picking; one triad shape by heart | The fretting hand must not need thought | Shape played with eyes closed |
| 1 | **Rest stroke:** push through a string until the pick stops on the next | One motion instead of several | The pick lands every time |
| 2 | Two muted strings, then three, down and up | Motion without fretting problems | Even clicks at 90 bpm in triplets |
| 3 | Three strings, three different fingers | No rolling yet | 90 bpm in triplets |
| 4 | **Rolling** across two strings, then three | Fixes notes that ring together | No two notes overlap |
| 5 | **The turn** on string 1 (two notes, pull-off) | The change of direction is its own skill | The three top notes are equal |
| 6 | Four strings | First eight-note group | 60 bpm in sixteenths |
| 7 | Five strings | The usual size in rock | 80 bpm in triplets |
| 8 | Six strings, and shapes with two notes on an inner string | Long path, more to mute | 60 bpm in sixteenths |
| 9 | Subdivisions and bursts | Rhythm control, not more notes | Clean switch both ways |
| 10 | Chord changes in one area | It becomes music | A backing track, no stops |

**How the sources order it** (all READ). Two strings up to six: [Griffiths](https://www.guitarworld.com/lessons/sweep-picking-how-to-get-started) and the thesis. Starting on the top three strings: [Strauss](https://www.guitarworld.com/lessons/sweep-picking-with-nita-strauss), [Schneider](https://www.premierguitar.com/lessons/shred/get-started-with-sweep-picking). Small shapes before five or six strings: "First learn stand, THEN learn fly" (Helleshaar). One dissenter: [Batio](https://www.guitarworld.com/lessons/getting-started-with-proper-sweep-picking-technique) uses a six-string barre chord in his second figure.

### Rest strokes
Schneider: "Play through the string and let the pick rest on the next string." Humphries: "The key to this technique is to use a rest stroke on each string" ([READ](https://www.premierguitar.com/lessons/cram-session-sweep-picking)). A limit (OWN): the last note before a jump cannot be a rest stroke, so the first loops here never jump.

### Muting and rolling

- **One string fretted at a time**, "this is key!" (Griffiths, READ).
- **Fretting hand:** Malmsteen mutes each string right after picking it, "by lightly lifting—or 'rolling'—your fretting finger" ([his own column](https://www.guitarworld.com/lessons/clean-sweep-mastering-sweep-picked-arpeggios-yngwie-malmsteen), READ).
- **Picking hand:** the side of the palm rests on the strings thicker than the one being played ([Griffiths, MusicRadar](https://www.musicradar.com/how-to/guitar-skills-sweep-picking-lessons), and TrueFire, READ).
- **How to roll (OWN):** going to a thinner string, fret the first note with the fingertip, then flatten the finger so its pad takes the next string while the tip stops pressing. Coming back, do the reverse. The finger keeps touching the string it leaves.
- **Test (OWN):** stop after any note and strum everything. Only that note should sound.

### The turnaround
On string 1 the best first version is: down on the lower note, **up** on the higher one, pull off, keep going up. The pick is already travelling the right way.

Two common versions need a small jump, so they come later (OWN, from Gambale's rule):

- Hammering the high note. The pick has finished a downstroke past string 1 and must jump back over it.
- A loop that ends with an upstroke on string 2 and restarts with a downstroke on string 3.

Strauss says the pull-off at the top is "often glossed over" (READ).

### Rhythm
Match the group to the subdivision, so the accent always lands on the same note (OWN):

| Strings (up and back) | Notes | Fits |
| --- | --- | --- |
| 2 | 4 | eighths, sixteenths |
| 3 | 6 | triplets, sextuplets |
| 4 | 8 | eighths, sixteenths |
| 5, with a hammer-on and pull-off on string 5 | 12 | triplets, sextuplets |
| 6, with two notes on strings 6 and 1 | 15 and a rest | sixteenths |

Griffiths keeps **one metronome tempo** and changes the subdivision: eighths, triplets, sixteenths, quintuplets, sextuplets, two minutes a day (READ). Al Joseph moves one arpeggio from quarters to sixteenths ([READ](https://www.premierguitar.com/lessons/the-shred-decoders-guide-to-sweep-picking)). This separates "faster" from "different", so it suits the app.

**Published tempos** (READ): 40–50 bpm for a two-note drill, 60 for a three-string block, and a four-week path from 60 to about 110 (TrueFire, a commercial page with no data behind it); 100 bpm as the target for a sixteenth-note study (Griffiths). I would not promise four weeks.

### Triads, then sevenths; the four qualities
Major and minor first, because the teacher's sheet has them. Then diminished and augmented as **one moved note** from a shape already known:

```
bar 1  A
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   U   U   U
e       |--------9---9-------------------9---9-----------|
B       |----10----------10----------10----------10------|
G       |9-------------------9---9-------------------9---|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   2   4   3   3   4   2   2   4   3   3   4   2
tone     5   R   3   3   R   5   5   R   3   3   R   5
bar 2  Am
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   U   U   U
e       |--------8---8-------------------8---8-----------|
B       |----10----------10----------10----------10------|
G       |9-------------------9---9-------------------9---|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   2   4   1   1   4   2   2   4   1   1   4   2
tone     5   R   b3  b3  R   5   5   R   b3  b3  R   5
bar 3  Adim
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   U   U   U
e       |--------8---8-------------------8---8-----------|
B       |----10----------10----------10----------10------|
G       |8-------------------8---8-------------------8---|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   1   4   2   2   4   1   1   4   2   2   4   1
tone     b5  R   b3  b3  R   b5  b5  R   b3  b3  R   b5
bar 4  Aaug
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   U   U   U
e       |--------9---9-------------------9---9-----------|
B       |----10----------10----------10----------10------|
G       |10------------------10--10------------------10--|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   2   3   1   1   3   2   2   3   1   1   3   2
tone     #5  R   3   3   R   #5  #5  R   3   3   R   #5
```

From major, lower the third for minor, then lower the fifth too for diminished. For augmented, raise the fifth of the major shape. Augmented shapes repeat every four frets, and diminished **seventh** shapes every three, because their intervals are equal. Then sevenths, as four strings with one note each, which is a row of the teacher's *Tétrades* sheet (Part 3).

The triad sheet has only major and minor. The diminished and augmented shapes are additions.

### Common faults

| Fault | Cause | Fix |
| --- | --- | --- |
| Sounds like a strummed chord | Fingers stay down | Release after each note; do the test above |
| Middle notes rush | The pick falls faster than the fingers move | Accent the middle note; play one stroke and stop ([Hess](https://tomhess.net/Beginner-Sweep-Picking-Guide) names this fault, READ) |
| Separate downstrokes | Playing too slowly, or lifting the pick | Rest stroke; one stroke at medium speed, then wait |
| Upstrokes quieter | Pick angle does not change | Practice the way back alone, starting on string 1 |
| A scrape before the note | Fretting hand late | Slower; the finger lands first (TrueFire, READ) |
| Problems hidden by gain and echo | Tone | Practice clean first, then with some gain to hear noise |

**When not to sweep.** The thesis finds upstroke sweeps harder than alternate picking to control, and says slow, loud arpeggios are better alternate-picked, because braking the pick between strings costs more effort (READ, sections 5.2 and 6).

---

## Part 3. Arpeggios without sweep

### What to practice, in order

1. **One shape, naming 1, 3 and 5** (Part 4, step 1).
2. **Major against minor in the same place** (step 2).
3. **Two neighboring shapes joined** (step 3).
4. **Inversions on strings 3–1 along the neck** (step 12). [Kaple](https://www.premierguitar.com/lessons/beginner/how-to-map-triads) names each inversion aloud, then moves the shapes to other string sets (READ).
5. **Add the seventh.**
6. **Follow the chords by the nearest note.**
7. **Find the arpeggio inside the pentatonic.**

### Sevenths: one note changes each bar

```
bar 1  Amaj7
         1   .   2   .   3   .   4   .
pick     D   U   D   U   D   U   D   U
e       |--------------------------------|
B       |--------------------------------|
G       |--------------------------------|
D       |------------6---7---6-----------|
A       |----4---7---------------7---4---|
E       |5-------------------------------|
finger   2   1   4   3   4   3   4   1
tone     R   3   5   7   R   7   5   3
bar 2  A7
         1   .   2   .   3   .   4   .
pick     D   U   D   U   D   U   D   U
e       |--------------------------------|
B       |--------------------------------|
G       |--------------------------------|
D       |------------5---7---5-----------|
A       |----4---7---------------7---4---|
E       |5-------------------------------|
finger   2   1   4   2   4   2   4   1
tone     R   3   5   b7  R   b7  5   3
bar 3  Am7
         1   .   2   .   3   .   4   .
pick     D   U   D   U   D   U   D   U
e       |--------------------------------|
B       |--------------------------------|
G       |--------------------------------|
D       |------------5---7---5-----------|
A       |--------7---------------7-------|
E       |5---8-----------------------8---|
finger   1   4   3   1   3   1   3   4
tone     R   b3  5   b7  R   b7  5   b3
bar 4  Am7b5
         1   .   2   .   3   .   4   .
pick     D   U   D   U   D   U   D   U
e       |--------------------------------|
B       |--------------------------------|
G       |--------------------------------|
D       |------------5---7---5-----------|
A       |--------6---------------6-------|
E       |5---8-----------------------8---|
finger   1   4   2   1   3   1   2   4
tone     R   b3  b5  b7  R   b7  b5  b3
```

Start at 60 bpm; done at 90, saying which note changed (7 to ♭7, 3 to ♭3, 5 to ♭5). [Tom Kolb](https://guitarplayer.com/lessons/melodic-harmonic-framework-part-1) teaches sevenths as two stacked triads (maj7 = major + minor, 7 = major + diminished), a good second explanation (READ).

As a sweep, after stage 6. These are the *Tétrades* 1–5–7–3 voicings, one note at a time:

```
bar 1  Amaj7
         1   .   2   .   3   .   4   .
pick     D   D   D   D   U   U   U   U
e       |------------9---9---------------|
B       |--------9-----------9-----------|
G       |----9-------------------9-------|
D       |7---------------------------7---|
A       |--------------------------------|
E       |--------------------------------|
finger   1   3   3   3   3   3   3   1
tone     R   5   7   3   3   7   5   R
bar 2  A7
         1   .   2   .   3   .   4   .
pick     D   D   D   D   U   U   U   U
e       |------------9---9---------------|
B       |--------8-----------8-----------|
G       |----9-------------------9-------|
D       |7---------------------------7---|
A       |--------------------------------|
E       |--------------------------------|
finger   1   3   2   4   4   2   3   1
tone     R   5   b7  3   3   b7  5   R
bar 3  Am7
         1   .   2   .   3   .   4   .
pick     D   D   D   D   U   U   U   U
e       |------------8---8---------------|
B       |--------8-----------8-----------|
G       |----9-------------------9-------|
D       |7---------------------------7---|
A       |--------------------------------|
E       |--------------------------------|
finger   1   3   2   2   2   2   3   1
tone     R   5   b7  b3  b3  b7  5   R
bar 4  Am7b5
         1   .   2   .   3   .   4   .
pick     D   D   D   D   U   U   U   U
e       |------------8---8---------------|
B       |--------8-----------8-----------|
G       |----8-------------------8-------|
D       |7---------------------------7---|
A       |--------------------------------|
E       |--------------------------------|
finger   1   2   3   4   4   3   2   1
tone     R   b5  b7  b3  b3  b7  b5  R
```

Maj7 needs a roll across three strings, so begin with m7♭5, which uses four different fingers.

### Through a progression: ii–V–I in A, one position
First only the thirds and sevenths, which best define each chord ([Shadrick](https://www.premierguitar.com/guide-tone-arpeggios), READ). Little moves: D stays from Bm7 to E7, and G♯ stays from E7 to Amaj7.

```
bar 1  Bm7
         1   2   3   4
pick     D   =   U   =
e       |----------------|
B       |----------------|
G       |7---------------|
D       |--------7-------|
A       |----------------|
E       |----------------|
finger   4       4
tone     b3      b7
bar 2  E7
         1   2   3   4
pick     D   =   U   =
e       |----------------|
B       |----------------|
G       |--------7-------|
D       |6---------------|
A       |----------------|
E       |----------------|
finger   3       4
tone     3       b7
bar 3  Amaj7
         1   2   3   4
pick     D   =   U   =
e       |----------------|
B       |----------------|
G       |6---------------|
D       |--------6-------|
A       |----------------|
E       |----------------|
finger   3       3
tone     3       7
bar 4  Amaj7
         1   2   3   4
pick     D   =   =   =
e       |----------------|
B       |----------------|
G       |6---------------|
D       |----------------|
A       |----------------|
E       |----------------|
finger   3
tone     3
```

Then complete arpeggios. Each new chord starts on a nearby chord tone: A falls a half step to G♯, then B rises a whole step to C♯.

```
bar 1  Bm7
         1   .   2   .   3   .   4   .
pick     D   U   D   U   D   U   D   U
e       |----------------------------5---|
B       |------------------------7-------|
G       |----------------4---7-----------|
D       |--------4---7-------------------|
A       |----5---------------------------|
E       |7-------------------------------|
finger   4   2   1   4   1   4   4   2
tone     R   b3  5   b7  R   b3  5   b7
bar 2  E7
         1   .   2   .   3   .   4   .
pick     D   U   D   U   D   U   D   U
e       |4-------------------------------|
B       |----5---------------------------|
G       |--------7---4-------------------|
D       |----------------6---------------|
A       |--------------------7---5-------|
E       |----------------------------7---|
finger   1   2   4   1   3   4   2   4
tone     3   R   b7  5   3   R   b7  5
bar 3  Amaj7
         1   .   2   .   3   .   4   .
pick     D   U   D   U   D   U   D   U
e       |------------------------4---5---|
B       |--------------------5-----------|
G       |----------------6---------------|
D       |--------6---7-------------------|
A       |4---7---------------------------|
E       |--------------------------------|
finger   1   4   3   4   3   2   1   2
tone     3   5   7   R   3   5   7   R
bar 4  Amaj7
         1   .   2   .   3   .   4   .
pick     D   =   =   =   =   =   =   =
e       |--------------------------------|
B       |--------------------------------|
G       |6-------------------------------|
D       |--------------------------------|
A       |--------------------------------|
E       |--------------------------------|
finger   3
tone     3
```

Start at 60 bpm; done at 100, then with a backing track. Everything stays in frets 4–7.

**For I–IV–V**, step 12 has the triads. For a blues, [Munro](https://www.premierguitar.com/lessons/blues/blues-guitar-playing-the-changes) builds up in six steps: only 3 and ♭7, then the root, the 5th, the 13, the 9 and the 11. His rule: "Leap within and step across" (READ).

### Inside a pentatonic
The minor E shape of the sheet is the A minor pentatonic box at fret 5 without its D and G. One bar of scale, one bar of arpeggio:

```
bar 1  Apent
         1   .   2   .   3   .   4   .
pick     D   U   D   U   D   U   D   U
e       |8---5---------------------------|
B       |--------8---5-------------------|
G       |----------------7---5-----------|
D       |------------------------7---5---|
A       |--------------------------------|
E       |--------------------------------|
finger   4   1   4   1   3   1   3   1
tone     b3  R   b7  5   4   b3  R   b7
bar 2  Am
         1   .   2   .   3   .   4   .
pick     D   U   D   U   D   U   D   U
e       |8---5---------------------------|
B       |--------5-----------------------|
G       |------------5-------------------|
D       |----------------7---------------|
A       |--------------------7-----------|
E       |------------------------8---5---|
finger   4   1   1   1   3   3   4   1
tone     b3  R   5   b3  R   5   b3  R
```

Start at 70 bpm; done at 100. Why it matters: over A7, D7 and E7, the A minor pentatonic "doesn't give you the 3rd of any of the chords", and arpeggios do ([Schonbrun](https://www.premierguitar.com/fretboard-workshop-pentatonic-box-breakout), READ). He stays on the top two or three strings so it does not sound like an exercise.

### Skipping a string instead of sweeping
Two notes on string 3, two on string 1:

```
Am
         1   .   2   .   3   .   4   .
pick     D   h   U   h   p   D   p   r
e       |--------5---8---5---------------|
B       |--------------------------------|
G       |5---9---------------9---5-------|
D       |--------------------------------|
A       |--------------------------------|
E       |--------------------------------|
finger   1   4   1   4   1   4   1
tone     b3  5   R   b3  R   5   b3
```

Gilbert: "I hardly ever sweep arpeggios", and "With string skipping, it's best to start simple" ([READ](https://www.guitarplayer.com/technique/paul-gilbert-gives-a-classic-lesson-in-shred-tab-audio)). The reach from 5 to 9 is wide (about 100 mm), so learn it higher on the neck first. Gilbert also says to jump up an octave if the hand feels strain ([his column](https://www.premierguitar.com/shred-your-enthusiasm-aristocratic-arpeggios), READ).

### How players use them

- **Mark Knopfler:** a two-string triad pattern at the climax of the "Sultans of Swing" solo (Kolb, READ). The clearest single example to show the learner.
- **Jimi Hendrix, "Little Wing":** superimposed triads in the intro ([Barrett](https://www.guitarworld.com/lessons/techniques/how-to-use-triads-in-blues-solos), READ).
- **"Hotel California":** Kolb's last example draws on the Felder and Walsh duel (READ).
- **Vinnie Moore**, in his own words: three-note triads played in sixteenths, so the accent moves ([READ](https://www.guitarworld.com/lessons/refresh-your-lead-playing-with-vinnie-moores-guide-to-superimposing-triads-within-soloing-sequences)). A good variation for step 12.
- **Larry Carlton's stacked triads**, as taught by Corey Congilio: C, Em and G over Cmaj7 ([READ](https://www.guitarworld.com/lessons/artist-lessons/exporing-super-arpeggios-tab-and-video-lesson)).

---

## Part 4. The teacher's ten shapes as a complete path

**Key: A.** Major shapes are A major, minor shapes A minor. In this key the ten shapes sit between frets 2 and 15, and none needs an open string if the minor A shape is played at frets 12–15.

**For whoever builds it:** for the root A, `triadArpeggio` puts the minor A shape at frets 0–3, with open strings. Open strings cannot be rolled or released, so sweep exercises need that shape an octave higher. The sheet has no fingers or strokes; those below are mine (OWN).

### The ten shapes in A, with fingers

| Shape | Notes, low to high: string/fret (finger) |
| --- | --- |
| Major G | 6/5 (4) · 5/4 (3) · 4/2 (1) · 3/2 (1) · 2/2 (1) · 2/5 (4) · 1/5 (4) |
| Major E | 6/5 (2) · 5/4 (1) · 5/7 (4) · 4/7 (4) · 3/6 (3) · 2/5 (2) · 1/5 (2) |
| Major D | 6/9 (4) · 5/7 (2) · 4/7 (2) · 3/6 (1) · 3/9 (1, slide) · 2/10 (2) · 1/9 (1) |
| Major C | 6/9 (1) · 6/12 (4) · 5/12 (4) · 4/11 (3) · 3/9 (1) · 2/10 (2) · 1/9 (1) · 1/12 (4) |
| Major A | 6/12 (2) · 5/12 (2) · 4/11 (1) · 4/14 (3) · 3/14 (3) · 2/14 (3) · 1/12 (1) |
| Minor G | 6/5 (4) · 5/3 (2) · 4/2 (1) · 3/2 (1) · 3/5 (4) · 2/5 (4) · 1/5 (4) |
| Minor E | 6/5 (1) · 6/8 (4) · 5/7 (3) · 4/7 (3) · 3/5 (1) · 2/5 (1) · 1/5 (1) · 1/8 (4) |
| Minor D | 6/8 (2) · 5/7 (1) · 4/7 (1) · 4/10 (4) · 3/9 (3) · 2/10 (4) · 1/8 (2) |
| Minor C | 6/12 (4) · 5/12 (4) · 4/10 (2) · 3/9 (1) · 2/10 (2) · 2/13 (4) · 1/12 (3) |
| Minor A | 6/12 (1) · 5/12 (1) · 5/15 (4) · 4/14 (3) · 3/14 (3) · 2/13 (2) · 1/12 (1) |

These fingers are for slow, picked playing of the whole shape. Some sweep exercises use a different finger on the same note, where that removes a roll. The teacher may prefer others.

### The corrected sweep table

| Shape | Notes on strings 6→1 | Document | Correct unbroken runs |
| --- | --- | --- | --- |
| Major A | 1 1 2 1 1 1 | 6–4, 3–1 | 6–4, **4–1** |
| Major G | 1 1 1 1 2 1 | 6–2 | 6–2, **2–1** |
| Major E | 1 2 1 1 1 1 | 6–5, 4–1 | 6–5, **5–1** |
| Major D | 1 1 1 2 1 1 | 6–3, 2–1 | 6–3, **3–1** |
| Major C | 2 1 1 1 1 2 | 5–1 | **6–1** |
| Minor A | 1 2 1 1 1 1 | 6–5, 4–1 | 6–5, **5–1** |
| Minor G | 1 1 1 2 1 1 | 6–3, 2–1 | 6–3, **3–1** |
| Minor E | 2 1 1 1 1 2 | 5–1 | **6–1** |
| Minor D | 1 1 2 1 1 1 | 6–4, 3–1 | 6–4, **4–1** |
| Minor C | 1 1 1 1 2 1 | 6–2 | 6–2, **2–1** |

On the shared string, a run from the bass ends on the lower note and a run to the treble starts on the upper one. Example, major E: 5/7, 4/7, 3/6, 2/5, 1/5 is one five-string stroke.

### Rolls decide the difficulty more than the number of strings

| Strings | No roll | One roll of two strings | A roll of three strings |
| --- | --- | --- | --- |
| 3–1 | minor A, minor D, major D/C* | major E, major A | minor E, minor G |
| 4–1 | minor D, major C* | major E, minor A | minor E, major A |
| 5–1 | major C* | major E (with fingers 3 and 4), minor A | minor E (plus a second roll) |
| 6–1 | – | major C* | minor E (plus a second roll) |

\* With the turn on 1/12, the index plays string 3 and then string 1, with a note in between. It must let go early, but it does not roll. On strings 3–1 without the turn, fingers 2–4–3 avoid this.

### The path, compared with the document's seven steps

| New step | Document | Change |
| --- | --- | --- |
| 1 Know one shape | 1 | Same |
| 2 One note changes | – | Added here: major and minor in one place |
| 3 Join two shapes | – | Added here (the document has it outside the sweep order) |
| 4 Muted motion | 2 | Same, with a way to test it |
| 5 Three strings, no roll | 3 | New order: minor A, minor D, major D |
| 6 The roll | a fault only | Now a step |
| 7 The turn | 5, in passing | Now a step, before four strings |
| 8 Four strings | 4 | Minor D and major C come before major E and minor A |
| 9 Five strings | 5 | Minor A replaces minor E, which goes last |
| 10 Six strings | 6 | Major C and minor E need no slur in the middle; the other eight shapes do |
| 11 Rhythm | – | Added |
| 12 Music | 7 | Given exact notes |

Steps 1–3 do not depend on sweeping and can run in parallel with step 4. All tempos and tests are OWN.

### Step 1. Know one shape
**Goal:** know where 1, 3 and 5 are. Alternate picking, one note per click, saying the tone aloud.

```
bar 1  A
         1   2   3   4
pick     D   U   D   U
e       |----------------|
B       |----------------|
G       |----------------|
D       |------------7---|
A       |----4---7-------|
E       |5---------------|
finger   2   1   4   4
tone     R   3   5   R
bar 2  A
         1   2   3   4
pick     D   U   D   U
e       |--------5-------|
B       |----5-------5---|
G       |6---------------|
D       |----------------|
A       |----------------|
E       |----------------|
finger   3   2   2   2
tone     3   5   R   5
bar 3  A
         1   2   3   4
pick     D   U   D   U
e       |----------------|
B       |----------------|
G       |6---------------|
D       |----7-----------|
A       |--------7---4---|
E       |----------------|
finger   3   4   4   1
tone     3   R   5   3
bar 4  A
         1   2   3   4
pick     D   =   =   =
e       |----------------|
B       |----------------|
G       |----------------|
D       |----------------|
A       |----------------|
E       |5---------------|
finger   2
tone     R
```

```
bar 1  Am
         1   2   3   4
pick     D   U   D   U
e       |----------------|
B       |----------------|
G       |----------------|
D       |------------7---|
A       |--------7-------|
E       |5---8-----------|
finger   1   4   3   3
tone     R   b3  5   R
bar 2  Am
         1   2   3   4
pick     D   U   D   U
e       |--------5---8---|
B       |----5-----------|
G       |5---------------|
D       |----------------|
A       |----------------|
E       |----------------|
finger   1   1   1   4
tone     b3  5   R   b3
bar 3  Am
         1   2   3   4
pick     D   U   D   U
e       |5---------------|
B       |----5-----------|
G       |--------5-------|
D       |------------7---|
A       |----------------|
E       |----------------|
finger   1   1   1   3
tone     R   5   b3  R
bar 4  Am
         1   2   3   4
pick     D   U   D   =
e       |----------------|
B       |----------------|
G       |----------------|
D       |----------------|
A       |7---------------|
E       |----8---5-------|
finger   3   4   1
tone     5   b3  R
```

- **Tempo:** 60 → 80 bpm. **Done:** without looking at the diagram.
- **Faults:** naming frets instead of tones; trouble with the little finger at 5/7–4/7 (a small lift is fine at this speed).
- **Then:** one new shape at a time. Suggested: E, A, D, C, G.
- **Warm-up (about 1 minute):** the lower half, eight times at 60 bpm.

```
bar 1  A
         1   2   3   4
pick     D   U   D   U
e       |----------------|
B       |----------------|
G       |----------------|
D       |------------7---|
A       |----4---7-------|
E       |5---------------|
finger   2   1   4   4
tone     R   3   5   R
bar 2  A
         1   2   3   4
pick     D   U   D   =
e       |----------------|
B       |----------------|
G       |----------------|
D       |----------------|
A       |7---4-----------|
E       |--------5-------|
finger   4   1   2
tone     5   3   R
```


### Step 2. One note changes
**Goal:** hear that the third decides major or minor. Two fingers stay in place; only string 1 moves, from C♯ to C.

```
bar 1  A
         1   .   2   .   3   .   4   .
pick     D   U   D   U   D   U   D   U
e       |--------9---------------9-------|
B       |----10------10------10------10--|
G       |9---------------9---------------|
D       |--------------------------------|
A       |--------------------------------|
E       |--------------------------------|
finger   2   4   3   4   2   4   3   4
tone     5   R   3   R   5   R   3   R
bar 2  Am
         1   .   2   .   3   .   4   .
pick     D   U   D   U   D   U   D   U
e       |--------8---------------8-------|
B       |----10------10------10------10--|
G       |9---------------9---------------|
D       |--------------------------------|
A       |--------------------------------|
E       |--------------------------------|
finger   2   4   1   4   2   4   1   4
tone     5   R   b3  R   5   R   b3  R
```

- **Tempo:** 60 → 80 bpm. **Done:** you can say "major" or "minor" from the sound alone.
- **Two other places:** 3/14 2/14 1/12 against 3/14 2/13 1/12 (string 2 changes); 3/6 2/5 1/5 against 3/5 2/5 1/5 (string 3 changes).
- **Warm-up (about 1 minute):** the same at 50 bpm, six times, letting the notes ring.

### Step 3. Join two shapes
**Goal:** see that shapes overlap. E and D share 5/7, 4/7 and 3/6. The ring finger slides from 3/6 to 3/9; both notes are still picked.

```
bar 1  A
         1   .   2   .   3   .   4   .
pick     D   U   D   U   D   U   D   U
e       |----------------------------9---|
B       |------------------------10------|
G       |----------------6---9-----------|
D       |------------7-------------------|
A       |----4---7-----------------------|
E       |5-------------------------------|
finger   2   1   4   4   3   3   4   3
tone     R   3   5   R   3   5   R   3
bar 2  A
         1   .   2   .   3   .   4   .
pick     D   U   D   U   D   U   D   U
e       |9-------------------------------|
B       |----10--------------------------|
G       |--------9---6-------------------|
D       |----------------7---------------|
A       |--------------------7---4-------|
E       |----------------------------5---|
finger   3   4   3   3   4   4   1   2
tone     3   R   5   3   R   5   3   R
```

- **Tempo:** 60 → 80 bpm. **Done:** no gap at the slide, in both directions.
- **Faults:** looking late (look at fret 9 before moving); pressing hard during the slide.
- **Warm-up (about 1 minute):** only the join, eight times at 60 bpm.

```
bar 1  A
         1   2   3   4
pick     D   U   D   U
e       |----------------|
B       |------------10--|
G       |----6---9-------|
D       |7---------------|
A       |----------------|
E       |----------------|
finger   4   3   3   4
tone     R   3   5   R
bar 2  A
         1   2   3   4
pick     D   U   D   =
e       |----------------|
B       |----------------|
G       |9---6-----------|
D       |--------7-------|
A       |----------------|
E       |----------------|
finger   3   3   4
tone     5   3   R
```


### Step 4. Motion on muted strings
**Goal:** feel one stroke instead of several. Lay two or more fretting fingers across all strings without pressing, away from frets 5, 7 and 12, where harmonics ring. The pick stops against the next string after each click.

```
muted strings
         1   .   2   .   3   .   4   .
pick     D   D   U   U   D   D   U   U
e       |--------------------------------|
B       |----x---x-----------x---x-------|
G       |x-----------x---x-----------x---|
D       |--------------------------------|
A       |--------------------------------|
E       |--------------------------------|
```

```
muted strings
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   U   U   U
e       |--------x---x-------------------x---x-----------|
B       |----x-----------x-----------x-----------x-------|
G       |x-------------------x---x-------------------x---|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
```

- **Tempo:** two strings 60 → 100 bpm; three strings 60 → 90. **Done:** even clicks down and up, on strings 3–1 and on 5–3.
- **Faults:** clicks too close together (you are strumming: make each one land in time); the pick digs in (show less of the tip).
- **Warm-up (about 2½ minutes):** one stroke, then wait. At 60 bpm, six times on each of the five pairs of strings, then six times on strings 3–1.

```
muted strings
         1   .   2   .   3   .   4   .
pick     D   D   r   r   U   U   r   r
e       |--------------------------------|
B       |----x-----------x---------------|
G       |x-------------------x-----------|
D       |--------------------------------|
A       |--------------------------------|
E       |--------------------------------|
```

```
muted strings
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   r   r   r   U   U   U   r   r   r
e       |--------x---------------x-----------------------|
B       |----x-----------------------x-------------------|
G       |x-------------------------------x---------------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
```


### Step 5. Three strings, no roll
**Goal:** release each finger as the next note sounds.

A minor, A shape (fingers 3–2–1). Start here:

```
Am
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   U   U   U
e       |--------12--12------------------12--12----------|
B       |----13----------13----------13----------13------|
G       |14------------------14--14------------------14--|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   3   2   1   1   2   3   3   2   1   1   2   3
tone     R   b3  5   5   b3  R   R   b3  5   5   b3  R
```

A minor, D shape:

```
Am
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   U   U   U
e       |--------8---8-------------------8---8-----------|
B       |----10----------10----------10----------10------|
G       |9-------------------9---9-------------------9---|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   2   4   1   1   4   2   2   4   1   1   4   2
tone     5   R   b3  b3  R   5   5   R   b3  b3  R   5
```

A major, D shape. Only the last finger changes:

```
A
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   U   U   U
e       |--------9---9-------------------9---9-----------|
B       |----10----------10----------10----------10------|
G       |9-------------------9---9-------------------9---|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   2   4   3   3   4   2   2   4   3   3   4   2
tone     5   R   3   3   R   5   5   R   3   3   R   5
```

- **Tempo:** 60 → 90 bpm in triplets. **Done:** each of the three, with every note separate.
- **Faults:** the chord is held (do the "stop and strum" test); the second stroke on string 1 is late (it is a note like the others).
- **Warm-up (about 1 minute):** one stroke, then wait. Eight times at 60 bpm on each minor shape.

```
Am
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   =   =   =   U   U   U   =   =   =
e       |--------12--------------12----------------------|
B       |----13----------------------13------------------|
G       |14------------------------------14--------------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   3   2   1               1   2   3
tone     R   b3  5               5   b3  R
```


### Step 6. The roll
**Goal:** one finger, two strings, two separate notes.

Index, two strings:

```
A
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   U   U   U
e       |--------5---5-------------------5---5-----------|
B       |----5-----------5-----------5-----------5-------|
G       |6-------------------6---6-------------------6---|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   2   1   1   1   1   2   2   1   1   1   1   2
tone     3   5   R   R   5   3   3   5   R   R   5   3
```

Ring finger, two strings:

```
A
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   U   U   U
e       |--------12--12------------------12--12----------|
B       |----14----------14----------14----------14------|
G       |14------------------14--14------------------14--|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   3   3   1   1   3   3   3   3   1   1   3   3
tone     R   3   5   5   3   R   R   3   5   5   3   R
```

Index, three strings. The hardest; it can wait until after step 8:

```
Am
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   U   U   U
e       |--------5---5-------------------5---5-----------|
B       |----5-----------5-----------5-----------5-------|
G       |5-------------------5---5-------------------5---|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   1   1   1   1   1   1   1   1   1   1   1   1
tone     b3  5   R   R   5   b3  b3  5   R   R   5   b3
```

- **Tempo:** 50 → 80 bpm in triplets. **Done:** the rolled notes do not overlap, in both directions.
- **Faults:** the finger lifts off completely (keep it touching); it is flat from the start (begin on the tip).
- **Warm-up (about 40 seconds):** the roll alone, eight times at 50 bpm.

```
A
         1   .   2   .   3   .   4   .
pick     D   D   U   U   D   D   U   U
e       |----5---5-----------5---5-------|
B       |5-----------5---5-----------5---|
G       |--------------------------------|
D       |--------------------------------|
A       |--------------------------------|
E       |--------------------------------|
finger   1   1   1   1   1   1   1   1
tone     5   R   R   5   5   R   R   5
```


### Step 7. The turn
**Goal:** change direction on string 1. Down on 1/9, **up** on 1/12, pull off, and go back.

```
A
         1   .   2   .   3   .   4   .
pick     D   D   D   U   p   U   U   r
e       |--------9---12--9---------------|
B       |----10--------------10----------|
G       |9-----------------------9-------|
D       |--------------------------------|
A       |--------------------------------|
E       |--------------------------------|
finger   1   2   1   4   1   2   1
tone     5   R   3   5   3   R   5
```

```
Am
         1   .   2   .   3   .   4   .
pick     D   D   D   U   p   U   U   r
e       |--------5---8---5---------------|
B       |----5---------------5-----------|
G       |5-----------------------5-------|
D       |--------------------------------|
A       |--------------------------------|
E       |--------------------------------|
finger   1   1   1   4   1   1   1
tone     b3  5   R   b3  R   5   b3
```

- **Tempo:** 60 → 100 bpm in eighths, then 50 in sixteenths. **Done:** the three notes of the turn are equally long and loud. The minor version includes the three-string roll, so do major first.
- **Faults:** quiet pull-off; the index still holding 3/9 when 1/9 needs it.
- **Warm-up (about 40 seconds):** the turn alone, ten times at 60 bpm.

```
A
         1   .   2   .   3   .   4   .
pick     D   D   U   p   U   r   r   r
e       |----9---12--9-------------------|
B       |10--------------10--------------|
G       |--------------------------------|
D       |--------------------------------|
A       |--------------------------------|
E       |--------------------------------|
finger   2   1   4   1   2
tone     R   3   5   3   R
```

- **Later version**, without the pause. The pick must jump over string 3 before each new group:

```
A
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   p   U   D   D   D   U   p   U
e       |--------9---12--9---------------9---12--9-------|
B       |----10--------------10------10--------------10--|
G       |9-----------------------9-----------------------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   1   2   1   4   1   2   1   2   1   4   1   2
tone     5   R   3   5   3   R   5   R   3   5   3   R
```


### Step 8. Four strings
**Goal:** the first group that fits sixteenths. In this order:

```
Am
         1   .   2   .   3   .   4   .
pick     D   D   D   D   U   U   U   U
e       |------------8---8---------------|
B       |--------10----------10----------|
G       |----9-------------------9-------|
D       |10--------------------------10--|
A       |--------------------------------|
E       |--------------------------------|
finger   3   2   4   1   1   4   2   3
tone     b3  5   R   b3  b3  R   5   b3
```

```
A
         1   .   2   .   3   .   4   .
pick     D   D   D   D   U   U   U   U
e       |------------9---9---------------|
B       |--------10----------10----------|
G       |----9-------------------9-------|
D       |11--------------------------11--|
A       |--------------------------------|
E       |--------------------------------|
finger   3   1   2   1   1   2   1   3
tone     3   5   R   3   3   R   5   3
```

```
A
         1   .   2   .   3   .   4   .
pick     D   D   D   D   U   U   U   U
e       |------------5---5---------------|
B       |--------5-----------5-----------|
G       |----6-------------------6-------|
D       |7---------------------------7---|
A       |--------------------------------|
E       |--------------------------------|
finger   3   2   1   1   1   1   2   3
tone     R   3   5   R   R   5   3   R
```

```
Am
         1   .   2   .   3   .   4   .
pick     D   D   D   D   U   U   U   U
e       |------------12--12--------------|
B       |--------13----------13----------|
G       |----14------------------14------|
D       |14--------------------------14--|
A       |--------------------------------|
E       |--------------------------------|
finger   3   3   2   1   1   2   3   3
tone     5   R   b3  5   5   b3  R   5
```

- **Tempo:** 70 → 120 bpm in eighths, the same speed as 60 in sixteenths. **Done:** two shapes, one major and one minor.
- **Faults:** the first note is weak (start with the pick already touching string 4); strings 5 and 6 ring (palm).
- **Warm-up (about 1 minute):** up, wait, back, wait. Eight times at 60 bpm.

```
bar 1  Am
         1   .   2   .   3   .   4   .
pick     D   D   D   D   =   =   =   r
e       |------------8-------------------|
B       |--------10----------------------|
G       |----9---------------------------|
D       |10------------------------------|
A       |--------------------------------|
E       |--------------------------------|
finger   3   2   4   1
tone     b3  5   R   b3
bar 2  Am
         1   .   2   .   3   .   4   .
pick     U   U   U   U   =   =   =   r
e       |8-------------------------------|
B       |----10--------------------------|
G       |--------9-----------------------|
D       |------------10------------------|
A       |--------------------------------|
E       |--------------------------------|
finger   1   4   2   3
tone     b3  R   5   b3
```


### Step 9. Five strings
**Goal:** the size used most in rock.

A major, C shape, no roll:

```
A
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   D   D   U   p   U   U   U   U   r
e       |----------------9---12--9-----------------------|
B       |------------10--------------10------------------|
G       |--------9-----------------------9---------------|
D       |----11------------------------------11----------|
A       |12--------------------------------------12------|
E       |------------------------------------------------|
finger   4   3   1   2   1   4   1   2   1   3   4
tone     R   3   5   R   3   5   3   R   5   3   R
```

A minor, A shape. The hammer-on puts the root on the beat:

```
Am
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   h   D   D   D   D   U   U   U   U   U   p
e       |--------------------12--12----------------------|
B       |----------------13----------13------------------|
G       |------------14------------------14--------------|
D       |--------14--------------------------14----------|
A       |12--15----------------------------------15--12--|
E       |------------------------------------------------|
finger   1   4   3   3   2   1   1   2   3   3   4   1
tone     R   b3  5   R   b3  5   5   b3  R   5   b3  R
```

A major, E shape, like the barre chord:

```
A
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   D   D   r   U   U   U   U   U   r
e       |----------------5-------5-----------------------|
B       |------------5---------------5-------------------|
G       |--------6-----------------------6---------------|
D       |----7-------------------------------7-----------|
A       |7---------------------------------------7-------|
E       |------------------------------------------------|
finger   3   4   2   1   1       1   1   2   4   3
tone     5   R   3   5   R       R   5   3   R   5
```

A minor, E shape. Last:

```
Am
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   D   D   U   p   U   U   U   U   r
e       |----------------5---8---5-----------------------|
B       |------------5---------------5-------------------|
G       |--------5-----------------------5---------------|
D       |----7-------------------------------7-----------|
A       |7---------------------------------------7-------|
E       |------------------------------------------------|
finger   3   3   1   1   1   4   1   1   1   3   3
tone     5   R   b3  5   R   b3  R   5   b3  R   5
```

- **Tempo:** 50 → 80 bpm in triplets. **Done:** the first two.
- **Faults:** the way back is weaker (practice it alone, from string 1); the middle strings rush (accent beat 2).
- **Warm-up (about 50 seconds):** up only, twelve times at 60 bpm.

```
A
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   D   D   =   =   =   =   r   r   r
e       |----------------9-------------------------------|
B       |------------10----------------------------------|
G       |--------9---------------------------------------|
D       |----11------------------------------------------|
A       |12----------------------------------------------|
E       |------------------------------------------------|
finger   4   3   1   2   1
tone     R   3   5   R   3
```


### Step 10. Six strings
Major C and minor E are complete six-string sweeps. The hammer-on at the start and the pull-off at the end add the lowest note.

```
A
         1  .  .  .  2  .  .  .  3  .  .  .  4  .  .  .
pick     D  h  D  D  D  D  D  U  p  U  U  U  U  U  p  r
e       |------------------9--12-9-----------------------|
B       |---------------10----------10-------------------|
G       |------------9-----------------9-----------------|
D       |---------11----------------------11-------------|
A       |------12----------------------------12----------|
E       |9--12----------------------------------12-9-----|
finger   1  4  4  3  1  2  1  4  1  2  1  3  4  4  1
tone     3  5  R  3  5  R  3  5  3  R  5  3  R  5  3
```

```
Am
         1  .  .  .  2  .  .  .  3  .  .  .  4  .  .  .
pick     D  h  D  D  D  D  D  U  p  U  U  U  U  U  p  r
e       |------------------5--8--5-----------------------|
B       |---------------5-----------5--------------------|
G       |------------5-----------------5-----------------|
D       |---------7-----------------------7--------------|
A       |------7-----------------------------7-----------|
E       |5--8-----------------------------------8--5-----|
finger   1  4  3  3  1  1  1  4  1  1  1  3  3  4  1
tone     R  b3 5  R  b3 5  R  b3 R  5  b3 R  5  b3 R
```

In the other eight shapes, the string with two notes takes a hammer-on going up and a pull-off coming down. Example, on string 5:

```
A
         1  .  .  .  2  .  .  .  3  .  .  .  4  .  .  .
pick     D  D  h  D  D  D  D  U  U  U  U  U  p  U  r  r
e       |------------------5--5--------------------------|
B       |---------------5--------5-----------------------|
G       |------------6--------------6--------------------|
D       |---------7--------------------7-----------------|
A       |---4--7--------------------------7--4-----------|
E       |5--------------------------------------5--------|
finger   2  1  4  4  3  2  2  2  2  3  4  4  1  2
tone     R  3  5  R  3  5  R  R  5  3  R  5  3  R
```

- **Tempo:** 40 → 60 bpm in sixteenths. **Done:** one shape. More is optional: six strings are rarer in music than three to five (OWN).
- **Faults:** the roll at 6/12–5/12; bass strings ringing on the way back.
- **Warm-up (about 50 seconds):** the low end alone, ten times at 50 bpm.

```
A
         1   .   2   .   3   .   4   .
pick     D   h   D   D   U   U   U   p
e       |--------------------------------|
B       |--------------------------------|
G       |--------------------------------|
D       |------------11--11--------------|
A       |--------12----------12----------|
E       |9---12------------------12--9---|
finger   1   4   4   3   3   4   4   1
tone     3   5   R   3   3   R   5   3
```


### Step 11. Rhythm
Two beats of triplets, one beat at double speed, one beat held. Same motion, different speed.

```
Am
         1  .  .  .  .  .  2  .  .  .  .  .  3  .  .  .  .  .  4  .  .  .  .  .
pick     D  =  D  =  D  =  U  =  U  =  U  =  D  D  D  U  U  U  D  =  =  =  =  =
e       |------------12----12----------------------12-12-------------------------|
B       |------13----------------13-------------13-------13----------------------|
G       |14----------------------------14----14-------------14-14----------------|
D       |------------------------------------------------------------------------|
A       |------------------------------------------------------------------------|
E       |------------------------------------------------------------------------|
finger   3     2     1     1     2     3     3  2  1  1  2  3  3
tone     R     b3    5     5     b3    R     R  b3 5  5  b3 R  R
```

- **Tempo:** 50 → 70 bpm. **Done:** the burst starts and ends exactly on the click.
- **Then:** four strings in eighths and in sixteenths, at one tempo.
- **Warm-up (about 1 minute):** the one from step 5.

### Step 12. Music
**I–IV–V–I in A**, all on strings 3–1, frets 7–11. Three of the sheet's shapes become three chords: D shape (A), E shape (D), A shape (E). From A to D, one note stays and two move by a step or less.

```
bar 1  A
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   U   U   U
e       |--------9---9-------------------9---9-----------|
B       |----10----------10----------10----------10------|
G       |9-------------------9---9-------------------9---|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   2   4   3   3   4   2   2   4   3   3   4   2
tone     5   R   3   3   R   5   5   R   3   3   R   5
bar 2  D
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   U   U   U
e       |--------10--10------------------10--10----------|
B       |----10----------10----------10----------10------|
G       |11------------------11--11------------------11--|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   2   1   1   1   1   2   2   1   1   1   1   2
tone     3   5   R   R   5   3   3   5   R   R   5   3
bar 3  E
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   U   U   U
e       |--------7---7-------------------7---7-----------|
B       |----9-----------9-----------9-----------9-------|
G       |9-------------------9---9-------------------9---|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   3   3   1   1   3   3   3   3   1   1   3   3
tone     R   3   5   5   3   R   R   3   5   5   3   R
bar 4  A
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   =   =   =
e       |--------9---9-------------------9---------------|
B       |----10----------10----------10------------------|
G       |9-------------------9---9-----------------------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   2   4   3   3   4   2   2   4   3
tone     5   R   3   3   R   5   5   R   3
```

**i–iv–V–i in A minor.** The iv needs the three-string roll:

```
bar 1  Am
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   U   U   U
e       |--------8---8-------------------8---8-----------|
B       |----10----------10----------10----------10------|
G       |9-------------------9---9-------------------9---|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   2   4   1   1   4   2   2   4   1   1   4   2
tone     5   R   b3  b3  R   5   5   R   b3  b3  R   5
bar 2  Dm
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   U   U   U
e       |--------10--10------------------10--10----------|
B       |----10----------10----------10----------10------|
G       |10------------------10--10------------------10--|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   1   1   1   1   1   1   1   1   1   1   1   1
tone     b3  5   R   R   5   b3  b3  5   R   R   5   b3
bar 3  E
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   U   U   U
e       |--------7---7-------------------7---7-----------|
B       |----9-----------9-----------9-----------9-------|
G       |9-------------------9---9-------------------9---|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   3   3   1   1   3   3   3   3   1   1   3   3
tone     R   3   5   5   3   R   R   3   5   5   3   R
bar 4  Am
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   =   =   =
e       |--------8---8-------------------8---------------|
B       |----10----------10----------10------------------|
G       |9-------------------9---9-----------------------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   2   4   1   1   4   2   2   4   1
tone     5   R   b3  b3  R   5   5   R   b3
```

**One chord, three inversions.** Up one shape, down the next, up the last. The pick never jumps:

```
bar 1  A
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   U   U   U   D   D   D   =   =   =
e       |--------5---9-------------------12--------------|
B       |----5-----------10----------14------------------|
G       |6-------------------9---14----------------------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   2   1   1   3   4   2   3   3   1
tone     3   5   R   3   R   5   R   3   5
bar 2  A
         1   .   .   2   .   .   3   .   .   4   .   .
pick     U   U   U   D   D   D   U   U   U   =   =   =
e       |12------------------9---5-----------------------|
B       |----14----------10----------5-------------------|
G       |--------14--9-------------------6---------------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   1   3   3   2   4   3   1   1   2
tone     5   3   R   5   R   3   R   5   3
```

- **Tempo:** 50 → 80 bpm. **Done:** no pause at the bar lines, over a recorded chord loop.
- **It also works without sweep:** the same notes, slower, with alternate picking. That version can follow step 3.
- **Warm-up (about 1 minute):** the grips, one stroke per bar, four times at 60 bpm.

```
bar 1  A
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   =   =   =   =   =   =   r   r   r
e       |--------9---------------------------------------|
B       |----10------------------------------------------|
G       |9-----------------------------------------------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   2   4   3
tone     5   R   3
bar 2  D
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   =   =   =   =   =   =   r   r   r
e       |--------10--------------------------------------|
B       |----10------------------------------------------|
G       |11----------------------------------------------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   2   1   1
tone     3   5   R
bar 3  E
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   =   =   =   =   =   =   r   r   r
e       |--------7---------------------------------------|
B       |----9-------------------------------------------|
G       |9-----------------------------------------------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   3   3   1
tone     R   3   5
bar 4  A
         1   .   .   2   .   .   3   .   .   4   .   .
pick     D   D   D   =   =   =   =   =   =   r   r   r
e       |--------9---------------------------------------|
B       |----10------------------------------------------|
G       |9-----------------------------------------------|
D       |------------------------------------------------|
A       |------------------------------------------------|
E       |------------------------------------------------|
finger   2   4   3
tone     5   R   3
```


### How the notes were checked
A script imported `triadArpeggio` and `seventhVoicing` from `handouts.ts` and tested every tab in this file:

- Bars have the right length, and every note belongs to the chord or scale named above it.
- Every note in steps 1–3 and 5–11, and in the inversion exercise of step 12, belongs to the teacher's shape named for it. The chord progressions use his shapes moved to D and E; I checked those by hand.
- Hammer-ons go up and pull-offs go down, on one string.
- In every sweep loop except the "later version" in step 7, all string changes follow the direction of the stroke and all reversals happen on one string.
- No finger order is crossed inside a group. The hand moves only at the slide in step 3 and at the chord or inversion changes in step 12.
- The widest reach in the path is fingers 1–4 over frets 4–7, about 82 mm along the neck. Frets 1–4 in first position are about 97 mm. Outside the path, the economy scale and the string-skipping triad need about 100 mm. (Scale length 648 mm.)
- The seventh-chord sweeps match the *Tétrades* row exactly.
- The PDF's ten diagrams were compared by eye with the shapes in `handouts.ts`; they agree.

A script cannot judge comfort or tone. The teacher should confirm the fingers, and someone should play each tab.

---

## Part 5. Claims checked, and players' own words

### The † claims

| Claim | Result |
| --- | --- |
| Gilbert's outside-picking figure | **Confirmed in his own words.** Switching between two strings, "you have a choice to either go down-up", where the pick works "outside" the strings, "or up-down, which would be 'inside'". He uses outside picking for his two-string figure and says it makes string-skipping "a million times easier" ([1999 interview by Dale Turner](https://intimateaudio.com/psycho_licks.gilbert.html), READ). In 2010 he called his picking "mostly outside" ([READ](https://www.guitarworld.com/gw-archive/dear-guitar-hero-paul-gilbert-discusses-string-skipping-his-picking-attack-john-petrucci-and-more)). Players on a forum report that his famous *Intense Rock* phrase is not for beginners (forum READ, second-hand), so teach the idea, not the lick. |
| Gambale's three-notes-per-string economy picking | **Confirmed.** His book: "SPEED PICKING is actually partly alternate picking except, whenever a string is crossed, one stroke is used for the two notes". The thesis quotes it and describes his G major example as down-up-down, down-up-down (READ, section 4.3). His article adds three notes on strings 6–2, two on string 1, and the even-number rule. The technique is older: the thesis cites a 1768 mandolin method. Say he **systematized** it, not that he invented it. |
| Palm muting and downpicking | **Confirmed as standard practice** (lessons in 1.4 and 1.5). James Hetfield's own words describe the demand, not an exercise: "your timing has got to be dead on" and "A lot of practice is called for to build up your strength". He might do some downpicking to loosen up, "but I don't sit down and do a routine" ([late-1991 interview](https://www.musicradar.com/news/guitars/metallica-week-james-hetfield-on-down-picking-and-playing-live-173141), READ). Do not write "Hetfield's exercise". |
| Travis picking and Chet Atkins | **Confirmed, with the difference.** Atkins had only heard Travis on the radio: "I didn't see his fingers so I didn't know he was playing with just one finger and a thumb", and "I started fooling around with three fingers and a thumb" ([Encyclopedia.com, quoting *Down Beat*, 1989](https://www.encyclopedia.com/education/news-wires-white-papers-and-books/atkins-chet-0), READ). No exercise in Atkins's or Travis's own words was found. Emmanuel gives one. |

### Players whose own words or lesson describe an exercise

All READ.

| Player | What they say to do | Source |
| --- | --- | --- |
| Yngwie Malmsteen | Learn each hand of the sweep separately, then coordinate them; let the pick "fall"; mute by lifting or rolling the finger | [Own column](https://www.guitarworld.com/lessons/clean-sweep-mastering-sweep-picked-arpeggios-yngwie-malmsteen) |
| Nita Strauss | Three-string sweep, ten perfect repetitions, then usually +5 bpm; clean pull-off at the top | [Own column](https://www.premierguitar.com/lessons/drop-dead-shred-sweep-city) |
| Frank Gambale | One stroke across strings; ascending first; medium tempo; an even number of notes to turn | [His article, third-party scan](https://www.slideshare.net/slideshow/sweep-picking/53130957) |
| Michael Angelo Batio | Open-position Am, then a barre, then a hammer-on and pull-off at the ends | [Own lesson](https://www.guitarworld.com/lessons/getting-started-with-proper-sweep-picking-technique) |
| Paul Gilbert | Pick only at the string change; arpeggios in "small bites" | [Column 1](https://www.premierguitar.com/lessons/shred-your-enthusiasm-how-to-practice-pole-vaulting), [column 2](https://www.premierguitar.com/lessons/shred-your-enthusiasm-reticulated-python-eats-bear) |
| John Petrucci | One, two, three, then four notes per string, alternate-picked | [Quoted in a lesson](https://www.musicradar.com/how-to/learn-john-petruccis-ultimate-guitar-warm-up-routine) |
| Tommy Emmanuel | Thumb alone, chords on beat one, then off the beat, then "Freight Train" | [Own lesson](https://www.guitarworld.com/lessons/tommy-emmanuel-master-class-exclusive-tips-fingerpicking-flatpicking-harp-harmonics-more) |
| John 5 | Hybrid: pick on string 4, middle finger on string 2; slowly and clean, distortion later | [Own column](https://guitarworld.com/lessons/chop-shop-john-5-country-influenced-application-hybrid-picking-blues-and-rock) |
| Joel Hoekstra | Trill every pair of fingers; tap scales with the picking hand; mute with the index tip | [Quoted in a lesson](https://www.guitarworld.com/lessons/joel-hoekstra-whitesnake-video-masterclass) |
| Vinnie Moore | Triads in sixteenths, moving along the neck | [Own lesson](https://www.guitarworld.com/lessons/refresh-your-lead-playing-with-vinnie-moores-guide-to-superimposing-triads-within-soloing-sequences) |
| Tomo Fujita | Triad inversions on strings 3–1, major then minor, then strings 4–2 | [Own column](https://www.premierguitar.com/beyond-blues-triads-over-minor-blues) |
| Brendon Small | Gallops just fast enough to challenge, with a metronome; loosen the hand when tired | [Own lesson](https://www.premierguitar.com/shredmental-hell-bent-for-rhythm) |

Eddie Van Halen described tapping as "like having a sixth finger on your left hand" ([1978 interview](https://www.loudersound.com/features/eddie-van-halen-the-1978-interview), READ). That explains the idea; it is not an exercise.

**Looked for and not found in their own words:** Steve Morse, Jason Becker, Al Di Meola, Albert Lee, Mark Knopfler and Joe Pass. The lessons read are by other writers. Credit them as "in the style of", or not at all.

---

## What remains uncertain

- **Nobody has played these tabs.** Fingers, tempos and difficulty are judgment.
- **I found no study comparing sweep methods.** Outside or inside, slow or fast first: these are teachers' opinions, and they disagree.
- **Most tabs on the lesson pages are images.** Descriptions of others' exercises come from the text only.
- **Gambale's article** is an unofficial scan with reading errors. His book was seen only through the thesis.
- **Troy Grady's chapters** and his Gambale interview are for members. His definitions of single and double escape were not read.
- **Pages that failed or refused:** Fender, Reverb, jazzguitar.be, guitar.com, Guitar Interactive, the NPR transcript and Guitar9.
- **The learner's current level** decides where to enter. A quick test: step 1 at 60 bpm and the step 4 warm-up. If both are clean, start at step 5.
