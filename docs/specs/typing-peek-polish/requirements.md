# Requirements: Typing Smoothness & Multi-Edge Peek

- **Tracker / Ticket**: `Unassigned`
- **Status**: Approved
- **Revision**: 2
- **Owner**: wanwanchan
- **PRD references**: —
- **API contract**: [api-contract.md](api-contract.md) — Not required
- **Related ADRs**: none
- **Related diagrams**: none

## Source Material

| Source | Reference | Used for |
|---|---|---|
| Codebase | `src/shared/rowGuide.ts` typing/peek poses @ `6168c5b` | Recommended frame lists (typing=4, peek=4) |
| Codebase | `src/shared/strip.ts` `defaultTiming` @ `6168c5b` | typing fps=10; peek absent → default 6 |
| Codebase | `src/pet/sprite.ts` `drawFrame`, `FALLBACK.peek→sit` @ `6168c5b` | Flip-only draw; peek fallback |
| Codebase | `src/pet/pet.ts` peek dock (`peekX`, `setPeek`, `comeOut`) @ `6168c5b` | Right-edge-only peek |
| Codebase | `src/settings/tabs/Behavior.tsx` Peek mode toggle @ `6168c5b` | No edge picker |
| Codebase | `src/settings/tabs/RowGuide.tsx` tips @ `6168c5b` | Max 8 frames; Gemini struggles with 8:1 |
| Codebase | `src/shared/types.ts` settings + `AnimationDef` @ `6168c5b` | `peekMode`, global `fps` override |
| Conversation | 2026-12-17 typing glitch + peek chill + 4-edge rotate | User goals |

## Purpose

Typing/working animation must look smooth without stutter. Peek mode must feel calm, and the character must dock to any chosen screen edge with the peek pose rotated to match that edge.

## Actors & Scope

### Included
- Recommended typing strip: 8 unique loopable frames; default timing that matches smoothness.
- Gemini-friendly path: compose two 4-frame strips into one `typing` animation.
- Calmer peek pose guide + slower default peek fps.
- Dedicated peek animation mapping (no silent sit fallback when a peek row exists).
- Peek edge setting: `right` | `left` | `top` | `bottom` (default `right`).
- Draw-time quarter-turn rotation so one peek strip works on all four edges.
- Behavior settings UI to choose peek edge.
- Settings persistence / normalize for the new field.

### Excluded
- Regenerating or replacing the user’s existing Gengar (or any) character art.
- SpriteCook / external image generation runs.
- Changing the meaning of the global Settings → FPS override.
- Four separate directional peek sprite sheets.
- Peek accessories / per-frame anchors redesign beyond what rotation requires.
- Non-peek states’ timing/pose changes (except typing).

## Business Rules

### REQ-TYP-001: Smooth typing strip guidance

- `AC-TYP-001`: For both four-legged and biped guides, the recommended typing pose list has **exactly 8** distinct poses (no near-duplicate “both hands down” consecutive twins that dominate the loop).
- `AC-TYP-002`: `defaultTiming("typing")` returns **fps 8** and `loop: true`.
- `AC-TYP-003`: Row guide tip text states typing’s recommended count is **8**, and that two 4-frame strips may be composed when a model cannot emit a clean 8:1 row.

### REQ-TYP-002: Two-strip compose for typing

- `AC-TYP-004`: Given two valid 4-frame strip images intended for the same character/state, the importer can produce **one** `typing` animation with **8** frames in order (strip A then strip B), shared cell size, and typing’s default timing.
- `AC-TYP-005`: If either strip is unusable (zero frames / decode failure), compose fails with a clear user-visible error and does not partially replace the existing typing row.

### REQ-PEEK-001: Calm peek animation guidance

- `AC-PEEK-001`: Peek pose guides (quad + biped) describe near-static edge hiding: tiny head bob and optional slow blink only — no large rise/tilt/ear-perk cycle.
- `AC-PEEK-002`: Recommended peek frame count remains **4**; `defaultTiming("peek")` returns **fps 3** and `loop: true`.
- `AC-PEEK-003`: When a character defines a peek animation (via `states.peek` or an animation named `peek`), the pet plays that animation in peek mode instead of falling back to sit.

### REQ-PEEK-002: Multi-edge peek docking

- `AC-PEEK-004`: Settings expose `peekEdge` with values `right`, `left`, `top`, `bottom`; default is `right`; unknown values normalize to `right`.
- `AC-PEEK-005`: With peek mode on, the character docks to the selected edge with roughly the same ~40% visibility behavior currently used on the right edge (analogue offsets per edge). Dock motion and clamping are **2D**: left/right edges primarily change `x`; top/bottom edges primarily change `y` (today’s code is x-only — that must be generalized).
- `AC-PEEK-006`: Peek art is authored as “peeking inward from the **bottom** of the frame” (head toward the top of the cell). At draw time the app applies 0/90/180/270° rotation so the head faces into the desktop. For odd quarter-turns on non-square cells, destination width/height are **swapped** and pixel smoothing stays off.
- `AC-PEEK-007`: Changing `peekEdge` while peek mode is on re-docks without leaving peek mode; leaving peek mode still returns toward the saved free position.
- `AC-PEEK-008`: Come-out-for-reminder then tuck-back still works for every edge (2D glide toward the visible interior, then back to the dock).
- `AC-PEEK-009`: While peek mode is active and the active peek rotation is non-zero, worn accessories are **not drawn** (anchors are upright bottom-baseline; rotating without redesign would misplace them). Bottom edge (`rotate = 0`) may still show accessories.

## State Matrix & Failure Cases

| State / Condition | Trigger | Observable behavior |
|---|---|---|
| Peek off | — | Free roam / saved position; no edge dock |
| Peek on, edge=right | Toggle / settings | Dock right (x); rotation for right; accessories hidden if rotate≠0 |
| Peek on, edge=left | Select edge | Dock left (x); matching rotation; accessories hidden |
| Peek on, edge=top/bottom | Select edge | Dock via **y**; matching rotation; accessories hidden when rotate≠0 |
| Peek on + reminder | Alert while peeking | 2D come out, then tuck to current edge |
| Typing strip import 8-frame | Import one row | `typing` has 8 frames @ fps 8 |
| Typing compose 2×4 | Compose A+B | Single `typing` 8 frames |
| Compose failure | Bad strip | Error shown; previous typing unchanged |
| No peek anim | Peek mode | Existing fallback to sit (documented); chill guide still applies to new art |

## Scenarios

### SC-001: Smooth typing after guide refresh
**Given** a user copies the typing row prompt  
**When** they generate with the recommended frame count  
**Then** the prompt asks for 8 distinct typing poses and default timing is 8 fps loop

### SC-002: Gemini-friendly 2×4 compose
**Given** two 4-frame typing PNGs for the same character  
**When** the user runs “compose into typing”  
**Then** one typing animation with 8 frames replaces/sets typing without creating two separate anim rows

### SC-003: Calm peek on right (compat)
**Given** peek mode on and `peekEdge=right`  
**When** peek holds  
**Then** character tucks on the right as today, playing peek (or sit fallback) at calm timing when using updated defaults

### SC-004: Peek from top
**Given** peek mode on and `peekEdge=top`  
**When** peek holds  
**Then** character docks to the top edge and the peek sprite is rotated so it appears to peek down into the desktop

### SC-005: Edge change while peeking
**Given** peek mode on at right  
**When** user selects left  
**Then** character re-docks to the left without disabling peek mode

## Blocking Open Questions

None.

### Resolved (2026-12-17)

| ID | Resolution |
|---|---|
| `Q-001` | Seams accepted: `peekLayout`, `drawFrame` rotate, `rowGuide`/`defaultTiming`, `composeTypingStrips`. |
| `Q-002` | 2×4 compose **in v1**. |
| `Q-003` | Peek-from-bottom authorship + draw-time rotate accepted. |
| `Q-004` | Approve local suite only (no issue-tracker publish this round). |

### Opus 4.8 review nits folded into rev 2

2D glide/clamp (`AC-PEEK-005`/`008`), accessories suppress on non-zero peek rotate (`AC-PEEK-009`), odd-turn dest w/h swap locked (`AC-PEEK-006`).

## Requirement Coverage

| Requirement | Acceptance criteria | Source |
|---|---|---|
| `REQ-TYP-001` | `AC-TYP-001`–`003` | rowGuide + strip timing + RowGuide tip |
| `REQ-TYP-002` | `AC-TYP-004`–`005` | imageio/strip compose path |
| `REQ-PEEK-001` | `AC-PEEK-001`–`003` | rowGuide + sprite resolve |
| `REQ-PEEK-002` | `AC-PEEK-004`–`009` | settings + pet dock + drawFrame + accessories |

## Approval

- [x] Scope and exclusions are explicit.
- [x] Success, failure, authorization, and state transitions are measurable.
- [x] Every requirement and acceptance criterion has stable IDs and source coverage.
- [x] API contract applicability is explicit.
- [x] Blocking Open Questions is `None`.
- **Approved by**: User (chat 2026-12-17)
- **Approved at**: 2026-12-17
