"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { applyAll, pickNext, sibling, type Action } from "@/lib/actions";
import type { Outcome, Player, Pool, State, StateResponse, Variant } from "@/lib/types";

// Both phones stay in sync by polling; the data is tiny. Fast enough that a
// Start tapped on one phone shows up inside the 3s countdown on the other.
const POLL_MS = 1500;
// Last state from the server, and taps not sent yet. Both survive a restart,
// so a round played with no signal is still there later.
// (Versioned: copies saved before players had seats and names are ignored.)
const STATE_KEY = "gs-last-state-2";
const QUEUE_KEY = "gs-pending-2";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

// Reloads the page past the offline copy, so a sign-in gate in front of the
// app can show its login. At most once a minute, in case it keeps refusing.
const SIGNIN_KEY = "gs-signin-at";
function signIn() {
  try {
    const last = Number(sessionStorage.getItem(SIGNIN_KEY) ?? 0);
    if (Date.now() - last < 60_000) return;
    sessionStorage.setItem(SIGNIN_KEY, String(Date.now()));
  } catch {}
  // public/sw.js leaves ?signin pages to the network.
  location.replace(`${location.pathname}?signin=1`);
}

const newId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;

type Ctx = {
  state: State | null;
  offline: boolean;
  pending: number;
  act: (make: (view: State) => Action) => State | null;
  serverNow: () => number;
};

const GameContext = createContext<Ctx | null>(null);

/** Holds the game for the whole app: the server's copy, the taps waiting to
 *  be sent, and the view that is the two combined. Everything works with no
 *  connection; the queue drains when one comes back. */
export function GameStateProvider({ children }: { children: React.ReactNode }) {
  const [server, setServer] = useState<State | null>(null);
  const [pending, setPending] = useState<Action[]>([]);
  const [offline, setOffline] = useState(false);
  // Server clock minus ours, so the countdown and timer agree across phones.
  const offset = useRef(0);
  const sending = useRef(false);

  // A poll already in flight when a tap came in: send again once it's back.
  const again = useRef(false);

  const view = useMemo(() => (server ? applyAll(server, pending) : null), [server, pending]);

  // The same queue as `pending`, kept in step by hand so the poll, and a send
  // that's already in flight, always see the latest tap (state would be a
  // render behind).
  const queued = useRef<Action[]>([]);

  const drop = useCallback((sent: Action[]) => {
    const done = new Set(sent.map((a) => a.id));
    queued.current = queued.current.filter((a) => !done.has(a.id));
    setPending((q) => {
      const left = q.filter((a) => !done.has(a.id));
      write(QUEUE_KEY, left);
      return left;
    });
  }, []);

  const accept = useCallback((res: StateResponse, sent: Action[]) => {
    offset.current = res.now - Date.now();
    setServer(res);
    write(STATE_KEY, res);
    if (sent.length) drop(sent);
    setOffline(false);
  }, [drop]);

  // Sends anything queued, or just fetches when there's nothing to send.
  const sync = useCallback(async (): Promise<void> => {
    if (sending.current) {
      // A tap during a poll goes out as soon as the poll is back.
      again.current = true;
      return;
    }
    sending.current = true;
    again.current = false;
    const sent = queued.current;
    try {
      const res = sent.length
        ? await fetch("/api/state", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ actions: sent }),
            redirect: "manual",
          })
        : await fetch("/api/state", { cache: "no-store", redirect: "manual" });
      if (res.type === "opaqueredirect") {
        // A sign-in gate in front of the app sent us to log in (say, the
        // session ran out). Unsent taps stay saved on this phone.
        signIn();
        throw new Error("signed out");
      }
      if (res.status === 400 || res.status === 413) {
        // The server will never take these (say, a board that no longer
        // exists after an update). Retrying would jam every later tap.
        drop(sent);
        setOffline(false);
        again.current = true;
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      accept(await res.json(), sent);
    } catch {
      setOffline(true);
      again.current = false;
    } finally {
      sending.current = false;
      if (again.current) void syncRef.current();
    }
  }, [accept, drop]);

  const syncRef = useRef(sync);
  useEffect(() => {
    syncRef.current = sync;
  }, [sync]);

  useEffect(() => {
    // Paint the last known board immediately, then replace it with the
    // server's. Can't be initial state: the server renders no board, so
    // hydration would mismatch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setServer((s) => s ?? read<State | null>(STATE_KEY, null));
    if (!queued.current.length) queued.current = read<Action[]>(QUEUE_KEY, []);
    setPending(queued.current);

    // Back from a sign-in: tidy the address bar.
    if (location.search.includes("signin")) history.replaceState(null, "", location.pathname);

    let timer: ReturnType<typeof setInterval> | undefined;
    const go = () => void syncRef.current();
    // No point polling a screen nobody is looking at.
    const start = () => {
      if (timer === undefined) timer = setInterval(go, POLL_MS);
    };
    const stop = () => {
      clearInterval(timer);
      timer = undefined;
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        go();
        start();
      } else {
        stop();
      }
    };
    go();
    start();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", go);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", go);
    };
  }, []);

  /** Applies a tap here and now, and queues it for the server. */
  const act = useCallback(
    (make: (view: State) => Action) => {
      if (!view) return null;
      const action = make(view);
      queued.current = [...queued.current, action];
      setPending((q) => {
        const next = [...q, action];
        write(QUEUE_KEY, next);
        return next;
      });
      // Send straight away when we can; the queue keeps it if we can't.
      setTimeout(() => void syncRef.current(), 0);
      return applyAll(view, [action]);
    },
    [view],
  );

  const serverNow = useCallback(() => Date.now() + offset.current, []);

  const value = useMemo(
    () => ({ state: view, offline, pending: pending.length, act, serverNow }),
    [view, offline, pending.length, act, serverNow],
  );
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGameState(pool: Pool = "hard") {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGameState needs GameStateProvider");
  const { state, offline, pending, act, serverNow } = ctx;

  // Stamped with the server-adjusted clock, never the phone's own: the
  // countdown and every solve time are measured against that same clock.
  const base = useCallback(() => ({ id: newId(), at: serverNow() }), [serverNow]);

  const record = useCallback(
    (puzzle: number, outcome: Outcome) =>
      act((v) => ({
        ...base(),
        kind: "record" as const,
        pool,
        puzzle,
        outcome,
        resultId: newId(),
        // The next board is chosen here, so the server agrees with the screen.
        next: pickNext(pool, v.results, puzzle, sibling(v, pool)),
      })),
    [act, base, pool],
  );

  const undo = useCallback(
    (resultId: string) => act(() => ({ ...base(), kind: "undo" as const, resultId })),
    [act, base],
  );

  const clock = useCallback(
    (puzzle: number, running: boolean) => act(() => ({ ...base(), kind: "clock" as const, pool, puzzle, running })),
    [act, base, pool],
  );

  const hints = useCallback(
    (puzzle: number, n: number) => act(() => ({ ...base(), kind: "hints" as const, pool, puzzle, hints: n })),
    [act, base, pool],
  );

  const setVariant = useCallback(
    (variant: Variant) => act(() => ({ ...base(), kind: "variant" as const, variant })),
    [act, base],
  );

  const setNames = useCallback(
    (players: Record<Player, string>) => act(() => ({ ...base(), kind: "names" as const, players })),
    [act, base],
  );

  return { state, offline, pending, record, undo, clock, hints, setVariant, setNames, serverNow };
}

// Re-renders every `ms` while `active`. The time is read at render, never
// held in state: a stale value used to flash on the first countdown frame.
export function useTick(active: boolean, serverNow: () => number, ms = 100) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => tick((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [active, ms]);
  return serverNow();
}
