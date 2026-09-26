import { describe, it, expect, vi, beforeEach } from "vitest";

import type { Stored_conversation_category } from "@src/storage/conversation_category_store";
import type { Stored_conversation } from "@src/storage/conversation_store";
import { UI_strings_english } from "@src/localisation/UI_strings_english";

vi.mock("@src/storage/conversation_category_store", async (import_original) => ({
  ...(await import_original<typeof import("@src/storage/conversation_category_store")>()),
  read_all_categories: vi.fn(async () => []),
}));

const { read_all_categories } = await import("@src/storage/conversation_category_store");
const { create_conversation_title_and_category } = await import("@src/pages/conversation_title_and_category");
const { create_user } = await import("@src/storage/user_store");

const read_all_categories_mock = vi.mocked(read_all_categories);

const physics: Stored_conversation_category = {
  category_id: "k1",
  name: "Physics",
  created_at: "2026-03-12T12:00:00.000Z",
};

const history: Stored_conversation_category = {
  category_id: "k2",
  name: "History",
  created_at: "2026-03-12T13:00:00.000Z",
};

function unsorted_conversation(): Stored_conversation {
  return {
    conversation_id: "c1",
    intent_id: "discuss",
    created_at: "2026-03-12T12:00:00.000Z",
    conversation_opening: { role: "user", content: "opening" },
    turns: [],
  };
}

function sorted_conversation(title: string, category_id: string): Stored_conversation {
  return {
    ...unsorted_conversation(),
    title,
    summary: "",
    category_id,
    sorted_at: "2026-03-13T12:00:00.000Z",
  };
}

function title_line_of(element: HTMLElement): HTMLElement {
  return element.querySelector<HTMLElement>(".conversation-title")!;
}

function category_line_of(element: HTMLElement): HTMLElement {
  return element.querySelector<HTMLElement>(".conversation-category")!;
}

describe("conversation_title_and_category", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    create_user("Robin");
    read_all_categories_mock.mockReset();
    read_all_categories_mock.mockResolvedValue([physics, history]);
  });

  it("shows the title and the category name of a sorted conversation", async () => {
    const title_and_category = create_conversation_title_and_category();
    await title_and_category.show_title_and_category(sorted_conversation("Tides", "k1"));

    expect(title_line_of(title_and_category.element).textContent).toBe("Tides");
    expect(title_line_of(title_and_category.element).hidden).toBe(false);
    expect(category_line_of(title_and_category.element).textContent).toBe("Physics");
  });

  it("sets the category line's text to Unsorted when no category is stored", async () => {
    read_all_categories_mock.mockResolvedValue([]);
    const title_and_category = create_conversation_title_and_category();

    await title_and_category.show_title_and_category(sorted_conversation("Tides", "x"));

    expect(category_line_of(title_and_category.element).textContent).toBe(UI_strings_english.home.unsorted_heading);
  });

  it("names each line in its tooltip and carries the whole text beneath", async () => {
    const title_and_category = create_conversation_title_and_category();
    await title_and_category.show_title_and_category(sorted_conversation("Tides", "k1"));

    expect(category_line_of(title_and_category.element).title).toBe(
      `${UI_strings_english.sort_dialog.category_label}\nPhysics`,
    );
    expect(title_line_of(title_and_category.element).title).toBe(`${UI_strings_english.sort_dialog.title_label}\nTides`);
  });

  it("names the category line in its tooltip for an unsorted conversation too", async () => {
    const title_and_category = create_conversation_title_and_category();
    await title_and_category.show_title_and_category(unsorted_conversation());

    expect(category_line_of(title_and_category.element).title).toBe(
      `${UI_strings_english.sort_dialog.category_label}\n${UI_strings_english.home.unsorted_heading}`,
    );
  });

  it("puts the category line above the title line", () => {
    const element = create_conversation_title_and_category().element;
    expect(
      category_line_of(element).compareDocumentPosition(title_line_of(element)) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("shows Unsorted alone for an unsorted conversation, without reading the categories", async () => {
    const title_and_category = create_conversation_title_and_category();
    await title_and_category.show_title_and_category(unsorted_conversation());

    expect(title_line_of(title_and_category.element).hidden).toBe(true);
    expect(category_line_of(title_and_category.element).textContent).toBe(UI_strings_english.home.unsorted_heading);
    expect(read_all_categories_mock).not.toHaveBeenCalled();
  });

  it("counts a category_id that names no stored category as unsorted", async () => {
    const title_and_category = create_conversation_title_and_category();
    await title_and_category.show_title_and_category(sorted_conversation("Tides", "gone"));

    expect(title_line_of(title_and_category.element).textContent).toBe("Tides");
    expect(category_line_of(title_and_category.element).textContent).toBe(UI_strings_english.home.unsorted_heading);
  });

  it("hides the title line for a title of whitespace only", async () => {
    const title_and_category = create_conversation_title_and_category();
    await title_and_category.show_title_and_category(sorted_conversation("  \n ", "k1"));

    expect(title_line_of(title_and_category.element).hidden).toBe(true);
    expect(category_line_of(title_and_category.element).textContent).toBe("Physics");
  });

  it("replaces both lines on a second call with a different conversation", async () => {
    const title_and_category = create_conversation_title_and_category();
    await title_and_category.show_title_and_category(sorted_conversation("Tides", "k1"));
    await title_and_category.show_title_and_category(sorted_conversation("The Hanseatic League", "k2"));

    expect(title_line_of(title_and_category.element).textContent).toBe("The Hanseatic League");
    expect(category_line_of(title_and_category.element).textContent).toBe("History");

    await title_and_category.show_title_and_category(unsorted_conversation());
    expect(title_line_of(title_and_category.element).hidden).toBe(true);
    expect(category_line_of(title_and_category.element).textContent).toBe(UI_strings_english.home.unsorted_heading);
  });
});
