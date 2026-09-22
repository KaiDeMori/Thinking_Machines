/** Raised when the browser holds a database written under a schema version other than the one this build opens, which no upgrade path carries across. */
export class Database_upgrade_refused extends Error {
  readonly stored_version: number;
  readonly opened_version: number;

  constructor(parts: { stored_version: number; opened_version: number }) {
    super(
      `The stored data is at database schema version ${String(parts.stored_version)} and this build opens database schema version ${String(parts.opened_version)}.`,
    );
    this.name = "Database_upgrade_refused";
    this.stored_version = parts.stored_version;
    this.opened_version = parts.opened_version;
  }
}

export type Database_upgrade_handler = (refusal: Database_upgrade_refused) => void;

let registered_handler: Database_upgrade_handler | undefined;

export function register_database_upgrade_handler(handle_refusal: Database_upgrade_handler): void {
  registered_handler = handle_refusal;
}

export function clear_database_upgrade_handler(): void {
  registered_handler = undefined;
}

// Kept apart from the unreadable-data failure because the two say different things: that one names a record that could not be read and can be repaired by hand, this one names two version numbers and nothing the person can act on.
export function report_database_upgrade_refusal(refusal: Database_upgrade_refused): never {
  if (registered_handler) {
    try {
      registered_handler(refusal);
    } catch (handler_error) {
      console.error(handler_error);
    }
  }
  throw refusal;
}
