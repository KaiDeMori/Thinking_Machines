import { delete_session_state } from "./session_state_store";
import { delete_unsent_prompts } from "./unsent_prompt_store";
import { delete_user_database_records } from "./user_database_deletion";
import {
  clear_current_user_id,
  delete_user_record,
  read_current_user_id,
  read_named_users,
  set_current_user,
} from "./user_store";

export async function delete_user(user_id: string): Promise<void> {
  await delete_user_database_records(user_id);
  delete_session_state(user_id);
  delete_unsent_prompts(user_id);
  const was_current = read_current_user_id() === user_id;
  delete_user_record(user_id);
  if (was_current) {
    const next = read_named_users()[0];
    if (next) {
      set_current_user(next.user_id);
    } else {
      clear_current_user_id();
    }
  }
}
