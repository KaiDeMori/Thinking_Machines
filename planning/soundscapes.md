# Soundscapes — suggested, never played

## No app sound  [decided]

The app produces **no sound of its own.** Ambient audio distracts and gets annoying fast — the opposite of the calm, unstimulated texture we want (see [philosophy.md](philosophy.md)). "Soundscape" here never means playback; it means a **listening suggestion the user acts on themselves.**

## Otis suggests; the user presses play  [decided]

Rather than play anything, Otis **suggests external listening the user controls** — Spotify, YouTube, a record on the shelf, a web-radio tab. Otis only ever names something concrete and hands it over; starting it is the user's move. This sidesteps audio, licensing, and autoplay entirely, and keeps the calm.

Suggestions draw on two sources that compound over time:

- **A curated seed list**  [leaning] — hand-picked defaults and discovery pointers: web-radio stations (e.g. **soma.fm**, whose channels suit thinking — worth compiling with per-channel descriptions so Otis can match one to a taste), concrete recordings ("Beethoven's piano sonatas, ideally the Gould recordings"), and pointers to places like SoundCloud where Otis can go find *"more in that style."*
- **The notebook**  [decided] — as Otis learns the person (what they like, how they listen, whether Spotify works on this machine), those notes accrete in the notebook and make the suggestions *personal*. Early on it offers a curated default; once it knows them, it can say **"go put on that favourite of yours 😉"** — the whole point. This is just the notebook doing what it already does (see [otis_notebook.md](otis_notebook.md)); there is nothing music-specific to build in storage.

Otis gathers what it needs **conversationally, over time** — never an intake form. Things worth knowing: how they listen, what they like, whether they can play Spotify here, whether they know soma.fm.

## Where a suggestion surfaces  [leaning]

The natural home is a **music thinking-visual** — one of the choosable "screensavers" shown during the thinking wait (see [thinking_time.md](thinking_time.md)). It surfaces a suggestion — a curated default, or a personal one once the notebook holds taste notes — that the user can act on while Otis thinks. Decomposed, it is nothing new: **the notebook** (taste) + **the curated seed list** (content) + **one thinking-visual** (the surface). No subsystem.

## No dependency on "situation"  [decided]

Earlier this rode on `user_situation` (a noisy waiting room vs. a calm forest spot vs. an airport runway — the last discouraged, for safety 🤣). That mechanic is **scratched** (see [new_user_onboarding.md](new_user_onboarding.md), [data_and_storage.md](data_and_storage.md)); suggestions rest on the **notebook**, not a stored setting. If a lightweight **mood** signal ever returns — an emoji tap or a tool Otis calls — it could *softly* colour a suggestion, but as an influence, never a requirement.
