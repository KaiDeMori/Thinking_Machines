import { notebooks_store_name } from "./indexed_db";
import { mutate_record, read_record, type Record_change_answer } from "./seam/database_seam";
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

export async function write_notebook_page(
  user_id: string,
  page_title: string,
  markdown: string,
): Promise<void> {
  await update_notebook(user_id, (notebook) => {
    if (notebook.pages[page_title] === markdown) return "unchanged";
    notebook.pages[page_title] = markdown;
    return "changed";
  });
}

export async function delete_notebook_page(user_id: string, page_title: string): Promise<void> {
  await update_notebook(user_id, (notebook) => {
    if (!Object.prototype.hasOwnProperty.call(notebook.pages, page_title)) return "unchanged";
    delete notebook.pages[page_title];
    return "changed";
  });
}

// The notebook the change receives is the object the seam re-validates and puts, so a change edits it in place rather than handing back a new one. Get and put share one transaction, so two writes in flight cannot lose a page, and the create callback covers the first page of a user who has no record yet.
async function update_notebook(
  user_id: string,
  change: (notebook: Stored_notebook) => Record_change_answer,
): Promise<void> {
  await mutate_record({
    store_name: notebooks_store_name,
    key: user_id,
    validate: validate_stored_notebook,
    create: () => ({ user_id, pages: {} }),
    change,
  });
}
