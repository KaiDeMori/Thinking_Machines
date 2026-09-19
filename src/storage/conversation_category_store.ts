import {
  await_request,
  conversation_categories_by_user_index_name,
  conversation_categories_store_name,
  open_thinking_machines_database,
  run_write_transaction,
} from "./indexed_db";
import { compare_by_created_at } from "./conversation_store";

// One level, no nesting, no description: the titles and summaries of the conversations inside describe a category better than a stored line could.
export interface Stored_conversation_category {
  category_id: string;
  user_id: string;
  name: string;
  created_at: string;
}

// Creation order, oldest first.
export async function read_categories_for_user(user_id: string): Promise<Stored_conversation_category[]> {
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(conversation_categories_store_name, "readonly");
    const index = transaction
      .objectStore(conversation_categories_store_name)
      .index(conversation_categories_by_user_index_name);
    const categories = await await_request(index.getAll(user_id) as IDBRequest<Stored_conversation_category[]>);
    return categories.sort(compare_by_created_at);
  } finally {
    database.close();
  }
}

// Uniqueness of the name per user is the caller's duty through find_category_by_name; the store writes what it is given.
export async function create_category(user_id: string, name: string): Promise<Stored_conversation_category> {
  const category: Stored_conversation_category = {
    category_id: crypto.randomUUID(),
    user_id,
    name: normalise_category_name(name),
    created_at: new Date().toISOString(),
  };
  const database = await open_thinking_machines_database();
  try {
    await run_write_transaction(database, conversation_categories_store_name, (store) => store.put(category));
  } finally {
    database.close();
  }
  return category;
}

export async function rename_category(category_id: string, name: string): Promise<void> {
  const database = await open_thinking_machines_database();
  try {
    await run_write_transaction(database, conversation_categories_store_name, (store) => {
      const get_request = store.get(category_id);
      get_request.onsuccess = () => {
        const category = get_request.result as Stored_conversation_category | undefined;
        if (category) {
          category.name = normalise_category_name(name);
          store.put(category);
        }
      };
    });
  } finally {
    database.close();
  }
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
