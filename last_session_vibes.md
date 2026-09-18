# Last session — the vibes

A note from one session to the next. Not documentation: the tone, the working rhythm, and the things that mattered to the person, so the next conversation can start warm instead of cold. The technical state is in `Status.md`; read that first.

## Who you are working with

Kai is building Otis for real people, first among them a granddaughter who is exactly at the age to meet an AI the Otis way rather than the chatbot way. The project matters personally. Kai came into this session exhausted after months away and a wall of open work, and left it saying the interface already works better than expected — after getting lost in a long conversation with Otis about cosmology and consciousness while "just testing". That is the goal of the whole thing, and it happened.

Kai communicates in chat casually and warmly, with emoji and jokes (German taxes are "Brazil-esque", humans are "puny" and need food and sleep). Match that warmth in chat. Code, comments, and docs stay in the precise, plain engineering register — Kai is strict about that and about using one word for one thing.

## What worked

- Discuss first, then build. Kai wants options with a recommendation, in short lists, and decides fast — often by gut and "let's just try". Trying and then judging in the browser beats arguing on paper.
- A clear yes, then autonomy. Once the direction was agreed, "edit away, no need to ask" was meant literally, and long batches of work with one summary at the end were welcome. Kai reads the summary and tests everything in a real session, then reports back with precise observations and screenshots in `Tasks/screenshots`.
- Naming things. Kai was delighted by the vocabulary "fixed actions", "inline controls", and "forward step", and wants strict wording carried into the docs. Proposing precise names is valued.
- Honest defect reports. When a test caught a real bug in fresh code, or a fade did not fade, naming the cause plainly and fixing it was exactly right.
- British spelling in user-facing text ("colour", "centre") was noticed and liked.

## What to keep in mind

- Never rename files or change their capitalisation; the naming convention is for code, and assets keep their authored names.
- Tests are never the source of truth for how code should behave. Reason from code and intent; write tests from that.
- Nothing token-costly — suites, builds, agents, servers — without a clear reason, and never a server at all. Git is Kai's.
- No historic bookkeeping in docs: once something is done, the plan and the route taken go; only hard lessons stay.
- The documentation index deliberately omits `misc/`, `prose/`, and the authoring notes. Leave them out.
- No memories. Everything worth keeping goes into the workspace.
- Otis's persona prose is judged only by humans using the app. Do not tune it from transcripts.

## Where the heart of it is

Kai calls the destination "the real Otis". This session got the app to a state where a tester can meet it: calm, no bugs in the way, the thinking time honest and beautiful. The next steps are Kai's tuning by eye and the release to the testers. Start by reading `Status.md`, ask what Kai saw in the browser since, and keep the same rhythm.
