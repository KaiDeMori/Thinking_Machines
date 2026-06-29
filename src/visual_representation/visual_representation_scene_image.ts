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
  if (!representation) return null;

  const image = document.createElement("img");
  image.className = "visual-representation-scene";
  image.src = scene_image_url(representation.id, scene);
  image.alt = alt_text;
  return image;
}

// The scenes actually rendered later in onboarding — the welcome seat and the meet-Otis sheet. The
// picker scene is generated but not yet shown anywhere, so it is deliberately not preloaded.
const preloadable_scenes: readonly Visual_representation_scene[] = ["sit_with_me", "create_user_character_sheet"];

// Pulls the chosen representation's scene images into the browser cache the moment it is picked, so the
// step that shows them paints without a first-load flash. Best-effort and fire-and-forget: a value
// that names no representation ("None" / unset) preloads nothing, and a fetch or decode that fails is
// ignored — the later <img> simply loads as it would have. Reuses the same URL the renderer consumes,
// so the preloaded entry and the real request are byte-identical.
export function preload_representation_scenes(stored_value: string): void {
  const representation = resolve_visual_representation(stored_value);
  if (!representation) return;
  for (const scene of preloadable_scenes) {
    const image = new Image();
    image.src = scene_image_url(representation.id, scene);
    void image.decode?.().catch(() => {});
  }
}
