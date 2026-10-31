import "fake-indexeddb/auto";

import { read_backed_up_local_storage } from "@src/backup/persisted_state_transfer";
import { is_feature_available } from "@src/feature_availability";
import { check_OpenAI_API_key_input, type OpenAI_API_key_check } from "@src/openai/openai_api_key_format";
import { verify_OpenAI_API_key_connection } from "@src/openai/openai_client_seam";
import { render_technical_config_page } from "@src/pages/technical_config_page";
import { language_storage_key, write_language } from "@src/storage/preference_store";
import {
  OpenAI_API_key_storage_key,
  clear_stored_OpenAI_API_key,
  read_stored_OpenAI_API_key,
  write_stored_OpenAI_API_key,
} from "@src/storage/technical_config_storage";

import {
  clean_up_after_the_test,
  create_mount_point,
  prepare_a_fresh_browser,
  required_element,
  type_into,
  UI_text,
  until,
} from "../../experience/application_flow/helpers";

const person_OpenAI_API_key = "sk-proj-" + "x".repeat(40) + "T3BlbkFJ" + "y".repeat(40);

beforeEach(prepare_a_fresh_browser);

afterEach(clean_up_after_the_test);

// The network is the test's own data: one answer for the one request the seam makes.
function answer_the_model_listing(answer: Response | Error): void {
  vi.stubGlobal("fetch", async () => {
    if (answer instanceof Error) throw answer;
    return answer;
  });
}

describe("The OpenAI key", () => {
  test("`check_OpenAI_API_key_input` classifies the trimmed content: an Anthropic key is told apart before the shared prefix, a leading part of the prefix is neither right nor wrong yet, and any other value that starts with the prefix is well formed", () => {
    const input_samples: Record<OpenAI_API_key_check, string> = {
      empty: "   ",
      leading_part_of_prefix: "sk",
      Anthropic_API_key: "sk-ant-api03-xyz",
      not_OpenAI_API_key: "AIza-xyz",
      well_formed: person_OpenAI_API_key,
    };
    expect(
      Object.fromEntries(Object.entries(input_samples).map(([check, input]) => [check, check_OpenAI_API_key_input(input)])),
    ).toEqual({
      empty: "empty",
      leading_part_of_prefix: "leading_part_of_prefix",
      Anthropic_API_key: "Anthropic_API_key",
      not_OpenAI_API_key: "not_OpenAI_API_key",
      well_formed: "well_formed",
    });
  });

  test("The connection test asks for the model listing with the key as a bearer and resolves into an `OpenAI_connection_outcome`: `connection_ok` on 200, `invalid_api_key` on 401, `request_failed` with the status and the body on any other status, and `request_failed` naming the missing status when the request never reached OpenAI", async () => {
    const requests: { url: string; authorization: string | undefined }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      requests.push({ url, authorization: new Headers(init.headers).get("authorization") ?? undefined });
      return new Response("{}", { status: 200 });
    });
    const accepted = await verify_OpenAI_API_key_connection(person_OpenAI_API_key);

    answer_the_model_listing(new Response('{"error":{"code":"invalid_api_key"}}', { status: 401 }));
    const rejected = await verify_OpenAI_API_key_connection(person_OpenAI_API_key);

    answer_the_model_listing(new Response('{"error":{"code":"rate_limit"}}', { status: 429 }));
    const limited = await verify_OpenAI_API_key_connection(person_OpenAI_API_key);

    answer_the_model_listing(new TypeError("Failed to fetch"));
    const unreached = await verify_OpenAI_API_key_connection(person_OpenAI_API_key);

    expect({ requests, accepted, rejected, limited, unreached }).toEqual({
      requests: [{ url: "https://api.openai.com/v1/models", authorization: `Bearer ${person_OpenAI_API_key}` }],
      accepted: { status: "connection_ok" },
      rejected: { status: "invalid_api_key" },
      limited: { status: "request_failed", detail: 'HTTP 429 — {"error":{"code":"rate_limit"}}' },
      unreached: {
        status: "request_failed",
        detail:
          "The request did not reach OpenAI — no HTTP status came back. " +
          "This is the network / CORS-block signature, or you may be offline. Failed to fetch",
      },
    });
  });

  test("The key is per install: stored and cleared through its own entry, left out of the backup like the Anthropic key, and the availability of `read_aloud` follows it", () => {
    const before = { stored: read_stored_OpenAI_API_key(), available: is_feature_available("read_aloud") };
    write_stored_OpenAI_API_key(person_OpenAI_API_key);
    write_language("deutsch");
    const backed_up_keys = Object.keys(read_backed_up_local_storage());
    const with_key = { stored: read_stored_OpenAI_API_key(), available: is_feature_available("read_aloud") };
    clear_stored_OpenAI_API_key();
    const after = { stored: read_stored_OpenAI_API_key(), available: is_feature_available("read_aloud") };

    expect({
      before,
      with_key,
      backup_holds_the_key: backed_up_keys.includes(OpenAI_API_key_storage_key),
      backup_holds_a_preference: backed_up_keys.includes(language_storage_key),
      after,
    }).toEqual({
      before: { stored: null, available: false },
      with_key: { stored: person_OpenAI_API_key, available: true },
      backup_holds_the_key: false,
      backup_holds_a_preference: true,
      after: { stored: null, available: false },
    });
  });

  test("On the technical configuration page, a passed test stores the OpenAI key and says so while the page stays, and a field emptied and left removes the key without a test", async () => {
    const mount_point = create_mount_point();
    const navigate = vi.fn();
    render_technical_config_page(mount_point, navigate);
    await until(() => mount_point.querySelector("#openai_api_key_input") !== null, "the page holds the OpenAI key field");
    const section = required_element<HTMLElement>(mount_point, "#openai_api_key_section");
    const input = required_element<HTMLTextAreaElement>(section, "#openai_api_key_input");
    const test_button = required_element<HTMLButtonElement>(section, "button");
    const outcome_line = required_element<HTMLParagraphElement>(section, "p");
    const text = UI_text().technical_config;

    const disabled_while_empty = test_button.disabled;
    type_into(input, person_OpenAI_API_key);
    answer_the_model_listing(new Response("{}", { status: 200 }));
    test_button.click();
    await until(() => read_stored_OpenAI_API_key() !== null, "the key is stored");
    const after_the_test = { stored: read_stored_OpenAI_API_key(), line: outcome_line.textContent, navigations: navigate.mock.calls.length };

    type_into(input, "");
    input.dispatchEvent(new Event("change", { bubbles: true }));
    const after_emptying = { stored: read_stored_OpenAI_API_key(), line: outcome_line.textContent };

    expect({ disabled_while_empty, after_the_test, after_emptying }).toEqual({
      disabled_while_empty: true,
      after_the_test: { stored: person_OpenAI_API_key, line: text.OpenAI_API_key_stored, navigations: 0 },
      after_emptying: { stored: null, line: text.OpenAI_API_key_removed },
    });
  });
});
