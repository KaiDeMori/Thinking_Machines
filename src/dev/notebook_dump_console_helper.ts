import {
  await_request,
  notebooks_store_name,
  open_thinking_machines_database,
} from "../storage/indexed_db";
import type { Stored_notebook } from "../storage/notebook_store";
import { read_named_users } from "../storage/user_store";

// Dev-console convenience: print every stored notebook, page by page, in a form that copies
// cleanly out of the browser dev tools — the raw object inspector mangles multi-line markdown.
// The whole dump is assembled into one string and emitted with a single console.log, so it
// selects and copies as one block. Installed on window (see main.ts).
//
// Usage, in the browser dev tools:
//   await dump_notebook()
async function dump_notebook(): Promise<void> {
  console.log(await format_all_notebooks());
}

async function format_all_notebooks(): Promise<string> {
  const notebooks = await read_all_notebooks();
  if (notebooks.length === 0) return "No notebooks stored yet.";

  const username_by_user_id = new Map(
    read_named_users().map((user) => [user.user_id, user.username]),
  );

  return notebooks
    .map((notebook) => {
      const owner = username_by_user_id.get(notebook.user_id) ?? "(unnamed / in-progress)";
      const page_titles = Object.keys(notebook.pages);
      const header = `══ notebook — ${owner} — ${notebook.user_id} — ${page_titles.length} page(s) ══`;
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

export function install_notebook_dump_console_helper(): void {
  Object.assign(window, { dump_notebook });
}
