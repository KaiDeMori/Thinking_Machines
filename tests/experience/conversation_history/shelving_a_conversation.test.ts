import "fake-indexeddb/auto";

import type { Message } from "@src/anthropic/anthropic_types";
import { run_taxonomize_conversation_flow, type Taxonomize_conversation_flow_result } from "@src/conversation_history/taxonomize_conversation_flow";
import { request_taxonomy_proposal } from "@src/conversation_history/taxonomy_proposal";
import { read_all_categories } from "@src/storage/conversation_category_store";
import type { Stored_conversation } from "@src/storage/conversation_store";
import { write_stored_api_key } from "@src/storage/technical_config_storage";
import { read_usage_records } from "@src/storage/usage_records_store";

import {
  clean_up_after_the_test,
  model_message,
  must_find,
  prepare_a_fresh_browser,
  read_stored,
  seed_category,
  seed_conversation,
  test_API_key,
  wait_until,
} from "./helpers";

const model_fakes = vi.hoisted(() => ({
  create_message: vi.fn(),
}));

// The seam is replaced so that no request leaves the process; what the stubbed model answers is each test's own data.
vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return {
    ...original,
    create_anthropic_client: () => ({
      beta: {
        messages: {
          create: model_fakes.create_message,
          stream: (request: unknown) => ({ finalMessage: () => model_fakes.create_message(request) }),
        },
      },
    }),
  };
});

const new_category_option_text = "New shelf…";

// The polling below can outlast the default limit when the machine is busy.
vi.setConfig({ testTimeout: 30_000 });

const open_flows: Promise<unknown>[] = [];

beforeEach(() => {
  prepare_a_fresh_browser();
  model_fakes.create_message.mockReset();
});

afterEach(async () => {
  for (const dialog of document.querySelectorAll("dialog")) {
    dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
  }
  await Promise.allSettled(open_flows.splice(0));
  clean_up_after_the_test();
});

interface Proposal_fields {
  title: string;
  summary: string;
  category: string;
}

function proposal_message(proposal: Proposal_fields): Message {
  return model_message({ content: [{ type: "text", text: JSON.stringify(proposal) }], stop_reason: "end_turn" });
}

function answer_proposals_with(proposal: Proposal_fields): void {
  model_fakes.create_message.mockResolvedValue(proposal_message(proposal));
}

function fail_proposals(): void {
  model_fakes.create_message.mockRejectedValue(new Error("The network is down."));
}

interface Taxonomize_dialog_view {
  title: HTMLInputElement;
  summary: HTMLTextAreaElement;
  category: HTMLElement;
  name: HTMLInputElement;
  taxonomize: HTMLButtonElement;
}

function read_taxonomize_dialog(): Taxonomize_dialog_view {
  const dialog = must_find(document.querySelector("dialog"), "the taxonomy dialog");
  const control_labelled = <Control extends HTMLElement>(label_text: string): Control => {
    const label = must_find(
      Array.from(dialog.querySelectorAll("label")).find((candidate) => candidate.textContent === label_text),
      `the label ${label_text}`,
    );
    return must_find(dialog.querySelector<Control>(`#${label.htmlFor}`), `the control labelled ${label_text}`);
  };
  const button_labelled = (button_text: string): HTMLButtonElement =>
    must_find(
      Array.from(dialog.querySelectorAll("button")).find((candidate) => candidate.textContent === button_text),
      `the button ${button_text}`,
    );
  return {
    title: control_labelled<HTMLInputElement>("Title"),
    summary: control_labelled<HTMLTextAreaElement>("Summary"),
    category: control_labelled<HTMLElement>("Shelf"),
    name: control_labelled<HTMLInputElement>("Name"),
    taxonomize: button_labelled("Shelve"),
  };
}

// The dropdown lists its entries as buttons; choosing one is clicking it.
function choose_option(dropdown: HTMLElement, option_text: string): void {
  must_find(
    Array.from(dropdown.querySelectorAll<HTMLButtonElement>(".dropdown-entry")).find(
      (candidate) => candidate.textContent === option_text,
    ),
    `the entry ${option_text}`,
  ).click();
}

function enter_text(control: HTMLInputElement | HTMLTextAreaElement, text: string): void {
  control.value = text;
  control.dispatchEvent(new Event("input", { bubbles: true }));
}

interface Open_taxonomize_flow {
  flow: Promise<Taxonomize_conversation_flow_result>;
  view: Taxonomize_dialog_view;
}

async function open_taxonomize_flow(conversation_id: string): Promise<Open_taxonomize_flow> {
  const flow = run_taxonomize_conversation_flow(conversation_id);
  open_flows.push(flow);
  await wait_until(() => document.querySelector("dialog") !== null, "the taxonomy dialog");
  return { flow, view: read_taxonomize_dialog() };
}

async function wait_for_proposal_to_settle(view: Taxonomize_dialog_view): Promise<void> {
  await wait_until(() => !view.title.disabled, "the proposal to settle");
}

interface Subject_without_category {
  conversation: Stored_conversation;
}

async function seed_conversation_without_category(): Promise<Subject_without_category> {
  write_stored_api_key(test_API_key);
  await seed_category("Books", "2026-03-01T09:00:00.000Z");
  const conversation = await seed_conversation({
    created_at: "2026-03-01T10:00:00.000Z",
    turns: [{ user_prompt: "Tell me about Dune", reply: "It is a novel about the planet Arrakis." }],
  });
  return { conversation };
}

describe("Taxonomizing a conversation", () => {
  test('On "Shelve", the flow creates the category if it is new and calls `taxonomize_conversation` with the title, the summary and the category.', async () => {
    const { conversation } = await seed_conversation_without_category();
    fail_proposals();
    const { view, flow } = await open_taxonomize_flow(conversation.conversation_id);
    await wait_for_proposal_to_settle(view);
    enter_text(view.title, "A title");
    enter_text(view.summary, "A summary");
    choose_option(view.category, new_category_option_text);
    enter_text(view.name, "Fresh Shelf");

    view.taxonomize.click();
    await flow;

    const categories = await read_all_categories();
    const fresh_shelf = must_find(categories.find((category) => category.name === "Fresh Shelf"), "the new category");
    const stored = await read_stored(conversation.conversation_id);
    expect({
      category_names: categories.map((category) => category.name),
      title: stored.title,
      summary: stored.summary,
      category_id: stored.category_id,
    }).toEqual({
      category_names: ["Books", "Fresh Shelf"],
      title: "A title",
      summary: "A summary",
      category_id: fresh_shelf.category_id,
    });
  });

  test("The usage purpose of the taxonomy proposal call is `taxonomy_proposal`.", async () => {
    const { conversation } = await seed_conversation_without_category();
    answer_proposals_with({ title: "A title", summary: "A summary", category: "Books" });

    await request_taxonomy_proposal(test_API_key, conversation, [conversation], [], "English");

    expect((await read_usage_records()).map((record) => record.purpose)).toEqual(["taxonomy_proposal"]);
  });
});
