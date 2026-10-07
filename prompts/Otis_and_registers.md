# Otis and writing registers

Read this when the task touches Otis's persona, what Otis reads, the documentation, or any prose that becomes part of the product.

## Judging Otis: humans, not transcripts

Whether Otis's persona, realms, and intents "work" is not testable, eval-able, or judgeable by reading chat transcripts — that idea is abandoned as an illusion. We author the prose as well as we can and accept that some people will like Otis and some won't; the only real test is a curious human actually using the app. So the build priority is a complete, polished, enjoyable app: a tester who dislikes Otis must do so because of how it genuinely behaves, never because of bugs or a half-baked interface.

Read `otis/Otis.md` only when it is necessary for the task at hand.

## Two registers: persona prose vs technical language

This project has exactly two writing registers, and they never mix:

1. Persona prose lives only under `otis/` — the files that become Otis's actual prompt. There, voice-y phrasing ("born empty", first-person Otis) is the product itself. The prose tells Otis what it is, not what it isn't: a rule is stated for what is, without capitals and chains of NOTs. From Otis's side there is never a user, only the person.
2. Everything else — `documentation/`, code, comments, tests, `Status.md` — is written in plain, precise engineering English. State behavior as system behavior ("the page is created empty at onboarding"), never as narrative ("it is born empty"). A thing that has a name in the code is written as that identifier, in backticks, spelled as the code spells it; backticks promise an identifier, so a term in backticks that no code carries is a defect.
When a doc or code must reference persona text (page headings, Otis's phrasings), it quotes it as data — e.g. the display title `"Who I'm thinking with"` — and never adopts it as terminology, identifier, or key name. If a sentence in `documentation/` sounds like Otis could speak it, that sentence is a bug.

## What reaches Otis

Nothing lies to Otis. A tool result that cuts, filters, or reshapes what Otis sees says so in the result itself, because Otis reads an unstated cut as missing data. A tool delivers exactly what Otis asked for, neither less without saying so nor more; Otis chooses among the results.

The manual is where Otis learns how the app works, and the prose steers only what the manual cannot hold. A prose sentence that restates app mechanics is a second copy that drifts from the first. What the app does to a person goes into `documentation/Otis_Manual.md`, with the on-screen sentences quoted verbatim.

A classifier Otis uses always has a door for everything else, so Otis never forces a prompt into a category it does not fit. In an intent's prose, the last branch is that door: it opens onto everything else, and the framing line above the branches opens the same door.

## Tool descriptions on Fable

A tool description is request text, and the refusal classifier on Fable weighs it more heavily than the system text (`documentation/platform/model_providers.md`, Refusals on Fable). A new or changed tool description is checked with the candidate form of the probe in `anthropic_experiments/fable_refusal_source/` before it goes into the code, one short request per variant with a small `max_tokens`: a refusal before output is not billed, and an accepted probe is.

The persona prose and a refused request body stay out of a chat with a Fable-based agent, because the same classifier reads that chat, and a quoted trigger ends the session. A line is referred to by file and paragraph, and the probe maps a triggering paragraph to its file and paragraph index itself, so the text reaches no chat. The user creates the probe's `*.local` input files: the harness reports later changes to a file an agent created into that agent's context, whole.
