import {
  await_request,
  custom_styles_by_user_index_name,
  custom_styles_store_name,
  open_thinking_machines_database,
  run_write_transaction,
} from "./indexed_db";

/**
 * The captured image rides in the record as a Blob — structured clone carries it — so a style is one self-contained record with no separate image namespace.
 * The settings stay the world's flat engine object; the loading world casts them to its own type.
 */
export interface Stored_custom_style {
  style_id: string;
  user_id: string;
  world_id: string;
  display_name: string;
  created_at: string;
  image_blob: Blob;
  settings: object;
}

export function mint_style_id(): string {
  return crypto.randomUUID();
}

export function build_custom_style_record(parts: {
  style_id: string;
  user_id: string;
  world_id: string;
  display_name: string;
  created_at: string;
  image_blob: Blob;
  settings: object;
}): Stored_custom_style {
  return {
    style_id: parts.style_id,
    user_id: parts.user_id,
    world_id: parts.world_id,
    display_name: parts.display_name,
    created_at: parts.created_at,
    image_blob: parts.image_blob,
    settings: parts.settings,
  };
}

export async function read_custom_styles_for_user(user_id: string): Promise<Stored_custom_style[]> {
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(custom_styles_store_name, "readonly");
    const index = transaction
      .objectStore(custom_styles_store_name)
      .index(custom_styles_by_user_index_name);
    return await await_request(index.getAll(user_id) as IDBRequest<Stored_custom_style[]>);
  } finally {
    database.close();
  }
}

export async function put_custom_style(record: Stored_custom_style): Promise<void> {
  const database = await open_thinking_machines_database();
  try {
    await run_write_transaction(database, custom_styles_store_name, (store) => store.put(record));
  } finally {
    database.close();
  }
}

export async function delete_custom_style_record(style_id: string): Promise<void> {
  const database = await open_thinking_machines_database();
  try {
    await run_write_transaction(database, custom_styles_store_name, (store) => store.delete(style_id));
  } finally {
    database.close();
  }
}
