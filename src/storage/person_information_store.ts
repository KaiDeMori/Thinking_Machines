import { person_information_store_name } from "./indexed_db";
import { read_record, run_storage_transaction_steps, type Storage_transaction_step } from "./seam/database_seam";
import {
  expect_non_empty_string,
  expect_object,
  expect_string,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";

export const person_information_heading = "Who I'm thinking with";

export interface Stored_person_information {
  user_id: string;
  content: string;
}

export const validate_stored_person_information: Record_validator<Stored_person_information> = (
  value,
  field_path_prefix = "",
) => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  return {
    user_id: expect_non_empty_string(record.user_id, join_field_path(field_path_prefix, "user_id")),
    content: expect_string(record.content, join_field_path(field_path_prefix, "content")),
  };
};

export async function read_person_information(user_id: string): Promise<string | null> {
  const record = await read_record({
    store_name: person_information_store_name,
    key: user_id,
    validate: validate_stored_person_information,
  });
  return record === null ? null : record.content;
}

export function write_person_information_step(user_id: string, content: string): Storage_transaction_step {
  return (handle, continue_with) => {
    handle.put_record({
      store_name: person_information_store_name,
      record: { user_id, content },
      validate: validate_stored_person_information,
    });
    continue_with();
  };
}

export async function write_person_information(user_id: string, content: string): Promise<void> {
  await run_storage_transaction_steps({
    store_names: [person_information_store_name],
    steps: [write_person_information_step(user_id, content)],
  });
}
