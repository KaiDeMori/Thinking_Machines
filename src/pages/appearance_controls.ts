import { current_UI_strings, type UI_strings } from "../localisation/current_UI_strings";
import { read_effective_current_user, update_effective_current_user } from "../storage/user_store";
import { apply_current_user_theme, resolve_theme_id } from "../theme/theme_application";
import { apply_current_user_font } from "../fonts/font_application";
import {
  bundled_font_families,
  code_font_options,
  default_code_font_id,
  default_reading_font_id,
  default_size_id,
  font_categories,
  is_named_font_available,
  reading_font_category,
  reading_font_options,
  size_steps,
  type Font_category,
} from "../fonts/font_catalog";
import { theme_option_ids } from "./appearance_options";
import { render_markdown_to_safe_html } from "../markdown/render_markdown";
import example_markdown from "../../example_text.md?raw";

// The shared appearance controls — theme, reading font, code font, and text size. Reused identically
// by the onboarding appearance step and the Config → Appearance page, where build_appearance_layout
// places them in the left rail beside the live preview. Every change writes through the effective
// current user and re-applies theme + fonts to the document root, so the whole surface — including the
// preview, which inherits from that root — updates instantly. The user chooses family + size only —
// weight/italic/headings are the renderer's job. See planning/M3_TBD.md.
export function build_appearance_controls(): HTMLElement {
  const container = document.createElement("div");
  container.className = "appearance-controls";
  const text = current_UI_strings();

  const apply_live = () => {
    apply_current_user_theme();
    apply_current_user_font();
  };

  const theme_group = build_choice_row(
    theme_option_ids.map((id) => ({ id, label: text.appearance.theme_options[id] })),
    resolve_theme_id(read_effective_current_user()?.theme ?? null),
    (id) => {
      update_effective_current_user({ theme: id });
      apply_live();
    },
  );

  const reading_control = build_reading_font_control(text, apply_live);
  const code_control = build_code_font_control(text, apply_live);

  const size_labels = text.appearance.size_step_labels as Record<string, string>;
  const size_group = build_choice_row(
    size_steps.map((step) => ({ id: step.id, label: size_labels[step.id] })),
    read_effective_current_user()?.font_size ?? default_size_id,
    (id) => {
      update_effective_current_user({ font_size: id });
      apply_live();
    },
  );

  container.append(
    labelled_group(text.appearance.theme_heading, theme_group, "appearance-theme"),
    labelled_group(text.appearance.reading_font_heading, reading_control, "appearance-reading-font"),
    labelled_group(text.appearance.code_font_heading, code_control, "appearance-code-font"),
    labelled_group(text.appearance.size_heading, size_group, "appearance-size"),
  );
  return container;
}

// The two-column appearance layout: a left rail of the given controls beside the live preview. The
// preview is the real render path (render_markdown_to_safe_html over example_text.md), so what the
// user sees is exactly what a reply will look like; it deliberately includes a small code block so the
// code font's effect is visible. It is placed first in the source so that when the layout collapses to
// a single column on narrow screens it sits on top — immediately visible — rather than buried beneath
// the controls; on wide screens the grid moves it to the right, where it sticks in view as the rail
// scrolls (see the .appearance-layout rules in app.css).
export function build_appearance_layout(rail_children: readonly Node[]): HTMLElement {
  const layout = document.createElement("div");
  layout.className = "appearance-layout";

  const preview = document.createElement("div");
  preview.className = "otis-reply appearance-preview";
  preview.innerHTML = render_markdown_to_safe_html(example_markdown);

  const rail = document.createElement("div");
  rail.className = "appearance-rail";
  rail.append(...rail_children);

  layout.append(preview, rail);
  return layout;
}

// Wraps a setting's control under its heading in a labelled group, so assistive tech announces which
// setting a row of option buttons belongs to (the same role="group" pattern the thinking-visual
// buttons use). One appearance component is on screen at a time, so the fixed ids stay unique.
function labelled_group(heading_text: string, control: HTMLElement, heading_id: string): HTMLElement {
  const group = document.createElement("div");
  group.setAttribute("role", "group");
  group.setAttribute("aria-labelledby", heading_id);
  const heading = document.createElement("h2");
  heading.id = heading_id;
  heading.textContent = heading_text;
  group.append(heading, control);
  return group;
}

interface Choice {
  readonly id: string;
  readonly label: string;
  // When set, the button renders its own label in this font — the category and font choices show
  // themselves (serif in serif, a named font in that font).
  readonly css_font_family?: string;
  // The font name to availability-check after fonts load; the button is pruned if it is not present.
  // Omitted for fonts that are always there (browser defaults and bundled fonts).
  readonly check_font_name?: string;
}

// A row of mutually-exclusive option buttons, reflecting the selection via aria-pressed.
function build_choice_row(
  choices: readonly Choice[],
  selected_id: string,
  on_select: (id: string) => void,
): HTMLDivElement {
  const row = document.createElement("div");
  const buttons = new Map<string, HTMLButtonElement>();

  const reflect = (chosen_id: string) => {
    for (const [id, button] of buttons) button.setAttribute("aria-pressed", String(id === chosen_id));
  };

  for (const choice of choices) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = choice.label;
    if (choice.css_font_family) button.style.fontFamily = choice.css_font_family;
    if (choice.check_font_name) button.dataset.checkFontName = choice.check_font_name;
    button.setAttribute("aria-pressed", String(choice.id === selected_id));
    button.addEventListener("click", () => {
      on_select(choice.id);
      reflect(choice.id);
    });
    buttons.set(choice.id, button);
    row.append(button);
  }

  prune_unavailable_font_buttons(row);
  // A row whose buttons each show their own label in a different font gets a hook for the CSS that
  // top-aligns them: as inline-blocks they would otherwise align by text baseline, which offsets
  // equal-height boxes by each font's differing baseline and makes them jump a pixel or two when
  // switching category. Scoped to these rows so baseline layout stays normal everywhere else.
  if (choices.some((choice) => choice.css_font_family)) row.classList.add("appearance-mixed-font-row");
  return row;
}

// After the browser has settled its font loads, remove any button whose checked font is not genuinely
// available — but never the currently-selected one (so an active choice is never stranded with no
// pressed button), and never a browser-default or bundled font (those carry no check name). Where the
// fonts API is missing (e.g. jsdom in tests) nothing is pruned.
function prune_unavailable_font_buttons(row: HTMLElement): void {
  const prune = () => {
    for (const button of Array.from(row.querySelectorAll<HTMLButtonElement>("button[data-check-font-name]"))) {
      if (button.getAttribute("aria-pressed") === "true") continue;
      if (!is_named_font_available(button.dataset.checkFontName ?? "")) button.remove();
    }
  };
  const fonts = document.fonts as FontFaceSet | undefined;
  if (fonts?.ready) void fonts.ready.then(prune);
}

// The availability check applies only to fonts that rely on the user having them installed. The
// per-category "browser default" and any bundled (self-hosted) font are always present, so they are
// never checked or pruned — this keeps the Legibility category's anchor (Atkinson) guaranteed
// present regardless of load timing.
function availability_check_name(option: { is_browser_default?: boolean; display_name?: string }): string | undefined {
  if (option.is_browser_default || !option.display_name) return undefined;
  if (bundled_font_families.includes(option.display_name)) return undefined;
  return option.display_name;
}

// Reading font: a row of category buttons (each rendered in its category's font) and, beneath, the
// available fonts in the selected category (each rendered in itself). Switching category immediately
// activates that category's font — its remembered pick from earlier this session, or its first option
// — so a button is always pressed and the preview updates at once (no dead "nothing selected" state).
// The per-category memory is in-session only; only the active reading_font is persisted.
function build_reading_font_control(text: UI_strings, apply_live: () => void): HTMLElement {
  const wrapper = document.createElement("div");
  const fonts_row = document.createElement("div");
  fonts_row.className = "appearance-font-options";

  const stored_reading_font = read_effective_current_user()?.reading_font ?? default_reading_font_id;
  let active_category = reading_font_category(stored_reading_font);

  // Remembers the font last chosen in each category this session, so returning to a category restores
  // that pick rather than snapping back to its first option. Seeded with the stored font for its own
  // category; never persisted (a reload starts fresh from the stored reading_font).
  const remembered_by_category = new Map<Font_category, string>([[active_category, stored_reading_font]]);

  const first_font_in = (category: Font_category): string =>
    reading_font_options.find((option) => option.category === category)!.id;

  const select_reading_font = (id: string) => {
    remembered_by_category.set(active_category, id);
    update_effective_current_user({ reading_font: id });
    apply_live();
  };

  const render_fonts = () => {
    const selected = remembered_by_category.get(active_category) ?? first_font_in(active_category);
    const choices: Choice[] = reading_font_options
      .filter((option) => option.category === active_category)
      .map((option) => ({
        id: option.id,
        label: option.is_browser_default ? text.appearance.browser_default_label : option.display_name ?? "",
        css_font_family: option.css_font_family,
        check_font_name: availability_check_name(option),
      }));
    fonts_row.replaceChildren(build_choice_row(choices, selected, select_reading_font));
  };

  const category_row = build_choice_row(
    font_categories.map((category) => ({
      id: category,
      label: text.appearance.font_category_labels[category],
      css_font_family: category_preview_font(category),
    })),
    active_category,
    (category) => {
      active_category = category as Font_category;
      select_reading_font(remembered_by_category.get(active_category) ?? first_font_in(active_category));
      render_fonts();
    },
  );

  render_fonts();
  wrapper.append(category_row, fonts_row);
  return wrapper;
}

// Code font: a single row of monospace options (browser default + named), each rendered in itself.
function build_code_font_control(text: UI_strings, apply_live: () => void): HTMLElement {
  const selected = read_effective_current_user()?.code_font ?? default_code_font_id;
  return build_choice_row(
    code_font_options.map((option) => ({
      id: option.id,
      label: option.is_browser_default ? text.appearance.browser_default_label : option.display_name ?? "",
      css_font_family: option.css_font_family,
      check_font_name: availability_check_name(option),
    })),
    selected,
    (id) => {
      update_effective_current_user({ code_font: id });
      apply_live();
    },
  );
}

function category_preview_font(category: Font_category): string {
  if (category === "serif") return "serif";
  if (category === "sans") return "sans-serif";
  return `"Atkinson Hyperlegible", sans-serif`;
}
