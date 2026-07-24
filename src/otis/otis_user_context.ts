import { read_current_user } from "../storage/user_store";
import { read_notebook, type Stored_notebook } from "../storage/notebook_store";
import { read_person_information } from "../storage/person_information_store";
import { resolve_locale_id } from "../localisation/locale";
import { language_hint_for_locale } from "../localisation/language_hint";

export interface Otis_user_context {
  person_information: string | null;
  notebook_page_titles: string[] | null;
  language_hint: string | null;
}

export async function build_user_context_for_current_user(): Promise<Otis_user_context> {
  const current_user = read_current_user();
  if (!current_user) return assemble_user_context(null, null, null);
  const [notebook, person_information] = await Promise.all([
    read_notebook(current_user.user_id),
    read_person_information(current_user.user_id),
  ]);
  const language_hint = language_hint_for_locale(resolve_locale_id(current_user.language));
  return assemble_user_context(language_hint, person_information, notebook);
}

export function assemble_user_context(
  language_hint: string | null,
  person_information: string | null,
  notebook: Stored_notebook | null,
): Otis_user_context {
  const page_titles = notebook ? Object.keys(notebook.pages) : [];
  return {
    person_information,
    notebook_page_titles: page_titles.length > 0 ? page_titles : null,
    language_hint,
  };
}
