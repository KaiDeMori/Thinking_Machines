import { read_current_user } from "../storage/user_store";
import {
  notebook_reserved_page_title,
  read_notebook,
  type Stored_notebook,
} from "../storage/notebook_store";
import { resolve_locale_id } from "../localisation/locale";
import { language_hint_for_locale } from "../localisation/language_hint";
import type { Otis_user_context } from "./otis_prompt_assembler";

export async function build_user_context_for_current_user(): Promise<Otis_user_context> {
  const current_user = read_current_user();
  if (!current_user) return assemble_user_context(null, null);
  const notebook = await read_notebook(current_user.user_id);
  const language_hint = language_hint_for_locale(resolve_locale_id(current_user.language));
  return assemble_user_context(language_hint, notebook);
}

export function assemble_user_context(
  language_hint: string | null,
  notebook: Stored_notebook | null,
): Otis_user_context {
  const dynamic_page_titles = notebook
    ? Object.keys(notebook.pages).filter((title) => title !== notebook_reserved_page_title)
    : [];
  return {
    reserved_page: notebook?.pages[notebook_reserved_page_title] ?? null,
    notebook_page_titles: dynamic_page_titles.length > 0 ? dynamic_page_titles : null,
    language_hint,
  };
}
