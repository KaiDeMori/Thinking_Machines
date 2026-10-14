// A failure told without the stored value: the store, the field and the reason. The caller passes no personal data in any of the three, so the diagnostics log can hold them.
interface Storage_failure_without_stored_value {
  store: string;
  field?: string;
  reason: string;
}

interface Storage_failure_parts {
  location: string;
  detail: string;
  cause?: unknown;
  without_stored_value?: Storage_failure_without_stored_value;
}

export class Storage_failure extends Error {
  readonly location: string;
  // The message quotes the stored value and stays on the screen with the person. The diagnostics log leaves the browser with a problem report, and a vaulted value can be personal, so the log holds this description instead.
  readonly description_without_stored_value: string;

  constructor(parts: Storage_failure_parts) {
    // The detail may be a validation error's own message, which is a full sentence, so its closing period is dropped before this sentence adds its own.
    const detail = parts.detail.replace(/\.$/, "");
    super(
      `Stored data at ${parts.location} could not be read: ${detail}. Nothing was written or deleted on this operation. The stored value has to be repaired or removed by hand.`,
      parts.cause === undefined ? undefined : { cause: parts.cause },
    );
    this.name = "Storage_failure";
    this.location = parts.location;
    this.description_without_stored_value = describe_without_stored_value(parts.without_stored_value);
  }
}

// A failure reported without its parts reaches the log as a failure with no further word, never with the message.
function describe_without_stored_value(parts: Storage_failure_without_stored_value | undefined): string {
  const lines = ["Storage_failure: stored data could not be read"];
  if (parts !== undefined) {
    lines.push(`store: ${parts.store}`);
    if (parts.field !== undefined) lines.push(`field: ${parts.field}`);
    lines.push(`reason: ${parts.reason}`);
  }
  return lines.join("\n");
}

export type Storage_failure_handler = (failure: Storage_failure) => void;

let registered_handler: Storage_failure_handler | undefined;

export function register_storage_failure_handler(handle_failure: Storage_failure_handler): void {
  registered_handler = handle_failure;
}

export function clear_storage_failure_handler(): void {
  registered_handler = undefined;
}

export function report_storage_failure(parts: Storage_failure_parts): never {
  const failure = new Storage_failure(parts);
  if (registered_handler) {
    try {
      registered_handler(failure);
    } catch (handler_error) {
      // A failing halt handler must not replace the storage failure with its own error, or the caller would see the wrong cause and the log would lose the real one.
      console.error(handler_error);
    }
  }
  throw failure;
}
