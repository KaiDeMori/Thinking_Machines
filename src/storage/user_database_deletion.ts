import { delete_tool_results_of_turns, validate_stored_conversation } from "./conversation_store";
import {
  conversation_categories_by_user_index_name,
  conversation_categories_store_name,
  conversations_by_user_index_name,
  conversations_store_name,
  custom_styles_by_user_index_name,
  custom_styles_store_name,
  meetings_store_name,
  notebooks_store_name,
  person_information_store_name,
  tool_results_store_name,
} from "./indexed_db";
import { run_storage_transaction } from "./seam/database_seam";

const user_database_store_names = [
  conversations_store_name,
  conversation_categories_store_name,
  tool_results_store_name,
  notebooks_store_name,
  person_information_store_name,
  meetings_store_name,
  custom_styles_store_name,
];

// The one multi-store transaction that removes a user's rows from every store keyed by user.
export async function delete_user_database_records(user_id: string): Promise<void> {
  await run_storage_transaction({
    store_names: user_database_store_names,
    operate: (handle) => {
      handle.get_records_by_index_key({
        store_name: conversations_store_name,
        index_name: conversations_by_user_index_name,
        index_key: user_id,
        validate: validate_stored_conversation,
        receive_records: (conversations) => {
          // No category counting: every conversation of the user goes, and every category of the user goes with it below.
          for (const conversation of conversations) {
            handle.delete_record({ store_name: conversations_store_name, key: conversation.conversation_id });
            delete_tool_results_of_turns(
              handle,
              conversation.turns.map((turn) => turn.turn_id),
            );
          }
        },
      });

      handle.get_primary_keys_by_index_key({
        store_name: conversation_categories_store_name,
        index_name: conversation_categories_by_user_index_name,
        index_key: user_id,
        receive_keys: (keys) => {
          for (const key of keys) handle.delete_record({ store_name: conversation_categories_store_name, key });
        },
      });

      handle.get_primary_keys_by_index_key({
        store_name: custom_styles_store_name,
        index_name: custom_styles_by_user_index_name,
        index_key: user_id,
        receive_keys: (keys) => {
          for (const key of keys) handle.delete_record({ store_name: custom_styles_store_name, key });
        },
      });

      // A delete of a key that is not there is a value and not an error, so a user without one of these needs no guard.
      handle.delete_record({ store_name: notebooks_store_name, key: user_id });
      handle.delete_record({ store_name: person_information_store_name, key: user_id });
      // The prefix delete's precondition holds here: the only key component after the prefix is meeting_kind, which is a string.
      handle.delete_records_with_key_prefix({ store_name: meetings_store_name, key_prefix: [user_id] });
    },
  });
}
