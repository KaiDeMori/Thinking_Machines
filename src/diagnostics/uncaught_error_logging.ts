import { Storage_failure } from "../storage/seam/storage_failure";
import { log_uncaught_error } from "./file_log";

export function install_uncaught_error_logging(): void {
  window.addEventListener("error", (event) => {
    log_uncaught_error({ source: "error", detail: describe_error_event(event) });
  });
  window.addEventListener("unhandledrejection", (event) => {
    log_uncaught_error({ source: "unhandledrejection", detail: describe_thrown_value(event.reason) });
  });
}

export function describe_error_event(event: ErrorEvent): string {
  const location = event.filename ? `${event.filename}:${event.lineno}:${event.colno}` : "";
  const has_error_object = event.error !== undefined && event.error !== null;
  const detail = has_error_object ? describe_thrown_value(event.error) : event.message;
  return location ? `${detail}\n(at ${location})` : detail;
}

export function describe_thrown_value(value: unknown): string {
  // A storage failure thrown past its halt reaches the log here as an uncaught error or an unhandled rejection. Its message quotes the stored value, so the log gets the description without it.
  if (value instanceof Storage_failure) return value.description_without_stored_value;
  if (value instanceof Error) {
    return value.stack ? value.stack : `${value.name}: ${value.message}`;
  }
  return String(value);
}
