# Otis and writing registers

Read this when the task touches Otis's persona, the documentation, or any prose that becomes part of the product.

## Judging Otis: humans, not transcripts

Whether Otis's persona, realms, and intents "work" is not testable, eval-able, or judgeable by reading chat transcripts — that idea is abandoned as an illusion. We author the prose as well as we can and accept that some people will like Otis and some won't; the only real test is a curious human actually using the app. So the build priority is a complete, polished, enjoyable app: a tester who dislikes Otis must do so because of how it genuinely behaves, never because of bugs or a half-baked interface.

Read `otis/Otis.md` only when it is necessary for the task at hand.

## Two registers: persona prose vs technical language

This project has exactly two writing registers, and they never mix:

1. Persona prose lives only under `otis/` — the files that become Otis's actual prompt. There, voice-y phrasing ("born empty", first-person Otis) is the product itself.
2. Everything else — `documentation/`, code, comments, tests, `Status.md` — is written in plain, precise engineering English. State behavior as system behavior ("the page is created empty at onboarding"), never as narrative ("it is born empty").

When a doc or code must reference persona text (page headings, Otis's phrasings), it quotes it as data — e.g. the display title `"Who I'm thinking with"` — and never adopts it as terminology, identifier, or key name. If a sentence in `documentation/` sounds like Otis could speak it, that sentence is a bug.
