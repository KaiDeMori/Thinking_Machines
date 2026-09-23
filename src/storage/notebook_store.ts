import { notebooks_store_name } from "./indexed_db";
import { read_record, run_storage_transaction_steps, type Storage_transaction_step } from "./seam/database_seam";
import {
  expect_non_empty_string,
  expect_object,
  expect_string,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";

export interface Stored_notebook {
  user_id: string;
  pages: Record<string, string>;
}

export const validate_stored_notebook: Record_validator<Stored_notebook> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const pages_path = join_field_path(field_path_prefix, "pages");
  return {
    user_id: expect_non_empty_string(record.user_id, join_field_path(field_path_prefix, "user_id")),
    pages: Object.fromEntries(
      Object.entries(expect_object(record.pages, pages_path)).map(
        ([page_title, markdown]): [string, string] => [
          page_title,
          expect_string(markdown, join_field_path(pages_path, page_title)),
        ],
      ),
    ),
  };
};

export async function read_notebook(user_id: string): Promise<Stored_notebook | null> {
  return read_record({ store_name: notebooks_store_name, key: user_id, validate: validate_stored_notebook });
}

// The notebook the change receives is the object the seam re-validates and puts, so a change edits it in place rather than handing back a new one. Get and put share one transaction, so two writes in flight cannot lose a page, and the create callback covers the first page of a user who has no record yet.
export function write_notebook_page_step(user_id: string, page_title: string, markdown: string): Storage_transaction_step {
  return (handle, continue_with) => {
    handle.mutate_record<Stored_notebook>({
      store_name: notebooks_store_name,
      key: user_id,
      validate: validate_stored_notebook,
      create: () => ({ user_id, pages: {} }),
      change: (notebook) => {
        if (notebook.pages[page_title] === markdown) return "unchanged";
        notebook.pages[page_title] = markdown;
        return "changed";
      },
      receive_outcome: () => continue_with(),
    });
  };
}

export function delete_notebook_page_step(user_id: string, page_title: string): Storage_transaction_step {
  return (handle, continue_with) => {
    handle.mutate_record<Stored_notebook>({
      store_name: notebooks_store_name,
      key: user_id,
      validate: validate_stored_notebook,
      create: () => ({ user_id, pages: {} }),
      change: (notebook) => {
        if (!Object.prototype.hasOwnProperty.call(notebook.pages, page_title)) return "unchanged";
        delete notebook.pages[page_title];
        return "changed";
      },
      receive_outcome: () => continue_with(),
    });
  };
}

export async function write_notebook_page(user_id: string, page_title: string, markdown: string): Promise<void> {
  await run_storage_transaction_steps({
    store_names: [notebooks_store_name],
    steps: [write_notebook_page_step(user_id, page_title, markdown)],
  });
}

export async function delete_notebook_page(user_id: string, page_title: string): Promise<void> {
  await run_storage_transaction_steps({
    store_names: [notebooks_store_name],
    steps: [delete_notebook_page_step(user_id, page_title)],
  });
}
