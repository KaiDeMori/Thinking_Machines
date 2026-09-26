import { person_information_store_name } from "./indexed_db";
import { read_record, run_storage_transaction_steps, type Storage_transaction_step } from "./seam/database_seam";
import {
  expect_object,
  expect_one_of,
  expect_string,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";

export const person_information_heading = "Who I'm thinking with";

export type Person_information_id = "person_information";

// The person information is the store's only record. Its key is a field of the record, because the Backup carries records without their keys, and the validator admits no other value, so no second record can be written.
export const single_person_information_id: Person_information_id = "person_information";

export interface Stored_person_information {
  person_information_id: Person_information_id;
  content: string;
}

export const validate_stored_person_information: Record_validator<Stored_person_information> = (
  value,
  field_path_prefix = "",
) => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  return {
    person_information_id: expect_one_of(
      record.person_information_id,
      [single_person_information_id],
      join_field_path(field_path_prefix, "person_information_id"),
    ),
    content: expect_string(record.content, join_field_path(field_path_prefix, "content")),
  };
};

export async function read_person_information(): Promise<string | null> {
  const record = await read_record({
    store_name: person_information_store_name,
    key: single_person_information_id,
    validate: validate_stored_person_information,
  });
  return record === null ? null : record.content;
}

export function write_person_information_step(content: string): Storage_transaction_step {
  return (handle, continue_with) => {
    handle.put_record({
      store_name: person_information_store_name,
      record: { person_information_id: single_person_information_id, content },
      validate: validate_stored_person_information,
    });
    continue_with();
  };
}

export async function write_person_information(content: string): Promise<void> {
  await run_storage_transaction_steps({
    store_names: [person_information_store_name],
    steps: [write_person_information_step(content)],
  });
}
