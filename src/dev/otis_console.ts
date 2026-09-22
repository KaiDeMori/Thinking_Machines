/**
 * The single `window.otis` namespace that every dev/diagnostic console helper attaches to.
 *
 * Each helper calls `register_otis_console` with the entries it owns instead of writing to `window` directly, so `otis.*` stays one discoverable object no matter how many helpers exist.
 *
 * A command typed here never replaces the running application. The session is usually the thing being diagnosed, so a helper that fails reports through the console and leaves the page standing: a storage failure raised inside one is left to the global unhandled-rejection logging rather than handed to a halt handler.
 */

const otis_console_root: Record<string, unknown> = {};

export function register_otis_console(entries: Record<string, unknown>): void {
  Object.assign(otis_console_root, entries);
}

export function install_otis_console(): void {
  Object.assign(window, { otis: otis_console_root });
}
