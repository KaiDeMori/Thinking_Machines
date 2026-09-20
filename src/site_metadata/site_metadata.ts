import { fill_template } from "../otis/text_template";

// Link preview scrapers are not browsers: they read the markup once, resolve nothing against a
// document base, and require absolute URLs in the Open Graph properties. The bundle itself is
// origin-agnostic (`base: "./"`), so the canonical origin cannot come from the build output and is
// substituted into the HTML entry instead.
export const default_site_url = "https://peopleoftheprompt.org/Thinking_Machines/";

export const site_url_environment_variable = "OTIS_SITE_URL";

// The trailing slash makes the URL a directory the card file names append to, so a deployment under
// a sub-path resolves its own assets rather than the origin root.
export function resolve_site_url(configured_site_url: string | undefined): string {
  const configured = (configured_site_url ?? "").trim();
  const site_url = configured.length > 0 ? configured : default_site_url;
  return site_url.endsWith("/") ? site_url : `${site_url}/`;
}

export function inject_site_metadata(html: string, site_url: string): string {
  return fill_template(html, { site_url });
}
