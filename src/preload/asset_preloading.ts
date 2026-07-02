import type { Navigate, Route } from "../app_router";
import { bundled_faces } from "../fonts/bundled_fonts";

const maximum_preload_wait_ms = 8000;

export async function preload_then_enter(navigate: Navigate, target: Route): Promise<void> {
  navigate({ name: "preload" });
  await load_bundled_fonts_or_timeout();
  navigate(target);
}

function load_bundled_fonts_or_timeout(): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, maximum_preload_wait_ms);
    void load_every_bundled_face().then(finish, finish);
  });
}

async function load_every_bundled_face(): Promise<void> {
  const fonts = document.fonts as FontFaceSet | undefined;
  if (!fonts?.load) return;
  await Promise.allSettled(
    bundled_faces.map((face) => fonts.load(`${face.style} ${face.weight} 1em "${face.family}"`)),
  );
}
