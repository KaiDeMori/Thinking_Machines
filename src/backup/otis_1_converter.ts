import type { Message_param } from "../anthropic/anthropic_types";
import { is_resumable_onboarding_step } from "../initial_route";
import { find_intent_by_id } from "../otis/otis_prose_layers";
import type { Stored_conversation_category } from "../storage/conversation_category_store";
import type { Conversation_settings, Stored_conversation, Stored_turn } from "../storage/conversation_store";
import type { Stored_custom_style } from "../storage/custom_style_store";
import { folded_categories_storage_key } from "../storage/folded_categories_store";
import {
  conversation_categories_store_name,
  conversations_store_name,
  custom_styles_store_name,
  meetings_store_name,
  notebooks_store_name,
  person_information_store_name,
  tool_results_store_name,
} from "../storage/indexed_db";
import type { Meeting_kind, Stored_meeting, Stored_meeting_turn } from "../storage/meeting_store";
import { single_notebook_id, type Stored_notebook } from "../storage/notebook_store";
import { onboarding_completion_flag_storage_key } from "../storage/onboarding_completion_flag_store";
import { onboarding_resume_step_storage_key } from "../storage/onboarding_resume_step_store";
import { single_person_information_id, type Stored_person_information } from "../storage/person_information_store";
import {
  blank_screen_color_storage_key,
  code_font_storage_key,
  expert_world_ids_storage_key,
  font_size_storage_key,
  language_storage_key,
  prompt_box_maximized_storage_key,
  reading_font_storage_key,
  theme_storage_key,
  visual_representation_storage_key,
  wide_column_storage_key,
} from "../storage/preference_store";
import {
  expect_array,
  expect_blob,
  expect_boolean,
  expect_non_empty_string,
  expect_object,
  expect_optional_non_empty_string,
  expect_optional_string,
  expect_string,
  join_field_path,
  Record_validation_error,
} from "../storage/seam/record_validation";
import {
  cache_enabled_storage_key,
  cache_TTL_storage_key,
  model_selection_revealed_storage_key,
  otis_model_storage_key,
  otis_reasoning_effort_storage_key,
} from "../storage/technical_config_storage";
import type { Stored_tool_result } from "../storage/tool_result_store";
import { usage_records_storage_key } from "../storage/usage_records_store";
import type { Persisted_state } from "./backup_archive";

/**
 * The converter: a parsed Otis 1 Backup and the picked Otis 1 user record in, Otis 2 records and the conversion notice out, without storage and without the DOM.
 * The layout it reads is `Tasks/Notes/Otis_1_backup_map.md`. This module is the one place in Otis 2 that knows an Otis 1 shape; the output runs through the validators like the state of any archive.
 */

/** The `format_version` Otis 1 wrote into every manifest. An archive carrying it is handed to this module by the restore. */
export const otis_1_backup_format_version = 1;

const otis_1_roster_key = "thinking_machines.users";
const otis_1_usage_records_key = "thinking_machines.usage_records";
const otis_1_session_state_key_prefix = "thinking_machines.session_state.";

// Otis 1 key to Otis 2 key, the value carried as it is.
const otis_1_technical_configuration_keys: ReadonlyArray<readonly [string, string]> = [
  ["thinking_machines.cache_enabled", cache_enabled_storage_key],
  ["thinking_machines.cache_TTL", cache_TTL_storage_key],
  ["thinking_machines.otis_model", otis_model_storage_key],
  ["thinking_machines.otis_reasoning_effort", otis_reasoning_effort_storage_key],
  ["thinking_machines.model_selection_revealed", model_selection_revealed_storage_key],
];

// The theme id the first Otis 1 upload wrote, and the id it was renamed to in the second.
const renamed_theme_ids: Readonly<Record<string, string>> = { pastel: "pastel_rose" };

/** The intent a conversation continues with when Otis 2 does not know its intent id; the conversion notice names its question. */
export const replacement_intent_id = "discuss";

const otis_1_meeting_kind: Meeting_kind = "meet_otis";

/** One entry of the roster, as the page lists it for the pick. */
export interface Otis_1_user_record {
  user_id: string;
  username: string;
}

/** What the converter did not carry across for one conversation. */
export interface Conversion_notice_conversation {
  /** The taxonomy title; null for an unsorted conversation. */
  title: string | null;
  created_at: string;
  never_answered_turn_count: number;
  failed_turn_count: number;
  /** The original intent id when Otis 2 does not know it and the conversation continues as `discuss`; null otherwise. */
  replaced_intent_id: string | null;
}

/** Everything the converter did not carry across, for the person to read before the overwrite question. */
export interface Conversion_notice {
  /** The username of the picked Otis 1 user record, which Otis 2 does not keep. */
  username: string;
  /** The usernames of the other named Otis 1 user records, whose data is not restored. */
  usernames_left_behind: string[];
  /** The prompt text typed in Otis 1 and never sent; null when there is none. */
  unsent_draft: string | null;
  /** The conversations with something to say; a conversation carried whole has no line. */
  conversations: Conversion_notice_conversation[];
}

export interface Conversion_outcome {
  state: Persisted_state;
  conversion_notice: Conversion_notice;
}

/** The archive carries the Otis 1 format version and is not an Otis 1 Backup, or holds no Otis 1 user to restore. */
export class Otis_1_backup_error extends Error {
  constructor(detail: string) {
    super(`The file is not an Otis 1 Backup that can be restored: ${detail}. Nothing was restored and nothing was changed.`);
    this.name = "Otis_1_backup_error";
  }
}

interface Otis_1_stored_user extends Otis_1_user_record {
  language: string | null;
  theme: string | null;
  visual_representation: string | null;
  reading_font: string | null;
  code_font: string | null;
  font_size: string | null;
  expert_world_ids: string[];
  blank_screen_color: string | null;
  wide_column: boolean;
  prompt_box_maximized: boolean;
}

interface Otis_1_session_state {
  unsent_draft: string | null;
  onboarding_resume_step: string | null;
  folded_category_ids: string[];
}

/** The named Otis 1 user records of the archive, in roster order. */
export function read_otis_1_roster(state: Persisted_state): Otis_1_user_record[] {
  const roster = read_otis_1_stored_users(state).filter((record) => record.username !== "");
  if (roster.length === 0) throw new Otis_1_backup_error("its roster holds no named Otis 1 user");
  return roster.map((record) => ({ user_id: record.user_id, username: record.username }));
}

export function convert_from_otis_1_backup(
  state: Persisted_state,
  user_id: string,
  settings: Conversation_settings,
): Conversion_outcome {
  const stored_users = read_otis_1_stored_users(state);
  const picked = stored_users.find((record) => record.user_id === user_id);
  if (picked === undefined) throw new Otis_1_backup_error(`its roster holds no Otis 1 user with the id "${user_id}"`);

  const conversations = convert_conversations(state, user_id, settings);
  const tool_results = convert_tool_results(state, conversations.kept_turn_ids);
  const notebook = convert_notebook(state, user_id);
  const person_information = convert_person_information(state, user_id);
  const meeting = convert_meeting(state, user_id);
  const session_state = read_otis_1_session_state(state, user_id);

  const local_storage: Record<string, string> = {};
  write_preference_entries(local_storage, picked);
  for (const [otis_1_key, otis_2_key] of [
    [otis_1_usage_records_key, usage_records_storage_key] as const,
    ...otis_1_technical_configuration_keys,
  ]) {
    const value = state.local_storage[otis_1_key];
    if (value !== undefined) local_storage[otis_2_key] = value;
  }
  if (session_state.folded_category_ids.length > 0) {
    local_storage[folded_categories_storage_key] = JSON.stringify(session_state.folded_category_ids);
  }
  // Otis 1 shows Home to a named user without a resumable step, so such a user is past the onboarding.
  if (is_resumable_onboarding_step(session_state.onboarding_resume_step)) {
    local_storage[onboarding_resume_step_storage_key] = session_state.onboarding_resume_step;
  } else {
    local_storage[onboarding_completion_flag_storage_key] = "true";
  }

  return {
    state: {
      local_storage,
      object_stores: {
        [conversations_store_name]: conversations.records,
        [conversation_categories_store_name]: convert_categories(state, user_id),
        [notebooks_store_name]: notebook === null ? [] : [notebook],
        [person_information_store_name]: person_information === null ? [] : [person_information],
        [meetings_store_name]: meeting === null ? [] : [meeting],
        [custom_styles_store_name]: convert_custom_styles(state, user_id),
        [tool_results_store_name]: tool_results,
      },
    },
    conversion_notice: {
      username: picked.username,
      usernames_left_behind: stored_users
        .filter((record) => record.user_id !== user_id && record.username !== "")
        .map((record) => record.username),
      unsent_draft: session_state.unsent_draft,
      conversations: conversations.notice,
    },
  };
}

function read_otis_1_stored_users(state: Persisted_state): Otis_1_stored_user[] {
  const raw = state.local_storage[otis_1_roster_key];
  if (raw === undefined) throw new Otis_1_backup_error("it holds no roster of Otis 1 users");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Otis_1_backup_error("its roster of Otis 1 users is not valid JSON");
  }
  return expect_array(parsed, otis_1_roster_key).map((value, index) => {
    const path = `${otis_1_roster_key}[${index}]`;
    const record = expect_object(value, path);
    return {
      user_id: expect_non_empty_string(record.user_id, join_field_path(path, "user_id")),
      username: expect_string(record.username, join_field_path(path, "username")),
      // The preferences are read the way Otis 2 reads its own: a value that is not there, or not what the build expects, reads as the default, which here means no entry.
      language: read_optional_preference(record.language),
      theme: read_optional_preference(record.theme),
      visual_representation: read_optional_preference(record.visual_representation),
      reading_font: read_optional_preference(record.reading_font),
      code_font: read_optional_preference(record.code_font),
      font_size: read_optional_preference(record.font_size),
      expert_world_ids: Array.isArray(record.expert_world_ids)
        ? record.expert_world_ids.filter((entry): entry is string => typeof entry === "string" && entry !== "")
        : [],
      blank_screen_color: read_optional_preference(record.blank_screen_color),
      wide_column: record.wide_column === true,
      prompt_box_maximized: record.prompt_box_maximized === true,
    };
  });
}

function read_optional_preference(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

function write_preference_entries(local_storage: Record<string, string>, user: Otis_1_stored_user): void {
  const string_preferences: ReadonlyArray<readonly [string | null, string]> = [
    [user.language, language_storage_key],
    [user.theme === null ? null : (renamed_theme_ids[user.theme] ?? user.theme), theme_storage_key],
    [user.visual_representation, visual_representation_storage_key],
    [user.reading_font, reading_font_storage_key],
    [user.code_font, code_font_storage_key],
    [user.font_size, font_size_storage_key],
    [user.blank_screen_color, blank_screen_color_storage_key],
  ];
  for (const [value, key] of string_preferences) {
    if (value !== null) local_storage[key] = value;
  }
  local_storage[wide_column_storage_key] = String(user.wide_column);
  local_storage[prompt_box_maximized_storage_key] = String(user.prompt_box_maximized);
  if (user.expert_world_ids.length > 0) {
    local_storage[expert_world_ids_storage_key] = JSON.stringify(user.expert_world_ids);
  }
}

// Otis 1 reads its session state with casts and treats anything unreadable as empty; the same reading here.
function read_otis_1_session_state(state: Persisted_state, user_id: string): Otis_1_session_state {
  const empty: Otis_1_session_state = { unsent_draft: null, onboarding_resume_step: null, folded_category_ids: [] };
  const raw = state.local_storage[otis_1_session_state_key_prefix + user_id];
  if (raw === undefined) return empty;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return empty;
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return empty;
  const record = parsed as Record<string, unknown>;
  return {
    unsent_draft: read_optional_preference(record.turn_draft),
    onboarding_resume_step: read_optional_preference(record.onboarding_resume_step),
    folded_category_ids: Array.isArray(record.folded_category_ids)
      ? record.folded_category_ids.filter((entry): entry is string => typeof entry === "string" && entry !== "")
      : [],
  };
}

function read_store(state: Persisted_state, store_name: string): unknown[] {
  const records = state.object_stores[store_name];
  if (records === undefined) throw new Otis_1_backup_error(`it holds no store "${store_name}"`);
  return records;
}

// The records of a per-user store that belong to the picked user, each with its archive path for the validation messages.
function read_records_of_user(
  state: Persisted_state,
  store_name: string,
  user_id: string,
): Array<{ record: Record<string, unknown>; path: string }> {
  const owned: Array<{ record: Record<string, unknown>; path: string }> = [];
  read_store(state, store_name).forEach((value, index) => {
    const path = `${store_name}[${index}]`;
    const record = expect_object(value, path);
    if (expect_non_empty_string(record.user_id, join_field_path(path, "user_id")) === user_id) {
      owned.push({ record, path });
    }
  });
  return owned;
}

type Turn_conversion = { kind: "kept"; turn: Stored_turn } | { kind: "never_answered" } | { kind: "failed" };

function convert_conversations(
  state: Persisted_state,
  user_id: string,
  settings: Conversation_settings,
): { records: Stored_conversation[]; notice: Conversion_notice_conversation[]; kept_turn_ids: Set<string> } {
  const records: Stored_conversation[] = [];
  const notice: Conversion_notice_conversation[] = [];
  const kept_turn_ids = new Set<string>();
  for (const { record, path } of read_records_of_user(state, conversations_store_name, user_id)) {
    const turns_path = join_field_path(path, "turns");
    const turns: Stored_turn[] = [];
    let never_answered_turn_count = 0;
    let failed_turn_count = 0;
    expect_array(record.turns, turns_path).forEach((turn_value, turn_index) => {
      const conversion = convert_turn(turn_value, `${turns_path}[${turn_index}]`);
      if (conversion.kind === "kept") {
        turns.push(conversion.turn);
        kept_turn_ids.add(conversion.turn.turn_id);
      } else if (conversion.kind === "never_answered") {
        never_answered_turn_count += 1;
      } else {
        failed_turn_count += 1;
      }
    });

    const original_intent_id = expect_non_empty_string(record.intent_id, join_field_path(path, "intent_id"));
    const intent_known = find_intent_by_id(original_intent_id) !== undefined;
    const title = expect_optional_string(record.title, join_field_path(path, "title"));
    const summary = expect_optional_string(record.summary, join_field_path(path, "summary"));
    const category_id = expect_optional_non_empty_string(record.category_id, join_field_path(path, "category_id"));
    const sorted_at = expect_optional_string(record.sorted_at, join_field_path(path, "sorted_at"));
    const converted: Stored_conversation = {
      conversation_id: expect_non_empty_string(record.conversation_id, join_field_path(path, "conversation_id")),
      intent_id: intent_known ? original_intent_id : replacement_intent_id,
      created_at: expect_non_empty_string(record.created_at, join_field_path(path, "created_at")),
      conversation_opening: expect_object(
        record.conversation_opening,
        join_field_path(path, "conversation_opening"),
      ) as unknown as Message_param,
      // Otis 1 stored no model on a conversation; the restore hands in the app's selected model at the time of the restore.
      settings,
      turns,
      ...(title === undefined ? {} : { title }),
      ...(summary === undefined ? {} : { summary }),
      ...(category_id === undefined ? {} : { category_id }),
      ...(sorted_at === undefined ? {} : { sorted_at }),
    };
    records.push(converted);
    if (never_answered_turn_count > 0 || failed_turn_count > 0 || !intent_known) {
      notice.push({
        title: title ?? null,
        created_at: converted.created_at,
        never_answered_turn_count,
        failed_turn_count,
        replaced_intent_id: intent_known ? null : original_intent_id,
      });
    }
  }
  return { records, notice, kept_turn_ids };
}

// An Otis 1 turn is written before its reply arrives and keeps a failure as `resolved_status`; an Otis 2 turn exists only with its complete reply, so the other kinds have no shape to be carried in.
function convert_turn(value: unknown, path: string): Turn_conversion {
  const record = expect_object(value, path);
  const turn_status = expect_string(record.turn_status, join_field_path(path, "turn_status"));
  if (turn_status === "awaiting_reply") return { kind: "never_answered" };
  if (record.resolved_status !== undefined) return { kind: "failed" };
  if (!Array.isArray(record.messages) || typeof record.message_id !== "string") return { kind: "never_answered" };
  if (turn_status !== "ready_to_reveal" && turn_status !== "complete") {
    throw new Record_validation_error({
      field_path: join_field_path(path, "turn_status"),
      detail: `holds ${JSON.stringify(turn_status)}, which Otis 1 never wrote`,
    });
  }
  const intent_id = expect_non_empty_string(record.intent_id, join_field_path(path, "intent_id"));
  return {
    kind: "kept",
    turn: {
      turn_id: expect_non_empty_string(record.turn_id, join_field_path(path, "turn_id")),
      intent_id: find_intent_by_id(intent_id) === undefined ? replacement_intent_id : intent_id,
      user_prompt: expect_string(record.user_prompt, join_field_path(path, "user_prompt")),
      turn_status,
      created_at: expect_non_empty_string(record.created_at, join_field_path(path, "created_at")),
      messages: record.messages as Message_param[],
      message_id: record.message_id,
    },
  };
}

function convert_categories(state: Persisted_state, user_id: string): Stored_conversation_category[] {
  return read_records_of_user(state, conversation_categories_store_name, user_id).map(({ record, path }) => ({
    category_id: expect_non_empty_string(record.category_id, join_field_path(path, "category_id")),
    name: expect_non_empty_string(record.name, join_field_path(path, "name")),
    created_at: expect_non_empty_string(record.created_at, join_field_path(path, "created_at")),
  }));
}

function convert_notebook(state: Persisted_state, user_id: string): Stored_notebook | null {
  const owned = read_records_of_user(state, notebooks_store_name, user_id)[0];
  if (owned === undefined) return null;
  const pages_path = join_field_path(owned.path, "pages");
  return {
    notebook_id: single_notebook_id,
    pages: Object.fromEntries(
      Object.entries(expect_object(owned.record.pages, pages_path)).map(([page_title, markdown]): [string, string] => [
        page_title,
        expect_string(markdown, join_field_path(pages_path, page_title)),
      ]),
    ),
  };
}

function convert_person_information(state: Persisted_state, user_id: string): Stored_person_information | null {
  const owned = read_records_of_user(state, person_information_store_name, user_id)[0];
  if (owned === undefined) return null;
  return {
    person_information_id: single_person_information_id,
    content: expect_string(owned.record.content, join_field_path(owned.path, "content")),
  };
}

function convert_meeting(state: Persisted_state, user_id: string): Stored_meeting | null {
  const owned = read_records_of_user(state, meetings_store_name, user_id).find(
    ({ record }) => record.meeting_kind === otis_1_meeting_kind,
  );
  if (owned === undefined) return null;
  const turns_path = join_field_path(owned.path, "turns");
  const turns: Stored_meeting_turn[] = [];
  expect_array(owned.record.turns, turns_path).forEach((turn_value, turn_index) => {
    const path = `${turns_path}[${turn_index}]`;
    const turn = expect_object(turn_value, path);
    // A meeting turn whose reply was never stored has no shape in Otis 2 and nothing the person saw answered.
    if (!Array.isArray(turn.messages) || typeof turn.message_id !== "string") return;
    turns.push({
      turn_id: expect_non_empty_string(turn.turn_id, join_field_path(path, "turn_id")),
      user_message: expect_string(turn.user_message, join_field_path(path, "user_message")),
      wraps: expect_boolean(turn.wraps, join_field_path(path, "wraps")),
      created_at: expect_non_empty_string(turn.created_at, join_field_path(path, "created_at")),
      messages: turn.messages as Message_param[],
      message_id: turn.message_id,
    });
  });
  return {
    meeting_kind: otis_1_meeting_kind,
    wrapped: expect_boolean(owned.record.wrapped, join_field_path(owned.path, "wrapped")),
    created_at: expect_non_empty_string(owned.record.created_at, join_field_path(owned.path, "created_at")),
    turns,
  };
}

function convert_custom_styles(state: Persisted_state, user_id: string): Stored_custom_style[] {
  return read_records_of_user(state, custom_styles_store_name, user_id).map(({ record, path }) => ({
    style_id: expect_non_empty_string(record.style_id, join_field_path(path, "style_id")),
    world_id: expect_non_empty_string(record.world_id, join_field_path(path, "world_id")),
    display_name: expect_string(record.display_name, join_field_path(path, "display_name")),
    created_at: expect_non_empty_string(record.created_at, join_field_path(path, "created_at")),
    image_blob: expect_blob(record.image_blob, join_field_path(path, "image_blob")),
    settings: expect_object(record.settings, join_field_path(path, "settings")),
  }));
}

// Tool results carry no user id; the ones of the kept turns are carried, the others belong to deleted turns or to other users.
function convert_tool_results(state: Persisted_state, kept_turn_ids: ReadonlySet<string>): Stored_tool_result[] {
  const converted: Stored_tool_result[] = [];
  read_store(state, tool_results_store_name).forEach((value, index) => {
    const path = `${tool_results_store_name}[${index}]`;
    const record = expect_object(value, path);
    const turn_id = expect_non_empty_string(record.turn_id, join_field_path(path, "turn_id"));
    if (!kept_turn_ids.has(turn_id)) return;
    const result_path = join_field_path(path, "result");
    const result = expect_object(record.result, result_path);
    converted.push({
      turn_id,
      tool_use_id: expect_non_empty_string(record.tool_use_id, join_field_path(path, "tool_use_id")),
      tool_name: expect_non_empty_string(record.tool_name, join_field_path(path, "tool_name")),
      result:
        result.outcome === "ok"
          ? { outcome: "ok", record: expect_object(result.record, join_field_path(result_path, "record")) }
          : {
              outcome: "error",
              // Otis 1 left both fields optional; Otis 2 requires them, and an empty string says nothing was recorded.
              status: expect_optional_string(result.status, join_field_path(result_path, "status")) ?? "",
              detail: expect_optional_string(result.detail, join_field_path(result_path, "detail")) ?? "",
            },
    });
  });
  return converted;
}
