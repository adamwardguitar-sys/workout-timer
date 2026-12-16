# Workout Timer

A phone-first workout timer you can install to your home screen. Build a library of workouts, then train to them with a countdown and audio cues. Works offline, and on desktop too.

## Two modes

- **Timer:** every exercise and rest is timed. It plays all the way through, every round, with no tapping at all. The controls are two icon buttons: Pause (Resume when paused) and an optional Skip that moves on to whatever comes next; there is no Previous. Set an exercise list, the time for each, a shared rest after each exercise (e.g. 40s on, 20s off), and the number of rounds (or Unlimited).
- **Open-ended rounds:** the rounds have no times. Do each round at your own pace, tap **Round done**, then a rest timer runs and the next round starts. Rounds can be a number or until you stop. Good for kettlebell complexes.

**Advanced** (a fold-out in the editor, everything off by default):
- **Custom times per round:** instead of every round the same, give each round its own work and rest time (for example progressive rounds). Needs a set number of rounds.
- **Wait for a tap between rounds:** stop at the start of each new round until you tap.
- **Tap once per round / Tap per exercise** (open-ended rounds).
- The per-step **Timed / Tap** and **Work / Rest** pickers.

Quick presets for **Tabata** (20s on, 10s off, 8 rounds), **EMOM** (a new round every minute) and **AMRAP** (one countdown; tap +1 round each time you finish a round).

Every workout has a configurable **get ready** countdown (30 seconds by default), your own work and rest steps, and a number of rounds (or "until I stop"). You can also pick the rounds, or Unlimited, on the screen you see before each workout starts. It starts with four workouts in the library: Full Body A and Full Body B (40s on, 20s off through the list), Kettlebell Rounds (Athenian Complex) and Full Body Blast (kettlebells, dumbbells and a bench: all exercises on one page, tap between rounds, 2:30 rest).

## Tracking

Every workout you do is logged automatically, including ones you end early (anything past 30 seconds). It is a record, not a scoreboard: no streaks to chase.

- **History tab:** a week-by-week review. A week card (‹ › to move between weeks) shows the seven days (tap any day to log something on it), then sessions, active time and **km run** for that week, each next to last week's figure. Below it: a 12-week trend chart (time, sessions or km run; tap a bar to jump to that week), what you do most, records (longest run, best pace, longest session, busiest week, totals), exercise weights over time, and at the bottom a folded **Sessions** section with that week's sessions day by day (time, rounds, weights).
- **Weights:** tick **Track weight** on the exercises where it applies in the editor (unticked means N/A). When a workout ends you are asked for the weight for just those exercises, starting from what you lifted last time. You can add or edit weights on any past session. Choose kg or lb in Settings.
- **Logging things by hand:** the **Log run** button on the home screen logs a run for today in one tap (a km box appears right after, with a short Undo); **Other** opens a sheet to log anything else for today. In History, tap any day to open the same sheet for that date: tap Run, Weights, Walk, Cycling, Surfing, Yoga… (or Other for your own name) and it is saved straight away. Minutes, km and a number of days (for a week of surfing) are optional and save as you type. Each activity has its own small icon, and the day squares on Home and in History show what you did that day (a multiple icon when it was more than one thing, like a hike and a surf): runs are orange, weights (every timer workout counts as Weights) teal, other activities violet. A workout you leave running is kept in History as far as it got, not lost. Home shows the km you have run this week.
- **Workout rows** are kept plain; reorder, duplicate and delete live behind each row's three-dot button. Backups include your history.

## Install on your phone

**iPhone:** open the site in Safari, then **Share → Add to Home Screen**.
**Android:** open it in Chrome, then the **⋮** menu → **Install app** (or **Add to Home screen**).

It opens full screen and works offline, and updates itself when a new version is published.

## Things to know

- **Keep the screen on.** A web app can't beep once the phone screen locks, so the timer keeps the screen awake during a workout (you can turn that off in Settings). Beeps are generated on the device, and you need to tap **Start** at the beginning of a workout so the phone allows sound.
- **Your workouts are stored on this device.** Use **Settings → Export backup** now and then. **Import backup** adds the workouts from a file without deleting what you have.
- Vibration is not available on iPhone.

## Develop

```bash
npm install
npm run dev      # local dev server
npm test         # unit and component tests
npm run build    # type-check and build to dist/
npm run preview  # serve the build at http://localhost:4173/workout-timer/
```

Stack: React, TypeScript, Vite, `vite-plugin-pwa`, Vitest. The timer engine (`src/engine/runner.ts`) is pure and clock-based, so it stays correct when the page is throttled.

`scripts/shots.cjs` and `scripts/icons.cjs` are dev-only helpers for screenshots and icon generation. They need Playwright (`npm i -D playwright`, then `npx playwright install chromium`) and are not part of the app.

## Deploy

Pushing to `main` builds and publishes to GitHub Pages (`.github/workflows/deploy.yml`). One-time setup: in the repository go to **Settings → Pages** and set **Source** to **GitHub Actions**. The app is then served at `https://<user>.github.io/workout-timer/`.
