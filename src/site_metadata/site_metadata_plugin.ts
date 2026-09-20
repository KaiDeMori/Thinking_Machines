import type { Plugin } from "vite";

import { inject_site_metadata, resolve_site_url, site_url_environment_variable } from "./site_metadata";

// Vite substitutes its own `%VITE_NAME%` tokens in an HTML entry, but leaves a token in place when
// no environment defines it, which would ship the placeholder as the canonical URL. This plugin
// carries the default instead, so every build and the dev server resolve the token.
export function site_metadata_plugin(): Plugin {
  return {
    name: "otis-site-metadata",
    transformIndexHtml(html) {
      return inject_site_metadata(html, resolve_site_url(process.env[site_url_environment_variable]));
    },
  };
}
