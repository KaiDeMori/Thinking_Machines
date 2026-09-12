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

  it("renders an inline HTML line break the model wrote as a real line break", () => {
    const html = render_markdown_to_safe_html("Yeah.<br>There it is.");
    expect(html).toContain("<br>");
    expect(html).not.toContain("&lt;br&gt;");
  });

  it("keeps harmless inline HTML such as a subscript", () => {
    expect(render_markdown_to_safe_html("H<sub>2</sub>O")).toContain("H<sub>2</sub>O");
  });

  it("strips scripts and event handlers from model-written HTML", () => {
    const html = render_markdown_to_safe_html('<script>alert(1)</script><img src="x" onerror="alert(1)">hello');
    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
    expect(html).toContain("hello");
  });

  it("drops an unknown tag but keeps the text inside it", () => {
    const html = render_markdown_to_safe_html("<shown_in_chat>the statement</shown_in_chat>");
    expect(html).not.toContain("<shown_in_chat");
    expect(html).toContain("the statement");
  });

  it("leaves a lone angle bracket in prose alone", () => {
    expect(render_markdown_to_safe_html("a < b and 3 > 2")).toContain("a &lt; b and 3 &gt; 2");
  });
});
