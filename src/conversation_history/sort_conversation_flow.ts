import { current_UI_strings } from "../localisation/current_UI_strings";
import { language_hint_for_locale } from "../localisation/language_hint";
import { resolve_locale_id } from "../localisation/locale";
import {
  create_category,
  read_categories_for_user,
} from "../storage/conversation_category_store";
import {
  read_conversation_by_id,
  read_conversations_for_user,
  sort_conversation,
  type Stored_conversation,
} from "../storage/conversation_store";
import { read_stored_api_key } from "../storage/technical_config_storage";
import { read_current_user } from "../storage/user_store";
import { open_sort_conversation_dialog, type Sort_dialog_proposal_outcome } from "./sort_conversation_dialog";
import { request_sort_proposal } from "./sort_proposal";

export type Sort_conversation_flow_result = "sorted" | "cancelled";

/**
 * The whole sort action: the dialog, the proposal it asks for, and the writes it ends in.
 * A conversation that already has a category opens prefilled from its stored fields and makes no model call until "Propose again".
 */
export async function run_sort_conversation_flow(conversation_id: string): Promise<Sort_conversation_flow_result> {
  const conversation = await read_conversation_by_id(conversation_id);
  if (!conversation) return "cancelled";
  const categories = await read_categories_for_user(conversation.user_id);

  const result = await open_sort_conversation_dialog({
    categories,
    initial_values: conversation.category_id
      ? {
          title: conversation.title ?? "",
          summary: conversation.summary ?? "",
          category_id: conversation.category_id,
        }
      : null,
    request_proposal: () => request_proposal_for(conversation),
  });
  if (result.action !== "sort") return "cancelled";

  const category_id =
    result.category.kind === "existing"
      ? result.category.category_id
      : (await create_category(conversation.user_id, result.category.name)).category_id;
  await sort_conversation(conversation.conversation_id, {
    title: result.title,
    summary: result.summary,
    category_id,
  });
  return "sorted";
}

async function request_proposal_for(conversation: Stored_conversation): Promise<Sort_dialog_proposal_outcome> {
  const api_key = read_stored_api_key();
  if (!api_key) return { status: "failed", detail: current_UI_strings().conversation.no_api_key_detail };
  const [conversations, categories] = await Promise.all([
    read_conversations_for_user(conversation.user_id),
    read_categories_for_user(conversation.user_id),
  ]);
  const language = language_hint_for_locale(resolve_locale_id(read_current_user()?.language ?? null));
  const outcome = await request_sort_proposal(api_key, conversation, conversations, categories, language);
  if (read_stored_api_key() === null) return { status: "API_key_removed" };
  return outcome;
}
