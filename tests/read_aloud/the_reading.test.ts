import "fake-indexeddb/auto";

import type { Speech_outcome, Speech_request } from "@src/openai/openai_client_seam";
import { speech_audio_type } from "@src/openai/openai_models";
import { create_read_aloud_slot } from "@src/read_aloud/read_aloud_slot";
import { request_reading_audio, type Reading_audio_outcome } from "@src/read_aloud/reading_audio";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { write_stored_OpenAI_API_key } from "@src/storage/technical_config_storage";

import {
  clean_up_after_the_test,
  open_conversation_through_router,
  prepare_a_fresh_browser,
  until,
} from "../experience/application_flow/helpers";

beforeEach(prepare_a_fresh_browser);

afterEach(clean_up_after_the_test);

// A speech endpoint of the test's own: it refuses every input above the limit the way OpenAI does, and answers every other with audio that names its input, so the stitch can be read back in order.
function speech_endpoint_with_limit(limit: number, requests: Speech_request[] = []) {
  return async (request: Speech_request): Promise<Speech_outcome> => {
    requests.push(request);
    if (request.input.length > limit) return { status: "over_limit" };
    return { status: "audio", audio: new Blob([`<${request.input}>`], { type: speech_audio_type }) };
  };
}

async function text_of(outcome: Reading_audio_outcome): Promise<string> {
  return outcome.status === "ready" ? outcome.audio.text() : `failed: ${outcome.detail}`;
}

describe("The reading audio", () => {
  test("A spoken text within the limit is one request and one piece; a text over it is halved at its paragraph boundary, both halves requested in parallel and halved again on refusal, and the pieces are stitched in reading order into one file of the audio type, with the tone prompt on every request", async () => {
    const requests: Speech_request[] = [];
    const short = "Short enough.";
    const long = "First paragraph here.\n\nSecond paragraph here.\n\nThird paragraph here.\n\nFourth paragraph here.";

    const one_piece = await request_reading_audio({ spoken_text: short, voice: "marin", request_speech: speech_endpoint_with_limit(100, requests) });
    const stitched = await request_reading_audio({ spoken_text: long, voice: "marin", request_speech: speech_endpoint_with_limit(50, requests) });

    expect({
      one_piece: await text_of(one_piece),
      stitched: await text_of(stitched),
      stitched_type: stitched.status === "ready" ? stitched.audio.type : null,
      request_count: requests.length,
      every_request_carries_the_tone_prompt: requests.every((request) => request.instructions.startsWith("Voice Affect:")),
      every_request_carries_the_voice: requests.every((request) => request.voice === "marin"),
    }).toEqual({
      one_piece: "<Short enough.>",
      stitched: "<First paragraph here.\n\nSecond paragraph here.><Third paragraph here.\n\nFourth paragraph here.>",
      stitched_type: speech_audio_type,
      request_count: 4,
      every_request_carries_the_tone_prompt: true,
      every_request_carries_the_voice: true,
    });
  });

  test("A refusal that is not about the length fails the reading with its detail, and a piece over the limit with no boundary to cut fails it as well", async () => {
    const failing = async (): Promise<Speech_outcome> => ({ status: "request_failed", detail: "HTTP 429 — slow down" });
    const uncuttable = await request_reading_audio({
      spoken_text: "x".repeat(40),
      voice: "marin",
      request_speech: speech_endpoint_with_limit(10),
    });

    expect({
      failed: await text_of(await request_reading_audio({ spoken_text: "Anything.", voice: "marin", request_speech: failing })),
      uncuttable: await text_of(uncuttable),
    }).toEqual({
      failed: "failed: HTTP 429 — slow down",
      uncuttable: "failed: A piece over the endpoint's limit has no boundary to cut it at.",
    });
  });
});

describe("The read-aloud slot", () => {
  const text = UI_strings_english.read_aloud;

  function slot_with(request_audio: (spoken_text: string) => Promise<Reading_audio_outcome>) {
    const slot = create_read_aloud_slot({ text, request_audio });
    document.body.append(slot.element);
    const button = (): HTMLButtonElement => slot.element.querySelector("button") as HTMLButtonElement;
    const player = (): HTMLAudioElement => slot.element.querySelector("audio") as HTMLAudioElement;
    // The player with a source and shown, or null while it stands empty and invisible in its cell.
    const shown_player = (): HTMLAudioElement | null => (player().hasAttribute("data-empty") ? null : player());
    const line = (): HTMLParagraphElement => slot.element.querySelector("p") as HTMLParagraphElement;
    return { slot, button, player: shown_player, line };
  }

  test("Idle shows the Read aloud button; a press shows the disabled generating button; the audio that arrives takes the button's place as the native player with controls and the stitched audio as its source; dispose releases the audio and returns to idle", async () => {
    let settle: (outcome: Reading_audio_outcome) => void = () => undefined;
    const revoked: string[] = [];
    vi.spyOn(URL, "revokeObjectURL").mockImplementation((url: string) => {
      revoked.push(url);
    });
    const { slot, button, player, line } = slot_with(() => new Promise((resolve) => (settle = resolve)));
    slot.show_reply("Something to read.");
    const idle = { state: slot.state(), label: button().textContent, disabled: button().disabled, player: player() };

    button().click();
    const generating = { state: slot.state(), label: button().textContent, disabled: button().disabled };

    settle({ status: "ready", audio: new Blob(["audio"], { type: speech_audio_type }) });
    await until(() => slot.state() === "ready", "the player has arrived");
    const ready = {
      state: slot.state(),
      button_hidden: button().hidden,
      player_has_controls: player()?.controls ?? null,
      player_source: player()?.getAttribute("src") ?? null,
      line_shown: line().hasAttribute("data-shown"),
    };

    slot.dispose();
    const disposed = { state: slot.state(), player: player(), button_hidden: button().hidden, revoked };

    expect({ idle, generating, ready, disposed }).toEqual({
      idle: { state: "idle", label: text.button, disabled: false, player: null },
      generating: { state: "generating", label: text.generating, disabled: true },
      ready: { state: "ready", button_hidden: true, player_has_controls: true, player_source: "blob:test-1", line_shown: false },
      disposed: { state: "idle", player: null, button_hidden: false, revoked: ["blob:test-1"] },
    });
  });

  test("A failed reading restores the button with one quiet line beneath it; a reply shown while a request is out ends that reading, and its late answer fills nothing; an empty spoken text hides the slot", async () => {
    let settle: (outcome: Reading_audio_outcome) => void = () => undefined;
    const { slot, button, player, line } = slot_with(() => new Promise((resolve) => (settle = resolve)));
    slot.show_reply("First reply.");

    button().click();
    settle({ status: "failed", detail: "HTTP 500 — boom" });
    await until(() => slot.state() === "failed", "the failure is shown");
    const failed = { state: slot.state(), label: button().textContent, disabled: button().disabled, line: line().textContent };

    button().click();
    const settle_the_late_one = settle;
    slot.show_reply("Second reply.");
    settle_the_late_one({ status: "ready", audio: new Blob(["late"], { type: speech_audio_type }) });
    await Promise.resolve();
    await Promise.resolve();
    const after_the_late_answer = { state: slot.state(), player: player(), hidden: slot.element.hidden };

    slot.show_reply("");

    expect({ failed, after_the_late_answer, hidden_when_nothing_to_read: slot.element.hidden }).toEqual({
      failed: { state: "failed", label: text.button, disabled: false, line: text.failed },
      after_the_late_answer: { state: "idle", player: null, hidden: false },
      hidden_when_nothing_to_read: true,
    });
  });
});

describe("The Conversation page", () => {
  test("The slot is on the page only while an OpenAI key is stored, beneath the reply of the shown turn", async () => {
    const without_key = await open_conversation_through_router({ turns: [{ user_prompt: "Hello", reply_text: "A reply to read." }] });
    const slot_without_key = without_key.mount_point.querySelector(".read-aloud-slot");

    prepare_a_fresh_browser();
    write_stored_OpenAI_API_key("sk-proj-" + "x".repeat(40));
    const with_key = await open_conversation_through_router({ turns: [{ user_prompt: "Hello", reply_text: "A reply to read." }] });
    const slot_with_key = with_key.mount_point.querySelector<HTMLElement>(".read-aloud-slot");

    expect({
      slot_without_key,
      slot_with_key_in_the_view: slot_with_key?.parentElement?.classList.contains("conversation-view") ?? false,
      button_label: slot_with_key?.querySelector("button")?.textContent ?? null,
      hidden: slot_with_key?.hidden ?? null,
    }).toEqual({
      slot_without_key: null,
      slot_with_key_in_the_view: true,
      button_label: UI_strings_english.read_aloud.button,
      hidden: false,
    });
  });
});
