import "fake-indexeddb/auto";

import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import * as typescript from "typescript";

import { otis_model, otis_reasoning_effort } from "@src/anthropic/anthropic_models";
import type { Message_param, Usage } from "@src/anthropic/anthropic_types";
import { assert_archived_state_valid } from "@src/backup/archive_validation";
import { build_backup_archive, parse_backup_archive, type Persisted_state } from "@src/backup/backup_archive";
import {
  convert_from_otis_1_backup,
  Otis_1_backup_error,
  read_otis_1_roster,
  type Conversion_notice,
  type Conversion_outcome,
  type Otis_1_user_record,
} from "@src/backup/otis_1_converter";
import { read_all_object_stores, read_backed_up_local_storage } from "@src/backup/persisted_state_transfer";
import { restore_from_backup_file, type Restore_dialogs, type Restore_outcome } from "@src/backup/restore_backup";
import { read_browser_log_as_markdown } from "@src/diagnostics/browser_log_store";
import { set_logging_enabled } from "@src/diagnostics/otis_log";
import { default_code_font_id, default_reading_font_id, default_size_id } from "@src/fonts/font_catalog";
import { determine_initial_route } from "@src/initial_route";
import { default_locale_id } from "@src/localisation/locale";
import { set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { create_category, read_all_categories } from "@src/storage/conversation_category_store";
import {
  create_conversation,
  mark_turn_revealed,
  read_all_conversations,
  read_conversation_by_id,
  type Stored_turn,
} from "@src/storage/conversation_store";
import { build_custom_style_record, put_custom_style, read_all_custom_styles } from "@src/storage/custom_style_store";
import {
  folded_categories_storage_key,
  read_folded_categories,
  set_category_folded,
} from "@src/storage/folded_categories_store";
import {
  conversation_categories_store_name,
  conversations_store_name,
  custom_styles_store_name,
  meetings_store_name,
  notebooks_store_name,
  open_personal_data_database,
  person_information_store_name,
  tool_results_store_name,
} from "@src/storage/indexed_db";
import { append_meeting_turn_step, read_meeting, type Stored_meeting_turn } from "@src/storage/meeting_store";
import { read_notebook, write_notebook_page } from "@src/storage/notebook_store";
import {
  onboarding_completion_flag_storage_key,
  read_onboarding_completion_flag,
  set_onboarding_completion_flag,
} from "@src/storage/onboarding_completion_flag_store";
import { save_onboarding_resume_step } from "@src/storage/onboarding_resume_step_store";
import { read_person_information, write_person_information } from "@src/storage/person_information_store";
import {
  blank_screen_color_storage_key,
  code_font_storage_key,
  expert_world_ids_storage_key,
  font_size_storage_key,
  language_storage_key,
  prompt_box_maximized_storage_key,
  read_blank_screen_color,
  read_code_font,
  read_expert_world_ids,
  read_font_size,
  read_language,
  read_prompt_box_maximized,
  read_reading_font,
  read_theme,
  read_visual_representation,
  read_wide_column,
  reading_font_storage_key,
  theme_storage_key,
  visual_representation_storage_key,
  wide_column_storage_key,
  write_blank_screen_color,
  write_code_font,
  write_expert_world_membership,
  write_font_size,
  write_language,
  write_prompt_box_maximized,
  write_reading_font,
  write_theme,
  write_visual_representation,
  write_wide_column,
} from "@src/storage/preference_store";
import { run_storage_transaction_steps } from "@src/storage/seam/database_seam";
import { clear_storage_failure_handler, Storage_failure } from "@src/storage/seam/storage_failure";
import {
  API_key_removal_flag_storage_key,
  cache_enabled_storage_key,
  cache_TTL_storage_key,
  model_selection_revealed_storage_key,
  otis_model_storage_key,
  otis_reasoning_effort_storage_key,
  read_API_key_removal_flag,
  read_cache_enabled,
  read_cache_TTL,
  read_model_selection_revealed,
  read_selected_otis_model,
  read_selected_reasoning_effort,
  read_stored_api_key,
  set_API_key_removal_flag,
  write_cache_enabled,
  write_cache_TTL,
  write_model_selection_revealed,
  write_selected_otis_model,
  write_selected_reasoning_effort,
  write_stored_api_key,
} from "@src/storage/technical_config_storage";
import {
  put_tool_results_step,
  read_tool_results_for_turns,
  to_stored_tool_results,
  type Stored_tool_result_outcome,
} from "@src/storage/tool_result_store";
import { save_unsent_prompt } from "@src/storage/unsent_prompt_store";
import {
  append_usage_record,
  read_usage_records,
  usage_records_storage_key,
  type Usage_record,
} from "@src/storage/usage_records_store";
import { install_storage_failure_halt, storage_failure_notice_was_rendered } from "@src/storage_failure_halt";
import { default_theme_id } from "@src/theme/theme_catalog";
import { no_visual_representation_id } from "@src/visual_representation/visual_representation_catalog";

const restore_path_log = vi.hoisted(() => ({
  steps: [] as string[],
  converter_calls: [] as Array<{ user_id: string; archive_state: Persisted_state; converted_state: Persisted_state }>,
  validated_states: [] as Persisted_state[],
  checked_store_names: [] as string[][],
}));

// The three mocks only record the calls the restore makes and the order they come in; every one of them still runs the original.
vi.mock("@src/backup/otis_1_converter", async (import_original) => {
  const original = await import_original<typeof import("@src/backup/otis_1_converter")>();
  return {
    ...original,
    convert_from_otis_1_backup: vi.fn((state: Persisted_state, user_id: string) => {
      const conversion = original.convert_from_otis_1_backup(state, user_id);
      restore_path_log.converter_calls.push({ user_id, archive_state: state, converted_state: conversion.state });
      return conversion;
    }),
  };
});

vi.mock("@src/backup/archive_validation", async (import_original) => {
  const original = await import_original<typeof import("@src/backup/archive_validation")>();
  return {
    ...original,
    assert_archived_state_valid: vi.fn((state: Persisted_state) => {
      restore_path_log.steps.push("validators");
      restore_path_log.validated_states.push(state);
      original.assert_archived_state_valid(state);
    }),
  };
});

vi.mock("@src/backup/persisted_state_transfer", async (import_original) => {
  const original = await import_original<typeof import("@src/backup/persisted_state_transfer")>();
  return {
    ...original,
    assert_store_sets_match: vi.fn((live_store_names: readonly string[], archived_store_names: readonly string[]) => {
      restore_path_log.steps.push("store_set_check");
      restore_path_log.checked_store_names.push([...archived_store_names]);
      original.assert_store_sets_match(live_store_names, archived_store_names);
    }),
  };
});

const storage_prefix = "otis_dio_";
const sample_timestamp = "2026-02-01T10:00:00.000Z";
const backup_created_at = new Date("2026-03-01T12:00:00.000Z");
const sample_opening: Message_param = { role: "user", content: "opening" };

async function delete_all_databases(): Promise<void> {
  for (const database of await indexedDB.databases()) {
    const database_name = database.name;
    if (database_name === undefined) continue;
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(database_name);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
}

async function clear_all_storage(): Promise<void> {
  window.localStorage.clear();
  await delete_all_databases();
}

beforeEach(async () => {
  await clear_all_storage();
  clear_storage_failure_handler();
  restore_path_log.steps.length = 0;
  restore_path_log.converter_calls.length = 0;
  restore_path_log.validated_states.length = 0;
  restore_path_log.checked_store_names.length = 0;
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  clear_storage_failure_handler();
});

function local_storage_entries(): Record<string, string> {
  const entries: Record<string, string> = {};
  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    if (key !== null) entries[key] = window.localStorage.getItem(key) ?? "";
  }
  return entries;
}

interface Storage_snapshot {
  local_storage: Record<string, string>;
  object_stores: Record<string, unknown[]>;
}

async function snapshot_storage(): Promise<Storage_snapshot> {
  return { local_storage: local_storage_entries(), object_stores: await read_all_object_stores() };
}

// A record is validated before it is put, so a malformed record can only be planted underneath the seam.
async function plant_record(store_name: string, record: unknown): Promise<void> {
  const database = await open_personal_data_database();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(store_name, "readwrite");
      transaction.objectStore(store_name).put(record);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

async function name_of_outcome(run: () => unknown): Promise<string> {
  try {
    await run();
    return "returned";
  } catch (caught) {
    return caught instanceof Error ? caught.name : "thrown_non_error";
  }
}

const source_file_texts = import.meta.glob<string>("/src/**/*.ts", { query: "?raw", import: "default", eager: true });

interface Parsed_source_file {
  path: string;
  identifiers: ReadonlySet<string>;
  member_names: ReadonlySet<string>;
  string_literals: readonly string[];
}

function parse_source_file(path: string, text: string): Parsed_source_file {
  const source_file = typescript.createSourceFile(path, text, typescript.ScriptTarget.Latest);
  const identifiers = new Set<string>();
  const member_names = new Set<string>();
  const string_literals: string[] = [];
  const visit = (node: typescript.Node): void => {
    if (typescript.isIdentifier(node)) identifiers.add(node.text);
    if (typescript.isPropertyAccessExpression(node)) member_names.add(node.name.text);
    if (typescript.isStringLiteralLike(node)) string_literals.push(node.text);
    typescript.forEachChild(node, visit);
  };
  visit(source_file);
  return { path, identifiers, member_names, string_literals };
}

let parsed_source_files_cache: Parsed_source_file[] | undefined;

function parsed_source_files(): Parsed_source_file[] {
  parsed_source_files_cache ??= Object.entries(source_file_texts).map(([path, text]) =>
    parse_source_file(path.slice(1), text),
  );
  return parsed_source_files_cache;
}

function files_naming_any_of(identifiers: ReadonlySet<string>, path_prefixes: readonly string[]): string[] {
  return parsed_source_files()
    .filter((file) => path_prefixes.some((prefix) => file.path.startsWith(prefix)))
    .filter((file) => [...file.identifiers].some((identifier) => identifiers.has(identifier)))
    .map((file) => file.path)
    .sort();
}

const browser_storage_identifiers = new Set([
  "localStorage",
  "sessionStorage",
  "indexedDB",
  "open_personal_data_database",
  "run_write_transaction",
]);
const reading_member_names = new Set(["getItem", "key", "get", "getAll", "getAllKeys", "count", "openCursor", "databases"]);
const writing_member_names = new Set(["setItem", "removeItem", "clear", "put", "add", "delete", "deleteDatabase"]);

// A property name alone cannot tell a Map from an object store, so a file only counts when it also names a browser storage API.
function files_outside_the_seam_using(member_names: ReadonlySet<string>): string[] {
  return parsed_source_files()
    .filter((file) => !file.path.startsWith("src/storage/seam/"))
    .filter((file) =>
      [...file.identifiers].some(
        (identifier) => browser_storage_identifiers.has(identifier) || /^IDB[A-Z]/.test(identifier),
      ),
    )
    .filter((file) => [...file.member_names].some((name) => member_names.has(name)))
    .map((file) => file.path)
    .sort();
}

const sample_usage_record: Usage_record = {
  recorded_at: sample_timestamp,
  purpose: "turn",
  round: 1,
  model: "model_one",
  message_id: "message_one",
  usage: { input_tokens: 1, output_tokens: 2 } as unknown as Usage,
};

const sample_meeting_turn: Stored_meeting_turn = {
  turn_id: "meeting_turn_one",
  user_message: "message",
  wraps: false,
  created_at: sample_timestamp,
  messages: [{ role: "user", content: "message" }],
  message_id: "meeting_message_one",
};

interface Value_writer {
  name: string;
  write: () => unknown;
}

const small_value_writers: Value_writer[] = [
  { name: "language", write: () => write_language("deutsch") },
  { name: "theme", write: () => write_theme("dark") },
  { name: "visual representation", write: () => write_visual_representation("soki") },
  { name: "reading font", write: () => write_reading_font("serif_default") },
  { name: "code font", write: () => write_code_font("fira_code") },
  { name: "font size", write: () => write_font_size("large") },
  { name: "blank screen color", write: () => write_blank_screen_color("#112233") },
  { name: "wide column", write: () => write_wide_column(true) },
  { name: "prompt box maximized", write: () => write_prompt_box_maximized(true) },
  { name: "expert worlds", write: () => write_expert_world_membership("world_one", true) },
  { name: "folded categories", write: () => set_category_folded("category_one", true) },
  { name: "onboarding completion flag", write: () => set_onboarding_completion_flag() },
  { name: "onboarding resume step", write: () => save_onboarding_resume_step("welcome") },
  { name: "active conversation id", write: () => set_active_conversation_id("conversation_one") },
  { name: "unsent prompt", write: () => save_unsent_prompt("conversation_one", "unsent text") },
  { name: "API key", write: () => write_stored_api_key("api_key_one") },
  { name: "API key removal flag", write: () => set_API_key_removal_flag() },
  { name: "cache enabled", write: () => write_cache_enabled(false) },
  { name: "cache TTL", write: () => write_cache_TTL("5m") },
  { name: "selected model", write: () => write_selected_otis_model(otis_model) },
  { name: "selected reasoning effort", write: () => write_selected_reasoning_effort(otis_reasoning_effort) },
  { name: "model selection revealed", write: () => write_model_selection_revealed(true) },
  { name: "usage ledger", write: () => append_usage_record(sample_usage_record) },
  { name: "logging flag", write: () => set_logging_enabled(false) },
];

const other_value_writers: Value_writer[] = [
  {
    name: "conversation",
    write: () =>
      create_conversation({
        conversation_id: "conversation_one",
        intent_id: "discuss",
        conversation_opening: sample_opening,
      }),
  },
  { name: "category", write: () => create_category("Category one") },
  { name: "notebook", write: () => write_notebook_page("Page one", "markdown one") },
  { name: "person information", write: () => write_person_information("information one") },
  {
    name: "meeting",
    write: () =>
      run_storage_transaction_steps({
        store_names: [meetings_store_name],
        steps: [append_meeting_turn_step({ meeting_kind: "meet_otis", turn: sample_meeting_turn, closes_meeting: false })],
      }),
  },
  {
    name: "custom style",
    write: () =>
      put_custom_style(
        build_custom_style_record({
          style_id: "style_one",
          world_id: "world_one",
          display_name: "Style one",
          hotkey: undefined,
          created_at: sample_timestamp,
          image_blob: new Blob(["image"], { type: "image/png" }),
          settings: {},
        }),
      ),
  },
  {
    name: "tool results",
    write: () =>
      run_storage_transaction_steps({
        store_names: [tool_results_store_name],
        steps: [
          put_tool_results_step(
            to_stored_tool_results("turn_one", [
              { tool_use_id: "use_one", tool_name: "tool_one", result: { outcome: "ok", record: { value: 1 } } },
            ]),
          ),
        ],
      }),
  },
];

async function write_one_value_of_every_kind(): Promise<void> {
  for (const writer of [...small_value_writers, ...other_value_writers]) await writer.write();
}

interface Value_location {
  in_local_storage: boolean;
  in_indexed_database: boolean;
}

async function observe_where_values_live(writers: readonly Value_writer[]): Promise<Record<string, Value_location>> {
  const locations: Record<string, Value_location> = {};
  for (const writer of writers) {
    await clear_all_storage();
    await writer.write();
    const snapshot = await snapshot_storage();
    locations[writer.name] = {
      in_local_storage: Object.keys(snapshot.local_storage).length > 0,
      in_indexed_database: Object.values(snapshot.object_stores).some((records) => records.length > 0),
    };
  }
  return locations;
}

function every_writer_lives_in(
  writers: readonly Value_writer[],
  location: Value_location,
): Record<string, Value_location> {
  return Object.fromEntries(writers.map((writer) => [writer.name, location]));
}

async function observe_local_storage_keys(): Promise<{ keys_were_written: boolean; keys_without_the_prefix: string[] }> {
  await write_one_value_of_every_kind();
  const keys = Object.keys(local_storage_entries());
  return {
    keys_were_written: keys.length > 0,
    keys_without_the_prefix: keys.filter((key) => !key.startsWith(storage_prefix)),
  };
}

async function observe_database_names(): Promise<{ both_databases_exist: boolean; names_without_the_prefix: string[] }> {
  await write_one_value_of_every_kind();
  await read_browser_log_as_markdown();
  const names = (await indexedDB.databases()).flatMap((database) => (database.name === undefined ? [] : [database.name]));
  return {
    // Both databases the app opens have to exist, or the check says nothing about the second one.
    both_databases_exist: names.length > 1,
    names_without_the_prefix: names.filter((name) => !name.startsWith(storage_prefix)),
  };
}

const network_api_identifiers = new Set(["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "sendBeacon"]);

async function observe_network_use_of_stored_data(): Promise<{
  network_calls: string[];
  storage_modules_naming_a_network_api: string[];
}> {
  const network_calls: string[] = [];
  vi.stubGlobal("fetch", () => {
    network_calls.push("fetch");
    return Promise.reject(new Error("The test environment has no network."));
  });
  vi.stubGlobal(
    "WebSocket",
    class Recording_web_socket {
      constructor() {
        network_calls.push("WebSocket");
      }
    },
  );
  vi.spyOn(XMLHttpRequest.prototype, "open").mockImplementation(() => {
    network_calls.push("XMLHttpRequest");
  });
  Object.defineProperty(navigator, "sendBeacon", {
    configurable: true,
    value: () => {
      network_calls.push("sendBeacon");
      return false;
    },
  });
  try {
    await write_one_value_of_every_kind();
    await build_backup_archive(
      { local_storage: read_backed_up_local_storage(), object_stores: await read_all_object_stores() },
      backup_created_at,
    );
  } finally {
    Reflect.deleteProperty(navigator, "sendBeacon");
  }
  return {
    network_calls,
    storage_modules_naming_a_network_api: files_naming_any_of(network_api_identifiers, ["src/storage/", "src/backup/"]),
  };
}

interface Corrupt_case {
  name: string;
  plant: () => unknown;
  run: () => unknown;
}

const corrupt_conversation_record = {
  conversation_id: "conversation_one",
  intent_id: "discuss",
  created_at: sample_timestamp,
  conversation_opening: sample_opening,
  turns: "not_an_array",
};

const corrupt_cases: Corrupt_case[] = [
  {
    name: "read_usage_records",
    plant: () => window.localStorage.setItem(usage_records_storage_key, "{not json"),
    run: () => read_usage_records(),
  },
  {
    name: "append_usage_record",
    plant: () => window.localStorage.setItem(usage_records_storage_key, "{not json"),
    run: () => append_usage_record(sample_usage_record),
  },
  {
    name: "read_folded_categories",
    plant: () => window.localStorage.setItem(folded_categories_storage_key, '{"category_one":true}'),
    run: () => read_folded_categories(),
  },
  {
    name: "read_expert_world_ids",
    plant: () => window.localStorage.setItem(expert_world_ids_storage_key, "[1]"),
    run: () => read_expert_world_ids(),
  },
  {
    name: "read_all_conversations",
    plant: () => plant_record(conversations_store_name, corrupt_conversation_record),
    run: () => read_all_conversations(),
  },
  {
    name: "read_conversation_by_id",
    plant: () => plant_record(conversations_store_name, corrupt_conversation_record),
    run: () => read_conversation_by_id("conversation_one"),
  },
  {
    name: "mark_turn_revealed",
    plant: () => plant_record(conversations_store_name, corrupt_conversation_record),
    run: () => mark_turn_revealed("conversation_one", "turn_one"),
  },
  {
    name: "read_all_categories",
    plant: () =>
      plant_record(conversation_categories_store_name, {
        category_id: "category_one",
        name: "",
        created_at: sample_timestamp,
      }),
    run: () => read_all_categories(),
  },
  {
    name: "read_notebook",
    plant: () => plant_record(notebooks_store_name, { notebook_id: "notebook", pages: "not_an_object" }),
    run: () => read_notebook(),
  },
  {
    name: "read_person_information",
    plant: () =>
      plant_record(person_information_store_name, { person_information_id: "person_information", content: 42 }),
    run: () => read_person_information(),
  },
  {
    name: "read_meeting",
    plant: () =>
      plant_record(meetings_store_name, {
        meeting_kind: "meet_otis",
        wrapped: "yes",
        created_at: sample_timestamp,
        turns: [],
      }),
    run: () => read_meeting("meet_otis"),
  },
  {
    name: "read_all_custom_styles",
    plant: () =>
      plant_record(custom_styles_store_name, {
        style_id: "style_one",
        world_id: "world_one",
        display_name: "Style one",
        created_at: sample_timestamp,
        image_blob: "not_a_blob",
        settings: {},
      }),
    run: () => read_all_custom_styles(),
  },
  {
    name: "read_tool_results_for_turns",
    plant: () =>
      plant_record(tool_results_store_name, {
        turn_id: "turn_one",
        tool_use_id: "use_one",
        tool_name: "tool_one",
        result: { outcome: "unknown" },
      }),
    run: () => read_tool_results_for_turns(["turn_one"]),
  },
];

async function observe_read_outcomes(): Promise<Record<string, string>> {
  const outcomes: Record<string, string> = {};
  for (const corrupt_case of corrupt_cases) {
    await clear_all_storage();
    await corrupt_case.plant();
    outcomes[corrupt_case.name] = await name_of_outcome(corrupt_case.run);
  }
  return outcomes;
}

type Write_outcome =
  | "refused"
  | "refused_but_changed_storage"
  | "failed_otherwise"
  | "stored_and_readable"
  | "stored_but_unreadable";

interface Write_case {
  name: string;
  attempt: () => unknown;
  read_back: () => unknown;
  written_value: unknown;
}

// Every case writes a value that the reader of the same entry or record cannot read, so the seam is expected to refuse it.
const unreadable_text = "no_such_value";

const write_cases: Write_case[] = [
  { name: "language", attempt: () => write_language(unreadable_text), read_back: read_language, written_value: unreadable_text },
  { name: "theme", attempt: () => write_theme(unreadable_text), read_back: read_theme, written_value: unreadable_text },
  {
    name: "visual representation",
    attempt: () => write_visual_representation(unreadable_text),
    read_back: read_visual_representation,
    written_value: unreadable_text,
  },
  {
    name: "reading font",
    attempt: () => write_reading_font(unreadable_text),
    read_back: read_reading_font,
    written_value: unreadable_text,
  },
  {
    name: "code font",
    attempt: () => write_code_font(unreadable_text),
    read_back: read_code_font,
    written_value: unreadable_text,
  },
  {
    name: "font size",
    attempt: () => write_font_size(unreadable_text),
    read_back: read_font_size,
    written_value: unreadable_text,
  },
  {
    name: "blank screen color",
    attempt: () => write_blank_screen_color(unreadable_text),
    read_back: read_blank_screen_color,
    written_value: unreadable_text,
  },
  {
    name: "folded categories",
    attempt: () => set_category_folded("", true),
    read_back: read_folded_categories,
    written_value: [""],
  },
  {
    name: "expert worlds",
    attempt: () => write_expert_world_membership("", true),
    read_back: read_expert_world_ids,
    written_value: [""],
  },
  {
    name: "usage ledger",
    attempt: () => append_usage_record({} as Usage_record),
    read_back: read_usage_records,
    written_value: [{}],
  },
  {
    name: "conversation",
    attempt: () =>
      create_conversation({ conversation_id: "", intent_id: "discuss", conversation_opening: sample_opening }),
    read_back: read_all_conversations,
    written_value: [],
  },
  { name: "category", attempt: () => create_category(""), read_back: read_all_categories, written_value: [] },
  {
    name: "notebook",
    attempt: () => write_notebook_page("Page one", 42 as unknown as string),
    read_back: read_notebook,
    written_value: null,
  },
  {
    name: "person information",
    attempt: () => write_person_information(42 as unknown as string),
    read_back: read_person_information,
    written_value: 42,
  },
  {
    name: "meeting",
    attempt: () =>
      run_storage_transaction_steps({
        store_names: [meetings_store_name],
        steps: [
          append_meeting_turn_step({
            meeting_kind: "meet_otis",
            turn: { ...sample_meeting_turn, wraps: "yes" as unknown as boolean },
            closes_meeting: false,
          }),
        ],
      }),
    read_back: () => read_meeting("meet_otis"),
    written_value: null,
  },
  {
    name: "custom style",
    attempt: () =>
      put_custom_style(
        build_custom_style_record({
          style_id: "style_one",
          world_id: "world_one",
          display_name: "Style one",
          hotkey: undefined,
          created_at: sample_timestamp,
          image_blob: "not_a_blob" as unknown as Blob,
          settings: {},
        }),
      ),
    read_back: read_all_custom_styles,
    written_value: [],
  },
  {
    name: "tool results",
    attempt: () =>
      run_storage_transaction_steps({
        store_names: [tool_results_store_name],
        steps: [
          put_tool_results_step(
            to_stored_tool_results("turn_one", [
              {
                tool_use_id: "use_one",
                tool_name: "tool_one",
                result: { outcome: "unknown" } as unknown as Stored_tool_result_outcome,
              },
            ]),
          ),
        ],
      }),
    read_back: () => read_tool_results_for_turns(["turn_one"]),
    written_value: null,
  },
];

async function outcome_of_write(write_case: Write_case): Promise<Write_outcome> {
  await clear_all_storage();
  const before = JSON.stringify(await snapshot_storage());
  let failure: unknown;
  try {
    await write_case.attempt();
  } catch (caught) {
    failure = caught;
  }
  const storage_unchanged = JSON.stringify(await snapshot_storage()) === before;
  if (failure instanceof Storage_failure) return storage_unchanged ? "refused" : "refused_but_changed_storage";
  if (failure !== undefined) return "failed_otherwise";
  try {
    const read_back = await write_case.read_back();
    return JSON.stringify(read_back) === JSON.stringify(write_case.written_value)
      ? "stored_and_readable"
      : "stored_but_unreadable";
  } catch {
    return "stored_but_unreadable";
  }
}

async function observe_write_outcomes(): Promise<Record<string, Write_outcome>> {
  const outcomes: Record<string, Write_outcome> = {};
  for (const write_case of write_cases) outcomes[write_case.name] = await outcome_of_write(write_case);
  return outcomes;
}

// Limited to records of the personal data database, because which other stored values are vaulted is not decided here.
const vaulted_case_names = ["read_all_conversations", "mark_turn_revealed", "read_person_information", "read_notebook"];

interface Vault_halt_observation {
  application_halted_with_a_storage_failure: boolean;
  storage_failure_notice_shown: boolean;
  notice_shows_the_failure: boolean;
  application_content_replaced: boolean;
  nothing_written: boolean;
}

async function observe_vault_halts(): Promise<Record<string, Vault_halt_observation>> {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const observations: Record<string, Vault_halt_observation> = {};
  for (const corrupt_case of corrupt_cases.filter((candidate) => vaulted_case_names.includes(candidate.name))) {
    await clear_all_storage();
    const application_root = document.createElement("div");
    application_root.append(document.createElement("main"));
    install_storage_failure_halt(application_root);
    await corrupt_case.plant();
    const before = JSON.stringify(await snapshot_storage());
    let failure: unknown;
    try {
      await corrupt_case.run();
    } catch (caught) {
      failure = caught;
    }
    observations[corrupt_case.name] = {
      application_halted_with_a_storage_failure: failure instanceof Storage_failure,
      storage_failure_notice_shown: storage_failure_notice_was_rendered(),
      notice_shows_the_failure:
        failure instanceof Error && application_root.querySelector("pre")?.textContent === failure.message,
      application_content_replaced: application_root.querySelector("main") === null,
      nothing_written: JSON.stringify(await snapshot_storage()) === before,
    };
  }
  return observations;
}

function every_vault_halt_is_complete(): Record<string, Vault_halt_observation> {
  return Object.fromEntries(
    vaulted_case_names.map((name) => [
      name,
      {
        application_halted_with_a_storage_failure: true,
        storage_failure_notice_shown: true,
        notice_shows_the_failure: true,
        application_content_replaced: true,
        nothing_written: true,
      },
    ]),
  );
}

interface Unvaulted_case {
  name: string;
  key: string;
  malformed_value: string;
  read: () => unknown;
  default_value: unknown;
}

const unvaulted_cases: Unvaulted_case[] = [
  {
    name: "language",
    key: language_storage_key,
    malformed_value: "no_such_language",
    read: read_language,
    default_value: default_locale_id,
  },
  {
    name: "theme",
    key: theme_storage_key,
    malformed_value: "no_such_theme",
    read: read_theme,
    default_value: default_theme_id,
  },
  {
    name: "visual representation",
    key: visual_representation_storage_key,
    malformed_value: "no_such_representation",
    read: read_visual_representation,
    default_value: no_visual_representation_id,
  },
  {
    name: "reading font",
    key: reading_font_storage_key,
    malformed_value: "no_such_font",
    read: read_reading_font,
    default_value: default_reading_font_id,
  },
  {
    name: "code font",
    key: code_font_storage_key,
    malformed_value: "no_such_font",
    read: read_code_font,
    default_value: default_code_font_id,
  },
  {
    name: "font size",
    key: font_size_storage_key,
    malformed_value: "no_such_size",
    read: read_font_size,
    default_value: default_size_id,
  },
  {
    name: "blank screen color",
    key: blank_screen_color_storage_key,
    malformed_value: "#GGGGGG",
    read: read_blank_screen_color,
    default_value: "#000000",
  },
  {
    name: "wide column",
    key: wide_column_storage_key,
    malformed_value: "maybe",
    read: read_wide_column,
    default_value: false,
  },
  {
    name: "prompt box maximized",
    key: prompt_box_maximized_storage_key,
    malformed_value: "maybe",
    read: read_prompt_box_maximized,
    default_value: false,
  },
  {
    name: "cache enabled",
    key: cache_enabled_storage_key,
    malformed_value: "maybe",
    read: read_cache_enabled,
    default_value: true,
  },
  {
    name: "cache TTL",
    key: cache_TTL_storage_key,
    malformed_value: "2h",
    read: read_cache_TTL,
    default_value: "1h",
  },
  {
    name: "selected model",
    key: otis_model_storage_key,
    malformed_value: "no_such_model",
    read: read_selected_otis_model,
    default_value: otis_model,
  },
  {
    name: "selected reasoning effort",
    key: otis_reasoning_effort_storage_key,
    malformed_value: "no_such_effort",
    read: read_selected_reasoning_effort,
    default_value: otis_reasoning_effort,
  },
  {
    name: "model selection revealed",
    key: model_selection_revealed_storage_key,
    malformed_value: "maybe",
    read: read_model_selection_revealed,
    default_value: false,
  },
  {
    name: "API key removal flag",
    key: API_key_removal_flag_storage_key,
    malformed_value: "maybe",
    read: read_API_key_removal_flag,
    default_value: false,
  },
  {
    name: "onboarding completion flag",
    key: onboarding_completion_flag_storage_key,
    malformed_value: "maybe",
    read: read_onboarding_completion_flag,
    default_value: false,
  },
];

const unvaulted_defaults = Object.fromEntries(unvaulted_cases.map((unvaulted_case) => [unvaulted_case.name, unvaulted_case.default_value]));

function read_every_unvaulted_value(): Record<string, unknown> {
  return Object.fromEntries(unvaulted_cases.map((unvaulted_case) => [unvaulted_case.name, unvaulted_case.read()]));
}

// Installing the halt resets the notice flag, which would otherwise still hold the state a previous test left behind.
function read_every_unvaulted_value_under_the_halt(): { reads: Record<string, unknown>; halted: boolean } {
  install_storage_failure_halt(document.createElement("div"));
  const reads = read_every_unvaulted_value();
  return { reads, halted: storage_failure_notice_was_rendered() };
}

function observe_unvaulted_values_that_are_missing(): { reads: Record<string, unknown>; halted: boolean } {
  return read_every_unvaulted_value_under_the_halt();
}

function observe_unvaulted_values_that_are_malformed(): { reads: Record<string, unknown>; halted: boolean } {
  for (const unvaulted_case of unvaulted_cases) {
    window.localStorage.setItem(unvaulted_case.key, unvaulted_case.malformed_value);
  }
  return read_every_unvaulted_value_under_the_halt();
}

const ada_id = "user_ada";
const bea_id = "user_bea";
const otis_1_roster_key = "thinking_machines.users";
const otis_1_usage_records_key = "thinking_machines.usage_records";
const conversation_created_at = "2026-02-01T09:00:00.000Z";
const turn_created_at = "2026-02-01T10:00:00.000Z";

function otis_1_session_state_key(user_id: string): string {
  return `thinking_machines.session_state.${user_id}`;
}

function empty_object_stores(): Record<string, unknown[]> {
  return {
    [conversations_store_name]: [],
    [conversation_categories_store_name]: [],
    [notebooks_store_name]: [],
    [person_information_store_name]: [],
    [meetings_store_name]: [],
    [custom_styles_store_name]: [],
    [tool_results_store_name]: [],
  };
}

function empty_otis_2_state(): Persisted_state {
  return { local_storage: {}, object_stores: empty_object_stores() };
}

function otis_1_user(
  user_id: string,
  username: string,
  preferences: Record<string, unknown> = {},
): Record<string, unknown> {
  return { user_id, username, ...preferences };
}

function otis_1_state(
  parts: {
    users?: Array<Record<string, unknown>>;
    local_storage?: Record<string, string>;
    object_stores?: Record<string, unknown[]>;
  } = {},
): Persisted_state {
  const users = parts.users ?? [otis_1_user(ada_id, "Ada"), otis_1_user(bea_id, "Bea")];
  return {
    local_storage: { [otis_1_roster_key]: JSON.stringify(users), ...parts.local_storage },
    object_stores: { ...empty_object_stores(), ...parts.object_stores },
  };
}

function otis_1_state_without_roster(): Persisted_state {
  const state = otis_1_state();
  delete state.local_storage[otis_1_roster_key];
  return state;
}

function kept_turn(turn_id: string, turn_status: Stored_turn["turn_status"] = "complete"): Stored_turn {
  return {
    turn_id,
    intent_id: "discuss",
    user_prompt: `prompt of ${turn_id}`,
    turn_status,
    created_at: turn_created_at,
    messages: [{ role: "user", content: `prompt of ${turn_id}` }],
    message_id: `message of ${turn_id}`,
  };
}

function turn_awaiting_reply(turn_id: string): Record<string, unknown> {
  return {
    turn_id,
    intent_id: "discuss",
    user_prompt: `prompt of ${turn_id}`,
    turn_status: "awaiting_reply",
    created_at: turn_created_at,
  };
}

function turn_without_stored_reply(turn_id: string): Record<string, unknown> {
  return {
    turn_id,
    intent_id: "discuss",
    user_prompt: `prompt of ${turn_id}`,
    turn_status: "complete",
    created_at: turn_created_at,
  };
}

function failed_turn(turn_id: string): Record<string, unknown> {
  return { ...turn_without_stored_reply(turn_id), resolved_status: "failed" };
}

function otis_1_conversation(parts: {
  user_id: string;
  conversation_id: string;
  turns: unknown[];
  intent_id?: string;
  title?: string;
  created_at?: string;
  extra?: Record<string, unknown>;
}): Record<string, unknown> {
  return {
    user_id: parts.user_id,
    conversation_id: parts.conversation_id,
    intent_id: parts.intent_id ?? "discuss",
    created_at: parts.created_at ?? conversation_created_at,
    conversation_opening: sample_opening,
    turns: parts.turns,
    ...(parts.title === undefined ? {} : { title: parts.title }),
    ...parts.extra,
  };
}

function convert_and_validate(state: Persisted_state, user_id: string): Conversion_outcome {
  const conversion = convert_from_otis_1_backup(state, user_id);
  assert_archived_state_valid(conversion.state);
  return conversion;
}

function converted_records(conversion: Conversion_outcome, store_name: string): unknown[] {
  return conversion.state.object_stores[store_name] ?? [];
}

function sorted_by_field(records: readonly unknown[], field: string): unknown[] {
  const value_of = (record: unknown): string => String((record as Record<string, unknown>)[field]);
  return [...records].sort((first, second) => value_of(first).localeCompare(value_of(second)));
}

function converted_turn_ids(conversion: Conversion_outcome): string[] {
  return (converted_records(conversion, conversations_store_name) as Array<{ turns: Array<{ turn_id: string }> }>).flatMap(
    (conversation) => conversation.turns.map((turn) => turn.turn_id),
  );
}

function manifest_format_version(archive_bytes: Uint8Array): unknown {
  const manifest_bytes = unzipSync(archive_bytes)["manifest.json"];
  if (manifest_bytes === undefined) throw new Error("The archive has no manifest.");
  return (JSON.parse(strFromU8(manifest_bytes)) as { format_version: unknown }).format_version;
}

async function otis_1_backup_bytes(state: Persisted_state): Promise<Uint8Array> {
  const files = unzipSync(await build_backup_archive(state, backup_created_at));
  const manifest_bytes = files["manifest.json"];
  if (manifest_bytes === undefined) throw new Error("The archive has no manifest.");
  const manifest = JSON.parse(strFromU8(manifest_bytes)) as Record<string, unknown>;
  files["manifest.json"] = strToU8(JSON.stringify({ ...manifest, format_version: 1 }));
  return zipSync(files);
}

function backup_file(archive_bytes: Uint8Array): File {
  return new File([new Uint8Array(archive_bytes)], "backup.zip", { type: "application/zip" });
}

async function otis_1_backup_file(state: Persisted_state): Promise<File> {
  return backup_file(await otis_1_backup_bytes(state));
}

interface Restore_session {
  dialogs: Restore_dialogs;
  offered_rosters: Otis_1_user_record[][];
  reviewed_notices: Conversion_notice[];
  overwrite_questions: Date[];
}

function restore_session(picked_user_id: string | null = ada_id): Restore_session {
  const offered_rosters: Otis_1_user_record[][] = [];
  const reviewed_notices: Conversion_notice[] = [];
  const overwrite_questions: Date[] = [];
  return {
    offered_rosters,
    reviewed_notices,
    overwrite_questions,
    dialogs: {
      pick_otis_1_user: (roster) => {
        offered_rosters.push([...roster]);
        return Promise.resolve(picked_user_id);
      },
      review_conversion_notice: (conversion_notice) => {
        reviewed_notices.push(conversion_notice);
        return Promise.resolve(true);
      },
      confirm_overwrite: (created_at) => {
        overwrite_questions.push(created_at);
        return true;
      },
    },
  };
}

async function restore_otis_1_backup(
  state: Persisted_state,
  session: Restore_session = restore_session(),
): Promise<Restore_outcome> {
  return restore_from_backup_file(await otis_1_backup_file(state), session.dialogs);
}

function observe_routes_that_know_otis_1(): {
  files_naming_an_otis_1_storage_key: string[];
  files_calling_the_conversion: string[];
} {
  return {
    files_naming_an_otis_1_storage_key: parsed_source_files()
      .filter((file) => file.string_literals.some((literal) => literal.startsWith("thinking_machines.")))
      .map((file) => file.path)
      .sort(),
    files_calling_the_conversion: files_naming_any_of(
      new Set(["convert_from_otis_1_backup", "read_otis_1_roster"]),
      ["src/"],
    ),
  };
}

async function observe_the_hand_over_to_the_converter(): Promise<{
  converted_user_ids: string[];
  every_converted_archive_held_the_roster: boolean;
}> {
  await restore_otis_1_backup(otis_1_state({ users: [otis_1_user(ada_id, "Ada")] }), restore_session(ada_id));
  await restore_from_backup_file(
    backup_file(await build_backup_archive(empty_otis_2_state(), backup_created_at)),
    restore_session().dialogs,
  );
  return {
    converted_user_ids: restore_path_log.converter_calls.map((call) => call.user_id),
    every_converted_archive_held_the_roster: restore_path_log.converter_calls.every(
      (call) => otis_1_roster_key in call.archive_state.local_storage,
    ),
  };
}

function observe_the_effects_of_a_conversion(): {
  storage_calls: number;
  document_accesses: string[];
  input_was_changed: boolean;
  results_are_equal: boolean;
} {
  const state = otis_1_state({
    local_storage: {
      [otis_1_usage_records_key]: "[]",
      [otis_1_session_state_key(ada_id)]: JSON.stringify({ turn_draft: "draft", folded_category_ids: ["category_one"] }),
    },
    object_stores: {
      [conversations_store_name]: [
        otis_1_conversation({
          user_id: ada_id,
          conversation_id: "conversation_ada",
          turns: [kept_turn("turn_one"), turn_awaiting_reply("turn_two"), failed_turn("turn_three")],
        }),
      ],
      [notebooks_store_name]: [{ user_id: ada_id, pages: { "Page one": "markdown one" } }],
    },
  });
  const state_before = JSON.stringify(state);
  const storage_spies = [
    vi.spyOn(Storage.prototype, "getItem"),
    vi.spyOn(Storage.prototype, "setItem"),
    vi.spyOn(Storage.prototype, "removeItem"),
    vi.spyOn(Storage.prototype, "clear"),
    vi.spyOn(Storage.prototype, "key"),
    vi.spyOn(indexedDB, "open"),
    vi.spyOn(indexedDB, "deleteDatabase"),
    vi.spyOn(indexedDB, "databases"),
  ];
  // A proxy records every property read on the document, because the conversion must not touch the DOM at all.
  const document_accesses: string[] = [];
  vi.stubGlobal(
    "document",
    new Proxy(document, {
      get(target, property) {
        document_accesses.push(String(property));
        return Reflect.get(target, property) as unknown;
      },
    }),
  );
  let first: Conversion_outcome;
  let second: Conversion_outcome;
  try {
    first = convert_from_otis_1_backup(state, ada_id);
    second = convert_from_otis_1_backup(state, ada_id);
  } finally {
    vi.unstubAllGlobals();
  }
  return {
    storage_calls: storage_spies.reduce((total, spy) => total + spy.mock.calls.length, 0),
    document_accesses,
    input_was_changed: JSON.stringify(state) !== state_before,
    results_are_equal: JSON.stringify(first) === JSON.stringify(second),
  };
}

async function observe_the_ordinary_restore_path(): Promise<{
  steps: string[];
  validated_state_is_the_converted_state: boolean;
  checked_store_names_are_the_converted_ones: boolean;
  the_one_transaction_spans_every_store: boolean;
  restored_conversation_ids: string[];
}> {
  const state = otis_1_state({
    users: [otis_1_user(ada_id, "Ada")],
    object_stores: {
      [conversations_store_name]: [
        otis_1_conversation({ user_id: ada_id, conversation_id: "conversation_ada", turns: [kept_turn("turn_one")] }),
      ],
    },
  });
  const file = await otis_1_backup_file(state);
  const readwrite_transactions: string[][] = [];
  const original_transaction = IDBDatabase.prototype.transaction;
  const transaction_spy = vi.spyOn(IDBDatabase.prototype, "transaction").mockImplementation(function (
    this: IDBDatabase,
    store_names: string | Iterable<string>,
    mode?: IDBTransactionMode,
  ) {
    if (mode === "readwrite") {
      restore_path_log.steps.push("one_transaction");
      readwrite_transactions.push(typeof store_names === "string" ? [store_names] : [...store_names]);
    }
    return original_transaction.call(this, store_names, mode);
  });
  await restore_from_backup_file(file, {
    pick_otis_1_user: () => Promise.resolve(ada_id),
    review_conversion_notice: () => {
      restore_path_log.steps.push("conversion_notice");
      return Promise.resolve(true);
    },
    confirm_overwrite: () => {
      restore_path_log.steps.push("overwrite_question");
      return true;
    },
  });
  transaction_spy.mockRestore();
  const converted_state = restore_path_log.converter_calls[0]?.converted_state;
  const object_store_names = Object.keys(await read_all_object_stores()).sort();
  return {
    steps: [...restore_path_log.steps],
    validated_state_is_the_converted_state: restore_path_log.validated_states[0] === converted_state,
    checked_store_names_are_the_converted_ones:
      JSON.stringify(restore_path_log.checked_store_names[0]) ===
      JSON.stringify(converted_state === undefined ? undefined : Object.keys(converted_state.object_stores)),
    the_one_transaction_spans_every_store:
      readwrite_transactions.length === 1 &&
      JSON.stringify([...(readwrite_transactions[0] ?? [])].sort()) === JSON.stringify(object_store_names),
    restored_conversation_ids: (await read_all_conversations()).map((conversation) => conversation.conversation_id),
  };
}

async function observe_the_roster_of_otis_1_user_records(): Promise<unknown[]> {
  return sorted_by_field(
    read_otis_1_roster(otis_1_state({ users: [otis_1_user(ada_id, "Ada"), otis_1_user(bea_id, "Bea")] })),
    "user_id",
  );
}

const expected_hand_over = { converted_user_ids: [ada_id], every_converted_archive_held_the_roster: true };

const expected_conversion_effects = {
  storage_calls: 0,
  document_accesses: [],
  input_was_changed: false,
  results_are_equal: true,
};

const expected_ordinary_restore_path = {
  steps: ["store_set_check", "validators", "conversion_notice", "overwrite_question", "one_transaction"],
  validated_state_is_the_converted_state: true,
  checked_store_names_are_the_converted_ones: true,
  the_one_transaction_spans_every_store: true,
  restored_conversation_ids: ["conversation_ada"],
};

const expected_roster = [
  { user_id: ada_id, username: "Ada" },
  { user_id: bea_id, username: "Bea" },
];

const expected_routes_that_know_otis_1 = {
  files_naming_an_otis_1_storage_key: ["src/backup/otis_1_converter.ts"],
  files_calling_the_conversion: ["src/backup/otis_1_converter.ts", "src/backup/restore_backup.ts"],
};

describe("Shorthands", () => {
  test("storage prefix: Every localStorage key and every IndexedDB database name starts with the storage prefix `otis_dio_`.", async () => {
    const keys = await observe_local_storage_keys();
    const database_names = await observe_database_names();
    expect({ ...keys, ...database_names }).toEqual({
      keys_were_written: true,
      keys_without_the_prefix: [],
      both_databases_exist: true,
      names_without_the_prefix: [],
    });
  });

  test("storage seam: Every read and every write of stored data passes through one layer, the storage seam, in `src/storage/seam/`.", () => {
    expect({
      files_reading_outside_the_seam: files_outside_the_seam_using(reading_member_names),
      files_writing_outside_the_seam: files_outside_the_seam_using(writing_member_names),
    }).toEqual({ files_reading_outside_the_seam: [], files_writing_outside_the_seam: [] });
  });

  test("vault halt: When a vaulted value is present and cannot be read, the result is a vault halt", async () => {
    expect(await observe_vault_halts()).toEqual(every_vault_halt_is_complete());
  });

  test("fallback: When an unvaulted value is malformed, the result is a fallback: the read answers its default.", () => {
    expect(observe_unvaulted_values_that_are_malformed()).toEqual({ reads: unvaulted_defaults, halted: false });
  });

  test("converter: The restore hands a version-1 archive to the converter", async () => {
    expect({
      hand_over: await observe_the_hand_over_to_the_converter(),
      effects: observe_the_effects_of_a_conversion(),
      files_naming_an_otis_1_storage_key: observe_routes_that_know_otis_1().files_naming_an_otis_1_storage_key,
    }).toEqual({
      hand_over: expected_hand_over,
      effects: expected_conversion_effects,
      files_naming_an_otis_1_storage_key: ["src/backup/otis_1_converter.ts"],
    });
  });

  test("ordinary restore path: The converted state takes the ordinary restore path", async () => {
    expect(await observe_the_ordinary_restore_path()).toEqual(expected_ordinary_restore_path);
  });

  test("roster: The roster, `thinking_machines.users`, holds the Otis 1 user records.", async () => {
    expect(await observe_the_roster_of_otis_1_user_records()).toEqual(expected_roster);
  });
});

describe("Data and storage", () => {
  test("Everything the app stores stays in the browser.", async () => {
    expect(await observe_network_use_of_stored_data()).toEqual({
      network_calls: [],
      storage_modules_naming_a_network_api: [],
    });
  });

  test("Small values live in localStorage.", async () => {
    expect(await observe_where_values_live(small_value_writers)).toEqual(
      every_writer_lives_in(small_value_writers, { in_local_storage: true, in_indexed_database: false }),
    );
  });

  test("Everything the app stores other than small values lives in IndexedDB.", async () => {
    expect(await observe_where_values_live(other_value_writers)).toEqual(
      every_writer_lives_in(other_value_writers, { in_local_storage: false, in_indexed_database: true }),
    );
  });

  test("Every localStorage key starts with the storage prefix `otis_dio_`.", async () => {
    expect(await observe_local_storage_keys()).toEqual({ keys_were_written: true, keys_without_the_prefix: [] });
  });

  test("Every IndexedDB database name starts with the storage prefix `otis_dio_`.", async () => {
    expect(await observe_database_names()).toEqual({ both_databases_exist: true, names_without_the_prefix: [] });
  });
});

describe("The storage seam", () => {
  test("Every read of stored data passes through one layer, the storage seam, in `src/storage/seam/`.", () => {
    expect(files_outside_the_seam_using(reading_member_names)).toEqual([]);
  });

  test("Every write of stored data passes through one layer, the storage seam, in `src/storage/seam/`.", () => {
    expect(files_outside_the_seam_using(writing_member_names)).toEqual([]);
  });

  test("The storage seam checks every value on every read.", async () => {
    expect(await observe_read_outcomes()).toEqual(
      Object.fromEntries(corrupt_cases.map((corrupt_case) => [corrupt_case.name, "Storage_failure"])),
    );
  });

  test("The storage seam checks every value on every write", async () => {
    expect(await observe_write_outcomes()).toEqual(
      Object.fromEntries(write_cases.map((write_case) => [write_case.name, "refused"])),
    );
  });
});

describe("Unreadable stored values", () => {
  test("When a vaulted value is present and cannot be read, the result is a vault halt", async () => {
    expect(await observe_vault_halts()).toEqual(every_vault_halt_is_complete());
  });

  test("When an unvaulted value is missing, the read answers its default.", () => {
    expect(observe_unvaulted_values_that_are_missing()).toEqual({ reads: unvaulted_defaults, halted: false });
  });

  test("When an unvaulted value is malformed, the result is a fallback", () => {
    expect(observe_unvaulted_values_that_are_malformed()).toEqual({ reads: unvaulted_defaults, halted: false });
  });
});

describe("Restoring an Otis 1 Backup", () => {
  test("The Backup is the only route by which data of Otis 1 enters Otis 2.", () => {
    expect(observe_routes_that_know_otis_1()).toEqual(expected_routes_that_know_otis_1);
  });

  test("A Backup written by Otis 1 carries the backup format version 1 in its manifest.", async () => {
    const file = await otis_1_backup_file(otis_1_state_without_roster());
    expect(await name_of_outcome(() => restore_from_backup_file(file, restore_session().dialogs))).toBe(
      "Otis_1_backup_error",
    );
  });

  test("Otis 2 writes the backup format version 2.", async () => {
    expect(manifest_format_version(await build_backup_archive(empty_otis_2_state(), backup_created_at))).toBe(2);
  });

  test("Otis 2 reads the backup format version 1.", async () => {
    const state = otis_1_state();
    const parsed = parse_backup_archive(await otis_1_backup_bytes(state));
    expect({ format_version: parsed.format_version, local_storage: parsed.state.local_storage }).toEqual({
      format_version: 1,
      local_storage: state.local_storage,
    });
  });

  test("Otis 2 reads the backup format version 2.", async () => {
    const state: Persisted_state = { local_storage: { example_entry: "value" }, object_stores: empty_object_stores() };
    const parsed = parse_backup_archive(await build_backup_archive(state, backup_created_at));
    expect({
      format_version: parsed.format_version,
      created_at: parsed.created_at.toISOString(),
      local_storage: parsed.state.local_storage,
    }).toEqual({
      format_version: 2,
      created_at: backup_created_at.toISOString(),
      local_storage: state.local_storage,
    });
  });

  test("The restore hands a version-1 archive to the converter", async () => {
    expect(await observe_the_hand_over_to_the_converter()).toEqual(expected_hand_over);
  });

  test("`convert_from_otis_1_backup` is a pure function", () => {
    expect(observe_the_effects_of_a_conversion()).toEqual(expected_conversion_effects);
  });

  test("The converted state takes the ordinary restore path", async () => {
    expect(await observe_the_ordinary_restore_path()).toEqual(expected_ordinary_restore_path);
  });

  test("The roster, `thinking_machines.users`, holds the Otis 1 user records.", async () => {
    expect(await observe_the_roster_of_otis_1_user_records()).toEqual(expected_roster);
  });

  test("The Otis 1 user records with a username are offered.", async () => {
    const state = otis_1_state({
      users: [
        otis_1_user(ada_id, "Ada"),
        otis_1_user("user_unnamed", ""),
        otis_1_user(bea_id, "Bea"),
        otis_1_user("user_cy", "Cy"),
      ],
    });
    const session = restore_session(ada_id);
    await restore_otis_1_backup(state, session);
    expect(session.offered_rosters.map((roster) => roster.map((record) => record.username).sort())).toEqual([
      ["Ada", "Bea", "Cy"],
    ]);
  });

  test("When there are several Otis 1 user records with a username, the person picks one.", async () => {
    const state = otis_1_state({
      object_stores: {
        [conversations_store_name]: [
          otis_1_conversation({ user_id: ada_id, conversation_id: "conversation_ada", turns: [kept_turn("turn_ada")] }),
          otis_1_conversation({ user_id: bea_id, conversation_id: "conversation_bea", turns: [kept_turn("turn_bea")] }),
        ],
      },
    });
    const session = restore_session(bea_id);
    await restore_otis_1_backup(state, session);
    expect({
      times_asked: session.offered_rosters.length,
      restored_conversation_ids: (await read_all_conversations()).map((conversation) => conversation.conversation_id),
    }).toEqual({ times_asked: 1, restored_conversation_ids: ["conversation_bea"] });
  });

  test("The picked record's preferences become the preference entries.", async () => {
    const state = otis_1_state({
      users: [
        otis_1_user(ada_id, "Ada", {
          language: "deutsch",
          theme: "dark",
          visual_representation: "hypa",
          reading_font: "dejavu_serif",
          code_font: "fira_code",
          font_size: "large",
          expert_world_ids: ["world_one"],
          blank_screen_color: "#112233",
          wide_column: true,
          prompt_box_maximized: true,
        }),
        otis_1_user(bea_id, "Bea", {
          language: "espanol",
          theme: "pastel_rose",
          visual_representation: "soki",
          reading_font: "atkinson",
          code_font: "dejavu_sans_mono",
          font_size: "jumbo",
          expert_world_ids: ["world_two"],
          blank_screen_color: "#445566",
          wide_column: false,
          prompt_box_maximized: false,
        }),
      ],
    });
    await restore_otis_1_backup(state, restore_session(ada_id));
    expect({
      language: read_language(),
      theme: read_theme(),
      visual_representation: read_visual_representation(),
      reading_font: read_reading_font(),
      code_font: read_code_font(),
      font_size: read_font_size(),
      expert_world_ids: read_expert_world_ids(),
      blank_screen_color: read_blank_screen_color(),
      wide_column: read_wide_column(),
      prompt_box_maximized: read_prompt_box_maximized(),
    }).toEqual({
      language: "deutsch",
      theme: "dark",
      visual_representation: "hypa",
      reading_font: "dejavu_serif",
      code_font: "fira_code",
      font_size: "large",
      expert_world_ids: ["world_one"],
      blank_screen_color: "#112233",
      wide_column: true,
      prompt_box_maximized: true,
    });
  });

  test("The picked record's conversations become the records of the personal data database.", () => {
    const state = otis_1_state({
      object_stores: {
        [conversations_store_name]: [
          otis_1_conversation({
            user_id: ada_id,
            conversation_id: "conversation_ada",
            title: "Ada title",
            turns: [kept_turn("turn_one"), kept_turn("turn_two", "ready_to_reveal")],
            extra: { summary: "Ada summary", category_id: "category_ada", sorted_at: turn_created_at },
          }),
          otis_1_conversation({ user_id: bea_id, conversation_id: "conversation_bea", turns: [kept_turn("turn_bea")] }),
        ],
      },
    });
    expect(converted_records(convert_and_validate(state, ada_id), conversations_store_name)).toEqual([
      {
        conversation_id: "conversation_ada",
        intent_id: "discuss",
        created_at: conversation_created_at,
        conversation_opening: sample_opening,
        title: "Ada title",
        summary: "Ada summary",
        category_id: "category_ada",
        sorted_at: turn_created_at,
        turns: [kept_turn("turn_one"), kept_turn("turn_two", "ready_to_reveal")],
      },
    ]);
  });

  test("The picked record's categories become the records of the personal data database.", () => {
    const state = otis_1_state({
      object_stores: {
        [conversation_categories_store_name]: [
          { user_id: ada_id, category_id: "category_one", name: "Name one", created_at: turn_created_at },
          { user_id: bea_id, category_id: "category_bea", name: "Name of Bea", created_at: turn_created_at },
          { user_id: ada_id, category_id: "category_two", name: "Name two", created_at: conversation_created_at },
        ],
      },
    });
    expect(
      sorted_by_field(
        converted_records(convert_and_validate(state, ada_id), conversation_categories_store_name),
        "category_id",
      ),
    ).toEqual([
      { category_id: "category_one", name: "Name one", created_at: turn_created_at },
      { category_id: "category_two", name: "Name two", created_at: conversation_created_at },
    ]);
  });

  test("The picked record's notebook becomes the records of the personal data database.", () => {
    const state = otis_1_state({
      object_stores: {
        [notebooks_store_name]: [
          { user_id: ada_id, pages: { "Page one": "markdown one", "Page two": "markdown two" } },
          { user_id: bea_id, pages: { "Page of Bea": "markdown of Bea" } },
        ],
      },
    });
    expect(converted_records(convert_and_validate(state, ada_id), notebooks_store_name)).toEqual([
      { notebook_id: "notebook", pages: { "Page one": "markdown one", "Page two": "markdown two" } },
    ]);
  });

  test("The picked record's person information becomes the records of the personal data database.", () => {
    const state = otis_1_state({
      object_stores: {
        [person_information_store_name]: [
          { user_id: ada_id, content: "information of Ada" },
          { user_id: bea_id, content: "information of Bea" },
        ],
      },
    });
    expect(converted_records(convert_and_validate(state, ada_id), person_information_store_name)).toEqual([
      { person_information_id: "person_information", content: "information of Ada" },
    ]);
  });

  test("The picked record's meeting and custom styles become the records of the personal data database.", () => {
    const meeting_turn = (turn_id: string, wraps: boolean): Stored_meeting_turn => ({
      turn_id,
      user_message: `message of ${turn_id}`,
      wraps,
      created_at: turn_created_at,
      messages: [{ role: "user", content: `message of ${turn_id}` }],
      message_id: `message id of ${turn_id}`,
    });
    const ada_blob = new Blob(["image of Ada"], { type: "image/png" });
    const bea_blob = new Blob(["image of Bea"], { type: "image/png" });
    const state = otis_1_state({
      object_stores: {
        [meetings_store_name]: [
          {
            user_id: ada_id,
            meeting_kind: "meet_otis",
            wrapped: true,
            created_at: conversation_created_at,
            turns: [meeting_turn("meeting_turn_one", false), meeting_turn("meeting_turn_two", true)],
          },
          { user_id: bea_id, meeting_kind: "meet_otis", wrapped: false, created_at: conversation_created_at, turns: [] },
        ],
        [custom_styles_store_name]: [
          {
            user_id: ada_id,
            style_id: "style_ada",
            world_id: "world_one",
            display_name: "Style of Ada",
            created_at: turn_created_at,
            image_blob: ada_blob,
            settings: { speed: 1 },
          },
          {
            user_id: bea_id,
            style_id: "style_bea",
            world_id: "world_one",
            display_name: "Style of Bea",
            created_at: turn_created_at,
            image_blob: bea_blob,
            settings: { speed: 2 },
          },
        ],
      },
    });
    const conversion = convert_and_validate(state, ada_id);
    expect({
      meetings: converted_records(conversion, meetings_store_name),
      custom_styles: converted_records(conversion, custom_styles_store_name),
    }).toEqual({
      meetings: [
        {
          meeting_kind: "meet_otis",
          wrapped: true,
          created_at: conversation_created_at,
          turns: [meeting_turn("meeting_turn_one", false), meeting_turn("meeting_turn_two", true)],
        },
      ],
      custom_styles: [
        {
          style_id: "style_ada",
          world_id: "world_one",
          display_name: "Style of Ada",
          created_at: turn_created_at,
          image_blob: ada_blob,
          settings: { speed: 1 },
        },
      ],
    });
  });

  test("The tool results of the picked record's kept turns come with the records of the personal data database.", () => {
    const tool_results = [
      { turn_id: "turn_one", tool_use_id: "use_one", tool_name: "tool_one", result: { outcome: "ok", record: { value: 1 } } },
      {
        turn_id: "turn_one",
        tool_use_id: "use_two",
        tool_name: "tool_two",
        result: { outcome: "error", status: "failed", detail: "reason" },
      },
      { turn_id: "turn_bea", tool_use_id: "use_three", tool_name: "tool_one", result: { outcome: "ok", record: {} } },
    ];
    const state = otis_1_state({
      object_stores: {
        [conversations_store_name]: [
          otis_1_conversation({ user_id: ada_id, conversation_id: "conversation_ada", turns: [kept_turn("turn_one")] }),
          otis_1_conversation({ user_id: bea_id, conversation_id: "conversation_bea", turns: [kept_turn("turn_bea")] }),
        ],
        [tool_results_store_name]: tool_results,
      },
    });
    const carried = converted_records(convert_and_validate(state, ada_id), tool_results_store_name) as Array<{
      turn_id: string;
    }>;
    expect(sorted_by_field(carried.filter((record) => record.turn_id === "turn_one"), "tool_use_id")).toEqual(
      tool_results.slice(0, 2),
    );
  });

  test("The whole usage ledger comes with the records of the personal data database.", async () => {
    const ledger_record = (message_id: string, conversation_id?: string): Record<string, unknown> => ({
      recorded_at: sample_timestamp,
      purpose: "turn",
      ...(conversation_id === undefined ? {} : { conversation_id }),
      round: 1,
      model: "model_one",
      message_id,
      usage: { input_tokens: 1, output_tokens: 2 },
    });
    const state = otis_1_state({
      local_storage: {
        [otis_1_usage_records_key]: JSON.stringify([
          ledger_record("message_ada", "conversation_ada"),
          ledger_record("message_bea", "conversation_bea"),
          ledger_record("message_without_conversation"),
        ]),
      },
    });
    await restore_otis_1_backup(state, restore_session(ada_id));
    expect(read_usage_records().map((record) => record.message_id)).toEqual([
      "message_ada",
      "message_bea",
      "message_without_conversation",
    ]);
  });

  test("The technical configuration entries are carried as they are.", () => {
    const otis_1_entries: Record<string, string> = {
      "thinking_machines.cache_enabled": "false",
      "thinking_machines.cache_TTL": "5m",
      "thinking_machines.otis_model": "claude-sonnet-5",
      "thinking_machines.otis_reasoning_effort": "low",
      "thinking_machines.model_selection_revealed": "true",
    };
    const state = otis_1_state({ local_storage: otis_1_entries });
    const carried = convert_and_validate(state, ada_id).state.local_storage;
    expect({
      [cache_enabled_storage_key]: carried[cache_enabled_storage_key],
      [cache_TTL_storage_key]: carried[cache_TTL_storage_key],
      [otis_model_storage_key]: carried[otis_model_storage_key],
      [otis_reasoning_effort_storage_key]: carried[otis_reasoning_effort_storage_key],
      [model_selection_revealed_storage_key]: carried[model_selection_revealed_storage_key],
    }).toEqual({
      [cache_enabled_storage_key]: "false",
      [cache_TTL_storage_key]: "5m",
      [otis_model_storage_key]: "claude-sonnet-5",
      [otis_reasoning_effort_storage_key]: "low",
      [model_selection_revealed_storage_key]: "true",
    });
  });

  test("A turn that never received its reply is deleted.", () => {
    const state = otis_1_state({
      object_stores: {
        [conversations_store_name]: [
          otis_1_conversation({
            user_id: ada_id,
            conversation_id: "conversation_ada",
            turns: [kept_turn("turn_kept"), turn_awaiting_reply("turn_waiting"), turn_without_stored_reply("turn_unanswered")],
          }),
        ],
      },
    });
    expect(converted_turn_ids(convert_and_validate(state, ada_id))).toEqual(["turn_kept"]);
  });

  test("A turn that ended in a failure is deleted.", () => {
    const state = otis_1_state({
      object_stores: {
        [conversations_store_name]: [
          otis_1_conversation({
            user_id: ada_id,
            conversation_id: "conversation_ada",
            turns: [kept_turn("turn_kept"), failed_turn("turn_failed")],
          }),
        ],
      },
    });
    expect(converted_turn_ids(convert_and_validate(state, ada_id))).toEqual(["turn_kept"]);
  });

  test("The conversion notice counts the deleted turns per conversation.", () => {
    const state = otis_1_state({
      object_stores: {
        [conversations_store_name]: [
          otis_1_conversation({
            user_id: ada_id,
            conversation_id: "conversation_titled",
            title: "Titled conversation",
            created_at: conversation_created_at,
            turns: [
              kept_turn("turn_kept"),
              turn_awaiting_reply("turn_waiting"),
              turn_without_stored_reply("turn_unanswered"),
              failed_turn("turn_failed"),
            ],
          }),
          otis_1_conversation({
            user_id: ada_id,
            conversation_id: "conversation_untitled",
            created_at: turn_created_at,
            turns: [kept_turn("turn_other_kept"), failed_turn("turn_other_failed")],
          }),
        ],
      },
    });
    expect(sorted_by_field(convert_and_validate(state, ada_id).conversion_notice.conversations, "created_at")).toEqual([
      {
        title: "Titled conversation",
        created_at: conversation_created_at,
        never_answered_turn_count: 2,
        failed_turn_count: 1,
        replaced_intent_id: null,
      },
      {
        title: null,
        created_at: turn_created_at,
        never_answered_turn_count: 0,
        failed_turn_count: 1,
        replaced_intent_id: null,
      },
    ]);
  });

  test("A conversation whose intent id Otis 2 does not know continues as `discuss`.", () => {
    const state = otis_1_state({
      object_stores: {
        [conversations_store_name]: [
          otis_1_conversation({
            user_id: ada_id,
            conversation_id: "conversation_known",
            intent_id: "learn_about",
            turns: [kept_turn("turn_one")],
          }),
          otis_1_conversation({
            user_id: ada_id,
            conversation_id: "conversation_unknown",
            intent_id: "brainstorm",
            turns: [kept_turn("turn_two")],
          }),
        ],
      },
    });
    const intent_ids = (
      sorted_by_field(converted_records(convert_and_validate(state, ada_id), conversations_store_name), "conversation_id") as Array<{
        conversation_id: string;
        intent_id: string;
      }>
    ).map((conversation) => [conversation.conversation_id, conversation.intent_id]);
    expect(intent_ids).toEqual([
      ["conversation_known", "learn_about"],
      ["conversation_unknown", "discuss"],
    ]);
  });

  test("For a conversation whose intent id Otis 2 does not know, the conversion notice names the conversation with the original id.", () => {
    const state = otis_1_state({
      object_stores: {
        [conversations_store_name]: [
          otis_1_conversation({
            user_id: ada_id,
            conversation_id: "conversation_unknown",
            intent_id: "brainstorm",
            title: "Brainstorming conversation",
            turns: [kept_turn("turn_one")],
          }),
        ],
      },
    });
    expect(convert_and_validate(state, ada_id).conversion_notice.conversations).toMatchObject([
      { title: "Brainstorming conversation", created_at: conversation_created_at, replaced_intent_id: "brainstorm" },
    ]);
  });

  test("A prompt typed and never sent is not carried; the conversion notice shows its text.", () => {
    const draft = "a prompt typed and never sent";
    const state = otis_1_state({
      local_storage: { [otis_1_session_state_key(ada_id)]: JSON.stringify({ turn_draft: draft }) },
    });
    const conversion = convert_and_validate(state, ada_id);
    expect({
      carried: JSON.stringify(conversion.state).includes(draft),
      text_in_the_notice: conversion.conversion_notice.unsent_draft,
    }).toEqual({ carried: false, text_in_the_notice: draft });
  });

  test("The onboarding completion flag is set when Otis 1 showed the person Home.", async () => {
    const state = otis_1_state({
      local_storage: { [otis_1_session_state_key(ada_id)]: JSON.stringify({ folded_category_ids: ["category_one"] }) },
    });
    await restore_otis_1_backup(state, restore_session(ada_id));
    expect(read_onboarding_completion_flag()).toBe(true);
  });

  test("An onboarding left unfinished resumes at its step.", async () => {
    const steps_after_the_first = ["appearance", "visual_representation", "welcome", "meet_otis"];
    const routes: Record<string, unknown> = {};
    for (const step of steps_after_the_first) {
      await clear_all_storage();
      write_stored_api_key("api_key_entered_in_otis_2");
      const state = otis_1_state({
        local_storage: { [otis_1_session_state_key(ada_id)]: JSON.stringify({ onboarding_resume_step: step }) },
      });
      await restore_otis_1_backup(state, restore_session(ada_id));
      routes[step] = determine_initial_route();
    }
    expect(routes).toEqual(
      Object.fromEntries(steps_after_the_first.map((step) => [step, { name: "onboarding", step }])),
    );
  });

  test("The API key never crosses; the person enters it in Otis 2.", async () => {
    const api_key = "otis_1_api_key_value";
    const state = otis_1_state({
      users: [
        otis_1_user(ada_id, "Ada", { api_key, anthropic_api_key: api_key }),
        otis_1_user(bea_id, "Bea"),
      ],
      local_storage: {
        "thinking_machines.anthropic_api_key": api_key,
        "thinking_machines.api_key": api_key,
      },
    });
    const carried = JSON.stringify(convert_and_validate(state, ada_id).state).includes(api_key);
    await restore_otis_1_backup(state, restore_session(ada_id));
    expect({ carried, stored_api_key: read_stored_api_key(), first_route: determine_initial_route() }).toEqual({
      carried: false,
      stored_api_key: null,
      first_route: { name: "technical_config" },
    });
  });

  test("An archive of format version 1 without the roster is refused with a sentence that says so", async () => {
    write_language("deutsch");
    await write_person_information("information before the restore");
    const before = JSON.stringify(await snapshot_storage());
    const session = restore_session();
    let refusal: unknown;
    try {
      await restore_from_backup_file(await otis_1_backup_file(otis_1_state_without_roster()), session.dialogs);
    } catch (caught) {
      refusal = caught;
    }
    expect({
      refused_as_an_otis_1_backup: refusal instanceof Otis_1_backup_error,
      sentence_names_the_roster: refusal instanceof Error && /roster/.test(refusal.message),
      nothing_was_asked: session.offered_rosters.length + session.reviewed_notices.length + session.overwrite_questions.length,
      nothing_changed: JSON.stringify(await snapshot_storage()) === before,
    }).toEqual({
      refused_as_an_otis_1_backup: true,
      sentence_names_the_roster: true,
      nothing_was_asked: 0,
      nothing_changed: true,
    });
  });
});
