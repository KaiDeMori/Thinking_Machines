# Stance vs catalogue — requirements for the split

The soundscape content splits into two self-contained files with deliberately different depth, replacing the "realm is the single curated source read by both sides" design. This file lists the high-level requirements for the new approach; it is the hand-over to the implementing session.

## The decision

The split that matters is stance vs catalogue, not reader vs reader:

- **The stance** — how Otis suggests: audio + environment as one unit, hand it over (the person presses play), the person's own taste outranks the repertoire. Plus a compact repertoire sketch: the families and a handful of named anchors, enough to be conversationally concrete.
- **The catalogue** — the deep, link-bearing repertoire: web-radio stations with descriptions, pure-soundscape sites, classical anchors, noise. Scannable entries, links inline.

The two do not mirror each other: the realm *names* what the catalogue *details*. Adding to the catalogue must not require touching the realm.

## The two files

- `otis/realms/soundscape.realm.md` — the stance, in Otis's first-person voice, plus the compact sketch. Remains an ordinary base realm: same frontmatter shape, picked up by the existing flat glob, returned by `read_realm`. No mechanic changes on this side.
- `otis/soundscapes/repertoire.md` — the catalogue, written neutral-warm (descriptive entry lines, no first-person Otis). New folder under `otis/`; it must not match the realm glob (it does not, since only `*.realm.md` directly in `otis/realms/` is gathered).

## Requirements

1. The soundscape side-call (`request_soundscape` in `src/thinking_visuals/thinking_visual_content.ts`) attaches the body of `otis/soundscapes/repertoire.md` as its repertoire context instead of the soundscape realm body. The realm body is no longer attached to the side-call.
2. The realm side is untouched mechanically: `otis/realms/soundscape.realm.md` stays in the base registry and continues to be reached through `read_realm` only.
3. The catalogue file is loaded the same way other prompt prose is (build-time import), consistent with how the project loads `otis/` prose today. No runtime fetching, no cache — the side-call reads it fresh per call, as before.
4. Both files may be stubs at implementation time; authoring the real prose is a separate task and must not block the seam change. The side-call must degrade exactly as today (static fallback line) if the catalogue is missing or empty.
5. No new configuration, storage, or user-facing surface. This is a content-plumbing change only.

## Documentation updates (same session as the seam change)

The old "single curated source" design is encoded in three places; update them to the split:

- `planning/soundscapes/Soundscapes.md` — the "realm — the single curated source" section and the "Where it lives" list.
- `planning/otis/realms/realms.md` — the soundscape entry under "The base realms" (it currently states the side-call attaches the realm body).
- `otis/realms/README.md` — the status paragraph mentioning the soundscape realm as the curated repertoire.

## Out of scope

- Authoring the actual stance and catalogue prose (this session's separate, ongoing task).
- Any composition mechanic that concatenates files for `read_realm` — considered and rejected; the two-file split dissolves the drift problem it would solve.
- Dynamic authoring of the side-call context by main-Otis — rejected: the side-call is parallel and best-effort, and must not couple to the main turn.
