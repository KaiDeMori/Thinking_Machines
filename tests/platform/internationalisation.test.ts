import "fake-indexeddb/auto";

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { IDBFactory } from "fake-indexeddb";

import { describe_reply_failure } from "@src/anthropic/anthropic_client_seam";
import type { Message, Message_create_params, Message_param, Tool_use_block } from "@src/anthropic/anthropic_types";
import { anthropic_API_key_length, anthropic_API_key_prefix } from "@src/anthropic/api_key_format";
import { interpret_connection_failure } from "@src/anthropic/connection_outcome";
import { create_navigate, type Navigate, type Route } from "@src/app_router";
import sort_proposal_instruction from "@src/conversation_history/prompts/sort_proposal_instruction.md?raw";
import { run_sort_conversation_flow } from "@src/conversation_history/sort_conversation_flow";
import { render_database_upgrade_notice } from "@src/database_upgrade_notice";
import { open_log_export_overlay } from "@src/diagnostics/log_export_overlay";
import { release_halt_notice_claim } from "@src/halt_notice_latch";
import { determine_initial_route } from "@src/initial_route";
import { current_UI_strings, UI_strings_for_locale, type UI_strings } from "@src/localisation/current_UI_strings";
import {
  apply_document_language,
  language_tag_for_locale,
  locale_id_for_document_language,
} from "@src/localisation/document_language";
import { language_hint_for_locale } from "@src/localisation/language_hint";
import { default_locale_id, locale_options, resolve_locale_id, type Locale_id } from "@src/localisation/locale";
import { UI_strings_deutsch } from "@src/localisation/UI_strings_deutsch";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { UI_strings_espanol } from "@src/localisation/UI_strings_espanol";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import { build_prose_layers, registered_conversation_turn, start_conversation_turn } from "@src/otis/conversation_turn";
import { assemble_otis_system_prompt } from "@src/otis/otis_prompt_assembler";
import {
  find_intent_by_id,
  otis_character_layer,
  otis_chat_legend_layer,
  otis_notebook_stance_layer,
  type Available_intent,
} from "@src/otis/otis_prose_layers";
import { direct_otis_tool_storage } from "@src/otis/otis_tool_storage";
import { person_information_write_tool_name } from "@src/otis/person_information_tool";
import { chat_notice_for, type Reply_failure } from "@src/otis/system_notices";
import { compose_tool_bundles, otis_tool_bundles } from "@src/otis/tool_composition";
import { reply_text_of_transcript } from "@src/otis/transcript_text";
import { render_appearance_page } from "@src/pages/appearance_page";
import { render_config_hub_page } from "@src/pages/config_hub_page";
import { render_conversation_start_page } from "@src/pages/conversation_start_page";
import { render_onboarding_step } from "@src/pages/onboarding/onboarding";
import { render_preload_page } from "@src/pages/preload_page";
import { render_technical_config_page } from "@src/pages/technical_config_page";
import { create_conversation, read_conversation_by_id } from "@src/storage/conversation_store";
import { read_person_information, type Stored_person_information } from "@src/storage/person_information_store";
import { read_language, write_language, write_reading_font, write_theme } from "@src/storage/preference_store";
import { clear_storage_failure_handler, report_storage_failure } from "@src/storage/seam/storage_failure";
import { write_stored_api_key } from "@src/storage/technical_config_storage";
import { install_storage_failure_halt } from "@src/storage_failure_halt";
import { render_storage_failure_notice } from "@src/storage_failure_notice";
import { clouds_in_the_sky_panel_controls } from "@src/thinking_visuals/panels/clouds_in_the_sky_controls";
import { create_world_panels } from "@src/thinking_visuals/panels/world_panels";
import { build_thinking_visual_shelf } from "@src/thinking_visuals/thinking_visual_shelf";
import { create_blank_screen } from "@src/thinking_visuals/visuals/blank_screen";
import type { Clouds_in_the_sky_settings } from "@src/thinking_visuals/visuals/clouds_in_the_sky";

const network_stub = vi.hoisted(() => {
  const requests: unknown[] = [];
  const unanswered_message = (): Promise<unknown> =>
    Promise.reject(new Error("The test registered no answer for this request."));
  const unanswered_listing = (): AsyncIterable<unknown> => {
    throw new Error("The test registered no answer for the model listing.");
  };
  const answers = { message: unanswered_message, listing: unanswered_listing };
  return {
    requests,
    answers,
    reset(): void {
      requests.length = 0;
      answers.message = unanswered_message;
      answers.listing = unanswered_listing;
    },
    create_message: (request: unknown): Promise<unknown> => {
      requests.push(structuredClone(request));
      return answers.message();
    },
    list_models: (): AsyncIterable<unknown> => answers.listing(),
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
        models: { list: network_stub.list_models },
      });
    }
  }
  return { ...original, default: Stub_anthropic };
});

// The development build waits five seconds after every turn, which no behaviour here depends on.
vi.mock("@src/dev/artificial_thinking_delay", () => ({ apply_artificial_thinking_delay: async () => {} }));

const repository_root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

const well_formed_api_key =
  anthropic_API_key_prefix + "k".repeat(anthropic_API_key_length - anthropic_API_key_prefix.length);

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

function button_labels(container: ParentNode): string[] {
  return Array.from(container.querySelectorAll("button"), (button) => button.textContent ?? "");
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

function leaf_strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(leaf_strings);
  if (typeof value === "object" && value !== null) return Object.values(value).flatMap(leaf_strings);
  return [];
}

function function_results(text: UI_strings): string[] {
  const sample_date = new Date(2026, 0, 31, 15, 45);
  const sample_title = "Sample title";
  const sample_name = "Sample name";
  return [
    text.home.shelf_date(sample_date),
    text.home.confirm_delete_conversation(sample_title),
    text.common.download_started(sample_name),
    text.backup_restore.backup_failed(sample_name),
    text.backup_restore.confirm_overwrite(sample_date),
    text.backup_restore.backup_format_mismatch(2, 1),
    text.backup_restore.restore_failed(sample_name),
    text.backup_restore.otis_1_notice_username(sample_name),
    text.backup_restore.otis_1_notice_left_behind(sample_name),
    text.backup_restore.otis_1_notice_unsent_draft(sample_name),
    text.backup_restore.otis_1_notice_conversation_turns(sample_name, 1, 2),
    text.backup_restore.otis_1_notice_conversation_intent(sample_name, sample_title),
    text.conversation_history.sorted_into(sample_title, sample_name),
    text.conversation_history.sorted_into_new_category(sample_title, sample_name),
    text.conversation_history.moved_into(1, sample_name),
    text.conversation_history.moved_into(2, sample_name),
    text.conversation_history.moved_into_new_category(1, sample_name),
    text.conversation_history.moved_into_new_category(2, sample_name),
    text.conversation_history.renamed_category(sample_name, sample_title),
    text.technical_config.check_message_wrong_length(108),
    text.technical_config.connection_failed(sample_name),
  ];
}

function every_string_of(text: UI_strings): string[] {
  return [...leaf_strings(text), ...function_results(text)];
}

function shape_of(value: unknown): unknown {
  if (typeof value === "function") return "function";
  if (typeof value === "string") return "string";
  if (Array.isArray(value)) return value.every((entry) => typeof entry === "string") ? "string[]" : "mixed array";
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, shape_of(entry)]));
  }
  return typeof value;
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

function split_language_hint_section(system_text: string): { prose: string; hint_lines: string[] } {
  const section = /<language_hint>([\s\S]*?)<\/language_hint>\s*$/.exec(system_text);
  if (!section) return { prose: system_text, hint_lines: [] };
  const hint_lines = (section[1] ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
  return { prose: system_text.slice(0, section.index).trimEnd(), hint_lines };
}

interface Captured_conversation_turn {
  system_text: string;
  tools: Message_create_params["tools"];
  messages: Message_param[];
  stored_reply: string;
}

async function run_conversation_turn_in(
  locale_id: Locale_id,
  user_prompt: string,
  reply_text: string,
): Promise<Captured_conversation_turn> {
  const intent = learn_about_intent();
  write_language(locale_id);
  write_stored_api_key(well_formed_api_key);
  network_stub.answers.message = () => Promise.resolve(reply_message(reply_text));
  const request_index = network_stub.requests.length;
  const conversation_id = crypto.randomUUID();
  await create_conversation({
    conversation_id,
    intent_id: intent.intent_id,
    conversation_opening: render_conversation_opening(),
  });
  start_conversation_turn({ api_key: well_formed_api_key, conversation_id, intent, user_prompt, documents: [] });
  const turn_result = await registered_conversation_turn(conversation_id)?.result;
  if (turn_result?.kind !== "reply_ready") {
    throw new Error(`The turn did not end with a reply: ${JSON.stringify(turn_result)}`);
  }
  const request = sent_request(request_index);
  const stored_conversation = await read_conversation_by_id(conversation_id);
  return {
    system_text: system_text_of(request),
    tools: request.tools,
    messages: request.messages,
    stored_reply: reply_text_of_transcript(stored_conversation?.turns[0]?.messages ?? []),
  };
}

async function run_conversation_turn_in_every_locale(): Promise<Record<Locale_id, Captured_conversation_turn>> {
  const turns = {} as Record<Locale_id, Captured_conversation_turn>;
  for (const locale_id of all_locale_ids) {
    turns[locale_id] = await run_conversation_turn_in(locale_id, "A question.", "An answer.");
  }
  return turns;
}

async function send_first_meeting_message_in(
  locale_id: Locale_id,
  failure_message: string,
): Promise<{ mount_point: HTMLElement; request: Message_create_params }> {
  write_language(locale_id);
  write_stored_api_key(well_formed_api_key);
  network_stub.answers.message = () => Promise.reject(new Error(failure_message));
  const request_index = network_stub.requests.length;
  const mount_point = new_mount_point();
  render_onboarding_step(mount_point, navigate_stub, "meet_otis");
  await until_settled(() => expect(mount_point.querySelector("textarea")).not.toBeNull());
  const prompt_input = mount_point.querySelector("textarea");
  if (!prompt_input) throw new Error("The meeting shows no prompt box.");
  prompt_input.value = "Hello.";
  prompt_input.dispatchEvent(new Event("input"));
  click_button_labelled(mount_point, catalog_of[locale_id].prompt_box.send);
  await until_settled(() => expect(network_stub.requests).toHaveLength(request_index + 1));
  return { mount_point, request: sent_request(request_index) };
}

function appearance_language_group(mount_point: HTMLElement, text: UI_strings): HTMLElement {
  const heading = Array.from(mount_point.querySelectorAll("h2")).find(
    (candidate) => candidate.textContent === text.appearance.language_heading,
  );
  const group = heading?.nextElementSibling;
  if (!(group instanceof HTMLElement)) throw new Error("The Appearance page shows no language group.");
  return group;
}

function render_appearance_page_in(locale_id: Locale_id): HTMLElement {
  write_language(locale_id);
  const mount_point = new_mount_point();
  render_appearance_page(mount_point, navigate_stub);
  return mount_point;
}

describe("Internationalisation", () => {
  test("The app translates the interface, not the conversation", async () => {
    const user_prompt = "¿Qué es la entropía?";
    const reply_text = "Entropie misst die Unordnung eines Systems.";
    const exchange_by_locale = {} as Record<Locale_id, { sent_messages: Message_param[]; stored_reply: string }>;
    for (const locale_id of all_locale_ids) {
      const turn = await run_conversation_turn_in(locale_id, user_prompt, reply_text);
      exchange_by_locale[locale_id] = { sent_messages: turn.messages, stored_reply: turn.stored_reply };
    }
    const untranslated_exchange = {
      sent_messages: [render_conversation_opening(), { role: "user", content: user_prompt }],
      stored_reply: reply_text,
    };
    expect(exchange_by_locale).toEqual(by_locale(() => untranslated_exchange));
  });

  test("English is the default locale", () => {
    expect(current_UI_strings()).toBe(UI_strings_english);
  });

  test("German and Spanish are the other locales", () => {
    const other_locale_ids = locale_options.map((option) => option.id).filter((id) => id !== default_locale_id);
    expect(other_locale_ids).toEqual(["deutsch", "espanol"]);
  });
});

function world_control_texts(): string[] {
  const blank_screen_control_titles = Array.from(
    create_blank_screen().element.querySelectorAll<HTMLElement>("label"),
    (control) => control.title,
  );
  const panel_host = document.createElement("div");
  const panels = create_world_panels(panel_host, {
    world_id: "internationalisation_probe",
    controls: clouds_in_the_sky_panel_controls({ base_cloud_width: 100, fastest_cloud_drift_pixels_per_second: 100 }),
    initial_settings: {} as Clouds_in_the_sky_settings,
    apply_settings: () => {},
    on_author_mode_change: () => {},
  });
  const panel_texts = Array.from(
    panel_host.querySelectorAll<HTMLElement>(".world-panel__title, .world-panel__label"),
    (element) => element.textContent ?? "",
  );
  panels.dispose();
  return [...blank_screen_control_titles, ...panel_texts];
}

function visual_shelf_names(): string[] {
  const shelf = build_thinking_visual_shelf(() => {});
  return Array.from(
    shelf.querySelectorAll<HTMLElement>(".thinking-visual-shelf__caption, .thinking-visual-shelf__icon"),
    (element) => element.title || element.textContent || "",
  );
}

function person_information_write_call(full_content: string): Tool_use_block {
  return {
    type: "tool_use",
    id: "toolu_internationalisation_test",
    name: person_information_write_tool_name,
    input: { full_content },
  } as Tool_use_block;
}

describe("Two language concerns, kept apart", () => {
  test("The interface language is translated into a fixed set of locales", () => {
    const catalog_owners = locale_options.map((option) => locale_id_of_catalog(UI_strings_for_locale(option.id)));
    expect(catalog_owners).toEqual(["english", "deutsch", "espanol"]);
  });

  test("The interface language is flipped with one selector", () => {
    const mount_point = render_appearance_page_in("english");
    const language_selectors = Array.from(mount_point.querySelectorAll("h2")).filter(
      (heading) => heading.textContent === UI_strings_english.appearance.language_heading,
    ).length;
    click_button_labelled(appearance_language_group(mount_point, UI_strings_english), endonym_of("deutsch"));
    const page_heading_after_the_click = mount_point.querySelector("h1")?.textContent;
    render_config_hub_page(mount_point, navigate_stub);
    expect({
      language_selectors,
      page_heading_after_the_click,
      other_page_heading_afterwards: mount_point.querySelector("h1")?.textContent,
    }).toEqual({
      language_selectors: 1,
      page_heading_after_the_click: UI_strings_deutsch.appearance.page_heading,
      other_page_heading_afterwards: UI_strings_deutsch.config_hub.page_heading,
    });
  });

  test("The controls inside a world are not interface and stay English in every interface language", () => {
    const texts_by_locale = by_locale((locale_id) => {
      write_language(locale_id);
      return world_control_texts();
    });
    expect({ has_controls: texts_by_locale.english.length > 0, texts_by_locale }).toEqual({
      has_controls: true,
      texts_by_locale: by_locale(() => texts_by_locale.english),
    });
  });

  test("The names on the visual shelf are not interface and stay English in every interface language", () => {
    const names_by_locale = by_locale((locale_id) => {
      write_language(locale_id);
      return visual_shelf_names();
    });
    expect({ has_names: names_by_locale.english.length > 0, names_by_locale }).toEqual({
      has_names: true,
      names_by_locale: by_locale(() => names_by_locale.english),
    });
  });

  test("How a person relates to language is neither an interface setting nor a stored field", async () => {
    expectTypeOf<Stored_person_information>().toEqualTypeOf<{
      person_information_id: "person_information";
      content: string;
    }>();
    const note = "Mother tongue: Spanish. Practising German. Keeps the jargon in English.";
    const { dispatch } = compose_tool_bundles(otis_tool_bundles(direct_otis_tool_storage));
    await dispatch(person_information_write_call(note));
    expect({
      person_information: await read_person_information(),
      preference_entries: window.localStorage.length,
    }).toEqual({ person_information: note, preference_entries: 0 });
  });

  test("How a person relates to language is held and revised by Otis", async () => {
    const { tools, dispatch } = compose_tool_bundles(otis_tool_bundles(direct_otis_tool_storage));
    await dispatch(person_information_write_call("Practising Spanish."));
    const after_the_first_write = await read_person_information();
    await dispatch(person_information_write_call("Practising Spanish. Keeps the jargon in English."));
    expect({
      otis_has_the_write_tool: tools.some((tool) => tool.name === person_information_write_tool_name),
      after_the_first_write,
      after_the_revision: await read_person_information(),
    }).toEqual({
      otis_has_the_write_tool: true,
      after_the_first_write: "Practising Spanish.",
      after_the_revision: "Practising Spanish. Keeps the jargon in English.",
    });
  });

  test("The system prompt carries the language hint, one soft line telling Otis which language to reply in", async () => {
    const turns = await run_conversation_turn_in_every_locale();
    const hint_section_by_locale = by_locale((locale_id) => {
      const { hint_lines } = split_language_hint_section(turns[locale_id].system_text);
      return {
        line_count: hint_lines.length,
        names_the_language: hint_lines.every((line) => line.includes(language_hint_for_locale(locale_id))),
      };
    });
    expect(hint_section_by_locale).toEqual(by_locale(() => ({ line_count: 1, names_the_language: true })));
  });

  test("Everything about how to think stays authored in English", async () => {
    const authored_prose = assemble_otis_system_prompt(build_prose_layers(learn_about_intent()), null);
    const turns = await run_conversation_turn_in_every_locale();
    const instructions_by_locale = by_locale((locale_id) => ({
      prose: split_language_hint_section(turns[locale_id].system_text).prose,
      tools: turns[locale_id].tools,
    }));
    expect(instructions_by_locale).toEqual(by_locale(() => ({ prose: authored_prose, tools: turns.english.tools })));
  });
});

const every_reply_failure: Reply_failure[] = [
  { status: "reply_truncated", output_tokens: 16000 },
  { status: "reply_empty", content_block_types: ["thinking"] },
  { status: "refused" },
  { status: "context_exhausted" },
  { status: "tool_rounds_exhausted", round_limit: 10 },
  { status: "request_unreachable", message: "The network is down." },
  { status: "access_rejected", http_status: 403, message: "Forbidden." },
  { status: "provider_transient", http_status: 529, message: "Overloaded." },
  { status: "request_invalid", http_status: 400, message: "Malformed." },
];

async function run_failing_connection_test_in(locale_id: Locale_id): Promise<string> {
  const text = catalog_of[locale_id];
  write_language(locale_id);
  network_stub.answers.listing = () => ({
    [Symbol.asyncIterator]: () => ({ next: () => Promise.reject(new Error("offline")) }),
  });
  const mount_point = new_mount_point();
  render_technical_config_page(mount_point, navigate_stub);
  await until_settled(() => expect(mount_point.querySelector("textarea")).not.toBeNull());
  const api_key_input = mount_point.querySelector("textarea");
  if (!api_key_input) throw new Error("The page shows no API key field.");
  api_key_input.value = well_formed_api_key;
  api_key_input.dispatchEvent(new Event("input"));
  const test_button = Array.from(mount_point.querySelectorAll("button")).find(
    (candidate) => candidate.textContent === text.technical_config.test,
  );
  if (!test_button) throw new Error("The page shows no Test button.");
  test_button.click();
  const outcome_line = test_button.nextElementSibling;
  await until_settled(() => {
    expect(outcome_line?.textContent).not.toBe("");
    expect(outcome_line?.textContent).not.toBe(text.technical_config.testing_connection);
  });
  return outcome_line?.textContent ?? "";
}

describe("Instructions stay English", () => {
  test("The persona prose is English in every interface language", async () => {
    const persona_prose = otis_character_layer.trim();
    const turns = await run_conversation_turn_in_every_locale();
    expect({
      persona_prose_is_authored: persona_prose !== "",
      in_the_system_prompt: by_locale((locale_id) => turns[locale_id].system_text.includes(persona_prose)),
    }).toEqual({ persona_prose_is_authored: true, in_the_system_prompt: by_locale(() => true) });
  });

  test("The system instructions are English in every interface language", async () => {
    const instruction_layers = [
      otis_chat_legend_layer,
      learn_about_intent().intent_layer,
      otis_notebook_stance_layer,
    ].map((layer) => layer.trim());
    const turns = await run_conversation_turn_in_every_locale();
    expect({
      instruction_layers_are_authored: instruction_layers.every((layer) => layer !== ""),
      in_the_system_prompt: by_locale((locale_id) =>
        instruction_layers.every((layer) => turns[locale_id].system_text.includes(layer)),
      ),
    }).toEqual({ instruction_layers_are_authored: true, in_the_system_prompt: by_locale(() => true) });
  });

  test("The meeting's opening words are interface copy per locale, not persona prose", async () => {
    const opening_by_locale = {} as Record<Locale_id, { messages: Message_param[]; in_the_system_prompt: boolean }>;
    for (const locale_id of all_locale_ids) {
      const { request } = await send_first_meeting_message_in(locale_id, "The network is down.");
      const messages = request.messages.slice(0, 2);
      opening_by_locale[locale_id] = {
        messages,
        in_the_system_prompt: messages.some(
          (message) => typeof message.content === "string" && system_text_of(request).includes(message.content),
        ),
      };
    }
    expect(opening_by_locale).toEqual(
      by_locale((locale_id) => ({
        messages: [
          { role: "user", content: catalog_of[locale_id].onboarding.meet_otis.sit_down_message },
          {
            role: "assistant",
            content: catalog_of[locale_id].onboarding.meet_otis.otis_opening_paragraphs.join("\n\n"),
          },
        ],
        in_the_system_prompt: false,
      })),
    );
  });

  test("The chat notices for a failed turn (`otis/system_notices.md`) are English in every interface language", () => {
    const notices_by_locale = by_locale((locale_id) => {
      write_language(locale_id);
      return every_reply_failure.map((failure) => chat_notice_for(failure));
    });
    expect({
      notices_are_present: notices_by_locale.english.every((notice) => notice !== ""),
      notices_by_locale,
    }).toEqual({ notices_are_present: true, notices_by_locale: by_locale(() => notices_by_locale.english) });
  });

  test("The storage failure notice is English in every interface language", () => {
    const notices_by_locale = by_locale((locale_id) => {
      write_language(locale_id);
      const mount_point = new_mount_point();
      render_storage_failure_notice(mount_point, "A stored value could not be parsed.", "boot");
      return mount_point.textContent;
    });
    expect({
      notice_is_present: notices_by_locale.english !== "",
      notices_by_locale,
    }).toEqual({ notice_is_present: true, notices_by_locale: by_locale(() => notices_by_locale.english) });
  });

  test("The database upgrade notice is English in every interface language", () => {
    const notices_by_locale = by_locale((locale_id) => {
      write_language(locale_id);
      return [
        { stored_version: 2, opened_version: 1 },
        { stored_version: 1, opened_version: 2 },
      ].map((versions) => {
        const mount_point = new_mount_point();
        render_database_upgrade_notice(mount_point, versions);
        return mount_point.textContent;
      });
    });
    expect({
      notices_are_present: notices_by_locale.english.every((notice) => notice !== ""),
      notices_by_locale,
    }).toEqual({ notices_are_present: true, notices_by_locale: by_locale(() => notices_by_locale.english) });
  });

  test("The details of a failed connection test are English in every interface language", async () => {
    const failed_test = interpret_connection_failure({ http_status: null, detail: "offline" });
    if (failed_test.status !== "request_failed") throw new Error("The probe failure was not a failed request.");
    const outcome_lines = {} as Record<Locale_id, string>;
    for (const locale_id of all_locale_ids) {
      outcome_lines[locale_id] = await run_failing_connection_test_in(locale_id);
    }
    expect(outcome_lines).toEqual(
      by_locale((locale_id) => catalog_of[locale_id].technical_config.connection_failed(failed_test.detail)),
    );
  });

  test("The details of a failed meeting turn are English in every interface language", async () => {
    const failure_detail = describe_reply_failure({ status: "request_unreachable", message: "The network is down." });
    const status_lines = {} as Record<Locale_id, string | null | undefined>;
    for (const locale_id of all_locale_ids) {
      const { mount_point } = await send_first_meeting_message_in(locale_id, "The network is down.");
      await until_settled(() =>
        expect(mount_point.querySelector(":scope > p")?.textContent).toContain(
          catalog_of[locale_id].conversation.thinking_interrupted,
        ),
      );
      status_lines[locale_id] = mount_point.querySelector(":scope > p")?.textContent;
    }
    expect(status_lines).toEqual(
      by_locale((locale_id) => `${catalog_of[locale_id].conversation.thinking_interrupted} ${failure_detail}`),
    );
  });
});

async function type_check_diagnostic_codes(source: string): Promise<number[]> {
  const { default: typescript } = await import("typescript");
  // The compiler addresses every file with forward slashes, so the probe is registered under that spelling.
  const probe_file_name = resolve(repository_root, "src", "localisation", "catalog_probe.ts").replaceAll("\\", "/");
  const options = {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    types: [],
    lib: ["lib.es2022.d.ts"],
    target: typescript.ScriptTarget.ES2022,
    module: typescript.ModuleKind.ESNext,
    moduleResolution: typescript.ModuleResolutionKind.Bundler,
  };
  const host = typescript.createCompilerHost(options);
  const read_source_file = host.getSourceFile.bind(host);
  host.getSourceFile = (file_name, language_version_or_options, on_error, should_create_new_source_file) =>
    file_name === probe_file_name
      ? typescript.createSourceFile(file_name, source, language_version_or_options)
      : read_source_file(file_name, language_version_or_options, on_error, should_create_new_source_file);
  const program = typescript.createProgram([probe_file_name], options, host);
  return typescript.getPreEmitDiagnostics(program).map((diagnostic) => diagnostic.code);
}

const catalog_module_loaders: Record<Locale_id, () => Promise<UI_strings>> = {
  english: async () => (await import("@src/localisation/UI_strings_english")).UI_strings_english,
  deutsch: async () => (await import("@src/localisation/UI_strings_deutsch")).UI_strings_deutsch,
  espanol: async () => (await import("@src/localisation/UI_strings_espanol")).UI_strings_espanol,
};

async function date_format_locales_created_by_catalog(locale_id: Locale_id): Promise<unknown[]> {
  const created_with: unknown[] = [];
  const original_date_time_format = Intl.DateTimeFormat;
  class Recording_date_time_format extends original_date_time_format {
    constructor(locales?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) {
      super(locales, options);
      created_with.push(locales);
    }
  }
  Object.defineProperty(Intl, "DateTimeFormat", {
    value: Recording_date_time_format,
    configurable: true,
    writable: true,
  });
  try {
    vi.resetModules();
    const text = await catalog_module_loaders[locale_id]();
    const sample_date = new Date(2026, 0, 31, 15, 45);
    text.home.shelf_date(sample_date);
    text.backup_restore.confirm_overwrite(sample_date);
  } finally {
    Object.defineProperty(Intl, "DateTimeFormat", {
      value: original_date_time_format,
      configurable: true,
      writable: true,
    });
  }
  return created_with;
}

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
  });
  const sort_flow = run_sort_conversation_flow(conversation_id);
  await until_settled(() => expect(network_stub.requests).toHaveLength(request_index + 1));
  click_button_labelled(document.body, catalog_of[locale_id].sort_dialog.cancel);
  await sort_flow;
  return sent_request(request_index);
}

async function taxonomy_proposal_carries_hint_and_asks_for(field: string): Promise<Record<Locale_id, unknown>> {
  const requests = {} as Record<Locale_id, Message_create_params>;
  for (const locale_id of all_locale_ids) {
    requests[locale_id] = await capture_taxonomy_proposal_request_in(locale_id);
  }
  return by_locale((locale_id) => {
    const request = requests[locale_id];
    const content = request.messages[0]?.content;
    const schema = (request.output_config?.format as { schema?: { properties?: Record<string, unknown> } } | undefined)
      ?.schema;
    return {
      instruction_resolves_the_hint:
        typeof content === "string" && content.startsWith(resolved_taxonomy_instruction(locale_id)),
      proposal_asks_for_the_field: Object.keys(schema?.properties ?? {}).includes(field),
    };
  });
}

describe("The seam", () => {
  test("`Locale_id` is `\"english\" | \"deutsch\" | \"espanol\"`", () => {
    expectTypeOf<Locale_id>().toEqualTypeOf<"english" | "deutsch" | "espanol">();
    expect(locale_options.map((option) => option.id)).toEqual(["english", "deutsch", "espanol"]);
  });

  test("`Locale_id` has `english` as the default", () => {
    expect(default_locale_id).toBe("english");
  });

  test("`resolve_locale_id(stored_language)` answers the id that matches the stored value exactly, or nothing", () => {
    const stored_languages = ["english", "deutsch", "espanol", "English", "deutsch ", "de", "Español", "spanish", ""];
    expect(stored_languages.map((stored_language) => resolve_locale_id(stored_language))).toEqual([
      "english",
      "deutsch",
      "espanol",
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  test("When `resolve_locale_id(stored_language)` answers nothing, the language preference reads as the default", () => {
    write_language("klingon");
    expect({ resolved: resolve_locale_id("klingon"), preference: read_language() }).toEqual({
      resolved: undefined,
      preference: "english",
    });
  });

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

  test("The endonym carries the diacritics: `espanol` is shown as `Español`", () => {
    expect(endonym_of("espanol")).toBe("Español");
  });

  test("`locale_options` lists the endonyms for the onboarding language step", () => {
    const mount_point = new_mount_point();
    render_onboarding_step(mount_point, navigate_stub, "language");
    expect(button_labels(mount_point)).toEqual(locale_options.map((option) => option.endonym));
  });

  test("`locale_options` lists the endonyms for the Appearance page", () => {
    const mount_point = render_appearance_page_in("english");
    expect(button_labels(appearance_language_group(mount_point, UI_strings_english))).toEqual(
      locale_options.map((option) => option.endonym),
    );
  });

  test("`UI_strings` is the contract, one interface that every catalog satisfies", () => {
    expectTypeOf(UI_strings_english).toExtend<UI_strings>();
    expectTypeOf(UI_strings_deutsch).toExtend<UI_strings>();
    expectTypeOf(UI_strings_espanol).toExtend<UI_strings>();
    expect(by_locale((locale_id) => shape_of(catalog_of[locale_id]))).toEqual(
      by_locale(() => shape_of(UI_strings_english)),
    );
  });

  test("A catalog that omits a key fails the build", async () => {
    const probe_source = [
      'import type { UI_strings } from "./UI_strings_contract";',
      'import { UI_strings_english } from "./UI_strings_english";',
      "export const catalog_without_a_key: UI_strings = { ...UI_strings_english, preload: {} };",
    ].join("\n");
    const property_missing_code = 2741;
    expect(await type_check_diagnostic_codes(probe_source)).toEqual([property_missing_code]);
  });

  test("A string that needs a value is a typed function on the contract", () => {
    expectTypeOf<UI_strings["home"]["shelf_date"]>().toEqualTypeOf<(created_at: Date) => string>();
    const placeholder_syntax = /\{[^}]*\}|%[sd]/;
    expect({
      shelf_date_types: all_locale_ids.map((locale_id) => typeof catalog_of[locale_id].home.shelf_date),
      strings_with_placeholder_syntax: all_locale_ids.flatMap((locale_id) =>
        every_string_of(catalog_of[locale_id]).filter((text) => placeholder_syntax.test(text)),
      ),
    }).toEqual({ shelf_date_types: ["function", "function", "function"], strings_with_placeholder_syntax: [] });
  });

  test("Each catalog owns the `Intl.DateTimeFormat` instances for the dates it renders", async () => {
    const locales_by_catalog = {} as Record<Locale_id, unknown[]>;
    for (const locale_id of all_locale_ids) {
      locales_by_catalog[locale_id] = [...new Set(await date_format_locales_created_by_catalog(locale_id))];
    }
    expect(locales_by_catalog).toEqual(by_locale((locale_id) => [language_tag_for_locale(locale_id)]));
  });

  test("`current_UI_strings()` reads the language preference and returns the matching catalog", () => {
    const returned_catalogs = locale_options.map((option) => {
      write_language(option.id);
      return locale_id_of_catalog(current_UI_strings());
    });
    expect(returned_catalogs).toEqual(["english", "deutsch", "espanol"]);
  });

  test("Pages read their strings from the catalog that `current_UI_strings()` returns, with full autocomplete", () => {
    expectTypeOf(current_UI_strings).returns.toEqualTypeOf<UI_strings>();
    const rendered = by_locale((locale_id) => {
      write_language(locale_id);
      const mount_point = new_mount_point();
      render_config_hub_page(mount_point, navigate_stub);
      const config_hub_heading = mount_point.querySelector("h1")?.textContent;
      render_preload_page(mount_point);
      return { config_hub_heading, preload_message: mount_point.textContent };
    });
    expect(rendered).toEqual(
      by_locale((locale_id) => ({
        config_hub_heading: catalog_of[locale_id].config_hub.page_heading,
        preload_message: catalog_of[locale_id].preload.message,
      })),
    );
  });

  test("`language_hint_for_locale` derives the language hint `English` from the locale `english`", () => {
    expect(language_hint_for_locale("english")).toBe("English");
  });

  test("`language_hint_for_locale` derives the language hint `German` from the locale `deutsch`", () => {
    expect(language_hint_for_locale("deutsch")).toBe("German");
  });

  test("`language_hint_for_locale` derives the language hint `Spanish (Spain)` from the locale `espanol`", () => {
    expect(language_hint_for_locale("espanol")).toBe("Spanish (Spain)");
  });

  test("The Spanish language hint names the region, so Otis writes peninsular Spanish", () => {
    expect(language_hint_for_locale("espanol")).toContain("(Spain)");
  });

  test("The taxonomy proposal reads the same language hint as a firm target for the shelf's title", async () => {
    expect(await taxonomy_proposal_carries_hint_and_asks_for("title")).toEqual(
      by_locale(() => ({ instruction_resolves_the_hint: true, proposal_asks_for_the_field: true })),
    );
  });

  test("The taxonomy proposal reads the same language hint as a firm target for the shelf's summary", async () => {
    expect(await taxonomy_proposal_carries_hint_and_asks_for("summary")).toEqual(
      by_locale(() => ({ instruction_resolves_the_hint: true, proposal_asks_for_the_field: true })),
    );
  });

  test("The taxonomy proposal reads the same language hint as a firm target for the shelf's new category names", async () => {
    expect(await taxonomy_proposal_carries_hint_and_asks_for("category")).toEqual(
      by_locale(() => ({ instruction_resolves_the_hint: true, proposal_asks_for_the_field: true })),
    );
  });

  test("`language_tag_for_locale` maps the locale `english` to its BCP 47 primary tag `en`", () => {
    expect(language_tag_for_locale("english")).toBe("en");
  });

  test("`language_tag_for_locale` maps the locale `deutsch` to its BCP 47 primary tag `de`", () => {
    expect(language_tag_for_locale("deutsch")).toBe("de");
  });

  test("`language_tag_for_locale` maps the locale `espanol` to its BCP 47 primary tag `es`", () => {
    expect(language_tag_for_locale("espanol")).toBe("es");
  });

  test("`apply_document_language` writes the BCP 47 primary tag to the document root", () => {
    const tags = all_locale_ids.map((locale_id) => {
      write_language(locale_id);
      apply_document_language();
      return document.documentElement.lang;
    });
    expect(tags).toEqual(["en", "de", "es"]);
  });

  test("`locale_id_for_document_language` reads the BCP 47 primary tag back from the document root", () => {
    const document_languages = ["en", "de", "es", "en-US", "de-DE", "es-ES"];
    const locale_ids = document_languages.map((document_language) => {
      document.documentElement.lang = document_language;
      return locale_id_for_document_language();
    });
    expect(locale_ids).toEqual(["english", "deutsch", "espanol", "english", "deutsch", "espanol"]);
  });

  test("`locale_id_for_document_language` lets the log export overlay open in the interface language without reading storage", async () => {
    write_language("deutsch");
    apply_document_language();
    const storage_reads = vi.spyOn(Storage.prototype, "getItem");
    await open_log_export_overlay();
    const overlay_heading = document.querySelector(".log-export-overlay h1")?.textContent;
    click_button_labelled(document.body, UI_strings_deutsch.log_export.close);
    expect({ overlay_heading, storage_reads: storage_reads.mock.calls.length }).toEqual({
      overlay_heading: UI_strings_deutsch.log_export.page_heading,
      storage_reads: 0,
    });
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

  test("Adding a locale touches the `Locale_id` union", () => {
    const touched_by_locale = by_locale((locale_id) => ({
      offered_in_the_locale_options: locale_options.some((option) => option.id === locale_id),
      has_a_language_hint: language_hint_for_locale(locale_id).length > 0,
      has_a_language_tag: language_tag_for_locale(locale_id).length > 0,
      catalog_is_registered: UI_strings_for_locale(locale_id) === catalog_of[locale_id],
    }));
    expect(touched_by_locale).toEqual(
      by_locale(() => ({
        offered_in_the_locale_options: true,
        has_a_language_hint: true,
        has_a_language_tag: true,
        catalog_is_registered: true,
      })),
    );
  });

  test("The options list (`locale_options`) is checked by nothing, so a locale missing from it is not offered", async () => {
    vi.resetModules();
    vi.doMock("@src/localisation/locale", async (import_original) => {
      const original = await import_original<typeof import("@src/localisation/locale")>();
      return { ...original, locale_options: original.locale_options.filter((option) => option.id !== "espanol") };
    });
    try {
      const { render_language_step } = await import("@src/pages/onboarding/language_step");
      const mount_point = new_mount_point();
      render_language_step(mount_point, navigate_stub);
      expect({
        offered: button_labels(mount_point),
        catalog_still_registered: UI_strings_for_locale("espanol") === UI_strings_espanol,
      }).toEqual({ offered: [endonym_of("english"), endonym_of("deutsch")], catalog_still_registered: true });
    } finally {
      vi.doUnmock("@src/localisation/locale");
      vi.resetModules();
    }
  });
});

const every_route: Route[] = [
  { name: "technical_config" },
  { name: "preload" },
  { name: "onboarding", step: "language" },
  { name: "home" },
  { name: "config_hub" },
  { name: "appearance" },
  { name: "reread_intro" },
  { name: "backup_restore" },
  { name: "conversation_start" },
  { name: "conversation" },
];

const stubbed_page_exports: [module_path: string, export_name: string, route_name: Route["name"]][] = [
  ["@src/pages/technical_config_page", "render_technical_config_page", "technical_config"],
  ["@src/pages/preload_page", "render_preload_page", "preload"],
  ["@src/pages/onboarding/onboarding", "render_onboarding_step", "onboarding"],
  ["@src/pages/home_page", "render_home_page", "home"],
  ["@src/pages/config_hub_page", "render_config_hub_page", "config_hub"],
  ["@src/pages/appearance_page", "render_appearance_page", "appearance"],
  ["@src/pages/reread_intro_page", "render_reread_intro_page", "reread_intro"],
  ["@src/pages/backup_restore_page", "render_backup_restore_page", "backup_restore"],
  ["@src/pages/conversation_start_page", "render_conversation_start_page", "conversation_start"],
  ["@src/pages/conversation_page", "render_conversation_page", "conversation"],
];

async function navigate_through_stubbed_pages(
  use_navigate: (navigate: Navigate, rendered_pages: string[]) => void,
): Promise<void> {
  vi.resetModules();
  const rendered_pages: string[] = [];
  for (const [module_path, export_name, route_name] of stubbed_page_exports) {
    vi.doMock(module_path, () => ({
      [export_name]: () => {
        rendered_pages.push(route_name);
      },
    }));
  }
  try {
    const router = await import("@src/app_router");
    use_navigate(router.create_navigate(new_mount_point()), rendered_pages);
  } finally {
    for (const [module_path] of stubbed_page_exports) vi.doUnmock(module_path);
    vi.resetModules();
  }
}

function first_font_family(css_font_family: string): string | undefined {
  return /^"([^"]+)"/.exec(css_font_family)?.[1];
}

describe("Reactivity", () => {
  test("On navigation, the router re-runs each page's render", async () => {
    let rendered_pages: string[] = [];
    await navigate_through_stubbed_pages((navigate, pages) => {
      for (const route of every_route) {
        navigate(route);
        navigate(route);
      }
      rendered_pages = pages;
    });
    expect(rendered_pages).toEqual(every_route.flatMap((route) => [route.name, route.name]));
  });

  test("On navigation, the router re-applies the theme", async () => {
    const themes: (string | undefined)[] = [];
    await navigate_through_stubbed_pages((navigate) => {
      for (const theme_id of ["dark", "pastel_rose"]) {
        write_theme(theme_id);
        navigate({ name: "home" });
        themes.push(document.documentElement.dataset.theme);
      }
    });
    expect(themes).toEqual(["dark", "pastel_rose"]);
  });

  test("On navigation, the router re-applies the font", async () => {
    const reading_fonts: (string | undefined)[] = [];
    await navigate_through_stubbed_pages((navigate) => {
      for (const reading_font_id of ["dejavu_serif", "atkinson"]) {
        write_reading_font(reading_font_id);
        navigate({ name: "home" });
        reading_fonts.push(first_font_family(document.documentElement.style.getPropertyValue("--font-body")));
      }
    });
    expect(reading_fonts).toEqual(["DejaVu Serif", "Atkinson Hyperlegible"]);
  });

  test("On navigation, the router re-applies the document language", async () => {
    const document_languages: string[] = [];
    await navigate_through_stubbed_pages((navigate) => {
      for (const locale_id of ["deutsch", "espanol"] as const) {
        write_language(locale_id);
        navigate({ name: "home" });
        document_languages.push(document.documentElement.lang);
      }
    });
    expect(document_languages).toEqual(["de", "es"]);
  });

  test("A language change shows on the next render", () => {
    const mount_point = new_mount_point();
    const heading = (): string | null | undefined => mount_point.querySelector("h1")?.textContent;
    write_language("english");
    render_config_hub_page(mount_point, navigate_stub);
    const heading_before_the_change = heading();
    write_language("deutsch");
    const heading_before_the_next_render = heading();
    render_config_hub_page(mount_point, navigate_stub);
    expect([heading_before_the_change, heading_before_the_next_render, heading()]).toEqual([
      UI_strings_english.config_hub.page_heading,
      UI_strings_english.config_hub.page_heading,
      UI_strings_deutsch.config_hub.page_heading,
    ]);
  });

  test("The language control on the Appearance page applies the document language", () => {
    const mount_point = render_appearance_page_in("english");
    document.documentElement.lang = "en-US";
    click_button_labelled(appearance_language_group(mount_point, UI_strings_english), endonym_of("deutsch"));
    expect(document.documentElement.lang).toBe("de");
  });

  test("The language control on the Appearance page re-renders itself for instant feedback", () => {
    const mount_point = render_appearance_page_in("english");
    click_button_labelled(appearance_language_group(mount_point, UI_strings_english), endonym_of("espanol"));
    expect(mount_point.querySelector("h1")?.textContent).toBe(UI_strings_espanol.appearance.page_heading);
  });

  test("`index.html` carries a static English `lang` as the pre-render default", () => {
    const index_html = readFileSync(resolve(repository_root, "index.html"), "utf8");
    const static_language = new DOMParser().parseFromString(index_html, "text/html").documentElement.lang;
    expect(static_language.split("-")[0]).toBe(language_tag_for_locale("english"));
  });
});

describe("Locale-first onboarding", () => {
  test("Language is the first onboarding step", () => {
    write_stored_api_key(well_formed_api_key);
    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "language" });
  });

  test("Every screen after the onboarding language step is localised", async () => {
    const later_steps = ["appearance", "visual_representation", "welcome", "meet_otis"] as const;
    const headings_by_locale = {} as Partial<Record<Locale_id, (string | null | undefined)[]>>;
    for (const locale_id of ["deutsch", "espanol"] as const) {
      write_language(locale_id);
      const headings: (string | null | undefined)[] = [];
      for (const step of later_steps) {
        const mount_point = new_mount_point();
        render_onboarding_step(mount_point, navigate_stub, step);
        await until_settled(() => expect(mount_point.querySelector("h1")).not.toBeNull());
        headings.push(mount_point.querySelector("h1")?.textContent);
      }
      headings_by_locale[locale_id] = headings;
    }
    expect(headings_by_locale).toEqual({
      deutsch: later_steps.map((step) => UI_strings_deutsch.onboarding[step].page_heading),
      espanol: later_steps.map((step) => UI_strings_espanol.onboarding[step].page_heading),
    });
  });

  test("Choosing a language stores it as the preference `otis_dio_language`", () => {
    const mount_point = new_mount_point();
    render_onboarding_step(mount_point, navigate_stub, "language");
    click_button_labelled(mount_point, endonym_of("deutsch"));
    expect(window.localStorage.getItem("otis_dio_language")).toBe("deutsch");
  });

  test("After a language is chosen, the next screen shows in that language", () => {
    const headings = (["deutsch", "espanol"] as const).map((locale_id) => {
      const mount_point = new_mount_point();
      const navigate = create_navigate(mount_point);
      navigate({ name: "onboarding", step: "language" });
      click_button_labelled(mount_point, endonym_of(locale_id));
      return mount_point.querySelector("h1")?.textContent;
    });
    expect(headings).toEqual([
      UI_strings_deutsch.onboarding.appearance.page_heading,
      UI_strings_espanol.onboarding.appearance.page_heading,
    ]);
  });
});

function strings_missing(pattern: RegExp, strings: string[]): string[] {
  return strings.filter((text) => !pattern.test(text));
}

function words_found(words: string[], strings: string[], match: "word_start" | "whole_word" = "word_start"): string[] {
  return words.filter((word) => {
    const pattern = new RegExp(`(?<!\\p{L})${word}${match === "whole_word" ? "(?!\\p{L})" : ""}`, "iu");
    return strings.some((text) => pattern.test(text));
  });
}

type Conversation_history_surfaces = Record<"shelf" | "dialog" | "statements", string[]>;

function conversation_history_surfaces(text: UI_strings): Conversation_history_surfaces {
  const sample_title = "Sample title";
  const sample_category = "Sample category";
  return {
    shelf: [
      ...leaf_strings(text.home),
      text.home.shelf_date(new Date(2026, 0, 31, 15, 45)),
      text.home.confirm_delete_conversation(sample_title),
    ],
    dialog: [...leaf_strings(text.sort_dialog), text.conversation.sort_conversation],
    statements: [
      text.conversation_history.sorted_into(sample_title, sample_category),
      text.conversation_history.sorted_into_new_category(sample_title, sample_category),
      text.conversation_history.moved_into(1, sample_category),
      text.conversation_history.moved_into(2, sample_category),
      text.conversation_history.moved_into_new_category(1, sample_category),
      text.conversation_history.moved_into_new_category(2, sample_category),
      text.conversation_history.renamed_category(sample_category, "Other category"),
    ],
  };
}

function vocabulary_missing_by_surface(
  required_vocabulary: Conversation_history_surfaces,
  surfaces: Conversation_history_surfaces,
): Conversation_history_surfaces {
  const missing = (surface: keyof Conversation_history_surfaces): string[] =>
    required_vocabulary[surface].filter((word) => words_found([word], surfaces[surface]).length === 0);
  return { shelf: missing("shelf"), dialog: missing("dialog"), statements: missing("statements") };
}

describe("Locale notes", () => {
  const german = UI_strings_deutsch;
  const spanish = UI_strings_espanol;
  const german_strings = every_string_of(german);
  const spanish_strings = every_string_of(spanish);
  const german_surfaces = conversation_history_surfaces(german);
  const spanish_surfaces = conversation_history_surfaces(spanish);
  const no_missing_vocabulary: Conversation_history_surfaces = { shelf: [], dialog: [], statements: [] };

  test('The German catalog uses the internationally common technical term "Backup", not a German coinage', () => {
    expect({
      term_used: german.backup_restore.backup_heading.includes("Backup"),
      coinages: german_strings.filter((text) => /Sicherung/i.test(text)),
    }).toEqual({ term_used: true, coinages: [] });
  });

  test('The German catalog uses the internationally common technical term "API-Key", not a German coinage', () => {
    expect({
      term_used: german.technical_config.api_key_heading.includes("API-Key"),
      coinages: german_strings.filter((text) => /Schlüssel/i.test(text)),
    }).toEqual({ term_used: true, coinages: [] });
  });

  test('The German catalog uses the internationally common technical term "Diagnose-Log", not a German coinage', () => {
    expect({
      term_used: german.config_hub.diagnostics_log.includes("Diagnose-Log"),
      coinages: german_strings.filter((text) => /Protokoll/i.test(text)),
    }).toEqual({ term_used: true, coinages: [] });
  });

  test('The German catalog uses the internationally common technical term "Sans-serif", not a German coinage', () => {
    expect({
      term_used: german.appearance.font_category_labels.sans.includes("Sans-serif"),
      coinages: german_strings.filter((text) => /serifenlos|Grotesk/i.test(text)),
    }).toEqual({ term_used: true, coinages: [] });
  });

  test('In the German catalog, compounds follow German spelling: "API-Key"', () => {
    const spellings = new Set(german_strings.flatMap((text) => text.match(/API[ -]?Key/gi) ?? []));
    expect([...spellings]).toEqual(["API-Key"]);
  });

  test('In the German catalog, compounds follow German spelling: "Backup-Datei"', () => {
    const spellings = new Set(german_strings.flatMap((text) => text.match(/Backup[ -]?(?:Datei|file)/gi) ?? []));
    expect([...spellings]).toEqual(["Backup-Datei"]);
  });

  test('As an exception, the German catalog uses "wiederherstellen" for restore', () => {
    expect({
      restore_from_file_uses_the_german_verb: german.backup_restore.restore_from_file.includes("wiederherstellen"),
      english_restore: german_strings.filter((text) => /\brestor\w*/i.test(text)),
    }).toEqual({ restore_from_file_uses_the_german_verb: true, english_restore: [] });
  });

  test('As an exception, the German catalog uses "Wiederherstellung" for restore', () => {
    expect({
      restore_heading_uses_the_german_noun: german.backup_restore.restore_heading.includes("Wiederherstellung"),
      english_restore: german_strings.filter((text) => /\brestor\w*/i.test(text)),
    }).toEqual({ restore_heading_uses_the_german_noun: true, english_restore: [] });
  });

  test('As an exception, the German catalog uses "Farbschema" for the theme', () => {
    expect({
      theme_heading_uses_the_german_word: german.appearance.theme_heading.includes("Farbschema"),
      english_theme: german_strings.filter((text) => /\bTheme\b/i.test(text)),
    }).toEqual({ theme_heading_uses_the_german_word: true, english_theme: [] });
  });

  test('As an exception, the German catalog uses "Startseite" for Home', () => {
    expect({
      home_uses_the_german_word: german.common.home.includes("Startseite"),
      english_home: german_strings.filter((text) => /\bHome\b/i.test(text)),
    }).toEqual({ home_uses_the_german_word: true, english_home: [] });
  });

  test('In the German vocabulary of the conversation history, a conversation is a "Konversation"', () => {
    const naming_a_conversation = [
      german.home.delete_conversation,
      german.conversation.sort_conversation,
      german.sort_dialog.heading,
      german.conversation_history.moved_into(1, "Sample category"),
      german.conversation_history.moved_into(2, "Sample category"),
    ];
    expect(strings_missing(/Konversation/, naming_a_conversation)).toEqual([]);
  });

  test('In the German vocabulary of the conversation history, an intent is an "Intention"', () => {
    expect(strings_missing(/Intention/, [german.conversation.intent_not_recognised])).toEqual([]);
  });

  test('In the German vocabulary of the conversation history, a title is a "Titel"', () => {
    expect(strings_missing(/Titel/, [german.sort_dialog.title_label, german.sort_dialog.title_required])).toEqual([]);
  });

  test('In the German vocabulary of the conversation history, a category is a "Kategorie"', () => {
    const naming_a_category = [
      german.sort_dialog.category_label,
      german.sort_dialog.new_category_option,
      german.sort_dialog.category_required,
      german.conversation_history.sorted_into_new_category("Sample title", "Sample category"),
      german.conversation_history.renamed_category("Sample category", "Other category"),
    ];
    expect(strings_missing(/Kategorie/, naming_a_category)).toEqual([]);
  });

  test('In the German vocabulary of the conversation history, the taxonomizing action is "einsortieren"', () => {
    const naming_the_action = [
      german.conversation.sort_conversation,
      german.sort_dialog.heading,
      german.sort_dialog.sort,
      german.conversation_history.sorted_into("Sample title", "Sample category"),
    ];
    expect(strings_missing(/einsortier/, naming_the_action)).toEqual([]);
  });

  test("The German vocabulary of the conversation history uses the same words in the shelf, the dialog, and the statement sentences", () => {
    const synonyms = [
      "Gespräch",
      "Unterhaltung",
      "Chat",
      "Absicht",
      "Überschrift",
      "Rubrik",
      "Ordner",
      "Gruppe",
      "ablegen",
      "zuordnen",
      "kategorisieren",
      "klassifizieren",
    ];
    expect({
      vocabulary_missing: vocabulary_missing_by_surface(
        {
          shelf: ["Konversation"],
          dialog: ["Konversation", "Titel", "Kategorie", "einsortier"],
          statements: ["Konversation", "Kategorie", "einsortier"],
        },
        german_surfaces,
      ),
      synonyms_used: words_found(synonyms, Object.values(german_surfaces).flat()),
    }).toEqual({ vocabulary_missing: no_missing_vocabulary, synonyms_used: [] });
  });

  test("The Spanish catalog is written in peninsular Spanish", () => {
    const latin_american_markers = ["ustedes", "computadora", "celular", "ahorita", "platicar", "carro"];
    expect({
      latin_american_forms: words_found(latin_american_markers, spanish_strings, "whole_word"),
      uses_the_present_perfect_for_recent_events: spanish_strings.some((text) =>
        /\b(?:ha|han|hemos)\s+\p{L}+(?:ado|ido)\b/u.test(text),
      ),
    }).toEqual({ latin_american_forms: [], uses_the_present_perfect_for_recent_events: true });
  });

  test('The Spanish catalog uses the informal "tú"', () => {
    expect({
      formal_address: spanish_strings.filter((text) => /\busted(es)?\b/i.test(text)),
      informal_address_present: spanish_strings.some((text) => /\b(tú|tu|tus|ti)\b/i.test(text)),
    }).toEqual({ formal_address: [], informal_address_present: true });
  });

  test('The German catalog uses the informal "du"', () => {
    expect({
      formal_address: german_strings.filter((text) => /\b(Sie|Ihnen|Ihr|Ihre|Ihren|Ihrem|Ihrer)\b/.test(text)),
      informal_address_present: german_strings.some((text) => /\b(du|dein\w*|dir|dich)\b/i.test(text)),
    }).toEqual({ formal_address: [], informal_address_present: true });
  });

  test('In the Spanish vocabulary of the conversation history, a conversation is a "conversación"', () => {
    const naming_a_conversation = [
      spanish.home.delete_conversation,
      spanish.conversation.sort_conversation,
      spanish.sort_dialog.heading,
      spanish.conversation_history.moved_into(1, "Sample category"),
      spanish.conversation_history.moved_into(2, "Sample category"),
    ];
    expect(strings_missing(/conversaci[oó]n(es)?/i, naming_a_conversation)).toEqual([]);
  });

  test('In the Spanish vocabulary of the conversation history, a category is a "categoría"', () => {
    const naming_a_category = [
      spanish.sort_dialog.category_label,
      spanish.sort_dialog.new_category_option,
      spanish.sort_dialog.category_required,
      spanish.conversation_history.sorted_into_new_category("Sample title", "Sample category"),
      spanish.conversation_history.renamed_category("Sample category", "Other category"),
    ];
    expect(strings_missing(/categoría/i, naming_a_category)).toEqual([]);
  });

  test('In the Spanish vocabulary of the conversation history, the taxonomizing action is "clasificar"', () => {
    const naming_the_action = [
      spanish.conversation.sort_conversation,
      spanish.sort_dialog.heading,
      spanish.sort_dialog.sort,
      spanish.conversation_history.sorted_into("Sample title", "Sample category"),
    ];
    expect(strings_missing(/clasific/i, naming_the_action)).toEqual([]);
  });

  test("The Spanish vocabulary of the conversation history uses the same words in the shelf, the dialog, and the statement sentences", () => {
    const synonyms = [
      "charla",
      "diálogo",
      "chat",
      "plática",
      "grupo",
      "carpeta",
      "sección",
      "ordenar",
      "organizar",
      "archivar",
      "categorizar",
    ];
    expect({
      vocabulary_missing: vocabulary_missing_by_surface(
        {
          shelf: ["conversaci"],
          dialog: ["conversaci", "categoría", "clasific"],
          statements: ["conversaci", "categoría", "clasific"],
        },
        spanish_surfaces,
      ),
      synonyms_used: words_found(synonyms, Object.values(spanish_surfaces).flat()),
    }).toEqual({ vocabulary_missing: no_missing_vocabulary, synonyms_used: [] });
  });

  test("In the Spanish catalog, quoted titles use guillemets («…»)", () => {
    const title = "Sample title";
    const quoted_titles = [
      spanish.home.confirm_delete_conversation(title),
      spanish.conversation_history.sorted_into(title, "Sample category"),
      spanish.conversation_history.sorted_into_new_category(title, "Sample category"),
    ];
    expect(quoted_titles.map((text) => text.includes(`«${title}»`))).toEqual([true, true, true]);
  });

  test("In the Spanish catalog, Otis takes masculine agreement", () => {
    const masculine_forms = ["sentado", "curioso", "vuelto", "descalzo"];
    const feminine_forms = ["sentada", "curiosa", "vuelta", "descalza"];
    expect({
      masculine_form_present: words_found(masculine_forms, spanish_strings, "whole_word").length > 0,
      feminine_forms: words_found(feminine_forms, spanish_strings, "whole_word"),
    }).toEqual({ masculine_form_present: true, feminine_forms: [] });
  });

  test('In the German catalog, Otis takes masculine agreement: "seine"', () => {
    expect({
      waiting_line_uses_seine: german.onboarding.meet_otis.waiting_for_otis_line.includes("seine"),
      feminine_possessive: german_strings.filter((text) => /\bOtis\b[^.]*\bihre\b/i.test(text)),
    }).toEqual({ waiting_line_uses_seine: true, feminine_possessive: [] });
  });

  test("The manual is English only and is not translated", async () => {
    const { build_manual_document } = await import("@src/manual/build_manual_document");
    const documents = {} as Record<Locale_id, string>;
    for (const locale_id of all_locale_ids) {
      write_language(locale_id);
      documents[locale_id] = await build_manual_document(repository_root);
    }
    expect({
      identical_in_every_locale: all_locale_ids.every((locale_id) => documents[locale_id] === documents.english),
      root_element: /<html[^>]*>/.exec(documents.english)?.[0],
    }).toEqual({ identical_in_every_locale: true, root_element: '<html lang="en-US">' });
  });

  test("The manual's interface label, the conversation start button `conversation_start.intent_questions.help_with_this_place`", () => {
    const labels = by_locale(
      (locale_id) => catalog_of[locale_id].conversation_start.intent_questions.help_with_this_place,
    );
    const shown_as_a_button = by_locale((locale_id) => {
      write_language(locale_id);
      const mount_point = new_mount_point();
      render_conversation_start_page(mount_point, navigate_stub);
      return button_labels(mount_point).includes(labels[locale_id]);
    });
    expect({
      labels_are_present: all_locale_ids.map((locale_id) => labels[locale_id].length > 0),
      shown_as_a_button,
    }).toEqual({ labels_are_present: [true, true, true], shown_as_a_button: by_locale(() => true) });
  });

  test("The manual's interface label, the Configuration hub entry `config_hub.manual`", () => {
    const labels = by_locale((locale_id) => catalog_of[locale_id].config_hub.manual);
    const shown_as_a_link = by_locale((locale_id) => {
      write_language(locale_id);
      const mount_point = new_mount_point();
      render_config_hub_page(mount_point, navigate_stub);
      return Array.from(mount_point.querySelectorAll("a"), (link) => link.textContent).includes(labels[locale_id]);
    });
    expect({
      labels_are_present: all_locale_ids.map((locale_id) => labels[locale_id].length > 0),
      shown_as_a_link,
    }).toEqual({ labels_are_present: [true, true, true], shown_as_a_link: by_locale(() => true) });
  });
});
