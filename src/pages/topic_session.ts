import type { Available_intent } from "../otis/otis_prose_layers";
import { set_active_topic_pointer } from "../storage/session_state_store";
import {
  create_topic,
  update_topic_intent,
  type Stored_topic,
} from "../storage/topic_store";

// The in-memory live Topic, shared by the topic-start and conversation pages so the prompt
// box has one lifecycle to drive. A new Topic exists only in memory at first (the question
// click sets the intent but persists nothing); the first autosave or Send calls
// persist_if_needed, which writes the Topic record and sets the active-Topic pointer — the
// moment it becomes the live Topic on storage (see planning/application_flow.md).

export interface Topic_session {
  get_intent(): Available_intent;
  get_topic_id(): string;
  set_intent(intent: Available_intent): Promise<void>;
  persist_if_needed(): Promise<void>;
}

export function begin_new_topic_session(user_id: string, intent: Available_intent): Topic_session {
  const topic_id = crypto.randomUUID();
  let current_intent = intent;
  let is_persisted = false;

  return {
    get_intent: () => current_intent,
    get_topic_id: () => topic_id,
    async set_intent(next_intent) {
      current_intent = next_intent;
      if (is_persisted) {
        await update_topic_intent(topic_id, next_intent.intent_id);
      }
    },
    async persist_if_needed() {
      if (is_persisted) return;
      await create_topic({ topic_id, user_id, intent_id: current_intent.intent_id });
      set_active_topic_pointer(topic_id);
      is_persisted = true;
    },
  };
}

export function resume_topic_session(
  stored_topic: Stored_topic,
  intent: Available_intent,
): Topic_session {
  let current_intent = intent;

  return {
    get_intent: () => current_intent,
    get_topic_id: () => stored_topic.topic_id,
    async set_intent(next_intent) {
      current_intent = next_intent;
      await update_topic_intent(stored_topic.topic_id, next_intent.intent_id);
    },
    async persist_if_needed() {
      // A resumed Topic is already persisted and already the active one.
    },
  };
}
