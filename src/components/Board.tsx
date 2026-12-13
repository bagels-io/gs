import { Fragment } from "react";
import { HINT_ORDER, cellsOf, ROWS } from "@/lib/puzzles";
import type { Pool } from "@/lib/types";

const PIECE_COLORS: Record<string, string> = {
  a: "#3b82f6", // 1 square
  b: "#a16207", // domino
  c: "#f97316", // straight 3
  d: "#a855f7", // corner 3
  e: "#22c55e", // square 4
  f: "#facc15", // T
  g: "#ef4444", // S
  h: "#22d3ee", // L
  i: "#94a3b8", // straight 4
};

// `hints` reveals that many pieces (see HINT_ORDER); `solved` shows them all.
export function Board({
  pool,
  puzzle,
  solved,
  hints = 0,
}: {
  pool: Pool;
  puzzle: number;
  solved: boolean;
  hints?: number;
}) {
  const cells = cellsOf(pool, puzzle);
  const shown = new Set(solved ? HINT_ORDER : HINT_ORDER.slice(0, hints));
  return (
    <div className="board" role="img" aria-label={`Puzzle ${puzzle}${solved ? " solution" : ""}`}>
      <span />
      {[1, 2, 3, 4, 5, 6].map((c) => (
        <span key={c} className="label">{c}</span>
      ))}
      {ROWS.map((row, r) => (
        <Fragment key={row}>
          <span className="label">{row}</span>
          {[0, 1, 2, 3, 4, 5].map((c) => {
            const v = cells[r * 6 + c];
            if (v === "x") return <span key={c} className="cell"><span className="peg" /></span>;
            if (shown.has(v)) return <span key={c} className="cell piece" style={{ background: PIECE_COLORS[v] }} />;
            return <span key={c} className="cell"><span className="hole" /></span>;
          })}
        </Fragment>
      ))}
    </div>
  );
}
