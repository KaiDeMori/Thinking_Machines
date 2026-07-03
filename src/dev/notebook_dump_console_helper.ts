import {
  await_request,
  notebooks_store_name,
  open_thinking_machines_database,
  person_information_store_name,
} from "../storage/indexed_db";
import type { Stored_notebook } from "../storage/notebook_store";
import type { Stored_person_information } from "../storage/person_information_store";
import { person_information_heading } from "../storage/person_information_store";
import { read_named_users } from "../storage/user_store";
import { register_otis_console } from "./otis_console";

async function dump_notebook(): Promise<void> {
  console.log(await format_notebook_dump());
}

async function format_notebook_dump(): Promise<string> {
  const username_by_user_id = new Map(
    read_named_users().map((user) => [user.user_id, user.username]),
  );
  const owner_of = (user_id: string) =>
    username_by_user_id.get(user_id) ?? "(unnamed / in-progress)";

  return `${await format_all_person_information(owner_of)}\n\n\n${await format_all_notebooks(owner_of)}`;
}

async function format_all_person_information(
  owner_of: (user_id: string) => string,
): Promise<string> {
  const records = await read_all_person_information();
  if (records.length === 0) return `No '${person_information_heading}' stored yet.`;
  return records
    .map((record) => {
      const header = `══ ${person_information_heading} — ${owner_of(record.user_id)} — ${record.user_id} ══`;
      return `${header}\n${record.content || "(empty)"}`;
    })
    .join("\n\n\n");
}

async function format_all_notebooks(owner_of: (user_id: string) => string): Promise<string> {
  const notebooks = await read_all_notebooks();
  if (notebooks.length === 0) return "No notebooks stored yet.";

  return notebooks
    .map((notebook) => {
      const page_titles = Object.keys(notebook.pages);
      const header = `══ notebook — ${owner_of(notebook.user_id)} — ${notebook.user_id} — ${page_titles.length} page(s) ══`;
      if (page_titles.length === 0) return `${header}\n(no pages yet)`;
      const pages = Object.entries(notebook.pages)
        .map(([page_title, markdown]) => `─── ${page_title} ───\n${markdown}`)
        .join("\n\n");
      return `${header}\n\n${pages}`;
    })
    .join("\n\n\n");
}

async function read_all_notebooks(): Promise<Stored_notebook[]> {
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(notebooks_store_name, "readonly");
    const store = transaction.objectStore(notebooks_store_name);
    return await await_request(store.getAll() as IDBRequest<Stored_notebook[]>);
  } finally {
    database.close();
  }
}

async function read_all_person_information(): Promise<Stored_person_information[]> {
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(person_information_store_name, "readonly");
    const store = transaction.objectStore(person_information_store_name);
    return await await_request(store.getAll() as IDBRequest<Stored_person_information[]>);
  } finally {
    database.close();
  }
}

export function install_notebook_dump_console_helper(): void {
  register_otis_console({ dump_notebook });
}
