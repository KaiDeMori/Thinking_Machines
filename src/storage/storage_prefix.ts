// The Backup and `tabula_rasa` select what belongs to the app by this prefix, because the HTTP origin serves more than this app.
export const storage_prefix = "otis_dio_";

// Every storage key and database name carries this type, so a name without the prefix fails the typecheck instead of falling silently outside what the Backup and `tabula_rasa` reach.
export type Prefixed_storage_identifier = `otis_dio_${string}`;
