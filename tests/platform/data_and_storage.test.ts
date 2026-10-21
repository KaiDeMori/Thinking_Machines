import "fake-indexeddb/auto";

import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import * as typescript from "typescript";

import { otis_model, otis_reasoning_effort } from "@src/anthropic/anthropic_models";
import type { Message_param, Usage, Web_fetch_tool_result_block } from "@src/anthropic/anthropic_types";
import { Archive_validation_error, assert_archived_state_valid } from "@src/backup/archive_validation";
import { build_backup_archive, parse_backup_archive, type Persisted_state } from "@src/backup/backup_archive";
import { create_backup_download } from "@src/backup/create_backup";
import {
  convert_from_otis_1_backup,
  Otis_1_backup_error,
  type Conversion_notice,
  type Conversion_outcome,
  type Otis_1_user_record,
} from "@src/backup/otis_1_converter";
import { assert_store_sets_match, read_all_object_stores } from "@src/backup/persisted_state_transfer";
import { restore_from_backup_file, type Restore_dialogs, type Restore_outcome } from "@src/backup/restore_backup";
import { database_upgrade_notice_was_rendered, install_database_upgrade_halt } from "@src/database_upgrade_halt";
import { act_on_database_versions, pass_database_version_check } from "@src/database_version_check";
import { append_log_entry_to_browser_store, read_browser_log_as_markdown } from "@src/diagnostics/browser_log_store";
import { set_logging_enabled } from "@src/diagnostics/otis_log";
import { default_code_font_id, default_reading_font_id, default_size_id } from "@src/fonts/font_catalog";
import { determine_initial_route } from "@src/initial_route";
import { default_locale_id } from "@src/localisation/locale";
import { render_context_window_block } from "@src/otis/context_window_mark";
import { render_meeting_note } from "@src/otis/meeting_note";
import { render_message_timestamp_block } from "@src/otis/message_timestamp";
import { reply_text_of_transcript } from "@src/otis/transcript_text";
import { interpret_web_fetch_tool_result } from "@src/otis/web_fetch_tool";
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
import { clear_database_upgrade_handler, Database_upgrade_refused } from "@src/storage/database_upgrade_refusal";
import {
  folded_categories_storage_key,
  read_folded_categories,
  set_category_folded,
} from "@src/storage/folded_categories_store";
import {
  conversation_categories_store_name,
  conversations_of_version_1_store_name,
  conversations_store_name,
  create_copy_store,
  custom_styles_store_name,
  meetings_of_version_1_store_name,
  meetings_store_name,
  notebooks_store_name,
  open_personal_data_database,
  open_personal_data_database_at_stored_version,
  person_information_store_name,
  read_database_versions,
  run_version_change,
  tool_results_store_name,
} from "@src/storage/indexed_db";
import {
  append_meeting_turn_step,
  read_meeting,
  type Stored_meeting,
  type Stored_meeting_turn,
} from "@src/storage/meeting_store";
import {
  install_native_fetch_pair_upgrade_handler,
  move_native_fetch_pairs_of_record,
} from "@src/storage/native_fetch_pair_upgrade";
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
  write_first_startup_language,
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
import { fixed_action_slot } from "@src/ui/fixed_actions";
import { no_visual_representation_id } from "@src/visual_representation/visual_representation_catalog";

const restore_path_log = vi.hoisted(() => ({
  steps: [] as string[],
  converter_calls: [] as Array<{ converted_state: Persisted_state }>,
  moves: [] as Array<{ given_state: Persisted_state; moved_state: Persisted_state }>,
  validated_states: [] as Persisted_state[],
  checked_store_names: [] as string[][],
}));

// The three mocks only record the calls the restore makes and the order they come in; every one of them still runs the original.
vi.mock("@src/backup/otis_1_converter", async (import_original) => {
  const original = await import_original<typeof import("@src/backup/otis_1_converter")>();
  return {
    ...original,
    convert_from_otis_1_backup: vi.fn((state: Persisted_state, user_id: string) => {
      const conversion = original.convert_from_otis_1_backup(state, user_id, { model: "claude-opus-5" });
      restore_path_log.converter_calls.push({ converted_state: conversion.state });
      return conversion;
    }),
  };
});

vi.mock("@src/backup/archive_validation", async (import_original) => {
  const original = await import_original<typeof import("@src/backup/archive_validation")>();
  return {
    ...original,
    move_native_fetch_pairs_of_archived_state: vi.fn((state: Persisted_state) => {
      restore_path_log.steps.push("move");
      const moved_state = original.move_native_fetch_pairs_of_archived_state(state);
      restore_path_log.moves.push({ given_state: state, moved_state });
      return moved_state;
    }),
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

// The build opens the personal data database at its database_version, 1, so no start meets a raise yet. The open passes through to the original; a test of the order of events at a version raise makes it open at the version of a build above, as that build's open would (simulate_a_build_at).
vi.mock("@src/storage/indexed_db", async (import_original) => {
  const original = await import_original<typeof import("@src/storage/indexed_db")>();
  return { ...original, open_personal_data_database: vi.fn(original.open_personal_data_database) };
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
  vi.mocked(open_personal_data_database).mockReset();
  restore_path_log.steps.length = 0;
  restore_path_log.converter_calls.length = 0;
  restore_path_log.moves.length = 0;
  restore_path_log.validated_states.length = 0;
  restore_path_log.checked_store_names.length = 0;
});

afterEach(() => {
  vi.restoreAllMocks();
  clear_storage_failure_handler();
  clear_database_upgrade_handler();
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

// The scans compare their findings with an empty list, so they would also pass over no file at all. The seam's own file, found under the path form the scans filter on, is their canary.
const seam_file_the_scans_must_find = "src/storage/seam/local_storage_seam.ts";

function scanned_source_paths(): string[] {
  return parsed_source_files().map((file) => file.path);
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
  { name: "cache TTL", write: () => write_cache_TTL("1h") },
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
        settings: { model: "claude-opus-5" },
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
      create_conversation({
        conversation_id: "",
        intent_id: "discuss",
        conversation_opening: sample_opening,
        settings: { model: "claude-opus-5" },
      }),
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
    default_value: "5m",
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
  const conversion = convert_from_otis_1_backup(state, user_id, { model: "claude-opus-5" });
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
  convert_from_otis_1_backup(state, ada_id, { model: "claude-opus-5" });
  return { storage_calls: storage_spies.reduce((total, spy) => total + spy.mock.calls.length, 0) };
}

async function observe_the_ordinary_restore_path(): Promise<{
  steps: string[];
  moved_state_is_the_converted_state: boolean;
  validated_state_is_the_moved_state: boolean;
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
  const move = restore_path_log.moves[0];
  const object_store_names = Object.keys(await read_all_object_stores()).sort();
  return {
    steps: [...restore_path_log.steps],
    moved_state_is_the_converted_state: converted_state !== undefined && move?.given_state === converted_state,
    validated_state_is_the_moved_state: move !== undefined && restore_path_log.validated_states[0] === move.moved_state,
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
  steps: ["store_set_check", "move", "validators", "conversion_notice", "overwrite_question", "one_transaction"],
  moved_state_is_the_converted_state: true,
  validated_state_is_the_moved_state: true,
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

// The JSON text of the stores the records stand in, before and after the upgrade, so a record that stays as it is can be checked byte for byte, and the records of the copy stores after it. The upgrade handler creates the copy stores whatever it moves, so the text of the whole database is not the same after it.
async function stored_data_text_around_the_upgrade(records: {
  conversations?: unknown[];
  meetings?: unknown[];
}): Promise<{ before: string; after: string; copy_stores: Record<string, unknown[]>; failure: unknown }> {
  await store_before_the_upgrade(records);
  const before = text_of_the_record_stores(await read_stored_database());
  const failure = await failure_of_the_upgrade();
  const stored = await read_stored_database();
  return { before, after: text_of_the_record_stores(stored), copy_stores: copy_stores_of(stored), failure };
}

function text_of_the_record_stores(stored: Stored_database): string {
  return JSON.stringify([stored.object_stores[conversations_store_name], stored.object_stores[meetings_store_name]]);
}

// The copy stores the database holds, each with its records.
function copy_stores_of(stored: Stored_database): Record<string, unknown[]> {
  return Object.fromEntries(
    Object.entries(stored.object_stores).filter(([store_name]) =>
      [conversations_of_version_1_store_name, meetings_of_version_1_store_name].includes(store_name),
    ),
  );
}

// Records the store and the key of every put issued while run runs; every put still runs the original.
async function puts_issued_while<Result>(
  run: () => Promise<Result>,
): Promise<{ result: Result; puts: Array<[string, unknown]> }> {
  const puts: Array<[string, unknown]> = [];
  const original_put = IDBObjectStore.prototype.put;
  const put_spy = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (
    this: IDBObjectStore,
    value: unknown,
    key?: IDBValidKey,
  ) {
    const key_path = this.keyPath;
    puts.push([this.name, typeof key_path === "string" ? (value as Record<string, unknown>)[key_path] : key]);
    return key === undefined ? original_put.call(this, value) : original_put.call(this, value, key);
  });
  try {
    return { result: await run(), puts };
  } finally {
    put_spy.mockRestore();
  }
}

interface Upgrade_halt_observation {
  halted_with_a_storage_failure: boolean;
  storage_failure_notice_shown: boolean;
  notice_shows_the_failure: boolean;
  application_content_replaced: boolean;
  nothing_written: boolean;
  puts_issued_before_the_halt: string[];
}

type Halting_record = "a_conversation_among_others" | "the_meeting_after_a_moved_conversation";

// The turn that halts stands in a conversation beside one the upgrade handler moves, or in the meeting, which it reads after the conversations, once the moved conversation's puts are issued.
async function observe_upgrade_halt(messages: unknown[], halting_record: Halting_record): Promise<Upgrade_halt_observation> {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await clear_all_storage();
  await store_before_the_upgrade(
    halting_record === "a_conversation_among_others"
      ? {
          conversations: [
            conversation_with_a_native_fetch_pair("conversation_moved"),
            stored_conversation("conversation_halting", [stored_turn("turn_one", messages)]),
          ],
          meetings: [meeting_with_a_native_fetch_pair()],
        }
      : {
          conversations: [conversation_with_a_native_fetch_pair("conversation_moved")],
          meetings: [stored_meeting([stored_meeting_turn("meeting_turn_one", messages)])],
        },
  );
  const application_root = document.createElement("div");
  application_root.append(document.createElement("main"));
  install_storage_failure_halt(application_root);
  // The stored version and the store names are part of the text, so a halt that raised the version or left a copy store behind would count as a write.
  const before = JSON.stringify(await read_stored_database());
  const { result: failure, puts } = await puts_issued_while(() => failure_of_the_upgrade());
  return {
    halted_with_a_storage_failure: failure instanceof Storage_failure,
    storage_failure_notice_shown: storage_failure_notice_was_rendered(),
    notice_shows_the_failure:
      failure instanceof Error && application_root.querySelector("pre")?.textContent === failure.message,
    application_content_replaced: application_root.querySelector("main") === null,
    nothing_written: JSON.stringify(await read_stored_database()) === before,
    puts_issued_before_the_halt: puts.map(([store_name]) => store_name),
  };
}

// A halt in the meeting meets the puts of the moved conversation, into its copy store and back into its own store; which puts a halt among the conversations meets is the handler's own order, which the document leaves open.
function complete_upgrade_halt(halting_record: Halting_record): Upgrade_halt_observation {
  return {
    halted_with_a_storage_failure: true,
    storage_failure_notice_shown: true,
    notice_shows_the_failure: true,
    application_content_replaced: true,
    nothing_written: true,
    puts_issued_before_the_halt:
      halting_record === "the_meeting_after_a_moved_conversation"
        ? [conversations_of_version_1_store_name, conversations_store_name]
        : expect.any(Array),
  };
}

// The text of the storage failure notice and of the diagnostics log after a record halts the update.
async function notice_and_log_of_the_halt(records: {
  conversations?: unknown[];
  meetings?: unknown[];
}): Promise<{ notice: string; log: string }> {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await clear_all_storage();
  await store_before_the_upgrade(records);
  const application_root = document.createElement("div");
  application_root.append(document.createElement("main"));
  install_storage_failure_halt(application_root);
  const log = await log_text_after(() => failure_of_the_upgrade());
  return { notice: application_root.querySelector("pre")?.textContent ?? "", log };
}

// The diagnostics log is off under the test runner. In the mode of the hosted build the halt writes its entry into the browser log store, read back here once an entry written after it has landed.
async function log_text_after(run: () => Promise<unknown>): Promise<string> {
  vi.stubEnv("MODE", "production");
  vi.stubEnv("DEV", false);
  try {
    await run();
    append_log_entry_to_browser_store("flush", "## log_flush_marker\n\n");
    await vi.waitFor(
      async () => {
        expect(await read_browser_log_as_markdown()).toContain("log_flush_marker");
      },
      { timeout: 15_000, interval: 25 },
    );
    return await read_browser_log_as_markdown();
  } finally {
    vi.unstubAllEnvs();
  }
}

// The build opens the personal data database at its database_version, 1, and the restore cannot open a database of a higher version. So a database that holds copy stores is made here at version 1: run_version_change gives it its object stores, and create_copy_store, as the upgrade handler calls it, its copy stores. The restore and the Backup read which stores a database holds, never its version.
async function store_in_a_database_with_copy_stores(records: Record<string, unknown[]>): Promise<void> {
  const version_of_the_build = native_fetch_pair_upgrade_version - 1;
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const open_request = indexedDB.open(personal_data_database_name, version_of_the_build);
    open_request.onupgradeneeded = (event) => {
      run_version_change({
        open_request,
        stored_version: event.oldVersion,
        opened_version: version_of_the_build,
        record_failure_and_abort: (error) => {
          open_request.transaction?.abort();
          reject(error);
        },
      });
      const upgrade_transaction = open_request.transaction;
      if (upgrade_transaction === null) throw new Error("The open has no version-change transaction.");
      create_copy_store({
        upgrade_transaction,
        copy_store_name: conversations_of_version_1_store_name,
        copied_store_name: conversations_store_name,
      });
      create_copy_store({
        upgrade_transaction,
        copy_store_name: meetings_of_version_1_store_name,
        copied_store_name: meetings_store_name,
      });
    };
    open_request.onsuccess = () => resolve(open_request.result);
    open_request.onerror = () => reject(open_request.error);
  });
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(Array.from(database.objectStoreNames), "readwrite");
      for (const [store_name, store_records] of Object.entries(records)) {
        for (const record of store_records) transaction.objectStore(store_name).put(record);
      }
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

// The key path of each store, read underneath the seam.
async function key_paths_of(store_names: readonly string[]): Promise<Record<string, unknown>> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const open_request = indexedDB.open(personal_data_database_name);
    open_request.onsuccess = () => resolve(open_request.result);
    open_request.onerror = () => reject(open_request.error);
  });
  try {
    const transaction = database.transaction(Array.from(store_names), "readonly");
    return Object.fromEntries(store_names.map((store_name) => [store_name, transaction.objectStore(store_name).keyPath]));
  } finally {
    database.close();
  }
}

// Restores the archive with every question answered yes, and answers the outcome with the stores the database holds after it.
async function restore_archive(state: Persisted_state): Promise<{ outcome: Restore_outcome; stored: Stored_database }> {
  const outcome = await restore_from_backup_file(
    backup_file(await build_backup_archive(state, backup_created_at)),
    restore_session().dialogs,
  );
  return { outcome, stored: await read_stored_database() };
}

function archive_of(object_stores: Record<string, unknown[]>): Persisted_state {
  return { local_storage: {}, object_stores: { ...empty_object_stores(), ...object_stores } };
}

function messages_of_every_turn(stored: Stored_database): { conversations: unknown[]; meetings: unknown[] } {
  return {
    conversations: ((stored.object_stores[conversations_store_name] ?? []) as Stored_conversation[]).flatMap(
      (conversation) => conversation.turns.map((turn) => turn.messages),
    ),
    meetings: ((stored.object_stores[meetings_store_name] ?? []) as Stored_meeting[]).flatMap((meeting) =>
      meeting.turns.map((turn) => turn.messages),
    ),
  };
}

function message_of(failure: unknown): string | undefined {
  return failure instanceof Error ? failure.message : undefined;
}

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

// A user message whose content is a string, the shape of a prompt in Otis 1 and in Otis 2 before the message timestamp.
function user_message_as_a_string(text: string): Record<string, unknown> {
  return { role: "user", content: text };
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
// The message timestamp block as a build before the weekday stored it. The backfill leaves a user message that carries the block as it is, so a case of the move sees the move alone.
const stored_message_timestamp_block = text_content("<message_timestamp>2026-02-01T11:00+01:00</message_timestamp>");
const fetch_request = user_message_of([stored_message_timestamp_block, text_content(`Please read ${fetched_URL}`)]);

// A fetch error as the native web_fetch returned it.
function native_fetch_error(tool_use_id: string, error_code: string): Record<string, unknown> {
  return { type: "web_fetch_tool_result", tool_use_id, content: { type: "web_fetch_tool_result_error", error_code } };
}

const native_code_execution_call = {
  type: "server_tool_use",
  id: "srvtoolu_code",
  name: "code_execution",
  input: { code: "print(len(page.split()))" },
};
const native_code_execution_result = {
  type: "code_execution_tool_result",
  tool_use_id: "srvtoolu_code",
  content: { type: "code_execution_result", stdout: "61\n", stderr: "", return_code: 0, content: [] },
};
// The caller a server tool call carries when it was made from inside that code_execution call.
const caller_inside_the_code_execution_call = { type: "code_execution_20260120", tool_id: "srvtoolu_code" };

// A call of a custom tool and its result, as the tool loop stores a tool round (drive_tool_loop).
const flow_stream_call = { type: "tool_use", id: "toolu_flow", name: "flow_stream", input: { kind: "manual", key: null } };
const flow_stream_result = { type: "tool_result", tool_use_id: "toolu_flow", content: "The manual, whole.", is_error: false };

const messages_with_a_native_fetch_pair = [
  fetch_request,
  assistant_message([
    native_fetch_call("srvtoolu_one"),
    native_fetch_result("srvtoolu_one"),
    text_content("The page takes the silence as data."),
  ]),
];
const messages_with_the_pair_moved = [
  fetch_request,
  assistant_message([custom_fetch_call("srvtoolu_one")]),
  user_message_of([custom_fetch_result("srvtoolu_one", page_result_text(fetched_URL, fetched_text))]),
  assistant_message([text_content("The page takes the silence as data.")]),
];
const messages_without_a_fetch = [
  user_message_of([stored_message_timestamp_block, text_content("Hello, Otis.")]),
  assistant_message([text_content("Hello.")]),
];

function conversation_with_a_native_fetch_pair(conversation_id: string): Record<string, unknown> {
  return stored_conversation(conversation_id, [stored_turn("turn_one", messages_with_a_native_fetch_pair)]);
}

function meeting_with_a_native_fetch_pair(): Record<string, unknown> {
  return stored_meeting([stored_meeting_turn("meeting_turn_one", messages_with_a_native_fetch_pair)]);
}

// The backfill of the message timestamp. The zone the test runs in stands for the browser's zone at the time of the upgrade. In Europe/Berlin, the block the backfill gives a turn stored at each of these instants, written out from the known instant.
const message_timestamp_texts_in_Berlin: Readonly<Partial<Record<string, string>>> = {
  "2026-02-01T10:00:00.000Z": "<message_timestamp>2026-02-01T11:00+01:00 Sunday</message_timestamp>",
  "2026-02-02T08:15:00.000Z": "<message_timestamp>2026-02-02T09:15+01:00 Monday</message_timestamp>",
  "2026-10-16T23:30:00.000Z": "<message_timestamp>2026-10-17T01:30+02:00 Saturday</message_timestamp>",
};

// The block the backfill gives a turn stored at created_at: written out in Europe/Berlin, and rendered by render_message_timestamp_block from that time in any other zone, which the test cannot know ahead.
function message_timestamp_block_of(created_at: string): Record<string, unknown> {
  if (zone_of_the_test !== "Europe/Berlin") return { ...render_message_timestamp_block(new Date(created_at)) };
  const text_in_Berlin = message_timestamp_texts_in_Berlin[created_at];
  if (text_in_Berlin === undefined) {
    throw new Error(`No message timestamp block is written out for ${created_at} in Europe/Berlin.`);
  }
  return text_content(text_in_Berlin);
}

// The turn with another created_at in the same place among its fields, so the record keeps the order of its validator.
function with_created_at(turn: Record<string, unknown>, created_at: string): Record<string, unknown> {
  return { ...turn, created_at };
}

function without_created_at(turn: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(turn).filter(([field]) => field !== "created_at"));
}

// A greeting as a build before the message timestamp stored it: the prompt as a string.
const greeting_without_the_block = [
  user_message_as_a_string("Hello, Otis."),
  assistant_message([text_content("Hello.")]),
];
const greeting_with_the_block = [
  user_message_of([stored_message_timestamp_block, text_content("Hello, Otis.")]),
  assistant_message([text_content("Hello.")]),
];
// A document block, which the user message of a turn can hold ahead of its text.
const document_content = { type: "document", source: text_source(fetched_text), title: fetched_title };

// The halting turn stands second in a conversation beside one the move changes, or second in the meeting, which the upgrade reads after the moved conversation.
function records_with_a_halting_turn(
  halting_record: Halting_record,
  messages: unknown[],
  change_turn: (turn: Record<string, unknown>) => Record<string, unknown>,
): { conversations: unknown[]; meetings?: unknown[] } {
  if (halting_record === "a_conversation_among_others") {
    return {
      conversations: [
        conversation_with_a_native_fetch_pair("conversation_moved"),
        stored_conversation("conversation_halting", [
          stored_turn("turn_one", greeting_without_the_block),
          change_turn(stored_turn("turn_two", messages)),
        ]),
      ],
    };
  }
  return {
    conversations: [conversation_with_a_native_fetch_pair("conversation_moved")],
    meetings: [
      stored_meeting([
        stored_meeting_turn("meeting_turn_one", greeting_without_the_block),
        change_turn(stored_meeting_turn("meeting_turn_two", messages)),
      ]),
    ],
  };
}

interface Backfill_halt_observation {
  halted_with_a_storage_failure: boolean;
  message: string | undefined;
  nothing_written: boolean;
}

// Stores the records as version 1 stored them and opens the database at the version of the upgrade. The stored version and the store names are part of what is compared, so a halt that raised the version or left a copy store behind counts as a write.
async function halt_of_the_upgrade(records: {
  conversations?: unknown[];
  meetings?: unknown[];
}): Promise<Backfill_halt_observation> {
  await clear_all_storage();
  await store_before_the_upgrade(records);
  const before = JSON.stringify(await read_stored_database());
  const failure = await failure_of_the_upgrade();
  return {
    halted_with_a_storage_failure: failure instanceof Storage_failure,
    message: message_of(failure),
    nothing_written: JSON.stringify(await read_stored_database()) === before,
  };
}

// A turn whose created_at is missing or empty, in a conversation and in the meeting.
async function observe_halts_of_a_missing_or_empty_created_at(): Promise<Record<string, Backfill_halt_observation>> {
  const halt_with = (
    halting_record: Halting_record,
    change_turn: (turn: Record<string, unknown>) => Record<string, unknown>,
  ): Promise<Backfill_halt_observation> =>
    halt_of_the_upgrade(records_with_a_halting_turn(halting_record, greeting_without_the_block, change_turn));
  const empty_created_at = (turn: Record<string, unknown>): Record<string, unknown> => with_created_at(turn, "");
  return {
    conversation_turn_without_created_at: await halt_with("a_conversation_among_others", without_created_at),
    conversation_turn_with_an_empty_created_at: await halt_with("a_conversation_among_others", empty_created_at),
    meeting_turn_without_created_at: await halt_with("the_meeting_after_a_moved_conversation", without_created_at),
    meeting_turn_with_an_empty_created_at: await halt_with("the_meeting_after_a_moved_conversation", empty_created_at),
  };
}

// The English weekdays as the block names them, Sunday first as Date.getDay counts them, written out here rather than read from the renderer.
const english_weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
// Half past eleven at night UTC, which is already the next day in a zone ahead of UTC.
const late_evening_UTC = "2026-10-16T23:30:00.000Z";
// Vitest runs this file in a worker thread, the pool "threads" of vite.config.ts, and Node applies a TZ set at run time only on its main thread, so process.env.TZ cannot pin the zone here: the time zone cases run in the zone the test runs in.
const zone_of_the_test = Intl.DateTimeFormat().resolvedOptions().timeZone;
// At UTC, and behind it, the local weekday of that instant is its UTC weekday, and a case cannot tell the two apart.
const local_weekday_of_the_late_evening_is_the_UTC_one =
  new Date(late_evening_UTC).getDay() === new Date(late_evening_UTC).getUTCDay();

// The object stores of the personal data database, without the copy stores and with them, sorted as an open reads the store names back.
const store_names_without_copy_stores = Object.keys(empty_object_stores()).sort();
const store_names_with_copy_stores = [
  ...store_names_without_copy_stores,
  conversations_of_version_1_store_name,
  meetings_of_version_1_store_name,
].sort();

// The order of events at a version raise. The build opens the personal data database at its database_version, 1, so no start meets a raise yet: a test hands the check a stored version below the version of a build above, and the open the storage seam makes then opens at that version and runs the version-change step, as that build's open_personal_data_database would. Each such open is recorded among the events; every other open stays as it is.
function simulate_a_build_at(version_of_the_build: number, events: string[]): void {
  vi.mocked(open_personal_data_database).mockImplementation(() => {
    events.push(`open at version ${String(version_of_the_build)}`);
    return open_at_version(version_of_the_build);
  });
}

// The mount point the check renders into, holding the page the update notice would replace. The forward step's slot is emptied, so a button an earlier test left there is not taken for this one's.
function new_application_root(): HTMLElement {
  const application_root = document.createElement("div");
  application_root.append(document.createElement("main"));
  fixed_action_slot("bottom_right").replaceChildren();
  return application_root;
}

function now_button(): HTMLButtonElement | null {
  return fixed_action_slot("bottom_right").querySelector<HTMLButtonElement>(".fixed-action-forward-step");
}

// The update notice replaces the page in the mount point and places "Now" as the forward step.
function update_notice_is_shown(application_root: HTMLElement): boolean {
  return application_root.querySelector("main") === null || now_button() !== null;
}

async function press_now_once_shown(): Promise<void> {
  await vi.waitFor(() => {
    if (now_button() === null) throw new Error('The update notice shows no "Now".');
  });
  now_button()?.click();
}

interface Course_of_the_check {
  course: "went_on" | "failed" | "waits_for_now";
  failure: unknown;
}

// The check goes on, fails, or waits behind the update notice for "Now"; this waits until one of the three is seen.
async function course_of_the_check(check: Promise<void>): Promise<Course_of_the_check> {
  const seen: { ended: Course_of_the_check | null } = { ended: null };
  check.then(
    () => {
      seen.ended = { course: "went_on", failure: undefined };
    },
    (failure: unknown) => {
      seen.ended = { course: "failed", failure };
    },
  );
  await vi.waitFor(() => {
    if (seen.ended === null && now_button() === null) {
      throw new Error("The check has neither ended nor shown the update notice.");
    }
  });
  return seen.ended ?? { course: "waits_for_now", failure: undefined };
}

interface Handed_backups {
  files: Blob[];
  filenames: string[];
}

// jsdom downloads nothing: the file the Backup hands to the browser is taken from the object URL it asks for, and the click that would start the download records the hand-over among the events and does nothing else. A failure given makes the hand-over fail with it.
function capture_the_downloads(events: string[], failure?: Error): Handed_backups {
  const handed: Handed_backups = { files: [], filenames: [] };
  vi.spyOn(URL, "createObjectURL").mockImplementation((content: Blob | MediaSource): string => {
    if (failure !== undefined) throw failure;
    if (content instanceof Blob) handed.files.push(content);
    return "blob:backup";
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement): void {
    handed.filenames.push(this.download);
    events.push("Backup handed to the browser");
  });
  return handed;
}

async function archived_object_stores(handed: Handed_backups): Promise<Record<string, unknown[]>> {
  const [handed_file] = handed.files;
  if (handed_file === undefined || handed.files.length > 1) {
    throw new Error(`The Backup handed ${String(handed.files.length)} files to the browser.`);
  }
  return parse_backup_archive(new Uint8Array(await handed_file.arrayBuffer())).state.object_stores;
}

// The object stores in the order of their store names, so two sets of the same stores compare as JSON.
function by_store_name(object_stores: Record<string, unknown[]>): Record<string, unknown[]> {
  return Object.fromEntries(
    Object.keys(object_stores)
      .sort()
      .map((store_name) => [store_name, object_stores[store_name] ?? []]),
  );
}

interface Raise_observation {
  outcome: "resolved" | "rejected";
  failure: unknown;
  // In order: the Backup handed to the browser, and each open of the personal data database at the version of the build.
  events: string[];
  handed: Handed_backups;
  stored_before: Stored_database;
  stored_after: Stored_database;
}

// Stores the records as a build before the native fetch pair upgrade stored them, with its upgrade handler registered as src/main.ts registers it; simulates a build at the given version, by default the version of the upgrade; hands the check the raise; presses "Now" once it is shown; and waits for the check to end.
async function run_the_check_through_a_raise(parts: {
  records: { conversations?: unknown[]; meetings?: unknown[] };
  version_of_the_build?: number;
  application_root?: HTMLElement;
  backup_failure?: Error;
}): Promise<Raise_observation> {
  const version_of_the_build = parts.version_of_the_build ?? native_fetch_pair_upgrade_version;
  install_native_fetch_pair_upgrade_handler();
  await store_before_the_upgrade(parts.records);
  const stored_before = await read_stored_database();
  const events: string[] = [];
  const handed = capture_the_downloads(events, parts.backup_failure);
  simulate_a_build_at(version_of_the_build, events);
  const ending: Pick<Raise_observation, "outcome" | "failure"> = { outcome: "resolved", failure: undefined };
  const check = act_on_database_versions(parts.application_root ?? new_application_root(), {
    stored_version: stored_before.version,
    opened_version: version_of_the_build,
  }).catch((failure: unknown) => {
    ending.outcome = "rejected";
    ending.failure = failure;
  });
  await press_now_once_shown();
  await check;
  return { ...ending, events, handed, stored_before, stored_after: await read_stored_database() };
}

// What a read answers when an open at database_version refuses the database: the two versions the refusal carries.
async function refusal_of(run: () => Promise<unknown>): Promise<unknown> {
  try {
    await run();
    return "returned";
  } catch (failure) {
    if (failure instanceof Database_upgrade_refused) {
      return { name: failure.name, stored_version: failure.stored_version, opened_version: failure.opened_version };
    }
    return message_of(failure) ?? String(failure);
  }
}

async function personal_data_database_exists(): Promise<boolean> {
  return (await indexedDB.databases()).some((database) => database.name === personal_data_database_name);
}

interface Version_check_entry {
  event: string;
  detail: string | null;
}

// The entries headed `version check` in the log text, in order, each with its event and the text of its detail section.
function version_check_entries(log_text: string): Version_check_entry[] {
  return log_text.split(/^(?=#{1,2} )/m).flatMap((piece) => {
    const header = /^## \S+ · version check · (.*)$/m.exec(piece);
    if (header === null || header.index !== 0) return [];
    const detail = /\ndetail:\n([\s\S]*?)\n*$/.exec(piece);
    return [{ event: header[1] ?? "", detail: detail?.[1] ?? null }];
  });
}

// The `version check` entries the diagnostics log holds after run, and what run answered. A run that fails is part of what the log records.
async function version_check_log_of<Result>(
  run: () => Promise<Result>,
): Promise<{ entries: Version_check_entry[]; result: Result | undefined }> {
  const ran: { result?: Result } = {};
  const log_text = await log_text_after(async () => {
    try {
      ran.result = await run();
    } catch {
      // The check logs its own failure, and the log is what is read here.
    }
  });
  return { entries: version_check_entries(log_text), result: ran.result };
}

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
    expect(scanned_source_paths()).toContain(seam_file_the_scans_must_find);
    expect(files_outside_the_seam_using(reading_member_names)).toEqual([]);
  });

  test("Every write of personal data passes through one layer, the storage seam, in `src/storage/seam/`; the Backup restore, the diagnostics log and the dev tools are the only writers outside it.", () => {
    expect(scanned_source_paths()).toContain(seam_file_the_scans_must_find);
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
    await create_conversation({
      conversation_id,
      intent_id: "discuss",
      conversation_opening: sample_opening,
      settings: { model: "claude-opus-5" },
    });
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

  test("Without a database, the stored version reads as none; the read creates nothing, and the first open then creates the database with its object stores.", async () => {
    const versions = await read_database_versions();
    const database_after_the_read = await personal_data_database_exists();
    // The first open of a start, as a page makes it through the storage seam.
    await read_all_conversations();
    const after_the_first_open = await read_stored_database();
    expect({
      stored_version: versions.stored_version,
      database_after_the_read,
      after_the_first_open: {
        version: after_the_first_open.version,
        store_names: Object.keys(after_the_first_open.object_stores),
      },
    }).toEqual({
      stored_version: null,
      database_after_the_read: false,
      after_the_first_open: { version: versions.opened_version, store_names: store_names_without_copy_stores },
    });
  });

  test("An equal version shows no update notice and goes on.", async () => {
    await create_conversation({
      conversation_id: "conversation_one",
      intent_id: "discuss",
      conversation_opening: sample_opening,
      settings: { model: "claude-opus-5" },
    });
    const versions = await read_database_versions();
    if (versions.stored_version !== versions.opened_version) throw new Error("The database is not at the version of this build.");
    const application_root = new_application_root();
    const course = await course_of_the_check(pass_database_version_check(application_root));
    expect({
      course,
      update_notice_shown: update_notice_is_shown(application_root),
      conversations_after_it: (await read_all_conversations()).map((conversation) => conversation.conversation_id),
    }).toEqual({
      course: { course: "went_on", failure: undefined },
      update_notice_shown: false,
      conversations_after_it: ["conversation_one"],
    });
  });

  test("A higher version shows no notice; the first open refuses it with the database upgrade notice.", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const this_build = (await read_database_versions()).opened_version;
    // A later build left the database at the version above the version of this build.
    (await open_at_version(this_build + 1)).close();
    const application_root = new_application_root();
    install_database_upgrade_halt(application_root);
    const course = await course_of_the_check(pass_database_version_check(application_root));
    const update_notice_shown = update_notice_is_shown(application_root);
    const first_open = await name_of_outcome(() => read_all_conversations());
    expect({
      course,
      update_notice_shown,
      first_open,
      database_upgrade_notice_shown: database_upgrade_notice_was_rendered(),
      notice_detail: application_root.querySelector("pre")?.textContent,
    }).toEqual({
      course: { course: "went_on", failure: undefined },
      update_notice_shown: false,
      first_open: "Database_upgrade_refused",
      database_upgrade_notice_shown: true,
      notice_detail: `Database schema version\nStored data: ${String(this_build + 1)}\nThis build: ${String(this_build)}`,
    });
  });

  test("The Backup holds the records exactly as stored, and is handed over before the version changes.", async () => {
    const observation = await run_the_check_through_a_raise({
      records: {
        conversations: [conversation_with_a_native_fetch_pair("conversation_one")],
        meetings: [meeting_with_a_native_fetch_pair()],
      },
    });
    expect({
      archived_records: JSON.stringify(by_store_name(await archived_object_stores(observation.handed))),
      events: observation.events,
    }).toStrictEqual({
      archived_records: JSON.stringify(by_store_name(observation.stored_before.object_stores)),
      events: ["Backup handed to the browser", `open at version ${String(native_fetch_pair_upgrade_version)}`],
    });
  });

  test("After it, the database is at `database_version`, the upgrade handlers ran, and the check resolves.", async () => {
    const conversation = conversation_with_a_native_fetch_pair("conversation_one");
    const meeting = meeting_with_a_native_fetch_pair();
    const observation = await run_the_check_through_a_raise({ records: { conversations: [conversation], meetings: [meeting] } });
    expect({
      outcome: observation.outcome,
      failure: observation.failure,
      version: observation.stored_after.version,
      messages_of_every_turn: messages_of_every_turn(observation.stored_after),
      copy_stores: JSON.stringify(copy_stores_of(observation.stored_after)),
    }).toStrictEqual({
      outcome: "resolved",
      failure: undefined,
      // The database_version of the simulated build.
      version: native_fetch_pair_upgrade_version,
      messages_of_every_turn: { conversations: [messages_with_the_pair_moved], meetings: [messages_with_the_pair_moved] },
      copy_stores: JSON.stringify({
        [conversations_of_version_1_store_name]: [conversation],
        [meetings_of_version_1_store_name]: [meeting],
      }),
    });
  });

  test("A failed Backup rejects with its error; nothing is opened at `database_version`, nothing written.", async () => {
    const backup_failure = new Error("The browser of the test refused the download.");
    const observation = await run_the_check_through_a_raise({
      records: {
        conversations: [conversation_with_a_native_fetch_pair("conversation_one")],
        meetings: [meeting_with_a_native_fetch_pair()],
      },
      backup_failure,
    });
    expect({
      outcome: observation.outcome,
      failure: message_of(observation.failure),
      opens_at_database_version: observation.events.filter((event) => event.startsWith("open at version")),
      stored_after: JSON.stringify(observation.stored_after),
    }).toEqual({
      outcome: "rejected",
      failure: backup_failure.message,
      opens_at_database_version: [],
      stored_after: JSON.stringify(observation.stored_before),
    });
    expect(observation.failure).toBe(backup_failure);
  });

  test("A failed open at the raised version halts as on any open.", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    // A build two versions above the stored one, with no upgrade handler for the second: the open is refused, as on any open.
    const refused_root = new_application_root();
    install_database_upgrade_halt(refused_root);
    const refused = await run_the_check_through_a_raise({
      records: { conversations: [conversation_with_a_native_fetch_pair("conversation_one")] },
      version_of_the_build: native_fetch_pair_upgrade_version + 1,
      application_root: refused_root,
    });
    const refused_open = {
      failure: refused.failure instanceof Error ? refused.failure.name : refused.failure,
      notice_shown: database_upgrade_notice_was_rendered(),
      notice_detail: refused_root.querySelector("pre")?.textContent,
      stored_after: JSON.stringify(refused.stored_after),
    };
    clear_database_upgrade_handler();
    await clear_all_storage();
    // A record the upgrade handler cannot read, a fetch call without its result: the open halts as a vault halt does, as on any open.
    const halted_root = new_application_root();
    install_storage_failure_halt(halted_root);
    const halted = await run_the_check_through_a_raise({
      records: {
        conversations: [
          stored_conversation("conversation_halting", [
            stored_turn("turn_one", [fetch_request, assistant_message([native_fetch_call("srvtoolu_one")])]),
          ]),
        ],
      },
      application_root: halted_root,
    });
    const halted_open = {
      failure: halted.failure instanceof Error ? halted.failure.name : halted.failure,
      notice_shown: storage_failure_notice_was_rendered(),
      notice_shows_the_failure:
        halted.failure instanceof Error && halted_root.querySelector("pre")?.textContent === halted.failure.message,
      stored_after: JSON.stringify(halted.stored_after),
    };
    expect({ refused_open, halted_open }).toEqual({
      refused_open: {
        failure: "Database_upgrade_refused",
        notice_shown: true,
        notice_detail: `Database schema version\nStored data: ${String(native_fetch_pair_upgrade_version - 1)}\nThis build: ${String(native_fetch_pair_upgrade_version + 1)}`,
        stored_after: JSON.stringify(refused.stored_before),
      },
      halted_open: {
        failure: "Storage_failure",
        notice_shown: true,
        notice_shows_the_failure: true,
        stored_after: JSON.stringify(halted.stored_before),
      },
    });
  });

  test("`open_personal_data_database_at_stored_version` runs no handler, and without a database fails and creates none.", async () => {
    const without_a_database = await name_of_outcome(() => open_personal_data_database_at_stored_version());
    const created_without_a_database = await personal_data_database_exists();
    // Stored data of the version below the native fetch pair upgrade, with its upgrade handler registered as src/main.ts registers it.
    install_native_fetch_pair_upgrade_handler();
    await store_before_the_upgrade({ conversations: [conversation_with_a_native_fetch_pair("conversation_one")] });
    const before = JSON.stringify(await read_stored_database());
    const database = await open_personal_data_database_at_stored_version();
    const opened_at = database.version;
    database.close();
    expect({
      without_a_database,
      created_without_a_database,
      opened_at,
      stored_after_it: JSON.stringify(await read_stored_database()),
    }).toEqual({
      without_a_database: "Error",
      created_without_a_database: false,
      opened_at: native_fetch_pair_upgrade_version - 1,
      stored_after_it: before,
    });
  });

  test("`read_all_object_stores()` and `create_backup_download()` without arguments read at `database_version`.", async () => {
    const this_build = (await read_database_versions()).opened_version;
    // A later build left the database at the version above the version of this build, which an open at database_version refuses.
    (await open_at_version(this_build + 1)).close();
    capture_the_downloads([]);
    const refusal_at_database_version = {
      name: "Database_upgrade_refused",
      stored_version: this_build + 1,
      opened_version: this_build,
    };
    expect({
      read_all_object_stores: await refusal_of(() => read_all_object_stores()),
      create_backup_download: await refusal_of(() => create_backup_download()),
    }).toEqual({
      read_all_object_stores: refusal_at_database_version,
      create_backup_download: refusal_at_database_version,
    });
  });

  test("One `version check` log entry per event.", { timeout: 60_000 }, async () => {
    const this_build = (await read_database_versions()).opened_version;
    const stored_before_a_raise = String(native_fetch_pair_upgrade_version - 1);
    const records = { conversations: [conversation_with_a_native_fetch_pair("conversation_one")] };

    const start_without_a_database = await version_check_log_of(() => pass_database_version_check(new_application_root()));
    await clear_all_storage();
    await create_conversation({
      conversation_id: "conversation_one",
      intent_id: "discuss",
      conversation_opening: sample_opening,
      settings: { model: "claude-opus-5" },
    });
    const start_at_the_same_version = await version_check_log_of(() => pass_database_version_check(new_application_root()));
    await clear_all_storage();
    const raise_that_succeeds = await version_check_log_of(() => run_the_check_through_a_raise({ records }));
    await clear_all_storage();
    const backup_failure = new Error("The browser of the test refused the download.");
    const raise_whose_backup_fails = await version_check_log_of(() =>
      run_the_check_through_a_raise({ records, backup_failure }),
    );
    await clear_all_storage();
    const raise_whose_open_fails = await version_check_log_of(() =>
      run_the_check_through_a_raise({ records, version_of_the_build: native_fetch_pair_upgrade_version + 1 }),
    );
    await clear_all_storage();
    // The read of the version fails: every open of the personal data database throws, and every other open runs.
    const read_failure = new Error("The browser of the test could not open the personal data database.");
    const open = indexedDB.open.bind(indexedDB);
    const open_spy = vi.spyOn(indexedDB, "open").mockImplementation((name: string, version?: number): IDBOpenDBRequest => {
      if (name === personal_data_database_name) throw read_failure;
      return version === undefined ? open(name) : open(name, version);
    });
    const read_that_fails = await version_check_log_of(() => pass_database_version_check(new_application_root()));
    open_spy.mockRestore();

    const file_name_of = (raise: Raise_observation | undefined): string =>
      raise?.handed.filenames[0] ?? "no file was handed to the browser";
    expect({
      start_without_a_database: start_without_a_database.entries,
      start_at_the_same_version: start_at_the_same_version.entries,
      raise_that_succeeds: raise_that_succeeds.entries,
      raise_whose_backup_fails: raise_whose_backup_fails.entries,
      raise_whose_open_fails: raise_whose_open_fails.entries,
      read_that_fails: read_that_fails.entries,
    }).toEqual({
      start_without_a_database: [
        { event: `database version seen: stored none, this build ${String(this_build)}`, detail: null },
      ],
      start_at_the_same_version: [
        { event: `database version seen: stored ${String(this_build)}, this build ${String(this_build)}`, detail: null },
      ],
      raise_that_succeeds: [
        {
          event: `database version seen: stored ${stored_before_a_raise}, this build ${String(native_fetch_pair_upgrade_version)}`,
          detail: null,
        },
        { event: "update notice shown", detail: null },
        { event: `Backup handed to the browser: ${file_name_of(raise_that_succeeds.result)}`, detail: null },
        { event: `database opened at version ${String(native_fetch_pair_upgrade_version)}`, detail: null },
      ],
      raise_whose_backup_fails: [
        {
          event: `database version seen: stored ${stored_before_a_raise}, this build ${String(native_fetch_pair_upgrade_version)}`,
          detail: null,
        },
        { event: "update notice shown", detail: null },
        { event: "Backup failed", detail: expect.stringContaining(backup_failure.message) },
      ],
      raise_whose_open_fails: [
        {
          event: `database version seen: stored ${stored_before_a_raise}, this build ${String(native_fetch_pair_upgrade_version + 1)}`,
          detail: null,
        },
        { event: "update notice shown", detail: null },
        { event: `Backup handed to the browser: ${file_name_of(raise_whose_open_fails.result)}`, detail: null },
        {
          event: `database open at version ${String(native_fetch_pair_upgrade_version + 1)} failed`,
          detail: expect.stringContaining(message_of(raise_whose_open_fails.result?.failure) ?? "the failure of the open"),
        },
      ],
      read_that_fails: [
        { event: "database version could not be read", detail: expect.stringContaining(read_failure.message) },
      ],
    });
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

  test("A PDF source becomes `PDF content detected.`, as an error.", async () => {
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
    // The copy store holds the record as version 1 stored it, the PDF with it; the moved record keeps nothing of the PDF.
    expect({
      messages: upgraded.turns[0]?.messages,
      PDF_bytes_in_the_moved_record: JSON.stringify(
        (await read_stored_database()).object_stores[conversations_store_name],
      ).includes(fetched_PDF_bytes),
    }).toStrictEqual({
      messages: [
        fetch_request,
        assistant_message([custom_fetch_call("srvtoolu_one")]),
        user_message_of([custom_fetch_result("srvtoolu_one", "PDF content detected.", true)]),
        assistant_message([text_content("The page is a PDF.")]),
      ],
      PDF_bytes_in_the_moved_record: false,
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

  test("The move leaves every other block and every turn without a native fetch pair exactly as they are, and a record without a native fetch pair and without a missing block is not written.", async () => {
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
    expect({ failure: stored.failure, unchanged: stored.after === stored.before, copy_stores: stored.copy_stores }).toEqual({
      failure: undefined,
      unchanged: true,
      copy_stores: { [conversations_of_version_1_store_name]: [], [meetings_of_version_1_store_name]: [] },
    });
  });

  test("A fetch call and its result in one assistant message become a custom fetch pair.", async () => {
    const conversation = stored_conversation("conversation_one", [
      stored_turn("turn_one", [
        fetch_request,
        assistant_message([
          text_content("I'll read the notes."),
          native_fetch_call("srvtoolu_one"),
          native_fetch_result("srvtoolu_one"),
          text_content("Now the manual, in flow."),
          flow_stream_call,
        ]),
        user_message_of([flow_stream_result]),
        assistant_message([text_content("The notes and the manual agree.")]),
      ]),
    ]);
    const upgraded = await conversation_after_the_upgrade(conversation);
    expect(upgraded.turns[0]?.messages).toStrictEqual([
      fetch_request,
      assistant_message([text_content("I'll read the notes."), custom_fetch_call("srvtoolu_one")]),
      user_message_of([custom_fetch_result("srvtoolu_one", page_result_text(fetched_URL, fetched_text))]),
      assistant_message([text_content("Now the manual, in flow."), flow_stream_call]),
      user_message_of([flow_stream_result]),
      assistant_message([text_content("The notes and the manual agree.")]),
    ]);
  });

  test("Several fetch calls and then their results become one exchange.", async () => {
    const conversation = stored_conversation("conversation_one", [
      stored_turn("turn_one", [
        fetch_request,
        assistant_message([
          text_content("I'll read the notes."),
          native_fetch_call("srvtoolu_one"),
          text_content("And the page they point to."),
          native_fetch_call("srvtoolu_two", second_fetched_URL),
          native_fetch_result("srvtoolu_two", { url: second_fetched_URL, source: text_source(second_fetched_text) }),
          native_fetch_result("srvtoolu_one"),
          text_content("Both pages agree."),
        ]),
      ]),
    ]);
    const upgraded = await conversation_after_the_upgrade(conversation);
    // The blocks gathered since the exchange began come first, then the calls in their order; the results keep theirs.
    expect(upgraded.turns[0]?.messages).toStrictEqual([
      fetch_request,
      assistant_message([
        text_content("I'll read the notes."),
        text_content("And the page they point to."),
        custom_fetch_call("srvtoolu_one"),
        custom_fetch_call("srvtoolu_two", second_fetched_URL),
      ]),
      user_message_of([
        custom_fetch_result("srvtoolu_two", page_result_text(second_fetched_URL, second_fetched_text)),
        custom_fetch_result("srvtoolu_one", page_result_text(fetched_URL, fetched_text)),
      ]),
      assistant_message([text_content("Both pages agree.")]),
    ]);
  });

  test("A fetch call whose result stands in the next assistant message is moved.", async () => {
    // The tool loop stores a pause_turn continuation as the next assistant message (drive_tool_loop).
    const conversation = stored_conversation("conversation_one", [
      stored_turn("turn_one", [
        fetch_request,
        assistant_message([thinking_content, text_content("I'll read the notes."), native_fetch_call("srvtoolu_one")]),
        assistant_message([native_fetch_result("srvtoolu_one"), text_content("The notes take the silence as data.")]),
      ]),
    ]);
    const upgraded = await conversation_after_the_upgrade(conversation);
    expect(upgraded.turns[0]?.messages).toStrictEqual([
      fetch_request,
      assistant_message([thinking_content, text_content("I'll read the notes."), custom_fetch_call("srvtoolu_one")]),
      user_message_of([custom_fetch_result("srvtoolu_one", page_result_text(fetched_URL, fetched_text))]),
      assistant_message([text_content("The notes take the silence as data.")]),
    ]);
  });

  test("Other server tool pairs keep place and order; none is split.", async () => {
    const conversation = stored_conversation("conversation_one", [
      stored_turn("turn_one", [
        fetch_request,
        assistant_message([
          text_content("A search, a count and the page."),
          native_search_call,
          native_fetch_call("srvtoolu_one"),
          native_code_execution_call,
          native_search_result,
          native_fetch_result("srvtoolu_one"),
          native_code_execution_result,
          text_content("All three agree."),
        ]),
      ]),
    ]);
    const upgraded = await conversation_after_the_upgrade(conversation);
    // The fetch result arrives while the code_execution call is still open, so the user message stands after both pairs.
    expect(upgraded.turns[0]?.messages).toStrictEqual([
      fetch_request,
      assistant_message([
        text_content("A search, a count and the page."),
        native_search_call,
        native_code_execution_call,
        native_search_result,
        native_code_execution_result,
        custom_fetch_call("srvtoolu_one"),
      ]),
      user_message_of([custom_fetch_result("srvtoolu_one", page_result_text(fetched_URL, fetched_text))]),
      assistant_message([text_content("All three agree.")]),
    ]);
  });

  test("A fetch made inside `code_execution` follows that pair, without `caller`.", async () => {
    const conversation = stored_conversation("conversation_one", [
      stored_turn("turn_one", [
        fetch_request,
        assistant_message([
          text_content("I'll count the words of the page."),
          native_code_execution_call,
          { ...native_fetch_call("srvtoolu_inside"), caller: caller_inside_the_code_execution_call },
          { ...native_fetch_result("srvtoolu_inside"), caller: caller_inside_the_code_execution_call },
          native_code_execution_result,
          text_content("The page has sixty-one words."),
        ]),
      ]),
    ]);
    const upgraded = await conversation_after_the_upgrade(conversation);
    expect(upgraded.turns[0]?.messages).toStrictEqual([
      fetch_request,
      assistant_message([
        text_content("I'll count the words of the page."),
        native_code_execution_call,
        native_code_execution_result,
        custom_fetch_call("srvtoolu_inside"),
      ]),
      user_message_of([custom_fetch_result("srvtoolu_inside", page_result_text(fetched_URL, fetched_text))]),
      assistant_message([text_content("The page has sixty-one words.")]),
    ]);
  });

  test("A result beyond a user message is brought forward.", async () => {
    // A shape the tool loop does not store: the run of assistant messages the call stands in ends at a user message, and the result stands after it.
    const conversation = stored_conversation("conversation_one", [
      stored_turn("turn_one", [
        fetch_request,
        assistant_message([text_content("I'll read the notes."), native_fetch_call("srvtoolu_one")]),
        user_message("Take your time."),
        assistant_message([native_fetch_result("srvtoolu_one"), text_content("The notes take the silence as data.")]),
      ]),
    ]);
    const upgraded = await conversation_after_the_upgrade(conversation);
    expect(upgraded.turns[0]?.messages).toStrictEqual([
      fetch_request,
      assistant_message([text_content("I'll read the notes."), custom_fetch_call("srvtoolu_one")]),
      user_message_of([custom_fetch_result("srvtoolu_one", page_result_text(fetched_URL, fetched_text))]),
      user_message("Take your time."),
      assistant_message([text_content("The notes take the silence as data.")]),
    ]);
  });

  test("The `tool_use` keeps the id, `srvtoolu_` included, and the input.", async () => {
    const call_id = "srvtoolu_01QuietUniverse";
    // The page answered from the URL it redirected to, so the URL of the input is not the URL of the result.
    const redirected_URL = `${fetched_URL}/index`;
    const conversation = stored_conversation("conversation_one", [
      stored_turn("turn_one", [
        fetch_request,
        assistant_message([
          { ...native_fetch_call(call_id), caller: { type: "direct" } },
          { ...native_fetch_result(call_id, { url: redirected_URL }), caller: { type: "direct" } },
          text_content("The notes take the silence as data."),
        ]),
      ]),
    ]);
    const upgraded = await conversation_after_the_upgrade(conversation);
    expect(upgraded.turns[0]?.messages.slice(1, 3)).toStrictEqual([
      assistant_message([{ type: "tool_use", id: call_id, name: "web_fetch", input: { url: fetched_URL } }]),
      user_message_of([custom_fetch_result(call_id, page_result_text(redirected_URL, fetched_text))]),
    ]);
  });

  test("The `tool_result` block holds the text the native tool seam, `interpret_web_fetch_tool_result`, gives for the result, with its `is_error`.", async () => {
    const fetch_error = native_fetch_error("srvtoolu_one", "url_not_accessible");
    const empty_page = native_fetch_result("srvtoolu_two", { url: second_fetched_URL, source: text_source(" \n ") });
    const seam_result_of_the_error = interpret_web_fetch_tool_result(fetch_error as unknown as Web_fetch_tool_result_block);
    const seam_result_of_the_empty_page = interpret_web_fetch_tool_result(empty_page as unknown as Web_fetch_tool_result_block);
    const conversation = stored_conversation("conversation_one", [
      stored_turn("turn_one", [
        fetch_request,
        assistant_message([
          native_fetch_call("srvtoolu_one"),
          fetch_error,
          native_fetch_call("srvtoolu_two", second_fetched_URL),
          empty_page,
          text_content("Neither page could be read."),
        ]),
      ]),
    ]);
    const upgraded = await conversation_after_the_upgrade(conversation);
    expect(upgraded.turns[0]?.messages).toStrictEqual([
      fetch_request,
      assistant_message([custom_fetch_call("srvtoolu_one")]),
      user_message_of([
        custom_fetch_result("srvtoolu_one", seam_result_of_the_error.text, seam_result_of_the_error.is_error),
      ]),
      assistant_message([custom_fetch_call("srvtoolu_two", second_fetched_URL)]),
      user_message_of([
        custom_fetch_result("srvtoolu_two", seam_result_of_the_empty_page.text, seam_result_of_the_empty_page.is_error),
      ]),
      assistant_message([text_content("Neither page could be read.")]),
    ]);
  });

  test("An unreadable message, a call with no result anywhere in the turn, a result without its call before it each halt the update.", async () => {
    const halting_turns: Record<string, unknown[]> = {
      message_that_is_no_object: [fetch_request, "not a message"],
      message_of_neither_role: [fetch_request, { role: "system", content: [text_content("A note.")] }],
      page_text_that_is_no_string: [
        fetch_request,
        assistant_message([
          native_fetch_call("srvtoolu_one"),
          native_fetch_result("srvtoolu_one", { source: text_source(42) }),
        ]),
      ],
      call_with_no_result_anywhere_in_the_turn: [
        fetch_request,
        assistant_message([text_content("I'll read the notes."), native_fetch_call("srvtoolu_one")]),
        assistant_message([text_content("The notes could not be read.")]),
      ],
      result_without_its_call_before_it: [
        fetch_request,
        assistant_message([native_fetch_result("srvtoolu_one")]),
        assistant_message([native_fetch_call("srvtoolu_one"), text_content("The notes take the silence as data.")]),
      ],
    };
    const observations: Record<string, Record<Halting_record, Upgrade_halt_observation>> = {};
    for (const [shape, messages] of Object.entries(halting_turns)) {
      observations[shape] = {
        a_conversation_among_others: await observe_upgrade_halt(messages, "a_conversation_among_others"),
        the_meeting_after_a_moved_conversation: await observe_upgrade_halt(
          messages,
          "the_meeting_after_a_moved_conversation",
        ),
      };
    }
    expect(observations).toEqual(
      Object.fromEntries(
        Object.keys(halting_turns).map((shape) => [
          shape,
          {
            a_conversation_among_others: complete_upgrade_halt("a_conversation_among_others"),
            the_meeting_after_a_moved_conversation: complete_upgrade_halt("the_meeting_after_a_moved_conversation"),
          },
        ]),
      ),
    );
  });

  test("The halt names the conversation id or the meeting, and the turn index; the log holds no id.", { timeout: 30_000 }, async () => {
    const unanswered_call_id = "srvtoolu_unanswered";
    const messages_with_an_unanswered_call = [
      fetch_request,
      assistant_message([text_content("I'll read the notes."), native_fetch_call(unanswered_call_id)]),
      assistant_message([text_content("The notes could not be read.")]),
    ];
    const conversation_halt = await notice_and_log_of_the_halt({
      conversations: [
        conversation_with_a_native_fetch_pair("conversation_moved"),
        stored_conversation("conversation_halting", [
          stored_turn("turn_one", messages_without_a_fetch),
          stored_turn("turn_two", messages_without_a_fetch),
          stored_turn("turn_three", messages_with_an_unanswered_call),
        ]),
      ],
    });
    const meeting_halt = await notice_and_log_of_the_halt({
      conversations: [conversation_with_a_native_fetch_pair("conversation_moved")],
      meetings: [
        stored_meeting([
          stored_meeting_turn("meeting_turn_one", messages_without_a_fetch),
          stored_meeting_turn("meeting_turn_two", messages_with_an_unanswered_call),
        ]),
      ],
    });
    expect(conversation_halt.notice).toContain('the conversation "conversation_halting"');
    expect(conversation_halt.notice).toContain('field "turns[2].messages[1].content[1]"');
    expect(meeting_halt.notice).toContain("the meeting");
    expect(meeting_halt.notice).toContain('field "turns[1].messages[1].content[1]"');
    expect(conversation_halt.log).toContain("store: conversations\nfield: turns[2].messages[1].content[1]\nreason: ");
    expect(meeting_halt.log).toContain("store: meetings\nfield: turns[1].messages[1].content[1]\nreason: ");
    expect({
      ids_in_the_log_of_the_conversation_halt: ["conversation_halting", unanswered_call_id].filter((id) =>
        conversation_halt.log.includes(id),
      ),
      ids_in_the_log_of_the_meeting_halt: [unanswered_call_id].filter((id) => meeting_halt.log.includes(id)),
    }).toEqual({ ids_in_the_log_of_the_conversation_halt: [], ids_in_the_log_of_the_meeting_halt: [] });
  });

  test("A conversation without a readable id is named by its store alone when its validator halts the update.", async () => {
    const conversation = stored_conversation("conversation_one", [stored_turn("turn_one", greeting_without_the_block)]);
    const halt_of = async (record: Record<string, unknown>) => {
      const halt = await halt_of_the_upgrade({ conversations: [record] });
      return { ...halt, names_a_record: /the conversation|the meeting/.test(halt.message ?? "") };
    };
    const halt_naming_the_store_alone = (field_path: string) => ({
      halted_with_a_storage_failure: true,
      message: expect.stringContaining(`a record in store "${conversations_store_name}", field "${field_path}"`),
      nothing_written: true,
      names_a_record: false,
    });
    expect({
      id_that_is_no_string: await halt_of({ ...conversation, conversation_id: 42 }),
      // The validator reads the title before the id.
      empty_id_and_a_title_that_is_no_string: await halt_of({ ...conversation, conversation_id: "", title: 7 }),
    }).toEqual({
      id_that_is_no_string: halt_naming_the_store_alone("conversation_id"),
      empty_id_and_a_title_that_is_no_string: halt_naming_the_store_alone("title"),
    });
  });

  test("A halt writes nothing: version 1 stays, no copy store.", async () => {
    await store_before_the_upgrade({
      conversations: [
        conversation_with_a_native_fetch_pair("conversation_one"),
        conversation_with_a_native_fetch_pair("conversation_two"),
      ],
      // Read after the conversations, so its halt meets the puts the move of both conversations issued.
      meetings: [
        stored_meeting([
          stored_meeting_turn("meeting_turn_one", [
            fetch_request,
            assistant_message([native_fetch_result("srvtoolu_one"), text_content("The notes take the silence as data.")]),
          ]),
        ]),
      ],
    });
    const before = await read_stored_database();
    const first_open = await puts_issued_while(() => failure_of_the_upgrade());
    const after_the_first_open = await read_stored_database();
    // A second open meets version 1 as it was and runs the upgrade handler again from the start.
    const second_open = await puts_issued_while(() => failure_of_the_upgrade());
    const after_the_second_open = await read_stored_database();
    const puts_of_the_moved_conversations = [
      [conversations_of_version_1_store_name, "conversation_one"],
      [conversations_store_name, "conversation_one"],
      [conversations_of_version_1_store_name, "conversation_two"],
      [conversations_store_name, "conversation_two"],
    ];
    expect({
      puts_issued_before_each_halt: [first_open.puts, second_open.puts],
      each_open_halted_with_a_storage_failure: [
        first_open.result instanceof Storage_failure,
        second_open.result instanceof Storage_failure,
      ],
      second_halt_says_what_the_first_said: message_of(second_open.result) === message_of(first_open.result),
      version_after_each_open: [after_the_first_open.version, after_the_second_open.version],
      store_names_after_each_open: [
        Object.keys(after_the_first_open.object_stores),
        Object.keys(after_the_second_open.object_stores),
      ],
      records_unchanged_after_each_open: [
        JSON.stringify(after_the_first_open.object_stores) === JSON.stringify(before.object_stores),
        JSON.stringify(after_the_second_open.object_stores) === JSON.stringify(before.object_stores),
      ],
    }).toStrictEqual({
      puts_issued_before_each_halt: [puts_of_the_moved_conversations, puts_of_the_moved_conversations],
      each_open_halted_with_a_storage_failure: [true, true],
      second_halt_says_what_the_first_said: true,
      version_after_each_open: [1, 1],
      store_names_after_each_open: [store_names_without_copy_stores, store_names_without_copy_stores],
      records_unchanged_after_each_open: [true, true],
    });
  });

  test("A record without a native fetch pair and without a missing block is not written; a record changed by the backfill alone is.", async () => {
    await store_before_the_upgrade({
      conversations: [
        conversation_with_a_native_fetch_pair("conversation_with_a_native_pair"),
        stored_conversation("conversation_with_a_custom_pair", [
          stored_turn("turn_one", [
            fetch_request,
            assistant_message([text_content("I'll fetch that page."), custom_fetch_call("toolu_one")]),
            user_message_of([custom_fetch_result("toolu_one", page_result_text(fetched_URL, fetched_text))]),
            assistant_message([text_content("The page takes the silence as data.")]),
          ]),
        ]),
        stored_conversation("conversation_with_a_search", [
          stored_turn("turn_one", [
            fetch_request,
            assistant_message([native_search_call, native_search_result, text_content("The search found the notes.")]),
          ]),
        ]),
        // No native fetch pair, and a user message without the block.
        stored_conversation("conversation_with_a_string_prompt", [stored_turn("turn_one", greeting_without_the_block)]),
      ],
      meetings: [stored_meeting([stored_meeting_turn("meeting_turn_one", messages_without_a_fetch)])],
    });
    const upgrade = await puts_issued_while(() => failure_of_the_upgrade());
    expect({ failure: upgrade.result, puts: upgrade.puts }).toStrictEqual({
      failure: undefined,
      puts: [
        [conversations_of_version_1_store_name, "conversation_with_a_native_pair"],
        [conversations_store_name, "conversation_with_a_native_pair"],
        [conversations_of_version_1_store_name, "conversation_with_a_string_prompt"],
        [conversations_store_name, "conversation_with_a_string_prompt"],
      ],
    });
  });

  test("Copy stores hold each changed record exactly as version 1 stored it, keyed as their own stores; unchanged records get none.", async () => {
    // Stored with its fields in another order than its validator builds them, so only the record exactly as it was stored matches its copy.
    const conversation_in_its_stored_order = {
      turns: [stored_turn("turn_one", messages_with_a_native_fetch_pair)],
      title: "Notes on a quiet universe",
      conversation_id: "conversation_one",
      intent_id: "discuss",
      created_at: conversation_created_at,
      conversation_opening: sample_opening,
    };
    const second_changed_conversation = conversation_with_a_native_fetch_pair("conversation_two");
    const unchanged_conversation = stored_conversation("conversation_three", [
      stored_turn("turn_one", messages_without_a_fetch),
    ]);
    const changed_meeting = meeting_with_a_native_fetch_pair();
    await store_before_the_upgrade({
      conversations: [conversation_in_its_stored_order, second_changed_conversation, unchanged_conversation],
      meetings: [changed_meeting],
    });
    const failure = await failure_of_the_upgrade();
    const stored = await read_stored_database();
    expect({
      failure,
      copy_stores: JSON.stringify(copy_stores_of(stored)),
      key_paths: await key_paths_of([
        conversations_of_version_1_store_name,
        conversations_store_name,
        meetings_of_version_1_store_name,
        meetings_store_name,
      ]),
    }).toStrictEqual({
      failure: undefined,
      copy_stores: JSON.stringify({
        [conversations_of_version_1_store_name]: [conversation_in_its_stored_order, second_changed_conversation],
        [meetings_of_version_1_store_name]: [changed_meeting],
      }),
      key_paths: {
        [conversations_of_version_1_store_name]: "conversation_id",
        [conversations_store_name]: "conversation_id",
        [meetings_of_version_1_store_name]: "meeting_kind",
        [meetings_store_name]: "meeting_kind",
      },
    });
  });

  test("A database created at version 2 has no copy stores.", async () => {
    const failure = await failure_of_the_upgrade();
    const stored = await read_stored_database();
    expect({ failure, version: stored.version, store_names: Object.keys(stored.object_stores) }).toStrictEqual({
      failure: undefined,
      version: native_fetch_pair_upgrade_version,
      store_names: store_names_without_copy_stores,
    });
  });

  test("The restore moves archived conversations and the meeting; pre-version-2 and Otis 1 Backups land moved.", async () => {
    const backup_from_before_version_2 = await restore_archive(
      archive_of({
        [conversations_store_name]: [conversation_with_a_native_fetch_pair("conversation_one")],
        [meetings_store_name]: [meeting_with_a_native_fetch_pair()],
      }),
    );
    await clear_all_storage();
    const otis_1_outcome = await restore_otis_1_backup(
      otis_1_state({
        users: [otis_1_user(ada_id, "Ada")],
        object_stores: {
          [conversations_store_name]: [
            otis_1_conversation({
              user_id: ada_id,
              conversation_id: "conversation_ada",
              turns: [stored_turn("turn_one", messages_with_a_native_fetch_pair)],
            }),
          ],
          [meetings_store_name]: [{ user_id: ada_id, ...meeting_with_a_native_fetch_pair() }],
        },
      }),
    );
    const moved_turns = { conversations: [messages_with_the_pair_moved], meetings: [messages_with_the_pair_moved] };
    expect({
      backup_from_before_version_2: {
        outcome: backup_from_before_version_2.outcome,
        messages: messages_of_every_turn(backup_from_before_version_2.stored),
      },
      otis_1_backup: { outcome: otis_1_outcome, messages: messages_of_every_turn(await read_stored_database()) },
    }).toStrictEqual({
      backup_from_before_version_2: { outcome: "restored", messages: moved_turns },
      otis_1_backup: { outcome: "restored", messages: moved_turns },
    });
  });

  test("A record the move cannot read refuses the archive; nothing changes.", async () => {
    write_language("deutsch");
    await write_person_information("information before the restore");
    const before = JSON.stringify(await snapshot_storage());
    const messages_with_an_unanswered_call = [
      fetch_request,
      assistant_message([text_content("I'll read the notes."), native_fetch_call("srvtoolu_unanswered")]),
    ];
    const refusal_of = async (object_stores: Record<string, unknown[]>) => {
      const session = restore_session();
      let refusal: unknown;
      try {
        await restore_from_backup_file(
          backup_file(await build_backup_archive(archive_of(object_stores), backup_created_at)),
          session.dialogs,
        );
      } catch (caught) {
        refusal = caught;
      }
      return {
        refused: refusal instanceof Archive_validation_error,
        message: message_of(refusal),
        questions_asked:
          session.offered_rosters.length + session.reviewed_notices.length + session.overwrite_questions.length,
        nothing_changed: JSON.stringify(await snapshot_storage()) === before,
      };
    };
    expect({
      conversation: await refusal_of({
        [conversations_store_name]: [
          stored_conversation("conversation_unmovable", [stored_turn("turn_one", messages_with_an_unanswered_call)]),
        ],
      }),
      meeting: await refusal_of({
        [meetings_store_name]: [stored_meeting([stored_meeting_turn("meeting_turn_one", messages_with_an_unanswered_call)])],
      }),
    }).toEqual({
      conversation: {
        refused: true,
        message: expect.stringContaining('the conversation "conversation_unmovable"'),
        questions_asked: 0,
        nothing_changed: true,
      },
      meeting: { refused: true, message: expect.stringContaining("the meeting"), questions_asked: 0, nothing_changed: true },
    });
  });

  test("The store-set check counts a copy store on neither side.", async () => {
    const outcome_of_the_check = (live_store_names: readonly string[], archived_store_names: readonly string[]) =>
      name_of_outcome(() => assert_store_sets_match(live_store_names, archived_store_names));
    expect({
      copy_stores_in_the_database_only: await outcome_of_the_check(
        store_names_with_copy_stores,
        store_names_without_copy_stores,
      ),
      copy_stores_in_the_archive_only: await outcome_of_the_check(
        store_names_without_copy_stores,
        store_names_with_copy_stores,
      ),
      copy_stores_on_both_sides: await outcome_of_the_check(store_names_with_copy_stores, store_names_with_copy_stores),
      a_different_copy_store_on_each_side: await outcome_of_the_check(
        [...store_names_without_copy_stores, conversations_of_version_1_store_name],
        [...store_names_without_copy_stores, meetings_of_version_1_store_name],
      ),
      an_archive_lacking_a_store: await outcome_of_the_check(
        store_names_without_copy_stores,
        store_names_without_copy_stores.filter((store_name) => store_name !== notebooks_store_name),
      ),
      an_archive_with_a_store_the_database_lacks: await outcome_of_the_check(store_names_without_copy_stores, [
        ...store_names_without_copy_stores,
        "unknown_store",
      ]),
    }).toEqual({
      copy_stores_in_the_database_only: "returned",
      copy_stores_in_the_archive_only: "returned",
      copy_stores_on_both_sides: "returned",
      a_different_copy_store_on_each_side: "returned",
      an_archive_lacking_a_store: "Persistence_schema_error",
      an_archive_with_a_store_the_database_lacks: "Persistence_schema_error",
    });
  });

  test("The restore fills, empties or leaves out copy stores.", async () => {
    const moved_conversation = stored_conversation("conversation_one", [
      stored_turn("turn_one", messages_with_the_pair_moved),
    ]);
    const moved_meeting = stored_meeting([stored_meeting_turn("meeting_turn_one", messages_with_the_pair_moved)]);
    // As the Backup of a database the upgrade handler ran in holds them: the moved records, and their copies as version 1 stored them.
    const archived_copy_of_the_conversation = conversation_with_a_native_fetch_pair("conversation_one");
    const archived_copy_of_the_meeting = meeting_with_a_native_fetch_pair();
    const copy_in_the_database_before_the_restore = conversation_with_a_native_fetch_pair("conversation_before_the_restore");
    const archive_with_copy_stores = archive_of({
      [conversations_store_name]: [moved_conversation],
      [meetings_store_name]: [moved_meeting],
      [conversations_of_version_1_store_name]: [archived_copy_of_the_conversation],
      [meetings_of_version_1_store_name]: [archived_copy_of_the_meeting],
    });
    const archive_without_copy_stores = archive_of({
      [conversations_store_name]: [moved_conversation],
      [meetings_store_name]: [moved_meeting],
    });
    await store_in_a_database_with_copy_stores({
      [conversations_of_version_1_store_name]: [copy_in_the_database_before_the_restore],
    });
    const filled = await restore_archive(archive_with_copy_stores);
    await clear_all_storage();
    await store_in_a_database_with_copy_stores({
      [conversations_of_version_1_store_name]: [copy_in_the_database_before_the_restore],
      [meetings_of_version_1_store_name]: [archived_copy_of_the_meeting],
    });
    const emptied = await restore_archive(archive_without_copy_stores);
    await clear_all_storage();
    const left_out = await restore_archive(archive_with_copy_stores);
    const observed = (restore: { outcome: Restore_outcome; stored: Stored_database }) => ({
      outcome: restore.outcome,
      store_names: Object.keys(restore.stored.object_stores),
      copy_stores: JSON.stringify(copy_stores_of(restore.stored)),
      record_stores: text_of_the_record_stores(restore.stored),
    });
    const record_stores = JSON.stringify([[moved_conversation], [moved_meeting]]);
    expect({ filled: observed(filled), emptied: observed(emptied), left_out: observed(left_out) }).toStrictEqual({
      filled: {
        outcome: "restored",
        store_names: store_names_with_copy_stores,
        copy_stores: JSON.stringify({
          [conversations_of_version_1_store_name]: [archived_copy_of_the_conversation],
          [meetings_of_version_1_store_name]: [archived_copy_of_the_meeting],
        }),
        record_stores,
      },
      emptied: {
        outcome: "restored",
        store_names: store_names_with_copy_stores,
        copy_stores: JSON.stringify({ [conversations_of_version_1_store_name]: [], [meetings_of_version_1_store_name]: [] }),
        record_stores,
      },
      left_out: {
        outcome: "restored",
        store_names: store_names_without_copy_stores,
        copy_stores: JSON.stringify({}),
        record_stores,
      },
    });
  });

  test("The validators read a copy store with the validator of its own store.", async () => {
    const outcome_of_restoring = async (object_stores: Record<string, unknown[]>): Promise<string> => {
      try {
        return (await restore_archive(archive_of(object_stores))).outcome;
      } catch (caught) {
        return caught instanceof Archive_validation_error ? caught.location : String(caught);
      }
    };
    expect({
      a_conversation_copy_without_turns: await outcome_of_restoring({
        [conversations_of_version_1_store_name]: [
          { ...conversation_with_a_native_fetch_pair("conversation_one"), turns: "not_an_array" },
        ],
      }),
      a_meeting_in_the_copy_store_of_the_conversations: await outcome_of_restoring({
        [conversations_of_version_1_store_name]: [meeting_with_a_native_fetch_pair()],
      }),
      a_conversation_in_the_copy_store_of_the_meetings: await outcome_of_restoring({
        [meetings_of_version_1_store_name]: [conversation_with_a_native_fetch_pair("conversation_one")],
      }),
      a_meeting_in_the_copy_store_of_the_meetings: await outcome_of_restoring({
        [meetings_of_version_1_store_name]: [meeting_with_a_native_fetch_pair()],
      }),
    }).toEqual({
      a_conversation_copy_without_turns: 'the archived record conversations_of_version_1[0], field "turns"',
      a_meeting_in_the_copy_store_of_the_conversations:
        'the archived record conversations_of_version_1[0], field "conversation_id"',
      a_conversation_in_the_copy_store_of_the_meetings: 'the archived record meetings_of_version_1[0], field "meeting_kind"',
      a_meeting_in_the_copy_store_of_the_meetings: "restored",
    });
  });

  test("The Backup takes the copy stores as it takes every object store.", async () => {
    const copy_of_the_conversation = conversation_with_a_native_fetch_pair("conversation_one");
    const copy_of_the_meeting = meeting_with_a_native_fetch_pair();
    await store_in_a_database_with_copy_stores({
      [conversations_of_version_1_store_name]: [copy_of_the_conversation],
      [meetings_of_version_1_store_name]: [copy_of_the_meeting],
    });
    // jsdom downloads nothing: the file the Backup hands to the browser is taken from the object URL it asks for, and the click that would start the download does nothing.
    const handed_files: Blob[] = [];
    const create_object_URL = URL.createObjectURL;
    URL.createObjectURL = (content: Blob | MediaSource): string => {
      if (content instanceof Blob) handed_files.push(content);
      return "blob:backup";
    };
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    try {
      await create_backup_download();
    } finally {
      URL.createObjectURL = create_object_URL;
    }
    const handed_file = handed_files[0];
    if (handed_file === undefined) throw new Error("The Backup handed no file to the browser.");
    const archived = parse_backup_archive(new Uint8Array(await handed_file.arrayBuffer())).state.object_stores;
    expect({
      archived_store_names: Object.keys(archived).sort(),
      archived_copy_stores: JSON.stringify({
        [conversations_of_version_1_store_name]: archived[conversations_of_version_1_store_name],
        [meetings_of_version_1_store_name]: archived[meetings_of_version_1_store_name],
      }),
    }).toStrictEqual({
      archived_store_names: store_names_with_copy_stores,
      archived_copy_stores: JSON.stringify({
        [conversations_of_version_1_store_name]: [copy_of_the_conversation],
        [meetings_of_version_1_store_name]: [copy_of_the_meeting],
      }),
    });
  });

  test("The move leaves a turn's reply text as it is.", async () => {
    const messages = [
      fetch_request,
      assistant_message([
        thinking_content,
        text_content("First the notes."),
        native_fetch_call("srvtoolu_one"),
        text_content("While the page loads."),
        native_fetch_result("srvtoolu_one"),
        text_content("The notes take the silence as data."),
        native_fetch_call("srvtoolu_two", second_fetched_URL),
      ]),
      assistant_message([
        native_fetch_result("srvtoolu_two", { url: second_fetched_URL, source: text_source(second_fetched_text) }),
        text_content("Both pages agree."),
      ]),
    ];
    const upgraded = await conversation_after_the_upgrade(
      stored_conversation("conversation_one", [stored_turn("turn_one", messages)]),
    );
    const moved_messages = upgraded.turns[0]?.messages ?? [];
    const reply_text = "First the notes.\nWhile the page loads.\nThe notes take the silence as data.\nBoth pages agree.";
    // The moved turn holds Otis's text in three assistant messages, two of them before a tool call.
    expect({
      message_count_after_the_move: moved_messages.length,
      reply_text_before_the_move: reply_text_of_transcript(messages as unknown as Message_param[]),
      reply_text_after_the_move: reply_text_of_transcript(moved_messages),
    }).toStrictEqual({
      message_count_after_the_move: 6,
      reply_text_before_the_move: reply_text,
      reply_text_after_the_move: reply_text,
    });
  });

  test("No block: the message timestamp block comes first, `[block, text]`.", async () => {
    const second_turn_created_at = "2026-02-02T08:15:00.000Z";
    const reply = assistant_message([text_content("Hello.")]);
    await store_before_the_upgrade({
      conversations: [
        stored_conversation("conversation_one", [
          stored_turn("turn_one", [user_message("Hello, Otis."), reply]),
          with_created_at(stored_turn("turn_two", [user_message("Still here?"), reply]), second_turn_created_at),
        ]),
      ],
      meetings: [stored_meeting([stored_meeting_turn("meeting_turn_one", [user_message("Hello, Otis."), reply])])],
    });
    const failure = await failure_of_the_upgrade();
    // Each turn's block is rendered from the turn's own created_at, never from the record's.
    expect({ failure, messages: messages_of_every_turn(await read_stored_database()) }).toStrictEqual({
      failure: undefined,
      messages: {
        conversations: [
          [user_message_of([message_timestamp_block_of(turn_created_at), text_content("Hello, Otis.")]), reply],
          [user_message_of([message_timestamp_block_of(second_turn_created_at), text_content("Still here?")]), reply],
        ],
        meetings: [[user_message_of([message_timestamp_block_of(turn_created_at), text_content("Hello, Otis.")]), reply]],
      },
    });
  });

  test("A context window mark: the block comes second, `[mark, block, text]`.", async () => {
    const context_window_mark = render_context_window_block("noon");
    const reply = assistant_message([text_content("Still here.")]);
    const upgraded = await conversation_after_the_upgrade(
      stored_conversation("conversation_one", [
        stored_turn("turn_one", [user_message_of([context_window_mark, text_content("Still with me?")]), reply]),
      ]),
    );
    expect(upgraded.turns[0]?.messages).toStrictEqual([
      user_message_of([context_window_mark, message_timestamp_block_of(turn_created_at), text_content("Still with me?")]),
      reply,
    ]);
  });

  test("A user message `[document, text]` becomes `[block, document, text]`.", async () => {
    const reply = assistant_message([text_content("The notes take the silence as data.")]);
    const upgraded = await conversation_after_the_upgrade(
      stored_conversation("conversation_one", [
        stored_turn("turn_one", [user_message_of([document_content, text_content("What do these notes say?")]), reply]),
      ]),
    );
    expect(upgraded.turns[0]?.messages).toStrictEqual([
      user_message_of([message_timestamp_block_of(turn_created_at), document_content, text_content("What do these notes say?")]),
      reply,
    ]);
  });

  test("A user message that carries the block, first or second, is left exactly as it is by the upgrade and by the restore.", async () => {
    const reply = assistant_message([text_content("Hello.")]);
    // The block as a build before the weekday stored it, so only its opening tag tells that the message carries it.
    const block_first = user_message_of([stored_message_timestamp_block, text_content("Hello, Otis.")]);
    const block_second = user_message_of([
      render_context_window_block("dusk"),
      stored_message_timestamp_block,
      text_content("Still with me?"),
    ]);
    const conversations = [
      stored_conversation("conversation_first", [stored_turn("turn_one", [block_first, reply])]),
      stored_conversation("conversation_second", [stored_turn("turn_one", [block_second, reply])]),
    ];
    const meeting = stored_meeting([stored_meeting_turn("meeting_turn_one", [block_first, reply])]);
    const upgrade = await stored_data_text_around_the_upgrade({ conversations, meetings: [meeting] });
    await clear_all_storage();
    const restore = await restore_archive(
      archive_of({ [conversations_store_name]: conversations, [meetings_store_name]: [meeting] }),
    );
    expect({
      failure: upgrade.failure,
      unchanged_by_the_upgrade: upgrade.after === upgrade.before,
      copy_stores: upgrade.copy_stores,
      outcome_of_the_restore: restore.outcome,
      unchanged_by_the_restore: text_of_the_record_stores(restore.stored) === JSON.stringify([conversations, [meeting]]),
    }).toEqual({
      failure: undefined,
      unchanged_by_the_upgrade: true,
      copy_stores: { [conversations_of_version_1_store_name]: [], [meetings_of_version_1_store_name]: [] },
      outcome_of_the_restore: "restored",
      unchanged_by_the_restore: true,
    });
  });

  test("A second run of the move and the backfill, the restore of a Backup taken after the upgrade, changes nothing.", async () => {
    const reply = assistant_message([text_content("Hello.")]);
    const rather_not_say = user_message_of([text_content("I'd rather not say."), text_content(render_meeting_note())]);
    await store_before_the_upgrade({
      conversations: [
        stored_conversation("conversation_one", [
          stored_turn("turn_one", greeting_without_the_block),
          stored_turn("turn_two", [user_message_of([document_content, text_content("What do these notes say?")]), reply]),
          stored_turn("turn_three", [
            user_message_as_a_string(`Please read ${fetched_URL}`),
            ...messages_with_a_native_fetch_pair.slice(1),
          ]),
        ]),
      ],
      meetings: [
        stored_meeting([
          stored_meeting_turn("meeting_turn_one", greeting_without_the_block),
          stored_meeting_turn("meeting_turn_two", [rather_not_say, reply]),
        ]),
      ],
    });
    const before_the_first_run = text_of_the_record_stores(await read_stored_database());
    const first_run = await failure_of_the_upgrade();
    const after_the_first_run = await read_stored_database();
    await clear_all_storage();
    // A Backup of the upgraded database holds the records as the first run left them, and its restore runs the move and the backfill over them a second time.
    const second_run = await restore_archive(
      archive_of({
        [conversations_store_name]: after_the_first_run.object_stores[conversations_store_name] ?? [],
        [meetings_store_name]: after_the_first_run.object_stores[meetings_store_name] ?? [],
      }),
    );
    expect({
      first_run,
      changed_by_the_first_run: text_of_the_record_stores(after_the_first_run) !== before_the_first_run,
      outcome_of_the_second_run: second_run.outcome,
      unchanged_by_the_second_run:
        text_of_the_record_stores(second_run.stored) === text_of_the_record_stores(after_the_first_run),
    }).toStrictEqual({
      first_run: undefined,
      changed_by_the_first_run: true,
      outcome_of_the_second_run: "restored",
      unchanged_by_the_second_run: true,
    });
  });

  test("A rather-not-say meeting turn `[label, note]` becomes `[block, label, note]`.", async () => {
    const label = text_content("I'd rather not say.");
    const note = text_content(render_meeting_note());
    const reply = assistant_message([text_content("Then we leave it there.")]);
    await store_before_the_upgrade({
      meetings: [stored_meeting([stored_meeting_turn("meeting_turn_one", [user_message_of([label, note]), reply])])],
    });
    const failure = await failure_of_the_upgrade();
    expect({ failure, messages: messages_of_every_turn(await read_stored_database()).meetings }).toStrictEqual({
      failure: undefined,
      messages: [[user_message_of([message_timestamp_block_of(turn_created_at), label, note]), reply]],
    });
  });

  test("The user message gains the block and nothing else; every other message of the turn, a `tool_result` user message among them, is the same object afterwards.", () => {
    const prompt = user_message_as_a_string("Please bring in the manual.");
    // A tool round as the tool loop stores it (drive_tool_loop): the call, and its result in the next message, from the user.
    const call = assistant_message([text_content("I'll bring in the manual."), flow_stream_call]);
    const result = user_message_of([flow_stream_result]);
    const reply = assistant_message([text_content("The manual agrees.")]);
    const conversation = stored_conversation("conversation_one", [stored_turn("turn_one", [prompt, call, result, reply])]);
    const backfilled = move_native_fetch_pairs_of_record(conversations_store_name, conversation) as Stored_conversation;
    const messages: unknown[] = backfilled.turns[0]?.messages ?? [];
    expect({
      user_message: messages[0],
      every_other_message_is_the_same_object: [messages[1] === call, messages[2] === result, messages[3] === reply],
    }).toStrictEqual({
      user_message: user_message_of([message_timestamp_block_of(turn_created_at), text_content("Please bring in the manual.")]),
      every_other_message_is_the_same_object: [true, true, true],
    });
  });

  test("A turn whose first message from the user holds a `tool_result` block is left as it is.", async () => {
    // A result ahead of a prompt, and a result that is the only message from the user.
    const result_ahead_of_a_prompt = [
      user_message_of([flow_stream_result]),
      user_message_as_a_string("And the manual?"),
      assistant_message([text_content("The manual agrees.")]),
    ];
    const result_without_a_prompt = [
      assistant_message([custom_fetch_call("toolu_two")]),
      user_message_of([custom_fetch_result("toolu_two", page_result_text(fetched_URL, fetched_text))]),
      assistant_message([text_content("The notes again.")]),
    ];
    const stored = await stored_data_text_around_the_upgrade({
      conversations: [
        stored_conversation("conversation_one", [
          stored_turn("turn_one", result_ahead_of_a_prompt),
          stored_turn("turn_two", result_without_a_prompt),
        ]),
      ],
    });
    expect({ failure: stored.failure, unchanged: stored.after === stored.before, copy_stores: stored.copy_stores }).toEqual({
      failure: undefined,
      unchanged: true,
      copy_stores: { [conversations_of_version_1_store_name]: [], [meetings_of_version_1_store_name]: [] },
    });
  });

  test("An unreadable `created_at` halts, naming its field path and the conversation or the meeting; nothing is written, copy stores included, also when that turn has the block.", async () => {
    const unreadable_time = "not a time";
    const halt_with = (halting_record: Halting_record, messages: unknown[]): Promise<Backfill_halt_observation> =>
      halt_of_the_upgrade(
        records_with_a_halting_turn(halting_record, messages, (turn) => with_created_at(turn, unreadable_time)),
      );
    const halt_naming = (record_description: string): Backfill_halt_observation => ({
      halted_with_a_storage_failure: true,
      message: expect.stringContaining(
        `The field "turns[1].created_at" of ${record_description} is not a readable time (received "${unreadable_time}")`,
      ),
      nothing_written: true,
    });
    expect({
      conversation_turn_without_the_block: await halt_with("a_conversation_among_others", greeting_without_the_block),
      conversation_turn_with_the_block: await halt_with("a_conversation_among_others", greeting_with_the_block),
      meeting_turn_without_the_block: await halt_with("the_meeting_after_a_moved_conversation", greeting_without_the_block),
      meeting_turn_with_the_block: await halt_with("the_meeting_after_a_moved_conversation", greeting_with_the_block),
    }).toEqual({
      conversation_turn_without_the_block: halt_naming('the conversation "conversation_halting"'),
      conversation_turn_with_the_block: halt_naming('the conversation "conversation_halting"'),
      meeting_turn_without_the_block: halt_naming("the meeting"),
      meeting_turn_with_the_block: halt_naming("the meeting"),
    });
  });

  test("A record changed by the backfill alone is written, and its copy store holds it exactly as version 1 stored it.", async () => {
    // Stored with its fields in another order than its validator builds them, so only the record exactly as it was stored matches its copy.
    const conversation_in_its_stored_order = {
      turns: [stored_turn("turn_one", greeting_without_the_block)],
      conversation_id: "conversation_one",
      intent_id: "discuss",
      created_at: conversation_created_at,
      conversation_opening: sample_opening,
    };
    const meeting = stored_meeting([stored_meeting_turn("meeting_turn_one", greeting_without_the_block)]);
    await store_before_the_upgrade({ conversations: [conversation_in_its_stored_order], meetings: [meeting] });
    const failure = await failure_of_the_upgrade();
    const stored = await read_stored_database();
    const backfilled_messages = [
      user_message_of([message_timestamp_block_of(turn_created_at), text_content("Hello, Otis.")]),
      assistant_message([text_content("Hello.")]),
    ];
    expect({
      failure,
      copy_stores: JSON.stringify(copy_stores_of(stored)),
      messages: messages_of_every_turn(stored),
    }).toStrictEqual({
      failure: undefined,
      copy_stores: JSON.stringify({
        [conversations_of_version_1_store_name]: [conversation_in_its_stored_order],
        [meetings_of_version_1_store_name]: [meeting],
      }),
      messages: { conversations: [backfilled_messages], meetings: [backfilled_messages] },
    });
  });

  test("The restore backfills every turn of a Backup from before the message timestamp, conversations and the meeting.", async () => {
    const backfilled_messages = [
      user_message_of([message_timestamp_block_of(turn_created_at), text_content("Hello, Otis.")]),
      assistant_message([text_content("Hello.")]),
    ];
    const restored = await restore_archive(
      archive_of({
        [conversations_store_name]: [
          stored_conversation("conversation_one", [stored_turn("turn_one", greeting_without_the_block)]),
        ],
        [meetings_store_name]: [stored_meeting([stored_meeting_turn("meeting_turn_one", greeting_without_the_block)])],
      }),
    );
    expect({ outcome: restored.outcome, messages: messages_of_every_turn(restored.stored) }).toStrictEqual({
      outcome: "restored",
      messages: { conversations: [backfilled_messages], meetings: [backfilled_messages] },
    });
  });

  test("The turns of an Otis 1 Backup whose user message is a string land with the block, and the archive file is untouched.", async () => {
    // As Otis 1 stored them: a kept turn whose prompt is a string, and a meeting turn whose message is one.
    const file = await otis_1_backup_file(
      otis_1_state({
        users: [otis_1_user(ada_id, "Ada")],
        object_stores: {
          [conversations_store_name]: [
            otis_1_conversation({ user_id: ada_id, conversation_id: "conversation_ada", turns: [kept_turn("turn_one")] }),
          ],
          [meetings_store_name]: [
            { user_id: ada_id, ...stored_meeting([stored_meeting_turn("meeting_turn_one", greeting_without_the_block)]) },
          ],
        },
      }),
    );
    const bytes_before_the_restore = new Uint8Array(await file.arrayBuffer());
    const outcome = await restore_from_backup_file(file, restore_session().dialogs);
    const bytes_after_the_restore = new Uint8Array(await file.arrayBuffer());
    const archived = parse_backup_archive(bytes_after_the_restore).state.object_stores;
    const first_user_message_of = (record: unknown): unknown =>
      (record as { turns: Array<{ messages: unknown[] }> } | undefined)?.turns[0]?.messages[0];
    expect({
      outcome,
      messages: messages_of_every_turn(await read_stored_database()),
      archive_file_unchanged:
        bytes_after_the_restore.length === bytes_before_the_restore.length &&
        bytes_after_the_restore.every((byte, index) => byte === bytes_before_the_restore[index]),
      archived_user_messages: [
        first_user_message_of(archived[conversations_store_name]?.[0]),
        first_user_message_of(archived[meetings_store_name]?.[0]),
      ],
    }).toStrictEqual({
      outcome: "restored",
      messages: {
        conversations: [[user_message_of([message_timestamp_block_of(turn_created_at), text_content("prompt of turn_one")])]],
        meetings: [
          [
            user_message_of([message_timestamp_block_of(turn_created_at), text_content("Hello, Otis.")]),
            assistant_message([text_content("Hello.")]),
          ],
        ],
      },
      archive_file_unchanged: true,
      archived_user_messages: [user_message_as_a_string("prompt of turn_one"), user_message_as_a_string("Hello, Otis.")],
    });
  });

  test("An unreadable `created_at` refuses the archive.", async () => {
    write_language("deutsch");
    await write_person_information("information before the restore");
    const before = JSON.stringify(await snapshot_storage());
    const unreadable_time = "not a time";
    const refusal_of = async (object_stores: Record<string, unknown[]>) => {
      const session = restore_session();
      let refusal: unknown;
      try {
        await restore_from_backup_file(
          backup_file(await build_backup_archive(archive_of(object_stores), backup_created_at)),
          session.dialogs,
        );
      } catch (caught) {
        refusal = caught;
      }
      return {
        refused: refusal instanceof Archive_validation_error,
        message: message_of(refusal),
        questions_asked:
          session.offered_rosters.length + session.reviewed_notices.length + session.overwrite_questions.length,
        nothing_changed: JSON.stringify(await snapshot_storage()) === before,
      };
    };
    const refusal_naming = (record_description: string) => ({
      refused: true,
      message: expect.stringContaining(
        `The field "turns[0].created_at" of ${record_description} is not a readable time (received "${unreadable_time}")`,
      ),
      questions_asked: 0,
      nothing_changed: true,
    });
    expect({
      conversation: await refusal_of({
        [conversations_store_name]: [
          stored_conversation("conversation_unreadable", [
            with_created_at(stored_turn("turn_one", greeting_without_the_block), unreadable_time),
          ]),
        ],
      }),
      meeting_whose_turn_has_the_block: await refusal_of({
        [meetings_store_name]: [
          stored_meeting([with_created_at(stored_meeting_turn("meeting_turn_one", greeting_with_the_block), unreadable_time)]),
        ],
      }),
    }).toEqual({
      conversation: refusal_naming('the conversation "conversation_unreadable"'),
      meeting_whose_turn_has_the_block: refusal_naming("the meeting"),
    });
  });

  test("A record changed by both the move and the backfill is put once into its store and once into its copy store.", async () => {
    const reply = assistant_message([text_content("Hello.")]);
    const fetch_request_without_the_block = user_message(`Please read ${fetched_URL}`);
    // The move changes the conversation's first turn and the backfill its second; both change the meeting's one turn.
    const conversation = stored_conversation("conversation_one", [
      stored_turn("turn_one", messages_with_a_native_fetch_pair),
      stored_turn("turn_two", [user_message("Hello, Otis."), reply]),
    ]);
    const meeting = stored_meeting([
      stored_meeting_turn("meeting_turn_one", [fetch_request_without_the_block, ...messages_with_a_native_fetch_pair.slice(1)]),
    ]);
    await store_before_the_upgrade({ conversations: [conversation], meetings: [meeting] });
    const upgrade = await puts_issued_while(() => failure_of_the_upgrade());
    const stored = await read_stored_database();
    expect({
      failure: upgrade.result,
      puts: upgrade.puts,
      messages: messages_of_every_turn(stored),
      copy_stores: JSON.stringify(copy_stores_of(stored)),
    }).toStrictEqual({
      failure: undefined,
      puts: [
        [conversations_of_version_1_store_name, "conversation_one"],
        [conversations_store_name, "conversation_one"],
        [meetings_of_version_1_store_name, "meet_otis"],
        [meetings_store_name, "meet_otis"],
      ],
      messages: {
        conversations: [
          messages_with_the_pair_moved,
          [user_message_of([message_timestamp_block_of(turn_created_at), text_content("Hello, Otis.")]), reply],
        ],
        meetings: [
          [
            user_message_of([message_timestamp_block_of(turn_created_at), text_content(`Please read ${fetched_URL}`)]),
            ...messages_with_the_pair_moved.slice(1),
          ],
        ],
      },
      copy_stores: JSON.stringify({
        [conversations_of_version_1_store_name]: [conversation],
        [meetings_of_version_1_store_name]: [meeting],
      }),
    });
  });

  test("A user message whose content is a string becomes the block and then one text block holding the string, `[block, text]`.", async () => {
    const prompt = "Hello, Otis.\n\nAre you there?";
    const reply = assistant_message([text_content("Here.")]);
    await store_before_the_upgrade({
      conversations: [
        stored_conversation("conversation_one", [stored_turn("turn_one", [user_message_as_a_string(prompt), reply])]),
      ],
      meetings: [stored_meeting([stored_meeting_turn("meeting_turn_one", [user_message_as_a_string(prompt), reply])])],
    });
    const failure = await failure_of_the_upgrade();
    const backfilled_messages = [user_message_of([message_timestamp_block_of(turn_created_at), text_content(prompt)]), reply];
    expect({ failure, messages: messages_of_every_turn(await read_stored_database()) }).toStrictEqual({
      failure: undefined,
      messages: { conversations: [backfilled_messages], meetings: [backfilled_messages] },
    });
  });

  test.skipIf(local_weekday_of_the_late_evening_is_the_UTC_one)(
    "The block's weekday is the local weekday of the turn's `created_at`, not the UTC one.",
    async () => {
      const sent_at = new Date(late_evening_UTC);
      const upgraded = await conversation_after_the_upgrade(
        stored_conversation("conversation_one", [
          with_created_at(stored_turn("turn_one", greeting_without_the_block), late_evening_UTC),
        ]),
      );
      const content = upgraded.turns[0]?.messages[0]?.content;
      const block = Array.isArray(content) ? content[0] : undefined;
      const block_text = block?.type === "text" ? block.text : "";
      const [, date_of_the_block, weekday_of_the_block] =
        /^<message_timestamp>(\d{4}-\d{2}-\d{2})T\S+ (\w+)<\/message_timestamp>$/.exec(block_text) ?? [];
      const two_digits = (value: number): string => String(value).padStart(2, "0");
      // The expected block is written out in Europe/Berlin and comes from the renderer in any other zone; the date and the weekday are read here from the local fields of the same Date, and the weekday is compared with the UTC one.
      expect({
        block,
        date_of_the_block,
        weekday_of_the_block,
        weekday_of_the_block_is_the_UTC_one: weekday_of_the_block === english_weekdays[sent_at.getUTCDay()],
      }).toStrictEqual({
        block: message_timestamp_block_of(late_evening_UTC),
        date_of_the_block: `${String(sent_at.getFullYear())}-${two_digits(sent_at.getMonth() + 1)}-${two_digits(sent_at.getDate())}`,
        weekday_of_the_block: english_weekdays[sent_at.getDay()],
        weekday_of_the_block_is_the_UTC_one: false,
      });
    },
  );

  test.runIf(zone_of_the_test === "Europe/Berlin")(
    "2026-10-16T23:30Z in Europe/Berlin gives `2026-10-17T01:30+02:00 Saturday`.",
    async () => {
      const upgraded = await conversation_after_the_upgrade(
        stored_conversation("conversation_one", [
          with_created_at(stored_turn("turn_one", greeting_without_the_block), late_evening_UTC),
        ]),
      );
      expect(upgraded.turns[0]?.messages[0]).toStrictEqual(
        user_message_of([
          text_content("<message_timestamp>2026-10-17T01:30+02:00 Saturday</message_timestamp>"),
          text_content("Hello, Otis."),
        ]),
      );
    },
  );

  test.runIf(zone_of_the_test === "Europe/Berlin")(
    "In Europe/Berlin a turn of January carries `+01:00` and a turn of July `+02:00`, whatever the date the upgrade runs on.",
    async () => {
      // The offset is the one the zone has at the turn's created_at. The date of a run falls in winter time or in summer time and one of the two turns in the other, so an offset taken from the date of the run fails one of them on any date.
      const upgraded = await conversation_after_the_upgrade(
        stored_conversation("conversation_one", [
          with_created_at(stored_turn("turn_of_January", greeting_without_the_block), "2026-01-15T10:00:00.000Z"),
          with_created_at(stored_turn("turn_of_July", greeting_without_the_block), "2026-07-15T10:00:00.000Z"),
        ]),
      );
      expect(upgraded.turns.map((turn) => turn.messages[0])).toStrictEqual([
        user_message_of([
          text_content("<message_timestamp>2026-01-15T11:00+01:00 Thursday</message_timestamp>"),
          text_content("Hello, Otis."),
        ]),
        user_message_of([
          text_content("<message_timestamp>2026-07-15T12:00+02:00 Wednesday</message_timestamp>"),
          text_content("Hello, Otis."),
        ]),
      ]);
    },
  );

  test("A missing or an empty `created_at` halts the update with its field path, and nothing is written.", async () => {
    const halt_at_the_field: Backfill_halt_observation = {
      halted_with_a_storage_failure: true,
      message: expect.stringContaining('field "turns[1].created_at"'),
      nothing_written: true,
    };
    expect(await observe_halts_of_a_missing_or_empty_created_at()).toEqual({
      conversation_turn_without_created_at: halt_at_the_field,
      conversation_turn_with_an_empty_created_at: halt_at_the_field,
      meeting_turn_without_created_at: halt_at_the_field,
      meeting_turn_with_an_empty_created_at: halt_at_the_field,
    });
  });

  test("The halt of a missing or an empty `created_at` names the record, as a halt of the move does.", async () => {
    const messages = Object.fromEntries(
      Object.entries(await observe_halts_of_a_missing_or_empty_created_at()).map(([variant, observation]) => [
        variant,
        observation.message,
      ]),
    );
    expect(messages).toEqual({
      conversation_turn_without_created_at: expect.stringContaining('the conversation "conversation_halting"'),
      conversation_turn_with_an_empty_created_at: expect.stringContaining('the conversation "conversation_halting"'),
      meeting_turn_without_created_at: expect.stringContaining("the meeting"),
      meeting_turn_with_an_empty_created_at: expect.stringContaining("the meeting"),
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

  test("The records with a username are offered: each with its own `user_id` and `username`, in roster order, and none without a username.", async () => {
    const state = otis_1_state({
      users: [otis_1_user(bea_id, "Bea"), otis_1_user("user_without_username", ""), otis_1_user(ada_id, "Ada")],
    });
    const session = restore_session(ada_id);
    await restore_otis_1_backup(state, session);
    expect(session.offered_rosters).toEqual([
      [
        { user_id: bea_id, username: "Bea" },
        { user_id: ada_id, username: "Ada" },
      ],
    ]);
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
        settings: { model: "claude-opus-5" },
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
      routes[step] = await determine_initial_route();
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
    write_first_startup_language("english"); // the person passed the language page before they restored
    expect(await determine_initial_route()).toEqual({ name: "API_key" });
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
