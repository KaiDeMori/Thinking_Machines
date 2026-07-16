import { describe, it, expect } from "vitest";

import { render_markdown_to_safe_html } from "@src/markdown/render_markdown";

describe("render_markdown_to_safe_html", () => {
  it("opens links in a new tab with a safe rel", () => {
    const html = render_markdown_to_safe_html("[SomaFM](https://somafm.com)");
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("renders plain text untouched by the link hook", () => {
    expect(render_markdown_to_safe_html("hello world")).toContain("hello world");
  });
});
