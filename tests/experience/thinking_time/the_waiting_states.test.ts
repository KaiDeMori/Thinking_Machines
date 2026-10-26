import "fake-indexeddb/auto";

import { current_UI_strings } from "@src/localisation/current_UI_strings";

import {
  clean_up_after_the_test,
  is_shown,
  open_conversation_page,
  prepare_a_fresh_browser,
  seed_conversation,
  send_prompt,
  take_model_request,
  wait_for_kind,
} from "./helpers";

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => ({
  ...(await import_original<typeof import("@src/anthropic/anthropic_client_seam")>()),
  create_anthropic_client: () => {
    throw new Error("A test must not create an Anthropic client.");
  },
  run_otis_tool_turn: vi.fn(),
}));

vi.mock("@src/dev/artificial_thinking_delay", () => ({ apply_artificial_thinking_delay: vi.fn() }));

// No test here starts a thinking visual, so the shelf offers none.
vi.mock("@src/thinking_visuals/thinking_visual_catalog", () => ({ thinking_visuals: [], parked_thinking_visuals: [] }));

// The scene pictures come from a generated asset tree that a fresh checkout lacks.
vi.mock("@src/visual_representation/visual_representation_scene_image", async (import_original) => ({
  ...(await import_original<typeof import("@src/visual_representation/visual_representation_scene_image")>()),
  build_visual_representation_scene_image: () => document.createElement("img"),
}));

beforeEach(prepare_a_fresh_browser);

afterEach(clean_up_after_the_test);

async function answer_with_exception(error_message: string): Promise<void> {
  (await take_model_request()).reject(new Error(error_message));
}

describe("The waiting states", () => {
  test("In `failed`, the conversation page shows the latest `complete` turn, the failure line (`conversation.turn_failed`) with the failure beneath it, and the prompt box with the person's text.", async () => {
    const prompt_text = "Words the person typed";
    const failure_detail = "The model could not be reached";
    await seed_conversation([
      { prompt: "First question", reply: "First answer", status: "complete" },
      { prompt: "Second question", reply: "Second answer", status: "complete" },
    ]);
    const view = await open_conversation_page();
    await send_prompt(view, prompt_text);
    await answer_with_exception(failure_detail);
    await wait_for_kind(view, "failed");
    const shown_in_waiting_area = Array.from(view.waiting_area.children)
      .filter(is_shown)
      .map((child) => child.textContent);
    expect({
      conversation_view_shown: is_shown(view.conversation_view),
      prompt: view.turn_prompt_text,
      reply: view.reply_text,
      shown_in_waiting_area,
      prompt_box_shown: is_shown(view.prompt_box),
      typed_text: view.prompt_input.value,
    }).toEqual({
      conversation_view_shown: true,
      prompt: "Second question",
      reply: "Second answer",
      shown_in_waiting_area: [current_UI_strings().conversation.turn_failed, failure_detail],
      prompt_box_shown: true,
      typed_text: prompt_text,
    });
  });
});
