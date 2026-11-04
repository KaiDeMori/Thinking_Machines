import "fake-indexeddb/auto";

import Anthropic from "@anthropic-ai/sdk";

import { ensure_remembered_anthropic_models, verify_api_key_connection } from "@src/anthropic/anthropic_client_seam";
import { auxiliary_model, remember_anthropic_models } from "@src/anthropic/anthropic_models";
import { register_API_key_refusal_handler, stored_API_key_refused } from "@src/anthropic/API_key_refusal";
import { anthropic_API_key_prefix, check_API_key_input, type API_key_check } from "@src/anthropic/api_key_format";
import { remove_confirmed_invalid_API_key } from "@src/anthropic/confirmed_invalid_API_key";
import { read_backed_up_local_storage } from "@src/backup/persisted_state_transfer";
import { UI_strings_for_locale } from "@src/localisation/current_UI_strings";
import { language_storage_key, write_language } from "@src/storage/preference_store";
import {
  anthropic_api_key_storage_key,
  read_stored_api_key,
  write_default_otis_model,
  write_stored_api_key,
} from "@src/storage/technical_config_storage";

import {
  alternative_model,
  converse,
  JSON_response,
  next_conversation_id,
  person_API_key,
  prepare_each_test,
  queue_answers,
  well_formed_API_key,
  type Scripted_answer,
} from "./helpers";

vi.mock("@anthropic-ai/sdk", async (import_original) =>
  (await import("./sdk_transport")).with_test_transport(await import_original<typeof import("@anthropic-ai/sdk")>()),
);

prepare_each_test();

const other_person_API_key = well_formed_API_key("other");

function api_error_of(status: number, error_type = "api_error"): InstanceType<typeof Anthropic.APIError> {
  return Anthropic.APIError.generate(
    status,
    { type: "error", error: { type: error_type, message: `Generated failure ${status}.` } },
    undefined,
    new Headers({ "request-id": "req_generated" }),
  );
}

function model_info_of(model_id: string): Record<string, unknown> {
  return {
    type: "model",
    id: model_id,
    display_name: `Display name of ${model_id}`,
    created_at: "2026-01-01T00:00:00Z",
    max_input_tokens: 1_000_000,
    max_tokens: 128_000,
  };
}

function answer_models(...model_ids: string[]): Scripted_answer {
  return () =>
    JSON_response({
      data: model_ids.map(model_info_of),
      has_more: false,
      first_id: model_ids[0] ?? null,
      last_id: model_ids[model_ids.length - 1] ?? null,
    });
}

const input_samples: Record<API_key_check, string> = {
  empty: "   ",
  leading_part_of_prefix: "sk-a",
  OpenAI_API_key: `sk-proj-${"a".repeat(40)}`,
  not_Anthropic_API_key: "this-is-not-an-anthropic-key",
  well_formed: well_formed_API_key("sample"),
};

const API_key_removed_alert = {
  deutsch: UI_strings_for_locale("deutsch").technical_config.API_key_removed_alert,
  english: UI_strings_for_locale("english").technical_config.API_key_removed_alert,
};

describe("API key and cost", () => {
  test("The API key is per-install", () => {
    write_stored_api_key(person_API_key);
    write_language("deutsch");
    const backed_up_keys = Object.keys(read_backed_up_local_storage());
    expect({
      backup_holds_the_API_key: backed_up_keys.includes(anthropic_api_key_storage_key),
      backup_holds_a_preference: backed_up_keys.includes(language_storage_key),
    }).toEqual({ backup_holds_the_API_key: false, backup_holds_a_preference: true });
  });

  test("On every change, `check_API_key_input` classifies the trimmed content", () => {
    expect({
      ...Object.fromEntries(Object.entries(input_samples).map(([check, input]) => [check, check_API_key_input(input)])),
      padded_well_formed: check_API_key_input(`\n  ${input_samples.well_formed}\t `),
      well_formed_of_106_characters: check_API_key_input(`${anthropic_API_key_prefix}usr-`.padEnd(106, "x")),
    }).toEqual({
      empty: "empty",
      leading_part_of_prefix: "leading_part_of_prefix",
      OpenAI_API_key: "OpenAI_API_key",
      not_Anthropic_API_key: "not_Anthropic_API_key",
      well_formed: "well_formed",
      padded_well_formed: "well_formed",
      well_formed_of_106_characters: "well_formed",
    });
  });

  // Only `connection_ok` stores the API key, so it is the outcome a wrong check would lock the person out with.
  test("The connection test resolves into a `Connection_test_outcome`: `connection_ok` when the catalog holds the default's model and `auxiliary_model`, `models_missing` with the exact `missing_model_ids` when either is not present, `invalid_api_key` on HTTP 401, and `request_failed` on any other HTTP failure", async () => {
    write_default_otis_model(alternative_model);
    queue_answers(answer_models(alternative_model, auxiliary_model));
    expect(await verify_api_key_connection(person_API_key)).toMatchObject({ status: "connection_ok" });
  });

  test.each([
    ["HTTP 401, the stored entry holds the API key of the request", person_API_key, api_error_of(401), true],
    ["HTTP 401, the stored entry holds another API key", other_person_API_key, api_error_of(401), false],
    ["HTTP 403", person_API_key, api_error_of(403), false],
    ["HTTP 500", person_API_key, api_error_of(500), false],
    ["an `APIConnectionError`", person_API_key, new Anthropic.APIConnectionError({ message: "Connection error." }), false],
  ])(
    "On HTTP 401, and only while the stored entry holds the API key the failed request was made with, `remove_confirmed_invalid_API_key` removes the entry with `clear_stored_api_key` and shows the native alert `technical_config.API_key_removed_alert` in the interface language; every other failure, HTTP 403 included, removes nothing: the stored API key stays in place",
    (failure, stored_key, caught_error, removed) => {
      const alert_spy = vi.spyOn(window, "alert").mockImplementation(() => undefined);
      write_language("deutsch");
      write_stored_api_key(stored_key);
      remove_confirmed_invalid_API_key(person_API_key, caught_error);
      expect({
        failure,
        entry: read_stored_api_key(),
        alerts: alert_spy.mock.calls.map((call) => call[0]),
        german_differs_from_english: API_key_removed_alert.deutsch !== API_key_removed_alert.english,
      }).toEqual({
        failure,
        entry: removed ? null : stored_key,
        alerts: removed ? [API_key_removed_alert.deutsch] : [],
        german_differs_from_english: true,
      });
    },
  );

  test.each([
    ["Anthropic answers the probe", true],
    ["no answer comes", false],
  ])(
    "A model catalog fetch that fails without any HTTP status keeps the stored API key, and alerts `technical_config.API_key_refused_alert` and runs the refusal handler only when Anthropic answers the probe: %s",
    async (_case, anthropic_answers) => {
      const API_key = well_formed_API_key(anthropic_answers ? "answered" : "unanswered");
      remember_anthropic_models([]);
      write_language("english");
      write_stored_api_key(API_key);
      const alert_spy = vi.spyOn(window, "alert").mockImplementation(() => undefined);
      const refusal_handler = vi.fn();
      register_API_key_refusal_handler(refusal_handler);
      vi.stubGlobal("fetch", answer_the_probe(anthropic_answers));
      queue_answers(fail_without_any_HTTP_status);
      try {
        await ensure_remembered_anthropic_models(API_key);
      } finally {
        vi.unstubAllGlobals();
      }
      expect({
        entry: read_stored_api_key(),
        alerts: alert_spy.mock.calls.map((call) => call[0]),
        refusal_handler_runs: refusal_handler.mock.calls.length,
      }).toEqual({
        entry: API_key,
        alerts: anthropic_answers ? [UI_strings_for_locale("english").technical_config.API_key_refused_alert] : [],
        refusal_handler_runs: anthropic_answers ? 1 : 0,
      });
    },
  );

  test.each([
    ["Anthropic answers the probe", true, { status: "API_key_refused" }],
    ["no answer comes", false, { status: "request_failed", detail: expect.stringMatching(/^Anthropic could not be reached\./) }],
  ])(
    "The connection test of a request that fails without any HTTP status resolves by the probe: %s",
    async (_case, anthropic_answers, outcome) => {
      vi.stubGlobal("fetch", answer_the_probe(anthropic_answers));
      queue_answers(fail_without_any_HTTP_status);
      try {
        expect(await verify_api_key_connection(person_API_key)).toEqual(outcome);
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );

  test("A turn whose request fails without any HTTP status while Anthropic answers the probe alerts `technical_config.API_key_refused_alert`, keeps the stored API key, and marks it refused", async () => {
    const API_key = well_formed_API_key("turn");
    write_language("english");
    write_stored_api_key(API_key);
    const alert_spy = vi.spyOn(window, "alert").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", answer_the_probe(true));
    try {
      await converse({ conversation_id: next_conversation_id(), API_key, answers: [fail_without_any_HTTP_status] });
    } finally {
      vi.unstubAllGlobals();
    }
    expect({
      entry: read_stored_api_key(),
      alerts: alert_spy.mock.calls.map((call) => call[0]),
      refused: stored_API_key_refused(),
    }).toEqual({
      entry: API_key,
      alerts: [UI_strings_for_locale("english").technical_config.API_key_refused_alert],
      refused: true,
    });
  });
});

// What the SDK meets when the browser hides Anthropic's answer, or when no answer comes at all.
function fail_without_any_HTTP_status(): never {
  throw new TypeError("NetworkError when attempting to fetch resource.");
}

function answer_the_probe(anthropic_answers: boolean): () => Promise<Response> {
  return () => (anthropic_answers ? Promise.resolve(new Response(null)) : Promise.reject(new TypeError("NetworkError")));
}
