/**
 * The single gate for Otis's diagnostic console logging.
 *
 * Every log line routes through one enable flag so the whole stream can be silenced or restored centrally.
 * The flag is resolved once at load: a persisted localStorage choice wins, otherwise the shipped default applies (the test runner stays quiet regardless).
 * Toggle it live from the browser console via `otis.logging`.
 *
 * Each line carries a channel tag (`[otis:realms]`, `[otis:tools]`, …) so the browser console's own text filter does per-channel filtering — no channel bookkeeping lives here.
 */

import { register_otis_console } from "../dev/otis_console";
import type { Prefixed_storage_identifier } from "../storage/storage_prefix";

const logging_enabled_by_default = true;
export const logging_enabled_storage_key: Prefixed_storage_identifier = "otis_dio_logging_enabled";
const default_preview_length = 200;

let logging_enabled = resolve_initial_logging_enabled();

type Console_level = "log" | "warn" | "error";

export interface Channel_logger {
  log(message: string, details?: unknown): void;
  warn(message: string, details?: unknown): void;
  error(message: string, details?: unknown): void;
}

export function create_logger(channel: string): Channel_logger {
  const tag = `[otis:${channel}]`;
  return {
    log: (message, details) => emit("log", tag, message, details),
    warn: (message, details) => emit("warn", tag, message, details),
    error: (message, details) => emit("error", tag, message, details),
  };
}

export function preview_for_log(value: unknown, max_length = default_preview_length): string {
  let text: string;
  if (typeof value === "string") {
    text = value;
  } else {
    try {
      text = JSON.stringify(value) ?? String(value);
    } catch {
      text = String(value);
    }
  }
  return text.length > max_length ? `${text.slice(0, max_length)}…` : text;
}

export function set_logging_enabled(enabled: boolean): void {
  logging_enabled = enabled;
  write_stored_logging_flag(enabled);
}

export function is_logging_enabled(): boolean {
  return logging_enabled;
}

export function install_otis_log_console_control(): void {
  register_otis_console({
    logging: {
      on: () => set_logging_enabled(true),
      off: () => set_logging_enabled(false),
      status: () => is_logging_enabled(),
    },
  });
  if (is_logging_enabled()) {
    create_logger("log").log("on — otis.logging.off() to silence, .on() to restore");
  }
}

function emit(level: Console_level, tag: string, message: string, details?: unknown): void {
  if (!logging_enabled) return;
  if (details === undefined) {
    console[level](tag, message);
  } else {
    console[level](tag, message, details);
  }
}

function resolve_initial_logging_enabled(): boolean {
  const stored = read_stored_logging_flag();
  if (stored !== null) return stored;
  if (import.meta.env.MODE === "test") return false;
  return logging_enabled_by_default;
}

function read_stored_logging_flag(): boolean | null {
  try {
    const raw = localStorage.getItem(logging_enabled_storage_key);
    if (raw === "true") return true;
    if (raw === "false") return false;
    return null;
  } catch {
    return null;
  }
}

function write_stored_logging_flag(enabled: boolean): void {
  try {
    localStorage.setItem(logging_enabled_storage_key, enabled ? "true" : "false");
  } catch {
    // localStorage may be unavailable; the in-memory flag still governs this session.
  }
}
