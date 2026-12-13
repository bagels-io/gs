"use client";

import { PuzzleScreen } from "@/components/PuzzleScreen";
import { useGameState } from "@/components/GameState";
import { sfx, unlockAudio } from "@/components/fx";
import type { Variant } from "@/lib/types";

const VARIANTS: { id: Variant; label: string; blurb: string }[] = [
  { id: "hard", label: "Hard", blurb: "one solution" },
  { id: "speed", label: "Speed", blurb: "many solutions" },
];

/** The duel, on whichever pool both phones are set to. */
export function DuelScreen() {
  const { state, setVariant } = useGameState();
  const variant = state?.variant ?? "hard";

  function choose(v: Variant) {
    if (v === variant) return;
    unlockAudio();
    sfx.tap();
    void setVariant(v);
  }

  return (
    <PuzzleScreen pool={variant}>
      <div className="variants" role="group" aria-label="Game type">
        {VARIANTS.map((v) => (
          <button
            key={v.id}
            className={v.id === variant ? "on" : ""}
            onClick={() => choose(v.id)}
            aria-pressed={v.id === variant}
          >
            {v.label}
            <small>{v.blurb}</small>
          </button>
        ))}
      </div>
    </PuzzleScreen>
  );
}
