import "fake-indexeddb/auto";

import * as typescript from "typescript";

import { otis_model, otis_reasoning_effort } from "@src/anthropic/anthropic_models";
import type { Message_param, Usage } from "@src/anthropic/anthropic_types";
import { read_all_object_stores } from "@src/backup/persisted_state_transfer";
import { read_browser_log_as_markdown } from "@src/diagnostics/browser_log_store";
import { set_logging_enabled } from "@src/diagnostics/otis_log";
import { default_code_font_id, default_reading_font_id, default_size_id } from "@src/fonts/font_catalog";
import { default_locale_id } from "@src/localisation/locale";
import { set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { create_category, read_all_categories } from "@src/storage/conversation_category_store";
import {
  append_turn_step,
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
  otis_model_storage_key,
  otis_reasoning_effort_storage_key,
  read_API_key_removal_flag,
  read_cache_enabled,
  read_cache_TTL,
  read_default_conversation_settings,
  set_API_key_removal_flag,
  write_cache_enabled,
  write_cache_TTL,
  write_default_otis_model,
  write_default_reasoning_effort,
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

const storage_prefix = "otis_dio_";
const sample_timestamp = "2026-02-01T10:00:00.000Z";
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
  { name: "default model", write: () => write_default_otis_model(otis_model) },
  { name: "default reasoning effort", write: () => write_default_reasoning_effort(otis_reasoning_effort) },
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

// Every case reads a value that `Tasks/Notes/data_vaulting_map.md` names vaulted.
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
  for (const corrupt_case of corrupt_cases) {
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
    corrupt_cases.map((corrupt_case) => [
      corrupt_case.name,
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
    name: "default model",
    key: otis_model_storage_key,
    malformed_value: "no_such_model",
    read: () => read_default_conversation_settings().model,
    default_value: otis_model,
  },
  {
    name: "default reasoning effort",
    key: otis_reasoning_effort_storage_key,
    malformed_value: "no_such_effort",
    read: () => read_default_conversation_settings().reasoning_effort,
    default_value: otis_reasoning_effort,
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

function observe_unvaulted_values_that_are_malformed(): { reads: Record<string, unknown>; halted: boolean } {
  for (const unvaulted_case of unvaulted_cases) {
    window.localStorage.setItem(unvaulted_case.key, unvaulted_case.malformed_value);
  }
  // Installing the halt resets the notice flag, which would otherwise still hold the state a previous test left behind.
  install_storage_failure_halt(document.createElement("div"));
  const reads = Object.fromEntries(unvaulted_cases.map((unvaulted_case) => [unvaulted_case.name, unvaulted_case.read()]));
  return { reads, halted: storage_failure_notice_was_rendered() };
}

const turn_created_at = "2026-02-01T10:00:00.000Z";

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

  test("When an unvaulted value is malformed, the result is a fallback", () => {
    expect(observe_unvaulted_values_that_are_malformed()).toEqual({ reads: unvaulted_defaults, halted: false });
  });
});
