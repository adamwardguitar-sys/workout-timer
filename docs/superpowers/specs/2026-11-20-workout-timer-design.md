# Workout Timer: Design

Status: draft for approval. Date: 2026-11-20.

## Intent and the why

A personal workout timer that lives on the owner's phone (home-screen app) and also works on desktop.
They create workouts, save them to a library, and run them with a timer and audio cues.

They currently use the *Interval Timer* app and want to build on it. What it gets wrong for them:

1. Only one workout can be active, with no saved list.
2. No "get ready" countdown before the workout starts.
3. They can't curate their own work and rest periods.
4. Kettlebell flows need an untimed exercise followed by a timed rest (e.g. 2 minutes), and Interval Timer doesn't model that well.

## Goals

- **Library of saved workouts:** unlimited, named, editable, duplicable, reorderable.
- **Get-ready countdown:** configurable per workout.
- **Curated sequence:** per-step control of work and rest.
- **Popular modes** as starting points: Interval/HIIT, Tabata, EMOM, AMRAP, Kettlebell Flow, Custom.
- **Audio cues:** countdown beeps and distinct start/rest/finish tones.
- **Phone-first and desktop-friendly:** one codebase, installable, works offline.
- **Look:** modern and slick. Dark chrome/granite background, turquoise/spearmint accents, white text that pops.

## Revision 2 (2026-11-20): workout tracker

Owner asked for a professional, simple timer *and tracker*, leaving the product decisions to the builder.

- **Sessions are logged automatically** (workout, start time, active seconds excluding pauses, rounds done, AMRAP laps, completed or ended early, optional note). Ending a workout before 30 seconds is treated as an accidental start and not logged. A run that finishes while the app is closed is logged when the app next opens.
- **History tab (a record, not a scoreboard; no streaks):** this-week sessions and time, last-4-weeks total with a weekly average, a 4-week Monday-first activity grid (tap a day to filter), exercise weights over time, and the session list grouped by day with notes, weights and delete.
- **Finish summary** with time, rounds and a note; **workout cards** show last done and session count.
- **Navigation:** bottom tab bar (Workouts, History, Settings) on the main screens; hidden while editing or running.
- **Backups** (version 2) include history; version 1 backups still import.
- **Wait for a tap between rounds:** opt-in per workout or per run, off by default; adds a tap-to-continue gate at the start of each round after the first.

## Revision 3 (2026-11-20): weights, field polish, deferred issues

- **Weight tracking:** each work step has a *Track weight* checkbox (unticked = N/A); starter workouts come with the right exercises ticked. The finish screen asks only for those exercises, prefilled from the last logged weight in the same unit, and saves as you type; past sessions can be edited. Unit (kg/lb) is a setting.
- **Interval and number-field polish:** step rows are aligned, selects have a proper chevron, number boxes can be cleared while typing.
- **Deferred issues closed:** resume only via the Resume banner (opening a workout starts fresh); double taps ignored and skipping the last step asks first; AMRAP Undo round; other-tab edits never overwritten and picked up live; long gaps no longer end an until-I-stop workout; no beep on a segment's first second; re-importing a backup adds nothing; the audio context is released when leaving the runner; the app reloads itself when a new version is published.

## Revision 4 (2026-11-20): icons and a more engaging home

- One consistent set of inline line icons replaces every emoji and text glyph (tab bar, card actions, grip, back, close, previous/next).
- Home: greeting with a weekly summary, a Monday-first this-week strip, an "Up next" hero (your most recent workout with a quick start, or Resume when a run is waiting), and richer cards with a mode icon, estimated length (for fixed-length workouts), size and last-done info. Play is the primary action; duplicate, delete and reorder sit in a quieter footer.

## Revision 5 (2026-11-20): weight trend chart

Tapping an exercise in History's *Exercise weights* opens a single-series line chart of its logged weights (one open at a time; exercises logged once have nothing to chart yet). Built to the data-viz guidance: 2px line, ringed 5px markers, hairline solid grid, round axis ticks, only the latest value labelled (text colour, never the series colour), tooltip on hover and keyboard focus with the value first, hit areas of at least 24px, and a "Show data" table of every value. The mark colour `#10a28d` is a deeper spearmint that passes the dark-mode palette validator (the brighter brand accent is too light for chart marks).

## Revision 6 (2026-11-20): two clear modes

After use, the six modes and the wait-for-a-tap setting were confusing. Simplified:

- **Timer** (`interval`): everything is timed and it plays through every round with no tapping, ever. No type or role pickers on steps.
- **Open-ended rounds** (`flow`): untimed rounds; one tap (**Round done**) ends a round, then the rest timer, then the next round. This is the only tap in the app.
- **Quick presets**: Tabata, EMOM, AMRAP. Custom remains for existing workouts (it keeps the type/role pickers) but is no longer offered for new ones.
- **Removed**: the *wait for a tap between rounds* option (gate), the per-exercise vs per-round tap setting, and the old Skip/Back engine functions (replaced by `nextExercise`/`previousExercise`).
- The start screen says in one line whether you will need to tap anything.

## Revision 7 (2026-11-20): nothing to tap to move on

Tapping to jump between exercises is removed everywhere: no Next/Previous exercise, Skip rest, Skip get ready or Finish now (Quit ends a workout and logs it). In a timed workout the only control is Pause. The per-exercise tap setting (`advance`) is gone; untimed exercises always form one round ended by **Round done**, and a legacy `advance` value in saved data is ignored. The rest of a round can still be nudged with the −15s / +15s buttons.

## Revision 8 (2026-11-20): one optional Skip

Next/Previous stayed removed, but a single optional **Skip** sits beside Pause on timed steps and moves to whatever comes next (get ready to first exercise, exercise to its rest, rest to next exercise); it reads Skip get ready / Skip exercise / Skip rest. Skipping the very last step asks first. There is no Previous, no Skip on the untimed round list (only **Round done**) and none on AMRAP (Quit ends it). Nothing ever requires a tap: Timer workouts still play straight through on their own. Double taps within 400 ms are ignored.

## Revision 9 (2026-11-20): no explanatory text

The interface carries labels, controls and data only, never instructions or hints: no weekly summary sentence on home (the week strip shows it), no mode descriptions in the new-workout sheet, no hints on the start screen, no empty-state sentences, no helper lines in Settings, no "show trend" captions (expandable rows use a chevron), and the finish note box is just labelled Note. Functional status (Next:, Paused, Last done, Saved to history, errors) stays.

## Revision 10 (2026-11-21): Advanced fold-out and custom times per round

The editor gets one **Advanced** fold-out (collapsed by default) that holds everything optional, all off by default so the normal experience stays tap-free:

- **Custom times per round** (Timer and Custom modes, fixed number of rounds only): `roundTimes[round - 1] = { work?, rest? }`. `work` replaces every timed exercise's time in that round (not explicit rest steps or counters); `rest` replaces the shared rest after each exercise; each field falls back on its own. Turning it on creates a row per round from the current times; changing the number of rounds resizes the rows (extra rounds copy the last); Until I stop switches it off. Estimates and the runner use it.
- **Wait for a tap between rounds** (`waitBetweenRounds`, restored): a tap-to-continue gate at the start of each round after the first. Hidden for one round, Tabata and AMRAP.
- **Tap once per round / Tap per exercise** (`advance`, restored): for untimed workouts; once per round is the default.
- **Step type and role pickers** (Timed/Tap, Work/Rest) per step.

## Revision 11 (2026-11-21): one-tap Log run

A **Log run** button on the home screen (under the week strip) logs a manual session for today in one tap: `{ workoutId: 'run', workoutName: 'Run', mode: 'custom', durationSec: 0, completed: true, manual: true }`. A "Run logged · Undo" confirmation shows for 8 seconds; double taps within 1.5 s log once; more than one run a day is allowed. It counts in the week strip, tiles and activity grid (a day with any session is always lit), and in History the run can have a time (minutes) added or edited, plus a note, like any session. Backups include it.

Runs are **orange** (`--run: #ff9f43`) and use the running-figure icon: the Log run button, a run-only day in the week strip (orange dot with the runner), orange cells in History's grid, and the runner mark on the History entry. Workout days stay spearmint with the play mark; a day with both is spearmint with a small orange badge (strip) or ring (grid).

## Revision 12 (2026-12-10): distance, custom activities and analytics

- **Distance.** `Session.distanceKm?` (number ≥ 0). After Log run, a km box sits beside "Run logged · Undo" (typing saves to the run and keeps the confirmation open). Manual sessions have an **Add/Edit details** editor in History with minutes and km. Pace (min/km) shows when both a time and a distance exist.
- **Custom activities.** Any past or current day in History's 4-week grid is tappable. A selected day offers **Add activity**: name (suggestions: Surfing, Walk, Cycling, Swimming, Hiking, Yoga, Sport, plus names used before), minutes, km, **Days** (the same activity for that many consecutive days from the tapped day, at most 31, days still to come skipped) and a note. Entries are `manual` sessions with `workoutId: 'activity:<slug>'`, stamped at midday (today: now). Naming one Run or Running makes it a normal orange run. `sessionKind` is `workout` (timer), `run` or `activity`. Activities are violet in the grid and week strip.
- **Analytics** (History, shown once there is a session): a **Last 12 weeks** bar chart with a Time / Sessions / Distance switch (single hue, hairline grid, latest bar labelled, tooltip on hover and keyboard focus with the value first, a table under Show data); **What you do**, a ranked bar list of workouts, runs and activities with count, time and km; **Records**: longest run, best pace (runs of 1 km or more), longest session, busiest week, total distance and total time (those with no data are left out).

## Revision 13 (2026-12-10): week-by-week review and one-tap logging

Goal: track workouts properly so you can reflect week on week, with as little input as possible.

- **Log sheet.** Tapping a day (History week card) or **Other** (home, for today) opens a sheet for that date. The activities are one-tap buttons (Run, Walk, Cycling, Swimming, Hiking, Surfing, Yoga, Sport, names you typed before, and Other for a new name). A tap saves the entry at once. Minutes, km (only for distance activities) and Days (consecutive days from that date, max 31, days to come skipped) are optional and rewrite the same entry as you type; Undo removes it, Done closes. Replaces the earlier Add activity form and the 4-week grid.
- **Km run.** Weekly totals count only distance on runs (`sessionKind === 'run'`); other activities keep their own distance in the activity list but never add to km run. Home shows "N km this week" beside Log run; the chart's third measure is Run km.
- **History is a week.** A week card (Monday to Sunday, ‹ › between weeks, back to the first week with a session) shows seven tappable day cells (teal workout, orange run, violet activity, ring when mixed), and sessions, active time and km run for the week, each with **last week's figure** underneath (plain data, no good/bad colouring, no streaks). Only that week's sessions are listed. The 12-week chart's bars are buttons that jump to a week. Records add Sessions and Run distance (runs only).
- Data layer: `ACTIVITY_TYPES`, `hasDistance`, `recentActivityNames`, `replaceSessions`, `weekSummary`, `weekStartKey`, `shiftWeek`; `weeklyTotals.runKm` and `records.totalRunKm`.

## Revision 14 (2026-12-10): calm mobile pass

The phone view had too many boxes, labels and controls competing. Rules now: one accent per meaning (teal = workouts and actions, orange = runs, violet = other activities; everything else white and grey), rows with hairlines instead of boxed cards, sentence-case labels instead of tracked capitals, and secondary actions behind a More (three dots) button.

- **Home:** greeting with a + (new workout) icon, the week as a bare row of dots, Log run / Other / km this week, then the workouts as plain rows (name, a quiet meta line, play). The brand banner, the duplicate Up next block (kept only as Resume while a run is waiting) and the Library heading (still there for screen readers) are gone. Reorder, duplicate and delete sit behind each row's More button.
- **History:** week card with bare day cells and a three-number strip (sessions, active time, km run, each with last week's figure underneath); sessions as plain rows whose actions (details, weights, note, delete) sit behind More; records as a simple list.
- Surfaces are flat (no gradients or shadows on rows and buttons); only the primary Start and Resume buttons keep a glow.

Follow-up: the selected week's day-by-day sessions sit at the **bottom** of History in a folded **Sessions** section (count and a chevron; closed until opened), after the chart, what you do, records and exercise weights.

Notes removed: sessions no longer take a note (no note box on the finish screen, no Add note in History, existing notes are not shown). Timer workouts are recorded by the app on their own; by hand you log runs (with km) and other activities. The `note` field stays in the data type only so older saves and backups still load.

Revision 14 follow-up: the calm pass took too much off Home, so the app name row, the panel week strip, the **Up next** hero with its big Start, and the mode icon tiles with their badge and chips on each workout row are back (the More button for reorder, duplicate and delete stays). History's **Records** are now icon tiles (longest run and best pace in orange, longest session and busiest week in teal) with run distance, sessions and total time as a compact strip underneath.

## Revision 15 (2026-12-10): interrupted runs kept, Weights, activity icons

- **Nothing is lost when a workout is left running.** A timer run used to be written to History only on finishing or Quit, so an open-ended workout that was simply closed (and found more than 6 hours later, or replaced by starting another workout) vanished. Now such a run is logged as far as it got (if at least 30 seconds), dated when it started. An open-ended workout with a round done counts as done; anything else as ended early.
- **All timer workouts are Weights.** What you do, session rows and the log sheet treat every timer workout, hand-logged **Weights** and hand-logged **Kettlebells** as one Weights category (kettlebell icon, teal). Logging Weights or Kettlebells by hand makes the same Weights activity. A Weights chip sits next to Run in the log sheet.
- **A small icon per activity** (run, kettlebell, walk, bike, swim, mountain for hiking, wave for surfing, yoga, ball for sport; a bolt for names you typed yourself), in orange / teal / violet by kind, on the log sheet chips, session rows and the What you do rows.
- **Calendar squares carry the icon.** Each day square on Home and in History shows what was done that day (kettlebell, run, surf…); a day with more than one kind of thing (a hike and a surf, a workout and yoga) shows a four-squares multiple icon. The small orange corner mark on Home now means only a run alongside something else.
- **Home is the list of saved workouts:** the "Up next" card is gone again (only a **Resume** card appears at the top while a run is waiting), and workout rows no longer carry the "Last done … · N sessions" line.

Revision 15 follow-up: a fourth starter, **Full Body Blast** (kettlebells 14 and 20kg, adjustable dumbbells, bench). It is an open-ended flow: all exercises on one page, tap **Round done**, 2:30 rest (adjustable), you pick the rounds. Ordered by equipment so there is one change of bell and none of the dumbbell weight: KB clean and press, swings, goblet squats, then dumbbell bench press, one-arm rows, Romanian deadlifts, curls and thrusters last.  It is added once to the library you already have when the app opens (never into an empty library, never twice, and not again if you delete it).

## Revision 16 (2026-12-16): weight tracking removed

Logging the weight you lifted was one level of detail too many. Gone: the **Track weight** checkbox on exercises, the weight boxes on the finish screen, Add or Edit weights on a session, the **Exercise weights** section and its charts in History, and the weight unit in Settings. Data saved by earlier versions still loads (old `weighted`, `weights`, `tracked` and `unit` fields are kept in storage and backups but nothing shows or uses them). The 12-week chart keeps its axis helper, which now lives in its own file.

Full Body Blast, second version (2026-12-16): shortened to six dumbbell-and-bench exercises so you can do more rounds for the same time (4 to 5 hard sets per muscle instead of 3): bench press 10, one-arm rows 10 each arm, goblet squats 12 (a dumbbell at the same setting), Romanian deadlifts 12, curls 12, thrusters 10, with a 90 second rest. The swings and the light kettlebell clean and press were dropped as the least muscle work per minute, and there is now no equipment change at all. Any Full Body Blast in your library that is not these six exercises (including one you changed the rounds, rest or exercises on) is remade as this one in place, keeping its id so its history stays linked; a missing one is added once; one that is already this version keeps your reps, rounds and rest.

## Non-goals (v1)

- Accounts, cloud sync, sharing between users.
- Logging weights or reps.
- Spoken exercise names (a possible later addition).
- Reliable audio with the screen locked or while another app is in the foreground (see Constraints).

## Anti-goals

- Becoming a clone of Interval Timer's UI: it should feel newer and more polished.
- Any friction during a workout: few taps, big targets, readable from a metre away.
- Losing saved workouts silently.

## Constraints

- Platform: a web app installed to the home screen (PWA). A web page cannot keep playing beeps once the phone screen locks.
  Mitigation: keep the screen awake while a workout runs (Screen Wake Lock), compute time from the clock rather than counting ticks, and unlock audio on the first tap of Start (required on iOS).
  If this proves to be a problem in daily use, native (Expo) is the fallback, and the workout model carries over.
- Data lives on the device. Provide JSON export/import as a backup.
- Hosting: free static hosting (GitHub Pages), served from `/workout-timer/`.

## Approaches considered

- **A. Plain HTML/JS, no build step:** simplest, but gets messy as editor, library and modes grow.
- **B. React + Vite PWA (chosen):** tidy structure, installable, offline, free hosting, easy to extend.
- **C. Native app (Expo):** the only way to beep reliably with the screen locked, but needs an Apple developer account, store/TestFlight installs and has a weak desktop story.

The owner chose B.

## The model: one engine, many modes

A **step** is one thing you do:

- `label`: e.g. "Squats"
- `kind`: `timed` (counts down `seconds`) or `tap` (no clock, ends when you tap Done)
- `role`: `work` or `rest`
- `reps`: optional, shown as e.g. "5 Rows"

A **workout** is:

- `id`, `name`, `mode`
- `prepSeconds`: the get-ready countdown
- `steps[]`: one *round*
- `rounds`: a number, or `null` meaning keep going until I stop
- `advance`: `step` (tap per movement) or `round` (one tap at the end of the round), used for tap steps
- `restBetweenRounds`: seconds, optional

Every mode compiles down to the same sequence of segments (`prep`, `work`, `rest`) that a single runner plays:

| Mode | How it maps |
|------|-------------|
| Interval/HIIT | timed work + timed rest, repeated for N rounds |
| Tabata | locked to 20s on / 10s off / 8 rounds (editable after copying to Custom) |
| EMOM | a fixed-length slot (default 60s) every round, with a cue at each slot start |
| AMRAP | one long countdown, with a tap to count completed rounds |
| Kettlebell Flow | tap steps (rep targets allowed), one tap per round by default, then a timed rest, repeating until you stop |
| Custom | any mix of timed/tap work and rest steps |

The runner is a pure, clock-based state machine so it can be unit tested without a UI.

## Screens

1. **Library:** the saved workouts, with New (choose a mode first), Duplicate, Delete, drag to reorder, tap to open, Start.
2. **Editor:** name, mode, get-ready time, rounds (a number or "until I stop"), rest between rounds, and the step list (drag to reorder, add and remove, edit label/time/reps/kind).
3. **Runner (full screen):** big current step name, a huge countdown or "Done" button, the round counter, and the next step greyed below.
   Controls: pause/resume, skip forward/back, quit.
   Rest screens have a different colour treatment, and ±15s to adjust the rest.
4. **Settings:** sound on/off and volume, beep threshold (default last 3 seconds), keep screen awake, backup export/import.

Layout: single column on phone. On desktop it is a centred column, or library on the left and editor/runner on the right if there is room.

## Audio

- Beeps on the last 3 seconds of every timed step.
- A distinct tone at the start of work, the start of rest, and workout complete.
- Audio is generated with Web Audio (no sound files to load), unlocked on the Start tap.
- Vibration where the platform supports it (not iOS).

## Look and feel

- Background: dark graphite with a subtle granite/brushed-chrome texture.
- Surfaces: slightly lighter panels with thin metallic highlights on their edges.
- Accent: turquoise/spearmint (about `#2EE6C5`), used for the primary action, active step and progress.
- Text: white, with large tabular numerals for the clock.
- Rest and work states are visibly different at a glance.
- Large touch targets.

## Seed library (starting workouts)

*Revised 2026-11-20 after first use: Full Body A and B are 40s-on / 20s-off exercise lists, not tap-through flows.*

**Full Body A** and **Full Body B** are Interval workouts: a 10s get-ready, then each exercise for 40s with a shared 20s rest between exercises, through the list once (`rounds` 1, `restBetweenSteps` 20; editable in the app).

- Full Body A: Flat Bench, Reverse Lunge, Deep Press-Ups, Chin Ups, Oblique Dips, B Stance RDL, KB Shoulder Press, Goblet Squat, Bicep Curls, Calf Raises.
- Full Body B: Offset Squats, Deep Handle Push, 1 Arm Rows, Reverse Lunges, Thrusters, Single RDL, KB Shoulder Press, High Pulls, Horn Curls, Weighted Crunches.

**Kettlebell Rounds (Athenian Complex)** is a Flow workout: 5 Rows, 5 Squats, 5 Cleans, 5 Swings, 5 High Pulls, 5 Snatches, 5 Thrusters, 5 Push Presses, 10 Press Ups. Tap once per round, 2:00 rest, repeat until stopped, 10s get-ready.

The model gained an optional `restBetweenSteps` (shared rest after each exercise). The Interval template is now a 3-exercise list (40s on, 20s rest, 3 rounds). Saved copies of the original tap-through Full Body A/B are converted automatically if untouched.

## Tech choices (my calls)

React + TypeScript + Vite, `vite-plugin-pwa` for installability and offline, Vitest for the engine, `dnd-kit` for drag reorder, plain CSS with custom properties for theming (no heavy UI kit), `localStorage` for the library (small data), and deployment to GitHub Pages via GitHub Actions.

## Left to the builder

Exact sounds and frequencies, icon set, animation details, empty states, app icon and manifest, and the precise desktop layout breakpoint.

## Calls I made, to check

- The 3 seed workouts all use Flow mode with a 2:00 rest, since your screenshots showed no timing.
- The third screenshot showed the same list as Full Body B (with a green scribble), so I used the Athenian Complex for Kettlebell Rounds.
- "10" in your screenshots is treated as the exercise count, not a rep target.
- Tabata is locked at 20/10 × 8.
- v1 has no history, accounts or spoken cues.
