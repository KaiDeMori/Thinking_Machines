import "fake-indexeddb/auto";

import { build_shelf_regions } from "@src/conversation_history/shelf";
import { read_all_categories, type Stored_conversation_category } from "@src/storage/conversation_category_store";
import { read_all_conversations, taxonomize_conversation, type Stored_conversation } from "@src/storage/conversation_store";

import {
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

describe("The shelf", () => {
  test("`build_shelf_regions` treats a conversation whose category is unknown as unshelved, so nothing is hidden.", async () => {
    const conversation = await seed_conversation({ created_at: "2026-03-01T10:00:00.000Z" });
    set_clock("2026-03-01T11:00:00.000Z");
    await taxonomize_conversation(conversation.conversation_id, {
      title: "Orphan",
      summary: "",
      category_id: crypto.randomUUID(),
    });

    const regions = build_shelf_regions(await read_all_conversations(), await read_all_categories());

    expect({
      categories: regions.categories.length,
      unshelved: regions.unshelved.map((unshelved) => unshelved.conversation_id),
    }).toEqual({ categories: 0, unshelved: [conversation.conversation_id] });
  });

  test("Using a row's delete control shows a native confirm that names the shelf title and states that deletion cannot be undone, and `delete_conversation` runs on confirmation only.", async () => {
    const books = await seed_category("Books", "2026-03-01T09:00:00.000Z");
    await seed_taxonomized_row({ created_at: "2026-03-01T10:00:00.000Z", title: "Doomed", category: books });
    await seed_taxonomized_row({ created_at: "2026-03-01T11:00:00.000Z", title: "Keeper", category: books });
    await show_home();
    const confirm_spy = answer_confirm(false);
    const stored_titles = async () => (await read_all_conversations()).map((conversation) => conversation.title);

    shelf_rows()[0]?.delete_button.click();
    const confirms_asked = confirm_spy.mock.calls.length;
    const question = String(confirm_spy.mock.calls[0]?.[0]);
    const titles_after_declining = await stored_titles();
    confirm_spy.mockReturnValue(true);
    shelf_rows()[0]?.delete_button.click();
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
