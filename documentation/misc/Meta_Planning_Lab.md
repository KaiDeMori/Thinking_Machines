# Meta planning lab

The lab holds the theories behind the workflows, the ideas not tried yet, and brief notes on what did not work. The workflows themselves are built from the construction plans under `prompts/`.

## The semantic triangle

The three vertices are the documentation, the code, and the tests. Every pair is connected in both directions, so the triangle has six arrows.

One pattern serves every arrow:

- The extractor reads only the source vertex, behind an information barrier, and explains it in that vertex's own vocabulary.
- The judge holds the target's context: the reader, the terms, the decisions. It turns the explanation into the target artifact.
- The explanation is the only interface between the two. Every word in the target therefore has a traceable origin: the source, the prompt, the extractor, or the judge.
- The barrier is a property of the arrow. Each workflow states what its extractor may see and what its judge decides.

Example: code to documentation. A Sonnet agent reads only `src/` and returns an overview; Opus and the user write the chapter from it.

## Why the extractor's explanation works

- One vocabulary channel. The prompt carries almost no words and the extractor knows no context, so its wording comes from the source.
- Compression by structure. The extractor weighs what everything depends on and what the source itself flags, not the order of reading. Example: the overviews of the build and of the test setup both surfaced `pool: "threads"` unprompted, the one setting whose absence breaks every suite.
- A free judge. A human who reads the code drowns in its detail and misses the setting that matters. With the extraction delegated, the judge keeps its attention for the words.

## The judge

The boundary check is the reader test with its stop condition: a chapter ends at the first question the reader would rather answer in the code, in another file, or in the running app. The stop marks the point where the documentation would start becoming the code.

## Word triage

A word in a draft that reads wrong is traced to its origin:

- The source: the code gets a better name. This has the top priority.
- The prompt: the prompt changes.
- The extractor, more than very seldom: the prompt changes.
- The extractor, very seldom: a check by hand at the end of the session, when everything else is in place.

## Ideas

- The term agent. Its one job: find whether a word for a concept exists already. Input: the concept in one sentence. Output: every existing word or identifier for it, with its location, or "none found".
- One Opus per documentation file, in parallel. Each gets the construction plans and spawns its own extractors. Extraction and drafting run in parallel; the decisions queue for the user, one at a time. Precondition: the construction plan for the documentation workflow. Risk: two words for one thing across files, which the term agent and `documentation/Terminology.md` catch.

## What did not work

- Carrying the tests of Otis 1 over to Otis 2. A clean restart beat patching.
- A milestone file as the specification for writers. Its from-to wording sent agents after concepts the code no longer has.
- The old plan files and the old documentation as sources. Both held misinformation; the plan files were deleted and the documentation is rewritten.
- A prompt built from the questions of an old chapter. It carried the old concepts into the extraction.
- A prompt topic that invites absences. "Which devices and input methods it supports" returned a list of what the code does not do.
- "Reason only from the code in `src`" as a read scope. The extractor read elsewhere; the read scope needs its own sentence.
- A prompt without the access rules. The prompt steers the content, not the conduct: an extractor ran git and wrote a file nobody asked for.
- A code comment taken as behaviour. The extractor reported a comment's intent, and the code does otherwise.
- A usage site named without a search for the callers.
- A list of pipeline details in a chapter. It goes stale with the next configuration change; the reader test replaced it.
