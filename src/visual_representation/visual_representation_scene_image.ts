import { read_current_user } from "../storage/user_store";
import { resolve_visual_representation } from "./visual_representation_catalog";

// A scene is one illustrated moment a representation provides. The scene name is the source
// filename stem, so the served path is built directly from it (see
// scripts/convert_png_sources_to_avif.mjs) with no mapping table.
export type Visual_representation_scene =
  | "sit_with_me"
  | "create_user_character_sheet"
  | "visual_representation_picker";

// The served images are AVIF, built from the PNG sources. Kept as one constant so a future format
// change is a single edit shared with the converter's intent.
const scene_image_extension = "avif";

function scene_image_url(representation_id: string, scene: Visual_representation_scene): string {
  return `${import.meta.env.BASE_URL}visual_representations/${representation_id}/${scene}.${scene_image_extension}`;
}

// Builds the image element for a scene of the current user's chosen representation, or returns null
// when there is nothing to show — the "None" choice, or no choice yet. Callers append the result
// directly and simply get no image in the null case.
export function build_visual_representation_scene_image(
  scene: Visual_representation_scene,
  alt_text: string,
): HTMLImageElement | null {
  const current_user = read_current_user();
  const representation = resolve_visual_representation(current_user?.visual_representation ?? null);
  if (!representation || !representation.has_scene_images) return null;

  const image = document.createElement("img");
  image.className = "visual-representation-scene";
  image.src = scene_image_url(representation.id, scene);
  image.alt = alt_text;
  return image;
}
