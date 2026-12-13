import { applyActions, getState, TooBig } from "@/lib/store";
import { MAX_HINTS, poolSize } from "@/lib/puzzles";
import type { Action } from "@/lib/actions";
import { MAX_NAME, PLAYER_IDS, type State } from "@/lib/types";

export const dynamic = "force-dynamic";

const reply = (state: State) => Response.json({ ...state, now: Date.now() });

const isPool = (p: unknown) => p === "hard" || p === "speed" || p === "solo";
const isPuzzle = (n: unknown, pool: unknown) =>
  Number.isInteger(n) && (n as number) >= 1 && (n as number) <= poolSize(pool as "hard");
const isId = (v: unknown) => typeof v === "string" && v.length > 0 && v.length <= 64;
// Any real tap happens between 2020 and 2100; anything else is junk (and a
// huge number would crash turning it into a date).
const isTime = (v: unknown) => Number.isFinite(v) && (v as number) > 1.5e12 && (v as number) < 4.1e12;

// 200 actions of a few hundred bytes each fit easily; refuse anything bigger
// before reading it into memory.
const MAX_BODY = 256 * 1024;

function valid(a: unknown): a is Action {
  if (!a || typeof a !== "object") return false;
  const x = a as Record<string, unknown>;
  if (!isId(x.id) || !isTime(x.at)) return false;
  switch (x.kind) {
    case "record":
      return (
        isPool(x.pool) &&
        isPuzzle(x.puzzle, x.pool) &&
        isPuzzle(x.next, x.pool) &&
        isId(x.resultId) &&
        [...PLAYER_IDS, "skip"].includes(x.outcome as string)
      );
    case "undo":
      return isId(x.resultId);
    case "clock":
      return isPool(x.pool) && isPuzzle(x.puzzle, x.pool) && typeof x.running === "boolean";
    case "hints":
      return isPool(x.pool) && isPuzzle(x.puzzle, x.pool) && Number.isInteger(x.hints) && (x.hints as number) >= 0 && (x.hints as number) <= MAX_HINTS;
    case "variant":
      return x.variant === "hard" || x.variant === "speed";
    case "names": {
      const p = x.players as Record<string, unknown> | null;
      return (
        !!p &&
        typeof p === "object" &&
        PLAYER_IDS.every((id) => typeof p[id] === "string" && (p[id] as string).trim().length > 0 && (p[id] as string).length <= MAX_NAME)
      );
    }
    default:
      return false;
  }
}

export async function GET() {
  return reply(await getState());
}

async function readBody(request: Request): Promise<unknown> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return null;
  const text = await request.text().catch(() => "");
  if (text.length > MAX_BODY) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const body = (await readBody(request)) as { actions?: unknown } | null;
  const actions = body?.actions;
  if (!Array.isArray(actions) || actions.length > 200 || !actions.every(valid)) {
    return Response.json({ error: "bad actions" }, { status: 400 });
  }
  try {
    return reply(await applyActions(actions));
  } catch (e) {
    if (e instanceof TooBig) return Response.json({ error: e.message }, { status: 413 });
    throw e;
  }
}
