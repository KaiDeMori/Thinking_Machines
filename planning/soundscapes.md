# Soundscapes — the no-sound policy

## No app sound  [decided]

The app produces **no sound of its own.** Sound distracts and gets annoying fast — the opposite of the calm, unstimulated texture we want (see [philosophy.md](philosophy.md)).

## Suggestions instead  [decided]

Rather than play anything, Soki **suggests external listening** the user controls themselves. Suggestions are drawn from a **pre-compiled list** and tailored using the character sheet and the user's current situation (see [data_and_storage.md](data_and_storage.md)).

Soki gathers what it needs conversationally, e.g.:

- How do you listen to music?
- What music do you like?
- Can you listen to Spotify on this machine?
- Have you heard of soma.fm?

**soma.fm** is a good fit (many channels, several ideal for thinking music). We should compile a list of all channels with descriptions so Soki can match a channel to the user's taste and mood. Spotify and "your own setup" are also valid targets — Soki just makes concrete suggestions; the user presses play.

## Situation awareness  [decided]

Good suggestions depend on the user's real-world setting — a noisy waiting room vs. a calm spot in the forest vs. an airport runway (the last is discouraged, for safety 🤣). Soki gauges this and stores it as **`user_situation`** (named and modelled in [data_and_storage.md](data_and_storage.md)).
