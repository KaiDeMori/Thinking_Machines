import "fake-indexeddb/auto";

import { IDBFactory } from "fake-indexeddb";

import type { Message, Message_create_params } from "@src/anthropic/anthropic_types";
import { anthropic_API_key_prefix } from "@src/anthropic/api_key_format";
import type { Navigate, Route } from "@src/app_router";
import { active_locale_id, current_UI_strings, type UI_strings } from "@src/localisation/current_UI_strings";
import type { Locale_id } from "@src/localisation/locale";
import { UI_strings_deutsch } from "@src/localisation/UI_strings_deutsch";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { UI_strings_espanol } from "@src/localisation/UI_strings_espanol";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import { registered_conversation_turn, start_conversation_turn } from "@src/otis/conversation_turn";
import { find_intent_by_id, type Available_intent } from "@src/otis/otis_prose_layers";
import { render_first_startup_question_page } from "@src/pages/first_startup_question_page";
import { create_conversation, read_conversation_by_id, type Stored_turn } from "@src/storage/conversation_store";
import { write_language } from "@src/storage/preference_store";
import { write_first_startup_language, write_stored_api_key } from "@src/storage/technical_config_storage";

const network_stub = vi.hoisted(() => {
  const requests: unknown[] = [];
  const unanswered_message = (): Promise<unknown> =>
    Promise.reject(new Error("The test registered no answer for this request."));
  const answers = { message: unanswered_message };
  return {
    requests,
    answers,
    reset(): void {
      requests.length = 0;
      answers.message = unanswered_message;
    },
    create_message: (request: unknown): Promise<unknown> => {
      requests.push(structuredClone(request));
      return answers.message();
    },
  };
});

// The Anthropic client is replaced at the SDK, so the seam's own request building, failure classification, and failure wording stay real and no request leaves the test.
vi.mock("@anthropic-ai/sdk", async (import_original) => {
  const original = await import_original<typeof import("@anthropic-ai/sdk")>();
  class Stub_anthropic extends original.default {
    constructor(options: ConstructorParameters<typeof original.default>[0]) {
      super(options);
      Object.assign(this, {
        beta: { messages: { create: network_stub.create_message } },
      });
    }
  }
  return { ...original, default: Stub_anthropic };
});

// The development build waits five seconds after every turn, which no behaviour here depends on.
vi.mock("@src/dev/artificial_thinking_delay", () => ({ apply_artificial_thinking_delay: async () => {} }));

const fake_API_key_length = 108;
const well_formed_api_key =
  anthropic_API_key_prefix + "k".repeat(fake_API_key_length - anthropic_API_key_prefix.length);

const catalog_of: Record<Locale_id, UI_strings> = {
  english: UI_strings_english,
  deutsch: UI_strings_deutsch,
  espanol: UI_strings_espanol,
};

const all_locale_ids = Object.keys(catalog_of) as Locale_id[];

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

beforeEach(() => {
  // A request that bypasses the SDK stub fails loudly instead of leaving the machine.
  vi.stubGlobal("fetch", () => Promise.reject(new Error("No test may reach the network.")));
  network_stub.reset();
  window.localStorage.clear();
  globalThis.indexedDB = new IDBFactory();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const child of Array.from(document.body.children)) {
    if (!child.classList.contains("fixed-actions")) child.remove();
  }
});

function new_mount_point(): HTMLElement {
  const mount_point = document.createElement("div");
  document.body.append(mount_point);
  return mount_point;
}

function click_button_labelled(container: ParentNode, label: string): void {
  const button = Array.from(container.querySelectorAll("button")).find((candidate) => candidate.textContent === label);
  if (!button) throw new Error(`No button is labelled "${label}".`);
  button.click();
}

function learn_about_intent(): Available_intent {
  const intent = find_intent_by_id("learn_about");
  if (!intent) throw new Error("The learn_about intent is not available.");
  return intent;
}

function locale_id_of_catalog(catalog: UI_strings): Locale_id | undefined {
  return all_locale_ids.find((locale_id) => catalog_of[locale_id] === catalog);
}

function by_locale<Value>(make_value: (locale_id: Locale_id) => Value): Record<Locale_id, Value> {
  return { english: make_value("english"), deutsch: make_value("deutsch"), espanol: make_value("espanol") };
}

function reply_message(reply_text: string): Message {
  const message: Pick<Message, "id" | "type" | "role" | "model" | "content" | "stop_reason" | "stop_sequence"> = {
    id: "msg_internationalisation_test",
    type: "message",
    role: "assistant",
    model: "claude-opus-5",
    content: [{ type: "text", text: reply_text, citations: null }],
    stop_reason: "end_turn",
    stop_sequence: null,
  };
  return message as Message;
}

function sent_request(index: number): Message_create_params {
  return network_stub.requests[index] as Message_create_params;
}

interface Turn_under_locale {
  request: Message_create_params;
  stored_turn: Stored_turn;
}

// One conversation turn run under the locale: the request the model was sent, and the turn as stored once its reply is ready.
async function run_turn_in(locale_id: Locale_id, user_prompt: string, reply_text: string): Promise<Turn_under_locale> {
  write_language(locale_id);
  const intent = learn_about_intent();
  write_stored_api_key(well_formed_api_key);
  network_stub.answers.message = () => Promise.resolve(reply_message(reply_text));
  const request_index = network_stub.requests.length;
  const conversation_id = crypto.randomUUID();
  await create_conversation({
    conversation_id,
    intent_id: intent.intent_id,
    conversation_opening: render_conversation_opening(),
    settings: { model: "claude-opus-5" },
  });
  start_conversation_turn({ api_key: well_formed_api_key, conversation_id, intent, user_prompt });
  const turn_result = await registered_conversation_turn(conversation_id)?.result;
  if (turn_result?.kind !== "reply_ready") {
    throw new Error(`The turn did not end with a reply: ${JSON.stringify(turn_result)}`);
  }
  const stored_turn = (await read_conversation_by_id(conversation_id))?.turns[0];
  if (stored_turn === undefined) throw new Error("The conversation holds no turn after its reply.");
  return { request: sent_request(request_index), stored_turn };
}

function last_message_sent(request: Message_create_params): { role: string; texts: string[] } {
  const message = request.messages[request.messages.length - 1];
  if (message === undefined) throw new Error("The request carries no message.");
  const texts =
    typeof message.content === "string"
      ? [message.content]
      : message.content.flatMap((block) => (block.type === "text" ? [block.text] : []));
  return { role: message.role, texts };
}

describe("Internationalisation", () => {
  test("The app translates the interface, not the conversation: in every locale the prompt is sent and stored as typed, and the reply is stored as the model returned it", async () => {
    const typed_prompt = "Does 1,234.5 on 03/04/2026 read the same? Straße, Käse, mañana: all as typed.";
    const model_reply = "It does: 1,234.5 on 03/04/2026, Straße, Käse and mañana, all as written.";
    const turns = {} as Record<Locale_id, Turn_under_locale>;
    for (const locale_id of all_locale_ids) {
      turns[locale_id] = await run_turn_in(locale_id, typed_prompt, model_reply);
    }
    expect(
      by_locale((locale_id) => {
        const { request, stored_turn } = turns[locale_id];
        return {
          last_message_sent: last_message_sent(request),
          stored_user_prompt: stored_turn.user_prompt,
          stored_reply: stored_turn.messages[stored_turn.messages.length - 1],
        };
      }),
    ).toEqual(
      by_locale(() => ({
        last_message_sent: {
          role: "user",
          texts: [expect.stringMatching(/^<message_timestamp>.+<\/message_timestamp>$/), typed_prompt],
        },
        stored_user_prompt: typed_prompt,
        stored_reply: { role: "assistant", content: reply_message(model_reply).content },
      })),
    );
  });
});

describe("The seam", () => {
  test("A stored preference that names no locale reads as the default, English, and the per-install language is not read while a preference is stored", () => {
    // The entries are written under the names the behaviours give them, the per-install language naming a locale of its own, and every read of either entry is recorded.
    const get_item = vi.spyOn(Storage.prototype, "getItem");
    const resolved_with_the_preference = (stored_preference: string) => {
      window.localStorage.clear();
      window.localStorage.setItem("otis_dio_language", stored_preference);
      window.localStorage.setItem("otis_dio_first_startup_language", "deutsch");
      get_item.mockClear();
      const resolved = { active_locale_id: active_locale_id(), catalog: locale_id_of_catalog(current_UI_strings()) };
      const reads_of = (key: string): number => get_item.mock.calls.filter(([read_key]) => read_key === key).length;
      return {
        ...resolved,
        the_preference_is_read: reads_of("otis_dio_language") > 0,
        reads_of_the_per_install_language: reads_of("otis_dio_first_startup_language"),
      };
    };

    expect({
      a_preference_that_names_no_locale: resolved_with_the_preference("francais"),
      a_preference_that_names_a_locale: resolved_with_the_preference("espanol"),
    }).toEqual({
      a_preference_that_names_no_locale: {
        active_locale_id: "english",
        catalog: "english",
        the_preference_is_read: true,
        reads_of_the_per_install_language: 0,
      },
      a_preference_that_names_a_locale: {
        active_locale_id: "espanol",
        catalog: "espanol",
        the_preference_is_read: true,
        reads_of_the_per_install_language: 0,
      },
    });
  });
});

// "I'm new here" is pressed on the question page, which speaks the interface language: the routes the page asks for.
function press_I_am_new_here(): Route[] {
  const mount_point = new_mount_point();
  const navigate = vi.fn<Navigate>();
  render_first_startup_question_page(mount_point, navigate);
  click_button_labelled(mount_point, current_UI_strings().first_startup_question.new_here);
  mount_point.remove();
  return navigate.mock.calls.map(([route]) => route);
}

describe("Locale-first startup", () => {
  test('"I\'m new here" on the question page writes the language preference, `otis_dio_language`, from the per-install language, or English while none is stored, and onboarding starts at the appearance step', () => {
    // Each press is made at a start of its own, with the API key stored and the per-install language given, if any; the preference is read under the name the behaviour gives it.
    const after_pressing_I_am_new_here = (per_install_language?: Locale_id) => {
      window.localStorage.clear();
      write_stored_api_key(well_formed_api_key);
      if (per_install_language !== undefined) write_first_startup_language(per_install_language);
      const routes = press_I_am_new_here();
      return { language_preference: window.localStorage.getItem("otis_dio_language"), routes };
    };
    const onboarding_at_the_appearance_step = [{ name: "onboarding", step: "appearance" }];
    expect({
      with_a_per_install_language: by_locale((locale_id) => after_pressing_I_am_new_here(locale_id)),
      while_none_is_stored: after_pressing_I_am_new_here(),
    }).toEqual({
      with_a_per_install_language: by_locale((locale_id) => ({
        language_preference: locale_id,
        routes: onboarding_at_the_appearance_step,
      })),
      while_none_is_stored: { language_preference: "english", routes: onboarding_at_the_appearance_step },
    });
  });
});
