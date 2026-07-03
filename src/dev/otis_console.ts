/**
 * The single `window.otis` namespace that every dev/diagnostic console helper attaches to.
 *
 * Each helper calls `register_otis_console` with the entries it owns instead of writing to
 * `window` directly, so `otis.*` stays one discoverable object no matter how many helpers exist.
 */

const otis_console_root: Record<string, unknown> = {};

export function register_otis_console(entries: Record<string, unknown>): void {
  Object.assign(otis_console_root, entries);
}

export function install_otis_console(): void {
  Object.assign(window, { otis: otis_console_root });
}
