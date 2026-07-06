import "../styles/thinking_visual_shelf.css";
import type { Active_thinking_visual, Thinking_visual } from "./thinking_visual";
import { thinking_visuals } from "./thinking_visual_catalog";
import { create_clouds_in_the_sky, shipped_cloud_modes } from "./visuals/clouds_in_the_sky";
import { create_fractal_clouds, shipped_fractal_styles } from "./visuals/fractal_clouds";

export interface Shelf_button_definition {
  button_id: string;
  caption: string;
  image_url: string;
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
      return shipped_cloud_modes().map((mode) =>
        style_button(world, mode.id, mode.label, () => create_clouds_in_the_sky(mode.settings)),
      );
    case "fractal_clouds":
      return shipped_fractal_styles().map((style) =>
        style_button(world, style.id, style.label, () => create_fractal_clouds(style.settings)),
      );
    default:
      return [
        {
          button_id: world.id,
          caption: world.accessible_name,
          image_url: shelf_image_url(placeholder_image_name),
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
    visual: {
      id: button_id,
      hint_icon: world.hint_icon,
      accessible_name: `${world.accessible_name} — ${label}`,
      create,
    },
  };
}

export function build_thinking_visual_shelf(
  on_choose: (visual: Thinking_visual) => void,
): HTMLDivElement {
  const shelf = document.createElement("div");
  shelf.className = "thinking-visual-shelf";
  for (const cluster of shelf_clusters()) {
    const cluster_element = document.createElement("div");
    cluster_element.className = "thinking-visual-shelf__cluster";
    for (const definition of cluster.buttons) {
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
    }
    shelf.append(cluster_element);
  }
  return shelf;
}
