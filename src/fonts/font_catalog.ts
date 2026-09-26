export type Font_category = "serif" | "sans" | "legibility";

export const font_categories: readonly Font_category[] = ["serif", "sans", "legibility"];

// The bundled emoji font sits ahead of the generic family in every stack, so an emoji the system's own emoji font lacks still renders, and every emoji renders alike on every system.
const emoji_fallback = `"Noto Color Emoji"`;
const system_sans = `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, ${emoji_fallback}, sans-serif`;
const system_serif = `ui-serif, Georgia, Cambria, "Times New Roman", Times, ${emoji_fallback}, serif`;
const system_mono = `ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", ${emoji_fallback}, monospace`;

export interface Reading_font_option {
  readonly id: string;
  readonly category: Font_category;
  readonly display_name?: string;
  readonly is_browser_default?: boolean;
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
  readonly root_percent: number;
}

export const reading_font_options: readonly Reading_font_option[] = [
  { id: "serif_default", category: "serif", is_browser_default: true, css_font_family: system_serif },
  { id: "dejavu_serif", category: "serif", display_name: "DejaVu Serif", css_font_family: `"DejaVu Serif", ${system_serif}` },

  { id: "sans_default", category: "sans", is_browser_default: true, css_font_family: system_sans },
  { id: "dejavu_sans", category: "sans", display_name: "DejaVu Sans", css_font_family: `"DejaVu Sans", ${system_sans}` },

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

export const bundled_font_families: readonly string[] = [
  "Atkinson Hyperlegible",
  "Fira Code",
  "DejaVu Serif",
  "DejaVu Sans",
  "DejaVu Sans Mono",
  "Noto Color Emoji",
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

export function resolve_reading_font_id(stored: string): string | undefined {
  return reading_font_options.find((option) => option.id === stored)?.id;
}

export function resolve_code_font_id(stored: string): string | undefined {
  return code_font_options.find((option) => option.id === stored)?.id;
}

export function resolve_size_id(stored: string): string | undefined {
  return size_steps.find((step) => step.id === stored)?.id;
}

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
