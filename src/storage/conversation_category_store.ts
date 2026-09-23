import { compare_by_created_at } from "./conversation_store";
import {
  conversation_categories_by_user_index_name,
  conversation_categories_store_name,
} from "./indexed_db";
import {
  read_records_by_index_key,
  run_storage_transaction_steps,
  type Storage_transaction_step,
} from "./seam/database_seam";
import {
  expect_non_empty_string,
  expect_object,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";

// One level, no nesting, no description: the titles and summaries of the conversations inside describe a category better than a stored line could.
export interface Stored_conversation_category {
  category_id: string;
  user_id: string;
  name: string;
  created_at: string;
}

export const validate_stored_conversation_category: Record_validator<Stored_conversation_category> = (
  value,
  field_path_prefix = "",
) => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  return {
    category_id: expect_non_empty_string(record.category_id, join_field_path(field_path_prefix, "category_id")),
    user_id: expect_non_empty_string(record.user_id, join_field_path(field_path_prefix, "user_id")),
    name: expect_non_empty_string(record.name, join_field_path(field_path_prefix, "name")),
    created_at: expect_non_empty_string(record.created_at, join_field_path(field_path_prefix, "created_at")),
  };
};

export class Category_absent_error extends Error {
  readonly category_id: string;

  constructor(parts: { category_id: string; operation: string }) {
    super(`The category "${parts.category_id}" is no longer in storage, so ${parts.operation} wrote nothing.`);
    this.name = "Category_absent_error";
    this.category_id = parts.category_id;
  }
}

// Creation order, oldest first.
export async function read_categories_for_user(user_id: string): Promise<Stored_conversation_category[]> {
  const categories = await read_records_by_index_key({
    store_name: conversation_categories_store_name,
    index_name: conversation_categories_by_user_index_name,
    index_key: user_id,
    validate: validate_stored_conversation_category,
  });
  return categories.sort(compare_by_created_at);
}

export function build_category_record(user_id: string, name: string): Stored_conversation_category {
  return {
    category_id: crypto.randomUUID(),
    user_id,
    name: normalise_category_name(name),
    created_at: new Date().toISOString(),
  };
}

export function put_category_step(category: Stored_conversation_category): Storage_transaction_step {
  return (handle, continue_with) => {
    handle.put_record({
      store_name: conversation_categories_store_name,
      record: category,
      validate: validate_stored_conversation_category,
    });
    continue_with();
  };
}

export function rename_category_step(category_id: string, name: string): Storage_transaction_step {
  return (handle, continue_with) => {
    handle.mutate_record({
      store_name: conversation_categories_store_name,
      key: category_id,
      validate: validate_stored_conversation_category,
      change: (category) => {
        const next_name = normalise_category_name(name);
        if (category.name === next_name) return "unchanged";
        category.name = next_name;
        return "changed";
      },
      receive_outcome: (outcome) => {
        if (outcome === "absent") {
          throw new Category_absent_error({ category_id, operation: "rename_category" });
        }
        continue_with();
      },
    });
  };
}

// Uniqueness of the name per user is the caller's duty through find_category_by_name; the store writes what it is given.
export async function create_category(user_id: string, name: string): Promise<Stored_conversation_category> {
  const category = build_category_record(user_id, name);
  await run_storage_transaction_steps({
    store_names: [conversation_categories_store_name],
    steps: [put_category_step(category)],
  });
  return category;
}

export async function rename_category(category_id: string, name: string): Promise<void> {
  await run_storage_transaction_steps({
    store_names: [conversation_categories_store_name],
    steps: [rename_category_step(category_id, name)],
  });
}

/**
 * The one matching rule for category names, shared by the dialog and the tools: trimmed, inner whitespace collapsed, compared case-insensitively.
 * A blank name matches nothing.
 */
export function find_category_by_name(
  categories: readonly Stored_conversation_category[],
  name: string,
): Stored_conversation_category | null {
  const wanted = comparable_category_name(name);
  if (!wanted) return null;
  return categories.find((category) => comparable_category_name(category.name) === wanted) ?? null;
}

export function normalise_category_name(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

function comparable_category_name(name: string): string {
  return normalise_category_name(name).toLowerCase();
}
