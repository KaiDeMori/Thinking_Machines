import { read_current_user } from "../storage/user_store";
import { resolve_visual_representation } from "./visual_representation_catalog";

export type Visual_representation_scene =
  | "sit_with_me"
  | "create_user_character_sheet"
  | "visual_representation_picker";

const scene_image_extension = "avif";

function scene_image_url(representation_id: string, scene: Visual_representation_scene): string {
  return `${import.meta.env.BASE_URL}visual_representations/${representation_id}/${scene}.${scene_image_extension}`;
}

export function build_visual_representation_scene_image(
  scene: Visual_representation_scene,
  alt_text: string,
): HTMLImageElement | null {
  const current_user = read_current_user();
  const representation = resolve_visual_representation(current_user?.visual_representation ?? null);
  if (!representation) return null;

  const image = document.createElement("img");
  image.className = "visual-representation-scene";
  image.src = scene_image_url(representation.id, scene);
  image.alt = alt_text;
  return image;
}

const preloadable_scenes: readonly Visual_representation_scene[] = ["sit_with_me", "create_user_character_sheet"];

export function preload_representation_scenes(stored_value: string): void {
  const representation = resolve_visual_representation(stored_value);
  if (!representation) return;
  for (const scene of preloadable_scenes) {
    const image = new Image();
    image.src = scene_image_url(representation.id, scene);
    void image.decode?.().catch(() => {});
  }
}
