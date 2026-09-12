import { log_uncaught_error } from "./file_log";

export function install_uncaught_error_logging(): void {
  window.addEventListener("error", (event) => {
    log_uncaught_error({ source: "error", detail: describe_error_event(event) });
  });
  window.addEventListener("unhandledrejection", (event) => {
    log_uncaught_error({ source: "unhandledrejection", detail: describe_thrown_value(event.reason) });
  });
}

function describe_error_event(event: ErrorEvent): string {
  const location = event.filename ? `${event.filename}:${event.lineno}:${event.colno}` : "";
  const detail = event.error === undefined ? event.message : describe_thrown_value(event.error);
  return location ? `${detail}\n(at ${location})` : detail;
}

function describe_thrown_value(value: unknown): string {
  if (value instanceof Error) {
    return value.stack ? value.stack : `${value.name}: ${value.message}`;
  }
  return String(value);
}
