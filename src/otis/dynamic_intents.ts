import { count_conversations } from "../storage/conversation_store";
import { read_current_user_id } from "../storage/user_store";
import { read_watch_time_by_world } from "../storage/watch_time_by_world_store";
import { type Available_intent, clouds_in_the_sky_intent, talked_about_intent } from "./otis_prose_layers";

// Asynchronous because the history check counts conversations in IndexedDB; the conversation start page awaits every check before it renders the buttons.
export interface Dynamic_intent {
  intent: Available_intent;
  should_appear: () => Promise<boolean>;
}

const cloud_world_ids = ["clouds_in_the_sky", "fractal_clouds", "fractal_clouds_WebGL"];
const cloud_watch_threshold_ms = 60_000;

/** Conversation-start buttons that earn their place, evaluated fresh on every page render — walked and shown after the static intent buttons. */
export const dynamic_intents: Dynamic_intent[] = [
  {
    intent: clouds_in_the_sky_intent,
    should_appear: async () => {
      const totals = read_watch_time_by_world();
      const watched = cloud_world_ids.reduce((sum, world_id) => sum + (totals[world_id] ?? 0), 0);
      return watched >= cloud_watch_threshold_ms;
    },
  },
  {
    intent: talked_about_intent,
    should_appear: () => has_any_conversation(),
  },
];

export async function has_any_conversation(
  read_conversation_count: () => Promise<number> = count_conversations,
): Promise<boolean> {
  if (!read_current_user_id()) return false;
  return (await read_conversation_count()) > 0;
}

export async function earned_intents_to_show(intents: readonly Dynamic_intent[] = dynamic_intents): Promise<Available_intent[]> {
  const decisions = await Promise.all(
    intents.map(async (earned) => ((await earned.should_appear()) ? earned.intent : null)),
  );
  return decisions.filter((intent): intent is Available_intent => intent !== null);
}
