import { combine_into_dual_range_input } from "../../ui/dual_range_input";
import { read_expert_world_ids, write_expert_world_membership } from "../../storage/user_store";

/** The panels' stylesheet, exported for the worlds to carry into their shadow roots. */
export { default as world_panels_styles } from "../../styles/world_panels.css?inline";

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
  /** Overrides the readout text for the raw value (the unit is still appended). */
  format?: (value: number) => string;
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
  /** Overrides the readout text per raw value (the unit is still appended to the max side). */
  format?: (value: number) => string;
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

/** A world-provided button, rendered in the actions panel unless it names a settings panel to
 *  live in. */
export interface World_panel_action {
  label: string;
  hint?: string;
  panel?: Panel_id;
  /** Stable id for toggling this button's visibility at runtime via `set_action_hidden`. */
  key?: string;
  /** Whether the button starts hidden. */
  hidden?: boolean;
  on_activate(): void;
}

/** A world-state switch rendered as a toggle button in a settings panel's actions row,
 *  independent of the settings object. Every toggle reads off when Author Mode is entered; the
 *  world resets its matching state itself in the on_author_mode_change handler. */
export interface World_panel_toggle {
  label: string;
  hint?: string;
  panel: Panel_id;
  on_change(active: boolean): void;
}

export interface World_panels_config<T extends object> {
  world_id: string;
  controls: readonly Panel_control_definition<T>[];
  initial_settings: T;
  apply_settings(next: T): void;
  /** Fired when panel UI visibility crosses between none and some — the Author Mode boundary. */
  on_author_mode_change(active: boolean): void;
  actions?: readonly World_panel_action[];
  toggles?: readonly World_panel_toggle[];
}

export interface World_panels {
  /** The panels currently visible, so a host can keep the tuning UI in place across a remount. */
  read_open_panels(): Panel_id[];
  open_panels(open: readonly Panel_id[]): void;
  /** Shows or hides a keyed action's button — a world reveals Update once a style is saved and
   *  hides it again on delete. */
  set_action_hidden(key: string, hidden: boolean): void;
  dispose(): void;
}

// Must equal --thumb-width on .world-panel__dual-range in the stylesheet; the resize math and
// the CSS that reserves thumb space both depend on this being the same value.
const dual_range_thumb_width_pixels = 16;

const text_entry_input_types = new Set(["text", "number", "search", "email", "url", "password", "tel"]);

function is_text_entry_target(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  return tag === "INPUT" && text_entry_input_types.has((target as HTMLInputElement).type);
}

/** The lab's readout rule: raw values read as they are, scaled values round to whole
 *  real-world units. */
function readout_text(
  raw: number,
  definition: { display_scale?: number; format?: (value: number) => string },
): string {
  if (definition.format) return definition.format(raw);
  return definition.display_scale === undefined ? String(raw) : String(Math.round(raw * definition.display_scale));
}

/** The world's tuning UI: the Meadow and Clouds settings panels, the actions panel (only when
 *  an action lives there), and the `M`/`C`/`E` hotkeys. Panel visibility crossing between none
 *  and some is the Author Mode boundary, reported via `on_author_mode_change`; every control
 *  applies live. The expert flag is read from and persisted to the current user per world. */
export function create_world_panels<T extends object>(
  host: HTMLElement | ShadowRoot,
  config: World_panels_config<T>,
): World_panels {
  const working_settings = { ...config.initial_settings } as unknown as Record<string, unknown>;
  let author_mode_active = false;
  let expert = read_expert_world_ids().includes(config.world_id);

  const expert_only_rows: HTMLElement[] = [];
  const settings_inputs: (HTMLInputElement | HTMLSelectElement)[] = [];
  const toggle_buttons: HTMLButtonElement[] = [];
  const keyed_action_buttons = new Map<string, HTMLButtonElement>();

  function apply(): void {
    config.apply_settings({ ...working_settings } as unknown as T);
  }

  function write_field(field: string, value: unknown): void {
    working_settings[field] = value;
    apply();
  }

  function labelled_row(definition: Control_definition_base, row_class: string): { row: HTMLLabelElement; name: HTMLSpanElement } {
    const row = document.createElement("label");
    row.className = row_class;
    if (definition.hint) row.title = definition.hint;
    const name = document.createElement("span");
    name.className = "world-panel__label";
    name.textContent = definition.label;
    return { row, name };
  }

  function number_row(definition: Number_control_definition<T>): HTMLElement {
    const { row, name } = labelled_row(definition, "world-panel__row");
    const input = document.createElement("input");
    input.type = "range";
    input.min = String(definition.min);
    input.max = String(definition.max);
    input.step = String(definition.step);
    input.value = String(working_settings[definition.field]);
    const readout = document.createElement("span");
    readout.className = "world-panel__value";
    const update_readout = (): void => {
      readout.textContent = `${readout_text(parseFloat(input.value), definition)}${definition.unit ?? ""}`;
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
    const { row, name } = labelled_row(definition, "world-panel__check");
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
    const { row, name } = labelled_row(definition, "world-panel__check");
    const select = document.createElement("select");
    select.className = "world-panel__select";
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
    const { row, name } = labelled_row(definition, "world-panel__row world-panel__row--region");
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
    const region = document.createElement("div");
    region.className = "world-panel__dual-range";
    region.append(min_input, max_input);
    combine_into_dual_range_input(min_input, max_input, dual_range_thumb_width_pixels);

    // The min/dash/max cells sit in fixed grid tracks rather than one right-aligned text run,
    // so a digit-count change in either number can never shift the dash — every row's dash
    // lands on the same track boundary, lining them up down the whole panel.
    const readout = document.createElement("span");
    readout.className = "world-panel__value world-panel__value--range";
    const min_display = document.createElement("span");
    min_display.className = "world-panel__value-min";
    const dash_display = document.createElement("span");
    dash_display.className = "world-panel__value-dash";
    dash_display.textContent = "–";
    const max_display = document.createElement("span");
    max_display.className = "world-panel__value-max";
    readout.append(min_display, dash_display, max_display);

    const update_readout = (): void => {
      min_display.textContent = readout_text(parseFloat(min_input.value), definition);
      max_display.textContent = `${readout_text(parseFloat(max_input.value), definition)}${definition.unit ?? ""}`;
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
    row.append(name, region, readout);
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

  function action_button(action: World_panel_action): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = action.label;
    if (action.hint) button.title = action.hint;
    if (action.hidden) button.hidden = true;
    if (action.key) keyed_action_buttons.set(action.key, button);
    button.addEventListener("click", () => action.on_activate());
    return button;
  }

  function toggle_button(toggle: World_panel_toggle): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = toggle.label;
    if (toggle.hint) button.title = toggle.hint;
    button.dataset.active = "false";
    button.addEventListener("click", () => {
      const next = button.dataset.active !== "true";
      button.dataset.active = String(next);
      toggle.on_change(next);
    });
    toggle_buttons.push(button);
    return button;
  }

  function build_settings_panel(title: string, panel_id: Panel_id): HTMLElement {
    const panel = document.createElement("section");
    panel.className = `world-panel world-panel--${panel_id}`;
    panel.hidden = true;
    const heading = document.createElement("h2");
    heading.className = "world-panel__title";
    heading.textContent = title;
    panel.append(heading);
    for (const definition of config.controls) {
      if (definition.panel !== panel_id) continue;
      const row = build_row(definition);
      if (!definition.friendly) expert_only_rows.push(row);
      panel.append(row);
    }
    const panel_toggles = (config.toggles ?? []).filter((toggle) => toggle.panel === panel_id);
    const panel_actions = (config.actions ?? []).filter((action) => action.panel === panel_id);
    if (panel_toggles.length + panel_actions.length > 0) {
      const actions_row = document.createElement("div");
      actions_row.className = "world-panel__actions-row";
      for (const toggle of panel_toggles) {
        actions_row.append(toggle_button(toggle));
      }
      for (const action of panel_actions) {
        actions_row.append(action_button(action));
      }
      panel.append(actions_row);
    }
    return panel;
  }

  const meadow_panel = build_settings_panel("Meadow", "meadow");
  const clouds_panel = build_settings_panel("Clouds", "clouds");

  const actions_panel_actions = (config.actions ?? []).filter((action) => action.panel === undefined);
  const actions_panel = actions_panel_actions.length > 0 ? build_actions_panel() : null;

  function build_actions_panel(): HTMLElement {
    const panel = document.createElement("section");
    panel.className = "world-panel world-panel--actions";
    panel.hidden = true;
    for (const action of actions_panel_actions) {
      panel.append(action_button(action));
    }
    return panel;
  }

  function apply_mode(): void {
    for (const row of expert_only_rows) {
      row.hidden = !expert;
    }
  }

  function update_actions_visibility(): void {
    if (actions_panel) {
      actions_panel.hidden = meadow_panel.hidden && clouds_panel.hidden;
    }
  }

  function update_author_mode(): void {
    const active = !meadow_panel.hidden || !clouds_panel.hidden;
    if (active === author_mode_active) return;
    author_mode_active = active;
    // Entry starts from the held posture: every world-state toggle reads off.
    if (active) {
      for (const button of toggle_buttons) {
        button.dataset.active = "false";
      }
    }
    config.on_author_mode_change(active);
  }

  function toggle_panel(panel: HTMLElement): void {
    panel.hidden = !panel.hidden;
    update_actions_visibility();
    update_author_mode();
  }

  function toggle_expert(): void {
    expert = !expert;
    write_expert_world_membership(config.world_id, expert);
    apply_mode();
  }

  function handle_keydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return;
    // Events crossing a shadow boundary are retargeted, so `event.target` would be the world's
    // host element; the composed path still starts at the real element the key landed on.
    if (is_text_entry_target(event.composedPath()[0] ?? event.target)) return;
    const key = event.key.toLowerCase();
    if (key === "m") toggle_panel(meadow_panel);
    else if (key === "c") toggle_panel(clouds_panel);
    else if (key === "e") toggle_expert();
  }

  apply_mode();
  host.append(meadow_panel, clouds_panel);
  if (actions_panel) {
    host.append(actions_panel);
  }
  document.addEventListener("keydown", handle_keydown);

  return {
    read_open_panels() {
      const open: Panel_id[] = [];
      if (!meadow_panel.hidden) open.push("meadow");
      if (!clouds_panel.hidden) open.push("clouds");
      return open;
    },
    open_panels(open) {
      meadow_panel.hidden = !open.includes("meadow");
      clouds_panel.hidden = !open.includes("clouds");
      update_actions_visibility();
      update_author_mode();
    },
    set_action_hidden(key, hidden) {
      const button = keyed_action_buttons.get(key);
      if (button) button.hidden = hidden;
    },
    dispose() {
      document.removeEventListener("keydown", handle_keydown);
      meadow_panel.remove();
      clouds_panel.remove();
      actions_panel?.remove();
    },
  };
}
