"use client";

import { useState } from "react";
import { Board } from "@/components/Board";
import { Stars } from "@/components/Stars";
import { puzzleName } from "@/lib/puzzles";
import { useGameState } from "@/components/GameState";
import { formatMs, playerTimes, poolOf, scores, soloRuns, timed, wins, type Win } from "@/lib/stats";
import { MAX_NAME, playersOf, type Player, type Result, type State, type Variant } from "@/lib/types";

function streak(games: Win[]): { who: Player; n: number } | null {
  const last = games.at(-1);
  if (!last) return null;
  let n = 0;
  for (let i = games.length - 1; i >= 0 && games[i].outcome === last.outcome; i--) n++;
  return { who: last.outcome, n };
}

// What each seat is called right now; past games follow a rename.
function useName() {
  const { state } = useGameState();
  return (id: Player) => (state ? playersOf(state).find((p) => p.id === id)!.name : "");
}

// Change what the two players are called. Past games follow the new names.
function NamesSheet({ state, onSave, onClose }: { state: State; onSave: (n: Record<Player, string>) => void; onClose: () => void }) {
  const players = playersOf(state);
  const [draft, setDraft] = useState(() => Object.fromEntries(players.map((p) => [p.id, p.name])) as Record<Player, string>);
  const ok = players.every((p) => draft[p.id].trim().length > 0);
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Player names" onClick={onClose}>
      <form
        className="sheet-card names-form"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!ok) return;
          onSave(draft);
          onClose();
        }}
      >
        <h1>Player names</h1>
        {players.map((p, i) => (
          <label key={p.id} className={`name-field ${p.id}`}>
            <span className={`dot ${p.id}`} />
            <input
              value={draft[p.id]}
              maxLength={MAX_NAME}
              autoFocus={i === 0}
              aria-label={`Player ${i + 1} name`}
              onChange={(e) => setDraft({ ...draft, [p.id]: e.target.value })}
            />
          </label>
        ))}
        <div className="bar-actions">
          <button type="button" className="ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="ghost" disabled={!ok}>Save</button>
        </div>
      </form>
    </div>
  );
}

/** One game. Every cell is a column of the list's grid (the button itself
 *  lays out as nothing), so rows line up across every section whether or not
 *  they carry a rank, hints or an Undo. */
function Row({ r, onOpen, action }: { r: Win; onOpen: (r: Win) => void; action?: React.ReactNode }) {
  const name = useName();
  return (
    <li>
      <button className="row-open" onClick={() => onOpen(r)} aria-label={`Show puzzle ${r.puzzle}`}>
        <span className={`dot ${r.outcome}`} />
        <strong className="row-name">{name(r.outcome)}</strong>
        <span className="row-puzzle">{puzzleName(r.puzzle)}</span>
        <Stars pool={poolOf(r)} puzzle={r.puzzle} />
        <span className="row-hints">
          <span title={r.speed ? "Speed" : "Hard"}>{r.speed ? "⚡" : "🧠"}</span>
          {r.hints ? `💡${r.hints}` : ""}
        </span>
      </button>
      <span className="row-action">{action}</span>
      <span className="time">{r.ms !== undefined ? formatMs(r.ms) : ""}</span>
    </li>
  );
}

// The solved board for a past game, opened from any of the lists.
function Preview({ r, onClose }: { r: Win; onClose: () => void }) {
  // Opens on the puzzle as it was set up; the solution is a tap away.
  const [solved, setSolved] = useState(false);
  const name = useName();
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={`Puzzle ${r.puzzle}`} onClick={onClose}>
      <div className="sheet-card" onClick={(e) => e.stopPropagation()}>
        <header className="bar">
          <div>
            <h1>Puzzle {puzzleName(r.puzzle)}</h1>
            <p className="muted">
              {name(r.outcome)} won{r.ms !== undefined && ` in ${formatMs(r.ms)}`}
              {r.hints ? ` · ${r.hints} hint${r.hints === 1 ? "" : "s"}` : ""}
            </p>
            <Stars pool={poolOf(r)} puzzle={r.puzzle} />
          </div>
          <div className="bar-actions">
            <button className="ghost" onClick={() => setSolved((v) => !v)} aria-pressed={solved}>
              {solved ? "Hide" : "Solution"}
            </button>
            <button className="ghost" onClick={onClose}>Close</button>
          </div>
        </header>
        <Board pool={poolOf(r)} puzzle={r.puzzle} solved={solved} />
      </div>
    </div>
  );
}

export default function LeaderboardPage() {
  const { state, offline, undo, setNames } = useGameState();
  const [editing, setEditing] = useState(false);
  const name = useName();
  const [preview, setPreview] = useState<Win | null>(null);
  // Which game type the time lists below are showing.
  const [tab, setTab] = useState<Variant>("hard");

  if (!state) {
    return <main className="page center">Loading…</main>;
  }

  const players = playersOf(state);
  const s = scores(state);
  const total = s.p1 + s.p2;
  const ranked = [...players].sort((a, b) => s[b.id] - s[a.id]);
  const leader = s.p1 === s.p2 ? null : ranked[0].id;
  const all = wins(state);
  const st = streak(all);
  // The pair must add up to 100, so only one side is rounded.
  const firstShare = total ? Math.round((s.p1 / total) * 100) : 0;
  const share = (id: Player) => (id === "p1" ? firstShare : total ? 100 - firstShare : 0);
  const games = [...all].reverse();
  const solo = [...soloRuns(state)].reverse();
  const byTime = [...timed(state, tab)].sort((a, b) => a.ms - b.ms);
  const fastest = byTime.slice(0, 5);
  // Only once it can't just be the fastest list backwards.
  const toughest = byTime.length > fastest.length ? [...byTime].reverse().slice(0, 5) : [];
  const hasSpeed = timed(state, "speed").length > 0;

  async function remove(r: Result) {
    if (r.outcome === "skip") return;
    if (confirm(`Remove ${name(r.outcome)}'s win on puzzle ${puzzleName(r.puzzle)}? That puzzle goes back on screen.`)) undo(r.id);
  }

  return (
    <main className="page wide">
      <header className="bar">
        <div>
          <h1>Leaderboard</h1>
          <p className="muted">
            {total === 0 ? "No games yet" : `${total} game${total === 1 ? "" : "s"} played`}
            {offline && " · offline"}
          </p>
        </div>
        <div className="bar-actions">
          <button className="ghost" onClick={() => setEditing(true)}>Names</button>
        </div>
      </header>

      <section className="scoreboard">
        {ranked.map((p) => {
          const hard = playerTimes(state, p.id);
          const fast = playerTimes(state, p.id, "speed");
          return (
            <div key={p.id} className={`score-card ${p.id} ${leader === p.id ? "leader" : ""}`}>
              <span className="score-name">{leader === p.id && <span aria-label="leader">👑 </span>}{p.name}</span>
              <span className="score-big">{s[p.id]}</span>
              <span className="muted">{share(p.id)}% of games</span>
              {(hard || fast) && (
                <dl className="times">
                  {hard && (
                    <>
                      <div><dt>🧠 Best</dt><dd>{formatMs(hard.best)}</dd></div>
                      <div><dt>🧠 Avg</dt><dd>{formatMs(hard.avg)}</dd></div>
                    </>
                  )}
                  {fast && (
                    <>
                      <div><dt>⚡ Best</dt><dd>{formatMs(fast.best)}</dd></div>
                      <div><dt>⚡ Avg</dt><dd>{formatMs(fast.avg)}</dd></div>
                    </>
                  )}
                </dl>
              )}
            </div>
          );
        })}
      </section>

      {total > 0 && (
        <div className="split" aria-hidden>
          <span className="p1" style={{ flexGrow: s.p1 }} />
          <span className="p2" style={{ flexGrow: s.p2 }} />
        </div>
      )}

      {st && st.n > 1 && <p className="streak">🔥 {name(st.who)} has won {st.n} in a row</p>}

      {hasSpeed && (
        <div className="variants lists" role="group" aria-label="Game type for the lists below">
          {(["hard", "speed"] as Variant[]).map((v) => (
            <button key={v} className={v === tab ? "on" : ""} onClick={() => setTab(v)} aria-pressed={v === tab}>
              {v === "hard" ? "🧠 Hard" : "⚡ Speed"}
            </button>
          ))}
        </div>
      )}

      {fastest.length > 0 && (
        <section>
          <h2>Fastest solves</h2>
          <ol className="history ranked">
            {fastest.map((r) => (
              <Row key={r.id} r={r} onOpen={setPreview} />
            ))}
          </ol>
        </section>
      )}

      {toughest.length > 0 && (
        <section>
          <h2>Toughest puzzles</h2>
          <ol className="history ranked">
            {toughest.map((r) => (
              <Row key={r.id} r={r} onOpen={setPreview} />
            ))}
          </ol>
        </section>
      )}

      {games.length > 0 && (
        <section>
          <h2>History</h2>
          <ul className="history">
            {games.map((r, i) => (
              <Row
                key={r.id}
                r={r}
                onOpen={setPreview}
                action={i === 0 ? <button className="undo" onClick={() => remove(r)}>Undo</button> : null}
              />
            ))}
          </ul>
        </section>
      )}

      {solo.length > 0 && (
        <section>
          <h2>🧘 Solo practice</h2>
          <ul className="history">
            {solo.slice(0, 5).map((r, i) => (
              <Row
                key={r.id}
                r={r}
                onOpen={setPreview}
                action={i === 0 ? <button className="undo" onClick={() => remove(r)}>Undo</button> : null}
              />
            ))}
          </ul>
        </section>
      )}

      {preview && <Preview r={preview} onClose={() => setPreview(null)} />}
      {editing && <NamesSheet state={state} onSave={setNames} onClose={() => setEditing(false)} />}
    </main>
  );
}
