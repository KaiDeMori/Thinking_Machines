import type { Stored_conversation } from "./conversation_store";
import {
  conversation_categories_by_user_index_name,
  conversation_categories_store_name,
  conversations_by_user_index_name,
  conversations_store_name,
  custom_styles_by_user_index_name,
  custom_styles_store_name,
  meetings_store_name,
  notebooks_store_name,
  open_thinking_machines_database,
  person_information_store_name,
  run_multi_store_write_transaction,
  tool_results_by_turn_index_name,
  tool_results_store_name,
} from "./indexed_db";

const user_database_store_names = [
  conversations_store_name,
  conversation_categories_store_name,
  tool_results_store_name,
  notebooks_store_name,
  person_information_store_name,
  meetings_store_name,
  custom_styles_store_name,
];

// The deletions below are scoped by user_id, and IDBIndex.getAll treats an undefined query as "match every record" rather than none, so an unusable id would select every user's rows.
// Checked before the database is opened, so a record that cannot name its user fails loudly with nothing queued and nothing written.
function assert_usable_user_id(user_id: string): void {
  if (typeof user_id !== "string" || user_id === "") {
    throw new Error(
      `Cannot delete a user's records: expected a user_id string, received ${String(user_id)}.`,
    );
  }
}

// The one multi-store transaction that removes a user's rows from every store keyed by user. Every request
// below is issued in the callback or from a previous request's onsuccess, and nothing is awaited, per the
// rule at run_multi_store_write_transaction: the transaction auto-commits the moment no request is pending.
export async function delete_user_database_records(user_id: string): Promise<void> {
  assert_usable_user_id(user_id);
  const database = await open_thinking_machines_database();
  try {
    await run_multi_store_write_transaction(database, user_database_store_names, (transaction) => {
      const conversations = transaction.objectStore(conversations_store_name);
      const conversations_request = conversations.index(conversations_by_user_index_name).getAll(user_id);
      conversations_request.onsuccess = () => {
        // No category counting: every conversation of the user goes, and every category of the user goes with it below.
        for (const conversation of conversations_request.result as Stored_conversation[]) {
          conversations.delete(conversation.conversation_id);
          delete_tool_results_of_turns_in_transaction(
            transaction,
            conversation.turns.map((turn) => turn.turn_id),
          );
        }
      };

      const conversation_categories = transaction.objectStore(conversation_categories_store_name);
      const category_keys_request = conversation_categories
        .index(conversation_categories_by_user_index_name)
        .getAllKeys(user_id);
      category_keys_request.onsuccess = () => {
        for (const key of category_keys_request.result) conversation_categories.delete(key);
      };

      const custom_styles = transaction.objectStore(custom_styles_store_name);
      const custom_style_keys_request = custom_styles.index(custom_styles_by_user_index_name).getAllKeys(user_id);
      custom_style_keys_request.onsuccess = () => {
        for (const key of custom_style_keys_request.result) custom_styles.delete(key);
      };

      // IDBObjectStore.delete on a missing key resolves without error, so a user without one of these needs no guard.
      transaction.objectStore(notebooks_store_name).delete(user_id);
      transaction.objectStore(person_information_store_name).delete(user_id);
      // The meetings key is [user_id, meeting_kind]. An array key sorts after every string, and a shorter
      // prefix sorts before every extension of it, so this bound range holds every meeting of this user and no other.
      transaction.objectStore(meetings_store_name).delete(IDBKeyRange.bound([user_id], [user_id, []]));
    });
  } finally {
    database.close();
  }
}

// A private copy of the raw tool-result deletion the conversation store held before it moved onto the seam. This module still runs on one raw multi-store transaction and has no seam handle to hand over; the copy goes in Step 5 with the rest of the module's raw code.
function delete_tool_results_of_turns_in_transaction(transaction: IDBTransaction, turn_ids: string[]): void {
  const tool_results = transaction.objectStore(tool_results_store_name);
  const by_turn = tool_results.index(tool_results_by_turn_index_name);
  for (const turn_id of turn_ids) {
    const keys_request = by_turn.getAllKeys(IDBKeyRange.only(turn_id));
    keys_request.onsuccess = () => {
      for (const key of keys_request.result) tool_results.delete(key);
    };
  }
}
