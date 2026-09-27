import { describe, it, expect, beforeEach, afterEach } from "vitest";

import { assert_archived_state_valid, Archive_validation_error } from "@src/backup/archive_validation";
import type { Persisted_state } from "@src/backup/backup_archive";
import {
  conversation_categories_store_name,
  conversations_store_name,
  custom_styles_store_name,
  meetings_store_name,
  notebooks_store_name,
  person_information_store_name,
  tool_results_store_name,
} from "@src/storage/indexed_db";
import { expert_world_ids_storage_key } from "@src/storage/preference_store";
import { folded_categories_storage_key } from "@src/storage/folded_categories_store";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";
import { usage_records_storage_key } from "@src/storage/usage_records_store";
import { watch_time_by_world_storage_key } from "@src/storage/watch_time_by_world_store";

function conversation_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    conversation_id: "conversation-1",
    intent_id: "discuss",
    created_at: "2026-01-01T00:00:00.000Z",
    conversation_opening: {},
    turns: [
      {
        turn_id: "turn-1",
        intent_id: "discuss",
        user_prompt: "hi",
        turn_status: "complete",
        created_at: "2026-01-01T00:00:00.000Z",
      },
    ],
    ...overrides,
  };
}

function category_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    category_id: "category-1",
    name: "Category",
    created_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function notebook_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { notebook_id: "notebook", pages: { "The sea": "text" }, ...overrides };
}

function person_information_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { person_information_id: "person_information", content: "notes", ...overrides };
}

function meeting_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    meeting_kind: "meet_otis",
    wrapped: false,
    created_at: "2026-01-01T00:00:00.000Z",
    turns: [],
    ...overrides,
  };
}

function custom_style_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    style_id: "style-1",
    world_id: "world-1",
    display_name: "Style",
    created_at: "2026-01-01T00:00:00.000Z",
    image_blob: new Blob(["x"], { type: "image/avif" }),
    settings: {},
    ...overrides,
  };
}

function tool_result_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    turn_id: "turn-1",
    tool_use_id: "tool-1",
    tool_name: "tool",
    result: { outcome: "ok", record: {} },
    ...overrides,
  };
}

function usage_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    recorded_at: "2026-01-01T00:00:00.000Z",
    purpose: "call_model",
    round: 0,
    model: "claude-sonnet-5",
    message_id: "msg_1",
    usage: { input_tokens: 1, output_tokens: 2 },
    ...overrides,
  };
}

function valid_state(): Persisted_state {
  return {
    object_stores: {
      [conversations_store_name]: [conversation_record()],
      [conversation_categories_store_name]: [category_record()],
      [notebooks_store_name]: [notebook_record()],
      [person_information_store_name]: [person_information_record()],
      [meetings_store_name]: [meeting_record()],
      [custom_styles_store_name]: [custom_style_record()],
      [tool_results_store_name]: [tool_result_record()],
    },
    local_storage: {
      [usage_records_storage_key]: JSON.stringify([usage_record()]),
      [expert_world_ids_storage_key]: JSON.stringify(["clouds_in_the_sky"]),
      [watch_time_by_world_storage_key]: JSON.stringify({ clouds_in_the_sky: 1000 }),
      [folded_categories_storage_key]: JSON.stringify(["category-1"]),
      "otis_dio_theme": "dark",
      "otis_dio_model": "claude-sonnet-5",
    },
  };
}

function empty_state(): Persisted_state {
  return {
    object_stores: {
      [conversations_store_name]: [],
      [conversation_categories_store_name]: [],
      [notebooks_store_name]: [],
      [person_information_store_name]: [],
      [meetings_store_name]: [],
      [custom_styles_store_name]: [],
      [tool_results_store_name]: [],
    },
    local_storage: {},
  };
}

describe("archive_validation — assert_archived_state_valid", () => {
  let received_failures: Storage_failure[];

  beforeEach(() => {
    received_failures = [];
    register_storage_failure_handler((failure) => received_failures.push(failure));
  });

  afterEach(() => {
    clear_storage_failure_handler();
  });

  it("a valid state passes", () => {
    expect(() => assert_archived_state_valid(valid_state())).not.toThrow();
    expect(received_failures).toHaveLength(0);
  });

  it("an empty state passes", () => {
    expect(() => assert_archived_state_valid(empty_state())).not.toThrow();
    expect(received_failures).toHaveLength(0);
  });

  describe("one damaged record per object store", () => {
    const cases: Array<{
      store_name: string;
      damage: (state: Persisted_state) => void;
      field: string;
    }> = [
      {
        store_name: conversations_store_name,
        damage: (state) => {
          const turns = (state.object_stores[conversations_store_name]![0] as Record<string, unknown>)
            .turns as Array<Record<string, unknown>>;
          delete turns[0]!.turn_id;
        },
        field: 'field "turns[0].turn_id"',
      },
      {
        store_name: conversation_categories_store_name,
        damage: (state) => {
          (state.object_stores[conversation_categories_store_name]![0] as Record<string, unknown>).name = "";
        },
        field: 'field "name"',
      },
      {
        store_name: notebooks_store_name,
        damage: (state) => {
          (state.object_stores[notebooks_store_name]![0] as Record<string, unknown>).pages = [];
        },
        field: 'field "pages"',
      },
      {
        store_name: person_information_store_name,
        damage: (state) => {
          (state.object_stores[person_information_store_name]![0] as Record<string, unknown>).content = 5;
        },
        field: 'field "content"',
      },
      {
        store_name: meetings_store_name,
        damage: (state) => {
          (state.object_stores[meetings_store_name]![0] as Record<string, unknown>).meeting_kind = "meet_someone";
        },
        field: 'field "meeting_kind"',
      },
      {
        store_name: custom_styles_store_name,
        damage: (state) => {
          (state.object_stores[custom_styles_store_name]![0] as Record<string, unknown>).image_blob = "blob";
        },
        field: 'field "image_blob"',
      },
      {
        store_name: tool_results_store_name,
        damage: (state) => {
          delete (state.object_stores[tool_results_store_name]![0] as Record<string, unknown>).result;
        },
        field: 'field "result"',
      },
    ];

    for (const test_case of cases) {
      it(`${test_case.store_name} refuses on a damaged record`, () => {
        const state = valid_state();
        test_case.damage(state);

        let caught: unknown;
        try {
          assert_archived_state_valid(state);
        } catch (error) {
          caught = error;
        }

        expect(caught).toBeInstanceOf(Archive_validation_error);
        expect(caught).not.toBeInstanceOf(Storage_failure);
        expect((caught as Archive_validation_error).message).toContain(`${test_case.store_name}[0]`);
        expect((caught as Archive_validation_error).message).toContain(test_case.field);
        expect(received_failures).toHaveLength(0);
      });
    }
  });

  it("an archived notebooks record without notebook_id is refused naming field notebook_id", () => {
    const state: Persisted_state = { local_storage: {}, object_stores: { notebooks: [{ pages: {} }] } };

    let caught: unknown;
    try {
      assert_archived_state_valid(state);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Archive_validation_error);
    expect((caught as Archive_validation_error).location).toBe('the archived record notebooks[0], field "notebook_id"');
  });

  it("an archived person_information record whose person_information_id names no allowed value is refused naming field person_information_id", () => {
    const state: Persisted_state = {
      local_storage: {},
      object_stores: { person_information: [{ person_information_id: "other", content: "" }] },
    };

    let caught: unknown;
    try {
      assert_archived_state_valid(state);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Archive_validation_error);
    expect((caught as Archive_validation_error).location).toBe(
      'the archived record person_information[0], field "person_information_id"',
    );
  });

  it("a well-formed notebooks record alongside a conversation passes", () => {
    const state: Persisted_state = {
      local_storage: {},
      object_stores: {
        notebooks: [{ notebook_id: "notebook", pages: { A: "1" } }],
        conversations: [conversation_record()],
      },
    };

    expect(() => assert_archived_state_valid(state)).not.toThrow();
  });

  it("the index names the record's position", () => {
    const state = valid_state();
    const second_conversation = conversation_record({ conversation_id: "conversation-2" });
    delete (second_conversation.turns as Array<Record<string, unknown>>)[0]!.turn_id;
    state.object_stores[conversations_store_name] = [conversation_record(), second_conversation];

    let caught: unknown;
    try {
      assert_archived_state_valid(state);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Archive_validation_error);
    expect((caught as Archive_validation_error).message).toContain("conversations[1]");
    expect((caught as Archive_validation_error).message).not.toContain("conversations[0]");
  });

  it("a store with no validator is refused, naming that store", () => {
    const state = valid_state();
    state.object_stores.experiments = [];

    let caught: unknown;
    try {
      assert_archived_state_valid(state);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Archive_validation_error);
    expect((caught as Archive_validation_error).message).toContain("experiments");
    expect(received_failures).toHaveLength(0);
  });

  describe("the JSON entries", () => {
    it("the usage ledger names the key and the field", () => {
      const state = valid_state();
      state.local_storage[usage_records_storage_key] = JSON.stringify([usage_record({ round: "0" })]);

      let caught: unknown;
      try {
        assert_archived_state_valid(state);
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(Archive_validation_error);
      expect((caught as Archive_validation_error).message).toContain(usage_records_storage_key);
      expect((caught as Archive_validation_error).message).toContain('field "[0].round"');
      expect(received_failures).toHaveLength(0);
    });

    it("the expert_world_ids entry names the key and the field", () => {
      const state = valid_state();
      state.local_storage[expert_world_ids_storage_key] = JSON.stringify([5]);

      let caught: unknown;
      try {
        assert_archived_state_valid(state);
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(Archive_validation_error);
      expect((caught as Archive_validation_error).message).toContain(expert_world_ids_storage_key);
      expect((caught as Archive_validation_error).message).toContain('field "[0]"');
      expect(received_failures).toHaveLength(0);
    });

    it("the watch_time_by_world entry names the key and the field", () => {
      const state = valid_state();
      state.local_storage[watch_time_by_world_storage_key] = JSON.stringify({ clouds_in_the_sky: "not a number" });

      let caught: unknown;
      try {
        assert_archived_state_valid(state);
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(Archive_validation_error);
      expect((caught as Archive_validation_error).message).toContain(watch_time_by_world_storage_key);
      expect((caught as Archive_validation_error).message).toContain('field "clouds_in_the_sky"');
      expect(received_failures).toHaveLength(0);
    });

    it("the folded_categories entry names the key and the field", () => {
      const state = valid_state();
      state.local_storage[folded_categories_storage_key] = JSON.stringify([""]);

      let caught: unknown;
      try {
        assert_archived_state_valid(state);
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(Archive_validation_error);
      expect((caught as Archive_validation_error).message).toContain(folded_categories_storage_key);
      expect((caught as Archive_validation_error).message).toContain('field "[0]"');
      expect(received_failures).toHaveLength(0);
    });
  });

  it("a JSON.parse failure of an archived JSON entry is refused, and the message names no field", () => {
    const state = valid_state();
    state.local_storage[usage_records_storage_key] = "{";

    let caught: unknown;
    try {
      assert_archived_state_valid(state);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Archive_validation_error);
    expect((caught as Archive_validation_error).message).toContain(usage_records_storage_key);
    expect((caught as Archive_validation_error).message).not.toContain("field");
    expect(received_failures).toHaveLength(0);
  });

  it("the string entries are not validated", () => {
    const state = valid_state();
    state.local_storage["otis_dio_theme"] = "{";
    state.local_storage["otis_dio_unsent_prompt_c1"] = "{";
    state.local_storage["otis_dio_wide_column"] = "not json";
    state.local_storage["otis_dio_model"] = "nonsense";
    state.local_storage["otis_dio_cache_enabled"] = "maybe";

    expect(() => assert_archived_state_valid(state)).not.toThrow();
    expect(received_failures).toHaveLength(0);
  });

  it("an archived otis_dio_theme entry that is not valid JSON passes unvalidated", () => {
    expect(() =>
      assert_archived_state_valid({ local_storage: { otis_dio_theme: "pastel" }, object_stores: {} }),
    ).not.toThrow();
  });

  it("an unknown prefixed entry is not validated", () => {
    const state = valid_state();
    state.local_storage["otis_dio_something_added_later"] = "{";

    expect(() => assert_archived_state_valid(state)).not.toThrow();
    expect(received_failures).toHaveLength(0);
  });

  it("an archived entry outside the app's keys passes unvalidated, with empty object stores", () => {
    expect(() =>
      assert_archived_state_valid({ local_storage: { unrelated_key: "{}" }, object_stores: {} }),
    ).not.toThrow();
  });

  it("the ledger is validated as a whole: valid JSON that is not an array is refused naming record", () => {
    const state = valid_state();
    state.local_storage[usage_records_storage_key] = "{}";

    let caught: unknown;
    try {
      assert_archived_state_valid(state);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Archive_validation_error);
    expect((caught as Archive_validation_error).message).toContain(usage_records_storage_key);
    expect((caught as Archive_validation_error).message).toContain('field "record"');
    expect(received_failures).toHaveLength(0);
  });

  it("the expert_world_ids entry is validated as a whole: a JSON string, not an array, is refused naming record", () => {
    let caught: unknown;
    try {
      assert_archived_state_valid({
        local_storage: { [expert_world_ids_storage_key]: '"x"' },
        object_stores: {},
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Archive_validation_error);
    expect((caught as Archive_validation_error).location).toBe(
      `the archived entry "${expert_world_ids_storage_key}", field "record"`,
    );
  });

  it("an archived otis_dio_folded_categories entry that is not valid JSON is refused, naming no field", () => {
    let caught: unknown;
    try {
      assert_archived_state_valid({
        local_storage: { [folded_categories_storage_key]: "not json" },
        object_stores: {},
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Archive_validation_error);
    expect((caught as Archive_validation_error).location).toBe(
      `the archived entry "${folded_categories_storage_key}"`,
    );
  });
});
