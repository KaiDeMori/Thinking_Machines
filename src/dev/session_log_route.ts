/**
 * The dev route the browser session-log helper POSTs to and the dev-server plugin listens on.
 *
 * Kept dependency-free so both the client and the Node-only plugin can share one source of truth
 * for the path without dragging server modules (fs, path) across the browser boundary.
 */
export const session_log_route = "/__otis/log_session";
