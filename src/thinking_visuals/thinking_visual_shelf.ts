import "../styles/thinking_visual_shelf.css";
import type { Active_thinking_visual, Thinking_visual } from "./thinking_visual";
import { thinking_visuals } from "./thinking_visual_catalog";
import { create_clouds_in_the_sky, shipped_cloud_modes, type Clouds_in_the_sky_settings } from "./visuals/clouds_in_the_sky";
import { create_fractal_clouds, shipped_fractal_styles, type Fractal_clouds_settings } from "./visuals/fractal_clouds";
import {
  create_fractal_clouds_WebGL,
  shipped_fractal_WebGL_styles,
  type Fractal_clouds_WebGL_settings,
} from "./visuals/fractal_clouds_WebGL";
import { all_custom_styles, subscribe as subscribe_custom_styles, type Custom_style_entry } from "./custom_styles";
import { blank_screen_swatch_image_url, blank_screen_world_id } from "./visuals/blank_screen";
import { read_blank_screen_color } from "../storage/preference_store";
import { caption_with_hotkey, shipped_hotkey_for } from "./thinking_visual_hotkeys";

export interface Shelf_button_definition {
  world_id: string;
  style_id?: string;
  caption: string;
  hotkey?: string;
  image_url: string;
  visual: Thinking_visual;
}

// Vite emits each AVIF as a content-hashed asset, so a redrawn thumbnail arrives under a new URL. The tree is
// generated from the PNG sources before every dev and build run, and is absent until then — hence the empty fallback.
const shelf_image_urls: Record<string, string | undefined> = import.meta.glob<string>(
  "../../generated/thinking_visuals/*.avif",
  { query: "?url", import: "default", eager: true },
);

const shelf_image_tree_prefix = "../../generated/thinking_visuals/";

// Every shipped button shares the placeholder image until the in-world controls exist to capture clean per-style scenes.
const placeholder_image_name = "Mode_placeholder";

// A thumbnail is cosmetic, so an unrendered style falls back to the placeholder rather than breaking the shelf.
function shelf_image_url(image_name: string): string {
  return (
    shelf_image_urls[`${shelf_image_tree_prefix}${image_name}.avif`] ??
    shelf_image_urls[`${shelf_image_tree_prefix}${placeholder_image_name}.avif`] ??
    ""
  );
}

/** One world's shipped buttons in fixed order: a world with shipped styles gets one button per style, a world without styles is itself a single button. */
export function shipped_buttons_for_world(world: Thinking_visual): Shelf_button_definition[] {
  switch (world.world_id) {
    case "clouds_in_the_sky":
      return shipped_cloud_modes().map((mode) =>
        style_button(world, mode.style_id, mode.display_name, () => create_clouds_in_the_sky(mode.settings)),
      );
    case "fractal_clouds":
      return shipped_fractal_styles().map((style) =>
        style_button(world, style.style_id, style.display_name, () => create_fractal_clouds(style.settings)),
      );
    case "fractal_clouds_WebGL":
      return shipped_fractal_WebGL_styles().map((style) =>
        style_button(world, style.style_id, style.display_name, () => create_fractal_clouds_WebGL(style.settings)),
      );
    case blank_screen_world_id:
      return [
        {
          world_id: world.world_id,
          caption: world.display_name,
          hotkey: shipped_hotkey_for(world.world_id, undefined),
          image_url: blank_screen_swatch_image_url(read_blank_screen_color()),
          visual: world,
        },
      ];
    default:
      return [
        {
          world_id: world.world_id,
          caption: world.display_name,
          hotkey: shipped_hotkey_for(world.world_id, undefined),
          image_url: shelf_image_url(placeholder_image_name),
          visual: world,
        },
      ];
  }
}

/** The custom styles, all worlds intermixed in creation order — the shelf's bottom band. The world lives in the emblem, so mixing worlds keeps positions append-stable without losing which world a style belongs to. */
export function custom_style_buttons(): Shelf_button_definition[] {
  return all_custom_styles().flatMap((entry) => {
    const world = thinking_visuals.find((candidate) => candidate.world_id === entry.world_id);
    const create = create_from_entry(entry);
    return world && create ? [custom_style_button(world, entry, create)] : [];
  });
}

function create_from_entry(entry: Custom_style_entry): (() => Active_thinking_visual) | null {
  switch (entry.world_id) {
    case "clouds_in_the_sky":
      return () =>
        create_clouds_in_the_sky(entry.settings as Clouds_in_the_sky_settings, undefined, {
          origin: "custom",
          style_id: entry.style_id,
        });
    case "fractal_clouds":
      return () =>
        create_fractal_clouds(entry.settings as Fractal_clouds_settings, undefined, {
          origin: "custom",
          style_id: entry.style_id,
        });
    case "fractal_clouds_WebGL":
      return () =>
        create_fractal_clouds_WebGL(entry.settings as Fractal_clouds_WebGL_settings, undefined, {
          origin: "custom",
          style_id: entry.style_id,
        });
    default:
      return null;
  }
}

function style_button(
  world: Thinking_visual,
  style_id: string,
  display_name: string,
  create: () => Active_thinking_visual,
): Shelf_button_definition {
  return {
    world_id: world.world_id,
    style_id,
    caption: display_name,
    hotkey: shipped_hotkey_for(world.world_id, style_id),
    image_url: shelf_image_url(`${world.world_id}_${style_id}`),
    visual: {
      world_id: world.world_id,
      hint_icon: world.hint_icon,
      display_name: world.display_name,
      create,
    },
  };
}

function custom_style_button(
  world: Thinking_visual,
  entry: Custom_style_entry,
  create: () => Active_thinking_visual,
): Shelf_button_definition {
  return {
    world_id: world.world_id,
    style_id: entry.style_id,
    caption: entry.display_name,
    hotkey: entry.hotkey,
    image_url: entry.image_url,
    visual: {
      world_id: world.world_id,
      hint_icon: world.hint_icon,
      display_name: world.display_name,
      create,
    },
  };
}

// A custom style's name is the person's own text, so every part goes in as text, never as markup.
function fill_caption(caption_element: HTMLElement, caption: string, hotkey: string | undefined): void {
  if (hotkey === undefined) {
    caption_element.textContent = caption;
    return;
  }
  const parts = caption_with_hotkey(caption, hotkey);
  if (parts.kind === "marked") {
    const marked = document.createElement("span");
    marked.className = "thinking-visual-shelf__hotkey";
    marked.textContent = parts.marked;
    caption_element.append(parts.before, marked, parts.after);
  } else {
    const suffix = document.createElement("span");
    suffix.className = "thinking-visual-shelf__hotkey-suffix";
    suffix.textContent = parts.suffix;
    caption_element.append(parts.caption, suffix);
  }
}

export function build_thinking_visual_shelf(
  on_choose: (visual: Thinking_visual) => void,
): HTMLDivElement {
  const shelf = document.createElement("div");
  shelf.className = "thinking-visual-shelf";

  function build_button(definition: Shelf_button_definition): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "thinking-visual-shelf__button";
    const icon = document.createElement("span");
    icon.className = "thinking-visual-shelf__icon";
    icon.textContent = definition.visual.hint_icon;
    icon.title = definition.visual.display_name;
    const image = document.createElement("img");
    image.className = "thinking-visual-shelf__image";
    image.src = definition.image_url;
    image.alt = "";
    const caption = document.createElement("span");
    caption.className = "thinking-visual-shelf__caption";
    fill_caption(caption, definition.caption, definition.hotkey);
    if (definition.hotkey !== undefined) button.dataset.thinkingVisualHotkey = definition.hotkey;
    button.append(icon, image, caption);
    button.addEventListener("click", () => on_choose(definition.visual));
    return button;
  }

  function render(): void {
    shelf.replaceChildren();

    const shipped_band = document.createElement("div");
    shipped_band.className = "thinking-visual-shelf__band";
    for (const world of thinking_visuals) {
      const cluster_element = document.createElement("div");
      cluster_element.className = "thinking-visual-shelf__cluster";
      for (const definition of shipped_buttons_for_world(world)) cluster_element.append(build_button(definition));
      shipped_band.append(cluster_element);
    }
    shelf.append(shipped_band);

    const custom_buttons = custom_style_buttons();
    if (custom_buttons.length > 0) {
      const seam = document.createElement("div");
      seam.className = "thinking-visual-shelf__seam";
      const custom_band = document.createElement("div");
      custom_band.className = "thinking-visual-shelf__band thinking-visual-shelf__band--custom";
      for (const definition of custom_buttons) custom_band.append(build_button(definition));
      shelf.append(seam, custom_band);
    }
  }

  // The shelf re-renders when the custom-style cache changes. It has no explicit teardown, so the subscription drops itself once the shelf has left the document.
  let unsubscribe: () => void = () => {};
  unsubscribe = subscribe_custom_styles(() => {
    if (!shelf.isConnected) {
      unsubscribe();
      return;
    }
    render();
  });

  render();
  return shelf;
}
