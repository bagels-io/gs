<p align="center">
  <img src="public/icon-512.png" alt="GS Duel icon" width="112" height="112">
</p>

<h1 align="center">GS Duel</h1>

<p align="center">
  <strong>Race a friend on single-solution Genius Square puzzles.</strong><br>
  A scorekeeper, timer and puzzle book for two players and one physical board.
</p>

<p align="center">
  <img src="docs/screenshots/hero.png" alt="GS Duel on a phone: a puzzle mid-race, a win with confetti, the revealed solution and the leaderboard">
</p>

---

## What it is

[The Genius Square](https://www.smartgames.eu/uk/one-player-games/genius-square) is a
two-player race: roll the dice, put the blockers on the board, and the first to
fill the rest with all nine pieces wins. Ordinary rolls have thousands of
solutions. **GS Duel** sets up boards that have **exactly one**, so every game
is a real puzzle and nobody can luck into a quick fill.

Put the board on the table and open the app on a phone or two:

1. **Set up** the blockers shown on screen.
2. Tap **Start**: a 3-2-1 countdown, then the clock runs.
3. Whoever fills the board first taps their button. The time goes on the
   leaderboard and the next puzzle comes up.

## Features

- **800 hard puzzles**, each with a single solution, rated 1 to 5 stars by
  how much backtracking a systematic solver needs.
- **Speed mode**: 800 ordinary rolls with many solutions, for quick rounds.
  Kept separate from hard times so the records stay fair.
- **Hints**: reveal the solution one piece at a time when you're stuck
  (hinted wins count, but not towards records), or show the whole answer.
- **Leaderboard**: wins and win share, best and average times, fastest
  solves, toughest puzzles, streaks and full history. Tap any game to see its
  board again.
- **Personal bests and records** get a fanfare and gold confetti.
- **Two phones, one game**: phones stay in sync, so a Start tapped on one
  counts down on both. The clock follows the server, so the phones agree even
  if their own clocks drift.
- **Works offline**: taps are saved on the phone and sent when the connection
  comes back. Installs to the home screen as an app.
- **Solo practice**: play alone without touching the duel score.
- **Undo** on every result, in case someone taps the wrong button.
- **Your names**: the two players start as "Player 1" and "Player 2". Tap
  **Names** on the leaderboard to change them.

## Screenshots

| Racing | Revealed solution | A win |
| :---: | :---: | :---: |
| <img src="docs/screenshots/duel-racing.png" width="240" alt="A puzzle with the clock running and two hints shown"> | <img src="docs/screenshots/duel-solution.png" width="240" alt="The same puzzle with its single solution revealed"> | <img src="docs/screenshots/duel-win.png" width="240" alt="Confetti and a toast after a win"> |

| Leaderboard | Player names | Solo practice |
| :---: | :---: | :---: |
| <img src="docs/screenshots/leaderboard.png" width="240" alt="Leaderboard with scores, times and fastest solves"> | <img src="docs/screenshots/names.png" width="240" alt="Dialog for renaming the two players"> | <img src="docs/screenshots/solo.png" width="240" alt="A solo practice puzzle"> |

## Getting started

You'll need [Node.js](https://nodejs.org) 20 or newer.

```bash
git clone <this repo>
cd gs
npm ci
npm run dev
```

Open http://localhost:3000. To try it on phones over your local network, start
the dev server with `GS_DEV_ORIGINS` set to the address the phones use (for
example `GS_DEV_ORIGINS=192.168.1.20 npm run dev`), or deploy it, below.

### Running it for real

```bash
npm run build
npm start            # serves on port 3000; use -p to choose another
```

It's a single [Next.js](https://nextjs.org) app with no database. Run it on any
server that keeps files between restarts, behind HTTPS if you want phones to
install it to the home screen. Anyone who can open the address can play and
record results, so put it behind a login or keep the address private.

## Saved data

Everything that changes (scores, current rounds, player names) is kept in one
file, `state.json`, in the folder named by `GS_DATA_DIR`:

| Setting | Default | What it does |
| --- | --- | --- |
| `GS_DATA_DIR` | `./data` | Folder for `state.json`. Created on first run and ignored by git. |
| `GS_DEV_ORIGINS` | none | Development only: extra hostnames allowed to open the dev server, comma-separated. |

See [`.env.example`](.env.example). To start afresh, stop the app and delete
`state.json`. To back up, copy it.

Files saved by older versions, which stored player names in each result, are
upgraded automatically the first time they load. A copy of the old file is kept
next to it as `state.json.before-players.bak`.

## How it's built

- **Next.js** (App Router) and **React** with plain CSS, written in
  TypeScript.
- Every tap is an *action*: the phone applies it at once and queues it for
  the server, which applies the same action to the shared copy. Actions are
  safe to apply twice, so a phone that loses a reply can just send again.
  See `src/lib/actions.ts`.
- The server saves to a JSON file, one change at a time
  (`src/lib/store.ts`). Phones poll every 1.5 seconds; the data is tiny.
- Sound effects are made in the browser with the Web Audio API, and confetti
  is drawn on a canvas, so there are no media files.

```
src/app/          pages (Duel, Solo, Leaderboard) and the /api/state endpoint
src/components/   the puzzle screen, board, sync and effects
src/lib/          game rules, stats, puzzle data and the file store
src/data/         puzzle boards, Speed boards and star ratings
tools/            Python scripts that rate the puzzles and build the Speed pool
```

## Puzzles

- `src/data/puzzles.json`: the 800 single-solution boards, from the
  *Insanely Hard Mode* collection in
  [CatchemAL/genius-square](https://github.com/CatchemAL/genius-square).
  Each is stored as its solution, 36 characters from A1 to F6: `x` is a
  blocker and `a` to `i` are the nine pieces.
- `src/data/stars.json`: difficulty ratings made by `tools/difficulty.py`.
- `src/data/speed.json`: the Speed pool, made by `tools/speed.py` from the
  same project's solution counts.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |

## Credits

Puzzle collection and solution counts by
[CatchemAL/genius-square](https://github.com/CatchemAL/genius-square).
The Genius Square is a game by Happy Puzzle Company. This is an unofficial fan
project and isn't affiliated with or endorsed by them.

## Licence

[MIT](LICENSE)
