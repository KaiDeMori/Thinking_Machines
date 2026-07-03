import {
  await_request,
  open_thinking_machines_database,
  person_information_store_name,
  run_write_transaction,
} from "./indexed_db";

export const person_information_heading = "Who I'm thinking with";

export interface Stored_person_information {
  user_id: string;
  content: string;
}

export async function read_person_information(user_id: string): Promise<string | null> {
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(person_information_store_name, "readonly");
    const store = transaction.objectStore(person_information_store_name);
    const record = await await_request(
      store.get(user_id) as IDBRequest<Stored_person_information | undefined>,
    );
    return record?.content ?? null;
  } finally {
    database.close();
  }
}

export async function write_person_information(user_id: string, content: string): Promise<void> {
  const database = await open_thinking_machines_database();
  try {
    await run_write_transaction(database, person_information_store_name, (store) =>
      store.put({ user_id, content }),
    );
  } finally {
    database.close();
  }
}
