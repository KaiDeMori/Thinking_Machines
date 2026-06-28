# M3 — to be done (deferred polish)

M3 (the experience layer) is built and verified; these are the polish items we deliberately **moved out** so M4 could start. This is a **backlog, not a milestone** — pull from it whenever the moment is right. See [roadmap_and_milestones.md](roadmap_and_milestones.md). Ideas also collect in the repo-root `notes.md`.

## Themes

- **Three new themes, added in one go:**
  - **minimal black-on-white** (positive-bias) — true white `#FFF`, true black `#000`.
  - **minimal white-on-black** (negative-bias) — true black `#000`, true white `#FFF`.
  - **ancient** — currently named only in a code comment and falling back to the default; build it for real.
  - The two minimal ones are intended to be the **first** options in the list.
- Themes are chosen on the **shared appearance step** (see *Reading comfort* and *The appearance step* below), alongside the fonts and size, with a live preview and an **OK** to continue.

## Reading comfort — fonts & size

Font is **its own axis, separate from the theme** (the type tokens `--font-body`, `--font-mono`, `--font-size-base` already live in the *shared* `:root` block of `theme_tokens.css`, identical across themes — just not user-controllable yet). Three small `Stored_user` fields — **reading font, code font, size** — applied by an `apply_current_user_font()` twin of `apply_current_user_theme()` on each navigation, resolved through the effective current user. The user picks **family + size only**; weight, italic, and heading sizing are applied *properly* by the renderer + CSS and are never user knobs.

- **Reading font** (`--font-body`) — three category buttons, **each rendered in its own font**: **Serif / Sans / Legibility**. Selecting one shows a **dropdown of the *available* fonts in that category** (each entry rendered in itself):
  - *Serif* / *Sans* — a "browser default" entry plus any hand-picked installed fonts.
  - *Legibility* — the curated "special, highly-readable" set: **Atkinson Hyperlegible** — **committed**; self-hosted web font under **SIL OFL 1.1** (verified: bundling/self-hosting is permitted — ship the `OFL.txt` license + copyright notice alongside the font files, don't sell it standalone, and don't rename it since we use it unmodified) — plus monospace fonts (**Fira Code**, **DejaVu Sans Mono**). There is **no "Monospace" category** by design — mono fonts live here, so the word "mono" never appears as a *reading* choice (it has exactly one home: the Code font). A child trying all three may meet Atkinson, then Fira Code — and a door might open.
  - *Availability:* a named font appears **only if actually installed** (a width-comparison check — CSS alone can't hide an unavailable option, it only falls back silently). "Browser default" (Serif/Sans) and the bundled Atkinson (Legibility) are always present, so a category is never empty.
- **Code font** (`--font-mono`) — a **separate, explicit** dropdown for the monospace font used in `code` / `pre`: "browser default" + installed mono picks (Fira Code, DejaVu Sans Mono). It is the **only** place "mono" is named — which is precisely what keeps it un-confusing. Present in the same step in **both** onboarding and config (no follow-magic; always explicit).
- **Size** — four buttons **small / medium / large / jumbo**, applied to the **root (`html`) font-size** so body text, headings, and code all scale proportionally (named steps, not pt/px — the audience has no layout vocabulary). Suggested steps as a **percentage of the browser/OS default** root size (so a user's own accessibility setting is respected and we scale from it): **small 90% · medium 100% · large 120% · jumbo 150%** — *medium = today's default look*. Easy to tune by feel against the live preview.
- **Code always stays monospace** regardless of the reading font: prose uses `--font-body`, code uses `--font-mono` — separate variables.

## The appearance step — live preview + OK (onboarding = Config → Appearance)

Theme + reading font + code font + size are chosen on **one shared appearance step**, identical in onboarding and on the Config → Appearance page (one component, no divergence). It shows a **live preview** — `example_text.md` rendered through the real markdown-it → DOMPurify → `.otis-reply` path — and every change applies **instantly as a CSS-variable update** (no re-render needed). A simple **"OK"** commits and continues.

`example_text.md` deliberately includes a **small, friendly Logo code block** (turtle graphics — almost plain English, and it draws a star), so the **Code font's effect is visible in the preview** and a curious newcomer can *see* what "code" even is — discovery, not intimidation.

## Visual representation

- **Show the mugshots in the selection UI.** Each visual representation has a prepared picker image (`public/visual_representations/{soki,hypa}/visual_representation_picker.avif`), but the selection step renders **text buttons only** right now. Show the image above each button (onboarding step and the Appearance page).

## Thinking visuals

- **Tune the authored copy** that drives the visuals — `src/thinking_visuals/prompts/*.md` (the salient-words instruction and the away invitation). Hand-tuned, by feel.
- **Away personalization** (location + notebook, via the quick Haiku call) stays a static invitation until its data lands with the notebook / `user_situation` (M4 / M5). The architecture is ready for it.

## i18n

- **German authored prose** native-speaker review — the onboarding intro/welcome copy, the whimsical theme/greeting labels, and the four Topic-start intent questions are a first-pass draft. Continuous craft, not a gate.
