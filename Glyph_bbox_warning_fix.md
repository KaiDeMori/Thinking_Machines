# Glyph bbox warning fix

> **Status: out of scope (parked).** This is a harmless, Firefox-only, devtools-only warning with no effect on rendering or on what a user sees. It is documented here so the fix is ready if we ever decide a clean console is worth the extra tooling, but it is **not** scheduled work. Nothing in the app or build depends on it.

## Symptom

When the app is opened in Firefox, the console shows one warning per affected face:

```
downloadable font: Glyph bbox was incorrect (glyph ids [<a list of glyph ids>])
```

The warnings come only from the **DejaVu** families (DejaVu Serif, DejaVu Sans, DejaVu Sans Mono). Atkinson Hyperlegible and Fira Code do not trigger them. Chrome and Safari load the same fonts silently.

## Root cause

The warning is emitted by **Firefox's OpenType Sanitizer (OTS)**, which validates every downloadable font before use. In a TrueType `glyf` table, each glyph stores its own bounding box (`xMin` / `yMin` / `xMax` / `yMax`). In the DejaVu source `.ttf` files, those stored boxes do not match the actual glyph outlines. OTS detects the mismatch, **recomputes the correct bounding box itself**, renders the glyph normally, and logs the warning.

Key consequences:

- **Rendering is correct and unaffected.** OTS has already fixed the boxes in memory by the time the glyph is drawn.
- **It is a warning, not an error.** Nothing fails to load.
- **Firefox-only / devtools-only.** A normal user never sees it.

### Why it reaches us through the woff2 pipeline

We self-host the fonts and serve them as `.woff2`, produced by `scripts/convert_ttf_fonts_to_woff2.mjs` (via `@napi-rs/ttf2woff2`). WOFF2 is a **lossless Brotli wrapper** around the exact same outline and `glyf` data — the conversion does not touch glyph bounding boxes. So the stale boxes baked into DejaVu's source TTFs are carried through faithfully into the woff2 files we ship. The bad data originates upstream in the DejaVu TTFs; our pipeline merely preserves it. This is a long-standing, well-known quirk of the DejaVu font family.

The affected faces are exactly the DejaVu entries registered in `src/fonts/bundled_fonts.ts` (DejaVu Serif / Sans / Sans Mono, regular + bold + italic/oblique variants).

## The fix (if we ever do it)

The fix is a **one-time regeneration of the DejaVu source TTFs with recomputed bounding boxes**, after which our existing woff2 conversion produces clean files. No app or runtime code changes are needed.

### Tooling prerequisite

The clean, canonical tool is **fontTools** (Python). It is **not currently installed** on this machine — Python 3.12.1 is present, but the `fonttools` package is not. Installing it (globally or, preferably, into a project-local virtualenv) is the only added dependency, and it is needed only for this offline regeneration step, never at build or runtime.

When `TTFont` saves a font it recomputes glyph bounding boxes by default (`recalcBBoxes=True`), so a plain load-and-save round-trip is sufficient to correct them.

### Steps

1. **Install fontTools** (prefer a throwaway / project-local venv so nothing global changes):
   - create and activate a venv, then `pip install fonttools`.

2. **Round-trip every DejaVu source TTF** under `public/fonts/DejaVu/ttf/`, overwriting each in place with a bbox-corrected version. Conceptually, for each file:

   ```python
   from fontTools.ttLib import TTFont

   font = TTFont(path)   # recalcBBoxes=True is the default
   font.save(path)       # save recomputes the glyf bounding boxes
   ```

   Apply this to all DejaVu `.ttf` files (the same set listed in `bundled_fonts.ts`; doing the whole `ttf/` folder is simplest and harmless).

3. **Delete the stale woff2 output** for DejaVu: remove `public/fonts/DejaVu/woff2/*.woff2`. The conversion script treats an empty `woff2/` folder (a lone keep-file is ignored) as the signal to re-convert that family; a populated folder is left untouched.

4. **Regenerate the woff2 files:**

   ```
   node scripts/convert_ttf_fonts_to_woff2.mjs
   ```

5. **Rebuild and redeploy:**

   ```
   npm run build
   ```

   then upload `dist/` to the server (same SFTP flow as the rest of the app).

### Verification

- Open the app in **Firefox** and confirm the `Glyph bbox was incorrect` warnings are gone from the console.
- Confirm DejaVu text still renders correctly (it should be visually identical — only the stored bounding boxes changed, not the outlines).
- Optionally diff file sizes: the corrected woff2 files should be essentially the same size as before.

## Scope notes

- This affects only the **DejaVu** families. Leave Atkinson Hyperlegible and Fira Code untouched.
- The change is to **committed source font assets** (`public/fonts/DejaVu/...`), not to app code or the build config.
- Because it adds a Python/fontTools step to the (already manual, opt-in) font-regeneration workflow, it should be done deliberately in a dedicated pass — not folded into unrelated work.
