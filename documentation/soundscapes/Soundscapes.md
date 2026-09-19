# Soundscapes

The music intent and its thinking-time listening suggestions. The app makes no sound of its own — Otis suggests, the person presses play.

## What a soundscape is

A soundscape is one unit: the **audio** (a concrete piece, or the kind of noise the person likes) and the **environment** (where and how they listen — headphones at home, a café, vinyl on the shelf). The two are inseparable, so a suggestion always names both. (Otis-facing prose may gloss this as "set & setting"; the technical term throughout is audio + environment.)

## The two sides

**The soundscape intent** (write side) — a fifth static session-start button, "How about music?". The four other intents are goals (learn / interest / mind / discuss), subject-neutral; this one is a subject, an accepted exception. The button reads "How about music?" because music is a special word (a goal, a task, a subject, a feeling at once) and the warmest way in — even though the room behind it is wider than music, opening onto the whole listening space (ambient, nature sound, noise, a room's own quiet). It is the occasion for Otis to get to know the person as a listener — how they listen, what they like, whether they play — and to write that onto a **Listening** notebook page. Doorways, not templates: nothing is pre-filled; Otis reads the listener from how they talk and asks lightly.

**The soundscape visual** (read side) — a thinking-time visual that, during the wait, surfaces one suggestion the person acts on themselves (Spotify, YouTube, a web-radio tab, a record on the shelf). Otis names something concrete and hands it over; starting it is the person's move. This sidesteps audio, licensing, and autoplay, and keeps the calm.

## Stance and catalogue — two sources, not one

The content splits into two self-contained files with deliberately different depth:

- **The stance** — the always-available **soundscape realm** (`otis/realms/soundscape.realm.md`), pure prose in Otis's first-person voice: how Otis suggests (audio + environment as one unit, handed over for the person to start), the person's own taste outranking the repertoire, plus a compact sketch of the families and a handful of named anchors. Main-Otis pulls it through `read_realm` mid-conversation.
- **The catalogue** — the deep, link-bearing repertoire (`otis/soundscapes/repertoire/`, one file per source), written neutral-warm: web-radio stations, pure-soundscape sites, named recordings, noise, with descriptions and links inline. The files are assembled at build into one catalogue text (`src/otis/soundscape_repertoire.ts`), which the read-side side-call attaches as its repertoire context; dropping a well-formed source file into the folder is the whole registration.

The two do not mirror each other: the realm *names* what the catalogue *details*, so adding to the catalogue never touches the realm. The intent prose only elicits taste; it carries neither.

## The read-side mechanism

The suggestion comes from a thinking-time side-call — a separate, parallel call fired during the wait, with its own thin prompt and its own model, never the main turn's layers:

- Read-only over the notebook: it reads taste to personalise, never writes.
- Conversation-aware: it sees the current conversation, so the suggestion fits the mood.
- No online tools: it draws on the assembled catalogue (the `otis/soundscapes/repertoire/` files) plus the notebook, never a live web search — so it stays cheap on Haiku.
- Best-effort, never blocks: on slowness or failure it falls back to a static line; the main turn and its reveal proceed untouched.
- Links open in a new tab, handled at the markdown-render layer.

## The loop, without a cache

The write side learns the listener; the read side spends what is known, degrading to a curated default when nothing is. The refresh is the human: a station or piece the person mentions is remembered because they react in a later main turn and main-Otis notes it. Good finds accrete through the person and the notebook, never through the side-call — so the side-call reads the catalogue and the notebook fresh every time, with no cache to invalidate. The notebook is the single bridge; there is no soundscape-specific storage.

## Terminology

The write side is the **soundscape intent** (a session-start intent, its button "How about music?"); the read side is the **soundscape visual** (a thinking-time visual). A soundscape = audio + environment, one unit.

## Where it lives

- Realm (stance) — `otis/realms/soundscape.realm.md` (pure prose; the registry glob picks it up; reached only through `read_realm`).
- Catalogue (repertoire) — `otis/soundscapes/repertoire/` (one prose file per source, outside the realm glob; assembled at build by `src/otis/soundscape_repertoire.ts`, a flat raw glob, path-sorted and blank-line joined, attached by the read-side side-call).
- Intent — `otis/intents/soundscape.intent.md`, registered in `src/otis/otis_prose_layers.ts`; the button label in `intent_questions` (localisation).
- Read side — `request_soundscape` in `src/thinking_visuals/thinking_visual_content.ts`, composing the catalogue body, the listener's taste, and the conversation over Haiku via `request_side_call`, with `src/thinking_visuals/prompts/soundscape.md`.
- Visual — `src/thinking_visuals/visuals/soundscape.ts`, parked out of the shelf for the tester release (`parked_thinking_visuals` in `thinking_visual_catalog.ts`); the intent stays.
