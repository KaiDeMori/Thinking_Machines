import "fake-indexeddb/auto";

import { otis_model, otis_reasoning_effort } from "@src/anthropic/anthropic_models";
import { default_code_font_id, default_reading_font_id, default_size_id } from "@src/fonts/font_catalog";
import { default_locale_id } from "@src/localisation/locale";
import { read_all_categories } from "@src/storage/conversation_category_store";
import { mark_turn_revealed, read_all_conversations, read_conversation_by_id } from "@src/storage/conversation_store";
import { read_all_custom_styles } from "@src/storage/custom_style_store";
import { folded_categories_storage_key, read_folded_categories } from "@src/storage/folded_categories_store";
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
import { read_meeting } from "@src/storage/meeting_store";
import { read_notebook } from "@src/storage/notebook_store";
import {
  onboarding_completion_flag_storage_key,
  read_onboarding_completion_flag,
} from "@src/storage/onboarding_completion_flag_store";
import { read_person_information } from "@src/storage/person_information_store";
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
} from "@src/storage/preference_store";
import { Storage_failure } from "@src/storage/seam/storage_failure";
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
} from "@src/storage/technical_config_storage";
import { read_tool_results_for_turns } from "@src/storage/tool_result_store";
import { append_usage_record, read_usage_records, usage_records_storage_key } from "@src/storage/usage_records_store";
import { install_storage_failure_halt, storage_failure_notice_was_rendered } from "@src/storage_failure_halt";
import { default_theme_id } from "@src/theme/theme_catalog";
import { no_visual_representation_id } from "@src/visual_representation/visual_representation_catalog";

import {
  clear_all_storage,
  reset_storage_around_every_test,
  sample_opening,
  sample_timestamp,
  sample_usage_record,
  snapshot_storage,
} from "./helpers";

reset_storage_around_every_test();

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

describe("Unreadable stored values", () => {
  test("When a vaulted value is present and cannot be read, the result is a vault halt", async () => {
    expect(await observe_vault_halts()).toEqual(every_vault_halt_is_complete());
  });

  test("When an unvaulted value is malformed, the result is a fallback", () => {
    expect(observe_unvaulted_values_that_are_malformed()).toEqual({ reads: unvaulted_defaults, halted: false });
  });
});
