import { promises as fs } from "node:fs";
import path from "node:path";
import { applyAll, freshRound, type Action } from "./actions";
import { DEFAULT_NAMES, PLAYER_IDS, type Player, type Round, type State, type Variant } from "./types";

const DATA_DIR = process.env.GS_DATA_DIR ?? path.join(process.cwd(), "data");
const FILE = path.join(DATA_DIR, "state.json");

// Far more games than two people will ever play, but a ceiling all the same,
// so nobody can fill the disk by posting results in a loop.
const MAX_RESULTS = 50_000;
export class TooBig extends Error {}

// Serialise every read-modify-write so two taps can't clobber each other.
let queue: Promise<unknown> = Promise.resolve();
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

async function load(): Promise<State> {
  try {
    type Legacy = State & Partial<Round> & { duel?: Round | Variant; solo?: Round };
    const state = JSON.parse(await fs.readFile(FILE, "utf8")) as Legacy;
    // Older files kept one round at the top level, then a {duel, solo} pair.
    // The migrated shape has to be saved, or each request would re-migrate and
    // hand out different puzzles every time.
    let migrated = false;
    if (!state.rounds) {
      const duel =
        state.current !== undefined
          ? { current: state.current, startedAt: state.startedAt ?? null, hints: state.hints ?? 0 }
          : (state.duel as Round);
      state.rounds = {
        hard: duel,
        solo: state.solo ?? freshRound("solo", state.results, duel.current),
        speed: freshRound("speed", state.results),
      };
      state.variant = "hard";
      delete state.current;
      delete state.startedAt;
      delete state.hints;
      delete state.duel;
      delete state.solo;
      migrated = true;
    }
    if (!state.players) {
      // Before names were editable, results named the two players directly.
      // Give them the two seats in the order they first won, and keep their
      // names, after keeping a copy of the file as it was.
      await fs.copyFile(FILE, `${FILE}.before-players.bak`).catch(() => {});
      const seat: Record<string, Player> = {};
      state.players = { ...DEFAULT_NAMES };
      for (const r of state.results as { outcome: string }[]) {
        if (r.outcome === "skip" || (PLAYER_IDS as string[]).includes(r.outcome)) continue;
        if (!(r.outcome in seat)) {
          const id = PLAYER_IDS[Object.keys(seat).length];
          if (!id) throw new Error(`more than two players in ${FILE}`);
          seat[r.outcome] = id;
          state.players[id] = r.outcome.charAt(0).toUpperCase() + r.outcome.slice(1);
        }
        r.outcome = seat[r.outcome];
      }
      migrated = true;
    }
    if (migrated) await save(state);
    return state;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    // Persist the first pick so every phone sees the same puzzle.
    const hard = freshRound("hard", []);
    const blank: State = {
      rounds: { hard, speed: freshRound("speed", []), solo: freshRound("solo", [], hard.current) },
      variant: "hard",
      results: [],
      players: { ...DEFAULT_NAMES },
    };
    await save(blank);
    return blank;
  }
}

async function save(state: State) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(state, null, 2));
  await fs.rename(tmp, FILE);
}

export function getState(): Promise<State> {
  return locked(load);
}

/** Applies actions from a phone to the shared copy and returns the result.
 *  Applying the same action twice is harmless, so a phone that loses the
 *  reply can safely send its queue again. */
export function applyActions(actions: Action[]): Promise<State> {
  return locked(async () => {
    const state = await load();
    if (actions.length === 0) return state;
    const next = applyAll(state, actions);
    if (next.results.length > MAX_RESULTS && next.results.length > state.results.length) {
      throw new TooBig(`more than ${MAX_RESULTS} results saved`);
    }
    await save(next);
    return next;
  });
}
