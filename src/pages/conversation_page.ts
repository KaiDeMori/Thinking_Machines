import { render_markdown_to_safe_html } from "../markdown/render_markdown";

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
import { create_prompt_box, execute_pending_turn } from "./prompt_box";
import { resume_topic_session } from "./topic_session";
import { create_thinking_visual_overlay } from "../thinking_visuals/thinking_visual_overlay";
import { build_thinking_visual_context } from "../thinking_visuals/thinking_visual_content";
import { thinking_visuals } from "../thinking_visuals/thinking_visual_catalog";
import type { Thinking_visual } from "../thinking_visuals/thinking_visual";

// The deferred reveal: while Otis thinks the user sees a calm waiting screen — a fuzzy line and the
// buttons that step into a thinking visual — never a spinner, and the response is never shown until
// asked for. A chosen visual fills the viewport; when the reply arrives its finish transition is the
// ambient cue (no ping, badge, or sound) and a "Show me" button appears. The away invitation lives
// in the away visual now, not on the waiting screen. Copy uses fuzzy timing, never a timer. The
// waiting copy is localised, resolved per render from current_UI_strings(). See planning/thinking_time.md.

type Waiting_state =
  | { kind: "idle" }
  | { kind: "thinking" }
  | { kind: "ready" }
  | { kind: "failed"; detail: string };

// The single-turn dialog view: it shows only the latest revealed Otis reply (the user's prompt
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

  // The waiting screen for the live turn: a fuzzy line, the icon buttons that step into a thinking
  // visual (shown while thinking), and the "Show me" button (shown when the reply is ready and no
  // visual is active — when one is, its own button carries the reveal). The full-viewport visual
  // itself lives in the overlay below.
  const waiting_area = document.createElement("section");
  waiting_area.className = "waiting-area";
  const waiting_state_line = document.createElement("p");
  const thinking_visual_buttons = build_thinking_visual_buttons(
    (visual) => activate_thinking_visual(visual),
  );
  const reveal_button = document.createElement("button");
  reveal_button.type = "button";
  reveal_button.textContent = text.conversation.reveal_button;
  reveal_button.addEventListener("click", () => {
    void handle_reveal();
  });
  waiting_area.append(waiting_state_line, thinking_visual_buttons, reveal_button);

  // The full-viewport overlay a chosen visual lives in. Its "Show me" button triggers the very
  // same reveal as the page's, so there is only one way to reveal a response; the visual context is
  // built once here and the activated visual draws its content (salient words, away invitation)
  // from it during the wait.
  const thinking_visual_overlay = create_thinking_visual_overlay({
    reveal_label: text.conversation.reveal_button,
    on_reveal: () => {
      void handle_reveal();
    },
    visual_context: build_thinking_visual_context(),
  });

  // The reply that has arrived but not yet been revealed, rendered ahead of time so the reveal
  // is instant — the waiting was already done; the reveal is a gift, not a load.
  let pending_reveal_html: string | null = null;
  let pending_reveal_turn_id: string | null = null;
  // Seed from the persisted turn so arriving on an in-flight turn (the topic-start hand-off, or a
  // reload) shows the waiting screen at once rather than flashing the composer.
  let current_waiting_state: Waiting_state = initial_waiting_state(active_topic.turns);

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

  // Stepping into a thinking visual: it fills the viewport immediately. If the reply is already
  // waiting, the visual goes straight to its finished state and offers the reveal; otherwise it
  // runs until the reply arrives.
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

    const reply = has_replies ? (complete_turns[viewing_index]?.otis_reply ?? "") : "";
    reply_container.innerHTML = render_markdown_to_safe_html(reply);

    // The ghost text invites only a Topic's very first words; once a reply exists the composer
    // needs no introduction.
    prompt_box.show_first_words_invitation(!has_replies);

    apply_waiting_visibility();
  }

  // The waiting screen belongs to the live turn and replaces the conversation view: while Otis
  // thinks, and while a reply waits behind the gate, the previous reply and the flip controls
  // leave the screen, so the wait is the calm screen the design asks for — never the old response
  // with a status line beneath it (see planning/thinking_time.md). A failure is not a wait: the
  // conversation view returns so the interrupted line never sits on an empty page. The visual
  // buttons show while thinking; the "Show me" button when a reply is ready. The prompt box
  // composes the NEXT turn, so it belongs only when viewing the latest reply with nothing in flight.
  function apply_waiting_visibility(): void {
    const viewing_latest = viewing_index >= complete_turns.length - 1;
    const state = current_waiting_state;
    const show_area = viewing_latest && state.kind !== "idle";
    const thinking = show_area && state.kind === "thinking";
    const ready = show_area && state.kind === "ready";
    const replace_conversation_view = state.kind === "thinking" || state.kind === "ready";
    waiting_area.hidden = !show_area;
    thinking_visual_buttons.hidden = !thinking;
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
        // A fresh turn starts on the calm waiting screen — never inheriting a prior visual.
        thinking_visual_overlay.deactivate();
        // The live turn owns the latest position: if a flip slipped in while Send was still
        // persisting, come back — view included — so the waiting screen (and later the gate)
        // can appear over the right reply.
        viewing_index = complete_turns.length - 1;
        render_current_view();
        break;
      case "ready":
        waiting_state_line.textContent = text.conversation.ready_state_line;
        // If the user is inside a visual, its finish transition is the ambient cue; otherwise the
        // "Show me" button appearing on the page is.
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
    if (!ready_turn?.otis_reply) {
      pending_reveal_html = null;
      pending_reveal_turn_id = null;
      return;
    }
    pending_reveal_turn_id = ready_turn.turn_id;
    pending_reveal_html = render_markdown_to_safe_html(ready_turn.otis_reply);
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
    viewing_index = complete_turns.length - 1;
    render_current_view();
  }

  // A reply that arrived but was never revealed waits patiently; a turn still awaiting a reply
  // means the network dropped after the prompt was persisted but before Otis answered, so we
  // retry it once. Either way the user's words and Otis's answer are never lost.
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
    thinking_visual_overlay.element,
  );

  render_current_view();
  await resume_unfinished_turn();
}

// The icon-only buttons that step into a thinking visual, built from the set in its fixed order.
function build_thinking_visual_buttons(
  on_choose: (visual: Thinking_visual) => void,
): HTMLDivElement {
  const buttons = document.createElement("div");
  buttons.className = "thinking-visual-buttons";
  for (const visual of thinking_visuals) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "thinking-visual-button";
    button.textContent = visual.hint_icon;
    button.addEventListener("click", () => on_choose(visual));
    buttons.append(button);
  }
  return buttons;
}

function complete_turns_of(turns: Stored_turn[]): Stored_turn[] {
  return turns.filter((turn) => turn.turn_status === "complete");
}

// The waiting state to open on, read from the persisted turns: a reply already waiting behind the
// gate lands on "ready", an unanswered turn on "thinking", otherwise idle. Lets the first render
// match what resume_unfinished_turn will confirm, with no flash of the composer in between.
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
