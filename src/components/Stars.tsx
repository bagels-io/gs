import { difficulty } from "@/lib/puzzles";
import type { Pool } from "@/lib/types";

const LABELS = ["", "very easy", "easy", "medium", "hard", "very hard"];
const STAR = "M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z";

/** Drawn rather than typed: the ★ character is an emoji on iOS and comes out
 *  wider there, which pushed the row's columns out of line. */
export function Stars({ pool, puzzle }: { pool: Pool; puzzle: number }) {
  const n = difficulty(pool, puzzle);
  return (
    <span className="stars" title={LABELS[n]} aria-label={`Difficulty: ${n} of 5, ${LABELS[n]}`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 24 24" className={i <= n ? "on" : ""} aria-hidden>
          <path d={STAR} />
        </svg>
      ))}
    </span>
  );
}
