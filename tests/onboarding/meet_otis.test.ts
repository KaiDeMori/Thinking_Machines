import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";

import type { Message_param } from "@src/anthropic/anthropic_types";
import { anthropic_API_key_prefix } from "@src/anthropic/api_key_format";
import { create_navigate } from "@src/app_router";
import { commit_meeting_turn } from "@src/storage/meeting_turn_commit";
import { read_person_information, write_person_information_step } from "@src/storage/person_information_store";
import { write_stored_api_key } from "@src/storage/technical_config_storage";
import { fixed_action_slot, type Fixed_action_position } from "@src/ui/fixed_actions";

const fixed_action_positions: readonly Fixed_action_position[] = [
  "top_left",
  "top_right",
  "bottom_left",
  "bottom_centre",
  "bottom_right",
];

const fake_API_key_length = 108;
const well_formed_API_key =
  anthropic_API_key_prefix + "x".repeat(fake_API_key_length - anthropic_API_key_prefix.length);

function reset_document(): void {
  for (const child of Array.from(document.body.children)) {
    if (!child.classList.contains("fixed-actions")) child.remove();
  }
  for (const position of fixed_action_positions) fixed_action_slot(position).replaceChildren();
  for (const attribute_name of document.documentElement.getAttributeNames()) {
    document.documentElement.removeAttribute(attribute_name);
  }
  document.documentElement.scrollTop = 0;
}

function yield_to_event_loop(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

// Storage and the pages answer through IndexedDB, which takes several turns of the event loop; a test waits for the observable condition instead of for a fixed time.
async function until(condition: () => boolean | Promise<boolean>, description: string): Promise<void> {
  for (let attempt = 0; attempt < 4000; attempt += 1) {
    if (await condition()) return;
    await yield_to_event_loop();
  }
  throw new Error(`The condition never became true: ${description}`);
}

// Gives work that is already under way the time to finish when the test expects it to change nothing.
async function let_pending_work_finish(): Promise<void> {
  for (let attempt = 0; attempt < 400; attempt += 1) await yield_to_event_loop();
}

// The step is entered through the router, the way a start lands on it, so the fixed actions of its route are mounted as well.
function arrive_at_meet_otis(): HTMLElement {
  const mount_point = document.createElement("div");
  mount_point.id = "app";
  document.body.append(mount_point);
  create_navigate(mount_point)({ name: "onboarding", step: "meet_otis" });
  return mount_point;
}

function forward_step(): HTMLButtonElement | null {
  return fixed_action_slot("bottom_right").querySelector<HTMLButtonElement>(".fixed-action-forward-step");
}

// The close is stored the way the app stores it: one transaction stores the turn that closes the meeting together with Otis's staged write of the person information.
async function store_the_close(person_information: string): Promise<void> {
  const user_message = "Someone who thinks best while walking.";
  const messages: Message_param[] = [
    { role: "user", content: user_message },
    { role: "assistant", content: [{ type: "text", text: "Then let us think as we walk." }] },
  ];
  await commit_meeting_turn({
    meeting_kind: "meet_otis",
    turn: {
      turn_id: "turn_of_the_close",
      user_message,
      wraps: false,
      created_at: new Date().toISOString(),
      messages,
      message_id: "message_of_the_close",
    },
    closes_meeting: true,
    staged_steps: [write_person_information_step(person_information)],
  });
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  reset_document();
  vi.stubGlobal("fetch", async () => {
    throw new Error("The test environment has no network.");
  });
});

afterEach(async () => {
  await let_pending_work_finish();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("The close", () => {
  test("The page writes an empty person information record when it loads, if none exists", async () => {
    // Onboarding comes after the technical configuration, so an API key is stored by the time the meeting loads.
    write_stored_api_key(well_formed_API_key);
    const first_sense_of_the_person = "Thinks best while walking, and likes a question left open.";

    const first_page = arrive_at_meet_otis();
    await until(() => first_page.querySelector("button[data-send-shortcut]") !== null, "the meeting has opened");
    await until(async () => (await read_person_information()) !== null, "the page has written the person information");
    const after_the_first_arrival = await read_person_information();
    // Otis closes the meeting with its first sense of the person, and the step is arrived at again, as after a reload.
    await store_the_close(first_sense_of_the_person);
    reset_document();
    arrive_at_meet_otis();
    await until(() => forward_step() !== null, "the wrapped meeting shows its forward step");
    // A write the page started on arrival gets the time to land before the store is read.
    await let_pending_work_finish();

    expect({ after_the_first_arrival, after_arriving_again: await read_person_information() }).toEqual({
      after_the_first_arrival: "",
      after_arriving_again: first_sense_of_the_person,
    });
  });
});
