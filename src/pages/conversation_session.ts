import type { Available_intent } from "../otis/otis_prose_layers";
import { render_conversation_opening } from "../otis/conversation_opening";
import { set_active_conversation_pointer } from "../storage/session_state_store";
import {
  create_conversation,
  update_conversation_intent,
  type Stored_conversation,
} from "../storage/conversation_store";

export interface Conversation_session {
  get_intent(): Available_intent;
  get_conversation_id(): string;
  set_intent(intent: Available_intent): Promise<void>;
  persist_if_needed(): Promise<void>;
}

export function begin_new_conversation_session(user_id: string, intent: Available_intent): Conversation_session {
  const conversation_id = crypto.randomUUID();
  let current_intent = intent;
  let is_persisted = false;

  return {
    get_intent: () => current_intent,
    get_conversation_id: () => conversation_id,
    async set_intent(next_intent) {
      current_intent = next_intent;
      if (is_persisted) {
        await update_conversation_intent(conversation_id, next_intent.intent_id);
      }
    },
    async persist_if_needed() {
      if (is_persisted) return;
      await create_conversation({
        conversation_id,
        user_id,
        intent_id: current_intent.intent_id,
        conversation_opening: render_conversation_opening(),
      });
      set_active_conversation_pointer(conversation_id);
      is_persisted = true;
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
