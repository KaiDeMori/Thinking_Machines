import {
  await_request,
  notebooks_store_name,
  open_personal_data_database,
  person_information_store_name,
} from "../storage/indexed_db";
import type { Stored_notebook } from "../storage/notebook_store";
import type { Stored_person_information } from "../storage/person_information_store";
import { person_information_heading } from "../storage/person_information_store";
import { register_otis_console } from "./otis_console";

async function dump_notebook(): Promise<void> {
  const person_information_records = await read_all_person_information();
  if (person_information_records.length === 0) {
    console.log(`No '${person_information_heading}' stored yet.`);
  } else {
    for (const record of person_information_records) {
      log_person_information(record);
    }
  }

  const notebooks = await read_all_notebooks();
  if (notebooks.length === 0) {
    console.log("No notebooks stored yet.");
    return;
  }
  for (const notebook of notebooks) {
    log_notebook(notebook);
  }
}

function log_person_information(record: Stored_person_information): void {
  console.log(`══ ${person_information_heading} ══`, record.content || "(empty)");
}

function log_notebook(notebook: Stored_notebook): void {
  console.log("══ notebook ══", { page_count: Object.keys(notebook.pages).length }, notebook.pages);
}

async function read_all_notebooks(): Promise<Stored_notebook[]> {
  const database = await open_personal_data_database();
  try {
    const transaction = database.transaction(notebooks_store_name, "readonly");
    const store = transaction.objectStore(notebooks_store_name);
    return await await_request(store.getAll() as IDBRequest<Stored_notebook[]>);
  } finally {
    database.close();
  }
}

async function read_all_person_information(): Promise<Stored_person_information[]> {
  const database = await open_personal_data_database();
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
