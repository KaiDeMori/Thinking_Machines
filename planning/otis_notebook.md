# Otis's notebook — what's worth keeping

Where Otis keeps what's worth keeping about the person it thinks with. The notebook **subsumes the "character sheet"** (the persistent model-of-the-user in [data_and_storage.md](data_and_storage.md)): that sheet is now the notebook's **special page**, `Who I'm thinking with`. The notebook is read into [prompt_composition.md](prompt_composition.md)'s `user_context` and maintained by Otis through a few custom tools (siblings of the `read_realm` loader).

Neighbours: [data_and_storage.md](data_and_storage.md) · [prompt_composition.md](prompt_composition.md) · [what_is_Otis.md](what_is_Otis.md) · [new_user_onboarding.md](new_user_onboarding.md) · [philosophy.md](philosophy.md).

## Why a notebook, and not "memories"  [decided]

The obvious mechanism is the now-standard **autonomous-memory tool** — a `remember(fact)` the model calls whenever it likes, appending notes into a model-owned file tree. **We reject it.** In engaged use it fails in ways our users would actually notice (a casual chat-site user never does — not our audience):

- **Junk.** The model reflexively logs trivia; signal-to-noise is poor.
- **Staleness.** A jotted fragment is often out of date by the time the write lands — the conversation has already moved on.
- **Opacity & security.** A model-owned filesystem of fragments is hard to read, hard to trust, and a needless write/PII surface.

What survives is the *intent* underneath — Otis keeping its own honest read of the person — re-shaped so it actually works. A **notebook** is that re-shaping, and the differences are the whole point:

| autonomous memory (rejected) | the notebook (ours) |
|---|---|
| unbounded **fragments** | a small set of named **pages**, each a coherent document |
| reflexive **append** | deliberate **whole-page** write |
| **model-owned** file tree | **app-owned** store; the model only touches named pages |
| hidden | **visible** to the user |

### The "no end-of-topic" problem, dissolved  [decided]

Topics never end — a Topic is the active one or sits on the shelf (see [data_and_storage.md](data_and_storage.md)). So there is **no boundary** at which to run a "consolidate the sheet now" pass. The notebook sidesteps this by moving *deliberate* out of **timing** and into **write granularity**: every write is a whole, considered page, so the deliberateness is structural, not temporal — no boundary required. (And a considered whole-page write is *more* honest-memory than reflexive mid-stream jotting, not less: reflection beats reflex.)

## Shape & storage  [decided]

The notebook is **one object per user**: an open map of `page title → markdown` (an "expando"). `Who I'm thinking with` is a **reserved** key — the special page, always present; every other key is a **dynamic** page Otis may open.

**App-owned.** It lives in its own **`notebooks` IndexedDB object store** — one record per user, keyed by `user_id`, an open map of `page_title → markdown` (see [data_and_storage.md](data_and_storage.md)) — and rides the **backup/restore zip**. Page titles are keys we sanitise and cap; page content is markdown, rendered through the same DOMPurify path as any model output. The model never roams a filesystem — it reads and writes *named pages* through narrow tools, nothing more. That is the entire security story, and it is the line between this and the rejected memory tool.

## The special page: `Who I'm thinking with`  [decided]

This is the old **character sheet**, reframed as page one. It is **Otis's own honest read of the person, in Otis's words** — what they know, where they come from, interests, how they like to think, listening and voice-calibration hints (the contents enumerated in [data_and_storage.md](data_and_storage.md)).

- **Never "the home page".**  [decided] "Home page" belongs to the app's Home and appears nowhere in the notebook's naming. The notebook has many pages; one of them is special. **The current replacement wording overshot**  [open — rework pending]: a sweep put "special page" into code (`special_page`), tool strings, and docs everywhere, which is too many "special"s — the likely fix is to call the page by its title, `Who I'm thinking with`, nearly everywhere, with at most one defining "special" mention here. See `Status.md` (Next step).
- **The reserved key is `Who I'm thinking with`**  [decided] (renamed from the earlier `about the user`). Two reasons: `Otis.md` is authored **first-person** (I = Otis, you = the person), so the special page is titled in that same voice; and **`user` is our engineering word** (`user_id`, `user_profile`) that should never surface in Otis's mouth on a page the person can read. The key is matched **case- and apostrophe-normalised**, so the model's own casing always lands on the one canonical page rather than forking a second. The whole-prompt first/second-person consistency this depends on is tracked as a post-M4 sweep in [roadmap_and_milestones.md](roadmap_and_milestones.md).
- **Born at meet-Otis, by Otis's own hand**  [decided] — a thin starter page is written as the conversation opens, and the wrap has Otis fold its first sense of the person into it via `notebook_write_page`; it **accretes** across every Topic and never has to be "complete". The earlier separate **structured-output seed call is retired** — its recorded reason (a single markdown field stored verbatim, *one page shape end-to-end*) is completed rather than overruled: one page **mechanism** end-to-end, and the proven tool loop needs no second call shape (see [new_user_onboarding.md](new_user_onboarding.md), [prompt_composition.md](prompt_composition.md)).
- **A sketch, not a portrait.**  We do **not** need to know what the user *really* is — that deep question is phenomenology we can set aside. We need a *working sketch, held lightly and revised freely*. It rests on **trust** (a practice, true-until-Tuesday, not a proof) and on humility about language as a lossy channel between minds (see [philosophy.md](philosophy.md)). Otis never asserts "you are X"; it keeps a guess and updates it — and it **starts from good-will and good character** in the user (charitable interpretation, aimed at the person, not just the query).
- **Visible, but not directly editable.**  The user can *read* the page; there is **no in-app "edit my sheet" control**. This is the *more honest* design, not a restriction: if the user could overwrite it, it would stop being Otis's genuine *read* and become a self-portrait they authored — gameable, and worthless as a read. The canonical way to change it is to **tell Otis** ("no — I'm actually further along than that"), with a reason: the same persuadable-with-its-reason move as the rest of the persona ([what_is_Otis.md](what_is_Otis.md)), pointed inward. *(A skilled user can still edit the underlying store directly; we don't hinder that. The point is that the **default, in-app path is mediated by Otis**, not that the data is locked.)*
- **Respect both ways.**  Each party keeps its own notes and may *read but not overwrite* the other's. Otis never ghost-writes the user's pen-and-paper sketches (it could not, and would not even if it could — see the sketch nudge in [new_user_onboarding.md](new_user_onboarding.md)); the user does not ghost-write Otis's page. The low storage-hurdle keeps this an **invitation** to the norm, not a lock.
- **The lifetime ticket.**  The special page **rides in `user_context` every Topic** — always in context, never fetched. This is the *retrieval* half of getting-to-know: Otis opens already knowing the person, so it **gauges only the gaps** instead of re-asking what it has already learned. Making Otis list-and-read the user each Topic would be ceremony for the one thing it always needs.

## Getting to know the user  [decided / leaning]

Two altitudes, deliberately distinct:

1. **The durable gauge** — who the user is, broadly → the **special page** above. Built on the meet-Otis opening — Otis introduces itself first, then asks the one open "who are you?" — which makes getting-to-know a *conversation*, not an intake form (see [new_user_onboarding.md](new_user_onboarding.md)).
2. **Topic knowledge** — what the user already knows about *this* → **loose notes in the same page(s)**, accreting **per subject** (not per-Topic-instance, and not a global trait — someone can be an expert sketcher and a novice at tax law).

On (2), two decisions worth keeping:

- **No mastery map.**  We resist a separate, structured "what they've mastered" tracker — that is the slide from *companion* to *learning-management-system*: clinical, and against the calm. Topic knowledge stays **gist-level loose notes**, the way a friend remembers "oh, you know wine" — not a skill grid.
- **Inference over interrogation.**  Read the user's level mostly from *how they talk* (vocabulary, how they frame the question); ask at most **one** light explicit question, and only when it is genuinely ambiguous. A quiz at the top of a Topic is exactly the cold interrogation the persona avoids. When Otis does ask, "what do you already know about this?" is framed as the **first co-thinking move** — a prompt that warms up the *user's own* mind — not an intake question for Otis's notes.

The annoyance this prevents — "telling Otis about *fractions* for the n-th time" — is fixed by **retrieval, not capture**: the accreted notes ride in context (the lifetime ticket), so Otis only gauges the gaps.

## The tools  [decided]

Otis maintains the notebook through a few **custom tools** (defined in code, derived for the prompt; siblings of the `read_realm` loader in [prompt_composition.md](prompt_composition.md)). As readable signatures rather than JSON schemas:

```
string[] notebook_page_titles()
string   notebook_read_page(string page_title)
string   notebook_create_page(string page_title)
string   notebook_write_page(string page_title, string full_page_content)
string   notebook_delete_page(string page_title)
```

The design choices carry as much weight as the surface:

- **`notebook_` prefix** — the model sees a coherent group, not five loose verbs.
- **Whole-page writes are the whole point.**  A write **replaces** a page, forcing Otis to *integrate, not accumulate*; a page gets *refined* and truer, and cannot grow into a heap. The parameter is named **`full_page_content`** on purpose — it tells the model *at the call site* that a write is the entire page, never an append.
- **Create before write.**  A page must be **born on purpose**: `notebook_create_page` (content-less by design — giving it content would collapse it back into create-on-write and lose the friction), then `notebook_write_page`. Writing a page that doesn't exist **fails**. This is the speed-bump against page **spam**.
- **List first (encouraged), enforced where it matters.**  `notebook_page_titles()` is cheap orientation; Otis is *encouraged* in prose to list before acting, but need not be religious about it, because **create-before-write + teaching errors funnel it onto the right path anyway**. The **special page is the exception**: it already rides in context (the lifetime ticket), so Otis never lists-and-reads it — it writes the integrated version straight.
- **Return a string + `is_error`, never a bare bool.**  A model does not compile and branch on a type — it **reads meaning**. An `enum` is built for *code* to switch on; a `bool` is thinner still. What a model acts on best is a short **plain-language result**: what happened, and what to do about it. So each call returns a one-line string payload, and **success-vs-failure is the tool-result `is_error` flag** the harness sets — the native Anthropic convention the model is trained to notice. The string is where the value lives, and the clincher is that **our own rules want *teaching* errors**:
  - write before create → *"No page titled 'the novel'. Create it first with notebook_create_page, then write."* — the failure **teaches the create-first rule**, so a model that forgot the habit self-corrects.
  - delete `Who I'm thinking with` → *"The 'Who I'm thinking with' page can't be deleted — it's the notebook's special page, always present."* — the **protection rule lives in the error**.

  A bare bool throws that away and makes the model guess; it would specifically weaken the two frictions above.
- **Protected special page.**  `Who I'm thinking with` cannot be deleted, and `create` on it fails ("already exists"). It is seeded, not model-born.

*(Optional, later  [leaning]: have `notebook_page_titles()` return each title with a one-line **gist** — the same metadata-first trick as realm descriptions — so Otis knows which dynamic page to open without opening it. Overkill while there is essentially one page; useful once there are several.)*

**[verified 2026-07-01]** The five signatures, the string + `is_error` result shape, and the teaching errors were exercised end-to-end — a deterministic handler pass plus a live `claude-haiku-4-5` tool loop — in `../anthropic_experiments/notebook_and_structured_output/`. The shape held unchanged, so the build copies it directly. Notable: even Haiku listed → read → did a whole-page *integrate* into the special page (keeping the seed line, not clobbering) and never spawned a dynamic page — the "built but shut" V1 stance held with no extra prompting.

## Discipline lives in prose, not the API  [leaning]

The verbs make good behaviour *easy*; a line of **notebook-stance** (persona prose, user-led — [what_is_Otis.md](what_is_Otis.md)) makes it the *default*: *"Your notebook is for what's worth keeping — a considered note, not a running log. Keep each page coherent; don't start a page for trivia."*

The same layer carries the **app-matters exclusion**  [decided]: settings — above all the interface language, which the app already hands over as `language_hint` — never belong in the notebook. A language is written only as a fact about the person ("also speaks fluent Italian"), never as a preference (live testing showed Otis noting the preferred language on the special page).

## Two failure axes: spam and drift  [decided]

Keep them apart — they have different fixes, and one knob does not do the other's job.

- **Spam** (too many pages) → **create-before-write** (a page must be born on purpose) + the prose discipline above.
- **Drift** (a page eroding over rewrites — the photocopy-of-a-photocopy problem) → the page is **in view when Otis rewrites it** (the special page always is) + **accrete, don't re-author** in the prose: keep what's stable, fold in only the genuinely new.

A later **consolidator**  [leaning] — a tidy/dedup pass over a page — is parked as an *optimisation*, not the primary mechanism. If built, it must accrete-not-re-author too, or it becomes the very drift it was meant to prevent.

## Scope for V1  [leaning]

- Build the **general expando** (dynamic-capable — basically free), but in V1 **actually use only `Who I'm thinking with`**. Dynamic pages are the back-door version of the junk risk (fifty trivia *pages* instead of fifty trivia *fragments*) — keep the door **built but mostly shut** until we have watched the behaviour.
- The special page is **born** at meet-Otis (starter page at open + Otis's first integrate at the wrap). The per-Topic **accretion** and the **consolidator** are later — so in V1 Otis may re-meet "fractions" a time or two. That is the honest cost of deferring them, and it is fine.

## How we'll know it works  [decided]

Not magic — model-driven writes can still over-jot. The safeguards are **degree + shape** (bounded, coherent pages) and, decisively, **visibility**: because the pages are readable, junk is **catchable and prunable**. An engaged user frowning at a cluttered `Who I'm thinking with` page is precisely the feedback loop the casual-chatbot memory never gets — and, like the persona, whether it works is proven by that real human use, not by us auditing notebooks from the outside.

## Open / to reconcile  [open]

*(Cross-references resolved: the cascade now consistently names the notebook and its `Who I'm thinking with` special page; `user_context` carries the special page plus the page titles, with dynamic page bodies fetched via `notebook_read_page`. **Store move decided**  [decided]: the special page gets its own per-user `notebooks` store; the old `character_sheet` field leaves the `user_profiles` record and becomes the notebook special page, while `user_situation` stays on the profile — see [data_and_storage.md](data_and_storage.md) and the roadmap.)*

- **When Otis writes.** Exactly how, and how often, Otis is prompted to update a page is **persona prose** (user-led) — refined by hand as we author Otis, not paper-designed up front.
- **Dynamic pages.** The trigger for opening one (a recurring project? a relationship the user keeps returning to?) stays open until we have watched single-page behaviour.
