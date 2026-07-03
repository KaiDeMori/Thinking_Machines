# Soundscapes — suggested, never played (M5, not built)

The read side of the music loop. The app produces no sound of its own — ambient audio distracts and annoys, the opposite of the calm texture. "Soundscape" here means a listening suggestion the user acts on themselves.

## Otis suggests; the user presses play

Rather than play anything, Otis suggests external listening the user controls — Spotify, YouTube, a web-radio tab, a record on the shelf. Otis names something concrete and hands it over; starting it is the user's move. This sidesteps audio, licensing, and autoplay, and keeps the calm.

Suggestions draw on two sources that compound over time: a curated seed list of hand-picked defaults (web-radio stations, concrete recordings, discovery pointers — collected in `misc/soundscape_ideas.md`), and the notebook (as Otis learns the person's taste, the suggestions become personal). Taste is gathered conversationally, over time, never through an intake form.

## The mechanism — a thinking-time side-call

The suggestion surfaces through a music thinking-visual during the wait. Because the main turn is already in flight by then, the suggestion is necessarily a separate, parallel call — the first thinking-time side-call, with its own thin prompt and its own model, never the main turn's layers. Its shape:

- Read-only over the notebook: it reads taste to personalise; it never writes.
- Topic-aware: it sees the current conversation, so the suggestion can fit the mood.
- Web tools on: it may `web_search` for fresh inspiration beyond the curated list.
- Best-effort, never blocks: on slowness or failure it falls back to a static curated line; the main turn and its reveal proceed untouched (enriches, never rescues).
- Links open in a new tab (`target="_blank"` + `rel="noopener noreferrer"`), handled at the markdown-render layer.

## The read/write loop, without a cache

The write side is the music topic (Otis learns the listener and writes a Music page). The read side is this side-call (reads that page, spends what is known, degrades to a curated default when nothing is). The refresh is the human: a web-found station that lands is remembered because the user reacts in a later main turn and main-Otis notes it. Good finds accrete through the person and the notebook, never through the side-call — so the side-call looks every time, with no cache to invalidate. The notebook is the single bridge; there is no music-specific storage to build.
