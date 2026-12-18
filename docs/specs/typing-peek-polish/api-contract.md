# API Contract: Typing Smoothness & Multi-Edge Peek

- **Requirements**: [requirements.md](requirements.md)
- **Requirements revision**: 2
- **Requirements status**: Approved
- **Contract revision**: 1
- **Applicability**: Not required
- **Status**: Approved
- **Generated contract**: Not generated

## Applicability Rationale

No new HTTP/IPC wire surface. Peek edge and animation timing persist through the existing settings blob already synced between Settings and the pet webview. Strip compose stays in the renderer (canvas/`imageio`) like today’s row import.

## Consumed Upstream Operations

| Operation | Role | Requirements |
|---|---|---|
| Existing settings get/set (Tauri settings store) | Persist `peekEdge` beside `peekMode` | `REQ-PEEK-002` |
| Existing character sheet import / `mergeStrip` | Host for 2×4 → one typing anim | `REQ-TYP-002` |

## Client & Wire Rules

- Treat `peekEdge` as a closed enum string; unknown → `right`.
- Do not invent a new Tauri command for compose or rotation.

## Blocking Contract Questions

None.

## Approval

- [x] Requirements are Approved and revision-pinned above.
- [x] Applicability is classified as transport change or `Not required`.
- [x] No business behavior exists only in this file.
- [x] Blocking Contract Questions is `None`.
- **Approved by**: User (chat 2026-12-17)
- **Approved at**: 2026-12-17
