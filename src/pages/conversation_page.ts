import MarkdownIt from "markdown-it";
import DOMPurify from "dompurify";

import type { Navigate } from "../app_router";
import { find_intent_by_id } from "../soki/soki_prose_layers";
import { read_stored_api_key } from "../storage/technical_config_storage";
import {
  clear_active_topic_pointer,
  clear_turn_draft,
  mark_turn_revealed,
  read_active_topic,
  type Stored_turn,
} from "../storage/topic_store";
import { create_prompt_box, execute_pending_turn } from "./prompt_box";
import { resume_topic_session } from "./topic_session";
import { create_thinking_visual_stage } from "../thinking_visuals/thinking_visual_stage";

const markdown_renderer = new MarkdownIt({ typographer: true, linkify: true });

// The waiting area carries the deferred reveal: while Soki thinks the user sees a calm, fuzzy
// message rather than a spinner; when the reply is ready the message quietly changes (the
// ambient cue — no ping, badge, or sound) and a "Show me" button appears. Copy uses fuzzy
// timing, never a countdown, and is refinable by hand. See planning/thinking_time.md.
const thinking_state_line = "I'll take a little while.";
const ready_state_line = "Your thought is ready when you are.";
// Verbatim, locked copy (planning/phrases_and_wording.md cascade — planning/thinking_time.md).
const away_invite_line = "Go make a tea. I'll be here, and your thought will be waiting.";
const reveal_button_label = "Show me";
const failed_state_line = "Soki's thinking was interrupted. Reload to pick it back up.";

type Waiting_state =
  | { kind: "idle" }
  | { kind: "thinking" }
  | { kind: "ready" }
  | { kind: "failed"; detail: string };

// The single-turn dialog view: it shows only the latest revealed Soki reply (the user's prompt
// is not echoed), with flip navigation through past replies. A fresh reply is never shown
// automatically — it waits behind the "Show me" gate. Model output is untrusted, so rendered
// markdown is sanitized before it touches the DOM. Back to Home is the only exit (see
// planning/application_flow.md).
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

  const intent = find_intent_by_id(active_topic.intent_id);
  if (!intent) {
    render_unrecoverable(mount_point, navigate, "The saved intent is no longer recognised.");
    return;
  }

  const session = resume_topic_session(active_topic, intent);
  const active_topic_id = active_topic.topic_id;

  const page_heading = document.createElement("h1");
  page_heading.textContent = "Soki";

  const back_to_home_button = document.createElement("button");
  back_to_home_button.type = "button";
  back_to_home_button.textContent = "Back to Home";
  back_to_home_button.addEventListener("click", () => {
    clear_active_topic_pointer();
    clear_turn_draft();
    navigate({ name: "home" });
  });

  const reply_container = document.createElement("div");
  reply_container.className = "soki-reply";

  const flip_controls = document.createElement("div");
  const flip_back_button = document.createElement("button");
  flip_back_button.type = "button";
  flip_back_button.textContent = "←";
  const position_label = document.createElement("span");
  const flip_forward_button = document.createElement("button");
  flip_forward_button.type = "button";
  flip_forward_button.textContent = "→";
  flip_controls.append(flip_back_button, position_label, flip_forward_button);

  // data-waiting-kind is the seam the thinking visuals and theming hang off. The visual stage
  // sits at the top of the waiting area, carrying the thinking time as Soki's scene rather than a
  // spinner, and settling into the ambient readiness cue when the reply is ready.
  const waiting_area = document.createElement("section");
  waiting_area.setAttribute("role", "status");
  const thinking_visual_stage = create_thinking_visual_stage();
  const waiting_state_line = document.createElement("p");
  const reveal_button = document.createElement("button");
  reveal_button.type = "button";
  reveal_button.textContent = reveal_button_label;
  const away_invite = document.createElement("p");
  away_invite.textContent = away_invite_line;
  waiting_area.append(thinking_visual_stage.element, waiting_state_line, reveal_button, away_invite);
  reveal_button.addEventListener("click", () => {
    void handle_reveal();
  });

  // The reply that has arrived but not yet been revealed, rendered ahead of time so the reveal
  // is instant — the waiting was already done; the reveal is a gift, not a load.
  let pending_reveal_html: string | null = null;
  let pending_reveal_turn_id: string | null = null;
  let current_waiting_state: Waiting_state = { kind: "idle" };

  const prompt_box = create_prompt_box({
    get_session: () => session,
    on_turn_sent: () => render_waiting_area({ kind: "thinking" }),
    on_reply_ready: async () => {
      await prepare_reveal_from_storage();
      render_waiting_area({ kind: "ready" });
    },
    on_reply_failed: (detail) => render_waiting_area({ kind: "failed", detail }),
  });

  let complete_turns = complete_turns_of(active_topic.turns);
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

  function render_current_view(): void {
    const has_replies = complete_turns.length > 0;
    const viewing_latest = viewing_index >= complete_turns.length - 1;

    flip_controls.hidden = !has_replies;
    position_label.textContent = has_replies ? ` ${viewing_index + 1} / ${complete_turns.length} ` : "";
    flip_back_button.disabled = viewing_index <= 0;
    flip_forward_button.disabled = viewing_latest;

    // The prompt box continues the conversation, so it belongs only to the latest reply.
    prompt_box.container.hidden = !viewing_latest;

    const reply = has_replies ? (complete_turns[viewing_index]?.soki_reply ?? "") : "";
    reply_container.innerHTML = DOMPurify.sanitize(markdown_renderer.render(reply));

    apply_waiting_visibility();
  }

  // The waiting area belongs to the live turn, so it only appears at the latest position; the
  // "Show me" button only when a reply is ready, the Away invite only while Soki is thinking.
  function apply_waiting_visibility(): void {
    const viewing_latest = viewing_index >= complete_turns.length - 1;
    const state = current_waiting_state;
    const show_area = viewing_latest && state.kind !== "idle";
    waiting_area.hidden = !show_area;
    reveal_button.hidden = !(show_area && state.kind === "ready");
    away_invite.hidden = !(show_area && state.kind === "thinking");
  }

  function render_waiting_area(state: Waiting_state): void {
    current_waiting_state = state;
    waiting_area.dataset.waitingKind = state.kind;
    switch (state.kind) {
      case "idle":
        thinking_visual_stage.reset();
        break;
      case "thinking":
        waiting_state_line.textContent = thinking_state_line;
        thinking_visual_stage.enter_thinking();
        break;
      case "ready":
        waiting_state_line.textContent = ready_state_line;
        thinking_visual_stage.enter_ready();
        break;
      case "failed":
        waiting_state_line.textContent = state.detail
          ? `${failed_state_line} ${state.detail}`
          : failed_state_line;
        thinking_visual_stage.reset();
        break;
    }
    apply_waiting_visibility();
  }

  async function prepare_reveal_from_storage(): Promise<void> {
    const refreshed = await read_active_topic();
    const ready_turn = latest_turn_with_status(refreshed?.turns ?? [], "ready_to_reveal");
    if (!ready_turn?.soki_reply) {
      pending_reveal_html = null;
      pending_reveal_turn_id = null;
      return;
    }
    pending_reveal_turn_id = ready_turn.turn_id;
    pending_reveal_html = DOMPurify.sanitize(markdown_renderer.render(ready_turn.soki_reply));
  }

  async function handle_reveal(): Promise<void> {
    if (pending_reveal_turn_id === null || pending_reveal_html === null) return;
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
    viewing_index = complete_turns.length - 1;
    render_current_view();
  }

  // A reply that arrived but was never revealed waits patiently; a turn still awaiting a reply
  // means the network dropped after the prompt was persisted but before Soki answered, so we
  // retry it once. Either way the user's words and Soki's answer are never lost.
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
      render_waiting_area({ kind: "failed", detail: "No API key — open Configuration first." });
      return;
    }
    const pending_intent = find_intent_by_id(pending_turn.intent_id);
    if (!pending_intent) {
      render_waiting_area({ kind: "failed", detail: "The saved intent is no longer recognised." });
      return;
    }

    prompt_box.set_send_enabled(false);
    render_waiting_area({ kind: "thinking" });
    try {
      const result = await execute_pending_turn(api_key, pending_turn, pending_intent, active_topic_id);
      if (result.success) {
        await prepare_reveal_from_storage();
        render_waiting_area({ kind: "ready" });
      } else {
        render_waiting_area({ kind: "failed", detail: result.error_detail ?? "" });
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
  );

  render_current_view();
  await resume_unfinished_turn();
}

function complete_turns_of(turns: Stored_turn[]): Stored_turn[] {
  return turns.filter((turn) => turn.turn_status === "complete");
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
  back_to_home_button.textContent = "Back to Home";
  back_to_home_button.addEventListener("click", () => {
    clear_active_topic_pointer();
    clear_turn_draft();
    navigate({ name: "home" });
  });
  mount_point.append(status_line, back_to_home_button);
}
