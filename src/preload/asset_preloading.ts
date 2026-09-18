import type { Navigate, Route } from "../app_router";
import { bundled_faces } from "../fonts/bundled_fonts";
import { katex_faces } from "../fonts/katex_faces";
import { preload_visual_representation_mugshots } from "../visual_representation/visual_representation_scene_image";

const maximum_preload_wait_ms = 60000;

export async function preload_then_enter(navigate: Navigate, target: Route): Promise<void> {
  navigate({ name: "preload" });
  await warm_startup_assets_or_timeout();
  navigate(target);
}

function warm_startup_assets_or_timeout(): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, maximum_preload_wait_ms);
    void Promise.allSettled([load_every_startup_face(), preload_visual_representation_mugshots()]).then(
      finish,
      finish,
    );
  });
}

async function load_every_startup_face(): Promise<void> {
  const fonts = document.fonts as FontFaceSet | undefined;
  if (!fonts?.load) return;
  await Promise.allSettled(
    [...bundled_faces, ...katex_faces].map((face) =>
      fonts.load(`${face.style} ${face.weight} 1em "${face.family}"`),
    ),
  );
}
