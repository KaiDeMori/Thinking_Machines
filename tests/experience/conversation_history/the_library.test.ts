import "fake-indexeddb/auto";

import { default_library_sort } from "@src/conversation_history/library_sort";
import { shelf_title_of, sort_library, type Library_shelf } from "@src/conversation_history/shelf";
import { read_all_categories, type Stored_conversation_category } from "@src/storage/conversation_category_store";
import { read_all_conversations, taxonomize_conversation, type Stored_conversation } from "@src/storage/conversation_store";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { read_library_sort, write_library_sort } from "@src/storage/preference_store";

import {
  append_seeded_turn,
  clean_up_after_the_test,
  mount_point,
  prepare_a_fresh_browser,
  read_shelf,
  seed_category,
  seed_conversation,
  set_clock,
  show_home,
  wait_until,
  type Shelf_entry,
} from "./helpers";

// The polling below can outlast the default limit when the machine is busy.
vi.setConfig({ testTimeout: 30_000 });

beforeEach(prepare_a_fresh_browser);

afterEach(clean_up_after_the_test);

type Shelf_row = Extract<Shelf_entry, { kind: "row" }>;

function shelf_rows(): Shelf_row[] {
  return read_shelf().filter((entry): entry is Shelf_row => entry.kind === "row");
}

function shelf_titles(): string[] {
  return shelf_rows().map((row) => row.title);
}

function shelf_shows_title(title: string): boolean {
  return mount_point.querySelector(".home-shelf") !== null && shelf_titles().includes(title);
}

function delete_button_of(title: string): HTMLButtonElement | undefined {
  return shelf_rows().find((row) => row.title === title)?.delete_button;
}

function shelf_headers(): HTMLButtonElement[] {
  return Array.from(mount_point.querySelectorAll<HTMLButtonElement>(".home-shelf__category-name"));
}

function shelf_header_names(): string[] {
  return shelf_headers().map((header) => header.children[1]?.textContent ?? "");
}

function folded_header_names(): string[] {
  return shelf_headers()
    .filter((header) => header.hasAttribute("data-folded"))
    .map((header) => header.children[1]?.textContent ?? "");
}

function shown_dates(): string[] {
  return Array.from(mount_point.querySelectorAll(".home-shelf__date"), (date) => date.textContent ?? "");
}

// The date as the English catalog renders it, so the expectation holds in every time zone the tests run in.
function shelf_date(iso: string): string {
  return UI_strings_english.home.shelf_date(new Date(iso));
}

// The dropdown lists its entries as buttons; choosing one is clicking it. Home renders again after a choice.
async function choose_sort_entry(value: string): Promise<void> {
  const entry = mount_point.querySelector<HTMLButtonElement>(`.home-library-sort .dropdown-entry[data-value="${value}"]`);
  if (!entry) throw new Error(`No sort entry '${value}'.`);
  entry.click();
  await wait_until(() => mount_point.querySelector(".home-shelf") !== null, "Home after the choice");
}

function fold_all_button(): HTMLButtonElement {
  const button = mount_point.querySelector<HTMLButtonElement>(".home-library__fold-all");
  if (!button) throw new Error("No fold-all control.");
  return button;
}

function fold_all_label(): string {
  return fold_all_button().querySelector("[data-current]")?.textContent ?? "";
}

function answer_confirm(answer: boolean) {
  return vi.spyOn(window, "confirm").mockReturnValue(answer);
}

async function seed_taxonomized_row(parts: {
  created_at: string;
  title: string;
  category: Stored_conversation_category;
  summary?: string;
}): Promise<Stored_conversation> {
  return seed_conversation({
    created_at: parts.created_at,
    taxonomized: { title: parts.title, summary: parts.summary ?? "", category: parts.category },
  });
}

// Each shelf as its name, or null for the conversations with no shelf yet, with its titles in order.
function shelf_titles_by_shelf(shelves: Library_shelf[]): [string | null, string[]][] {
  return shelves.map((shelf) => [
    shelf.category?.name ?? null,
    shelf.conversations.map((conversation) => shelf_title_of(conversation)),
  ]);
}

describe("The shelf", () => {
  test("`sort_library` treats a conversation whose category is unknown as one with no shelf yet, so nothing is hidden.", async () => {
    const conversation = await seed_conversation({ created_at: "2026-03-01T10:00:00.000Z" });
    set_clock("2026-03-01T11:00:00.000Z");
    await taxonomize_conversation(conversation.conversation_id, {
      title: "Orphan",
      summary: "",
      category_id: crypto.randomUUID(),
    });

    const shelves = sort_library(await read_all_conversations(), await read_all_categories(), default_library_sort);

    expect(
      shelves.map((shelf) => ({
        category: shelf.category,
        ids: shelf.conversations.map((shelved) => shelved.conversation_id),
      })),
    ).toEqual([{ category: null, ids: [conversation.conversation_id] }]);
  });

  test("`sort_library` sorts the conversations inside each shelf by the sort key, places each shelf by its first conversation, and the conversations with no shelf yet make a shelf among the others; a conversation without a turn sorts by its start under last turn.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const travel = await seed_category("Travel", "2026-03-01T09:30:00.000Z");
    const early_book = await seed_taxonomized_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Early book", category: books });
    await seed_taxonomized_row({ created_at: "2026-03-03T10:00:00.000Z", title: "Late book", category: books });
    await seed_taxonomized_row({ created_at: "2026-03-02T10:00:00.000Z", title: "Trip", category: travel });
    await seed_conversation({ created_at: "2026-03-04T10:00:00.000Z", turns: [{ user_prompt: "Loose", reply: "A reply" }] });
    // The early book gets the latest turn of all, so its last turn and its start point in opposite directions.
    await append_seeded_turn(early_book.conversation_id, { user_prompt: "Again", reply: "A reply" }, "2026-03-05T10:00:00.000Z");
    const conversations = await read_all_conversations();
    const categories = await read_all_categories();

    expect({
      last_turn_newest_first: shelf_titles_by_shelf(
        sort_library(conversations, categories, { key: "last_turn", direction: "newest_first" }),
      ),
      start_oldest_first: shelf_titles_by_shelf(
        sort_library(conversations, categories, { key: "start", direction: "oldest_first" }),
      ),
    }).toEqual({
      last_turn_newest_first: [
        ["Books", ["Early book", "Late book"]],
        [null, ["Loose"]],
        ["Travel", ["Trip"]],
      ],
      start_oldest_first: [
        ["Books", ["Early book", "Late book"]],
        ["Travel", ["Trip"]],
        [null, ["Loose"]],
      ],
    });
  });

  test("The sort sentence: Home shows the shelves and the conversations in the sort's order with the key's moment as the date, and a chosen entry writes the preference and shows the new order at once.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    const early_book = await seed_taxonomized_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Early book", category: books });
    await seed_taxonomized_row({ created_at: "2026-03-03T10:00:00.000Z", title: "Late book", category: books });
    await seed_conversation({ created_at: "2026-03-02T10:00:00.000Z", turns: [{ user_prompt: "Loose", reply: "A reply" }] });
    await append_seeded_turn(early_book.conversation_id, { user_prompt: "Again", reply: "A reply" }, "2026-03-05T10:00:00.000Z");
    await show_home();
    const by_last_turn = { headers: shelf_header_names(), titles: shelf_titles(), dates: shown_dates() };

    await choose_sort_entry("start");
    await choose_sort_entry("oldest_first");

    expect({
      by_last_turn,
      by_start_oldest_first: { headers: shelf_header_names(), titles: shelf_titles(), dates: shown_dates() },
      stored: read_library_sort(),
    }).toEqual({
      by_last_turn: {
        headers: ["Books", "No shelf yet"],
        titles: ["Early book", "Late book", "Loose"],
        dates: [
          shelf_date("2026-03-05T10:00:00.000Z"),
          shelf_date("2026-03-03T10:00:00.000Z"),
          shelf_date("2026-03-02T10:00:00.000Z"),
        ],
      },
      by_start_oldest_first: {
        headers: ["Books", "No shelf yet"],
        titles: ["Early book", "Late book", "Loose"],
        dates: [
          shelf_date("2026-03-01T10:00:00.000Z"),
          shelf_date("2026-03-03T10:00:00.000Z"),
          shelf_date("2026-03-02T10:00:00.000Z"),
        ],
      },
      stored: { key: "start", direction: "oldest_first" },
    });
  });

  test("Fold all folds every shelf, the one with no shelf yet included, remembers each state, and reads Unfold all once all are folded; an Alt-click on a header does the same to every shelf.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_taxonomized_row({ created_at: "2026-03-01T10:00:00.000Z", title: "A book", category: books });
    await seed_conversation({ created_at: "2026-03-02T10:00:00.000Z", turns: [{ user_prompt: "Loose", reply: "A reply" }] });
    await show_home();
    const at_first = { label: fold_all_label(), folded: folded_header_names() };

    fold_all_button().click();
    const after_fold_all = {
      label: fold_all_label(),
      folded: folded_header_names(),
      stored_categories: JSON.parse(localStorage.getItem("otis_dio_folded_categories") ?? "null") as unknown,
      stored_unshelved: localStorage.getItem("otis_dio_unshelved_folded"),
    };

    shelf_headers()[0]?.dispatchEvent(new MouseEvent("click", { altKey: true, bubbles: true }));
    const after_alt_click = {
      label: fold_all_label(),
      folded: folded_header_names(),
      stored_categories: localStorage.getItem("otis_dio_folded_categories"),
      stored_unshelved: localStorage.getItem("otis_dio_unshelved_folded"),
    };

    expect({ at_first, after_fold_all, after_alt_click }).toEqual({
      at_first: { label: "Fold all", folded: [] },
      after_fold_all: {
        label: "Unfold all",
        folded: ["No shelf yet", "Books"],
        stored_categories: [books.category_id],
        stored_unshelved: "true",
      },
      after_alt_click: { label: "Fold all", folded: [], stored_categories: null, stored_unshelved: "false" },
    });
  });

  test("The library sort is a preference of two entries: a fresh install reads last turn, newest first; a written sort reads back; an unrecognised entry reads as its default on its own.", () => {
    const fresh = read_library_sort();
    write_library_sort({ key: "start", direction: "oldest_first" });
    const written = read_library_sort();
    localStorage.setItem("otis_dio_library_sort_key", "colour");
    const unrecognised_key = read_library_sort();

    expect({ fresh, written, unrecognised_key }).toEqual({
      fresh: { key: "last_turn", direction: "newest_first" },
      written: { key: "start", direction: "oldest_first" },
      unrecognised_key: { key: "last_turn", direction: "oldest_first" },
    });
  });

  test("Using a row's delete control shows a native confirm that names the shelf title and states that deletion cannot be undone, and `delete_conversation` runs on confirmation only.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_taxonomized_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Doomed", category: books });
    await seed_taxonomized_row({ created_at: "2026-03-01T11:00:00.000Z", title: "Keeper", category: books });
    await show_home();
    const confirm_spy = answer_confirm(false);
    const stored_titles = async () => (await read_all_conversations()).map((conversation) => conversation.title);

    delete_button_of("Doomed")?.click();
    const confirms_asked = confirm_spy.mock.calls.length;
    const question = String(confirm_spy.mock.calls[0]?.[0]);
    const titles_after_declining = await stored_titles();
    confirm_spy.mockReturnValue(true);
    delete_button_of("Doomed")?.click();
    await wait_until(() => mount_point.querySelector(".home-shelf") !== null && !shelf_shows_title("Doomed"), "Home");

    expect({
      confirms_asked,
      question_names_the_title: question.includes("Doomed"),
      question_states_it_cannot_be_undone: /cannot be undone/.test(question),
      titles_after_declining,
      titles_after_confirming: await stored_titles(),
    }).toEqual({
      confirms_asked: 1,
      question_names_the_title: true,
      question_states_it_cannot_be_undone: true,
      titles_after_declining: ["Doomed", "Keeper"],
      titles_after_confirming: ["Keeper"],
    });
  });
});
