// The duel is always between two people. They're stored as two fixed seats;
// what each one is called lives in the saved data and can be changed in the app.
export type Player = "p1" | "p2";
export type Outcome = Player | "skip";

export type Result = {
  id: string;
  puzzle: number; // 1-based index into puzzles.json
  outcome: Outcome;
  at: string; // ISO timestamp
  ms?: number; // solve time, when the round was started with the timer
  hints?: number; // pieces revealed before the win
  solo?: true; // practice run: never counts towards the duel
  speed?: true; // from the Speed pool, which has many solutions per board
};

// Which pool a round draws from. The Duel tab switches between hard and
// speed; Solo has its own round, always from the hard pool.
export type Variant = "hard" | "speed";
export type Pool = Variant | "solo";

// Each pool has its own puzzle, clock and hints, so switching tabs or
// variants can't disturb a round that's already going.
export type Round = {
  current: number;
  // Epoch ms when the clock starts (the end of the 3-2-1 countdown); null
  // until someone taps Start.
  startedAt: number | null;
  hints: number; // pieces of the current puzzle revealed so far
  // Solve time carried over from an undone result, so correcting a mis-tap
  // re-records the same time instead of losing it.
  elapsedMs?: number;
};

export type State = {
  rounds: Record<Pool, Round>;
  variant: Variant; // which one the Duel tab is showing, shared by both phones
  results: Result[];
  players: Record<Player, string>; // display names, editable from the leaderboard
};

// What the API returns: the state plus the server clock, so phones can
// agree on the countdown and timer even if their own clocks drift.
export type StateResponse = State & { now: number };

export const PLAYER_IDS: Player[] = ["p1", "p2"];
export const DEFAULT_NAMES: Record<Player, string> = { p1: "Player 1", p2: "Player 2" };
export const MAX_NAME = 24;

/** Both players in seat order, with the names from the saved data. */
export const playersOf = (state: Pick<State, "players">) =>
  PLAYER_IDS.map((id) => ({ id, name: state.players?.[id] || DEFAULT_NAMES[id] }));

export const COUNTDOWN_MS = 3000;
