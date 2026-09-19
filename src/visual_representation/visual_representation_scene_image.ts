import { read_current_user } from "../storage/user_store";
import { resolve_visual_representation, visual_representations } from "./visual_representation_catalog";

// Scenes are named after what the picture shows, never after the page that shows it.
export type Visual_representation_scene =
  | "sit_with_me"
  | "thinking_on_a_rock"
  | "looking_into_the_distance"
  | "turning_to_you"
  | "mugshot";

const scene_image_extension = "avif";

// Asset file names are authored as they are; the scene id is the code-side name.
const scene_image_file_stems: Record<Visual_representation_scene, string> = {
  sit_with_me: "sit_with_me",
  thinking_on_a_rock: "thinking_on_a_rock",
  looking_into_the_distance: "looking_into_the_distance",
  turning_to_you: "turning_to_you",
  mugshot: "Mugshot",
};

// A scene that scales with the column reserves its box through its aspect ratio; a scene rendered at a fixed pixel size needs none.
const scene_aspect_ratios: Partial<Record<Visual_representation_scene, string>> = {
  sit_with_me: "16 / 9",
  thinking_on_a_rock: "1 / 1",
  mugshot: "1 / 1",
};

function scene_image_url(representation_id: string, scene: Visual_representation_scene): string {
  return `${import.meta.env.BASE_URL}visual_representations/${representation_id}/${scene_image_file_stems[scene]}.${scene_image_extension}`;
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
  const aspect_ratio = scene_aspect_ratios[scene];
  if (aspect_ratio) image.style.aspectRatio = aspect_ratio;
  image.src = scene_image_url(representation.id, scene);
  image.alt = alt_text;
  return image;
}

export async function build_visual_representation_scene_image_when_ready(
  scene: Visual_representation_scene,
  alt_text: string,
): Promise<HTMLImageElement | null> {
  const image = build_visual_representation_scene_image(scene, alt_text);
  if (!image) return null;
  await image.decode?.().catch(() => {});
  return image;
}

// The mugshot is decorative beside its caption, so it carries no alt text of its own.
export function build_visual_representation_mugshot_image(representation_id: string): HTMLImageElement {
  const image = document.createElement("img");
  image.className = "visual-representation-mugshot";
  image.src = scene_image_url(representation_id, "mugshot");
  image.alt = "";
  return image;
}

const preloadable_scenes: readonly Visual_representation_scene[] = [
  "sit_with_me",
  "thinking_on_a_rock",
  "looking_into_the_distance",
  "turning_to_you",
];

export function preload_representation_scenes(stored_value: string): void {
  const representation = resolve_visual_representation(stored_value);
  if (!representation) return;
  for (const scene of preloadable_scenes) {
    const image = new Image();
    image.src = scene_image_url(representation.id, scene);
    void image.decode?.().catch(() => {});
  }
}

// Every representation's mugshot, since the picker shows them all before one is chosen.
export async function preload_visual_representation_mugshots(): Promise<void> {
  await Promise.allSettled(
    visual_representations.map((representation) => {
      const image = new Image();
      image.src = scene_image_url(representation.id, "mugshot");
      return image.decode?.() ?? Promise.resolve();
    }),
  );
}
