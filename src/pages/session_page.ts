import MarkdownIt from "markdown-it";
import type Anthropic from "@anthropic-ai/sdk";

import { request_soki_reply } from "../anthropic/anthropic_client_seam";
import { soki_testing_model_id } from "../anthropic/anthropic_models";
import {
  assemble_soki_prompt,
  type Soki_prose_layers,
  type Soki_user_context,
} from "../soki/soki_prompt_assembler";
import {
  available_intents,
  find_intent_by_id,
  soki_character_layer,
  type Available_intent,
} from "../soki/soki_prose_layers";
import {
  read_stored_api_key,
  read_stored_last_intent_id,
  write_stored_last_intent_id,
} from "../storage/technical_config_storage";
import {
  append_turn,
  build_turn_record,
  read_all_turns,
  walking_skeleton_topic_id,
  type Stored_turn,
} from "../storage/topic_turn_store";

const markdown_renderer = new MarkdownIt({ typographer: true, linkify: true });

// The walking-skeleton session page: the thinnest path through every layer — pick a
// question (intent) → type a prompt → assemble the layered prompt → call Anthropic →
// persist the turn → show it, surviving a reload (see planning/roadmap_and_milestones.md
// M1 and planning/interaction_loop.md). Deliberately bare DOM and no visuals; the deferred
// reveal and thinking visuals come much later (M6). Interface strings stay inline until the
// language-strings file lands (planning/technology.md).

// The skeleton shakes out the spine on the cheap, fast model; the real Soki runs on the
// primary model once the persona is tuned (M3+). See anthropic_models.ts and
// planning/model_providers.md.
const soki_skeleton_model = soki_testing_model_id;
const soki_reply_max_tokens = 1024;

// A fresh M1 user has no stored profile yet, so the dynamic layer is empty and the assembled
// system prompt is just character + intent. Thickened during onboarding (M5).
const empty_user_context: Soki_user_context = {
  character_sheet: null,
  user_situation: null,
  language_hint: null,
};

export function render_session_page(
  mount_point: HTMLElement,
  navigate_to_technical_config: () => void,
): void {
  mount_point.replaceChildren();

  const stored_intent_id = read_stored_last_intent_id();
  let selected_intent: Available_intent | null = stored_intent_id
    ? (find_intent_by_id(stored_intent_id) ?? null)
    : null;

  const page_heading = document.createElement("h1");
  page_heading.textContent = "Soki — walking skeleton";

  const configuration_button = document.createElement("button");
  configuration_button.type = "button";
  configuration_button.textContent = "Configuration";
  configuration_button.addEventListener("click", navigate_to_technical_config);

  const transcript = document.createElement("div");

  const question_prompt = document.createElement("p");
  question_prompt.textContent = "Choose how you want to begin:";

  const question_buttons = document.createElement("div");
  const selected_intent_line = document.createElement("p");

  const prompt_input = document.createElement("textarea");
  prompt_input.rows = 4;
  prompt_input.cols = 60;
  prompt_input.placeholder = "Your first words — nothing is suggested; you begin.";

  const send_button = document.createElement("button");
  send_button.type = "button";
  send_button.textContent = "Send to Soki";

  const status_line = document.createElement("p");
  status_line.setAttribute("role", "status");

  const refresh_selected_intent_line = () => {
    selected_intent_line.textContent = selected_intent
      ? `Selected: ${selected_intent.question_label}`
      : "No question chosen yet.";
  };
  refresh_selected_intent_line();

  for (const intent of available_intents) {
    const intent_button = document.createElement("button");
    intent_button.type = "button";
    intent_button.textContent = intent.question_label;
    intent_button.addEventListener("click", () => {
      selected_intent = intent;
      write_stored_last_intent_id(intent.intent_id);
      refresh_selected_intent_line();
    });
    question_buttons.append(intent_button);
  }

  send_button.addEventListener("click", () => {
    void send_turn({
      selected_intent,
      prompt_input,
      transcript,
      send_button,
      status_line,
    });
  });

  mount_point.append(
    page_heading,
    configuration_button,
    transcript,
    question_prompt,
    question_buttons,
    selected_intent_line,
    prompt_input,
    document.createElement("br"),
    send_button,
    status_line,
  );

  void populate_transcript_from_storage(transcript, status_line);
}

interface Send_turn_elements {
  selected_intent: Available_intent | null;
  prompt_input: HTMLTextAreaElement;
  transcript: HTMLDivElement;
  send_button: HTMLButtonElement;
  status_line: HTMLParagraphElement;
}

async function send_turn(elements: Send_turn_elements): Promise<void> {
  const { selected_intent, prompt_input, transcript, send_button, status_line } = elements;

  const api_key = read_stored_api_key();
  if (!api_key) {
    status_line.textContent = "No API key stored — open Configuration first.";
    return;
  }
  if (!selected_intent) {
    status_line.textContent = "Choose a question first.";
    return;
  }
  const user_prompt = prompt_input.value.trim();
  if (!user_prompt) {
    status_line.textContent = "Type something to begin — you take the first step.";
    return;
  }

  send_button.disabled = true;
  status_line.textContent = "Soki is thinking…";

  try {
    const prior_turns = await read_all_turns();
    const request = assemble_soki_prompt({
      prose_layers: build_prose_layers(selected_intent),
      user_context: empty_user_context,
      conversation: build_conversation(prior_turns, user_prompt),
      model: soki_skeleton_model,
      max_tokens: soki_reply_max_tokens,
      tools: [],
    });

    const outcome = await request_soki_reply(api_key, request);
    if (outcome.status !== "reply_ready") {
      status_line.textContent = `Soki could not reply. ${outcome.detail}`;
      return;
    }

    await append_turn(
      build_turn_record({
        topic_id: walking_skeleton_topic_id,
        intent_id: selected_intent.intent_id,
        user_prompt,
        soki_reply: outcome.reply_text,
      }),
    );
    prompt_input.value = "";
    await populate_transcript_from_storage(transcript, status_line);
    status_line.textContent = "Soki replied — saved on this device.";
  } finally {
    send_button.disabled = false;
  }
}

function build_prose_layers(selected_intent: Available_intent): Soki_prose_layers {
  return {
    character: soki_character_layer,
    intent: selected_intent.intent_layer,
    active_activity: null,
  };
}

// 1BFC: the whole conversation is replayed each turn (see planning/data_and_storage.md).
function build_conversation(
  prior_turns: Stored_turn[],
  new_user_prompt: string,
): Anthropic.MessageParam[] {
  const conversation: Anthropic.MessageParam[] = [];
  for (const turn of prior_turns) {
    conversation.push({ role: "user", content: turn.user_prompt });
    conversation.push({ role: "assistant", content: turn.soki_reply });
  }
  conversation.push({ role: "user", content: new_user_prompt });
  return conversation;
}

async function populate_transcript_from_storage(
  transcript: HTMLDivElement,
  status_line: HTMLParagraphElement,
): Promise<void> {
  try {
    render_transcript(transcript, await read_all_turns());
  } catch (caught_error) {
    status_line.textContent =
      "Could not read saved turns. " +
      (caught_error instanceof Error ? caught_error.message : String(caught_error));
  }
}

function render_transcript(transcript: HTMLDivElement, turns: Stored_turn[]): void {
  transcript.replaceChildren();
  if (turns.length === 0) {
    return;
  }

  const transcript_heading = document.createElement("h2");
  transcript_heading.textContent = "This Topic so far";
  transcript.append(transcript_heading);

  for (const turn of turns) {
    const intent = find_intent_by_id(turn.intent_id);
    const intent_label = intent ? intent.question_label : turn.intent_id;

    const user_line = document.createElement("p");
    const user_speaker = document.createElement("strong");
    user_speaker.textContent = `You (${intent_label}): `;
    user_line.append(user_speaker, document.createTextNode(turn.user_prompt));

    const soki_line = document.createElement("div");
    const soki_speaker = document.createElement("strong");
    soki_speaker.textContent = "Soki: ";
    const soki_reply_body = document.createElement("div");
    soki_reply_body.innerHTML = markdown_renderer.render(turn.soki_reply);
    soki_line.append(soki_speaker, soki_reply_body);

    transcript.append(user_line, soki_line);
  }
}
