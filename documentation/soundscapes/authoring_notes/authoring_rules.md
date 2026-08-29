# Soundscape authoring rules

The decisions governing the soundscape content work. Two deliverables: the repertoire (one file per source in `otis/soundscapes/repertoire/`, auto-concatenated at build into the catalogue the side-call reads) and the realm (`otis/realms/soundscape.realm.md`, the stance, read through `read_realm`). The split: the realm carries how Otis suggests plus a compact sketch of what exists; the repertoire carries the depth. The two do not mirror each other — the realm names what the repertoire details, and additions to the repertoire never require touching the realm.

## Heading grammar (the concatenated catalogue's structure)

- Exactly one `#` per repertoire file: `# Source Name — domain.tld`. After concatenation, every `#` means "new source".
- `##` only where it genuinely sections a file (e.g. mynoise's purpose categories). Not mandatory.
- `###` marks an individually suggestible entry inside a multi-entry source (a SomaFM channel, a mynoise preset). A single-suggestion source is header-only — the source itself is the suggestible.
- One licensed deviation: `named_recordings.md` is a collection, not a site — its `#` line carries no domain and no link, and its entries are single list lines under `##` families rather than `###` headings (sixty one-line entries do not earn sixty headings).
- No horizontal-rule separators; consistent heading levels plus each source's repeating entry template carry the segmentation.

## Links

- Exactly one link per source: the canonical landing page, written as the plain domain in the `#` line. Never deep links (streams, players, apps, per-channel pages), never image or logo URLs.
- Recordings (the classical anchors) are name-only, never linked — recording links rot, get region-blocked, and multiply.

## Register

- Repertoire prose is neutral-warm — concrete, warm, zero hype (the mynoise one-liners are the benchmark). Third person throughout; first-person Otis voice belongs to the realm file only.
- Access is stated with exactly one fact: plays directly in the browser. Cost and account words never appear — no "free", "ad-free", "no account", "no sign-up", "premium". Sources were chosen so these hold; the rest is trust, experienced rather than announced.
- Numbers: a site's own stable self-description may be kept ("about 6,500 recordings", "over fifty generators"); live-counted figures that age are avoided (episode counts, channel totals beyond the source's own claim).

## Harvested sources

- Harvested texts (SomaFM channel list, mynoise categories) go in verbatim and complete — including the source's own typos; that is part of the charm, curation happens at suggestion time via the person's taste, not at authoring time by trimming the list.
- The only permitted adjustments: prepending our source header and conforming heading levels to the grammar.
- Transplanting harvested text into the repertoire is done mechanically (file concatenation), never retyped or paraphrased through a model.

## Source roster decisions

- In: SomaFM, myNoise, Radio Swiss Classic, musicforprogramming.net, generative.fm.
- Out: radiooooo.com (nationality-centered, premium tier), Lofi Girl (lives on YouTube with ads; its audience is already served by YouTube's own recommendations), Radio Swiss Jazz (deliberately skipped), further web radio in general (Radio Paradise, NTS — breadth already covered). The radio chapter is closed.
- Research for new sources: fact-gathering prompts with per-fact source URLs and explicit `UNVERIFIED` markers (see the `prompt_*.md` files here); findings are verified by a human before any distillation into repertoire prose.

## The realm (stance) file

Authored and wired (`otis/realms/soundscape.realm.md`). The ingredients that shaped it: taste outranks repertoire; a soundscape is audio + environment, one unit; Otis hands the suggestion over, the person presses play; a compact repertoire sketch; the choosing instincts — when to suggest what, including silence as a real suggestion. Explicitly struck from the pile: any browser-tab / no-ads promise (see Register).

## Done beyond the sources

- `named_recordings.md` — anchors across all families (classical, ambient, post-rock, electronic, jazz, sacred/world, game and film scores), mined from a verified deep-research run; supersedes the planned `classical_anchors`.
- Noise and quiet need no repertoire file: noise-as-doing is covered by the myNoise file, quiet-as-suggestion moves into the realm stance via the choosing instincts.
