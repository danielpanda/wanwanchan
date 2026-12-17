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

- [ ] `T-001` Typing 8-frame poses + fps 8 + tip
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
    - Status: Pending
    - Command/test: —
    - Result: —
    - PR/commit: —
    - Deviations: None

- [ ] `T-002` Compose two 4-frame strips into typing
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
    - Status: Pending
    - Command/test: —
    - Result: —
    - PR/commit: —
    - Deviations: None

- [ ] `T-003` Calm peek poses + fps 3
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
    - Status: Pending
    - Command/test: —
    - Result: —
    - PR/commit: —
    - Deviations: None

- [ ] `T-004` Peek resolves to peek anim when present (test-only)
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
    - Status: Pending
    - Command/test: —
    - Result: —
    - PR/commit: —
    - Deviations: None

- [ ] `T-005` `peekEdge` setting + Behavior UI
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
    - Status: Pending
    - Command/test: —
    - Result: —
    - PR/commit: —
    - Deviations: None

- [ ] `T-006` `peekLayout` + 2D dock/clamp/edge-change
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
    - Status: Pending
    - Command/test: —
    - Result: —
    - PR/commit: —
    - Deviations: None

- [ ] `T-007` `drawFrame` rotate + accessory suppress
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
    - Status: Pending
    - Command/test: —
    - Result: —
    - PR/commit: —
    - Deviations: None

- [ ] `T-008` Come-out / tuck vectors per edge (2D)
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
    - Status: Pending
    - Command/test: —
    - Result: —
    - PR/commit: —
    - Deviations: None

## Final Verification

- [ ] Every acceptance criterion has passing evidence.
- [ ] No externally observable behavior lacks a requirement ID or exceeds scope.
- [ ] Required ADRs, diagrams, and runtime behavior match the contract.
- [ ] Repo lint, typecheck, test, and build gates pass.
- [ ] Any deviations were resolved in `requirements.md`/`design.md`, not documented only here.

## Approval

- [x] Requirements, applicable API contract, and design are Approved and revision-pinned above.
- [x] Every acceptance criterion has exactly one evidence owner.
- [x] Every task has bounded scope, dependencies, tracker mapping, and verification.
- [x] Task graph includes all required work and ends at Final Verification.
- **Approved by**: User + Opus 4.8 MUST-FIX fold-in (chat 2026-12-17)
- **Approved at**: 2026-12-17
