import { meetings_store_name, notebooks_store_name, person_information_store_name } from "./indexed_db";
import { is_meeting_wrapped, validate_stored_meeting, type Meeting_kind, type Stored_meeting } from "./meeting_store";
import { run_storage_transaction } from "./seam/database_seam";

const unwrapped_meeting_discard_store_names = [
  meetings_store_name,
  notebooks_store_name,
  person_information_store_name,
];

// Only a wrapped meeting is ever returned. An unwrapped meeting is discarded together with everything
// the abandoned run wrote — the meeting record, the person information, and the notebook — in one transaction.
export async function discard_unwrapped_meeting(
  user_id: string,
  meeting_kind: Meeting_kind,
): Promise<Stored_meeting | null> {
  let surviving_meeting: Stored_meeting | null = null;
  await run_storage_transaction({
    store_names: unwrapped_meeting_discard_store_names,
    operate: (handle) => {
      handle.get_record({
        store_name: meetings_store_name,
        key: [user_id, meeting_kind],
        validate: validate_stored_meeting,
        receive_record: (record) => {
          if (record === null) return;
          if (is_meeting_wrapped(record)) {
            surviving_meeting = record;
            return;
          }
          handle.delete_record({ store_name: notebooks_store_name, key: user_id });
          handle.delete_record({ store_name: person_information_store_name, key: user_id });
          // The prefix delete's precondition holds here: the only key component after the prefix is meeting_kind, which is a string.
          handle.delete_records_with_key_prefix({ store_name: meetings_store_name, key_prefix: [user_id] });
        },
      });
    },
  });
  return surviving_meeting;
}
