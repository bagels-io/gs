import { MAX_HINTS, poolSize } from "./puzzles";
import { COUNTDOWN_MS, MAX_NAME, PLAYER_IDS, type Outcome, type Player, type Pool, type Result, type Round, type State, type Variant } from "./types";

/** Everything that changes the game, as data. The phone applies an action
 *  straight away and sends it on when it can; the server applies the same
 *  action to the shared copy. All randomness and timing is decided by
 *  whoever tapped and travels inside the action, so both sides agree. */
export type Action = { id: string; at: number } & (
  | { kind: "record"; pool: Pool; puzzle: number; outcome: Outcome; resultId: string; next: number }
  | { kind: "undo"; resultId: string }
  | { kind: "clock"; pool: Pool; puzzle: number; running: boolean }
  | { kind: "hints"; pool: Pool; puzzle: number; hints: number }
  | { kind: "variant"; variant: Variant }
  | { kind: "names"; players: Record<Player, string> }
);

export const poolOfResult = (r: Result): Pool => (r.solo ? "solo" : r.speed ? "speed" : "hard");

/** Keeps off the board anything already played from this pool, plus whatever
 *  another round is showing from it. */
export function pickNext(pool: Pool, results: Result[], ...taken: (number | undefined)[]): number {
  const size = poolSize(pool);
  const mine = pool === "speed" ? "speed" : "hard";
  const seen = new Set([
    ...results.filter((r) => (r.speed ? "speed" : "hard") === mine).map((r) => r.puzzle),
    ...taken,
  ]);
  let free: number[] = [];
  for (let n = 1; n <= size; n++) if (!seen.has(n)) free.push(n);
  // Every board played: start reusing, still avoiding an immediate repeat.
  if (free.length === 0) free = Array.from({ length: size }, (_, i) => i + 1).filter((n) => !taken.includes(n));
  return free[Math.floor(Math.random() * free.length)];
}

// Solo draws from the hard pool too, so those two rounds mustn't collide.
export const sibling = (state: State, pool: Pool): number | undefined =>
  pool === "speed" ? undefined : state.rounds[pool === "solo" ? "hard" : "solo"].current;

export const freshRound = (pool: Pool, results: Result[], ...taken: (number | undefined)[]): Round => ({
  current: pickNext(pool, results, ...taken),
  startedAt: null,
  hints: 0,
});

/** Applies one action, returning a new state. Pure, and safe to apply twice:
 *  a phone's action comes back again with the server's copy. */
export function apply(state: State, action: Action): State {
  const next: State = { ...state, rounds: { ...state.rounds }, results: [...state.results] };
  const at = action.at;

  switch (action.kind) {
    case "record": {
      if (next.results.some((r) => r.id === action.resultId)) return state; // already applied
      const { pool, puzzle, outcome } = action;
      const r = next.rounds[pool];
      const result: Result = { id: action.resultId, puzzle, outcome, at: new Date(at).toISOString() };
      if (outcome !== "skip") {
        if (r.startedAt !== null && at > r.startedAt) result.ms = at - r.startedAt;
        else if (r.elapsedMs !== undefined) result.ms = r.elapsedMs;
        // A win is a race result: without a time there's nothing to record.
        if (result.ms === undefined) return state;
      }
      if (r.hints > 0) result.hints = r.hints;
      if (pool === "solo") result.solo = true;
      if (pool === "speed") result.speed = true;
      next.results.push(result);
      // A win is kept even if the round has moved on (the other phone got
      // there first); only the phone that was on it advances the board.
      if (puzzle === r.current) {
        next.rounds[pool] = {
          current: action.next,
          startedAt: null,
          hints: 0,
        };
      }
      return next;
    }

    case "undo": {
      const i = next.results.findIndex((r) => r.id === action.resultId);
      if (i === -1) return state;
      const [removed] = next.results.splice(i, 1);
      const pool = poolOfResult(removed);
      next.rounds[pool] = {
        current: removed.puzzle,
        startedAt: null,
        hints: removed.hints ?? 0,
        // Carrying the time back means correcting a mis-tapped winner
        // re-records the same time instead of losing it.
        ...(removed.ms !== undefined ? { elapsedMs: removed.ms } : {}),
      };
      return next;
    }

    case "clock": {
      const r = next.rounds[action.pool];
      if (action.puzzle !== r.current) return state;
      next.rounds[action.pool] = {
        current: r.current,
        startedAt: action.running ? at + COUNTDOWN_MS : null,
        hints: action.running ? r.hints : 0, // Reset restarts the whole round
      };
      return next;
    }

    case "hints": {
      const r = next.rounds[action.pool];
      // The count the tapping phone expects to end up with, so a double tap
      // or an undo racing the other phone can't skip past a piece.
      if (action.puzzle !== r.current || Math.abs(action.hints - r.hints) !== 1) return state;
      next.rounds[action.pool] = { ...r, hints: Math.max(0, Math.min(MAX_HINTS, action.hints)) };
      return next;
    }

    case "variant":
      return { ...next, variant: action.variant };

    case "names": {
      const players = { ...next.players };
      for (const id of PLAYER_IDS) {
        const n = action.players[id]?.trim().slice(0, MAX_NAME);
        if (n) players[id] = n;
      }
      return { ...next, players };
    }
  }
}

export const applyAll = (state: State, actions: Action[]): State => actions.reduce(apply, state);
