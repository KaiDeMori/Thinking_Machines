import "../styles/thinking_visual_shelf.css";
import type { Active_thinking_visual, Thinking_visual } from "./thinking_visual";
import { thinking_visuals } from "./thinking_visual_catalog";
import { create_clouds_in_the_sky, shipped_cloud_modes, type Clouds_in_the_sky_settings } from "./visuals/clouds_in_the_sky";
import { create_fractal_clouds, shipped_fractal_styles, type Fractal_clouds_settings } from "./visuals/fractal_clouds";
import { custom_styles_for_world, subscribe as subscribe_custom_styles, type Custom_style_entry } from "./custom_styles";

export interface Shelf_button_definition {
  button_id: string;
  caption: string;
  image_url: string;
  origin: "shipped" | "user";
  visual: Thinking_visual;
}

export interface Shelf_cluster {
  world_id: string;
  buttons: Shelf_button_definition[];
}

const shelf_image_extension = "avif";

function shelf_image_url(image_name: string): string {
  return `${import.meta.env.BASE_URL}thinking_visuals/${image_name}.${shelf_image_extension}`;
}

// Every button shares the placeholder image until the in-world controls exist to capture
// clean per-style scenes.
const placeholder_image_name = "Mode_placeholder";

/** One cluster per world in catalog order. Worlds with shipped styles get one button per style
 *  in the styles' fixed order; a world without styles is itself a single button. */
export function shelf_clusters(): Shelf_cluster[] {
  return thinking_visuals.map((world) => ({
    world_id: world.id,
    buttons: buttons_for_world(world),
  }));
}

function buttons_for_world(world: Thinking_visual): Shelf_button_definition[] {
  switch (world.id) {
    case "clouds_in_the_sky":
      return [
        ...shipped_cloud_modes().map((mode) =>
          style_button(world, mode.id, mode.label, () => create_clouds_in_the_sky(mode.settings)),
        ),
        ...custom_styles_for_world(world.id).map((entry) =>
          custom_style_button(world, entry, () =>
            create_clouds_in_the_sky(entry.settings as Clouds_in_the_sky_settings, undefined, {
              origin: "user",
              style_id: entry.style_id,
            }),
          ),
        ),
      ];
    case "fractal_clouds":
      return [
        ...shipped_fractal_styles().map((style) =>
          style_button(world, style.id, style.label, () => create_fractal_clouds(style.settings)),
        ),
        ...custom_styles_for_world(world.id).map((entry) =>
          custom_style_button(world, entry, () =>
            create_fractal_clouds(entry.settings as Fractal_clouds_settings, undefined, {
              origin: "user",
              style_id: entry.style_id,
            }),
          ),
        ),
      ];
    default:
      return [
        {
          button_id: world.id,
          caption: world.accessible_name,
          image_url: shelf_image_url(placeholder_image_name),
          origin: "shipped",
          visual: world,
        },
      ];
  }
}

function style_button(
  world: Thinking_visual,
  style_id: string,
  label: string,
  create: () => Active_thinking_visual,
): Shelf_button_definition {
  const button_id = `${world.id}/${style_id}`;
  return {
    button_id,
    caption: label,
    image_url: shelf_image_url(placeholder_image_name),
    origin: "shipped",
    visual: {
      id: button_id,
      hint_icon: world.hint_icon,
      accessible_name: `${world.accessible_name} — ${label}`,
      create,
    },
  };
}

/** A shelf button for a user-saved style: its captured emblem as the image, its name as the
 *  caption, and a create() that mounts the world under that style's identity. */
function custom_style_button(
  world: Thinking_visual,
  entry: Custom_style_entry,
  create: () => Active_thinking_visual,
): Shelf_button_definition {
  const button_id = `${world.id}/${entry.style_id}`;
  return {
    button_id,
    caption: entry.name,
    image_url: entry.image_url,
    origin: "user",
    visual: {
      id: button_id,
      hint_icon: world.hint_icon,
      accessible_name: `${world.accessible_name} — ${entry.name}`,
      create,
    },
  };
}

export function build_thinking_visual_shelf(
  on_choose: (visual: Thinking_visual) => void,
): HTMLDivElement {
  const shelf = document.createElement("div");
  shelf.className = "thinking-visual-shelf";

  function render(): void {
    shelf.replaceChildren();
    for (const cluster of shelf_clusters()) {
      const cluster_element = document.createElement("div");
      cluster_element.className = "thinking-visual-shelf__cluster";
      let previous_origin: Shelf_button_definition["origin"] | null = null;
      for (const definition of cluster.buttons) {
        // A divider marks the seam where a world's shipped styles give way to the user's saved
        // ones, so the two groups read as distinct within the cluster.
        if (previous_origin === "shipped" && definition.origin === "user") {
          const divider = document.createElement("div");
          divider.className = "thinking-visual-shelf__divider";
          cluster_element.append(divider);
        }
        const button = document.createElement("button");
        button.type = "button";
        button.className = "thinking-visual-shelf__button";
        const image = document.createElement("img");
        image.className = "thinking-visual-shelf__image";
        image.src = definition.image_url;
        image.alt = "";
        const caption = document.createElement("span");
        caption.className = "thinking-visual-shelf__caption";
        caption.textContent = definition.caption;
        button.append(image, caption);
        button.addEventListener("click", () => on_choose(definition.visual));
        cluster_element.append(button);
        previous_origin = definition.origin;
      }
      shelf.append(cluster_element);
    }
  }

  // The shelf re-renders when the custom-style cache changes. It has no explicit teardown, so the
  // subscription drops itself once the shelf has left the document.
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
