# Design: Typing Smoothness & Multi-Edge Peek

- **Tracker / Ticket**: `Unassigned`
- **Requirements**: [requirements.md](requirements.md)
- **API contract**: [api-contract.md](api-contract.md)
- **Requirements revision**: 2
- **Contract revision**: 1
- **Requirements status**: Approved
- **Contract status**: Approved
- **Status**: Approved
- **Design revision**: 2

## Architecture References & Decision Scan

| Topic | Existing authority | Decision location | Action |
|---|---|---|---|
| Public contract | api-contract Not required | spec | none |
| Settings shape | `src/shared/types.ts` | design | extend with `peekEdge` |
| Sprite draw | `src/pet/sprite.ts` `drawFrame` | design | add quarter-turn rotate; odd turns swap dest w/h |
| Peek dock | `src/pet/pet.ts` right-only, x-only glide | design | pure `peekLayout` + **2D** glide/clamp |
| Accessories | `src/pet/accessories.ts` upright anchors | design | suppress when peek `rotate ≠ 0` |
| Strip pack | `src/shared/strip.ts` / `imageio.ts` | design | concat helper → `mergeStrip` |
| Pose prompts | `src/shared/rowGuide.ts` | design | rewrite typing/peek lists + timing |
| Durable ADR | — | — | none |

## Visual Architecture Check & Feature-Local Views

```mermaid
sequenceDiagram
  participant S as Settings UI
  participant Store as Settings store
  participant Pet as pet.ts
  participant Spr as sprite.drawFrame
  S->>Store: peekMode + peekEdge
  Store-->>Pet: settings push
  Pet->>Pet: peekLayout(edge, W,H,cw,ch)
  Pet->>Spr: frame + flip + rotate
  Note over Pet: accessories skipped if rotate != 0
  Spr-->>Pet: canvas pixels
```

```mermaid
stateDiagram-v2
  [*] --> Free: peekMode off
  Free --> Docked: peekMode on
  Docked --> Docked: peekEdge changed
  Docked --> ComeOut: reminder
  ComeOut --> Docked: tuck back
  Docked --> Free: peekMode off
```

## Proposed Design

### Components / Modules

- **`rowGuide` + `defaultTiming`**: Typing → 8 unique poses (quad + biped); peek → calm 4 poses; `defaultTiming` typing=8, peek=3; RowGuide tip line for typing/2×4.
- **`composeTypingStrips(a, b)` (strip/imageio)**: Split each strip to 4 frames, validate counts/decode **before** calling `mergeStrip`, concatenate, one `StripAnim` for typing. Fail closed on bad input (blank/`splitStrip` full-cell false positive must be rejected).
- **`peekLayout(edge, W, H, cw, ch)`**: Pure function returning `{ x, y, facing, rotate }` where `rotate` ∈ `{0,1,2,3}` quarter-turns CW. Right edge preserves today’s ~40% tuck semantics on **x**; top/bottom use **y**.
- **2D glide / clamp**: Generalize `lunge`/`glide`/`clampPos`/`comeOut` from x-only to `{x,y}` targets driven by `peekLayout` and an interior “come out” point opposite the docked edge.
- **`drawFrame(..., flip, rotate)`**: Optional horizontal flip, then `rotate * 90°` CW about canvas center. **Locked:** for odd quarter-turns, **swap destination width/height**; keep `imageSmoothingEnabled = false` for pixel art. Head-direction locked by fixture test (“head points into desktop”).
- **Accessories**: If peek mode active and `rotate ≠ 0`, skip `drawAccessories` (no anchor redesign in this feature).
- **`types` / settings normalize**: `peekEdge: PeekEdge` default `"right"`; unknown → `"right"`. Settings-diff must re-dock when `peekEdge` changes while peeking (`AC-PEEK-007`).
- **`Behavior.tsx`**: Edge select next to Peek toggle.
- **`pet.ts`**: Wire layout, 2D motion, rotate into draw, accessory suppress, comeOut per edge.

### Peek art convention

Author peek frames as **peeking up from the bottom** of the cell (head near top of frame, body lower / partially out). Mapping (CW quarter-turns; pin exact values with head-pixel fixture):

| Edge | rotate (quarter-turns CW) | Notes |
|---|---|---|
| bottom | 0 | Asset native; accessories allowed |
| right | 3 | Head into desktop; accessories hidden |
| top | 2 | Upside-down body OK for head-peek; accessories hidden |
| left | 1 | Mirror of right; accessories hidden |

### Contract Implementation Map

| Operation | Client / Handler module | Error & retry mapping |
|---|---|---|
| N/A (Not required) | — | — |

### Test seams (approved)

1. **`peekLayout`** — pure geometry; vitest table per edge (x and y).
2. **`drawFrame` rotate** — canvas fixture; lock CW table + odd-turn swap.
3. **`defaultTiming` / `posesFor` lengths** — extend `rowGuide.test.ts` / strip timing test.
4. **`composeTypingStrips`** — success 4+4→8; fail-closed before merge.

Prefer these over driving the full `pet.ts` rAF loop. Build rotate fixture early (before pet wiring) to lock head-direction.

### Implementation order (least thrash)

`T-001` + `T-003` → `T-005` → rotate fixture / `T-007` core → `T-006` (2D) → finish `T-007` wire + accessories → `T-008` → `T-002` → `T-004` (test-only).

## Requirement Traceability & Acceptance Verification Map

| Requirement / AC | Design component | Verification method |
|---|---|---|
| `AC-TYP-001`–`003` | rowGuide, defaultTiming, RowGuide tip | `tests/rowGuide.test.ts` + timing assert |
| `AC-TYP-004`–`005` | composeTypingStrips + mergeStrip | new strip/imageio unit tests |
| `AC-PEEK-001`–`002` | rowGuide + defaultTiming | rowGuide/strip tests |
| `AC-PEEK-003` | resolveAnim (already correct) | `tests/sprite.test.ts` only |
| `AC-PEEK-004` | types normalize | settings normalize unit |
| `AC-PEEK-005`, `007` | peekLayout + 2D clamp/settings-diff | peekLayout table + edge-change unit |
| `AC-PEEK-006` | drawFrame rotate + swap | sprite rotate fixture |
| `AC-PEEK-008` | 2D comeOut helpers | helper unit tests |
| `AC-PEEK-009` | pet draw path skips accessories | unit/branch test on rotate≠0 |

## Risks, Tradeoffs & Blocking Design Questions

None.

| Tradeoff | Mitigation |
|---|---|
| Top-edge 180° looks odd for full-body | Accept for head-peek; document in RowGuide |
| Gemini 8:1 failures | 2×4 compose path |
| Accessories hidden on rotated peek | Spec excludes anchor redesign |

## Approval

- [x] Requirements and applicable API contract are Approved and revision-pinned above.
- [x] Architecture Decision Scan and Visual Architecture Check are complete.
- [x] Required ADRs and durable diagrams exist and match (none required).
- [x] Every requirement maps to a design component and every AC has a verification method.
- [x] Blocking Design Questions is `None`, and no observable behavior exists only in design.
- **Approved by**: User + Opus 4.8 MUST-FIX fold-in (chat 2026-12-17)
- **Approved at**: 2026-12-17
