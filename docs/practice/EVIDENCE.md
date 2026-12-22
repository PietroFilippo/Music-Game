# Practice evidence, session design and similar apps (2026-12-22)

> Detailed report behind [PRACTICE-RESEARCH.md](../PRACTICE-RESEARCH.md), kept as delivered. The corrections below refer to the first version of that document and were applied on 2026-12-22. The figures of the main study (17 pianists) were checked against the paper.

Deepens `docs/PRACTICE-RESEARCH.md`. Picking-hand and fretting-hand exercises are in the other two reports.

**Status of each claim**

- **READ**: the paper or page itself was read.
- **ABSTRACT**: only the abstract was read. Details of method and size are limited to what it states.
- **SNIPPET**: seen only in a search result. Do not repeat it in the app without checking.

## Corrections to PRACTICE-RESEARCH.md

Ordered by how much they change the design.

### 1. Fixing errors at once was not a tested predictor

> "17 pianists: the share of correct repetitions, and fixing errors at once, predicted the result; time and number of repetitions did not (Duke, Simmons and Cash, 2009)."

**Wrong in one part, incomplete in another.** READ: [paper](https://bangthedrumschool.com/wp-content/uploads/2024/04/DukeEtAl2.pdf), [DOI](https://doi.org/10.1177/0022429408328851).

What was correlated with the ranking of the retention performance (rank 1 is best, so a negative *r* means better):

| Practice measure | *r* | Related? |
| --- | --- | --- |
| Share of complete trials that were correct | −.71 (p = .001) | Yes |
| Share correct or nearly correct | −.64 | Yes |
| Share of all trials that were correct | −.51 (p < .04) | Yes |
| **Number of incorrect complete trials** | .48 (p = .05) | Yes, worse |
| Practice time | .18 | No |
| Number of trials | .12 | No |
| Number of complete trials | .02 | No |
| **Number of correct or nearly correct trials** | −.15 | **No** |

- Error handling was not in this analysis. It is the authors' description of what the three best pianists did.
- Three behaviors separated those three from the other 14, none of whom showed all three: they found the exact place and cause of the error, rehearsed it and corrected it; they varied the tempo systematically, slow enough and without speeding up too much; and they repeated the target until the error was gone and the passage was stable.
- "Errors were addressed immediately" is on the authors' list of eight traits, but it is **not** one of the three that set the best apart.
- The best players did not make fewer errors at the start. They made fewer repeats of the same error.

**Suggested wording:** "17 advanced pianists, one three-bar passage, tested the next day: the *share* of correct repetitions went with a better result, and more incorrect run-throughs went with a worse one. Time, repetitions and even the *number* of correct repetitions did not. The three best located each error, slowed down enough, and repeated until it was stable."

### 2. "Count clean repetitions" is not what that study supports

> "**Count clean repetitions, not minutes.** This has better support than any specific exercise."

**Overstated.** The count of clean repetitions was unrelated to the result; the proportion was related. The study is one correlation in 17 advanced pianists. "Three clean repetitions in a row" is a reasonable design choice, loosely in line with "repeat until stable", but no study found tests the number three.

**Suggested wording:** "**Aim for mostly clean repetitions, not for minutes or totals.** If most tries fail, make it slower or shorter. The best support is one small study of pianists, plus studies linking analytic practice to larger gains." (Rohwer and Polk 2006, Miksza 2007: Part 1.)

**For the app:** do not show a growing total of clean repetitions as progress. Use a short run of clean ones to finish a step, and offer an easier version when misses pile up.

### 3. The evidence on switching is mixed

> "10 clarinetists: alternating 3-minute blocks was often rated better, mostly without statistical significance. Players reported better focus." → "Short blocks that alternate and return."

**Accurate as far as it goes, but the advice is too firm.** READ: [Carter and Grahn 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC4989027/).

- Omitted: 6 of the 10 *preferred* blocked practice, although 6 of 10 found interleaving more useful. "Better focus" is a summary of comments: all 8 who commented said something good about switching, on goals, focus or noticing mistakes.
- The three raters combined gave p = .07. Single raters reached p = .02 on isolated measures, and agreement between raters ran from *r* = .02 to .59.
- Missing evidence against: with 20 advanced violinists, **blocked** practice was best 24 hours later ([Mathias and Goldman](https://doi.org/10.1177/00224294231222801), ABSTRACT). In a [meta-analysis of 54 studies](https://doi.org/10.1038/s41598-024-65753-3) (READ in part), the benefit was large in laboratories (0.92) but small and not significant in applied settings (0.23).
- Missing evidence for: beginners on clarinet and recorder kept speed or skill better after switching (Part 1).

**Suggested wording:** "Results conflict. Learn a new pattern in one block; alternate two or three exercises once they are playable." This split is an inference, not a tested rule.

### 4. "The evidence goes no further" on warm-ups

> "Warming up makes playing feel easier; the evidence goes no further." and "Keep warm-ups at 3–5 minutes."

**The refusal to promise prevention is right. The sentence is too absolute, and the 3–5 minutes have no study behind them.**

- Surveys go further, in both directions. Some link *not* warming up to injury (281 musicians, 105 guitarists, 363 piano students); others find no link or the opposite (25 guitarists, 47 piano teachers). They cannot show cause. See Part 1.
- The trial tested **15 minutes**. The figure of 3–5 minutes comes from how teachers divide a short session (Part 2). Present it that way.
- The "review of 29 studies" is part of a University of Ottawa thesis. It covers English articles only, and 21 of the 29 were at the lowest level of evidence. READ (abstract and conclusions).
- The 55 violinists were undergraduates, postgraduates and professionals, not beginners.

**Suggested wording:** "Warming up made playing feel easier in the best trial. Whether it prevents injury is unproven: surveys disagree, and no good trial exists."

### 5. "Gaps of minutes made no difference" leaves out the reason

> "Gaps of minutes made no difference." → "Bring an exercise back over several days."

**True, but it does not test spacing over days.** READ: [Wiseheart 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5553926/).

- 100 people, 94 of whom had never played piano, learned 17 notes with gaps of 0–15 minutes. The final test came only 5 minutes later, and hardly anything had been forgotten, so the study could not have shown a spacing benefit.
- Simmons 2011 tested 29 **non-pianist** musicians on nine notes. Accuracy improved only after 24 hours, but speed also improved after 6. ABSTRACT.
- Omitted: [Allen and Duke 2013](https://doi.org/10.1177/8755123313502350) (32 people) found playing got *worse* overnight when practice had been strictly limited. ABSTRACT.

The advice stands, with modest support.

### 6. The tempo row mixes evidence and teaching tradition

> "It is the most common method, but a study of 60 wind players found no significant difference…" → "Offer the tempo ladder, and also short bursts near the target tempo."

- **"It is the most common method" has no source.** The nearest figure is that 99.45% of classical and 89.12% of other musicians reported *practicing slowly* ([256 musicians](https://doi.org/10.1177/03057356211073481), ABSTRACT). Slow practice is not the same as a gradual ladder.
- **No study found tests short bursts near the target tempo.** Troy Grady and Petrucci are teaching sources for it. Keep it, labeled as advice.
- The Henley result is reported correctly. Add that it was six practice runs in one session by high-school players, so it cannot settle what works over weeks.

### 7. "Transfer poorly" is an inference

> "Chromatic drills train coordination but transfer poorly by themselves"

**Stated as fact without a source.** No study of chromatic guitar drills, or of scales and studies transferring to repertoire, was found. The nearest is [Furuya 2013](https://pmc.ncbi.nlm.nih.gov/articles/PMC4228459/) (READ): speed gained on one keyboard sequence carried over to a *similar* sequence, but not to single-finger tapping or to the other hand.

**Suggested wording:** "Practice tends to transfer to similar movements, so each pattern is followed by the same skill in music. Chromatic drills have not been tested for this."

### 8. Vai's division is not confirmed

> "Vai's ten-hour workout † … the useful part is its division: exercises, scales, chords, ear."

The † is right to be there. The [publisher's page](https://www.halleonard.com/product/119643) lists scale and chord exercises, ear training, sight-reading and theory, with 10-hour and 30-hour workouts (SNIPPET). The hour-by-hour split could not be checked. The one page that opened quotes Vai as "happy if I got nine hours a day" (READ, guitarplayer.com). **Add reading and theory to the list, or drop the sentence.**

### Checked and correct

- Injury prevention must not be promised.
- McCrary 2016: no change in muscle activity or quality, less perceived effort.
- Henley 2001: 60 players, no tempo effect, and the model helped rhythm and tempo.
- Leaving off-guitar stretches out.

---

## Part 1. Evidence

**Overall:** guitar has surveys about pain but almost no learning experiments. The learning evidence comes from pianists, wind and string students, and people pressing keys in sequence. Most studies have 10–60 people and test one day later at most.

### 1.1 Warm-up

| Study | Who and what | Result | Status |
| --- | --- | --- | --- |
| [McCrary 2016](https://doi.org/10.1249/mss.0000000000000765) | 55 violinists, randomized: 15 min of cardio, core, musical or no warm-up | Muscle activity p ≥ .10, quality p ≥ .21; effort felt lower | ABSTRACT, plus READ in the Ottawa review |
| [Ottawa review](https://ruor.uottawa.ca/bitstreams/615fda2e-6651-42b0-a5d0-3e44e69c0046/download) | 29 studies on musicians | No empirical evidence of prevention; 21 of 29 weak | READ (abstract, conclusions) |
| [McCrary 2015](https://doi.org/10.1136/bjsports-2014-094228) | 31 trials of upper-body warm-up, mostly sport | None measured injury prevention; short static stretching had no effect on power | ABSTRACT |
| [Zaza and Farewell 1997](https://doi.org/10.1002/(sici)1097-0274(199709)32:3%3C292::aid-ajim16%3E3.0.co;2-q) | 281 classical musicians; 44 cases, 90 controls | Warming up and taking breaks went with less injury | ABSTRACT |
| [dos Santos and Minghelli 2024](https://doi.org/10.3233/WOR-230701) | **105 guitarists**, Portugal | 53.3% ever injured; 0.42 injuries per 1,000 hours; wrist 28.6%. Warm-up was the only associated factor, ratio 0.33 (0.13–0.79, p = .013) | ABSTRACT |
| [Portnoy 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8726467/) | **25 guitarists**, 20+ h a week | 40% warm up, about 9 min. Duration unrelated to number of painful joints (*r* = .05, .02), and linked to *worse* shoulder pain (*r* = .86) | READ |
| [Zhao 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11513592/) | 363 piano students, China | 82.6% had problems; more hours, no warm-up and no breaks were risks | ABSTRACT |
| [Yoshimura 2008](https://doi.org/10.21091/mppa.2008.3022) | 47 piano teachers | Pain may rise with stretching in the warm-up | ABSTRACT |
| [Austen 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10851889/) | 16 conservatoire students, two weeks of daily warm-up, pilot | No significant effect; less pain only after statistical adjustment | ABSTRACT |

**About the Portuguese survey:** the abstract's wording leaves the direction of the 0.33 unclear. An [Iowa medical page](https://iowaprotocols.medicine.uiowa.edu/protocols/guitar-playing-part-1-health-considerations-music-and-medicine-monday) that cites it says "failure to warm up" went with more injury (READ), which fits. The paper itself was not read.

**How far it applies:** people in pain may start warming up, or stop. Surveys cannot separate the two.

### 1.2 Injury risk in guitarists

| Study | Who | Result | Status |
| --- | --- | --- | --- |
| [Castillo-Barragán 2025](https://doi.org/10.1101/2025.10.08.25337619), preprint | 22 studies, 2,119 guitarists | Any problem 51.8%, symptoms 64.5%, diagnosed 42.2%. Links with warm-up and practice time inconsistent | ABSTRACT |
| [Rigg 2003](https://doi.org/10.21091/mppa.2003.4026) | 261 popular-music guitarists | 61.3% had pain within 12 months: fretting hand 41.8%, back 17.2%, neck 14.9% | ABSTRACT |
| [Brazilian survey](https://estacio.periodicoscientificos.com.br/index.php/rbraf/article/download/709/631) | 25 guitarists | 80% pain at some time; wrists and hands 60%, shoulders 56% | READ (scan) |
| [Kennedy 2006](https://doi.org/10.2519/jospt.2006.36.2.101) | 24 university guitarists | 17% with signs of a median nerve problem | ABSTRACT |
| [Kok 2016](https://doi.org/10.1371/journal.pone.0163472) | 50 good amateurs, a week at 9 h a day | Complaints rose from 28% to 80%: **sudden increases matter** | ABSTRACT |
| [Bosi 2017](https://doi.org/10.35699/2317-6377.2017.5238) | Literature article, left hand | Names extreme wrist bend and long tension | ABSTRACT |
| [Review, professional musicians](https://doi.org/10.1007/s00420-019-01467-8) | 109 studies and case reports | Good studies of prevention "are still missing" | READ in part |
| [Iglesias-Carrasco 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11241052/) | 5 trials, 273 musicians | Strength and mobility exercise (about 32 min, twice a week, 8 weeks) reduced pain. This is not a warm-up | ABSTRACT |

**Hand dystonia** (lasting loss of finger control): among 50 affected musicians at one Dutch clinic, 18 of the 20 guitar cases were in the right, plucking hand. The authors describe it as learned movement patterns, not inflammation, and write about *classical* guitarists ([paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC7299354/), READ in part). [Another paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC4736554/) advises varying movements and avoiding mechanical repetition (SNIPPET). Nothing here suggests a risk from short daily exercises, so the app need not mention it.

**Breaks and load, from health bodies rather than trials:**

- [NASM/PAMA student guide](https://www.bu.edu/cfa/files/2022/07/NASM-PAMA-NMVocalHealth-Students.pdf): five minutes of rest every half hour, no sudden increases, and "Avoid excessive repetition of difficult music, especially if progress is slow". READ
- [Clinic handout](https://www.bu.edu/cfa/files/2020/07/Suggestions-for-Preventing-Injury-in-Musicians.pdf): no more than 20–25 minutes without a five-minute break. READ

### 1.3 Stretching

- [Cooper 2012](https://doi.org/10.1177/8755123312438720): short stretches about every ten minutes of rehearsal lowered string students' discomfort, while it rose in the control group. ABSTRACT. These were breaks *during* playing.
- [Palmer 2025](https://doi.org/10.1123/japa.2024-0344): a 30-second stretch gave 20 older women more wrist movement without loss of grip. ABSTRACT
- [Ten-person hand study](https://minds.wisconsin.edu/bitstream/handle/1793/81966/601_16.pdf) on stretching and dexterity. SNIPPET

**No study of guitarists stretching before playing was found.** This supports leaving off-guitar stretches out and suggesting a break instead.

### 1.4 Tempo

| Study | Who and what | Result | Status |
| --- | --- | --- | --- |
| [Henley 2001](https://doi.org/10.2307/3345868) | 60 high-school wind players, six practice runs | Gradual, full tempo and alternating: no difference. Hearing a model helped rhythm and tempo | ABSTRACT |
| [Sikes 2013](https://doi.org/10.1177/0022429413497225) | 40 university string players, 10 min: free, slow then faster, small sections, or whole repeats | All improved; no differences | ABSTRACT |
| [Furuya 2013](https://pmc.ncbi.nlm.nih.gov/articles/PMC4228459/) | 6 trained and 6 control non-musicians; 50 correct repeats a day for 4 days, **slower than their maximum** | Top speed about doubled and lasted two months. Evenness did not improve | READ |
| [Barnhoorn 2019](https://doi.org/10.1080/00222895.2018.1528202) | Key-press sequences | "Be fast" trained the sequence better; "be accurate" trained reactions better | ABSTRACT |
| [Caramiaux 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5832267/) | 48 novices, piano | Small tempo changes helped movement carry over to new tempos; little effect on timing | READ |
| [Bangert 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4128393/) | 36 music students, piano leaps, 30 min | Variable practice only partly supported | READ |
| [Allingham and Wöllner 2022](https://doi.org/10.1177/03057356211073481) | 256 musicians, survey | Nearly all practice slowly | ABSTRACT |

**What it means:** no ladder shape has been shown to be best. Slow, correct repetition can raise top speed (Furuya), which supports starting low. A blog that ranks alternating above gradual ([The Practice of Practice](https://thepracticeofpractice.com), READ) misreports Henley.

**Not found:** controlled studies of short bursts, dotted rhythms, adding one note at a time, or chunking on guitar.

### 1.5 One block or switching

| Study | Who | Result | Status |
| --- | --- | --- | --- |
| [Carter and Grahn 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC4989027/) | 10 clarinetists | Leans to switching, weakly | READ |
| [Mathias and Goldman](https://doi.org/10.1177/00224294231222801) | 20 advanced violinists | **Blocked** best at 24 h | ABSTRACT |
| [Stambaugh 2011](https://doi.org/10.1177/0022429410385945) | 41 beginner clarinetists | Switching faster later; accuracy, evenness and transfer equal | ABSTRACT |
| [Stambaugh 2013](https://doi.org/10.1177/0305735612449505) | 46 university players | Woodwinds better switching, brass better blocked | ABSTRACT |
| [Abushanab and Bishara 2013](https://doi.org/10.3758/s13421-013-0311-z) | 25 pianists | Switching faster two days later, yet players believed blocks were better | ABSTRACT |
| [Veniel-Martí 2026](https://doi.org/10.1177/87551233261474481) | 60 secondary pupils, recorder, 5 weeks | Equal at the end; four weeks later, only the switching group had held its level | ABSTRACT |
| [Czyż 2024, retention](https://doi.org/10.1038/s41598-024-65753-3) | 54 studies, 2,068 people, mostly not music | 0.63 overall; laboratory 0.92; applied 0.23, not significant; no benefit for young people | READ in part |
| [Czyż 2024, transfer](https://doi.org/10.3389/fpsyg.2024.1377122) | 34 studies | 0.55 overall; applied 0.34, not significant | ABSTRACT |

**What it means:** switching often feels worse and sometimes lasts longer, and does no clear harm. It is a sensible default for exercises already known. No guitar study exists.

### 1.6 Spacing, sleep and breaks

- [Simmons 2011](https://doi.org/10.1177/0022429411424798): see correction 5. ABSTRACT
- [Duke 2009](https://doi.org/10.1111/j.1749-6632.2009.04795.x): a five-minute break *early* in practice gave the largest overnight gains. ABSTRACT
- [Simmons 2017](https://doi.org/10.1177/0305735617735373), 118 people: learning another movement during that break reduced the gain. ABSTRACT. A break should be a real rest.
- [Allen and Duke 2013](https://doi.org/10.1177/8755123313502350): losses overnight after very limited practice. ABSTRACT
- **Avoid the popular "micro-rest" claim.** [Bönstrup 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6482074/) reported learning during ten-second rests; [Das 2025](https://doi.org/10.1073/pnas.2509233122) found in five experiments that those gains fade. ABSTRACT for both

### 1.7 Hearing a model, mental practice and listening back

| Study | Who | Result |
| --- | --- | --- |
| [Rosenthal 1984](https://doi.org/10.2307/3344924) | 44 players | Listening to a model alone gave the best result |
| [Hewitt 2001](https://doi.org/10.2307/3345614) | 82 pupils | A model helped, more so with self-evaluation; only listening to oneself did not |
| [Cash 2014](https://doi.org/10.1177/0022429413520409) | 32 people | Hearing the model ten times first gave larger gains, also overnight |
| [Coffman 1990](https://doi.org/10.2307/3345182) | 40 people | Mental practice alone was worse than playing; alternating them was as good |
| [Bernardi 2012](https://doi.org/10.1525/mp.2012.30.3.275) | 16 pianists | Mental plus physical practice matched physical alone |

All ABSTRACT. **"Always play the example first" is the best supported advice in this report.** A related study asks players to imagine the sound before each try and compare ([Palese and Duke 2022](https://cml.music.utexas.edu/sites/default/files/documents/paleseduke2022.pdf), 32 musicians, READ in part).

### 1.8 Practice strategies and amount

- [Rohwer and Polk 2006](https://doi.org/10.1177/002242940605400407), 65 players: those who stopped to fix things gained more than those who played through. ABSTRACT
- [Miksza 2007](https://doi.org/10.1177/0022429408317513), 60 players: repeating a section, slowing down, going straight to the hard spot and reported metronome use all went with better playing. Correlation only. ABSTRACT
- [Miksza 2015](https://doi.org/10.1177/0305735613500832), 28 players: adding goal-setting and self-checking to strategies beat strategies alone by day five. ABSTRACT
- [Barry 1992](https://doi.org/10.1177/0305735692202002), 55 pupils: structured practice beat free practice. ABSTRACT
- [Hanberry 2004](https://repository.lsu.edu/gradschool_dissertations/1187), 39 piano-class students, eight weeks: taught strategies, including a slow metronome, made **no** significant difference. ABSTRACT
- Amount still matters over years: *r* = .61 with achievement ([Platz 2014](https://doi.org/10.3389/fpsyg.2014.00646), 13 studies), or 21% of the differences ([Macnamara 2014](https://doi.org/10.1177/0956797614535810)). ABSTRACT. "Quality, not minutes" is about one session, not a lifetime.

**Not found:** a trial of the metronome alone, or of session length.

### 1.9 Streaks and habits

- [Silverman and Barasch](https://doi.org/10.1093/jcr/ucac029), seven studies: 66% continued with an intact streak, 58% with a broken one. A repair, or an outside cause, softened the loss. ABSTRACT. The author's [own article](https://knowledge.insead.edu/marketing/consumer-streaks-are-motivating-key-keeping-them-alive) advises against highlighting broken streaks and suggests weekly rather than daily goals. READ
- [Lally 2009](https://doi.org/10.1002/ejsp.674), 96 volunteers: one missed day did not materially affect a new habit, which took 18 to 254 days. ABSTRACT

This backs the wish for no punishing streak.

---

## Part 2. Practice session design

No experiment compares ways of dividing a session. What follows is what teachers and publishers do.

### 2.1 How others divide it

| Source | Division | Status |
| --- | --- | --- |
| [Douglas Niedt](https://douglasniedt.com/practiceroutinespart1.html), classical | Warm-up and technique up to a third: 5–10 min of 30, 15–20 of 60. Scales first, slurs later | READ |
| [Niedt, part 2](https://douglasniedt.com/practiceroutinespart2.html) | A third to half on new pieces, a third to half on old ones in rotation, sight-reading 5–10 min; alternate by day; **write a note for next time** | READ |
| [Gerald Klickstein](https://www.musiciansway.com/blog/2010/06/optimizing-practice-time/), *The Musician's Way* | Five zones: new, developing and performance material, technique, musicianship. A little of each daily; at most 25 min, then a 5-min break | READ |
| [Klickstein, warm-up](https://www.musiciansway.com/blog/2010/03/the-total-warm-up/) | 10–15 min, start moderate, vary it | READ |
| [TrueFire](https://truefire.com/learn/guitar-practice-routine-for-beginners) | 15 min = 2 warm-up, 5 technique, 3 chords, 5 song. 30 = 3, 8, 9, 10 | READ |
| [MusicRadar](https://www.musicradar.com/tuition/guitars/effective-guitar-practice) | 30 min = 10 warm-up and technique, 5 rhythm, 5 solo, 10 songs | READ |
| [StrumForge](https://strumforge.com/daily-guitar-practice-routine/) | 10 = 1 tune, 3 one hard change, 3 loop, 2 strum, 1 note. 20 = 2, 5, 4, 4, 4, 1. 30 = 3, then five blocks of 5, then 2 | READ |
| [D'Addario](https://www.daddario.com/blogs/guitar/20-minute-practice-routine) | 20 = 6 chords, 2 anchor finger, 2 playing chords, 10 songs | READ |
| [Musicians Institute](https://www.mi.edu/in-the-know/5-tips-effective-daily-guitar-practice-routine/) | Four hours, one key or pattern a day, 5-min breaks | READ |
| [Trovato, USC](https://music.usc.edu/?p=19283) | Four blocks of 15 min, most important first, with a timer | READ |
| [McGovern, Guitar World](https://www.guitarworld.com/lessons/practical-magic-how-develop-intelligently-crafted-practice-schedule) | Topic blocks of 15–30 min | READ |
| [Classical Guitar Corner](https://www.classicalguitarcorner.com/chunking-in-guitar-practice/) | Chunks no longer than a phrase, two in alternation. Its brain claims have no citation | READ |
| [*Guitar Aerobics*](https://www.halleonard.com/product/695946/guitar-aerobics) | 52 weeks, one short lick a day, one technique each, eight tempos | READ; time per day SNIPPET |
| [Noa Kageyama](https://www.violinist.com/blog/laurie/20258/30489/) | Three items, 5 min each, in rotation | SNIPPET |
| Berklee (*Pulse*) | Warm-up, then specific skills | SNIPPET |

### 2.2 What they share

1. The warm-up is 10–15% of a short session: 2–3 minutes of 15 to 30.
2. Technique never takes most of the time. Songs or music get 30–50%.
3. Blocks last 3–10 minutes for beginners and 15 for advanced players.
4. Not everything is done every day. Topics alternate.
5. A pause comes at 25–30 minutes.
6. The session ends with a line about what to do next.

### 2.3 Suggested divisions

**A synthesis of the table, not a tested recipe.** "Focus" is the sub-section the learner chose.

| Block | 10 min | 20 min | 30 min |
| --- | --- | --- | --- |
| Easiest version of the focus, slowly | 2 | 3 | 4 |
| **Focus:** one or two exercises | 5 | 6 | 8 |
| Second skill, or an exercise from another day | – | 4 | 6 |
| The same skill in music, or the learner's own song | 3 | 6 | 10 |
| Note for next time | optional | 1 | 2 |

- **10 minutes:** one skill only. Do not fit in a second.
- **20 minutes:** the second block is where an exercise returns after a day or more.
- **30 minutes:** suggest a short rest after the second skill, away from the guitar.
- **Longer:** repeat the middle blocks after a five-minute break, rather than stretching each one.
- **New pattern:** stay with it. **Known patterns:** alternate two.
- **After a missed day:** carry on as normal. Never double the next session.

This fits the 3–5 minute warm-up in the first-pass document for 20 and 30 minutes, but **a 10-minute session should give it about 2.**

---

## Part 3. Similar apps and tools

Store ratings are as shown when read. User complaints are individual reviews, not measurements.

### 3.1 Practice timers and journals

| App | How it is organized | Progress | Praise and complaints | Status |
| --- | --- | --- | --- | --- |
| [Modacity](https://apps.apple.com/us/app/id1351617981) | Lists with a time per item; shuffle; sort by last practiced | Stars, notes, recording at half speed, break reminders | 4.3. Praise: structure. Complaint: price | READ |
| [Andante](https://apps.apple.com/us/app/id1530262372) | Timer, weekly plan, mood and focus | Goals, streaks | 4.9. Praised for "not any added things I don't need" and for a single payment | READ |
| [Simple Practice Tracker](https://apps.apple.com/ca/app/simple-practice-tracker/id6749875531) | Queue of items | **"Next time" note** | – | READ |
| [Repétude](https://repetude.com/) | Exercises | Each remembers its tempo; chart; silent bars; timed breaks | – | READ |
| [Practice Space](https://apps.apple.com/us/app/practice-space/id1451645821) | Teacher assignments | Points, gems, leaderboard | Complaints: freezes and leaderboard bugs | READ |
| [Tonara](https://en.wikipedia.org/wiki/Tonara) | Assignments and rewards | – | Closed on 8 December 2023: a reason to keep data exportable | READ |

### 3.2 Guitar courses and exercise apps

| App | How it is organized | Tempo and tracking | Praise and complaints | Status |
| --- | --- | --- | --- | --- |
| [JustinGuitar](https://www.justinguitar.com) Practice Assistant | Editable routines, one active | Timer, counter, metronome | Reports of time not being added | SNIPPET |
| [Fender Play](https://guitarworld.com/reviews/fender-play-review) | Paths by style; skills | Scrolling tab at 50% or 75%, metronome, feedback in beta | Clear lessons. Complaints: little for advanced players, **exercises cut out of lessons without context**, hard to organize | READ |
| [Yousician](https://www.theguitarlesson.com/guitar-lesson-blog/guitar-lesson-review/yousician-review/) | Lead, rhythm and knowledge branches | Scores by microphone; tempo slider and waiting mode (SNIPPET) | Praise: motivation. Complaints: **detection fails with distortion or noise**, topics not revisited, billing, [streak guilt](https://jamistry.com/reviews/yousician) (a competitor's page) | READ |
| [Simply Guitar](https://piano-help.hellosimply.com/en/articles/15932049-streaks-and-streak-freezes-in-simply-guitar) | Course path | **Weekly** streak, two "freezes" to start | [Complaint](https://apps.apple.com/us/app/id1476695335): correct chords marked wrong | READ |
| [FretPulse](https://apps.apple.com/us/app/fretpulse-guitar-practice/id6766649729) | Technique and difficulty; routine from level, focus and length | Start, target and step; **working and best tempo per exercise**; effort rating | Too few reviews | READ |
| [StrumForge](https://strumforge.com/guitar-practice-app/) | Filters; **Previous, Next, Random** | Does not grade | – | READ |
| [AxeLog](https://apps.apple.com/ca/app/axelog-guitar-practice-tracker/id6758068428) | Warm-up, picking, scales, chords, legato, rhythm, theory, endurance | Tempo log; AI plan, hexagon, heat map, minigames | Over the top for this project | READ |
| [Skitter](https://apps.apple.com/ve/app/skitter-guitar-trainer/id6768141415?l=en-GB) | Five categories | **Tempo stays put when accuracy is missed**; weekly goal | – | READ |

AxeLog's eight categories nearly match the document's seven sections, so the proposed division is conventional.

### 3.3 Tempo and looping tools

| Tool | Tempo control | Worth noting | Status |
| --- | --- | --- | --- |
| [Soundslice speed training](https://www.soundslice.com/help/en/player/basic/286/speed-training/) | Start, end, step, plays per speed. Example: 50% to 100% by 10%, four each, 24 loops | Counts in at the *next* tempo; can go down; a pause keeps the place. Settings cannot be saved | READ |
| [Soundslice practice lists](https://www.soundslice.com/blog/214/introducing-practice-lists/) | – | Learner's order; **seven circles for the week**; "mark as practiced"; private notes. No streak | READ |
| [Guitar Pro 8](https://www.guitar-pro.com/docs/gp8/audio/playback/speed) | Start and end from 10% to 300%, repetitions, increment | Same model | READ |
| [Ultimate Guitar](https://help.ultimate-guitar.com/en/articles/14588372-what-is-ug-practice-mode) | Repeats, speed, 4-second count-in | Microphone gives percentages; paid | READ |
| [JJazzLab](https://jjazzlab.gitbook.io/user-guide/tools/practice-loop-with-tempo-increase) | Start and final tempo, loops | Free | READ |

All of these raise the tempo by count, whether or not the playing was clean. That is their shared weakness.

### 3.4 How they choose at random

- [Random Roots](https://apps.apple.com/us/app/-/id1330331589) (4.8) uses **balanced random**: no key comes too often or too rarely, and the user can ask for more or less of the hard ones. READ. This is the best model found for "pick one for me".
- Modacity shuffles once or on every pass. StrumForge has a Random button next to filters.
- FretPulse builds the routine by itself and refreshes it every 1 to 7 days.

### 3.5 Ideas worth using

1. **Two levels plus filters**, as already proposed.
2. **Three presets, 10, 20 and 30 minutes**, with blocks the learner can change. One tap starts.
3. **"Pick one for me"** inside the chosen section: never one of the last few, leaning to what was not played lately, with "more of this" and "less of this".
4. **Each exercise remembers two tempos:** where to start today, and the best clean one.
5. **A ladder with start, target, step and plays per step**, that rises only after the learner says it was clean. After repeated misses it offers a lower tempo or a shorter piece.
6. **The learner judges "clean".** No microphone score at first.
7. **Listen first**, always one tap away and offered before the first try.
8. **A short routine for mistakes:** find the spot, shorten, slow down, repeat until stable, rejoin.
9. **A "next time" note** shown when the exercise returns.
10. **Seven dots for the week.** They empty with the new week, and nothing is said about missed days.
11. **A quiet break suggestion** near 25–30 minutes, and the pain note already planned.
12. **Stop at any point** and keep what was done. Let data be exported.

### 3.6 Things to avoid

- Daily streaks, freezes, points, gems, leaderboards, hexagons and heat maps.
- Microphone grading through distortion: the most repeated complaint.
- Tempo that rises whatever the result.
- Exercises cut out of lessons with no explanation of what they are for.
- Long set-up, AI plans, or a routine that changes without being asked.
- Reminders that use guilt.
- Totals of minutes or repetitions shown as progress (correction 2).
- Claims about preventing injury, "muscle memory", or learning during ten-second rests.

**Smallest useful version:** ideas 1, 2, 4, 5, 6 and 7. Add 3, 9 and 10 when there are enough exercises for choice to matter.

---

## Looked for and not found

- Any experiment on guitar practice methods: tempo, switching, spacing or chromatic drills.
- A trial showing that warming up prevents injury, or one comparing 5 minutes with 15.
- A study of guitarists stretching before playing.
- A trial of short bursts, of the metronome alone, or of session length.
- Evidence for "three clean in a row" as a number.
- Tests of scales or studies transferring to pieces.
- Minutes recommended by Rockschool, Trinity or RGT.
- A comparison of practice apps with ordinary practice.

## Pages that failed

- **Refused (403):** medRxiv full text, Yousician and Fender support, fender.com, JustinGuitar's forum, justuseapp, the Theseus thesis, guitargearfinder, guitar.com (Vai), player.fm.
- **Empty or broken:** Berklee *Pulse* PDF, the Strad on Modacity, Google Play pages for Yousician and GuitarShred, violinist.com, playing-with-chaos, the full texts of Henley (LSU) and Allingham (Hamburg), and one App Store page.
- **Ignored as unreliable:** unstar.app's complaint percentages, which look automatically generated.

## What remains uncertain

- Most learning studies are ABSTRACT only. Check the full paper before the app quotes any number.
- The direction of the warm-up figure in the 105-guitarist survey rests on a second source.
- App features and ratings change often. Several of the guitar apps are new and have few reviews.
- JustinGuitar's Practice Assistant is the closest comparison and could not be read. Someone should open it by hand.
- The 10, 20 and 30 minute plans have not been tried with the learner.
