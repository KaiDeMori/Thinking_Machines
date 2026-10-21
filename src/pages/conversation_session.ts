import type { Available_intent } from "../otis/otis_prose_layers";
import { render_conversation_opening } from "../otis/conversation_opening";
import { set_active_conversation_id } from "../storage/active_conversation_id_store";
import {
  create_conversation,
  update_conversation_intent,
  type Stored_conversation,
} from "../storage/conversation_store";
import { read_selected_otis_model } from "../storage/technical_config_storage";

export interface Conversation_session {
  get_intent(): Available_intent;
  get_conversation_id(): string;
  set_intent(intent: Available_intent): Promise<void>;
  persist_if_needed(): Promise<void>;
}

export function begin_new_conversation_session(intent: Available_intent): Conversation_session {
  const conversation_id = crypto.randomUUID();
  let current_intent = intent;
  // Memoised so concurrent callers create the record once: the first call starts the creation, and every later call, including one racing it, returns the same promise instead of starting a second.
  let persist_promise: Promise<void> | null = null;

  return {
    get_intent: () => current_intent,
    get_conversation_id: () => conversation_id,
    async set_intent(next_intent) {
      current_intent = next_intent;
      if (persist_promise) {
        await persist_promise;
        await update_conversation_intent(conversation_id, next_intent.intent_id);
      }
    },
    persist_if_needed() {
      if (!persist_promise) {
        persist_promise = (async () => {
          await create_conversation({
            conversation_id,
            intent_id: current_intent.intent_id,
            conversation_opening: render_conversation_opening(),
            // The app's selected model at creation; the dropdown of step 2 replaces this with the session's settings.
            settings: { model: read_selected_otis_model() },
          });
          set_active_conversation_id(conversation_id);
        })();
      }
      return persist_promise;
    },
  };
}

export function resume_conversation_session(
  stored_conversation: Stored_conversation,
  intent: Available_intent,
): Conversation_session {
  let current_intent = intent;

  return {
    get_intent: () => current_intent,
    get_conversation_id: () => stored_conversation.conversation_id,
    async set_intent(next_intent) {
      current_intent = next_intent;
      await update_conversation_intent(stored_conversation.conversation_id, next_intent.intent_id);
    },
    async persist_if_needed() {
    },
  };
}
