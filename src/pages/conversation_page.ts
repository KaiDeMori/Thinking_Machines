import "../styles/conversation_page.css";
import { render_markdown_to_safe_html } from "../markdown/render_markdown";

import type { Message_param } from "../anthropic/anthropic_types";
import type { Navigate } from "../app_router";
import { API_key_entry_needed } from "./API_key_entry";
import {
  run_sort_conversation_flow,
  type Sort_conversation_flow_result,
} from "../conversation_history/sort_conversation_flow";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { find_intent_by_id } from "../otis/otis_prose_layers";
import {
  mark_turn_revealed,
  read_active_conversation,
  remove_awaiting_reply_turns,
  type Stored_turn,
} from "../storage/conversation_store";
import { read_tool_results_for_turns, type Stored_tool_result } from "../storage/tool_result_store";
import { create_conversation_title_and_category } from "./conversation_title_and_category";
import { create_prompt_box } from "./prompt_box";
import { create_turn_prompt } from "./turn_prompt";
import {
  dismiss_conversation_turn_failure,
  registered_conversation_turn,
  type Conversation_turn_failure,
  type Registered_conversation_turn,
} from "../otis/conversation_turn";
import { reply_text_of_transcript, tool_use_ids_in_transcript_order } from "../otis/transcript_text";
import { chat_notice_for } from "../otis/system_notices";
import { render_entries_to_person } from "../otis/tool_entry_registry";
import { resume_conversation_session } from "./conversation_session";
import { create_thinking_visual_overlay } from "../thinking_visuals/thinking_visual_overlay";
import { build_thinking_visual_context } from "../thinking_visuals/thinking_visual_content";
import { build_thinking_visual_shelf } from "../thinking_visuals/thinking_visual_shelf";
import type { Thinking_visual } from "../thinking_visuals/thinking_visual";
import { add_watch_time } from "../storage/watch_time_by_world_store";
import { fixed_action_slot } from "../ui/fixed_actions";
import { scroll_viewport_to_top } from "../ui/viewport";
import { build_visual_representation_scene_image } from "../visual_representation/visual_representation_scene_image";

type Waiting_state =
  | { kind: "idle" }
  | { kind: "thinking" }
  | { kind: "ready" }
  | { kind: "failed"; failure: Conversation_turn_failure };

export function render_conversation_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();
  void initialize_conversation_page(mount_point, navigate);
}

async function initialize_conversation_page(mount_point: HTMLElement, navigate: Navigate): Promise<void> {
  let active_conversation = await read_active_conversation();
  if (!active_conversation) {
    navigate({ name: "home" });
    return;
  }

  // A turn stuck at awaiting_reply cannot be resumed, so opening its conversation removes it.
  if (active_conversation.turns.some((turn) => turn.turn_status === "awaiting_reply")) {
    await remove_awaiting_reply_turns(active_conversation.conversation_id);
    active_conversation = await read_active_conversation();
    if (!active_conversation) {
      navigate({ name: "home" });
      return;
    }
  }

  const text = current_UI_strings();

  const intent = find_intent_by_id(active_conversation.intent_id);
  if (!intent) {
    render_unrecoverable(mount_point, text.conversation.intent_not_recognised);
    return;
  }

  const session = resume_conversation_session(active_conversation, intent);
  const active_conversation_id = active_conversation.conversation_id;

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.conversation.page_heading;

  // The prompt and the reply are one view, so the waiting states replace both together and a turn's prompt never outlives the reply it belongs to.
  const conversation_view = document.createElement("div");
  conversation_view.className = "conversation-view";
  const turn_prompt = create_turn_prompt();
  const reply_container = document.createElement("div");
  reply_container.className = "otis-reply";
  conversation_view.append(turn_prompt.element, reply_container);

  const flip_controls = document.createElement("div");
  flip_controls.className = "conversation-flip-controls";
  const flip_back_button = document.createElement("button");
  flip_back_button.type = "button";
  flip_back_button.textContent = "←";
  const position_label = document.createElement("span");
  const flip_forward_button = document.createElement("button");
  flip_forward_button.type = "button";
  flip_forward_button.textContent = "→";
  flip_controls.append(flip_back_button, position_label, flip_forward_button);

  const title_and_category = create_conversation_title_and_category();

  // Otis looks away while it thinks and turns to the person once the reply is shown; the slot is absent when no representation is chosen.
  // It is the page's first child so that, as a float, its top edge is the heading's top edge.
  const looking_into_the_distance_image = build_visual_representation_scene_image(
    "looking_into_the_distance",
    text.conversation.looking_into_the_distance_alt,
  );
  const turning_to_you_image = build_visual_representation_scene_image(
    "turning_to_you",
    text.conversation.turning_to_you_alt,
  );
  const otis_presence = document.createElement("div");
  otis_presence.className = "otis-presence";
  if (looking_into_the_distance_image && turning_to_you_image) {
    otis_presence.append(looking_into_the_distance_image, turning_to_you_image);
  } else {
    otis_presence.hidden = true;
  }

  const waiting_area = document.createElement("section");
  waiting_area.className = "waiting-area";
  const failure_line = document.createElement("p");
  const failure_notice = document.createElement("div");
  failure_notice.className = "system-notice";
  const waiting_failure_detail = document.createElement("pre");
  waiting_failure_detail.className = "waiting-failure-detail";
  const thinking_visual_shelf = build_thinking_visual_shelf(
    (visual) => activate_thinking_visual(visual),
  );
  waiting_area.append(thinking_visual_shelf, failure_line, failure_notice, waiting_failure_detail);

  // The state line and Show me are fixed actions at the bottom centre; the shelf and a failure stay in the page flow.
  const waiting_state_line = document.createElement("p");
  waiting_state_line.className = "fixed-action-state-line";
  const reveal_button = document.createElement("button");
  reveal_button.type = "button";
  reveal_button.className = "fixed-action-reveal";
  reveal_button.textContent = text.conversation.reveal_button;
  reveal_button.addEventListener("click", () => {
    void handle_reveal();
  });
  // A click into nothing would leave the ready reply without focus; Show me takes it back, so Enter keeps revealing. Moving focus to a control leaves it there.
  reveal_button.addEventListener("blur", (event) => {
    if (event.relatedTarget !== null || !page_reveal_shown()) return;
    setTimeout(() => {
      if (page_reveal_shown()) reveal_button.focus();
    }, 0);
  });
  fixed_action_slot("bottom_centre").append(waiting_state_line, reveal_button);

  // The sort action takes the free top-right corner. It follows the waiting state, since a turn in flight may change what there is to sort.
  const sort_button = document.createElement("button");
  sort_button.type = "button";
  sort_button.textContent = text.conversation.sort_conversation;
  sort_button.addEventListener("click", () => {
    void handle_sort();
  });
  fixed_action_slot("top_right").append(sort_button);

  const thinking_visual_overlay = create_thinking_visual_overlay({
    reveal_label: text.conversation.reveal_button,
    on_reveal: () => {
      void handle_reveal();
    },
    visual_context: build_thinking_visual_context(),
    on_visual_watched: ({ world_id, shown_at, disposed_at }) => {
      add_watch_time(world_id, disposed_at - shown_at);
    },
    return_focus: (previously_focused_element) => {
      if (previously_focused_element?.isConnected && !is_hidden_by_page(previously_focused_element)) {
        previously_focused_element.focus();
      } else {
        apply_focus_target();
      }
    },
  });

  // Composed while the person is still waiting, so the reveal itself is immediate. The turn rides along, since the view needs its prompt as well as its reply.
  let pending_reveal: { turn: Stored_turn; reply_html: string } | null = null;
  let current_waiting_state: Waiting_state = initial_waiting_state(active_conversation_id, active_conversation.turns);

  const prompt_box = create_prompt_box({
    get_session: () => session,
    on_turn_started: () => {
      const entry = registered_conversation_turn(active_conversation_id);
      if (entry) void follow_registered_turn(entry);
    },
  });

  let complete_turns = complete_turns_of(active_conversation.turns);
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
      if (viewing_index >= complete_turns.length - 1) apply_focus_target();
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
    show_turn(
      viewing_turn,
      compose_turn_html(viewing_turn, viewing_turn ? tool_results_by_turn.get(viewing_turn.turn_id) ?? [] : []),
    );

    prompt_box.show_first_words_invitation(!has_replies);

    apply_waiting_visibility();
    scroll_viewport_to_top();
  }

  /**
   * The one place the conversation view is written: the reply, and above it the prompt that reply answers — verbatim, never as markdown.
   * The flip view and the reveal moment both go through it, so the two renderings cannot drift apart.
   */
  function show_turn(turn: Stored_turn | undefined, reply_html: string): void {
    turn_prompt.show_prompt(turn?.user_prompt.trim() ?? "");
    reply_container.innerHTML = reply_html;
  }

  function apply_waiting_visibility(): void {
    const viewing_latest = viewing_index >= complete_turns.length - 1;
    const state = current_waiting_state;
    const show_state = viewing_latest && state.kind !== "idle";
    const thinking = show_state && state.kind === "thinking";
    const ready = show_state && state.kind === "ready";
    const failed = show_state && state.kind === "failed";
    const replace_conversation_view = state.kind === "thinking" || state.kind === "ready";
    waiting_area.hidden = !(thinking || failed);
    thinking_visual_shelf.hidden = !thinking;
    failure_line.hidden = !failed;
    failure_notice.hidden = !failed || failure_notice.innerHTML === "";
    waiting_failure_detail.hidden = !failed || waiting_failure_detail.textContent === "";
    waiting_state_line.hidden = !(thinking || ready);
    reveal_button.hidden = !ready;
    conversation_view.hidden = replace_conversation_view;
    if (looking_into_the_distance_image && turning_to_you_image) {
      looking_into_the_distance_image.hidden = !replace_conversation_view;
      turning_to_you_image.hidden = replace_conversation_view;
    }
    flip_controls.classList.toggle(
      "is-invisible",
      replace_conversation_view || complete_turns.length === 0,
    );
    prompt_box.container.hidden = !(viewing_latest && (state.kind === "idle" || state.kind === "failed"));
    // A conversation whose only complete turns are resolved failures has nothing to sort.
    sort_button.hidden = !(
      (state.kind === "idle" || state.kind === "failed") &&
      complete_turns.some(turn_has_reply)
    );
    if (focus_is_on_hidden_element()) apply_focus_target();
  }

  // The page owns focus for its states: each state names the element that holds focus, and focus never stays on an element the page has hidden.
  function apply_focus_target(): void {
    const viewing_latest = viewing_index >= complete_turns.length - 1;
    if (!viewing_latest) {
      release_focus_from_hidden_element();
      return;
    }
    switch (current_waiting_state.kind) {
      case "ready":
        // While a visual runs, the overlay's finish has already focused its own Show me.
        if (!thinking_visual_overlay.is_active()) reveal_button.focus();
        break;
      case "idle":
      case "failed":
        prompt_box.focus_input_without_scrolling();
        break;
      case "thinking":
        release_focus_from_hidden_element();
        break;
    }
  }

  function page_reveal_shown(): boolean {
    return !reveal_button.hidden && current_waiting_state.kind === "ready" && !thinking_visual_overlay.is_active();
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
        failure_line.textContent = text.conversation.turn_failed;
        if (state.failure.kind === "reply_failed") {
          failure_notice.innerHTML = render_markdown_to_safe_html(chat_notice_for(state.failure.reply_status));
          waiting_failure_detail.textContent = "";
        } else {
          failure_notice.innerHTML = "";
          waiting_failure_detail.textContent = state.failure.detail;
        }
        thinking_visual_overlay.deactivate();
        break;
    }
    apply_waiting_visibility();
    apply_focus_target();
  }

  async function prepare_reveal_from_storage(): Promise<void> {
    const refreshed = await read_active_conversation();
    const ready_turn = latest_turn_with_status(refreshed?.turns ?? [], "ready_to_reveal");
    if (!ready_turn?.messages?.length) {
      pending_reveal = null;
      return;
    }
    const tool_results = await read_tool_results_for_turns([ready_turn.turn_id]);
    pending_reveal = {
      turn: ready_turn,
      reply_html: compose_turn_html(ready_turn, tool_results.get(ready_turn.turn_id) ?? []),
    };
  }

  async function handle_reveal(): Promise<void> {
    const revealed = pending_reveal;
    if (!revealed) return;
    thinking_visual_overlay.deactivate();
    reveal_button.disabled = true;
    try {
      await mark_turn_revealed(active_conversation_id, revealed.turn.turn_id);
      show_turn(revealed.turn, revealed.reply_html);
      pending_reveal = null;
      render_waiting_area({ kind: "idle" });
      await reload_to_latest();
    } finally {
      reveal_button.disabled = false;
    }
  }

  async function handle_sort(): Promise<void> {
    sort_button.disabled = true;
    let sort_result: Sort_conversation_flow_result;
    try {
      sort_result = await run_sort_conversation_flow(active_conversation_id);
    } finally {
      sort_button.disabled = false;
    }
    if (sort_result === "sorted") {
      const sorted = await read_active_conversation();
      if (sorted) await title_and_category.show_title_and_category(sorted);
    }
    if (API_key_entry_needed(page_heading)) navigate({ name: "technical_config" });
  }

  async function reload_to_latest(): Promise<void> {
    const refreshed = await read_active_conversation();
    if (refreshed) await title_and_category.show_title_and_category(refreshed);
    complete_turns = complete_turns_of(refreshed?.turns ?? []);
    tool_results_by_turn = await read_tool_results_for_turns(
      complete_turns.map((turn) => turn.turn_id),
    );
    viewing_index = complete_turns.length - 1;
    render_current_view();
  }

  /**
   * Follows a turn already registered under this conversation, whether it is still running or has already settled: mount finds it through registered_conversation_turn, and the prompt box's on_turn_started hands it here the moment a new one starts.
   * A reply commits the turn separately, so the storage read here is only to fetch what commit_conversation_turn already wrote; a failure carries its own detail and is never stored.
   */
  async function follow_registered_turn(entry: Registered_conversation_turn): Promise<void> {
    if (!entry.settled) render_waiting_area({ kind: "thinking" });
    const result = await entry.result;
    if (result.kind === "reply_ready") {
      prompt_box.clear_input();
      await prepare_reveal_from_storage();
      render_waiting_area({ kind: "ready" });
    } else {
      render_waiting_area({ kind: "failed", failure: result });
      dismiss_conversation_turn_failure(active_conversation_id);
    }
    if (API_key_entry_needed(page_heading)) {
      thinking_visual_overlay.deactivate();
      navigate({ name: "technical_config" });
    }
  }

  await title_and_category.show_title_and_category(active_conversation);

  mount_point.append(
    otis_presence,
    page_heading,
    title_and_category.element,
    flip_controls,
    conversation_view,
    waiting_area,
    prompt_box.container,
    thinking_visual_overlay.element,
  );

  render_current_view();

  const running_entry = registered_conversation_turn(active_conversation_id);
  if (running_entry) {
    await follow_registered_turn(running_entry);
  } else {
    const ready_turn = latest_turn_with_status(active_conversation.turns, "ready_to_reveal");
    if (ready_turn) {
      await prepare_reveal_from_storage();
      render_waiting_area({ kind: "ready" });
    }
  }
  // The other states enter through render_waiting_area, which applies their focus target itself.
  if (current_waiting_state.kind === "idle") apply_focus_target();
}

function is_hidden_by_page(element: HTMLElement): boolean {
  return element.closest("[hidden], .is-invisible") !== null;
}

function focus_is_on_hidden_element(): boolean {
  const focused = document.activeElement;
  return focused instanceof HTMLElement && focused !== document.body && is_hidden_by_page(focused);
}

function release_focus_from_hidden_element(): void {
  if (focus_is_on_hidden_element()) (document.activeElement as HTMLElement).blur();
}

function complete_turns_of(turns: Stored_turn[]): Stored_turn[] {
  return turns.filter((turn) => turn.turn_status === "complete");
}

function turn_has_reply(turn: Stored_turn): boolean {
  return reply_text_of_transcript(turn.messages ?? []) !== "";
}

// One canonical projection of a turn to HTML — tool-presented statement blocks ahead of Otis's reply, and, on a resolved failure, the system notice spoken by the machinery after it — so the live replay view and the reveal moment render identically. Reply text and tool-statement order are both derived from the turn's own transcript, never stored separately.
function compose_turn_html(turn: Stored_turn | undefined, tool_results: Stored_tool_result[]): string {
  const messages = turn?.messages ?? [];
  const statement_blocks = render_entries_to_person(order_tool_results_by_transcript(messages, tool_results))
    .map((block) => `<div class="tool-statement">${render_markdown_to_safe_html(block)}</div>`)
    .join("");
  const reply_html = render_markdown_to_safe_html(reply_text_of_transcript(messages));
  const notice_html = turn?.resolved_status
    ? `<div class="system-notice">${render_markdown_to_safe_html(chat_notice_for(turn.resolved_status))}</div>`
    : "";
  return statement_blocks + reply_html + notice_html;
}

// The side table is keyed by the model's random tool_use_id, so its storage order carries no meaning — this re-sorts to the order the calls actually happened in, dropping any tool_use with no side-table row.
function order_tool_results_by_transcript(
  messages: Message_param[],
  tool_results: Stored_tool_result[],
): Stored_tool_result[] {
  const result_by_tool_use_id = new Map(tool_results.map((result) => [result.tool_use_id, result]));
  return tool_use_ids_in_transcript_order(messages)
    .map((tool_use_id) => result_by_tool_use_id.get(tool_use_id))
    .filter((result): result is Stored_tool_result => result !== undefined);
}

function initial_waiting_state(conversation_id: string, turns: Stored_turn[]): Waiting_state {
  const entry = registered_conversation_turn(conversation_id);
  if (entry && !entry.settled) return { kind: "thinking" };
  if (latest_turn_with_status(turns, "ready_to_reveal")) return { kind: "ready" };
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

function render_unrecoverable(mount_point: HTMLElement, message: string): void {
  const status_line = document.createElement("p");
  status_line.textContent = message;
  mount_point.append(status_line);
}
