export class Storage_failure extends Error {
  readonly location: string;

  constructor(parts: { location: string; detail: string; cause?: unknown }) {
    // The detail may be a validation error's own message, which is a full sentence, so its closing period is dropped before this sentence adds its own.
    const detail = parts.detail.replace(/\.$/, "");
    super(
      `Stored data at ${parts.location} could not be read: ${detail}. Nothing was written or deleted on this operation. The stored value has to be repaired or removed by hand.`,
      parts.cause === undefined ? undefined : { cause: parts.cause },
    );
    this.name = "Storage_failure";
    this.location = parts.location;
  }
}

export type Storage_failure_handler = (failure: Storage_failure) => void;

let registered_handler: Storage_failure_handler | undefined;

export function register_storage_failure_handler(handle_failure: Storage_failure_handler): void {
  registered_handler = handle_failure;
}

export function clear_storage_failure_handler(): void {
  registered_handler = undefined;
}

export function report_storage_failure(parts: { location: string; detail: string; cause?: unknown }): never {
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
