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
  type Conversion_notice,
  type Conversion_outcome,
  type Otis_1_user_record,
} from "@src/backup/otis_1_converter";
import { read_all_object_stores } from "@src/backup/persisted_state_transfer";
import { restore_from_backup_file, type Restore_dialogs, type Restore_outcome } from "@src/backup/restore_backup";
import { read_browser_log_as_markdown } from "@src/diagnostics/browser_log_store";
import { set_logging_enabled } from "@src/diagnostics/otis_log";
import { default_code_font_id, default_reading_font_id, default_size_id } from "@src/fonts/font_catalog";
import { determine_initial_route } from "@src/initial_route";
import { default_locale_id } from "@src/localisation/locale";
import { set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { create_category, read_all_categories } from "@src/storage/conversation_category_store";
import {
  append_turn_step,
  create_conversation,
  mark_turn_revealed,
  read_all_conversations,
  read_conversation_by_id,
  type Stored_conversation,
  type Stored_turn,
} from "@src/storage/conversation_store";
import { build_custom_style_record, put_custom_style, read_all_custom_styles } from "@src/storage/custom_style_store";
import { Database_upgrade_refused } from "@src/storage/database_upgrade_refusal";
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
  run_version_change,
  tool_results_store_name,
} from "@src/storage/indexed_db";
import {
  append_meeting_turn_step,
  read_meeting,
  type Stored_meeting,
  type Stored_meeting_turn,
} from "@src/storage/meeting_store";
import { install_native_fetch_pair_upgrade_handler } from "@src/storage/native_fetch_pair_upgrade";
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
  converter_calls: [] as Array<{ converted_state: Persisted_state }>,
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
      restore_path_log.converter_calls.push({ converted_state: conversion.state });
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

const allowed_file_outside_the_seam = "src/backup/persisted_state_transfer.ts";
const allowed_directories_outside_the_seam = ["src/diagnostics/", "src/dev/"];

// A property name alone cannot tell a Map from an object store, so a file only counts when it also names a browser storage API.
function files_outside_the_seam_using(member_names: ReadonlySet<string>): string[] {
  return parsed_source_files()
    .filter((file) => !file.path.startsWith("src/storage/seam/"))
    .filter((file) => file.path !== allowed_file_outside_the_seam)
    .filter((file) => !allowed_directories_outside_the_seam.some((directory) => file.path.startsWith(directory)))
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
  // The ledger cases plant different corruptions, a wrong shape and text that is no JSON, so the seam's JSON read is tested both ways.
  {
    name: "read_usage_records",
    plant: () => window.localStorage.setItem(usage_records_storage_key, "[{}]"),
    run: () => read_usage_records(),
  },
  {
    name: "append_usage_record",
    plant: () => window.localStorage.setItem(usage_records_storage_key, "{not json"),
    run: () => append_usage_record(sample_usage_record),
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
const write_cases: Write_case[] = [
  // The one case that reaches write_JSON_entry; the other cases reach mutate_JSON_entry or the record writes.
  {
    name: "folded categories",
    attempt: () => set_category_folded("", true),
    read_back: read_folded_categories,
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
  // The two JSON entries are malformed in different ways, a JSON value of the wrong shape and text that is no JSON, so the seam's unvaulted JSON read is tested both ways.
  {
    name: "expert worlds",
    key: expert_world_ids_storage_key,
    malformed_value: '{"world_one":true}',
    read: read_expert_world_ids,
    default_value: [],
  },
  {
    name: "folded categories",
    key: folded_categories_storage_key,
    malformed_value: "{ this is not JSON",
    read: read_folded_categories,
    default_value: [],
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
const otis_1_api_key_storage_key = "thinking_machines.anthropic_api_key";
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

function observe_the_effects_of_a_conversion(): { storage_calls: number } {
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
  convert_from_otis_1_backup(state, ada_id);
  return { storage_calls: storage_spies.reduce((total, spy) => total + spy.mock.calls.length, 0) };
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

const expected_conversion_effects = { storage_calls: 0 };

const expected_ordinary_restore_path = {
  steps: ["store_set_check", "validators", "conversion_notice", "overwrite_question", "one_transaction"],
  validated_state_is_the_converted_state: true,
  checked_store_names_are_the_converted_ones: true,
  the_one_transaction_spans_every_store: true,
  restored_conversation_ids: ["conversation_ada"],
};

const expected_routes_that_know_otis_1 = {
  files_naming_an_otis_1_storage_key: ["src/backup/otis_1_converter.ts"],
  files_calling_the_conversion: ["src/backup/otis_1_converter.ts", "src/backup/restore_backup.ts"],
};

const personal_data_database_name = "otis_dio_personal_data";
// The database version of the upgrade handler that moves the native fetch pairs; a build before it stored its data at the version below.
const native_fetch_pair_upgrade_version = 2;
const fetched_URL = "https://example.test/notes/quiet_universe";
const second_fetched_URL = "https://example.test/notes/listening";
const fetched_title = "Notes on a Quiet Universe";
const fetched_text = "The sky is quiet.\n\nThese notes take the silence as data.";
const second_fetched_text = "Listen for waste heat, slow probes, and the air of other worlds.";
const fetched_PDF_bytes = "JVBERi0xLjcKJeLjz9MKMSAwIG9iago8PC9UeXBlL0NhdGFsb2cvUGFnZXMgMiAwIFI+PgplbmRvYmoK";

// The application opens the personal data database at database_version through open_personal_data_database. This opens it at any version and runs the version-change step the same way: the first failure is recorded, aborts the version-change transaction, and rejects the open.
function open_at_version(version: number): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open_request = indexedDB.open(personal_data_database_name, version);
    let version_change_failure: unknown;
    open_request.onupgradeneeded = (event) => {
      run_version_change({
        open_request,
        stored_version: event.oldVersion,
        opened_version: version,
        record_failure_and_abort: (error) => {
          if (version_change_failure !== undefined) return;
          version_change_failure = error;
          open_request.transaction?.abort();
        },
      });
    };
    open_request.onsuccess = () => resolve(open_request.result);
    open_request.onerror = () => reject(version_change_failure ?? open_request.error);
  });
}

// Writes the records underneath the seam into a database at the version below the upgrade's, as a build before the custom web_fetch stored them.
async function store_before_the_upgrade(records: { conversations?: unknown[]; meetings?: unknown[] }): Promise<void> {
  const database = await open_at_version(native_fetch_pair_upgrade_version - 1);
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction([conversations_store_name, meetings_store_name], "readwrite");
      for (const record of records.conversations ?? []) transaction.objectStore(conversations_store_name).put(record);
      for (const record of records.meetings ?? []) transaction.objectStore(meetings_store_name).put(record);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

interface Stored_database {
  version: number;
  object_stores: Record<string, unknown[]>;
}

// The stored version and every record, read underneath the seam through an open that names no version, which attaches to the database at whatever version it holds.
async function read_stored_database(): Promise<Stored_database> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const open_request = indexedDB.open(personal_data_database_name);
    open_request.onsuccess = () => resolve(open_request.result);
    open_request.onerror = () => reject(open_request.error);
  });
  try {
    const object_stores: Record<string, unknown[]> = {};
    for (const store_name of Array.from(database.objectStoreNames)) {
      object_stores[store_name] = await new Promise<unknown[]>((resolve, reject) => {
        const request = database.transaction(store_name, "readonly").objectStore(store_name).getAll();
        request.onsuccess = () => resolve(request.result as unknown[]);
        request.onerror = () => reject(request.error);
      });
    }
    return { version: database.version, object_stores };
  } finally {
    database.close();
  }
}

// Opens the database at the version of the upgrade, with the handler registered as src/main.ts registers it, and answers the failure, or undefined when the upgrade completed.
async function failure_of_the_upgrade(version: number = native_fetch_pair_upgrade_version): Promise<unknown> {
  install_native_fetch_pair_upgrade_handler();
  try {
    (await open_at_version(version)).close();
    return undefined;
  } catch (failure) {
    return failure;
  }
}

async function conversation_after_the_upgrade(conversation: Record<string, unknown>): Promise<Stored_conversation> {
  await store_before_the_upgrade({ conversations: [conversation] });
  const failure = await failure_of_the_upgrade();
  if (failure !== undefined) throw failure;
  return (await read_stored_database()).object_stores[conversations_store_name]?.[0] as Stored_conversation;
}

// The JSON text of the stored data before and after the upgrade, so a record that stays as it is can be checked byte for byte.
async function stored_data_text_around_the_upgrade(records: {
  conversations?: unknown[];
  meetings?: unknown[];
}): Promise<{ before: string; after: string; failure: unknown }> {
  await store_before_the_upgrade(records);
  const before = JSON.stringify((await read_stored_database()).object_stores);
  const failure = await failure_of_the_upgrade();
  return { before, after: JSON.stringify((await read_stored_database()).object_stores), failure };
}

interface Upgrade_halt_observation {
  halted_with_a_storage_failure: boolean;
  storage_failure_notice_shown: boolean;
  notice_shows_the_failure: boolean;
  application_content_replaced: boolean;
  nothing_written: boolean;
}

async function observe_upgrade_halt(messages: unknown[]): Promise<Upgrade_halt_observation> {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await clear_all_storage();
  await store_before_the_upgrade({
    conversations: [stored_conversation("conversation_one", [stored_turn("turn_one", messages)])],
  });
  const application_root = document.createElement("div");
  application_root.append(document.createElement("main"));
  install_storage_failure_halt(application_root);
  // The stored version is part of the text, so a halt that raised it would count as a write.
  const before = JSON.stringify(await read_stored_database());
  const failure = await failure_of_the_upgrade();
  return {
    halted_with_a_storage_failure: failure instanceof Storage_failure,
    storage_failure_notice_shown: storage_failure_notice_was_rendered(),
    notice_shows_the_failure:
      failure instanceof Error && application_root.querySelector("pre")?.textContent === failure.message,
    application_content_replaced: application_root.querySelector("main") === null,
    nothing_written: JSON.stringify(await read_stored_database()) === before,
  };
}

const complete_upgrade_halt: Upgrade_halt_observation = {
  halted_with_a_storage_failure: true,
  storage_failure_notice_shown: true,
  notice_shows_the_failure: true,
  application_content_replaced: true,
  nothing_written: true,
};

// The stored shapes keep the key order the validators build, which is the order the application writes, so a record put back through a validator is comparable byte for byte.
function stored_conversation(conversation_id: string, turns: unknown[]): Record<string, unknown> {
  return {
    conversation_id,
    intent_id: "discuss",
    created_at: conversation_created_at,
    conversation_opening: sample_opening,
    turns,
  };
}

function stored_turn(turn_id: string, messages: unknown[]): Record<string, unknown> {
  return {
    turn_id,
    intent_id: "discuss",
    user_prompt: `prompt of ${turn_id}`,
    turn_status: "complete",
    created_at: turn_created_at,
    messages,
    message_id: `message of ${turn_id}`,
  };
}

function stored_meeting(turns: unknown[]): Record<string, unknown> {
  return { meeting_kind: "meet_otis", wrapped: false, created_at: conversation_created_at, turns };
}

function stored_meeting_turn(turn_id: string, messages: unknown[]): Record<string, unknown> {
  return {
    turn_id,
    user_message: `message of ${turn_id}`,
    wraps: false,
    created_at: turn_created_at,
    messages,
    message_id: `message id of ${turn_id}`,
  };
}

function user_message(text: string): Record<string, unknown> {
  return user_message_of([{ type: "text", text }]);
}

function user_message_of(content: unknown[]): Record<string, unknown> {
  return { role: "user", content };
}

function assistant_message(content: unknown[]): Record<string, unknown> {
  return { role: "assistant", content };
}

function text_content(text: string): Record<string, unknown> {
  return { type: "text", text };
}

function text_source(data: unknown): Record<string, unknown> {
  return { type: "text", media_type: "text/plain", data };
}

function PDF_source(data: string): Record<string, unknown> {
  return { type: "base64", media_type: "application/pdf", data };
}

function native_fetch_call(id: string, url: string = fetched_URL): Record<string, unknown> {
  return { type: "server_tool_use", id, name: "web_fetch", input: { url } };
}

// As the native web_fetch returned it in a response, which the tool loop stored verbatim.
function native_fetch_result(
  tool_use_id: string,
  parts: { url?: string; source?: Record<string, unknown> } = {},
): Record<string, unknown> {
  return {
    type: "web_fetch_tool_result",
    tool_use_id,
    content: {
      type: "web_fetch_result",
      url: parts.url ?? fetched_URL,
      retrieved_at: "2026-10-12T09:14:03Z",
      content: { type: "document", source: parts.source ?? text_source(fetched_text), title: fetched_title, citations: null },
    },
  };
}

// As the tool loop stores a call of the custom web_fetch and its result (drive_tool_loop).
function custom_fetch_call(id: string, url: string = fetched_URL): Record<string, unknown> {
  return { type: "tool_use", id, name: "web_fetch", input: { url } };
}

function custom_fetch_result(tool_use_id: string, content: string, is_error = false): Record<string, unknown> {
  return { type: "tool_result", tool_use_id, content, is_error };
}

function page_result_text(url: string, text: string): string {
  return `Title: ${fetched_title}\nURL: ${url}\n\n${text}`;
}

const thinking_content = { type: "thinking", thinking: "", signature: "signature_of_the_turn" };
const native_search_call = {
  type: "server_tool_use",
  id: "srvtoolu_search",
  name: "web_search",
  input: { query: "quiet universe" },
};
const native_search_result = {
  type: "web_search_tool_result",
  tool_use_id: "srvtoolu_search",
  content: [
    { type: "web_search_result", title: "A result", url: "https://example.test/result", encrypted_content: "sealed", page_age: null },
  ],
};
const fetch_request = user_message(`Please read ${fetched_URL}`);

describe("Data and storage", () => {
  test("Every localStorage key starts with the storage prefix `otis_dio_`.", async () => {
    expect(await observe_local_storage_keys()).toEqual({ keys_were_written: true, keys_without_the_prefix: [] });
  });

  test("Every IndexedDB database name starts with the storage prefix `otis_dio_`.", async () => {
    expect(await observe_database_names()).toEqual({ both_databases_exist: true, names_without_the_prefix: [] });
  });
});

describe("The storage seam", () => {
  test("Every read of personal data passes through one layer, the storage seam, in `src/storage/seam/`; the Backup restore, the diagnostics log and the dev tools are the only readers outside it.", () => {
    expect(files_outside_the_seam_using(reading_member_names)).toEqual([]);
  });

  test("Every write of personal data passes through one layer, the storage seam, in `src/storage/seam/`; the Backup restore, the diagnostics log and the dev tools are the only writers outside it.", () => {
    expect(files_outside_the_seam_using(writing_member_names)).toEqual([]);
  });

  test("The storage seam checks every value on every read.", async () => {
    expect(await observe_read_outcomes()).toEqual(
      Object.fromEntries(corrupt_cases.map((corrupt_case) => [corrupt_case.name, "Storage_failure"])),
    );
  });

  test("The storage seam checks every structured value on every write, so a value can only be written in a shape it can be read back in", async () => {
    expect(await observe_write_outcomes()).toEqual(
      Object.fromEntries(write_cases.map((write_case) => [write_case.name, "refused"])),
    );
  });

  test("A stored turn keeps its request size when its conversation is written again, and a turn stored without a request size stays without one.", async () => {
    const conversation_id = "conversation_one";
    const turn_without_request_size = kept_turn("turn_without_request_size");
    // Ready to reveal, because mark_turn_revealed writes the conversation only for such a turn.
    const turn_with_request_size: Stored_turn = {
      ...kept_turn("turn_with_request_size", "ready_to_reveal"),
      request_tokens: 123456,
    };
    await create_conversation({ conversation_id, intent_id: "discuss", conversation_opening: sample_opening });
    await run_storage_transaction_steps({
      store_names: [conversations_store_name],
      steps: [
        append_turn_step(conversation_id, turn_without_request_size),
        append_turn_step(conversation_id, turn_with_request_size),
      ],
    });
    // toStrictEqual, because toEqual does not tell an absent request_tokens from one that holds undefined.
    expect((await read_conversation_by_id(conversation_id))?.turns).toStrictEqual([
      turn_without_request_size,
      turn_with_request_size,
    ]);
    await mark_turn_revealed(conversation_id, turn_with_request_size.turn_id);
    expect((await read_conversation_by_id(conversation_id))?.turns).toStrictEqual([
      turn_without_request_size,
      { ...turn_with_request_size, turn_status: "complete" },
    ]);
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

describe("The database version", () => {
  test("Stored data whose version lacks an upgrade handler is refused, and nothing is changed.", async () => {
    await store_before_the_upgrade({
      conversations: [
        stored_conversation("conversation_one", [
          stored_turn("turn_one", [
            fetch_request,
            assistant_message([native_fetch_call("srvtoolu_one"), native_fetch_result("srvtoolu_one")]),
          ]),
        ]),
      ],
    });
    const before = JSON.stringify(await read_stored_database());
    // The version above the native fetch pair handler's has no upgrade handler.
    const failure = await failure_of_the_upgrade(native_fetch_pair_upgrade_version + 1);
    expect({
      refused: failure instanceof Database_upgrade_refused,
      nothing_changed: JSON.stringify(await read_stored_database()) === before,
    }).toEqual({ refused: true, nothing_changed: true });
  });

  test("A native fetch pair becomes a custom fetch pair, as `drive_tool_loop` stores a call of the custom `web_fetch` and its result", async () => {
    const conversation = stored_conversation("conversation_one", [
      stored_turn("turn_one", [
        fetch_request,
        assistant_message([
          thinking_content,
          text_content("I'll fetch that page."),
          native_fetch_call("srvtoolu_one"),
          native_fetch_result("srvtoolu_one"),
          text_content("The page takes the silence as data."),
        ]),
      ]),
    ]);
    const upgraded = await conversation_after_the_upgrade(conversation);
    expect({ version: (await read_stored_database()).version, messages: upgraded.turns[0]?.messages }).toStrictEqual({
      version: native_fetch_pair_upgrade_version,
      messages: [
        fetch_request,
        assistant_message([thinking_content, text_content("I'll fetch that page."), custom_fetch_call("srvtoolu_one")]),
        user_message_of([custom_fetch_result("srvtoolu_one", page_result_text(fetched_URL, fetched_text))]),
        assistant_message([text_content("The page takes the silence as data.")]),
      ],
    });
  });

  test("A PDF source becomes `PDF content detected.`, as an error, and nothing of the PDF is kept.", async () => {
    const conversation = stored_conversation("conversation_one", [
      stored_turn("turn_one", [
        fetch_request,
        assistant_message([
          native_fetch_call("srvtoolu_one"),
          native_fetch_result("srvtoolu_one", { source: PDF_source(fetched_PDF_bytes) }),
          text_content("The page is a PDF."),
        ]),
      ]),
    ]);
    const upgraded = await conversation_after_the_upgrade(conversation);
    expect({
      messages: upgraded.turns[0]?.messages,
      PDF_bytes_stored: JSON.stringify(await read_stored_database()).includes(fetched_PDF_bytes),
    }).toStrictEqual({
      messages: [
        fetch_request,
        assistant_message([custom_fetch_call("srvtoolu_one")]),
        user_message_of([custom_fetch_result("srvtoolu_one", "PDF content detected.", true)]),
        assistant_message([text_content("The page is a PDF.")]),
      ],
      PDF_bytes_stored: false,
    });
  });

  test("Every native fetch pair of a turn becomes a custom fetch pair.", async () => {
    const conversation = stored_conversation("conversation_one", [
      stored_turn("turn_one", [
        fetch_request,
        assistant_message([
          text_content("First the notes."),
          native_fetch_call("srvtoolu_one"),
          native_fetch_result("srvtoolu_one"),
          text_content("Then the page they point to."),
          native_fetch_call("srvtoolu_two", second_fetched_URL),
          native_fetch_result("srvtoolu_two", { url: second_fetched_URL, source: text_source(second_fetched_text) }),
          text_content("Both pages agree."),
        ]),
      ]),
    ]);
    const upgraded = await conversation_after_the_upgrade(conversation);
    expect(upgraded.turns[0]?.messages).toStrictEqual([
      fetch_request,
      assistant_message([text_content("First the notes."), custom_fetch_call("srvtoolu_one")]),
      user_message_of([custom_fetch_result("srvtoolu_one", page_result_text(fetched_URL, fetched_text))]),
      assistant_message([text_content("Then the page they point to."), custom_fetch_call("srvtoolu_two", second_fetched_URL)]),
      user_message_of([
        custom_fetch_result("srvtoolu_two", page_result_text(second_fetched_URL, second_fetched_text)),
      ]),
      assistant_message([text_content("Both pages agree.")]),
    ]);
  });

  test("Several calls in a row and then their results become one assistant message ending with their `tool_use` blocks and one user message with their `tool_result` blocks.", async () => {
    const conversation = stored_conversation("conversation_one", [
      stored_turn("turn_one", [
        fetch_request,
        assistant_message([
          native_fetch_call("srvtoolu_one"),
          native_fetch_call("srvtoolu_two", second_fetched_URL),
          native_fetch_result("srvtoolu_two", { url: second_fetched_URL, source: text_source(second_fetched_text) }),
          native_fetch_result("srvtoolu_one"),
          text_content("Both pages agree."),
        ]),
      ]),
    ]);
    const upgraded = await conversation_after_the_upgrade(conversation);
    expect(upgraded.turns[0]?.messages).toStrictEqual([
      fetch_request,
      assistant_message([custom_fetch_call("srvtoolu_one"), custom_fetch_call("srvtoolu_two", second_fetched_URL)]),
      user_message_of([
        custom_fetch_result("srvtoolu_two", page_result_text(second_fetched_URL, second_fetched_text)),
        custom_fetch_result("srvtoolu_one", page_result_text(fetched_URL, fetched_text)),
      ]),
      assistant_message([text_content("Both pages agree.")]),
    ]);
  });

  test("The upgrade handler of database version 2 moves every stored turn of every conversation and of the meeting.", async () => {
    const messages_with_a_pair = [
      fetch_request,
      assistant_message([
        native_fetch_call("srvtoolu_one"),
        native_fetch_result("srvtoolu_one"),
        text_content("The page takes the silence as data."),
      ]),
    ];
    await store_before_the_upgrade({
      conversations: [
        stored_conversation("conversation_one", [stored_turn("turn_one", messages_with_a_pair)]),
        stored_conversation("conversation_two", [stored_turn("turn_two", messages_with_a_pair)]),
      ],
      meetings: [stored_meeting([stored_meeting_turn("meeting_turn_one", messages_with_a_pair)])],
    });
    const failure = await failure_of_the_upgrade();
    const stored = await read_stored_database();
    const conversations = stored.object_stores[conversations_store_name] as Stored_conversation[];
    const meetings = stored.object_stores[meetings_store_name] as Stored_meeting[];
    const moved_messages = [
      fetch_request,
      assistant_message([custom_fetch_call("srvtoolu_one")]),
      user_message_of([custom_fetch_result("srvtoolu_one", page_result_text(fetched_URL, fetched_text))]),
      assistant_message([text_content("The page takes the silence as data.")]),
    ];
    expect({
      failure,
      conversation_messages: conversations.map((conversation) => conversation.turns[0]?.messages),
      meeting_messages: meetings.map((meeting) => meeting.turns[0]?.messages),
    }).toStrictEqual({
      failure: undefined,
      conversation_messages: [moved_messages, moved_messages],
      meeting_messages: [moved_messages],
    });
  });

  test("Every other block and every turn without a native fetch pair are left exactly as they are, and a record without a native fetch pair is not written.", async () => {
    const turn_without_a_pair = stored_turn("turn_one", [
      fetch_request,
      assistant_message([
        thinking_content,
        native_search_call,
        native_search_result,
        text_content("The search found the notes."),
      ]),
      { role: "assistant", content: "A reply as one string." },
    ]);
    const conversation_without_a_pair = stored_conversation("conversation_without_a_pair", [turn_without_a_pair]);
    const conversation_with_a_pair = stored_conversation("conversation_with_a_pair", [
      turn_without_a_pair,
      stored_turn("turn_two", [
        fetch_request,
        assistant_message([
          native_search_call,
          native_search_result,
          native_fetch_call("srvtoolu_one"),
          native_fetch_result("srvtoolu_one"),
          text_content("The page takes the silence as data."),
        ]),
      ]),
    ]);
    await store_before_the_upgrade({ conversations: [conversation_without_a_pair, conversation_with_a_pair] });
    const written_conversation_ids: unknown[] = [];
    const original_put = IDBObjectStore.prototype.put;
    // Only records which conversations the upgrade puts; every put still runs the original.
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (
      this: IDBObjectStore,
      value: unknown,
      key?: IDBValidKey,
    ) {
      if (this.name === conversations_store_name) {
        written_conversation_ids.push((value as { conversation_id?: unknown }).conversation_id);
      }
      return key === undefined ? original_put.call(this, value) : original_put.call(this, value, key);
    });
    const failure = await failure_of_the_upgrade();
    const upgraded_conversations = (await read_stored_database()).object_stores[conversations_store_name] as Record<
      string,
      unknown
    >[];
    expect({
      failure,
      written_conversation_ids,
      conversation_without_a_pair: JSON.stringify(
        upgraded_conversations.find((record) => record.conversation_id === "conversation_without_a_pair"),
      ),
      conversation_with_a_pair: JSON.stringify(
        upgraded_conversations.find((record) => record.conversation_id === "conversation_with_a_pair"),
      ),
    }).toStrictEqual({
      failure: undefined,
      written_conversation_ids: ["conversation_with_a_pair"],
      conversation_without_a_pair: JSON.stringify(conversation_without_a_pair),
      conversation_with_a_pair: JSON.stringify({
        ...conversation_with_a_pair,
        turns: [
          turn_without_a_pair,
          stored_turn("turn_two", [
            fetch_request,
            assistant_message([native_search_call, native_search_result, custom_fetch_call("srvtoolu_one")]),
            user_message_of([custom_fetch_result("srvtoolu_one", page_result_text(fetched_URL, fetched_text))]),
            assistant_message([text_content("The page takes the silence as data.")]),
          ]),
        ],
      }),
    });
  });

  test("A pair of the custom `web_fetch` is left exactly as it is.", async () => {
    const stored = await stored_data_text_around_the_upgrade({
      conversations: [
        stored_conversation("conversation_one", [
          stored_turn("turn_one", [
            fetch_request,
            assistant_message([text_content("I'll fetch that page."), custom_fetch_call("toolu_one")]),
            user_message_of([custom_fetch_result("toolu_one", page_result_text(fetched_URL, fetched_text))]),
            assistant_message([text_content("The page takes the silence as data.")]),
          ]),
        ]),
      ],
    });
    expect({ failure: stored.failure, unchanged: stored.after === stored.before }).toEqual({
      failure: undefined,
      unchanged: true,
    });
  });

  test("A call without its result in the same message halts the upgrade as a vault halt does: the upgrade writes nothing, the version included, and the application shows the storage failure notice.", async () => {
    expect(
      await observe_upgrade_halt([
        fetch_request,
        assistant_message([text_content("I'll fetch that page."), native_fetch_call("srvtoolu_one"), text_content("Done.")]),
      ]),
    ).toEqual(complete_upgrade_halt);
  });

  test("A result without its call before it, a block between a call and its result, and a message that cannot be read each halt the upgrade the same way.", async () => {
    expect({
      result_without_its_call_before_it: await observe_upgrade_halt([
        fetch_request,
        assistant_message([native_fetch_result("srvtoolu_one"), native_fetch_call("srvtoolu_one")]),
      ]),
      block_between_a_call_and_its_result: await observe_upgrade_halt([
        fetch_request,
        assistant_message([native_fetch_call("srvtoolu_one"), text_content("Fetching."), native_fetch_result("srvtoolu_one")]),
      ]),
      message_that_is_no_object: await observe_upgrade_halt([fetch_request, "not a message"]),
      page_text_that_is_no_string: await observe_upgrade_halt([
        fetch_request,
        assistant_message([
          native_fetch_call("srvtoolu_one"),
          native_fetch_result("srvtoolu_one", { source: text_source(42) }),
        ]),
      ]),
    }).toEqual({
      result_without_its_call_before_it: complete_upgrade_halt,
      block_between_a_call_and_its_result: complete_upgrade_halt,
      message_that_is_no_object: complete_upgrade_halt,
      page_text_that_is_no_string: complete_upgrade_halt,
    });
  });
});

describe("Restoring an Otis 1 Backup", () => {
  test("The Backup is the only route by which data of Otis 1 enters Otis 2.", () => {
    expect(observe_routes_that_know_otis_1()).toEqual(expected_routes_that_know_otis_1);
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

  test("`convert_from_otis_1_backup` is a pure function", () => {
    expect(observe_the_effects_of_a_conversion()).toEqual(expected_conversion_effects);
  });

  test("The converted state takes the ordinary restore path", async () => {
    expect(await observe_the_ordinary_restore_path()).toEqual(expected_ordinary_restore_path);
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
    const carried = converted_records(convert_and_validate(state, ada_id), tool_results_store_name);
    expect(sorted_by_field(carried, "tool_use_id")).toEqual(tool_results.slice(0, 2));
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

  test("For a conversation whose intent id Otis 2 does not know, the conversion notice names the conversation and carries the original id in its data.", () => {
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
    const api_key_of_otis_1 = "api_key_entered_in_otis_1";
    const state = otis_1_state({ local_storage: { [otis_1_api_key_storage_key]: api_key_of_otis_1 } });
    expect(JSON.stringify(convert_and_validate(state, ada_id).state.local_storage)).not.toContain(api_key_of_otis_1);
    await restore_otis_1_backup(state, restore_session(ada_id));
    expect(determine_initial_route()).toEqual({ name: "technical_config" });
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
