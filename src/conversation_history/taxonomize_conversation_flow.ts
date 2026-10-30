import { current_UI_strings } from "../localisation/current_UI_strings";
import { language_hint_for_locale } from "../localisation/language_hint";
import {
  create_category,
  read_all_categories,
} from "../storage/conversation_category_store";
import {
  read_all_conversations,
  read_conversation_by_id,
  taxonomize_conversation,
  type Stored_conversation,
} from "../storage/conversation_store";
import { read_language } from "../storage/preference_store";
import { read_stored_api_key } from "../storage/technical_config_storage";
import { open_taxonomize_conversation_dialog, type Taxonomize_dialog_proposal_outcome } from "./taxonomize_conversation_dialog";
import { request_taxonomy_proposal } from "./taxonomy_proposal";

export type Taxonomize_conversation_flow_result = "taxonomized" | "cancelled";

/**
 * The whole taxonomize action: the dialog, the proposal it asks for, and the writes it ends in.
 * A conversation that already has a category opens prefilled from its stored fields and makes no model call until "Propose again".
 */
export async function run_taxonomize_conversation_flow(conversation_id: string): Promise<Taxonomize_conversation_flow_result> {
  const conversation = await read_conversation_by_id(conversation_id);
  if (!conversation) return "cancelled";
  const categories = await read_all_categories();

  const result = await open_taxonomize_conversation_dialog({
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
  if (result.action !== "taxonomize") return "cancelled";

  const category_id =
    result.category.kind === "existing"
      ? result.category.category_id
      : (await create_category(result.category.name)).category_id;
  await taxonomize_conversation(conversation.conversation_id, {
    title: result.title,
    summary: result.summary,
    category_id,
  });
  return "taxonomized";
}

async function request_proposal_for(conversation: Stored_conversation): Promise<Taxonomize_dialog_proposal_outcome> {
  const api_key = read_stored_api_key();
  if (!api_key) return { status: "failed", detail: current_UI_strings().conversation.no_api_key_detail };
  const [conversations, categories] = await Promise.all([read_all_conversations(), read_all_categories()]);
  const language = language_hint_for_locale(read_language());
  const outcome = await request_taxonomy_proposal(api_key, conversation, conversations, categories, language);
  if (read_stored_api_key() === null) return { status: "API_key_removed" };
  return outcome;
}
