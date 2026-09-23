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
import { session_state_key_prefix } from "@src/storage/session_state_store";
import { unsent_prompts_key_prefix } from "@src/storage/unsent_prompt_store";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";
import { usage_records_storage_key } from "@src/storage/usage_records_store";
import { users_storage_key } from "@src/storage/user_store";

function conversation_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    conversation_id: "conversation-1",
    user_id: "u1",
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
    user_id: "u1",
    name: "Category",
    created_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function notebook_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { user_id: "u1", pages: { "The sea": "text" }, ...overrides };
}

function person_information_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { user_id: "u1", content: "notes", ...overrides };
}

function meeting_record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    user_id: "u1",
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
    user_id: "u1",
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

function user_roster_entry(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    user_id: "u1",
    username: "Robin",
    language: null,
    theme: null,
    visual_representation: null,
    reading_font: null,
    code_font: null,
    font_size: null,
    expert_world_ids: [],
    watch_time_by_world: {},
    blank_screen_color: null,
    wide_column: false,
    prompt_box_maximized: false,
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
      [users_storage_key]: JSON.stringify([user_roster_entry()]),
      [usage_records_storage_key]: JSON.stringify([usage_record()]),
      [`${session_state_key_prefix}u1`]: JSON.stringify({ active_conversation_id: "c1" }),
      [`${unsent_prompts_key_prefix}u1`]: JSON.stringify({ "conversation-1": "half a thought" }),
      "thinking_machines.current_user_id": "u1",
      "thinking_machines.otis_model": "claude-sonnet-5",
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

  describe("the four JSON entries", () => {
    it("the user roster names the key and the field", () => {
      const state = valid_state();
      const damaged_user = user_roster_entry();
      delete damaged_user.user_id;
      state.local_storage[users_storage_key] = JSON.stringify([damaged_user]);

      let caught: unknown;
      try {
        assert_archived_state_valid(state);
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(Archive_validation_error);
      expect((caught as Archive_validation_error).message).toContain(users_storage_key);
      expect((caught as Archive_validation_error).message).toContain('field "[0].user_id"');
      expect(received_failures).toHaveLength(0);
    });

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

    it("a session-state entry names the key and the field", () => {
      const state = valid_state();
      const key = `${session_state_key_prefix}u1`;
      state.local_storage[key] = JSON.stringify({ active_conversation_id: 7 });

      let caught: unknown;
      try {
        assert_archived_state_valid(state);
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(Archive_validation_error);
      expect((caught as Archive_validation_error).message).toContain(key);
      expect((caught as Archive_validation_error).message).toContain('field "active_conversation_id"');
      expect(received_failures).toHaveLength(0);
    });

    it("an unsent-prompts entry names the key and the field", () => {
      const state = valid_state();
      const key = `${unsent_prompts_key_prefix}u1`;
      state.local_storage[key] = JSON.stringify({ "conversation-1": 7 });

      let caught: unknown;
      try {
        assert_archived_state_valid(state);
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(Archive_validation_error);
      expect((caught as Archive_validation_error).message).toContain(key);
      expect((caught as Archive_validation_error).message).toContain('field "conversation-1"');
      expect(received_failures).toHaveLength(0);
    });
  });

  it("the session-state match is by prefix and not by exact key", () => {
    const state = valid_state();
    delete state.local_storage[`${session_state_key_prefix}u1`];
    state.local_storage[session_state_key_prefix] = JSON.stringify({ active_conversation_id: 7 });

    let caught: unknown;
    try {
      assert_archived_state_valid(state);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Archive_validation_error);
    expect((caught as Archive_validation_error).message).toContain(session_state_key_prefix);
  });

  it("the unsent-prompts match is by prefix and not by exact key", () => {
    const state = valid_state();
    delete state.local_storage[`${unsent_prompts_key_prefix}u1`];
    state.local_storage[unsent_prompts_key_prefix] = JSON.stringify({ "conversation-1": 7 });

    let caught: unknown;
    try {
      assert_archived_state_valid(state);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Archive_validation_error);
    expect((caught as Archive_validation_error).message).toContain(unsent_prompts_key_prefix);
  });

  it("a legacy session-state entry carrying turn_draft still restores, since the validator only reads the fields it still declares", () => {
    const state = valid_state();
    state.local_storage[`${session_state_key_prefix}u1`] = JSON.stringify({
      active_conversation_id: "c1",
      turn_draft: "a half-written thought from before the update",
    });

    expect(() => assert_archived_state_valid(state)).not.toThrow();
    expect(received_failures).toHaveLength(0);
  });

  it("two valid session-state entries for two different user ids pass", () => {
    const state = valid_state();
    state.local_storage[`${session_state_key_prefix}u2`] = JSON.stringify({ active_conversation_id: "c2" });

    expect(() => assert_archived_state_valid(state)).not.toThrow();
    expect(received_failures).toHaveLength(0);
  });

  it("two valid unsent-prompts entries for two different user ids pass", () => {
    const state = valid_state();
    state.local_storage[`${unsent_prompts_key_prefix}u2`] = JSON.stringify({ "conversation-2": "another" });

    expect(() => assert_archived_state_valid(state)).not.toThrow();
    expect(received_failures).toHaveLength(0);
  });

  it("a JSON.parse failure of an archived JSON entry is refused, and the message names no field", () => {
    const state = valid_state();
    state.local_storage[users_storage_key] = "{";

    let caught: unknown;
    try {
      assert_archived_state_valid(state);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Archive_validation_error);
    expect((caught as Archive_validation_error).message).toContain(users_storage_key);
    expect((caught as Archive_validation_error).message).not.toContain("field");
    expect(received_failures).toHaveLength(0);
  });

  it("the string entries are not validated", () => {
    const state = valid_state();
    state.local_storage["thinking_machines.current_user_id"] = "{";
    state.local_storage["thinking_machines.otis_model"] = "nonsense";
    state.local_storage["thinking_machines.cache_enabled"] = "maybe";

    expect(() => assert_archived_state_valid(state)).not.toThrow();
    expect(received_failures).toHaveLength(0);
  });

  it("an unknown prefixed entry is not validated", () => {
    const state = valid_state();
    state.local_storage["thinking_machines.something_added_later"] = "{";

    expect(() => assert_archived_state_valid(state)).not.toThrow();
    expect(received_failures).toHaveLength(0);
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
});
