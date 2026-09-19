import { read_watch_time_by_world } from "../storage/user_store";
import { type Available_intent, clouds_in_the_sky_intent } from "./otis_prose_layers";

export interface Dynamic_intent {
  intent: Available_intent;
  should_appear: () => boolean;
}

const cloud_world_ids = ["clouds_in_the_sky", "fractal_clouds", "fractal_clouds_WebGL"];
const cloud_watch_threshold_ms = 60_000;

/** Conversation-start buttons that earn their place, evaluated fresh on every page render — walked and shown after the static intent buttons. */
export const dynamic_intents: Dynamic_intent[] = [
  {
    intent: clouds_in_the_sky_intent,
    should_appear: () => {
      const totals = read_watch_time_by_world();
      const watched = cloud_world_ids.reduce((sum, world_id) => sum + (totals[world_id] ?? 0), 0);
      return watched >= cloud_watch_threshold_ms;
    },
  },
];
