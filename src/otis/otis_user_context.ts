import { read_current_user } from "../storage/user_store";
import { read_user_profile, type Stored_user_profile } from "../storage/user_profile_store";
import {
  notebook_reserved_page_title,
  read_notebook,
  type Stored_notebook,
} from "../storage/notebook_store";
import { resolve_locale_id } from "../localisation/locale";
import { language_hint_for_locale } from "../localisation/language_hint";
import type { Otis_user_context } from "./otis_prompt_assembler";

// Gathers the dynamic per-user context the assembler renders into Otis's system prompt: the
// notebook's reserved page "Who I'm thinking with" and its other page titles, the active situation from the
// user's profile, and the language hint derived from the user's resolved locale (a soft
// preference — see planning/internationalisation.md). Everything stays null/empty until
// onboarding and later Topics seed it, in which case the assembler omits the empty parts.
export async function build_user_context_for_current_user(): Promise<Otis_user_context> {
  const current_user = read_current_user();
  if (!current_user) return assemble_user_context(null, null, null);
  const [notebook, profile] = await Promise.all([
    read_notebook(current_user.user_id),
    read_user_profile(current_user.user_id),
  ]);
  const language_hint = language_hint_for_locale(resolve_locale_id(current_user.language));
  return assemble_user_context(language_hint, notebook, profile);
}

// The pure mapping from stored data to the assembler's structured context. The reserved page
// rides in full; the other page titles ride as a list (their bodies are fetched on demand via
// the notebook_read_page tool — see planning/otis_notebook.md).
export function assemble_user_context(
  language_hint: string | null,
  notebook: Stored_notebook | null,
  profile: Stored_user_profile | null,
): Otis_user_context {
  const dynamic_page_titles = notebook
    ? Object.keys(notebook.pages).filter((title) => title !== notebook_reserved_page_title)
    : [];
  return {
    reserved_page: notebook?.pages[notebook_reserved_page_title] ?? null,
    notebook_page_titles: dynamic_page_titles.length > 0 ? dynamic_page_titles : null,
    user_situation: profile?.user_situation ?? null,
    language_hint,
  };
}
