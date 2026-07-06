import "../../styles/world_panels.css";
import { combine_into_dual_range_input } from "../../ui/dual_range_input";
import { read_expert_world_ids, write_expert_world_membership } from "../../storage/user_store";

export type Panel_id = "meadow" | "clouds";

type Field_of_type<T, V> = { [K in keyof T]: T[K] extends V ? K : never }[keyof T] & string;

interface Control_definition_base {
  label: string;
  panel: Panel_id;
  friendly: boolean;
  hint?: string;
}

export interface Number_control_definition<T> extends Control_definition_base {
  kind: "number";
  field: Field_of_type<T, number>;
  min: number;
  max: number;
  step: number;
  unit?: string;
  /** Multiplies the raw value for the readout only, so a stored factor reads as a real-world unit;
   *  the control still drives the raw value. */
  display_scale?: number;
}

export interface Checkbox_control_definition<T> extends Control_definition_base {
  kind: "checkbox";
  field: Field_of_type<T, boolean>;
}

export interface Select_control_definition<T> extends Control_definition_base {
  kind: "select";
  field: Field_of_type<T, string>;
  options: readonly string[];
}

export interface Dual_range_control_definition<T> extends Control_definition_base {
  kind: "dual_range";
  min_field: Field_of_type<T, number>;
  max_field: Field_of_type<T, number>;
  min: number;
  max: number;
  step: number;
  unit?: string;
  /** Multiplies the raw values for the readout only, so stored factors read as real-world units;
   *  the controls still drive the raw values. */
  display_scale?: number;
}

export type Panel_control_definition<T> =
  | Number_control_definition<T>
  | Checkbox_control_definition<T>
  | Select_control_definition<T>
  | Dual_range_control_definition<T>;

/** Widens a roster authored against a settings subset to a world's full settings type. Sound
 *  because the constraint runs in one direction only — the controls index nothing beyond the
 *  subset's own fields. */
export function widen_controls<Subset extends object, Full extends Subset>(
  controls: readonly Panel_control_definition<Subset>[],
): Panel_control_definition<Full>[] {
  return controls as unknown as Panel_control_definition<Full>[];
}

export interface World_panels_config<T extends object> {
  world_id: string;
  controls: readonly Panel_control_definition<T>[];
  initial_settings: T;
  apply_settings(next: T): void;
  on_set_running(running: boolean): void;
}

export interface World_panels {
  set_running(running: boolean): void;
  dispose(): void;
}

// Must equal --thumb-width on .world-panel__dual-range in the stylesheet; the resize math and
// the CSS that reserves thumb space both depend on this being the same value.
const dual_range_thumb_width_pixels = 14;

const text_entry_input_types = new Set(["text", "number", "search", "email", "url", "password", "tel"]);

function is_text_entry_target(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  return tag === "INPUT" && text_entry_input_types.has((target as HTMLInputElement).type);
}

function decimal_places(value: number): number {
  const text = String(value);
  const point_index = text.indexOf(".");
  return point_index === -1 ? 0 : Math.min(text.length - point_index - 1, 2);
}

/** The world's tuning UI: the Meadow and Clouds settings panels, the actions panel, and the
 *  `M`/`C`/`E` hotkeys. While the driver runs every settings control is disabled; the expert
 *  flag is read from and persisted to the current user per world. */
export function create_world_panels<T extends object>(
  host: HTMLElement,
  config: World_panels_config<T>,
): World_panels {
  const working_settings = { ...config.initial_settings } as unknown as Record<string, unknown>;
  let running = true;
  let expert = read_expert_world_ids().includes(config.world_id);

  const expert_only_rows: HTMLElement[] = [];
  const settings_inputs: (HTMLInputElement | HTMLSelectElement)[] = [];
  const pause_notes: HTMLElement[] = [];

  function apply(): void {
    config.apply_settings({ ...working_settings } as unknown as T);
  }

  function write_field(field: string, value: unknown): void {
    working_settings[field] = value;
    apply();
  }

  function format_value(raw: number, definition: { step: number; unit?: string; display_scale?: number }): string {
    const scale = definition.display_scale ?? 1;
    const decimals = decimal_places(definition.step * scale);
    return (raw * scale).toFixed(decimals);
  }

  function labelled_row(definition: Control_definition_base): { row: HTMLLabelElement; name: HTMLSpanElement } {
    const row = document.createElement("label");
    row.className = "world-panel__row";
    if (definition.hint) row.title = definition.hint;
    const name = document.createElement("span");
    name.className = "world-panel__label";
    name.textContent = definition.label;
    return { row, name };
  }

  function number_row(definition: Number_control_definition<T>): HTMLElement {
    const { row, name } = labelled_row(definition);
    const input = document.createElement("input");
    input.type = "range";
    input.min = String(definition.min);
    input.max = String(definition.max);
    input.step = String(definition.step);
    input.value = String(working_settings[definition.field]);
    const readout = document.createElement("span");
    readout.className = "world-panel__value";
    const update_readout = (): void => {
      readout.textContent = `${format_value(parseFloat(input.value), definition)}${definition.unit ?? ""}`;
    };
    update_readout();
    input.addEventListener("input", () => {
      write_field(definition.field, parseFloat(input.value));
      update_readout();
    });
    row.append(name, input, readout);
    settings_inputs.push(input);
    return row;
  }

  function checkbox_row(definition: Checkbox_control_definition<T>): HTMLElement {
    const { row, name } = labelled_row(definition);
    row.classList.add("world-panel__row--check");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = Boolean(working_settings[definition.field]);
    input.addEventListener("change", () => {
      write_field(definition.field, input.checked);
    });
    row.append(input, name);
    settings_inputs.push(input);
    return row;
  }

  function select_row(definition: Select_control_definition<T>): HTMLElement {
    const { row, name } = labelled_row(definition);
    const select = document.createElement("select");
    for (const option_value of definition.options) {
      const option = document.createElement("option");
      option.value = option_value;
      option.textContent = option_value;
      select.append(option);
    }
    select.value = String(working_settings[definition.field]);
    select.addEventListener("change", () => {
      write_field(definition.field, select.value);
    });
    row.append(name, select);
    settings_inputs.push(select);
    return row;
  }

  function dual_range_row(definition: Dual_range_control_definition<T>): HTMLElement {
    const { row, name } = labelled_row(definition);
    const pair = document.createElement("span");
    pair.className = "world-panel__dual-range";
    const build_half = (value: unknown): HTMLInputElement => {
      const input = document.createElement("input");
      input.type = "range";
      input.min = String(definition.min);
      input.max = String(definition.max);
      input.step = String(definition.step);
      input.value = String(value);
      settings_inputs.push(input);
      return input;
    };
    const min_input = build_half(working_settings[definition.min_field]);
    const max_input = build_half(working_settings[definition.max_field]);
    pair.append(min_input, max_input);
    combine_into_dual_range_input(min_input, max_input, dual_range_thumb_width_pixels);
    const readout = document.createElement("span");
    readout.className = "world-panel__value";
    const update_readout = (): void => {
      const min_text = format_value(parseFloat(min_input.value), definition);
      const max_text = format_value(parseFloat(max_input.value), definition);
      readout.textContent = `${min_text}–${max_text}${definition.unit ?? ""}`;
    };
    update_readout();
    const on_input = (): void => {
      working_settings[definition.min_field] = parseFloat(min_input.value);
      working_settings[definition.max_field] = parseFloat(max_input.value);
      apply();
      update_readout();
    };
    min_input.addEventListener("input", on_input);
    max_input.addEventListener("input", on_input);
    row.append(name, pair, readout);
    return row;
  }

  function build_row(definition: Panel_control_definition<T>): HTMLElement {
    switch (definition.kind) {
      case "number":
        return number_row(definition);
      case "checkbox":
        return checkbox_row(definition);
      case "select":
        return select_row(definition);
      case "dual_range":
        return dual_range_row(definition);
    }
  }

  function build_settings_panel(title: string, panel_id: Panel_id): HTMLElement {
    const panel = document.createElement("section");
    panel.className = `world-panel world-panel--${panel_id}`;
    panel.hidden = true;
    const heading = document.createElement("h2");
    heading.className = "world-panel__title";
    heading.textContent = title;
    const pause_note = document.createElement("p");
    pause_note.className = "world-panel__note";
    pause_note.textContent = "Pause to edit";
    pause_notes.push(pause_note);
    panel.append(heading, pause_note);
    for (const definition of config.controls) {
      if (definition.panel !== panel_id) continue;
      const row = build_row(definition);
      if (!definition.friendly) expert_only_rows.push(row);
      panel.append(row);
    }
    return panel;
  }

  const meadow_panel = build_settings_panel("Meadow", "meadow");
  const clouds_panel = build_settings_panel("Clouds", "clouds");

  const play_pause_button = document.createElement("button");
  play_pause_button.type = "button";
  play_pause_button.textContent = "Pause";
  play_pause_button.addEventListener("click", () => {
    set_running(!running);
  });

  const actions_panel = document.createElement("section");
  actions_panel.className = "world-panel world-panel--actions";
  actions_panel.hidden = true;
  actions_panel.append(play_pause_button);

  function apply_mode(): void {
    for (const row of expert_only_rows) {
      row.hidden = !expert;
    }
  }

  function apply_control_gating(): void {
    for (const input of settings_inputs) {
      input.disabled = running;
    }
    for (const note of pause_notes) {
      note.hidden = !running;
    }
  }

  function update_actions_visibility(): void {
    actions_panel.hidden = meadow_panel.hidden && clouds_panel.hidden;
  }

  function set_running(next: boolean): void {
    if (running === next) return;
    running = next;
    play_pause_button.textContent = running ? "Pause" : "Play";
    apply_control_gating();
    config.on_set_running(next);
  }

  function toggle_panel(panel: HTMLElement): void {
    panel.hidden = !panel.hidden;
    update_actions_visibility();
  }

  function toggle_expert(): void {
    expert = !expert;
    write_expert_world_membership(config.world_id, expert);
    apply_mode();
  }

  function handle_keydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return;
    if (is_text_entry_target(event.target)) return;
    const key = event.key.toLowerCase();
    if (key === "m") toggle_panel(meadow_panel);
    else if (key === "c") toggle_panel(clouds_panel);
    else if (key === "e") toggle_expert();
  }

  apply_mode();
  apply_control_gating();
  host.append(meadow_panel, clouds_panel, actions_panel);
  document.addEventListener("keydown", handle_keydown);

  return {
    set_running,
    dispose() {
      document.removeEventListener("keydown", handle_keydown);
      meadow_panel.remove();
      clouds_panel.remove();
      actions_panel.remove();
    },
  };
}
