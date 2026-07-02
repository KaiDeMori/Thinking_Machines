# Soundscapes — suggested, never played

## No app sound  [decided]

The app produces **no sound of its own.** Ambient audio distracts and gets annoying fast — the opposite of the calm, unstimulated texture we want (see [philosophy.md](philosophy.md)). "Soundscape" here never means playback; it means a **listening suggestion the user acts on themselves.**

## Otis suggests; the user presses play  [decided]

Rather than play anything, Otis **suggests external listening the user controls** — Spotify, YouTube, a record on the shelf, a web-radio tab. Otis only ever names something concrete and hands it over; starting it is the user's move. This sidesteps audio, licensing, and autoplay entirely, and keeps the calm.

Suggestions draw on two sources that compound over time:

- **A curated seed list**  [leaning] — hand-picked defaults and discovery pointers: web-radio stations (e.g. **soma.fm**, whose channels suit thinking — worth compiling with per-channel descriptions so Otis can match one to a taste), concrete recordings ("Beethoven's piano sonatas, ideally the Gould recordings"), and pointers to places like SoundCloud where Otis can go find *"more in that style."* The collecting ground for this list is [soundscape_ideas.md](soundscape_ideas.md).
- **The notebook**  [decided] — as Otis learns the person (what they like, how they listen, whether Spotify works on this machine), those notes accrete in the notebook and make the suggestions *personal*. Early on it offers a curated default; once it knows them, it can say **"go put on that favourite of yours 😉"** — the whole point. This is just the notebook doing what it already does (see [otis_notebook.md](otis_notebook.md)); there is nothing music-specific to build in storage.

Otis gathers what it needs **conversationally, over time** — never an intake form. Things worth knowing: how they listen, what they like, whether they can play Spotify here, whether they know soma.fm.

## Where a suggestion surfaces  [leaning]

The natural home is a **music thinking-visual** — one of the choosable "screensavers" shown during the thinking wait (see [thinking_time.md](thinking_time.md)). It surfaces a suggestion — a curated default, or a personal one once the notebook holds taste notes — that the user can act on while Otis thinks. Decomposed, it is nothing new: **the notebook** (taste) + **the curated seed list** (content) + **one thinking-visual** (the surface). No subsystem.

## The mechanism — a thinking-time side-call  [decided]

The suggestion is **not** part of Otis's main reply. When the user picks the music thinking-visual, the main turn is **already in flight** — so the suggestion is necessarily a **separate, parallel call** made during the thinking wait. It is the first **thinking-time side-call**, a third composition pattern beside the main-turn layers and the engine-backed activity (see [prompt_composition.md](prompt_composition.md)): a small, self-contained call with its **own** thin prompt and model, never the main turn's layers. Because the music content lives only here, the main Otis never wanders onto music mid-topic.

Its shape:

- **Read-only over the notebook.** It *reads* taste to personalise; it never writes. (Taste is *learned* elsewhere — see the loop below.)
- **Topic-aware.** It sees the current conversation, so the suggestion can fit the mood.
- **Its own model.** Set separately from the main turn — a thin bespoke prompt (restating bits of `Otis.md` is fine; the redundancy is welcome), not full Otis.
- **Web tools on.** It may `web_search` for fresh inspiration beyond the curated list.
- **Best-effort, never blocks.** On slowness or failure it falls back to a static curated line; the main turn and its reveal proceed untouched — a realm-like *enriches, never rescues*.
- **Links open in a new tab** (`target="_blank"` + `rel="noopener noreferrer"`), handled at the markdown-render layer.

## The read/write loop — personal without a cache  [decided]

Persistence needs **no music-specific storage** and the side-call needs **no write powers**:

- **Write side — the "How about music?" topic** (see [music_topic.md](music_topic.md)). The deliberate place Otis gets to know the person *as a listener* — how they listen, what they like, whether they play — and writes it to the notebook, normally, on a **Music** subject page.
- **Read side — the side-call.** Reads that page and spends what's known; degrades to a curated default when nothing is.
- **The refresh — the human.** A web-found station that lands is remembered because the user reacts in a later **main** turn ("that one was perfect") and main-Otis notes it. Good finds accrete through the person + the notebook, never through the side-call. So the side-call **looks every time** — no cache, no invalidation.

The notebook is the single bridge; music taste is just another **subject page** (see [otis_notebook.md](otis_notebook.md)).
