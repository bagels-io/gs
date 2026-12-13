"""Builds the Speed pool: ordinary dice-roll boards, which have many solutions.

Reads the upstream solution counts (data/solutions.csv from CatchemAL's repo,
one row per dice roll with how many ways it can be solved), keeps the easier
half, samples an even spread, and solves each one so the app has a board to
show for hints and the solution view.
"""

import csv
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from difficulty import BY_CELL, CELLS, FULL, PIECES, SIZE  # noqa: E402

WANTED = 800


def mask_to_cells(mask: int) -> list[int]:
    """Upstream packs the board as 8 bits per row, row F first."""
    out = []
    for bit in range(64):
        if mask >> bit & 1:
            i, j = divmod(bit, 8)
            out.append((5 - i) * SIZE + j)
    return out


def first_solution(blockers: int) -> str | None:
    """Any one solution, as 36 letters (x for a blocker)."""
    grid = ["x" if blockers >> i & 1 else "." for i in range(CELLS)]

    def rec(occupied, used):
        if occupied == FULL:
            return True
        cell = ~occupied & FULL
        cell = (cell & -cell).bit_length() - 1
        for pi, mask in BY_CELL[cell]:
            if used >> pi & 1 or mask & occupied:
                continue
            for i in range(CELLS):
                if mask >> i & 1:
                    grid[i] = PIECES[pi]
            if rec(occupied | mask, used | 1 << pi):
                return True
            for i in range(CELLS):
                if mask >> i & 1:
                    grid[i] = "."
        return False

    return "".join(grid) if rec(blockers, 0) else None


def main():
    rows = [(int(m), int(c)) for m, c in list(csv.reader(open(sys.argv[1])))[1:]]
    rows.sort(key=lambda r: r[1])
    easier = rows[len(rows) // 2:]  # the half with the most ways to solve them
    step = len(easier) / WANTED
    picked = [easier[int(i * step)] for i in range(WANTED)]

    cells, counts = [], []
    for mask, count in picked:
        blockers = 0
        for c in mask_to_cells(mask):
            blockers |= 1 << c
        assert bin(blockers).count("1") == 7, "expected 7 blockers"
        solution = first_solution(blockers)
        assert solution, f"no solution for mask {mask}"
        cells.append(solution)
        counts.append(count)

    json.dump({"cells": cells, "solutions": counts}, open(sys.argv[2], "w"), separators=(",", ":"))
    print(f"{len(cells)} boards, {counts[0]}-{counts[-1]} solutions each")


if __name__ == "__main__":
    main()
