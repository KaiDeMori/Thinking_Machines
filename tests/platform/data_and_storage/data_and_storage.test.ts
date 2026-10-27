import "fake-indexeddb/auto";

import { otis_model, otis_reasoning_effort } from "@src/anthropic/anthropic_models";
import { read_browser_log_as_markdown } from "@src/diagnostics/browser_log_store";
import { set_logging_enabled } from "@src/diagnostics/otis_log";
import { set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { create_category } from "@src/storage/conversation_category_store";
import { create_conversation } from "@src/storage/conversation_store";
import { build_custom_style_record, put_custom_style } from "@src/storage/custom_style_store";
import { set_category_folded } from "@src/storage/folded_categories_store";
import { meetings_store_name, tool_results_store_name } from "@src/storage/indexed_db";
import { append_meeting_turn_step } from "@src/storage/meeting_store";
import { write_notebook_page } from "@src/storage/notebook_store";
import { set_onboarding_completion_flag } from "@src/storage/onboarding_completion_flag_store";
import { save_onboarding_resume_step } from "@src/storage/onboarding_resume_step_store";
import { write_person_information } from "@src/storage/person_information_store";
import {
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
import {
  set_API_key_removal_flag,
  write_cache_enabled,
  write_cache_TTL,
  write_default_otis_model,
  write_default_reasoning_effort,
  write_stored_api_key,
} from "@src/storage/technical_config_storage";
import { put_tool_results_step, to_stored_tool_results } from "@src/storage/tool_result_store";
import { save_unsent_prompt } from "@src/storage/unsent_prompt_store";
import { append_usage_record } from "@src/storage/usage_records_store";
import { set_pagemark } from "@src/storage/pagemark_store";

import {
  local_storage_entries,
  reset_storage_around_every_test,
  sample_meeting_turn,
  sample_opening,
  sample_timestamp,
  sample_usage_record,
} from "./helpers";

reset_storage_around_every_test();

const storage_prefix = "otis_dio_";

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
  { name: "logging flag", write: () => set_logging_enabled(false) },
];

const other_value_writers: Value_writer[] = [
  { name: "usage record", write: () => append_usage_record(sample_usage_record) },
  {
    name: "pagemark",
    write: () =>
      set_pagemark({
        conversation_id: "conversation_one",
        turn_id: "turn_one",
        glyph: "star",
        colour: "yellow",
        created_at: sample_timestamp,
      }),
  },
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

describe("Data and storage", () => {
  test("Every localStorage key starts with the storage prefix `otis_dio_`.", async () => {
    expect(await observe_local_storage_keys()).toEqual({ keys_were_written: true, keys_without_the_prefix: [] });
  });

  test("Every IndexedDB database name starts with the storage prefix `otis_dio_`.", async () => {
    expect(await observe_database_names()).toEqual({ both_databases_exist: true, names_without_the_prefix: [] });
  });
});
