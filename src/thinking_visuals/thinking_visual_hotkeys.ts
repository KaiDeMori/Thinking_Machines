import { blank_screen_world_id } from "./visuals/blank_screen";

interface Shipped_hotkey {
  world_id: string;
  style_id?: string;
  hotkey: string;
}

const shipped_hotkeys: readonly Shipped_hotkey[] = [
  { world_id: blank_screen_world_id, hotkey: "b" },
  { world_id: "clouds_in_the_sky", style_id: "cartoon", hotkey: "c" },
  { world_id: "clouds_in_the_sky", style_id: "fluffy", hotkey: "f" },
  { world_id: "clouds_in_the_sky", style_id: "turbulent", hotkey: "t" },
  { world_id: "clouds_in_the_sky", style_id: "gooey", hotkey: "g" },
  { world_id: "fractal_clouds", style_id: "natural", hotkey: "n" },
  { world_id: "fractal_clouds_WebGL", style_id: "natural", hotkey: "w" },
];

const hotkey_pattern = /^[\p{L}\p{Nd}]$/u;

export type Hotkey_entry_verdict =
  | { kind: "none" }
  | { kind: "accepted"; hotkey: string }
  | { kind: "taken"; taken_by: string }
  | { kind: "not_letter_or_digit" };

export type Caption_with_hotkey =
  | { kind: "marked"; before: string; marked: string; after: string }
  | { kind: "appended"; caption: string; suffix: string };

export function shipped_hotkey_for(world_id: string, style_id: string | undefined): string | undefined {
  return shipped_hotkeys.find((entry) => entry.world_id === world_id && entry.style_id === style_id)?.hotkey;
}

/** The one normalisation the dialog and the key press both go through: lower case, then exactly one letter or decimal digit. */
export function hotkey_from_character(character: string): string | null {
  const hotkey = character.toLowerCase();
  return hotkey_pattern.test(hotkey) ? hotkey : null;
}

export function hotkey_from_key_event(
  event: Pick<KeyboardEvent, "key" | "ctrlKey" | "altKey" | "metaKey" | "repeat" | "isComposing">,
): string | null {
  if (event.ctrlKey || event.altKey || event.metaKey || event.repeat || event.isComposing) return null;
  return hotkey_from_character(event.key);
}

/** Judges a dialog entry against the hotkeys already on the shelf, each mapped to the caption of the button that carries it. */
export function judge_hotkey_entry(entry: string, hotkey_owners: ReadonlyMap<string, string>): Hotkey_entry_verdict {
  if (entry === "") return { kind: "none" };
  const hotkey = hotkey_from_character(entry);
  if (hotkey === null) return { kind: "not_letter_or_digit" };
  const taken_by = hotkey_owners.get(hotkey);
  if (taken_by !== undefined) return { kind: "taken", taken_by };
  return { kind: "accepted", hotkey };
}

export function caption_with_hotkey(caption: string, hotkey: string): Caption_with_hotkey {
  const characters = Array.from(caption);
  const marked_index = characters.findIndex((character) => character.toLowerCase() === hotkey);
  if (marked_index < 0) {
    return { kind: "appended", caption, suffix: ` (${display_character_of(hotkey)})` };
  }
  return {
    kind: "marked",
    before: characters.slice(0, marked_index).join(""),
    marked: characters[marked_index],
    after: characters.slice(marked_index + 1).join(""),
  };
}

// An upper case longer than one character (ß becomes SS) would show a key no press produces, so such a hotkey keeps its own case.
function display_character_of(hotkey: string): string {
  const upper_case = hotkey.toUpperCase();
  return Array.from(upper_case).length === 1 ? upper_case : hotkey;
}
