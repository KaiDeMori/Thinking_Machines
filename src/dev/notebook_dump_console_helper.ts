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
  const username_by_user_id = new Map(
    read_named_users().map((user) => [user.user_id, user.username]),
  );
  const owner_of = (user_id: string) =>
    username_by_user_id.get(user_id) ?? "(unnamed / in-progress)";

  const person_information_records = await read_all_person_information();
  if (person_information_records.length === 0) {
    console.log(`No '${person_information_heading}' stored yet.`);
  } else {
    for (const record of person_information_records) {
      log_person_information(record, owner_of);
    }
  }

  const notebooks = await read_all_notebooks();
  if (notebooks.length === 0) {
    console.log("No notebooks stored yet.");
    return;
  }
  for (const notebook of notebooks) {
    log_notebook(notebook, owner_of);
  }
}

function log_person_information(
  record: Stored_person_information,
  owner_of: (user_id: string) => string,
): void {
  console.log(
    `══ ${person_information_heading} ══`,
    { owner: owner_of(record.user_id), user_id: record.user_id },
    record.content || "(empty)",
  );
}

function log_notebook(notebook: Stored_notebook, owner_of: (user_id: string) => string): void {
  console.log(
    "══ notebook ══",
    {
      owner: owner_of(notebook.user_id),
      user_id: notebook.user_id,
      page_count: Object.keys(notebook.pages).length,
    },
    notebook.pages,
  );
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
