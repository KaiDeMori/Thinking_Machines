# Soundscapes — suggested, never played (M5, not built)

The read side of the soundscape loop. The app produces no sound of its own — ambient audio distracts and annoys, the opposite of the calm texture. "Soundscape" here means a listening suggestion the user acts on themselves.

A soundscape is one unit: the **audio** (a concrete piece, or the kind of noise the person likes) and the **environment** (where and how they listen — headphones at home, a café, vinyl on the shelf). The two are inseparable, so a suggestion always names both. (Otis-facing prose may gloss this as "set & setting"; the technical term throughout is audio + environment.)

The read side is delivered as the **soundscape visual** (a thinking-time visual); the write side is the **soundscape topic** (a session-start intent, its button "How about music?"). Same system, two surfaces.

## Otis suggests; the user presses play

Rather than play anything, Otis suggests external listening the user controls — Spotify, YouTube, a web-radio tab, a record on the shelf. Otis names something concrete and hands it over; starting it is the user's move. This sidesteps audio, licensing, and autoplay, and keeps the calm.

Suggestions draw on two sources that compound over time: the soundscape realm — a single, always-available realm that holds the curated repertoire and how-tos (web-radio stations, concrete recordings, ambient and "pure" soundscapes, discovery pointers), authored from `misc/soundscape_ideas.md` — and the notebook (as Otis learns the person's taste, the suggestions become personal). The realm is the one curated source, read two ways: main-Otis through `read_realm` during the conversation; the side-call below by attaching its body. Taste is gathered conversationally, over time, never through an intake form.

## The mechanism — a thinking-time side-call

The suggestion surfaces through the soundscape visual during the wait. Because the main turn is already in flight by then, the suggestion is necessarily a separate, parallel call — a thinking-time side-call through the one thin side-call method, with its own thin prompt and its own model, never the main turn's layers. Its shape:

- Read-only over the notebook: it reads taste to personalise; it never writes.
- Conversation-aware: it sees the current conversation, so the suggestion can fit the mood.
- No online tools: it draws on the soundscape realm's body — the same curated source main-Otis reaches through `read_realm` — attached to the call as context, plus the notebook, never a live web search. This keeps it cheap and lets it stay on Haiku; online tools would force the Sonnet/Opus tier. The side-call does not pull the realm (a side-call runs one request with no tool loop): it reads the realm body straight from the registry and attaches it.
- Best-effort, never blocks: on slowness or failure it falls back to a static curated line; the main turn and its reveal proceed untouched (enriches, never rescues).
- Links open in a new tab (`target="_blank"` + `rel="noopener noreferrer"`), handled at the markdown-render layer.

## The read/write loop, without a cache

The write side is the soundscape topic (Otis learns the listener and writes a Listening page). The read side is this side-call (reads that page, spends what is known, degrades to a curated default when nothing is). The refresh is the human: a station or piece the person mentions is remembered because they react in a later main turn and main-Otis notes it. Good finds accrete through the person and the notebook, never through the side-call — so the side-call reads the soundscape realm body and the notebook fresh every time, with no cache to invalidate. The notebook is the single bridge; there is no soundscape-specific storage to build.
