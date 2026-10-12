import "fake-indexeddb/auto";

import { IDBFactory } from "fake-indexeddb";

import type { Message, Message_create_params, Message_param } from "@src/anthropic/anthropic_types";
import { anthropic_API_key_length, anthropic_API_key_prefix } from "@src/anthropic/api_key_format";
import type { Navigate, Route } from "@src/app_router";
import sort_proposal_instruction from "@src/conversation_history/prompts/sort_proposal_instruction.md?raw";
import { run_sort_conversation_flow } from "@src/conversation_history/sort_conversation_flow";
import { open_log_export_overlay } from "@src/diagnostics/log_export_overlay";
import { release_halt_notice_claim } from "@src/halt_notice_latch";
import { determine_initial_route } from "@src/initial_route";
import { current_UI_strings, type UI_strings } from "@src/localisation/current_UI_strings";
import { apply_document_language } from "@src/localisation/document_language";
import { language_hint_for_locale } from "@src/localisation/language_hint";
import { locale_options, type Locale_id } from "@src/localisation/locale";
import { UI_strings_deutsch } from "@src/localisation/UI_strings_deutsch";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { UI_strings_espanol } from "@src/localisation/UI_strings_espanol";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import { registered_conversation_turn, start_conversation_turn } from "@src/otis/conversation_turn";
import { find_intent_by_id, type Available_intent } from "@src/otis/otis_prose_layers";
import { reply_text_of_transcript } from "@src/otis/transcript_text";
import { render_appearance_page } from "@src/pages/appearance_page";
import { render_onboarding_step } from "@src/pages/onboarding/onboarding";
import { create_conversation, read_conversation_by_id } from "@src/storage/conversation_store";
import { write_language } from "@src/storage/preference_store";
import { clear_storage_failure_handler, report_storage_failure } from "@src/storage/seam/storage_failure";
import { write_stored_api_key } from "@src/storage/technical_config_storage";
import { install_storage_failure_halt } from "@src/storage_failure_halt";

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
  test("English is the default locale", () => {
    expect(current_UI_strings()).toBe(UI_strings_english);
  });
});

describe("Two language concerns, kept apart", () => {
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

  test("`current_UI_strings()` reads the language preference and returns the matching catalog", () => {
    const returned_catalogs = locale_options.map((option) => {
      write_language(option.id);
      return locale_id_of_catalog(current_UI_strings());
    });
    expect(returned_catalogs).toEqual(["english", "deutsch", "espanol"]);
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

describe("Reactivity", () => {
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

  test("The language control on the Appearance page applies the document language", () => {
    const mount_point = render_appearance_page_in("english");
    document.documentElement.lang = "en-US";
    click_button_labelled(appearance_language_group(mount_point, UI_strings_english), endonym_of("deutsch"));
    expect(document.documentElement.lang).toBe("de");
  });
});

describe("Locale-first onboarding", () => {
  test("Language is the first onboarding step", () => {
    write_stored_api_key(well_formed_api_key);
    expect(determine_initial_route()).toEqual({ name: "onboarding", step: "language" });
  });

  test("Choosing a language stores it as the preference `otis_dio_language`", () => {
    const mount_point = new_mount_point();
    render_onboarding_step(mount_point, navigate_stub, "language");
    click_button_labelled(mount_point, endonym_of("deutsch"));
    expect(window.localStorage.getItem("otis_dio_language")).toBe("deutsch");
  });
});
