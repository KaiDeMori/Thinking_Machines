import "../styles/conversation_page.css";
import { render_markdown_to_safe_html } from "../markdown/render_markdown";

import type { Message_param } from "../anthropic/anthropic_types";
import type { Navigate } from "../app_router";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { find_intent_by_id } from "../otis/otis_prose_layers";
import { read_stored_api_key } from "../storage/technical_config_storage";
import {
  clear_active_topic_pointer,
  clear_turn_draft,
} from "../storage/session_state_store";
import {
  mark_turn_revealed,
  read_active_topic,
  type Stored_turn,
} from "../storage/topic_store";
import { read_tool_results_for_turns, type Stored_tool_result } from "../storage/tool_result_store";
import { create_prompt_box } from "./prompt_box";
import {
  execute_pending_turn,
  reply_text_of_transcript,
  tool_use_ids_in_transcript_order,
} from "../otis/topic_turn";
import { chat_notice_for } from "../otis/system_notices";
import { render_entries_to_user } from "../otis/tool_entry_registry";
import { resume_topic_session } from "./topic_session";
import { create_thinking_visual_overlay } from "../thinking_visuals/thinking_visual_overlay";
import { build_thinking_visual_context } from "../thinking_visuals/thinking_visual_content";
import { build_thinking_visual_shelf } from "../thinking_visuals/thinking_visual_shelf";
import type { Thinking_visual } from "../thinking_visuals/thinking_visual";
import { add_watch_time } from "../storage/user_store";

type Waiting_state =
  | { kind: "idle" }
  | { kind: "thinking" }
  | { kind: "ready" }
  | { kind: "failed"; detail: string };

export function render_conversation_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();
  void initialize_conversation_page(mount_point, navigate);
}

async function initialize_conversation_page(mount_point: HTMLElement, navigate: Navigate): Promise<void> {
  const active_topic = await read_active_topic();
  if (!active_topic) {
    navigate({ name: "home" });
    return;
  }

  const text = current_UI_strings();

  const intent = find_intent_by_id(active_topic.intent_id);
  if (!intent) {
    render_unrecoverable(mount_point, navigate, text.conversation.intent_not_recognised);
    return;
  }

  const session = resume_topic_session(active_topic, intent);
  const active_topic_id = active_topic.topic_id;

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.conversation.page_heading;

  const back_to_home_button = document.createElement("button");
  back_to_home_button.type = "button";
  back_to_home_button.textContent = text.common.back_to_home;
  back_to_home_button.addEventListener("click", () => {
    clear_active_topic_pointer();
    clear_turn_draft();
    navigate({ name: "home" });
  });

  const reply_container = document.createElement("div");
  reply_container.className = "otis-reply";

  const flip_controls = document.createElement("div");
  const flip_back_button = document.createElement("button");
  flip_back_button.type = "button";
  flip_back_button.textContent = "←";
  const position_label = document.createElement("span");
  const flip_forward_button = document.createElement("button");
  flip_forward_button.type = "button";
  flip_forward_button.textContent = "→";
  flip_controls.append(flip_back_button, position_label, flip_forward_button);

  const waiting_area = document.createElement("section");
  waiting_area.className = "waiting-area";
  const waiting_state_line = document.createElement("p");
  const thinking_visual_shelf = build_thinking_visual_shelf(
    (visual) => activate_thinking_visual(visual),
  );
  const reveal_button = document.createElement("button");
  reveal_button.type = "button";
  reveal_button.textContent = text.conversation.reveal_button;
  reveal_button.addEventListener("click", () => {
    void handle_reveal();
  });
  waiting_area.append(waiting_state_line, thinking_visual_shelf, reveal_button);

  const thinking_visual_overlay = create_thinking_visual_overlay({
    reveal_label: text.conversation.reveal_button,
    on_reveal: () => {
      void handle_reveal();
    },
    visual_context: build_thinking_visual_context(),
    on_visual_watched: ({ world_id, shown_at, disposed_at }) => {
      add_watch_time(world_id, disposed_at - shown_at);
    },
  });

  let pending_reveal_html: string | null = null;
  let pending_reveal_turn_id: string | null = null;
  let current_waiting_state: Waiting_state = initial_waiting_state(active_topic.turns);

  const prompt_box = create_prompt_box({
    get_session: () => session,
    on_turn_sent: () => render_waiting_area({ kind: "thinking" }),
    on_reply_ready: async () => {
      await prepare_reveal_from_storage();
      render_waiting_area({ kind: "ready" });
    },
    on_reply_resolved: async () => {
      await reload_to_latest();
      render_waiting_area({ kind: "idle" });
    },
    on_reply_failed: (detail) => render_waiting_area({ kind: "failed", detail }),
  });

  let complete_turns = complete_turns_of(active_topic.turns);
  let tool_results_by_turn = await read_tool_results_for_turns(
    complete_turns.map((turn) => turn.turn_id),
  );
  let viewing_index = complete_turns.length - 1;

  flip_back_button.addEventListener("click", () => {
    if (viewing_index > 0) {
      viewing_index -= 1;
      render_current_view();
    }
  });
  flip_forward_button.addEventListener("click", () => {
    if (viewing_index < complete_turns.length - 1) {
      viewing_index += 1;
      render_current_view();
    }
  });

  function activate_thinking_visual(visual: Thinking_visual): void {
    thinking_visual_overlay.activate(visual);
    if (current_waiting_state.kind === "ready") thinking_visual_overlay.finish();
  }

  function render_current_view(): void {
    const has_replies = complete_turns.length > 0;
    const viewing_latest = viewing_index >= complete_turns.length - 1;

    position_label.textContent = has_replies ? ` ${viewing_index + 1} / ${complete_turns.length} ` : "";
    flip_back_button.disabled = viewing_index <= 0;
    flip_forward_button.disabled = viewing_latest;

    const viewing_turn = has_replies ? complete_turns[viewing_index] : undefined;
    reply_container.innerHTML = compose_turn_html(
      viewing_turn,
      viewing_turn ? tool_results_by_turn.get(viewing_turn.turn_id) ?? [] : [],
    );

    prompt_box.show_first_words_invitation(!has_replies);

    apply_waiting_visibility();
  }

  function apply_waiting_visibility(): void {
    const viewing_latest = viewing_index >= complete_turns.length - 1;
    const state = current_waiting_state;
    const show_area = viewing_latest && state.kind !== "idle";
    const thinking = show_area && state.kind === "thinking";
    const ready = show_area && state.kind === "ready";
    const replace_conversation_view = state.kind === "thinking" || state.kind === "ready";
    waiting_area.hidden = !show_area;
    thinking_visual_shelf.hidden = !thinking;
    reveal_button.hidden = !ready;
    reply_container.hidden = replace_conversation_view;
    flip_controls.hidden = replace_conversation_view || complete_turns.length === 0;
    prompt_box.container.hidden = !(viewing_latest && state.kind === "idle");
  }

  function render_waiting_area(state: Waiting_state): void {
    current_waiting_state = state;
    waiting_area.dataset.waitingKind = state.kind;
    switch (state.kind) {
      case "idle":
        thinking_visual_overlay.deactivate();
        break;
      case "thinking":
        waiting_state_line.textContent = text.conversation.thinking_state_line;
        thinking_visual_overlay.deactivate();
        viewing_index = complete_turns.length - 1;
        render_current_view();
        break;
      case "ready":
        waiting_state_line.textContent = text.conversation.ready_state_line;
        if (thinking_visual_overlay.is_active()) thinking_visual_overlay.finish();
        break;
      case "failed":
        waiting_state_line.textContent = state.detail
          ? `${text.conversation.thinking_interrupted} ${state.detail}`
          : text.conversation.thinking_interrupted;
        thinking_visual_overlay.deactivate();
        break;
    }
    apply_waiting_visibility();
  }

  async function prepare_reveal_from_storage(): Promise<void> {
    const refreshed = await read_active_topic();
    const ready_turn = latest_turn_with_status(refreshed?.turns ?? [], "ready_to_reveal");
    if (!ready_turn?.messages?.length) {
      pending_reveal_html = null;
      pending_reveal_turn_id = null;
      return;
    }
    pending_reveal_turn_id = ready_turn.turn_id;
    const tool_results = await read_tool_results_for_turns([ready_turn.turn_id]);
    pending_reveal_html = compose_turn_html(ready_turn, tool_results.get(ready_turn.turn_id) ?? []);
  }

  async function handle_reveal(): Promise<void> {
    if (pending_reveal_turn_id === null || pending_reveal_html === null) return;
    thinking_visual_overlay.deactivate();
    reveal_button.disabled = true;
    try {
      await mark_turn_revealed(active_topic_id, pending_reveal_turn_id);
      reply_container.innerHTML = pending_reveal_html;
      pending_reveal_html = null;
      pending_reveal_turn_id = null;
      render_waiting_area({ kind: "idle" });
      await reload_to_latest();
    } finally {
      reveal_button.disabled = false;
    }
  }

  async function reload_to_latest(): Promise<void> {
    const refreshed = await read_active_topic();
    complete_turns = complete_turns_of(refreshed?.turns ?? []);
    tool_results_by_turn = await read_tool_results_for_turns(
      complete_turns.map((turn) => turn.turn_id),
    );
    viewing_index = complete_turns.length - 1;
    render_current_view();
  }

  async function resume_unfinished_turn(): Promise<void> {
    const refreshed = await read_active_topic();
    const turns = refreshed?.turns ?? [];

    if (latest_turn_with_status(turns, "ready_to_reveal")) {
      await prepare_reveal_from_storage();
      render_waiting_area({ kind: "ready" });
      return;
    }

    const pending_turn = latest_turn_with_status(turns, "awaiting_reply");
    if (!pending_turn) return;

    const api_key = read_stored_api_key();
    if (!api_key) {
      render_waiting_area({ kind: "failed", detail: text.conversation.no_api_key_detail });
      return;
    }
    const pending_intent = find_intent_by_id(pending_turn.intent_id);
    if (!pending_intent) {
      render_waiting_area({ kind: "failed", detail: text.conversation.intent_not_recognised });
      return;
    }

    prompt_box.set_send_enabled(false);
    render_waiting_area({ kind: "thinking" });
    try {
      const result = await execute_pending_turn(api_key, pending_turn, pending_intent, active_topic_id);
      if (result.kind === "reply_ready") {
        await prepare_reveal_from_storage();
        render_waiting_area({ kind: "ready" });
      } else if (result.kind === "resolved_failure") {
        await reload_to_latest();
        render_waiting_area({ kind: "idle" });
      } else {
        render_waiting_area({ kind: "failed", detail: result.detail });
      }
    } catch (caught_error) {
      render_waiting_area({
        kind: "failed",
        detail: caught_error instanceof Error ? caught_error.message : String(caught_error),
      });
    } finally {
      prompt_box.set_send_enabled(true);
    }
  }

  mount_point.append(
    page_heading,
    back_to_home_button,
    flip_controls,
    reply_container,
    waiting_area,
    prompt_box.container,
    thinking_visual_overlay.element,
  );

  render_current_view();
  await resume_unfinished_turn();
}

function complete_turns_of(turns: Stored_turn[]): Stored_turn[] {
  return turns.filter((turn) => turn.turn_status === "complete");
}

// One canonical projection of a turn to HTML — the tool-presented statement blocks (currently the
// ruse) ahead of Otis's reply, and, on a resolved failure, the system notice spoken by the
// machinery after it — so the live replay view and the reveal moment render identically. Reply
// text and tool-statement order are both derived from the turn's own transcript, never stored
// separately (planning/Conversation_History_and_Caching_implementation_plan.md, Step 7).
function compose_turn_html(turn: Stored_turn | undefined, tool_results: Stored_tool_result[]): string {
  const messages = turn?.messages ?? [];
  const statement_blocks = render_entries_to_user(order_tool_results_by_transcript(messages, tool_results))
    .map((block) => `<div class="tool-statement">${render_markdown_to_safe_html(block)}</div>`)
    .join("");
  const reply_html = render_markdown_to_safe_html(reply_text_of_transcript(messages));
  const notice_html = turn?.resolved_status
    ? `<div class="system-notice">${render_markdown_to_safe_html(chat_notice_for(turn.resolved_status))}</div>`
    : "";
  return statement_blocks + reply_html + notice_html;
}

// The side table is keyed by the model's random tool_use_id, so its storage order carries no
// meaning — this re-sorts to the order the calls actually happened in, dropping any tool_use with
// no side-table row (tools that never produced a structured record render nothing, as before).
function order_tool_results_by_transcript(
  messages: Message_param[],
  tool_results: Stored_tool_result[],
): Stored_tool_result[] {
  const result_by_tool_use_id = new Map(tool_results.map((result) => [result.tool_use_id, result]));
  return tool_use_ids_in_transcript_order(messages)
    .map((tool_use_id) => result_by_tool_use_id.get(tool_use_id))
    .filter((result): result is Stored_tool_result => result !== undefined);
}

function initial_waiting_state(turns: Stored_turn[]): Waiting_state {
  if (latest_turn_with_status(turns, "ready_to_reveal")) return { kind: "ready" };
  if (latest_turn_with_status(turns, "awaiting_reply")) return { kind: "thinking" };
  return { kind: "idle" };
}

function latest_turn_with_status(
  turns: Stored_turn[],
  status: Stored_turn["turn_status"],
): Stored_turn | null {
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    const turn = turns[index];
    if (turn && turn.turn_status === status) return turn;
  }
  return null;
}

function render_unrecoverable(mount_point: HTMLElement, navigate: Navigate, message: string): void {
  const status_line = document.createElement("p");
  status_line.textContent = message;
  const back_to_home_button = document.createElement("button");
  back_to_home_button.type = "button";
  back_to_home_button.textContent = current_UI_strings().common.back_to_home;
  back_to_home_button.addEventListener("click", () => {
    clear_active_topic_pointer();
    clear_turn_draft();
    navigate({ name: "home" });
  });
  mount_point.append(status_line, back_to_home_button);
}
