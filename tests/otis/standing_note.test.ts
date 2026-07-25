import { describe, it, expect } from "vitest";

import type { Message_param } from "@src/anthropic/anthropic_types";
import type { Otis_user_context } from "@src/otis/otis_user_context";
import { place_standing_note, render_standing_note } from "@src/otis/standing_note";
import { person_information_heading } from "@src/storage/person_information_store";

const empty_user_context: Otis_user_context = {
  person_information: null,
  notebook_page_titles: null,
  language_hint: null,
};

describe("render_standing_note — the no-record case", () => {
  it("returns null when there is no person record and no page titles", () => {
    expect(render_standing_note(empty_user_context)).toBeNull();
  });

  it("returns null when notebook_page_titles is an empty array rather than null", () => {
    expect(
      render_standing_note({ ...empty_user_context, notebook_page_titles: [] }),
    ).toBeNull();
  });
});

describe("render_standing_note — content shape", () => {
  it("renders both tagged sections with real content, in the overview's tag format", () => {
    const message = render_standing_note({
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
    const message = render_standing_note({
      person_information: "",
      notebook_page_titles: ["zeta", "alpha", "middle"],
      language_hint: null,
    });
    const content = message?.content as string;
    const pages_section = content.slice(content.indexOf("<my_notebook_pages>"));
    expect(pages_section).toContain("- zeta\n- alpha\n- middle");
  });

  it("ignores language_hint entirely — it never appears in the rendered text", () => {
    const message = render_standing_note({
      person_information: "Some notes.",
      notebook_page_titles: null,
      language_hint: "Please reply in German, mixed-mode welcome.",
    });
    const content = message?.content as string;
    expect(content).not.toContain("German");
    expect(content).not.toContain("language");
  });
});

describe("render_standing_note — empty sources still render, with a placeholder", () => {
  it("renders a placeholder pages section when only the person record exists", () => {
    const message = render_standing_note({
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
    const message = render_standing_note({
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
    const message = render_standing_note({
      person_information: "   \n  ",
      notebook_page_titles: null,
      language_hint: null,
    });
    const content = message?.content as string;
    expect(content).toContain("(empty — nothing written here yet)");
  });
});

describe("render_standing_note — escaping", () => {
  const open = "<shown_in_chat>";
  const escaped_open = "`&lt;shown_in_chat&gt;`";

  it("escapes a stray shown_in_chat marker inside person_information", () => {
    const message = render_standing_note({
      person_information: `before ${open} after`,
      notebook_page_titles: null,
      language_hint: null,
    });
    const content = message?.content as string;
    expect(content).toContain(`before ${escaped_open} after`);
    expect(content).not.toContain(open);
  });

  it("escapes a stray shown_in_chat marker inside a page title", () => {
    const message = render_standing_note({
      person_information: null,
      notebook_page_titles: [`weird ${open} title`],
      language_hint: null,
    });
    const content = message?.content as string;
    expect(content).toContain(`- weird ${escaped_open} title`);
    expect(content).not.toContain(open);
  });

  it("does not escape the app-authored tag names, heading, or placeholder", () => {
    const message = render_standing_note({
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

describe("place_standing_note", () => {
  const conversation_opening: Message_param[] = [{ role: "user", content: "topic opening" }];
  const standing_note: Message_param = { role: "assistant", content: "the note" };
  const compaction_message: Message_param = {
    role: "assistant",
    content: [{ type: "compaction", content: "summary", encrypted_content: "opaque" }],
  };

  it("places the note right after the opening when no compaction block exists", () => {
    const replayed_turns: Message_param[] = [
      { role: "user", content: "earlier question" },
      { role: "assistant", content: "earlier reply" },
    ];
    expect(place_standing_note(conversation_opening, replayed_turns, standing_note)).toEqual([
      ...conversation_opening,
      standing_note,
      ...replayed_turns,
    ]);
  });

  it("returns the opening and replayed turns unchanged when the note is null", () => {
    const replayed_turns: Message_param[] = [{ role: "user", content: "earlier question" }];
    expect(place_standing_note(conversation_opening, replayed_turns, null)).toEqual([
      ...conversation_opening,
      ...replayed_turns,
    ]);
  });

  it("moves the note to right after the newest compaction-bearing message", () => {
    const replayed_turns: Message_param[] = [
      { role: "user", content: "earlier question" },
      compaction_message,
      { role: "user", content: "later question" },
      { role: "assistant", content: "later reply" },
    ];
    expect(place_standing_note(conversation_opening, replayed_turns, standing_note)).toEqual([
      ...conversation_opening,
      replayed_turns[0],
      compaction_message,
      standing_note,
      replayed_turns[2],
      replayed_turns[3],
    ]);
  });

  it("uses the newest of several compaction-bearing messages, not the first", () => {
    const earlier_compaction: Message_param = {
      role: "assistant",
      content: [{ type: "compaction", content: "first summary", encrypted_content: "opaque-1" }],
    };
    const replayed_turns: Message_param[] = [
      earlier_compaction,
      { role: "user", content: "middle question" },
      compaction_message,
    ];
    expect(place_standing_note(conversation_opening, replayed_turns, standing_note)).toEqual([
      ...conversation_opening,
      earlier_compaction,
      replayed_turns[1],
      compaction_message,
      standing_note,
    ]);
  });
});
