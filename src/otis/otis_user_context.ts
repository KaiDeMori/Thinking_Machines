import { read_current_user } from "../storage/user_store";
import { read_user_profile, type Stored_user_profile } from "../storage/user_profile_store";
import { resolve_locale_id } from "../localisation/locale";
import { language_hint_for_locale } from "../localisation/language_hint";
import type { Otis_user_context } from "./otis_prompt_assembler";

// Gathers the dynamic per-user context the assembler renders into Otis's system prompt: the
// character sheet and active situation from the user's profile, and the language hint derived
// from the user's resolved locale (a soft preference — see planning/internationalisation.md).
// Profile fields stay null until onboarding seeds them, in which case the assembler omits them.
export async function build_user_context_for_current_user(): Promise<Otis_user_context> {
  const current_user = read_current_user();
  if (!current_user) return assemble_user_context(null, null);
  const profile = await read_user_profile(current_user.user_id);
  const language_hint = language_hint_for_locale(resolve_locale_id(current_user.language));
  return assemble_user_context(language_hint, profile);
}

// The pure mapping from stored data to the assembler's structured context.
export function assemble_user_context(
  language_hint: string | null,
  profile: Stored_user_profile | null,
): Otis_user_context {
  return {
    character_sheet: profile?.character_sheet ?? null,
    user_situation: profile?.user_situation ?? null,
    language_hint,
  };
}
