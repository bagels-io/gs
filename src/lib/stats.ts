import type { Player, Pool, Result, State } from "./types";

export type Win = Result & { outcome: Player };
export type TimedWin = Win & { ms: number };

// Which pool a past result came from.
export const poolOf = (r: Result): Pool => (r.solo ? "solo" : r.speed ? "speed" : "hard");

export const wins = (state: State) => state.results.filter((r): r is Win => r.outcome !== "skip" && !r.solo);
export const soloRuns = (state: State) => state.results.filter((r): r is Win => r.outcome !== "skip" && !!r.solo);

// Hinted wins still count as wins, but not towards times and records. Hard and
// speed boards are worlds apart on time, so they're never pooled together.
export const timed = (state: State, pool: Pool = "hard") =>
  (pool === "solo" ? soloRuns(state) : wins(state)).filter(
    (r): r is TimedWin => r.ms !== undefined && !r.hints && poolOf(r) === pool,
  );

export function scores(state: State) {
  const s: Record<Player, number> = { p1: 0, p2: 0 };
  for (const r of wins(state)) s[r.outcome]++;
  return s;
}

export function formatMs(ms: number) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = String(total % 60).padStart(2, "0");
  return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function playerTimes(state: State, who: Player, pool: Pool = "hard") {
  const t = timed(state, pool).filter((r) => r.outcome === who).map((r) => r.ms);
  if (t.length === 0) return null;
  return { best: Math.min(...t), avg: t.reduce((a, b) => a + b, 0) / t.length, count: t.length };
}

// What a just-recorded win is worth celebrating: fastest ever beats a PB.
export function achievement(state: State, r: Result): "record" | "pb" | null {
  if (r.outcome === "skip" || r.ms === undefined || r.hints) return null;
  // Only ever measured against its own kind: solo, speed or hard.
  const others = timed(state, poolOf(r)).filter((w) => w.id !== r.id);
  if (others.length === 0) return null; // the first timed game isn't a record yet
  if (others.every((w) => r.ms! < w.ms)) return "record";
  const mine = others.filter((w) => w.outcome === r.outcome);
  if (mine.length > 0 && mine.every((w) => r.ms! < w.ms)) return "pb";
  return null;
}
