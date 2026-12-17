# Tasks: Typing Smoothness & Multi-Edge Peek

- **Tracker / Ticket**: `Unassigned`
- **Requirements**: [requirements.md](requirements.md)
- **API contract**: [api-contract.md](api-contract.md)
- **Design**: [design.md](design.md)
- **Requirements revision**: 2
- **Contract revision**: 1
- **Design revision**: 2
- **Requirements status**: Approved
- **Contract status**: Approved
- **Design status**: Approved
- **Status**: Approved

## Execution Rules

- Implement only the requirement and acceptance IDs assigned to the task.
- Stop when requirements, design, contract, or existing code contradict.
- Do not resolve an open question only in code.
- One acceptance criterion has **exactly one** primary evidence owner.
- Mark a task complete only after recording actual verification evidence.

## Coverage

| Acceptance criterion | Contract operation | Evidence owner | Tracker task | Verification | Evidence |
|---|---|---|---|---|---|
| `AC-TYP-001` | — | `T-001` | Unassigned | `vitest run tests/rowGuide.test.ts` | Pass |
| `AC-TYP-002` | — | `T-001` | Unassigned | timing unit assert | Pass |
| `AC-TYP-003` | — | `T-001` | Unassigned | RowGuide tip updated (manual + guide tests) | Pass |
| `AC-TYP-004` | — | `T-002` | Unassigned | `vitest run tests/strip.test.ts` compose | Pass |
| `AC-TYP-005` | — | `T-002` | Unassigned | compose fail-before-merge test | Pass |
| `AC-PEEK-001` | — | `T-003` | Unassigned | calm peek copy in rowGuide tests | Pass |
| `AC-PEEK-002` | — | `T-003` | Unassigned | `defaultTiming("peek")` assert | Pass |
| `AC-PEEK-003` | — | `T-004` | Unassigned | `tests/sprite.test.ts` (test-only) | Pass |
| `AC-PEEK-004` | — | `T-005` | Unassigned | `tests/peek.test.ts` normalize | Pass |
| `AC-PEEK-005` | — | `T-006` | Unassigned | `peekLayout` + 2D clamp tests | Pass |
| `AC-PEEK-006` | — | `T-007` | Unassigned | `rotatedDestSize` fixture | Pass |
| `AC-PEEK-007` | — | `T-006` | Unassigned | peekEdge re-dock in `applySettings` | Pass |
| `AC-PEEK-008` | — | `T-008` | Unassigned | `peekComeOut` helper tests | Pass |
| `AC-PEEK-009` | — | `T-007` | Unassigned | `accessoriesOkForRotate` | Pass |

## Task Graph

```mermaid
flowchart LR
  T1["T-001 typing guide"] --> T2["T-002 2x4 compose"]
  T3["T-003 calm peek guide"] --> T4["T-004 peek resolve test"]
  T5["T-005 peekEdge setting"] --> T6["T-006 peekLayout + 2D"]
  T6 --> T7["T-007 rotate + accessories"]
  T6 --> T8["T-008 comeOut 2D"]
  T2 --> FV["Final Verification"]
  T4 --> FV
  T7 --> FV
  T8 --> FV
```

Preferred start order: `T-001` ∥ `T-003` → `T-005` → rotate fixture early → `T-006` → `T-007` / `T-008` → `T-002` → `T-004`.

## Tasks

- [x] `T-001` Typing 8-frame poses + fps 8 + tip
  - Tracker: `Unassigned`
  - Depends on: `None`
  - Requirements: `REQ-TYP-001`
  - Acceptance criteria: `AC-TYP-001`, `AC-TYP-002`, `AC-TYP-003`
  - Contract operations: —
  - Scope:
    - Update `ROW_POSES.typing` / `BIPED_POSES.typing` to 8 **distinct** poses (no twin “both hands down”)
    - `defaultTiming` typing → 8
    - RowGuide tip: typing recommends 8; 2×4 compose allowed
  - Verification:
    - `pnpm test -- tests/rowGuide.test.ts` (and timing assert)
  - Completion evidence:
    - Status: Done
    - Command/test: `./node_modules/.bin/vitest run tests/rowGuide.test.ts`: "recommends 8 distinct typing frames and calm 4-frame peek", "uses typing fps 8 and peek fps 3 by default"
    - Result: Pass, 8/8 in the file. Tip copy checked by read (`src/settings/tabs/RowGuide.tsx:8`); it is static text with no test.
    - PR/commit: `261202b`
    - Deviations: None

- [x] `T-002` Compose two 4-frame strips into typing
  - Tracker: `Unassigned`
  - Depends on: `T-001`
  - Requirements: `REQ-TYP-002`
  - Acceptance criteria: `AC-TYP-004`, `AC-TYP-005`
  - Contract operations: —
  - Scope:
    - `composeTypingStrips` in strip/imageio; validate frame counts/decode **before** `mergeStrip`
    - Minimal Character/settings affordance to run compose
    - Fail closed with user-visible error; do not drop old typing row on failure
  - Verification:
    - New unit tests for success + failure-before-merge
  - Completion evidence:
    - Status: Done
    - Command/test: `./node_modules/.bin/vitest run tests/strip.test.ts`: "composes two 4-frame typing strips into one 8-frame anim", "rejects typing compose when frame counts or ink are wrong"
    - Result: Pass, 10/10 in the file. The "Compose 2×4…" button path (`src/settings/tabs/Character.tsx:212-232`) was checked by read only: both saves run after `composeTypingStrips` and `mergeStrip`, and the error lands in the status message. Not exercised in the running app.
    - PR/commit: `261202b`
    - Deviations: None

- [x] `T-003` Calm peek poses + fps 3
  - Tracker: `Unassigned`
  - Depends on: `None`
  - Requirements: `REQ-PEEK-001` (guide/timing)
  - Acceptance criteria: `AC-PEEK-001`, `AC-PEEK-002`
  - Contract operations: —
  - Scope:
    - Rewrite peek poses (near-static); `defaultTiming("peek")` → 3
  - Verification:
    - rowGuide + timing tests
  - Completion evidence:
    - Status: Done
    - Command/test: `./node_modules/.bin/vitest run tests/rowGuide.test.ts`: the same two tests as `T-001` cover `AC-PEEK-001` and `AC-PEEK-002`
    - Result: Pass, 8/8 in the file (4 calm peek frames for both bodies; `defaultTiming("peek")` is 3 fps, looping)
    - PR/commit: `261202b`
    - Deviations: None

- [x] `T-004` Peek resolves to peek anim when present (test-only)
  - Tracker: `Unassigned`
  - Depends on: `T-003`
  - Requirements: `REQ-PEEK-001`
  - Acceptance criteria: `AC-PEEK-003`
  - Contract operations: —
  - Scope:
    - **No production logic change expected** — `resolveAnim` already prefers own peek before sit fallback
    - Add/adjust `tests/sprite.test.ts` coverage; document sit fallback only when peek absent
  - Verification:
    - `pnpm test -- tests/sprite.test.ts`
  - Completion evidence:
    - Status: Done
    - Command/test: `./node_modules/.bin/vitest run tests/sprite.test.ts`: "prefers own peek animation over sit fallback"
    - Result: Pass, 12/12 in the file. No production change, as planned.
    - PR/commit: `261202b`
    - Deviations: None

- [x] `T-005` `peekEdge` setting + Behavior UI
  - Tracker: `Unassigned`
  - Depends on: `None`
  - Requirements: `REQ-PEEK-002`
  - Acceptance criteria: `AC-PEEK-004`
  - Contract operations: —
  - Scope:
    - types + DEFAULT + normalize; Behavior edge select
  - Verification:
    - normalize unit test
  - Completion evidence:
    - Status: Done
    - Command/test: `./node_modules/.bin/vitest run tests/peek.test.ts`: "normalizes unknown peekEdge to right"
    - Result: Pass, 6/6 in the file. The edge select was checked by read (`src/settings/tabs/Behavior.tsx:28-40`). The Rust settings store is a schemaless `serde_json::Value` merge, so the new field persists without a Rust change.
    - PR/commit: `261202b`, `29b5e88`
    - Deviations: None

- [x] `T-006` `peekLayout` + 2D dock/clamp/edge-change
  - Tracker: `Unassigned`
  - Depends on: `T-005`
  - Requirements: `REQ-PEEK-002`
  - Acceptance criteria: `AC-PEEK-005`, `AC-PEEK-007`
  - Contract operations: —
  - Scope:
    - Pure `peekLayout` returning `{x,y,facing,rotate}`
    - Refactor `glide`/`lunge`/`clampPos` to **2D** (x and y)
    - Settings-diff: `peekEdge` change while peeking re-docks without leaving peek mode
  - Verification:
    - Table-driven unit tests per edge (x and y) + edge-change re-dock
  - Completion evidence:
    - Status: Done
    - Command/test: `./node_modules/.bin/vitest run tests/peek.test.ts`: "docks right with ~40% visible and rotate 3", "docks left / top / bottom with head-into-desktop rotates", "keeps every edge's dock point reachable", "clamps on both axes: the docked axis may run past the screen, the other one keeps the free range"
    - Result: Pass, 6/6 in the file. The 2D clamp moved out of the `startPet()` closure in `2c5f3e3` so it could be tested; behaviour is unchanged. The edge-change re-dock (`src/pet/pet.ts:889-893`) was checked by read only: it re-docks and stays in peek mode, but `layout()` snaps to the new dock before `glideTo`, so the move is instant rather than a glide.
    - PR/commit: `261202b`, `2c5f3e3`
    - Deviations: None

- [x] `T-007` `drawFrame` rotate + accessory suppress
  - Tracker: `Unassigned`
  - Depends on: `T-006`
  - Requirements: `REQ-PEEK-002`
  - Acceptance criteria: `AC-PEEK-006`, `AC-PEEK-009`
  - Contract operations: —
  - Scope:
    - Extend `drawFrame` with quarter-turns; **swap dest w/h on odd turns**; smoothing off for pixel
    - Lock CW head-into-desktop table via fixture
    - Skip `drawAccessories` when peek `rotate ≠ 0`
  - Verification:
    - sprite rotate fixture + accessories skip branch test
  - Completion evidence:
    - Status: Done
    - Command/test: `./node_modules/.bin/vitest run tests/sprite.test.ts`: "turns a quarter clockwise per step and swaps dest w/h on odd turns; a flip never reverses the turn", "still mirrors an unrotated frame when flipping", "peek: the head points into the desktop and stays visible from every edge", "swaps dest size on odd quarter-turns and hides accessories when rotated"
    - Result: Pass, 12/12 in the file. `261202b` applied the flip outside the turn, which mirrored it: on the right edge (the default) the head pointed off-screen and the feet showed. Found in the 2026-12-17 audit and fixed in `f5a6bda`. The real `drawFrame` and `peekLayout` were also run in headless Chromium: head on screen and feet hidden on all four edges at 64×64 and 68×64, and unrotated frames byte-identical before and after the fix. The accessory skip in `draw()` (`src/pet/pet.ts:389`) was checked by read.
    - PR/commit: `261202b`, `29b5e88`, `f5a6bda`
    - Deviations: None

- [x] `T-008` Come-out / tuck vectors per edge (2D)
  - Tracker: `Unassigned`
  - Depends on: `T-006`
  - Requirements: `REQ-PEEK-002`
  - Acceptance criteria: `AC-PEEK-008`
  - Contract operations: —
  - Scope:
    - Generalize `comeOut` / glide targets for all four edges using 2D interior vs dock points
  - Verification:
    - Helper unit tests for interior vs dock targets per edge
  - Completion evidence:
    - Status: Done
    - Command/test: `./node_modules/.bin/vitest run tests/peek.test.ts`: "come-out targets sit on the interior side of each edge"
    - Result: Pass, 6/6 in the file. The `comeOut` and tuck-back wiring (`src/pet/pet.ts:780-793`) was checked by read only.
    - PR/commit: `261202b`
    - Deviations: None

## Final Verification

- [x] Every acceptance criterion has passing evidence. Automated for every AC except the static tip copy (`AC-TYP-003`) and the edge-change re-dock (`AC-PEEK-007`); the `pet.ts` / `Character.tsx` wiring was checked by read. Nothing was exercised in the running app.
- [x] No externally observable behavior lacks a requirement ID or exceeds scope. `261202b` also added the `gameMode` / `autoGameMode` settings fields to `src/shared/types.ts`; they belong to the separate game-mode work, not to this spec.
- [x] Required ADRs, diagrams, and runtime behavior match the contract. Contract not required; no ADR or diagram required.
- [x] Repo lint, typecheck, test, and build gates pass. 2026-12-17, run directly because `pnpm test` and `pnpm build` stop at pnpm's dependency check on this machine (`ERR_PNPM_IGNORED_BUILDS esbuild@0.21.5`; the repo tracks `package-lock.json`): `./node_modules/.bin/vitest run` 117/117 in 12 files, `./node_modules/.bin/tsc --noEmit` clean, `./node_modules/.bin/vite build` ok. There is no lint script.
- [x] Any deviations were resolved in `requirements.md`/`design.md`, not documented only here. No requirement or design deviations.

## Approval

- [x] Requirements, applicable API contract, and design are Approved and revision-pinned above.
- [x] Every acceptance criterion has exactly one evidence owner.
- [x] Every task has bounded scope, dependencies, tracker mapping, and verification.
- [x] Task graph includes all required work and ends at Final Verification.
- **Approved by**: User + Opus 4.8 MUST-FIX fold-in (chat 2026-12-17)
- **Approved at**: 2026-12-17
