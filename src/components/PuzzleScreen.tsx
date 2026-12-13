"use client";

import { useEffect, useRef, useState } from "react";
import { Board } from "@/components/Board";
import { Stars } from "@/components/Stars";
import { useGameState, useTick } from "@/components/GameState";
import { confetti, sfx, unlockAudio } from "@/components/fx";
import { MAX_HINTS, puzzleName } from "@/lib/puzzles";
import { achievement, formatMs, scores } from "@/lib/stats";
import { COUNTDOWN_MS, playersOf, type Outcome, type Pool, type Result } from "@/lib/types";

const COLORS = { p1: "#f472b6", p2: "#38bdf8" };
const GOLD = ["#facc15", "#fde68a", "#f59e0b"];
const GO_MS = 700; // how long "GO!" stays up after the countdown
const TENSE_AFTER_S = 180; // heartbeat kicks in once a round drags on

type Toast =
  | { kind: "result"; result: Result; badge: "record" | "pb" | null }
  | { kind: "hint"; puzzle: number; n: number };

export function PuzzleScreen({ pool, children }: { pool: Pool; children?: React.ReactNode }) {
  const { state, offline, pending, record, undo, clock, hints, serverNow } = useGameState(pool);
  const [solved, setSolved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const round = state?.rounds[pool];
  const current = round?.current;
  const startedAt = round?.startedAt ?? null;
  const now = useTick(startedAt !== null, serverNow);
  const left = startedAt === null ? null : startedAt - now;
  // Only a timed round can be won: the clock must have finished counting
  // down, or be carrying a time back from an undo.
  const racing = (left !== null && left <= 0) || round?.elapsedMs !== undefined;
  const counting = left !== null && left > -GO_MS;
  // Clamped: a phone whose clock drifts mid-round can't show a "4".
  const count = left !== null && left > 0 ? Math.min(COUNTDOWN_MS / 1000, Math.ceil(left / 1000)) : 0;

  // A new puzzle always starts hidden, even if it arrived via another phone.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setSolved(false), [current]);

  // One beep per countdown number, a higher one for GO.
  const lastCount = useRef<number | null>(null);
  useEffect(() => {
    if (!counting) {
      lastCount.current = null;
      return;
    }
    if (count === lastCount.current) return;
    if (lastCount.current !== null || count > 0) (count > 0 ? sfx.beep : sfx.go)();
    lastCount.current = count;
  }, [counting, count]);

  // While the clock runs: a chime every full minute, then a heartbeat
  // (every 2s, speeding up after 5 minutes) once the round drags on.
  const elapsedS = left !== null && left < 0 ? Math.floor(-left / 1000) : 0;
  const lastSecond = useRef(0);
  useEffect(() => {
    if (elapsedS === 0 || elapsedS === lastSecond.current) {
      lastSecond.current = elapsedS;
      return;
    }
    lastSecond.current = elapsedS;
    if (elapsedS % 60 === 0) sfx.minute();
    else if (elapsedS > TENSE_AFTER_S && elapsedS % (elapsedS > 300 ? 1 : 2) === 0) sfx.heartbeat();
  }, [elapsedS]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  if (!state || current === undefined) {
    return <main className="page center">Loading…</main>;
  }

  const s = scores(state);

  // Taps land instantly now, so the only thing to guard is a double tap
  // landing on the board that has just replaced this one.
  function guard() {
    if (busy) return false;
    setBusy(true);
    setTimeout(() => setBusy(false), 500);
    return true;
  }

  function choose(outcome: Outcome) {
    unlockAudio();
    if (!guard()) return;
    const next = record(current!, outcome);
    const last = next?.results.at(-1);
    if (!next || !last || last.puzzle !== current) return;
    const badge = achievement(next, last);
    setToast({ kind: "result", result: last, badge });
    if (last.outcome === "skip") {
      sfx.skip();
      return;
    }
    confetti(badge ? [COLORS[last.outcome], ...GOLD] : [COLORS[last.outcome], "#ffffff"], badge ? 220 : 140);
    if (badge === "record") sfx.record();
    else {
      (last.outcome === "p1" ? sfx.p1Win : sfx.p2Win)();
      if (badge === "pb") sfx.pb();
    }
  }

  function start() {
    unlockAudio();
    sfx.start();
    clock(current!, true);
  }

  function reset() {
    unlockAudio();
    sfx.undo();
    clock(current!, false);
  }

  function doUndo() {
    if (!toast) return;
    unlockAudio();
    sfx.undo();
    setToast(null);
    if (toast.kind === "result") undo(toast.result.id);
    else hints(toast.puzzle, toast.n - 1);
  }

  function showHint() {
    unlockAudio();
    sfx.hint();
    const n = round!.hints + 1;
    const next = hints(current!, n);
    if (next?.rounds[pool].hints === n) setToast({ kind: "hint", puzzle: current!, n });
  }

  function toggleSolution() {
    unlockAudio();
    (solved ? sfx.hide : sfx.reveal)();
    setSolved(!solved);
  }

  const hintButton = (
    <button
      className="ghost hint"
      onClick={showHint}
      disabled={solved || round!.hints >= MAX_HINTS}
      aria-label={`Hint: reveal a piece (${round!.hints} of ${MAX_HINTS} shown)`}
    >
      💡 {round!.hints > 0 ? `${round!.hints}/${MAX_HINTS}` : "Hint"}
    </button>
  );

  const players = playersOf(state);
  const name = (id: string) => players.find((p) => p.id === id)?.name;

  return (
    <main className="page puzzle">
      <header className="bar">
        <div>
          <h1>
            {pool === "solo" && <span className="tag">Solo</span>}
            {pool === "solo" ? " " : ""}Puzzle {puzzleName(current)}
          </h1>
          <Stars pool={pool} puzzle={current} />
        </div>
        <div className="bar-actions">
          <button className="ghost" onClick={toggleSolution} aria-pressed={solved}>
            {solved ? "Hide" : "Solution"}
          </button>
          <button className="ghost" onClick={() => choose("skip")}>Skip</button>
        </div>
      </header>

      <div className="board-wrap">
        <Board pool={pool} puzzle={current} solved={solved} hints={round!.hints} />
      </div>

      {children}

      <section className="winners">
        {!racing && startedAt === null ? (
          <div className="start-row">
            <button className="start" onClick={start}>Start</button>
            {hintButton}
          </div>
        ) : (
          <div className="clock">
            {hintButton}
            <span className="clock-time">
              {startedAt !== null ? formatMs(Math.max(0, -left!)) : formatMs(round!.elapsedMs ?? 0)}
            </span>
            <button className="ghost small" onClick={reset}>
              Reset
            </button>
          </div>
        )}
        <div className="winner-row">
          {players.map((p) => (
            <button key={p.id} className={`win ${p.id}`} onClick={() => choose(p.id)} disabled={!racing}>
              <span className="win-name">{p.name} {pool === "solo" ? "solved it" : "won"}</span>
              {pool !== "solo" && <span className="win-score">{s[p.id]}</span>}
            </button>
          ))}
        </div>
      </section>

      {(offline || pending > 0) && (
        <p className="offline" role="status">
          {offline ? "Offline — playing on this device" : "Saving…"}
          {pending > 0 && ` · ${pending} to sync`}
        </p>
      )}

      {counting && (
        <div className="countdown" aria-live="assertive">
          <span key={count} className={count ? "count" : "count go"}>{count || "GO!"}</span>
        </div>
      )}

      {toast && (
        <div className="toast" role="status">
          <span className="toast-text">
            {toast.kind === "hint" ? (
              `💡 Hint ${toast.n} of ${MAX_HINTS}`
            ) : (
              <>
                {toast.result.outcome === "skip"
                  ? `Skipped ${puzzleName(toast.result.puzzle)}`
                  : `${name(toast.result.outcome)} wins ${puzzleName(toast.result.puzzle)}`}
                {toast.result.ms !== undefined && ` in ${formatMs(toast.result.ms)}`}
                {toast.badge && <strong>{toast.badge === "record" ? "🏆 New record!" : "⭐ Personal best!"}</strong>}
              </>
            )}
          </span>
          <button onClick={doUndo}>Undo</button>
        </div>
      )}
    </main>
  );
}
