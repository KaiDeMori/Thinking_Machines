import { otis_testing_model_id } from "../anthropic/anthropic_models";

// How long the artificial dev-mode wait holds the thinking phase open. Tune freely.
const artificial_thinking_delay_milliseconds = 20_000;

// DEV-ONLY testing aid — never runs in a production build. Otis's real thinking time is the whole
// point of the deferred reveal (planning/thinking_time.md), and the app never manufactures waiting
// in production. But the cheap Haiku model used during development answers too fast to actually
// experience the thinking visuals, the wait, and the finish/reveal. So in dev, while Otis runs on
// that Haiku model, we hold the thinking phase open for a fixed spell so the whole experience can
// be exercised. The guard keeps this out of any real wait: it does nothing unless the build is dev
// AND Otis is on the Haiku model, so a slow frontier model is never further delayed.
export async function apply_artificial_thinking_delay(model_id: string): Promise<void> {
  if (!import.meta.env.DEV) return;
  if (model_id !== otis_testing_model_id) return;
  await new Promise((resolve) => setTimeout(resolve, artificial_thinking_delay_milliseconds));
}
