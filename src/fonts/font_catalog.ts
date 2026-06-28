// The fonts a user can choose, and the named size steps. Like the theme, each choice is stored as a
// stable id on the user record and resolved to a CSS value at use. There are two separate font roles:
// the reading font drives `--font-body` (prose), the code font drives `--font-mono` (`code`/`pre`).
// The user picks family + size only — weight, italic, and heading sizing are the renderer's job.
// Monospace fonts deliberately live in the Legibility category (not a category of their own), so the
// word "mono" never appears as a reading choice; its one home is the separate code font. See
// planning/M3_TBD.md.

export type Font_category = "serif" | "sans" | "legibility";

// The category buttons, in display order. Each is rendered in its own font in the UI (show, not tell).
export const font_categories: readonly Font_category[] = ["serif", "sans", "legibility"];

// The generic stacks behind the "browser default" choices. The sans and mono ones match the tokens in
// theme_tokens.css, so "browser default" reproduces today's look exactly; the serif one is new.
const system_sans = `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
const system_serif = `ui-serif, Georgia, Cambria, "Times New Roman", Times, serif`;
const system_mono = `ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace`;

export interface Reading_font_option {
  readonly id: string;
  readonly category: Font_category;
  // The font's own proper name, shown verbatim and never translated. Absent for the per-category
  // "browser default" option, whose label comes from the localised UI strings instead.
  readonly display_name?: string;
  readonly is_browser_default?: boolean;
  // Applied to `--font-body` when chosen. Always ends in a generic, so an uninstalled named font
  // falls back safely rather than vanishing.
  readonly css_font_family: string;
}

export interface Code_font_option {
  readonly id: string;
  readonly display_name?: string;
  readonly is_browser_default?: boolean;
  readonly css_font_family: string;
}

export interface Size_step {
  readonly id: string;
  // Applied to the root font-size as a percentage of the browser/OS default, so the user's own
  // accessibility setting is respected and everything sized in rem/em scales from it.
  readonly root_percent: number;
}

export const reading_font_options: readonly Reading_font_option[] = [
  { id: "serif_default", category: "serif", is_browser_default: true, css_font_family: system_serif },
  { id: "dejavu_serif", category: "serif", display_name: "DejaVu Serif", css_font_family: `"DejaVu Serif", ${system_serif}` },

  { id: "sans_default", category: "sans", is_browser_default: true, css_font_family: system_sans },
  { id: "dejavu_sans", category: "sans", display_name: "DejaVu Sans", css_font_family: `"DejaVu Sans", ${system_sans}` },

  // Legibility — the curated "special, highly-readable" set, including the monospace fonts by design.
  { id: "atkinson", category: "legibility", display_name: "Atkinson Hyperlegible", css_font_family: `"Atkinson Hyperlegible", ${system_sans}` },
  { id: "fira_code", category: "legibility", display_name: "Fira Code", css_font_family: `"Fira Code", ${system_mono}` },
  { id: "dejavu_sans_mono", category: "legibility", display_name: "DejaVu Sans Mono", css_font_family: `"DejaVu Sans Mono", ${system_mono}` },
];

export const code_font_options: readonly Code_font_option[] = [
  { id: "mono_default", is_browser_default: true, css_font_family: system_mono },
  { id: "fira_code", display_name: "Fira Code", css_font_family: `"Fira Code", ${system_mono}` },
  { id: "dejavu_sans_mono", display_name: "DejaVu Sans Mono", css_font_family: `"DejaVu Sans Mono", ${system_mono}` },
];

export const size_steps: readonly Size_step[] = [
  { id: "small", root_percent: 90 },
  { id: "medium", root_percent: 100 },
  { id: "large", root_percent: 120 },
  { id: "jumbo", root_percent: 150 },
];

export const default_reading_font_id = "sans_default";
export const default_code_font_id = "mono_default";
export const default_size_id = "medium";

// The self-hosted (bundled) font families — registered at startup from public/fonts/ (see
// src/fonts/bundled_fonts.ts). These are always available, so the picker never subjects them to the
// availability check. Any future family NOT listed here is treated as "show only if the user has it
// installed".
export const bundled_font_families: readonly string[] = [
  "Atkinson Hyperlegible",
  "Fira Code",
  "DejaVu Serif",
  "DejaVu Sans",
  "DejaVu Sans Mono",
];

function reading_font_by_id(stored: string | null | undefined): Reading_font_option {
  return (
    reading_font_options.find((option) => option.id === stored) ??
    reading_font_options.find((option) => option.id === default_reading_font_id)!
  );
}

export function resolve_reading_font_css(stored: string | null | undefined): string {
  return reading_font_by_id(stored).css_font_family;
}

export function reading_font_category(stored: string | null | undefined): Font_category {
  return reading_font_by_id(stored).category;
}

export function resolve_code_font_css(stored: string | null | undefined): string {
  return (
    code_font_options.find((option) => option.id === stored) ??
    code_font_options.find((option) => option.id === default_code_font_id)!
  ).css_font_family;
}

export function resolve_size_percent(stored: string | null | undefined): number {
  return (size_steps.find((step) => step.id === stored) ?? size_steps.find((step) => step.id === default_size_id)!).root_percent;
}

// Whether a named font is actually usable in this browser, via the width-comparison technique: a
// probe string rendered in the candidate (with a generic fallback) measures differently from the same
// string in the bare generic only when the candidate is genuinely present. Browser-only; returns
// false where measurement is unavailable (e.g. jsdom in tests), which simply hides named fonts there.
// Webfonts (Atkinson) report correctly once loaded — callers should await document.fonts.ready first.
const availability_probe = "mmmmmwwwwwiiiiilllll0123456789MWil";
const availability_generics: readonly string[] = ["serif", "sans-serif", "monospace"];

export function is_named_font_available(font_name: string): boolean {
  try {
    const context = document.createElement("canvas").getContext("2d");
    if (!context) return false;
    return availability_generics.some((generic) => {
      context.font = `72px ${generic}`;
      const baseline = context.measureText(availability_probe).width;
      context.font = `72px "${font_name}", ${generic}`;
      return context.measureText(availability_probe).width !== baseline;
    });
  } catch {
    return false;
  }
}
