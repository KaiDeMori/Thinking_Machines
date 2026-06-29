import type { Navigate, Route } from "../app_router";
import { bundled_faces } from "../fonts/bundled_fonts";

// First-run asset preloading for the threshold between the API key and onboarding. The bundled fonts
// are registered as @font-face (font-display: swap), so they otherwise download lazily on the first
// page that renders them — most visibly the appearance step, where every option's label paints in its
// own font. Preloading starts the moment the key page appears, overlapping the user's typing and the
// live connection test, so by the time the key is accepted the fonts are usually already in cache. The
// work is best-effort throughout: where the FontFaceSet API is missing (jsdom) or a load fails, the
// app proceeds and the normal lazy loading takes over — this only ever removes a flash, never a
// function.

// The longest the preload screen is allowed to hold before proceeding regardless, so a slow or stalled
// connection can never strand the user on it.
const maximum_preload_wait_ms = 8000;

let bundled_fonts_preloading: Promise<void> | null = null;
let bundled_fonts_preloaded = false;

// Idempotent: the first call kicks off the load and every later call returns the same promise, so the
// key page can start preloading and the threshold gate can await the very same work.
export function preload_bundled_fonts(): Promise<void> {
  if (!bundled_fonts_preloading) {
    bundled_fonts_preloading = load_every_bundled_face().then(() => {
      bundled_fonts_preloaded = true;
    });
  }
  return bundled_fonts_preloading;
}

export function are_bundled_fonts_preloaded(): boolean {
  return bundled_fonts_preloaded;
}

async function load_every_bundled_face(): Promise<void> {
  const fonts = document.fonts as FontFaceSet | undefined;
  if (!fonts?.load) return;
  await Promise.allSettled(
    bundled_faces.map((face) => fonts.load(`${face.style} ${face.weight} 1em "${face.family}"`)),
  );
}

// Enters the app from the API-key threshold, showing the preload screen only when the bundled fonts are
// not yet loaded. When they already are, the target route renders at once and no screen is seen;
// otherwise the screen holds until preloading settles or the safety timeout elapses, then the target
// renders. Best-effort: a slow load shows the screen a little longer, never a stuck page.
export async function enter_app_when_preloaded(navigate: Navigate, target: Route): Promise<void> {
  const preloading = preload_bundled_fonts();
  if (are_bundled_fonts_preloaded()) {
    navigate(target);
    return;
  }
  navigate({ name: "preload" });
  await wait_for_preload_or_timeout(preloading);
  navigate(target);
}

function wait_for_preload_or_timeout(preloading: Promise<void>): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, maximum_preload_wait_ms);
    void preloading.then(finish, finish);
  });
}
