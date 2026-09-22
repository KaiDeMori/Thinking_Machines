export type Locale_id = "english" | "deutsch" | "espanol";

export const default_locale_id: Locale_id = "english";

export const locale_options: readonly { id: Locale_id; endonym: string }[] = [
  { id: "english", endonym: "English" },
  { id: "deutsch", endonym: "Deutsch" },
  { id: "espanol", endonym: "Español" },
];

export function resolve_locale_id(stored_language: string | null): Locale_id {
  const normalised = (stored_language ?? "").trim().toLowerCase();
  const match = locale_options.find((option) => option.id === normalised);
  return match ? match.id : default_locale_id;
}
