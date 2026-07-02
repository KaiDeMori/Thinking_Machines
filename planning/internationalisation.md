# Internationalisation — translating the interface, not the conversation

How *Thinking Machines* speaks more than one language. This doc is the **implementation architecture** for the **Multi-language [decided]** decision in [technology.md](technology.md); read that section first — it owns the *what* (translate the interface only, `language_hint` is a soft nudge, **English** default and **German** the second locale). This doc owns the *how*.

Neighbours: [technology.md](technology.md) · [prompt_composition.md](prompt_composition.md) · [otis_notebook.md](otis_notebook.md) · [data_and_storage.md](data_and_storage.md).

## The two layers of "language", kept apart  [decided]

There are two different language concerns and they must not be merged:

1. **Interface language** — the static UI chrome (buttons, headings, labels). This is what we *translate*, into a fixed set of supported locales. Mechanical, global, the user flips it with one selector.
2. **How the person relates to language** — mother tongue, "I'm practising Spanish", "keep the field's jargon in English even when we speak German". This is **rich, per-person, and evolving**, so it is **not** an interface setting and **not** a stored field. It lives in Otis's notebook reserved page `Who I'm thinking with` as voice-calibration nuance (see [otis_notebook.md](otis_notebook.md)), held lightly and revised by Otis. We deliberately rejected an "ask the mother tongue" intake step — that is the rigid form-filling the notebook philosophy avoids.

The bridge between them is the **`language_hint`**: a single soft line in the system prompt telling Otis which language to *speak in* by default, while everything about *how to think* stays authored in English (see [prompt_composition.md](prompt_composition.md)).

## Why Otis is always instructed in English  [decided]

The persona prose (`Otis.md`, realms, intents) and all system instructions stay **English-only**, regardless of interface language. This is the capability-maximising choice, not a compromise:

- **Instructions and output language are different registers.** A model follows English instructions most reliably and still produces fluent output in any language; the reply language is a surface choice layered on top. Translating the system prompt would *degrade* instruction-following and add a translation-drift surface for no gain.
- **The persona would be diluted, not served, by translation.** Otis's voice is carefully authored; keeping one English persona and letting the model render it into the target language preserves more of Otis than N hand-translated personas kept in lock-step ever could.
- **Mixed-mode wants it this way.** An un-translated frame lets Otis switch languages fluidly mid-conversation when the user explores a foreign word or culture — exactly the behaviour the decision asks for.

So: **interface translated, conversation in whatever language the user converses in, instructions in English, `language_hint` chooses the default voice.**

## Roll our own — no i18n library  [decided]

The surface is small (UI chrome only) and the app is vanilla TS with no framework, so a framework-shaped i18n library (i18next, FormatJS, Lingui) is overkill. We build a tiny, fully type-safe catalog and own it. For dates and numbers we use the built-in `Intl` API directly, keyed off the active locale.

The architecture mirrors an existing pattern in the codebase: **theme**. `theme_application.ts` stores a display label and resolves it to a stable id (`resolve_theme_id`) at point of use, re-applied on every navigation. Locale works the same way.

### The seam

A small `src/localisation/` module (full word, no `i18n` numeronym):

- **`Locale_id`** and **`resolve_locale_id(stored_language)`** (`locale.ts`) — the stable id type (`"english"` | `"deutsch"`, **`english`** default) and the resolver, mirroring `resolve_theme_id`. The id is the **spelled-out language name** — a readable, language-neutral key, never an abbreviation; resolution normalises case/whitespace and matches a known id **exactly**, falling back to the default for anything else. A standard **BCP-47 tag** (`english → "en"`, `deutsch → "de"`) is derived via a small map wherever `Intl` (dates/numbers) or the `<html lang>` attribute needs one.
- **`UI_strings`** contract interface (`UI_strings_contract.ts`) — the **single source of truth**. Every field carries its **context note as a doc-comment** (where/how the string is used), which is precisely the "one file with context notes for translators" the decision calls for. The interface doubles as the compile-time completeness check.
- **One module per locale** (`UI_strings_english.ts`, `UI_strings_deutsch.ts`), each declared `satisfies UI_strings`. TypeScript then refuses to build if any locale omits a key — the "nothing half-translated" guarantee, for free.
- **`current_UI_strings(): UI_strings`** (`current_UI_strings.ts`) — reads the current user's resolved locale and returns the matching catalog. Pages do `const text = current_UI_strings()` then read `text.home.start_new_topic`: property access with full autocomplete, **no magic-string keys, no runtime lookup**.
- **`language_hint_for_locale(locale_id)`** (`language_hint.ts`) — derives the model-facing hint from the resolved locale, so the hint and the catalog flow from one source and the hint stops being coupled to button copy.

### Property access, and interpolation as typed functions

The catalog is accessed by **property**, not by string key, and any string needing a variable is a **typed function** in the contract — no `{placeholder}` parsing, no runtime format step, full type-safety at the call site:

```ts
// UI_strings_contract.ts — the translator's guide
export interface UI_strings {
  home: {
    /** Heading on the hub page; the app/persona name, usually left untranslated. */
    page_heading: string;
    /** Button that begins a new Topic from the hub. */
    start_new_topic: string;
    /** One shelf row: the Topic title plus its locale-formatted date. */
    shelf_entry: (title: string, created_at: Date) => string;
  };
}
```

### Context notes live once, in English, and are never translated  [decided]

The context notes are doc-comments on the **contract interface only**. The per-locale modules are pure value objects — values, no comments — so the notes have exactly one home, in English, on the contract. This is deliberate and matters in two ways:

- **No redundancy, and — the real point — no drift.** There is no per-locale copy of a note to fall out of sync, because there is only ever one note. Translating the notes into each language would be redundant (mildly bad) and a standing drift surface where a note and its string could disagree (much worse).
- **Notes are input to generation, never output of it.** English is the reference locale. To produce another language we feed the model the contract (its English notes, as the brief) **plus** the English values, and ask for the new language's **values only**. The notes are *read to disambiguate*, never translated. Separating "what each string is for" (contract, English, stable) from "what it says in language X" (locale module, values) is exactly what makes "translate the values, read the notes" fall out for free.

### Reactivity: render-time, no global store  [decided]

The router already re-runs each page's render on navigation and calls `apply_current_user_theme()` every time, so resolving the locale **at render time** is all that's needed — a language change shows up on the next render, exactly like theme. The one place that needs instant feedback (the language control on the configuration / appearance page) simply re-invokes its own render after the change. No observer machinery, no reactive store.

### Safety

UI chrome is our own text set via `.textContent` (the existing pattern), so there is nothing to sanitise. The DOMPurify path stays reserved for model output; it is not involved here.

## How we'll build it — the steps  [decided]

Sequenced so the seam proves out before any page churns, and so no page is ever half-translated.

1. **This planning doc** — lock the architecture on paper (done by this file); cross-linked from the **Multi-language [decided]** section in [technology.md](technology.md).
2. **Build the core seam only.** `Locale_id` + `resolve_locale_id`, the `UI_strings` contract, English + German catalogs (scaffolded — a few keys may start identical), `current_UI_strings`, `language_hint_for_locale`. Rewire `otis_user_context` and the onboarding `language_step` onto the stable locale id (the selector writes `"english"`/`"deutsch"`). Land it with `tsc`, `npm test`, and `npm run build` green and **zero page changes** — the seam is validated in isolation.
3. **Migrate page by page**, English and German authored **together** so nothing is ever half-translated. Start with the hub (`home_page`) and onboarding, then the rest. Each page moves from inline literals to `current_UI_strings()`; bare `toLocaleDateString()` and similar become locale-aware `Intl` calls keyed off the locale id.
4. **Make the selector a real configuration control.** It already exists in onboarding; surface the **prominent** language selector on the configuration / appearance page (per the decision), with the local re-render for instant feedback.

The "willing to change existing code" budget is spent almost entirely in **step 2**, on the `language`-field unification (display label → stable id behind a resolver). It is small, contained, and makes everything downstream cleaner.

## Locale-first onboarding  [decided]

Because every onboarding screen after it is localised, the language must be the **first** thing a new user picks — otherwise the rest would render in a guessed language. So the new-user flow is: **API key → language (a deliberately bare page, just the two language buttons) → theme → name → …**. Choosing a language **creates the new user's record up front, without a name**, and sets the language on it — there is no separate transient language slot. The record is **parked per-tab**: held by a `sessionStorage` pointer (`onboarding_user_id`) and **not** made the current user, so an in-progress (or abandoned) flow never disturbs whoever is currently chosen, here or in another tab. It becomes current only when the **name** step promotes it. Both `current_UI_strings()` (via `active_locale_id()`) and the theme resolve through the **effective current user** — `read_effective_current_user()`, the in-progress onboarding user while a flow runs, otherwise the chosen user — so the new user's picks take effect immediately and **bleed-free**. A reset on app open (`main.ts`) drops this tab's pointer, so an abandoned flow never resumes or leaks into a later session; the half-made record it leaves behind is harmless — no name means it is never chosen and never listed.

**Theme is no longer a special case.** Earlier, language and theme were asymmetric: the language was picked before any user record existed (hence a transient slot), while the theme was set on the record at the theme step — so when an existing user added another, the bare steps showed the **new** language but still the **previous** user's theme until the theme step ran. Now the record is created up front, so **language and theme are ordinary fields on the same parked record**, both applied through the effective current user. The asymmetry is gone: a new user sees their own language, then (one step later) their own theme, never the previous user's — and before the theme step the parked record simply falls back to the **default** theme.

The minimal **API key page** sits just before this flow: one header, the key field (placeholder `sk-ant-api03-…`), and a single **Test** button that is live only while the field holds a well-formed key (`is_well_formed_anthropic_api_key` — a first-pass guard against paste accidents; the network test is the real check). A successful test saves and proceeds at once. A returning user editing the key keeps a Back exit, so a failed/offline test can never strand them.

## The language selector  [decided]

The per-user language switch lives on the **Appearance page** (Configuration → Appearance), placed **first**, beside theme and visual representation — the natural home for per-user presentation choices, all stored as ids and applied live. Picking a language calls `update_current_user({ language })` and **re-renders the page in place**, so the whole surface flips language at once; everything else picks it up at its next render (the render-time model). The supported locales and their endonyms live once in `locale.ts` (`locale_options`), shared with the onboarding language step. The **Multi-language [decided]** note in [technology.md](technology.md) imagined a selector "on the main page"; a *more prominent* home-hub placement remains a possible later enhancement, but the Appearance page is the right V1 home (a configuration control, consistent with theme/visual).

## Open  [open]

- **Two user-facing edge strings are English-only.** When an Otis turn ends with only tool calls and no prose, what shows is chosen by the caller: (1) the **global default** is a neutral no-text notice — `"(Otis's reply contained no text.)"` (`otis_no_text_reply_notice` in `src/anthropic/anthropic_client_seam.ts`), not expected in normal use; (2) **only** the meet-Otis close substitutes the hand-off line — `"Let's go on, then."` (`meet_otis_continue_line` in `src/pages/onboarding/meet_otis_step.ts`), the doorway from "who are you?" into the situation step. Both want translation or a better solution (advance straight on, or steer Otis to always end on a spoken line); settle the hand-off one alongside the meet-Otis → situation seam.
- **The locale id form — resolved.** Ids are the spelled-out, lowercase, language-neutral keys `english`/`deutsch` (default `english`); `resolve_locale_id` matches a known id **exactly** — no abbreviations or regional tags (those fall back to the default). A standard **BCP-47 tag** is derived from the id via a small map (`english → "en"`, `deutsch → "de"`) wherever `Intl` (dates/numbers) or `<html lang>` needs one. The decision's intent (English default, German as the second locale) stands; regional variants, if ever wanted, are `language-REGION` BCP-47 tags through that same map — not planned.
- **The `language_hint` phrasing.** It is a soft, model-facing line framed as the **preferred reply language** (the language the user wants to be answered in — never nationality or culture), kept as the English language name like the rest of Otis's English instructions. If Otis ever drifts to English on a non-English turn, the fix is the placement/wording of that one line (it sits mid-system-prompt, inside `user_context`) — tuned by hand, not by translating anything.
- **Theme & visual-representation option labels — resolved.** These used to double as their stored value; they are now stored as a **stable id** and shown with a separately-localised label (`appearance.theme_options` keyed by theme id, `appearance.visual_none_label`; the representations' own proper names — Soki, Hypa — stay untranslated). `resolve_theme_id` and `resolve_visual_representation` accept both the new ids and the legacy stored labels, so existing users are unaffected. This was the display-label/stored-id split the locale already used, applied to theme and visual representation.
- **German authored prose is first-pass (SQ1.3).** The longer authored strings — the onboarding intro paragraphs, the welcome copy, the whimsical greeting, the four Topic-start intent questions — were translated as a working draft to keep both catalogs complete (never half-translated). They await the native-speaker review; the English remains the reference, and the context notes guide any re-translation. The intent questions reached the catalog last: they had been hard-coded English on `available_intents`, bypassing the seam, until migrated onto `topic_start.intent_questions` keyed by `intent_id` (the same stable-id→localised-label pattern as theme).
