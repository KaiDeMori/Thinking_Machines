import MarkdownIt from "markdown-it";

import { find_intent_by_id } from "../soki/soki_prose_layers";
import { read_stored_api_key } from "../storage/technical_config_storage";
import { read_active_topic, type Stored_turn } from "../storage/topic_store";
import { create_prompt_box, execute_pending_turn } from "./prompt_box";

const markdown_renderer = new MarkdownIt({ typographer: true, linkify: true });

export function render_conversation_page(
  mount_point: HTMLElement,
  navigate_to_config: () => void,
): void {
  mount_point.replaceChildren();

  const page_heading = document.createElement("h1");
  page_heading.textContent = "Soki";

  const config_button = document.createElement("button");
  config_button.type = "button";
  config_button.textContent = "Configuration";
  config_button.addEventListener("click", navigate_to_config);

  const transcript_container = document.createElement("div");

  const page_status_line = document.createElement("p");
  page_status_line.setAttribute("role", "status");

  // The current intent is derived from the last complete turn so that follow-up messages
  // use the same intent the Topic was opened with.
  let current_intent_id: string | null = null;

  const prompt_box = create_prompt_box({
    get_selected_intent: () =>
      current_intent_id ? (find_intent_by_id(current_intent_id) ?? null) : null,
    on_turn_completed: async () => {
      await refresh_transcript();
    },
  });

  async function refresh_transcript(): Promise<void> {
    try {
      const active_topic = await read_active_topic();
      const complete_turns = (active_topic?.turns ?? []).filter(
        (t) => t.turn_status !== "awaiting_reply",
      );
      render_transcript(transcript_container, complete_turns);
      const last_turn = complete_turns[complete_turns.length - 1];
      if (last_turn) current_intent_id = last_turn.intent_id;
    } catch (caught_error) {
      page_status_line.textContent =
        "Could not read saved turns. " +
        (caught_error instanceof Error ? caught_error.message : String(caught_error));
    }
  }

  mount_point.append(
    page_heading,
    config_button,
    transcript_container,
    page_status_line,
    prompt_box.container,
  );

  void initialize_conversation(refresh_transcript, page_status_line, prompt_box.set_enabled);
}

async function initialize_conversation(
  refresh_transcript: () => Promise<void>,
  status_line: HTMLParagraphElement,
  set_prompt_enabled: (enabled: boolean) => void,
): Promise<void> {
  await refresh_transcript();

  const active_topic = await read_active_topic();
  const pending_turn = active_topic?.turns.find((t) => t.turn_status === "awaiting_reply") ?? null;
  if (!pending_turn || !active_topic) return;

  const api_key = read_stored_api_key();
  if (!api_key) {
    status_line.textContent = "No API key — open Configuration first.";
    return;
  }

  const intent = find_intent_by_id(pending_turn.intent_id);
  if (!intent) {
    status_line.textContent = "Could not resume — the saved intent is no longer recognised.";
    return;
  }

  set_prompt_enabled(false);
  status_line.textContent = "Resuming Soki…";

  try {
    const result = await execute_pending_turn(api_key, pending_turn, intent, active_topic.topic_id);
    if (!result.success) {
      status_line.textContent = `Could not resume. ${result.error_detail ?? ""}`;
      return;
    }
    status_line.textContent = "Soki replied — saved on this device.";
    await refresh_transcript();
  } catch (caught_error) {
    status_line.textContent =
      "Resume failed. " +
      (caught_error instanceof Error ? caught_error.message : String(caught_error));
  } finally {
    set_prompt_enabled(true);
  }
}

function render_transcript(container: HTMLDivElement, turns: Stored_turn[]): void {
  container.replaceChildren();
  if (turns.length === 0) return;

  const heading = document.createElement("h2");
  heading.textContent = "This Topic so far";
  container.append(heading);

  for (const turn of turns) {
    const intent = find_intent_by_id(turn.intent_id);
    const intent_label = intent ? intent.question_label : turn.intent_id;

    const user_line = document.createElement("p");
    const user_speaker = document.createElement("strong");
    user_speaker.textContent = `🦧 (${intent_label}): `;
    user_line.append(user_speaker, document.createTextNode(turn.user_prompt));

    const soki_line = document.createElement("div");
    const soki_speaker = document.createElement("strong");
    soki_speaker.textContent = "🤖: ";
    const soki_reply_body = document.createElement("div");
    soki_reply_body.innerHTML = markdown_renderer.render(turn.soki_reply ?? "");
    soki_line.append(soki_speaker, soki_reply_body);

    container.append(user_line, soki_line);
  }
}
