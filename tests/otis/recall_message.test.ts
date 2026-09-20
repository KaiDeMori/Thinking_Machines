import { describe, it, expect } from "vitest";

import type { Message_param } from "@src/anthropic/anthropic_types";
import type { Otis_user_context } from "@src/otis/otis_user_context";
import {
  is_recall_message,
  place_recall_message,
  recall_message_to_append,
  render_recall_message,
} from "@src/otis/recall_message";
import { person_information_heading } from "@src/storage/person_information_store";

const empty_user_context: Otis_user_context = {
  person_information: null,
  notebook_page_titles: null,
  language_hint: null,
};

describe("render_recall_message — the no-record case", () => {
  it("returns null when there is no person record and no page titles", () => {
    expect(render_recall_message(empty_user_context)).toBeNull();
  });

  it("returns null when notebook_page_titles is an empty array rather than null", () => {
    expect(
      render_recall_message({ ...empty_user_context, notebook_page_titles: [] }),
    ).toBeNull();
  });
});

describe("render_recall_message — content shape", () => {
  it("renders both tagged sections with real content, in the overview's tag format", () => {
    const message = render_recall_message({
      person_information: "Likes first principles.",
      notebook_page_titles: ["the novel", "recipes"],
      language_hint: "en-US",
    });

    expect(message).toEqual({
      role: "assistant",
      content:
        "<my_notes_on_this_person>\n\n" +
        `# ${person_information_heading}\n\n` +
        "Likes first principles.\n\n" +
        "</my_notes_on_this_person>\n\n" +
        "<my_notebook_pages>\n\n" +
        "- the novel\n- recipes\n\n" +
        "</my_notebook_pages>",
    });
  });

  it("lists page titles in the order given", () => {
    const message = render_recall_message({
      person_information: "",
      notebook_page_titles: ["zeta", "alpha", "middle"],
      language_hint: null,
    });
    const content = message?.content as string;
    const pages_section = content.slice(content.indexOf("<my_notebook_pages>"));
    expect(pages_section).toContain("- zeta\n- alpha\n- middle");
  });

  it("ignores language_hint entirely — it never appears in the rendered text", () => {
    const message = render_recall_message({
      person_information: "Some notes.",
      notebook_page_titles: null,
      language_hint: "Please reply in German, mixed-mode welcome.",
    });
    const content = message?.content as string;
    expect(content).not.toContain("German");
    expect(content).not.toContain("language");
  });
});

describe("render_recall_message — empty sources still render, with a placeholder", () => {
  it("renders a placeholder pages section when only the person record exists", () => {
    const message = render_recall_message({
      person_information: "",
      notebook_page_titles: null,
      language_hint: null,
    });
    const content = message?.content as string;
    expect(content).toContain(
      `# ${person_information_heading}\n\n(empty — nothing written here yet)`,
    );
    expect(content).toContain(
      "<my_notebook_pages>\n\n(empty — nothing written here yet)\n\n</my_notebook_pages>",
    );
  });

  it("renders a placeholder person section when only page titles exist and there is no person record", () => {
    const message = render_recall_message({
      person_information: null,
      notebook_page_titles: ["the novel"],
      language_hint: null,
    });
    const content = message?.content as string;
    expect(content).toContain(
      `# ${person_information_heading}\n\n(empty — nothing written here yet)`,
    );
    expect(content).toContain("<my_notebook_pages>\n\n- the novel\n\n</my_notebook_pages>");
  });

  it("treats a blank (whitespace-only) person_information the same as empty", () => {
    const message = render_recall_message({
      person_information: "   \n  ",
      notebook_page_titles: null,
      language_hint: null,
    });
    const content = message?.content as string;
    expect(content).toContain("(empty — nothing written here yet)");
  });
});

describe("render_recall_message — escaping", () => {
  const open = "<shown_in_chat>";
  const escaped_open = "`&lt;shown_in_chat&gt;`";

  it("escapes a stray shown_in_chat marker inside person_information", () => {
    const message = render_recall_message({
      person_information: `before ${open} after`,
      notebook_page_titles: null,
      language_hint: null,
    });
    const content = message?.content as string;
    expect(content).toContain(`before ${escaped_open} after`);
    expect(content).not.toContain(open);
  });

  it("escapes a stray shown_in_chat marker inside a page title", () => {
    const message = render_recall_message({
      person_information: null,
      notebook_page_titles: [`weird ${open} title`],
      language_hint: null,
    });
    const content = message?.content as string;
    expect(content).toContain(`- weird ${escaped_open} title`);
    expect(content).not.toContain(open);
  });

  it("does not escape the app-authored tag names, heading, or placeholder", () => {
    const message = render_recall_message({
      person_information: null,
      notebook_page_titles: ["a page"],
      language_hint: null,
    });
    const content = message?.content as string;
    expect(content).toContain("<my_notes_on_this_person>");
    expect(content).toContain("</my_notebook_pages>");
    expect(content).toContain(person_information_heading);
  });
});

describe("place_recall_message", () => {
  const conversation_opening: Message_param[] = [{ role: "user", content: "topic opening" }];
  const recall_message: Message_param = { role: "assistant", content: "the note" };

  it("places the recall message after the replayed turns, not after the opening", () => {
    const replayed_turns: Message_param[] = [
      { role: "user", content: "earlier question" },
      { role: "assistant", content: "earlier reply" },
    ];
    expect(place_recall_message(conversation_opening, replayed_turns, recall_message)).toEqual([
      ...conversation_opening,
      ...replayed_turns,
      recall_message,
    ]);
  });

  it("returns the opening and replayed turns unchanged when the recall message is null", () => {
    const replayed_turns: Message_param[] = [{ role: "user", content: "earlier question" }];
    expect(place_recall_message(conversation_opening, replayed_turns, null)).toEqual([
      ...conversation_opening,
      ...replayed_turns,
    ]);
  });
});

describe("is_recall_message", () => {
  it("is true for the rendered recall", () => {
    const message = render_recall_message({
      person_information: "notes",
      notebook_page_titles: null,
      language_hint: null,
    });
    expect(is_recall_message(message!)).toBe(true);
  });

  it("is false for a user message with the same text", () => {
    const message = render_recall_message({
      person_information: "notes",
      notebook_page_titles: null,
      language_hint: null,
    });
    expect(is_recall_message({ role: "user", content: message!.content })).toBe(false);
  });

  it("is false for an assistant message with block content", () => {
    expect(
      is_recall_message({ role: "assistant", content: [{ type: "text", text: "<my_notes_on_this_person>" }] }),
    ).toBe(false);
  });

  it("is false for an assistant string that does not open with the tag", () => {
    expect(is_recall_message({ role: "assistant", content: "just a reply" })).toBe(false);
  });
});

describe("recall_message_to_append", () => {
  const rendered_recall: Message_param = { role: "assistant", content: "<my_notes_on_this_person>a</my_notes_on_this_person>" };
  const different_recall: Message_param = { role: "assistant", content: "<my_notes_on_this_person>b</my_notes_on_this_person>" };

  it("returns null when nothing was rendered", () => {
    expect(recall_message_to_append(null, [])).toBeNull();
  });

  it("returns the rendered recall when the replayed turns hold none", () => {
    const replayed_turns: Message_param[] = [{ role: "user", content: "hi" }];
    expect(recall_message_to_append(rendered_recall, replayed_turns)).toEqual(rendered_recall);
  });

  it("returns the rendered recall when the last recall differs", () => {
    const replayed_turns: Message_param[] = [different_recall, { role: "user", content: "hi" }];
    expect(recall_message_to_append(rendered_recall, replayed_turns)).toEqual(rendered_recall);
  });

  it("returns null when the last recall is identical", () => {
    const replayed_turns: Message_param[] = [
      { role: "user", content: "hi" },
      rendered_recall,
      { role: "assistant", content: "reply" },
    ];
    expect(recall_message_to_append(rendered_recall, replayed_turns)).toBeNull();
  });

  it("returns null when the last recall is identical, also when an older, different recall precedes it", () => {
    const replayed_turns: Message_param[] = [different_recall, rendered_recall];
    expect(recall_message_to_append(rendered_recall, replayed_turns)).toBeNull();
  });
});
