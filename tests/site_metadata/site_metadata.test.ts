import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, it, expect, afterEach } from "vitest";

import {
  default_site_url,
  inject_site_metadata,
  resolve_site_url,
  site_url_environment_variable,
} from "@src/site_metadata/site_metadata";
import { site_metadata_plugin } from "@src/site_metadata/site_metadata_plugin";
import package_json from "../../package.json";
import package_lock_json from "../../package-lock.json";

const index_html = readFileSync(resolve(process.cwd(), "index.html"), "utf8");

function parse_head(html: string): Document {
  return new DOMParser().parseFromString(html, "text/html");
}

function ordered_meta_pairs(document: Document, property_prefix: string): [string, string][] {
  return Array.from(document.querySelectorAll("meta[property]"))
    .map((element) => [element.getAttribute("property") ?? "", element.getAttribute("content") ?? ""] as [string, string])
    .filter(([property]) => property.startsWith(property_prefix));
}

describe("site metadata — resolve_site_url", () => {
  it("falls back to the canonical URL when nothing is configured", () => {
    expect(resolve_site_url(undefined)).toBe(default_site_url);
    expect(resolve_site_url("")).toBe(default_site_url);
    expect(resolve_site_url("   ")).toBe(default_site_url);
  });

  it("prefers a configured URL and trims it", () => {
    expect(resolve_site_url("  https://example.org/otis/  ")).toBe("https://example.org/otis/");
  });

  it("appends the trailing slash a card file name is resolved against", () => {
    expect(resolve_site_url("https://example.org/otis")).toBe("https://example.org/otis/");
    expect(default_site_url.endsWith("/")).toBe(true);
  });
});

describe("site metadata — inject_site_metadata", () => {
  it("substitutes every occurrence of the token", () => {
    const injected = inject_site_metadata("{{site_url}} and {{site_url}}card.jpg", "https://example.org/otis/");
    expect(injected).toBe("https://example.org/otis/ and https://example.org/otis/card.jpg");
  });

  it("leaves the HTML entry with no unresolved token", () => {
    expect(index_html).toContain("{{site_url}}");
    expect(inject_site_metadata(index_html, default_site_url)).not.toContain("{{site_url}}");
  });
});

describe("site metadata — the plugin's HTML transform", () => {
  afterEach(() => {
    delete process.env[site_url_environment_variable];
  });

  // The hook is declared with Vite's plugin context as its `this`; the implementation never reads it, so the test calls it as a plain function.
  function transform(html: string): string {
    const transform_hook = site_metadata_plugin().transformIndexHtml as unknown as
      | ((html: string) => string)
      | undefined;
    if (typeof transform_hook !== "function") {
      throw new Error("the plugin's transformIndexHtml hook is not callable");
    }
    return transform_hook(html);
  }

  it("injects the canonical URL when the environment configures nothing", () => {
    expect(transform("{{site_url}}")).toBe(default_site_url);
  });

  it("injects the configured URL when the environment overrides it", () => {
    process.env[site_url_environment_variable] = "https://staging.example.org/otis";
    expect(transform("{{site_url}}card.jpg")).toBe("https://staging.example.org/otis/card.jpg");
  });
});

describe("site metadata — the preview tags in the HTML entry", () => {
  const document = parse_head(inject_site_metadata(index_html, "https://example.org/otis/"));

  function content_of(selector: string): string {
    return document.querySelector(selector)?.getAttribute("content") ?? "";
  }

  it("carries a description, and repeats it for both preview vocabularies", () => {
    const description = content_of('meta[name="description"]');
    expect(description.length).toBeGreaterThan(0);
    expect(content_of('meta[property="og:description"]')).toBe(description);
    expect(content_of('meta[name="twitter:description"]')).toBe(description);
  });

  // A browser tab has room for the name alone, while a preview card is the first contact a stranger has with the app and has to say what kind of place it is.
  it("keeps the tab title to the name, and carries the longer title in both preview vocabularies", () => {
    expect(document.title).toBe("Otis");
    const preview_title = content_of('meta[property="og:title"]');
    expect(preview_title.startsWith("Otis")).toBe(true);
    expect(preview_title.length).toBeGreaterThan(document.title.length);
    expect(content_of('meta[name="twitter:title"]')).toBe(preview_title);
  });

  it("declares the type, the site name, and a locale matching the document language", () => {
    expect(content_of('meta[property="og:type"]')).toBe("website");
    expect(content_of('meta[property="og:site_name"]')).toBe("Otis");
    expect(content_of('meta[property="og:locale"]')).toBe("en_US");
  });

  it("resolves the canonical URL and both card URLs absolutely", () => {
    expect(content_of('meta[property="og:url"]')).toBe("https://example.org/otis/");
    for (const [, content] of ordered_meta_pairs(document, "og:image")) {
      if (content.endsWith(".jpg")) {
        expect(content.startsWith("https://example.org/otis/")).toBe(true);
      }
    }
    expect(content_of('meta[name="twitter:image"]')).toBe("https://example.org/otis/open_graph_card.jpg");
  });

  it("groups each card's structured properties after the image they describe, wide card first", () => {
    const pairs = ordered_meta_pairs(document, "og:image");
    expect(pairs.map(([property]) => property)).toEqual([
      "og:image",
      "og:image:type",
      "og:image:width",
      "og:image:height",
      "og:image:alt",
      "og:image",
      "og:image:type",
      "og:image:width",
      "og:image:height",
      "og:image:alt",
    ]);
    expect(pairs[0][1]).toBe("https://example.org/otis/open_graph_card.jpg");
    expect([pairs[2][1], pairs[3][1]]).toEqual(["1200", "630"]);
    expect(pairs[5][1]).toBe("https://example.org/otis/open_graph_card_square.jpg");
    expect([pairs[7][1], pairs[8][1]]).toEqual(["1200", "1200"]);
    expect(pairs[1][1]).toBe("image/jpeg");
    expect(pairs[6][1]).toBe("image/jpeg");
    expect(pairs[4][1].length).toBeGreaterThan(0);
    expect(pairs[9][1].length).toBeGreaterThan(0);
  });

  it("asks for the wide preview layout", () => {
    expect(content_of('meta[name="twitter:card"]')).toBe("summary_large_image");
  });
});

describe("site metadata — the package and the site URL", () => {
  it("resolves the canonical URL with nothing configured", () => {
    expect(resolve_site_url(undefined)).toBe("https://peopleoftheprompt.org/Otis_Dio/");
  });

  it("names the package otis_dio in package.json", () => {
    expect(package_json.name).toBe("otis_dio");
  });

  it("names the package otis_dio in package-lock.json, at the top level and under packages[\"\"]", () => {
    expect(package_lock_json.name).toBe("otis_dio");
    expect(package_lock_json.packages[""].name).toBe("otis_dio");
  });
});
