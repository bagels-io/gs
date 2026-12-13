import raw from "@/data/puzzles.json";
import speed from "@/data/speed.json";
import stars from "@/data/stars.json";
import type { Pool } from "./types";

// Each puzzle is its unique solution as 36 chars, row-major from A1 to F6.
// "x" is a blocker; letters a–i are the nine pieces, smallest first.
export const PUZZLES: string[] = raw;
export const PUZZLE_COUNT = PUZZLES.length;

// 1-5 stars, from how much backtracking a systematic solver needs (see
// tools/difficulty.py). Five equal bands across the 800 puzzles.
export const STARS: number[] = stars;

// Speed boards are ordinary dice rolls with thousands of solutions each
// (see tools/speed.py). Fewer ways to solve it means a harder board, so the
// stars are the solution count banded the other way up.
export const SPEED: string[] = speed.cells;
const SPEED_CUTS = (() => {
  const sorted = [...speed.solutions].sort((a, b) => b - a);
  return [1, 2, 3, 4].map((i) => sorted[Math.floor((sorted.length * i) / 5)]);
})();

export const isSpeed = (pool: Pool) => pool === "speed";
export const boards = (pool: Pool) => (isSpeed(pool) ? SPEED : PUZZLES);
export const cellsOf = (pool: Pool, puzzle: number) => boards(pool)[puzzle - 1];
export const poolSize = (pool: Pool) => boards(pool).length;

export function difficulty(pool: Pool, puzzle: number) {
  if (!isSpeed(pool)) return STARS[puzzle - 1];
  const n = speed.solutions[puzzle - 1];
  return SPEED_CUTS.filter((cut) => n <= cut).length + 1;
}

export const solutionCount = (puzzle: number) => speed.solutions[puzzle - 1];

// Puzzle numbers always read as three digits: #007, #092, #582.
export const puzzleName = (puzzle: number) => `#${String(puzzle).padStart(3, "0")}`;

export const ROWS = ["A", "B", "C", "D", "E", "F"];

// Hints reveal whole pieces, biggest first: they're the hardest to place.
export const HINT_ORDER = ["i", "h", "g", "f", "e", "d", "c", "b", "a"];
export const MAX_HINTS = HINT_ORDER.length;

