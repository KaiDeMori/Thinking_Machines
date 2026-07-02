import {
  await_request,
  notebooks_store_name,
  open_thinking_machines_database,
  run_write_transaction,
} from "./indexed_db";

// The per-user notebook: Otis's own honest read of the person, kept as an open map of
// page_title -> markdown, one record per user. The reserved "Who I'm thinking with" special page
// is the persistent model of the user (formerly the character sheet) and always rides in the
// prompt's user_context; every other page is dynamic and read on demand. These are the storage
// primitives only — the rule-enforcing notebook_* tool handlers (create-before-write, the
// protected special page, the teaching errors) sit above them (see planning/otis_notebook.md and
// planning/data_and_storage.md).

export const notebook_special_page_title = "Who I'm thinking with";

// The model reaches for the special page in its own casing and sometimes a curly apostrophe; all
// of those name the one reserved page, so identity is decided on a normalised form. This keeps a
// stray capital from spawning a second copy beside the canonical page (see the case
// normalisation note in planning/otis_notebook.md).
function normalise_page_title(page_title: string): string {
  return page_title
    .trim()
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ");
}

const normalised_special_page_title = normalise_page_title(notebook_special_page_title);

export function is_special_page_title(page_title: string): boolean {
  return normalise_page_title(page_title) === normalised_special_page_title;
}

export interface Stored_notebook {
  user_id: string;
  pages: Record<string, string>;
}

export async function read_notebook(user_id: string): Promise<Stored_notebook | null> {
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(notebooks_store_name, "readonly");
    const store = transaction.objectStore(notebooks_store_name);
    const notebook = await await_request(
      store.get(user_id) as IDBRequest<Stored_notebook | undefined>,
    );
    return notebook ?? null;
  } finally {
    database.close();
  }
}

export async function write_notebook_page(
  user_id: string,
  page_title: string,
  markdown: string,
): Promise<void> {
  await update_notebook(user_id, (notebook) => ({
    ...notebook,
    pages: { ...notebook.pages, [page_title]: markdown },
  }));
}

export async function delete_notebook_page(user_id: string, page_title: string): Promise<void> {
  await update_notebook(user_id, (notebook) => {
    const pages = { ...notebook.pages };
    delete pages[page_title];
    return { ...notebook, pages };
  });
}

async function update_notebook(
  user_id: string,
  change: (notebook: Stored_notebook) => Stored_notebook,
): Promise<void> {
  const existing = await read_notebook(user_id);
  const next = change(existing ?? { user_id, pages: {} });
  const database = await open_thinking_machines_database();
  try {
    await run_write_transaction(database, notebooks_store_name, (store) => store.put(next));
  } finally {
    database.close();
  }
}
