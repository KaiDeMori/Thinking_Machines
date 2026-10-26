import "fake-indexeddb/auto";

import type { Navigate } from "@src/app_router";
import { determine_initial_route } from "@src/initial_route";
import { available_intents } from "@src/otis/otis_prose_layers";
import { render_conversation_start_page } from "@src/pages/conversation_start_page";
import { read_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { read_all_conversations } from "@src/storage/conversation_store";

import {
  become_onboarded_install,
  button_labelled,
  clean_up_after_the_test,
  conversation_elements,
  create_mount_point,
  page_of_route_is_shown,
  prepare_a_fresh_browser,
  required_element,
  reset_document,
  start_router,
  type_into,
  UI_text,
  until,
  type Navigate_spy,
} from "./helpers";

beforeEach(prepare_a_fresh_browser);

afterEach(clean_up_after_the_test);

interface Opened_conversation_start {
  mount_point: HTMLElement;
  navigate: Navigate_spy;
  intent_buttons: HTMLButtonElement[];
  prompt_box: HTMLElement;
  textarea: HTMLTextAreaElement;
  send_button: HTMLButtonElement;
}

function conversation_start_elements(mount_point: HTMLElement): Omit<Opened_conversation_start, "navigate"> {
  const prompt_box = required_element<HTMLElement>(mount_point, ".prompt-box");
  return {
    mount_point,
    intent_buttons: available_intents.map((intent) =>
      button_labelled(mount_point, UI_text().conversation_start.intent_questions[intent.intent_id]),
    ),
    prompt_box,
    textarea: required_element(prompt_box, "textarea"),
    send_button: button_labelled(prompt_box, UI_text().prompt_box.send),
  };
}

function open_conversation_start_page(): Opened_conversation_start {
  become_onboarded_install();
  const mount_point = create_mount_point();
  const navigate = vi.fn<Navigate>();
  render_conversation_start_page(mount_point, navigate);
  return { ...conversation_start_elements(mount_point), navigate };
}

async function until_one_conversation_is_stored(): Promise<void> {
  await until(async () => (await read_all_conversations()).length === 1, "the conversation is stored");
  await until(() => read_active_conversation_id() !== null, "the active conversation's id is set");
}

describe("Conversation start", () => {
  test("After the first non-whitespace input, a reload opens the conversation with its unsent prompt", async () => {
    const page = open_conversation_start_page();
    page.intent_buttons[0].click();
    type_into(page.textarea, "A first word.");
    await until_one_conversation_is_stored();

    window.dispatchEvent(new Event("pagehide"));
    reset_document();
    const { mount_point, navigate } = start_router();
    const entry = await determine_initial_route();
    navigate(entry);
    await until(() => page_of_route_is_shown(entry, mount_point), "the entry page has rendered");

    expect({ entry, unsent_prompt_in_the_box: conversation_elements(mount_point).textarea.value }).toEqual({
      entry: { name: "conversation" },
      unsent_prompt_in_the_box: "A first word.",
    });
  });
});
