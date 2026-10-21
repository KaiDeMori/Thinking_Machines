import "fake-indexeddb/auto";

import { IDBFactory } from "fake-indexeddb";

import type { Message, Message_create_params } from "@src/anthropic/anthropic_types";
import { anthropic_API_key_prefix } from "@src/anthropic/api_key_format";
import { create_navigate, type Navigate, type Route } from "@src/app_router";
import sort_proposal_instruction from "@src/conversation_history/prompts/sort_proposal_instruction.md?raw";
import { run_sort_conversation_flow } from "@src/conversation_history/sort_conversation_flow";
import { open_log_export_overlay } from "@src/diagnostics/log_export_overlay";
import { release_halt_notice_claim } from "@src/halt_notice_latch";
import { active_locale_id, current_UI_strings, type UI_strings } from "@src/localisation/current_UI_strings";
import { apply_document_language } from "@src/localisation/document_language";
import { label_pairs_for_locale } from "@src/localisation/label_table";
import { language_hint_for_locale } from "@src/localisation/language_hint";
import { locale_options, type Locale_id } from "@src/localisation/locale";
import { UI_strings_deutsch } from "@src/localisation/UI_strings_deutsch";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { UI_strings_espanol } from "@src/localisation/UI_strings_espanol";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import { registered_conversation_turn, start_conversation_turn } from "@src/otis/conversation_turn";
import { find_intent_by_id, type Available_intent } from "@src/otis/otis_prose_layers";
import { render_first_startup_language_page } from "@src/pages/first_startup_language_page";
import { render_first_startup_question_page } from "@src/pages/first_startup_question_page";
import { render_language_page } from "@src/pages/language_page";
import { create_conversation, read_conversation_by_id, type Stored_turn } from "@src/storage/conversation_store";
import { write_language } from "@src/storage/preference_store";
import { clear_storage_failure_handler, report_storage_failure } from "@src/storage/seam/storage_failure";
import { write_first_startup_language, write_stored_api_key } from "@src/storage/technical_config_storage";
import { install_storage_failure_halt } from "@src/storage_failure_halt";
import { fixed_action_slot } from "@src/ui/fixed_actions";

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

const navigate_stub: Navigate = () => {};

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

function until_settled(check: () => void): Promise<void> {
  return vi.waitFor(check, { timeout: 10_000 });
}

beforeEach(() => {
  // A request that bypasses the SDK stub fails loudly instead of leaving the machine.
  vi.stubGlobal("fetch", () => Promise.reject(new Error("No test may reach the network.")));
  network_stub.reset();
  window.localStorage.clear();
  globalThis.indexedDB = new IDBFactory();
  document.documentElement.removeAttribute("lang");
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("style");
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

function endonym_of(locale_id: Locale_id): string {
  const option = locale_options.find((candidate) => candidate.id === locale_id);
  if (!option) throw new Error(`The locale options offer no ${locale_id}.`);
  return option.endonym;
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

function system_text_of(request: Message_create_params): string {
  const { system } = request;
  if (system === undefined) return "";
  if (typeof system === "string") return system;
  return system.map((block) => block.text).join("\n\n");
}

function language_hint_lines_of(system_text: string): string[] {
  const section = /<language_hint>([\s\S]*?)<\/language_hint>\s*$/.exec(system_text);
  return (section?.[1] ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

interface Turn_under_locale {
  request: Message_create_params;
  stored_turn: Stored_turn;
}

// One conversation turn run under the locale: the request the model was sent, and the turn as stored once its reply is ready.
async function run_turn_in(locale_id: Locale_id, user_prompt: string, reply_text: string): Promise<Turn_under_locale> {
  write_language(locale_id);
  return await run_turn(user_prompt, reply_text);
}

// One conversation turn run under whatever language is stored: the request the model was sent, and the turn as stored once its reply is ready.
async function run_turn(user_prompt: string, reply_text: string): Promise<Turn_under_locale> {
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

async function system_text_sent_in(locale_id: Locale_id): Promise<string> {
  const { request } = await run_turn_in(locale_id, "A question.", "An answer.");
  return system_text_of(request);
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
  test("English is the default locale", () => {
    expect(current_UI_strings()).toBe(UI_strings_english);
  });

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

describe("Two language concerns, kept apart", () => {
  test("The system prompt carries the language hint, one soft line telling Otis which language to reply in", async () => {
    const hint_lines = language_hint_lines_of(await system_text_sent_in("deutsch"));
    expect(hint_lines).toEqual([expect.stringContaining(language_hint_for_locale("deutsch"))]);
  });
});

function resolved_taxonomy_instruction(locale_id: Locale_id): string {
  return sort_proposal_instruction.replaceAll("{{language}}", language_hint_for_locale(locale_id));
}

async function capture_taxonomy_proposal_request_in(locale_id: Locale_id): Promise<Message_create_params> {
  write_language(locale_id);
  write_stored_api_key(well_formed_api_key);
  network_stub.answers.message = () =>
    Promise.resolve(reply_message(JSON.stringify({ title: "A title", summary: "A summary", category: "A category" })));
  const request_index = network_stub.requests.length;
  const conversation_id = crypto.randomUUID();
  await create_conversation({
    conversation_id,
    intent_id: learn_about_intent().intent_id,
    conversation_opening: render_conversation_opening(),
    settings: { model: "claude-opus-5" },
  });
  const sort_flow = run_sort_conversation_flow(conversation_id);
  await until_settled(() => expect(network_stub.requests).toHaveLength(request_index + 1));
  click_button_labelled(document.body, catalog_of[locale_id].sort_dialog.cancel);
  await sort_flow;
  return sent_request(request_index);
}

describe("The seam", () => {
  test("The id is the spelled-out language name in ASCII", () => {
    const spelled_out = (endonym: string): string => endonym.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    expect(
      locale_options.map(({ id, endonym }) => ({
        id,
        is_ascii_letters: /^[a-z]+$/.test(id),
        spelled_out_endonym: spelled_out(endonym),
      })),
    ).toEqual([
      { id: "english", is_ascii_letters: true, spelled_out_endonym: "english" },
      { id: "deutsch", is_ascii_letters: true, spelled_out_endonym: "deutsch" },
      { id: "espanol", is_ascii_letters: true, spelled_out_endonym: "espanol" },
    ]);
  });

  test("The endonym carries the diacritics (`espanol` is shown as `Español`), and `locale_options` lists the endonyms for the language page of the first startup and the Language page of the Configuration hub", () => {
    // Each page is rendered on its own in every interface language, and its buttons are what it offers.
    const offered_on = (render_page: (mount_point: HTMLElement, navigate: Navigate) => void): string[] => {
      const mount_point = new_mount_point();
      render_page(mount_point, navigate_stub);
      const labels = Array.from(mount_point.querySelectorAll("button"), (button) => button.textContent ?? "");
      mount_point.remove();
      return labels;
    };
    const endonyms = locale_options.map(({ endonym }) => endonym);
    expect({
      shown_for_espanol: endonym_of("espanol"),
      offered: by_locale((locale_id) => {
        write_language(locale_id);
        return {
          on_the_language_page_of_the_first_startup: offered_on(render_first_startup_language_page),
          on_the_Language_page_of_the_Configuration_hub: offered_on(render_language_page),
        };
      }),
    }).toEqual({
      shown_for_espanol: "Español",
      offered: by_locale(() => ({
        on_the_language_page_of_the_first_startup: endonyms,
        on_the_Language_page_of_the_Configuration_hub: endonyms,
      })),
    });
  });

  test("`current_UI_strings()` returns the catalog of the interface language", () => {
    // The interface language is chosen through the language preference, and through the per-install language while no preference is stored.
    const catalog_returned_after = (write_interface_language: () => void): Locale_id | undefined => {
      window.localStorage.clear();
      write_interface_language();
      return locale_id_of_catalog(current_UI_strings());
    };
    expect({
      through_the_language_preference: by_locale((locale_id) => catalog_returned_after(() => write_language(locale_id))),
      through_the_per_install_language: by_locale((locale_id) =>
        catalog_returned_after(() => write_first_startup_language(locale_id)),
      ),
    }).toEqual({
      through_the_language_preference: by_locale((locale_id) => locale_id),
      through_the_per_install_language: by_locale((locale_id) => locale_id),
    });
  });

  test("The interface language resolves in one place, `active_locale_id`, in this order: the language preference `otis_dio_language` while it is stored; else the per-install language `otis_dio_first_startup_language` when it names a locale; else English. Nothing else is tried", () => {
    // The entries are written under the names the behaviours give them. In one place: the catalog and the document language follow the id `active_locale_id` answers.
    const interface_language_with = (stored_entries: Record<string, string>) => {
      window.localStorage.clear();
      for (const [key, value] of Object.entries(stored_entries)) window.localStorage.setItem(key, value);
      const resolved = { active_locale_id: active_locale_id(), catalog: locale_id_of_catalog(current_UI_strings()) };
      apply_document_language();
      return { ...resolved, document_language: document.documentElement.lang };
    };

    const both_entries = interface_language_with({
      otis_dio_language: "espanol",
      otis_dio_first_startup_language: "deutsch",
    });
    const the_per_install_language_alone = interface_language_with({ otis_dio_first_startup_language: "deutsch" });
    // A locale's endonym where its id belongs names no locale.
    const a_per_install_language_that_names_no_locale = interface_language_with({
      otis_dio_first_startup_language: "Deutsch",
    });
    // Nothing else is tried: with neither entry stored, the browser's language and the document's language are German.
    vi.spyOn(navigator, "language", "get").mockReturnValue("de-DE");
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["de-DE", "de"]);
    document.documentElement.lang = "de";
    const other_languages_at_hand = {
      browser_language: navigator.language,
      browser_languages: navigator.languages,
      document_language: document.documentElement.lang,
    };
    const neither_entry = interface_language_with({});

    expect({
      both_entries,
      the_per_install_language_alone,
      a_per_install_language_that_names_no_locale,
      other_languages_at_hand,
      neither_entry,
    }).toEqual({
      both_entries: { active_locale_id: "espanol", catalog: "espanol", document_language: "es" },
      the_per_install_language_alone: { active_locale_id: "deutsch", catalog: "deutsch", document_language: "de" },
      a_per_install_language_that_names_no_locale: {
        active_locale_id: "english",
        catalog: "english",
        document_language: "en",
      },
      other_languages_at_hand: { browser_language: "de-DE", browser_languages: ["de-DE", "de"], document_language: "de" },
      neither_entry: { active_locale_id: "english", catalog: "english", document_language: "en" },
    });
  });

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

  test.each([
    ["`language_hint_for_locale` derives the language hint `English` from the locale `english`", "english", "English"],
    ["`language_hint_for_locale` derives the language hint `German` from the locale `deutsch`", "deutsch", "German"],
    [
      "`language_hint_for_locale` derives the language hint `Spanish (Spain)` from the locale `espanol`; the Spanish language hint names the region, so Otis writes peninsular Spanish",
      "espanol",
      "Spanish (Spain)",
    ],
  ] as const)("%s", (_title, locale_id, language_hint) => {
    expect(language_hint_for_locale(locale_id)).toBe(language_hint);
  });

  test("The taxonomy proposal reads the same language hint as a firm target for the shelf's title, summary and new category names", async () => {
    const requests = {} as Record<Locale_id, Message_create_params>;
    for (const locale_id of all_locale_ids) {
      requests[locale_id] = await capture_taxonomy_proposal_request_in(locale_id);
    }
    const instruction_resolves_the_hint = by_locale((locale_id) => {
      const content = requests[locale_id].messages[0]?.content;
      return typeof content === "string" && content.startsWith(resolved_taxonomy_instruction(locale_id));
    });
    expect(instruction_resolves_the_hint).toEqual(by_locale(() => true));
    expect(requests.english.output_config?.format).toMatchObject({
      schema: { properties: { title: expect.anything(), summary: expect.anything(), category: expect.anything() } },
    });
  });

  test("`apply_document_language` writes the BCP 47 primary tag to the document root", () => {
    const tags = all_locale_ids.map((locale_id) => {
      write_language(locale_id);
      apply_document_language();
      return document.documentElement.lang;
    });
    expect(tags).toEqual(["en", "de", "es"]);
  });

  test("`locale_id_for_document_language` lets the log export overlay open in the interface language also after a halt", async () => {
    write_language("espanol");
    apply_document_language();
    install_storage_failure_halt(new_mount_point());
    expect(() => report_storage_failure({ location: "the halt probe", detail: "forced" })).toThrow();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("The storage is unreadable.");
    });
    try {
      await open_log_export_overlay();
      const overlay_heading = document.querySelector(".log-export-overlay h1")?.textContent;
      click_button_labelled(document.body, UI_strings_espanol.log_export.close);
      expect(overlay_heading).toBe(UI_strings_espanol.log_export.page_heading);
    } finally {
      clear_storage_failure_handler();
      release_halt_notice_claim();
    }
  });
});

describe("Reactivity", () => {
  test("On navigation, the router re-applies the document language", () => {
    const navigate = create_navigate(new_mount_point());
    const document_languages = (["deutsch", "espanol"] as const).map((locale_id) => {
      write_language(locale_id);
      navigate({ name: "preload" });
      return document.documentElement.lang;
    });
    expect(document_languages).toEqual(["de", "es"]);
  });

  test("A choice on the Language page of the Configuration hub writes the language preference and opens the page again, so the page and its fixed actions show in the chosen language at once", () => {
    // The page is entered through the router, which mounts its fixed actions, and each choice is made on the page the choice before it left, from English on. The preference is read under the name the behaviour gives it, and the fixed actions in the order of their positions.
    const mount_point = new_mount_point();
    create_navigate(mount_point)({ name: "language" });
    const shown_after_choosing = (locale_id: Locale_id) => {
      click_button_labelled(mount_point, endonym_of(locale_id));
      return {
        language_preference: window.localStorage.getItem("otis_dio_language"),
        page_heading: mount_point.querySelector("h1")?.textContent,
        fixed_actions: (["top_left", "top_right", "bottom_left", "bottom_centre", "bottom_right"] as const).flatMap(
          (position) => Array.from(fixed_action_slot(position).children, (action) => action.textContent),
        ),
      };
    };
    const shown = {
      deutsch: shown_after_choosing("deutsch"),
      espanol: shown_after_choosing("espanol"),
      english: shown_after_choosing("english"),
    };
    expect(shown).toEqual(
      by_locale((locale_id) => ({
        language_preference: locale_id,
        page_heading: catalog_of[locale_id].language.page_heading,
        fixed_actions: [catalog_of[locale_id].common.home, catalog_of[locale_id].home.configuration],
      })),
    );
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

  test("From then on the interface language resolves from the preference, and the language hint, which reads the preference, names the same language", async () => {
    // Each start stores the API key and the per-install language, and "I'm new here" is pressed. From then on, every read of the per-install language is recorded while the interface language resolves, and a conversation turn shows the language hint its system prompt carries.
    const get_item = vi.spyOn(Storage.prototype, "getItem");
    const from_then_on = {} as Record<Locale_id, unknown>;
    for (const locale_id of all_locale_ids) {
      window.localStorage.clear();
      write_stored_api_key(well_formed_api_key);
      write_first_startup_language(locale_id);
      press_I_am_new_here();
      get_item.mockClear();
      const interface_language = { active_locale_id: active_locale_id(), catalog: locale_id_of_catalog(current_UI_strings()) };
      const reads_of_the_per_install_language = get_item.mock.calls.filter(
        ([key]) => key === "otis_dio_first_startup_language",
      ).length;
      const { request } = await run_turn("A question.", "An answer.");
      from_then_on[locale_id] = {
        ...interface_language,
        reads_of_the_per_install_language,
        language_hint_lines: language_hint_lines_of(system_text_of(request)),
      };
    }
    expect(from_then_on).toEqual(
      by_locale((locale_id) => ({
        active_locale_id: locale_id,
        catalog: locale_id,
        reads_of_the_per_install_language: 0,
        language_hint_lines: [expect.stringContaining(language_hint_for_locale(locale_id))],
      })),
    );
  });

  test("After the first startup, the language is chosen on the Language page of the Configuration hub", () => {
    // An install past its first startup: the API key is stored, and "I'm new here" wrote the language preference from the per-install language, here German. The Configuration hub is entered through the router, its Language entry is followed, and Español is chosen on the page it opens.
    write_stored_api_key(well_formed_api_key);
    write_first_startup_language("deutsch");
    press_I_am_new_here();
    const mount_point = new_mount_point();
    create_navigate(mount_point)({ name: "config_hub" });
    click_button_labelled(mount_point, UI_strings_deutsch.config_hub.language);
    const page_opened = mount_point.querySelector("h1")?.textContent;
    click_button_labelled(mount_point, endonym_of("espanol"));
    expect({ page_opened, interface_language: active_locale_id() }).toEqual({
      page_opened: UI_strings_deutsch.language.page_heading,
      interface_language: "espanol",
    });
  });
});

describe("Locale notes", () => {
  test("All three catalogs carry `update_notice`; the label table pairs it", () => {
    const update_notice_keys = ["page_heading", "storage_change", "release_words", "backup_first", "now"] as const;
    const english_texts: readonly string[] = update_notice_keys.map((key) => UI_strings_english.update_notice[key]);
    const update_notice_pairs_in = (locale_id: Locale_id) =>
      update_notice_keys.map((key) => ({
        english: UI_strings_english.update_notice[key],
        translation: catalog_of[locale_id].update_notice[key],
      }));
    const update_notice_lines_of_the_label_table = (locale_id: Locale_id) =>
      label_pairs_for_locale(locale_id).filter((pair) => english_texts.includes(pair.english));
    expect({
      carried: by_locale((locale_id) =>
        Object.entries(catalog_of[locale_id].update_notice).map(([key, text]) => ({
          key,
          is_a_text: typeof text === "string" && text.trim() !== "",
        })),
      ),
      paired: {
        deutsch: update_notice_lines_of_the_label_table("deutsch"),
        espanol: update_notice_lines_of_the_label_table("espanol"),
      },
    }).toEqual({
      carried: by_locale(() => update_notice_keys.map((key) => ({ key, is_a_text: true }))),
      paired: { deutsch: update_notice_pairs_in("deutsch"), espanol: update_notice_pairs_in("espanol") },
    });
  });
});
