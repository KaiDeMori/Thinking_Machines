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

describe("render_markdown_to_safe_html bare links", () => {
  it("links a bare address with an explicit http or https scheme", () => {
    const html = render_markdown_to_safe_html("See https://somafm.com/ and http://example.org/page.");
    expect(html).toContain('href="https://somafm.com/"');
    expect(html).toContain('href="http://example.org/page"');
  });

  it("leaves a bare domain, an email, and a protocol-relative path as text", () => {
    const html = render_markdown_to_safe_html("Visit somafm.com, write to kai@example.com, or try //cdn.example.com/x.");
    expect(html).not.toContain("<a ");
  });

  it("leaves ftp and mailto forms without markdown link syntax as text", () => {
    const html = render_markdown_to_safe_html("Use ftp://files.example.com or mailto:kai@example.com instead.");
    expect(html).not.toContain("<a ");
  });
});

describe("render_markdown_to_safe_html formulas", () => {
  it("renders inline dollar formulas as KaTeX markup with the source gone", () => {
    const html = render_markdown_to_safe_html("$1/x$: as $x \\to 0$,");
    expect(html.match(/class="katex"/g)).toHaveLength(2);
    expect(html).toContain("→");
    expect(html).not.toContain("$1/x$");
    expect(html).not.toContain("\\to");
  });

  it("emits the HTML branch only, without the MathML branch", () => {
    const html = render_markdown_to_safe_html("$a^2$");
    expect(html).toContain("katex-html");
    expect(html).not.toContain("<math");
  });

  it("keeps a currency amount as text", () => {
    const html = render_markdown_to_safe_html("Prices: $5 and $10 each.");
    expect(html).not.toContain("katex");
    expect(html).toContain("$5 and $10");
  });

  it("renders a display block on its own lines", () => {
    const html = render_markdown_to_safe_html("Sum:\n\n$$\n\\sum_{i=1}^{n} i\n$$\n\nafter.");
    expect(html).toContain("katex-display");
    expect(html).toContain("after.");
  });

  it("renders a dollar pair written mid-sentence as display math", () => {
    const html = render_markdown_to_safe_html("Energy $$E = mc^2$$ then text.");
    expect(html).toContain("katex-display");
    expect(html).toContain("then text.");
    expect(html).not.toContain("$$");
  });

  it("renders a bracket pair written mid-sentence as display math", () => {
    const html = render_markdown_to_safe_html("Ratio \\[\\frac{a}{b}\\] then text.");
    expect(html).toContain("katex-display");
    expect(html).toContain("then text.");
    expect(html).not.toContain("\\frac");
  });

  it("renders a dollar pair opening a line with text after it as display math in the paragraph", () => {
    const html = render_markdown_to_safe_html("Energy:\n$$E = mc^2$$ then text.\nnext line.");
    expect(html).toContain("katex-display");
    expect(html).toContain("then text.");
    expect(html).toContain("next line.");
    expect(html).not.toContain("$$");
  });

  it("renders a bracket inline formula", () => {
    const html = render_markdown_to_safe_html("Inline \\(a_1 + b_2\\) here.");
    expect(html).toContain('class="katex"');
    expect(html).not.toContain("\\(");
  });

  it("falls back to the source text of a malformed formula instead of failing the reply", () => {
    const html = render_markdown_to_safe_html("Broken $\\frac{a$ here");
    expect(html).toContain("\\frac{a");
    expect(html).toContain("here");
  });

  it("leaves underscores inside a formula alone while emphasis outside still applies", () => {
    const html = render_markdown_to_safe_html("Take $x_1 y_2$ and *emphasis*.");
    expect(html).toContain('class="katex"');
    expect(html).toContain("<em>emphasis</em>");
    expect(html).not.toContain("<em>1 y</em>");
  });

  it("does not render formulas inside code", () => {
    const html = render_markdown_to_safe_html("A span `$$x$$` and a fence:\n\n```\n$y$\n```\n");
    expect(html).not.toContain("katex");
    expect(html).toContain("<code>$$x$$</code>");
    expect(html).toContain("$y$");
  });
});
