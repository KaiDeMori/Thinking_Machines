import "../styles/appearance_controls.css";
import { current_UI_strings, type UI_strings } from "../localisation/current_UI_strings";
import { read_effective_current_user, update_effective_current_user } from "../storage/user_store";
import { apply_current_user_theme, resolve_theme_id, theme_option_lines } from "../theme/theme_application";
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
import { render_markdown_to_safe_html } from "../markdown/render_markdown";
import example_markdown from "../../example_text.md?raw";

export function build_appearance_controls(): HTMLElement {
  const container = document.createElement("div");
  container.className = "appearance-controls";
  const text = current_UI_strings();

  const apply_live = () => {
    apply_current_user_theme();
    apply_current_user_font();
  };

  const theme_group = build_choice_row(
    theme_option_lines.flatMap((line, line_index) =>
      line.map((id, index) => ({
        id,
        label: text.appearance.theme_options[id],
        starts_new_line: line_index > 0 && index === 0,
      })),
    ),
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
    labelled_group(text.appearance.theme_heading, theme_group),
    labelled_group(text.appearance.reading_font_heading, reading_control),
    labelled_group(text.appearance.code_font_heading, code_control),
    labelled_group(text.appearance.size_heading, size_group),
  );
  return container;
}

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

function labelled_group(heading_text: string, control: HTMLElement): HTMLElement {
  const group = document.createElement("div");
  const heading = document.createElement("h2");
  heading.textContent = heading_text;
  group.append(heading, control);
  return group;
}

interface Choice {
  readonly id: string;
  readonly label: string;
  readonly css_font_family?: string;
  readonly check_font_name?: string;
  readonly starts_new_line?: boolean;
}

function build_choice_row(
  choices: readonly Choice[],
  selected_id: string,
  on_select: (id: string) => void,
): HTMLDivElement {
  const row = document.createElement("div");
  const buttons = new Map<string, HTMLButtonElement>();

  const reflect = (chosen_id: string) => {
    for (const [id, button] of buttons) button.classList.toggle("selected", id === chosen_id);
  };

  for (const choice of choices) {
    if (choice.starts_new_line) row.append(document.createElement("br"));
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = choice.label;
    if (choice.css_font_family) button.style.fontFamily = choice.css_font_family;
    if (choice.check_font_name) button.dataset.checkFontName = choice.check_font_name;
    button.classList.toggle("selected", choice.id === selected_id);
    button.addEventListener("click", () => {
      on_select(choice.id);
      reflect(choice.id);
    });
    buttons.set(choice.id, button);
    row.append(button);
  }

  prune_unavailable_font_buttons(row);
  if (choices.some((choice) => choice.css_font_family)) row.classList.add("appearance-mixed-font-row");
  return row;
}

function prune_unavailable_font_buttons(row: HTMLElement): void {
  const prune = () => {
    for (const button of Array.from(row.querySelectorAll<HTMLButtonElement>("button[data-check-font-name]"))) {
      if (button.classList.contains("selected")) continue;
      if (!is_named_font_available(button.dataset.checkFontName ?? "")) button.remove();
    }
  };
  const fonts = document.fonts as FontFaceSet | undefined;
  if (fonts?.ready) void fonts.ready.then(prune);
}

function availability_check_name(option: { is_browser_default?: boolean; display_name?: string }): string | undefined {
  if (option.is_browser_default || !option.display_name) return undefined;
  if (bundled_font_families.includes(option.display_name)) return undefined;
  return option.display_name;
}

function build_reading_font_control(text: UI_strings, apply_live: () => void): HTMLElement {
  const wrapper = document.createElement("div");
  const fonts_row = document.createElement("div");
  fonts_row.className = "appearance-font-options";

  const stored_reading_font = read_effective_current_user()?.reading_font ?? default_reading_font_id;
  let active_category = reading_font_category(stored_reading_font);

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
