import type { Navigate, Route } from "../app_router";
import { bundled_faces } from "../fonts/bundled_fonts";

// First-run cache warming for the threshold between the API key and onboarding. The bundled fonts are
// registered as @font-face (font-display: swap), so they otherwise download lazily on the first page
// that renders them — most visibly the appearance step, where every option's label paints in its own
// font. Warming starts the moment the key page appears, overlapping the user's typing and the live
// connection test, so by the time the key is accepted the fonts are usually already in cache. The work
// is best-effort throughout: where the FontFaceSet API is missing (jsdom) or a load fails, the app
// proceeds and the normal lazy loading takes over — this only ever removes a flash, never a function.

// The longest the "settling in" beat is allowed to hold before proceeding regardless, so a slow or
// stalled connection can never strand the user on it.
const maximum_warming_beat_ms = 8000;

let bundled_fonts_warming: Promise<void> | null = null;
let bundled_fonts_warm = false;

// Idempotent: the first call kicks off the load and every later call returns the same promise, so the
// key page can start warming and the threshold gate can await the very same work.
export function warm_bundled_fonts(): Promise<void> {
  if (!bundled_fonts_warming) {
    bundled_fonts_warming = load_every_bundled_face().then(() => {
      bundled_fonts_warm = true;
    });
  }
  return bundled_fonts_warming;
}

export function are_bundled_fonts_warm(): boolean {
  return bundled_fonts_warm;
}

async function load_every_bundled_face(): Promise<void> {
  const fonts = document.fonts as FontFaceSet | undefined;
  if (!fonts?.load) return;
  await Promise.allSettled(
    bundled_faces.map((face) => fonts.load(`${face.style} ${face.weight} 1em "${face.family}"`)),
  );
}

// Enters the app from the API-key threshold, pausing on the calm "settling in" beat only when the
// bundled fonts are not yet warm. When they already are, the target route renders at once and no beat
// is ever seen; otherwise the beat holds until warming settles or the safety timeout elapses, then the
// target renders. Best-effort: a slow load shows a slightly longer beat, never a stuck screen.
export async function enter_app_when_warm(navigate: Navigate, target: Route): Promise<void> {
  const warming = warm_bundled_fonts();
  if (are_bundled_fonts_warm()) {
    navigate(target);
    return;
  }
  navigate({ name: "preload" });
  await race_warming_against_timeout(warming);
  navigate(target);
}

function race_warming_against_timeout(warming: Promise<void>): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, maximum_warming_beat_ms);
    void warming.then(finish, finish);
  });
}
