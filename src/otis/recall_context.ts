import { read_notebook, type Stored_notebook } from "../storage/notebook_store";
import { read_person_information } from "../storage/person_information_store";

export interface Recall_context {
  person_information: string | null;
  notebook_page_titles: string[] | null;
}

export async function build_recall_context(): Promise<Recall_context> {
  const [notebook, person_information] = await Promise.all([read_notebook(), read_person_information()]);
  return assemble_recall_context(person_information, notebook);
}

export function assemble_recall_context(
  person_information: string | null,
  notebook: Stored_notebook | null,
): Recall_context {
  const page_titles = notebook ? Object.keys(notebook.pages) : [];
  return {
    person_information,
    notebook_page_titles: page_titles.length > 0 ? page_titles : null,
  };
}
