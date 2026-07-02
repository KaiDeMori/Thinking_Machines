# Otis's notebook — what's worth keeping

Where Otis keeps what's worth keeping about the person it thinks with. Its **reserved page** `Who I'm thinking with` is the persistent model of the user (see [data_and_storage.md](data_and_storage.md)). The notebook is read into [prompt_composition.md](prompt_composition.md)'s `user_context` and maintained by Otis through a few custom tools (siblings of the `read_realm` loader).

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

The notebook is **one object per user**: an open map of `page title → markdown` (an "expando"). `Who I'm thinking with` is the **reserved** page — always present; every other key is a **dynamic** page Otis may open.

**App-owned.** It lives in its own **`notebooks` IndexedDB object store** — one record per user, keyed by `user_id`, an open map of `page_title → markdown` (see [data_and_storage.md](data_and_storage.md)) — and rides the **backup/restore zip**. Page titles are keys we sanitise and cap; page content is markdown, rendered through the same DOMPurify path as any model output. The model never roams a filesystem — it reads and writes *named pages* through narrow tools, nothing more. That is the entire security story, and it is the line between this and the rejected memory tool.

## The reserved page: `Who I'm thinking with`  [decided]

It is **Otis's own honest read of the person, in Otis's words**, kept lean — where they come from, what they care about, **what they already know and roughly how well across the fields that come up** (expert here, a beginner there), how they like to think, listening and voice-calibration hints (the contents enumerated in [data_and_storage.md](data_and_storage.md)). This page holds the **map** of who they are and what they know; the *depth* of any one subject they keep returning to accretes on that subject's own page.

- **Never "the home page".**  [decided] "Home page" belongs to the app's Home and appears nowhere in the notebook's naming. The notebook has many pages; one is **reserved** and every other is **dynamic**. We call the reserved one the **reserved page** and name its content by its title, `Who I'm thinking with`.
- **The reserved key is `Who I'm thinking with`**  [decided]. Two reasons: `Otis.md` is authored **first-person** (I = Otis, you = the person), so the reserved page is titled in that same voice; and **`user` is our engineering word** (`user_id`) that should never surface in Otis's mouth on a page the person can read. The key is matched **case- and apostrophe-normalised**, so the model's own casing always lands on the one canonical page rather than forking a second. The whole-prompt first/second-person consistency this depends on is tracked as a post-M4 sweep in [roadmap_and_milestones.md](roadmap_and_milestones.md).
- **Born at meet-Otis, by Otis's own hand**  [decided] — the reserved page is created **empty** as the conversation opens, and the wrap has Otis write its first sense of the person into it via `notebook_write_page`; it **accretes** across every Topic and never has to be "complete". One page **mechanism** end-to-end — no separate seed call; the proven tool loop needs no second call shape (see [new_user_onboarding.md](new_user_onboarding.md), [prompt_composition.md](prompt_composition.md)).
- **A sketch, not a portrait.**  We do **not** need to know what the user *really* is — that deep question is phenomenology we can set aside. We need a *working sketch, held lightly and revised freely*. It rests on **trust** (a practice, true-until-Tuesday, not a proof) and on humility about language as a lossy channel between minds (see [philosophy.md](philosophy.md)). Otis never asserts "you are X"; it keeps a guess and updates it — and it **starts from good-will and good character** in the user (charitable interpretation, aimed at the person, not just the query).
- **Visible, but not directly editable.**  The user can *read* the page; there is **no in-app "edit my sheet" control**. This is the *more honest* design, not a restriction: if the user could overwrite it, it would stop being Otis's genuine *read* and become a self-portrait they authored — gameable, and worthless as a read. The canonical way to change it is to **tell Otis** ("no — I'm actually further along than that"), with a reason: the same persuadable-with-its-reason move as the rest of the persona ([what_is_Otis.md](what_is_Otis.md)), pointed inward. *(A skilled user can still edit the underlying store directly; we don't hinder that. The point is that the **default, in-app path is mediated by Otis**, not that the data is locked.)*
- **Respect both ways.**  Each party keeps its own notes and may *read but not overwrite* the other's. Otis never ghost-writes the user's pen-and-paper sketches (it could not, and would not even if it could — see the sketch nudge in [new_user_onboarding.md](new_user_onboarding.md)); the user does not ghost-write Otis's page. The low storage-hurdle keeps this an **invitation** to the norm, not a lock.
- **The lifetime ticket.**  The reserved page **rides in `user_context` every Topic** — always in context, never fetched (its heading renders even while the page is still empty, so it is always literally present). This is the *retrieval* half of getting-to-know: Otis opens already knowing the person, so it **gauges only the gaps** instead of re-asking what it has already learned. Making Otis list-and-read the user each Topic would be ceremony for the one thing it always needs.

## Getting to know the user  [decided / leaning]

Two altitudes, deliberately distinct:

1. **The durable gauge** — who the user is, broadly → the **reserved page** above. Built on the meet-Otis opening — Otis introduces itself first, then asks the one open "who are you?" — which makes getting-to-know a *conversation*, not an intake form (see [new_user_onboarding.md](new_user_onboarding.md)).
2. **Topic knowledge** — what the user already knows about *this*, at two resolutions: their **level** sits on the reserved page's map (an expert sketcher, a novice at tax law — per field, never global, never per-Topic-instance), because that calibrates every turn; the **depth** accretes on the subject's **own page** once they keep returning to it, and is read back only when that subject is live.

On (2), two decisions worth keeping:

- **No mastery map.**  We resist a separate, structured "what they've mastered" tracker — that is the slide from *companion* to *learning-management-system*: clinical, and against the calm. What we keep instead is a friend's rough sense: the reserved page's map holds their **level** across fields (knows wine, maths comes easily), and a subject page holds **prose notes** on a field they keep returning to — a skill grid at neither altitude.
- **Inference over interrogation.**  Read the user's level mostly from *how they talk* (vocabulary, how they frame the question); ask at most **one** light explicit question, and only when it is genuinely ambiguous. A quiz at the top of a Topic is exactly the cold interrogation the persona avoids. When Otis does ask, "what do you already know about this?" is framed as the **first co-thinking move** — a prompt that warms up the *user's own* mind — not an intake question for Otis's notes.

The annoyance this prevents — "telling Otis about *fractions* for the n-th time" — is fixed by **retrieval, not capture**: the reserved page rides in context (the person, and their level across fields), the subject's page rides as a **title**, and Otis **reads that page when the subject comes back up** — so it picks up where it left off instead of re-asking.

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
- **List first (encouraged), enforced where it matters.**  `notebook_page_titles()` is cheap orientation; Otis is *encouraged* in prose to list before acting, but need not be religious about it, because **create-before-write + teaching errors funnel it onto the right path anyway**. The **reserved page is the exception**: it already rides in context (the lifetime ticket), so Otis never lists-and-reads it — it writes the integrated version straight.
- **Return a string + `is_error`, never a bare bool.**  A model does not compile and branch on a type — it **reads meaning**. An `enum` is built for *code* to switch on; a `bool` is thinner still. What a model acts on best is a short **plain-language result**: what happened, and what to do about it. So each call returns a one-line string payload, and **success-vs-failure is the tool-result `is_error` flag** the harness sets — the native Anthropic convention the model is trained to notice. The string is where the value lives, and the clincher is that **our own rules want *teaching* errors**:
  - write before create → *"No page titled 'the novel'. Create it first with notebook_create_page, then write."* — the failure **teaches the create-first rule**, so a model that forgot the habit self-corrects.
  - delete `Who I'm thinking with` → *"The 'Who I'm thinking with' page can't be deleted — it's the notebook's reserved page, always present."* — the **protection rule lives in the error**.

  A bare bool throws that away and makes the model guess; it would specifically weaken the two frictions above.
- **Protected reserved page.**  `Who I'm thinking with` cannot be deleted, and `create` on it fails ("already exists"). It is seeded, not model-born.

*(Optional, later  [leaning]: have `notebook_page_titles()` return each title with a one-line **gist** — the same metadata-first trick as realm descriptions — so Otis knows which subject page to open without opening it. Worth adding once a user has enough subject pages that titles alone turn ambiguous.)*

**Verified against the spike.** The five signatures, the string + `is_error` result shape, and the teaching errors were exercised end-to-end — a deterministic handler pass plus a live `claude-haiku-4-5` tool loop — in `../anthropic_experiments/notebook_and_structured_output/`. The shape held unchanged, so the build copies it directly. Notable: even Haiku listed → read → did a whole-page *integrate* into the reserved page (keeping the seed line, not clobbering) and never spawned a dynamic page — the "built but shut" V1 stance held with no extra prompting.

## Discipline lives in prose, not the API  [leaning]

The verbs make good behaviour *easy*; the **notebook-stance** prose (persona prose, user-led — [what_is_Otis.md](what_is_Otis.md); authored in `../otis/notebook_stance.md`) makes it the *default*: the reserved page stays a short read of the *person*; a *subject* earns its own page; every page stays coherent; none is ever started for trivia.

The same layer carries the **app-matters exclusion**  [decided]: settings — above all the interface language, which the app already hands over as `language_hint` — never belong in the notebook. A language is written only as a fact about the person ("also speaks fluent Italian"), never as a preference (live testing showed Otis noting the preferred language on the reserved page).

## Two failure axes: spam and drift  [decided]

Keep them apart — they have different fixes, and one knob does not do the other's job.

- **Spam** (pages that shouldn't exist — trivia, not real subjects) → **create-before-write** (a page must be born on purpose) + the prose discipline above. Real subject pages are wanted; only the trivia page is the failure.
- **Drift** (a page eroding over rewrites — the photocopy-of-a-photocopy problem) → the page is **in view when Otis rewrites it** (the reserved page always is) + **accrete, don't re-author** in the prose: keep what's stable, fold in only the genuinely new.

A later **consolidator**  [leaning] — a tidy/dedup pass over a page — is parked as an *optimisation*, not the primary mechanism. If built, it must accrete-not-re-author too, or it becomes the very drift it was meant to prevent.

## How the pages are used  [decided]

- **The reserved page is the model of the *person*, kept lean.** It rides in every prompt in full, so it stays a short, coherent read — who they are and how they think — never a store of subject facts.
- **A subject the user keeps returning to gets its own page.** Detailed knowledge — a craft, a project, a field — accretes there, one coherent page per subject. Subject pages ride in context only as **titles**; a body loads on demand via `notebook_read_page` when that subject is live, so depth is unbounded without weighing down every turn.
- **Gist on the reserved page, detail on the subject page.** The reserved page notes only that the subject is theirs ("a cellist"); the subject page carries the substance. Index and file — the same metadata-first split the assembler and `read_realm` use.
- **Born on purpose.** A page is created before it is written and kept coherent; Otis opens one for a real subject, never for passing trivia.
- The reserved page is **born at meet-Otis** (created empty at open + Otis's first write at the wrap); a subject page is born whenever a subject earns one.

## How we'll know it works  [decided]

Not magic — model-driven writes can still over-jot. The safeguards are **degree + shape** (bounded, coherent pages) and, decisively, **visibility**: because the pages are readable, junk is **catchable and prunable**. An engaged user frowning at a cluttered `Who I'm thinking with` page is precisely the feedback loop the casual-chatbot memory never gets — and, like the persona, whether it works is proven by that real human use, not by us auditing notebooks from the outside.

## Open  [open]

- **When Otis writes, and what earns a page.** Exactly how and how often Otis updates a page — and where the line falls between a subject worth its own page and a passing mention — is **persona prose** (user-led), refined by hand as we author Otis, not paper-designed up front.
