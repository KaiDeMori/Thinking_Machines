# otis/ — the authored prompt layers

This tree holds the **static prose layers** Otis is assembled from. The layout mirrors `../documentation/otis/prompt_composition.md`; the prompt assembler reads the active layers + dynamic user context + the tool list and produces the final Anthropic Messages request.

```
Otis.md             the always-on character core — who Otis is (read it first)
no_hurry.md         the always-on pace — the answer to the text about speed that Anthropic's server puts in front of the prompt
chat_legend.md      the always-on chat visibility rules
notebook_stance.md  the always-on notebook discipline — how Otis keeps its pages
system_notices.md   the fixed chat sentences for resolved failure turns — never Otis's words
realms/             lazy-loaded "modes of being", pulled through read_realm (see realms/README.md)
intents/            one file per question button; exactly one active per call
activities/         optional, transient — reached through their tool alone
onboarding/         scripts used before/around the conversation loop (meet Otis)
soundscapes/        the listening repertoire attached to the soundscape side-call
```

Every file here is **authored** and refined by hand; its quality is proven only by real human use, never by reading transcripts (see `../CLAUDE.md` and `../documentation/prose/Why_is_Otis.md`). The core stands alone; realms only enrich.
