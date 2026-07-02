# New-user onboarding

**Per-user, not per-install.** Onboarding runs **each time a new user is created**. It **opens with the language choice** — a deliberately bare page (just the language buttons), since it must come before any localised text. **A new user does not depend on a name:** choosing a language **creates the user's record up front, without one**, and sets the language on it, so every later step renders in the chosen language. **Theme comes next, then the name** — the order is **language → theme → name**. The name is the last thing the record was missing, so saving it **promotes** the record to the chosen user; until then an in-progress (or abandoned) flow never disturbs whoever is currently chosen (the record is held by a per-tab pointer, not made current — see [internationalisation.md](internationalisation.md)). The rest of onboarding follows (see [application_pages_and_navigation.md](application_pages_and_navigation.md)). Onboarding is **strictly separate** from technical setup (API keys/endpoints), which is per-install and lives on the technical config page — see [model_providers.md](model_providers.md).

Onboarding is the user's first taste of the app's spirit, so we make the first taste **itself a small act of thinking**, not a form to fill in (see [philosophy.md](philosophy.md)).

## The three beats  [leaning]

1. **Welcome & explain the idea — one page.**  [decided] The empty-seat welcome ("All the time in the world.") carries the short what-this-is body; sitting down leads straight into meeting Otis. Shown **once per new user** and **re-readable later via a link on the config page** (see [application_pages_and_navigation.md](application_pages_and_navigation.md)). **V1: static content.** The earlier separate, multi-paragraph "What this is" page is retired: it double-covered what the welcome already said and what Otis now says in person at the meeting — one canonical short text, so the copies cannot drift.
2. **Meet Otis & seed the notebook** — a short conversation (below).
3. **Create the first `user_situation`** — a standalone mood-select flow (below). At least one is required before a Topic can start.

## Beat 2 — meet Otis, seed the notebook  [leaning]

This beat is the **bootstrap of the notebook's home page** `Who I'm thinking with` (the model of the user — see [data_and_storage.md](data_and_storage.md), [otis_notebook.md](otis_notebook.md)). The home page has to start *somewhere*, and this is where.

- **Otis introduces itself first** — anything else would be impolite. The white-beard sage gives Otis a face for the greeting (asset: `assets/visual_representations/soki/`); its **pose set can quietly track what Otis is doing** — open arms to welcome, a hand to its chest while it introduces itself, a chin-stroke while thinking — the same show-don't-tell spirit as the ambient cue in [thinking_time.md](thinking_time.md).
- **The welcome is an empty seat.** The opening frame shows Otis seated barefoot in an open, unhurried landscape, gesturing to the **empty rock beside him** — come, sit. Seating the user **side-by-side, not across** is the visual form of the co-thinker stance (see [what_is_Otis.md](what_is_Otis.md)). **Sitting down is the user's first move:** even though onboarding is the one place Otis speaks first, the *user* still initiates by choosing to take the seat — the "ready to begin" threshold made concrete (see [philosophy.md](philosophy.md)). The same scene doubles as the calm waiting/presence motif for Away and home (see [thinking_time.md](thinking_time.md)). Welcome copy: **"All the time in the world."** — the page also carries the short what-this-is body (beat 1).
- **The opening is authored, word for word.**  [decided] Otis's first words — a brief, honest self-introduction and the one open question, **"who are you?"** — are fixed interface copy (per language), persisted as Otis's opening turn of the conversation; the model speaks only from the user's first answer onward. First contact is the one moment we control exactly: the self-introduction *is* the example (it shows what kind of answer the question invites, with no invented-backstory risk), and it still goes first — anything else would be impolite — without any "I ask you first because that's fair" ceremony. This retires the earlier per-question **"I'll go first"** pattern: asking-and-answering in installments re-created the interview frame it was meant to break, and rehearsed the Topic rounds instead of meeting the person.
- **One question, and no inquiry beyond it.**  [decided] The meeting points squarely at *who the user is*, held wide open — anything counts as an answer, and the user decides what "who I am" means. If they share, we have already won; if they'd rather not, the "I'm ready to begin" button is the complete, costless no. Otis follows what is freely given and never digs.
- **Live from the user's first answer; the authored opening is the one exception.** The script is a dedicated developer message (`../otis/onboarding/meet_otis.script.md`, composed like an intent — see [prompt_composition.md](prompt_composition.md)): it tells Otis its first words already stand at the top of the conversation and steers the listening from there (the conversation follows the user's language via the ordinary `language_hint`; the authored opening ships per language with the interface strings).
- **Sharing is explicitly optional** — "as much or as little as you like." Trust the user (see [philosophy.md](philosophy.md)).
- **Close: Otis writes, itself.** The thin starter home page is written **as the conversation opens** (so the lifetime ticket rides from the first word), and the wrap has Otis fold its first sense of the person into that page through the ordinary `notebook_*` tools — not seed machinery, the **first accretion** of the page's life. If no write lands, the starter stands: honest, never broken. The earlier separate structured-output seed call is **retired** — one page mechanism end-to-end (see [otis_notebook.md](otis_notebook.md)).
- **The conversation is persisted** — in full, turn by turn, like every conversation with Otis (see [data_and_storage.md](data_and_storage.md)).

### The stop condition dissolves  [leaning]

Because the notebook **grows forever** (see [data_and_storage.md](data_and_storage.md)), onboarding need not *complete* — it only needs to *start*. That removes the pressure to "finish":

- **No progress bar.** A meter is a goal, and a goal is pressure — against the philosophy.
- **The user can stop anytime** — a calm "I'm ready to begin". Whatever Otis has learned becomes the seed; thin is fine (the escape-hatch spirit — see [what_is_Otis.md](what_is_Otis.md)).
- **Otis also offers a natural wrap** once it has a first sense of the person ("I think I've got a lovely first sense of you — shall we begin?").
- **Either party can wrap** — the same dissolution the gating question gets in [thinking_time.md](thinking_time.md). The "ready to begin" click becomes a deliberate threshold into the app, like "Show me".
- Onboarding turns are **banter-light**, so they stay quick — no heavy deferred-reveal gate here.

## Beat 3 — the first `user_situation` (standalone, anytime)  [leaning]

The `user_situation` game mechanic  [decided]: reusable **"scenes"** so Otis knows the user's real-world setting without interrogating them every time. This makes the model's reasoning easier and the user's situation tangible — a low-friction pick instead of a free-text answer.

- **Self-contained, runnable anytime.** This flow runs here at onboarding **and** later whenever a known user adds a scene — so it must **not** depend on the beat-2 conversation (that transcript won't exist the second time). It depends only on the **persisted notebook** (thin at onboarding, richer for a returning user) plus the selected mood. See [data_and_storage.md](data_and_storage.md).
- **Entry = a mood image.** Six pre-made images each capture a *situational feeling* (e.g. quiet room/desk, busy café, outdoors, in transit, bustling/public, late-night winding down). The user clicks one. Each image carries an **authored description** — that text, not the image, is what Otis receives (controllable and cheap; vision later if ever).
- **Image carries the feeling; the conversation pins the facts.** Otis asks a concrete question that incorporates the chosen mood and yields the preset's `{ location, description }`. This matches "location is an attribute, not the identity" — the same desk can be a calm morning or a chaotic evening.
- **One or many emerges; it is not asked up front.** After the first concrete scene, Otis gently checks "is this usually where you think, or do you move around — different places, different vibes?" The "always in my room" user is done with one; the "home + café + train" user loops the mood-select for the next scene. Open-ended, stop anytime; **at least one required.**

## The shared shape  [leaning]

Beats 2 and 3 share one skeleton: **evocative entry point → a concrete question that incorporates it → open-ended conversation, either party can wrap.** The entry differs — the sage asking-and-answering vs. the mood image — but the shape is the same, and it is worth keeping consistent as we add more.

## How presets are used later

At Topic start, the active `user_situation` **defaults to the most-likely preset, shown prominently, changeable in one tap.** Users with a single preset just ignore it. We never re-ask from scratch; Otis may *refine within* a preset if something changed. See the flow in [interaction_loop.md](interaction_loop.md) and soundscape use in [soundscapes.md](soundscapes.md).
