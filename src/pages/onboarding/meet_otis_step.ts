import { describe_reply_failure } from "../../anthropic/anthropic_client_seam";
import { otis_model_max_tokens, otis_thinking_type } from "../../anthropic/anthropic_models";
import type { Tool } from "../../anthropic/anthropic_types";
import type { Navigate } from "../../app_router";
import { set_log_key } from "../../diagnostics/file_log";
import { API_key_entry_needed } from "../API_key_entry";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import { render_markdown_to_safe_html } from "../../markdown/render_markdown";
import { render_meeting_opening } from "../../otis/meeting_opening";
import { build_recall_context } from "../../otis/recall_context";
import { realm_tool_bundle } from "../../otis/realm_tools";
import { run_otis_turn } from "../../otis/run_otis_turn";
import { recall_message_to_append, render_recall_message } from "../../otis/recall_message";
import { language_hint_for_locale } from "../../localisation/language_hint";
import { otis_tool_bundles, type Tool_bundle } from "../../otis/tool_composition";
import {
  compose_new_user_message,
  compose_turn_transcript,
  replayed_prefix_from_turns,
} from "../../otis/conversation_turn";
import { compose_rather_not_say_user_message } from "../../otis/meeting_note";
import { reply_text_of_transcript } from "../../otis/transcript_text";
import {
  otis_character_layer,
  otis_meet_otis_script_layer,
  otis_notebook_stance_layer,
} from "../../otis/otis_prose_layers";
import { create_turn_write_set } from "../../otis/turn_write_set";
import {
  build_meeting_turn_record,
  type Complete_meeting_turn,
  type Stored_meeting_turn,
} from "../../storage/meeting_store";
import { commit_meeting_turn } from "../../storage/meeting_turn_commit";
import {
  read_person_information,
  write_person_information,
} from "../../storage/person_information_store";
import { clear_onboarding_resume_step } from "../../storage/onboarding_resume_step_store";
import { read_language } from "../../storage/preference_store";
import {
  read_selected_otis_model,
  read_selected_reasoning_effort,
  read_stored_api_key,
} from "../../storage/technical_config_storage";
import { discard_unwrapped_meeting } from "../../storage/unwrapped_meeting_discard";
import { read_current_user } from "../../storage/user_store";
import { send_button_disabled } from "../../ui/send_button_state";
import { begin_unload_guard, end_unload_guard } from "../../ui/unload_guard";
import { scroll_viewport_to_top } from "../../ui/viewport";
import { place_forward_step } from "../../ui/fixed_actions";
import { build_visual_representation_scene_image_when_ready } from "../../visual_representation/visual_representation_scene_image";

const meet_otis_meeting_kind = "meet_otis";

const end_meeting_tool: Tool = {
  name: "end_meeting",
  description:
    "End our first meeting. Call this in your closing turn, once you have set down your first " +
    "sense of the person with person_information_write. Then leave them with one warm, " +
    "forward-looking line — glad to have met them, and there whenever they have something to think " +
    "through. Those words are the last thing they read before they go on.",
  strict: true,
  input_schema: { type: "object", additionalProperties: false, properties: {}, required: [] },
};

export function render_meet_otis_step(mount_point: HTMLElement, navigate: Navigate): void {
  void initialize_meet_otis_step(mount_point, navigate);
}

async function initialize_meet_otis_step(
  mount_point: HTMLElement,
  navigate: Navigate,
): Promise<void> {
  const text = current_UI_strings();

  const scene_image = await build_visual_representation_scene_image_when_ready(
    "thinking_on_a_rock",
    "Otis sits beside the user, taking in who they are as their conversation begins.",
  );

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.onboarding.meet_otis.page_heading;

  const continue_to_next_step = () => {
    clear_onboarding_resume_step();
    navigate({ name: "home" });
  };

  const current_user = read_current_user();
  if (!current_user) {
    if (scene_image) mount_point.append(scene_image);
    mount_point.append(page_heading);
    place_forward_step(text.common.continue, continue_to_next_step);
    return;
  }
  let turns: Stored_meeting_turn[] = [];
  let wrapped = false;
  let meeting_loaded = false;
  let initial_status_text = "";
  try {
    const surviving_meeting = await discard_unwrapped_meeting(meet_otis_meeting_kind);
    turns = surviving_meeting?.turns ?? [];
    wrapped = surviving_meeting !== null;
    // The discard removes the person information, so the empty creation runs after it.
    const person_information = await read_person_information();
    if (person_information === null) {
      await write_person_information("");
    }
    meeting_loaded = true;
  } catch (caught_error) {
    initial_status_text = String(caught_error);
  }

  const reply_container = document.createElement("div");
  reply_container.className = "otis-reply";

  const status_line = document.createElement("p");
  status_line.textContent = initial_status_text;

  const prompt_input = document.createElement("textarea");
  prompt_input.rows = 4;
  prompt_input.cols = 60;

  const send_button = document.createElement("button");
  send_button.type = "button";
  send_button.textContent = text.prompt_box.send;
  send_button.dataset.submitShortcut = "";
  send_button.dataset.sendShortcut = "";
  send_button.addEventListener("click", () => {
    if (turn_in_flight) return;
    const text_at_send = prompt_input.value;
    const user_message = text_at_send.trim();
    prompt_input.value = "";
    rather_not_say_button.remove();
    void submit_new_turn(user_message, false, text_at_send);
  });
  prompt_input.addEventListener("input", apply_send_button_state);

  const rather_not_say_button = document.createElement("button");
  rather_not_say_button.type = "button";
  rather_not_say_button.textContent = text.onboarding.meet_otis.rather_not_say_button;
  rather_not_say_button.addEventListener("click", () => {
    if (turn_in_flight) return;
    void submit_new_turn(text.onboarding.meet_otis.rather_not_say_button, true, null);
  });

  const composer = document.createElement("div");
  composer.append(prompt_input, send_button, rather_not_say_button);
  composer.hidden = wrapped;

  const continue_button = place_forward_step(text.common.continue, continue_to_next_step);
  continue_button.hidden = !wrapped;

  let turn_in_flight = false;
  let meeting_guard_active = false;
  apply_send_button_state();

  function apply_send_button_state(): void {
    send_button.disabled = send_button_disabled(prompt_input.value, turn_in_flight);
  }

  // The guard spans the unwrapped meeting, because a load discards an unwrapped meeting and restarts it at the opening, while a wrapped meeting survives every load.
  function begin_meeting_guard(): void {
    meeting_guard_active = true;
    begin_unload_guard();
  }

  // The flag keeps the page from ending a guard span it does not own.
  function end_meeting_guard(): void {
    if (!meeting_guard_active) return;
    meeting_guard_active = false;
    end_unload_guard();
  }

  function set_in_flight(in_flight: boolean): void {
    turn_in_flight = in_flight;
    apply_send_button_state();
    rather_not_say_button.disabled = in_flight;
    composer.hidden = in_flight || wrapped;
  }

  function render_latest_reply(): void {
    const latest_from_turns = [...turns]
      .reverse()
      .map((turn) => (turn.messages ? reply_text_of_transcript(turn.messages) : ""))
      .find((reply) => reply);
    const latest_reply = latest_from_turns ?? text.onboarding.meet_otis.otis_opening_paragraphs.join("\n\n");
    reply_container.innerHTML = render_markdown_to_safe_html(latest_reply);
    scroll_viewport_to_top();
  }

  function show_wrapped_state(): void {
    composer.hidden = true;
    continue_button.hidden = false;
    continue_button.focus();
  }

  async function submit_new_turn(
    user_message: string,
    wraps: boolean,
    text_at_send: string | null,
  ): Promise<void> {
    set_log_key("meet_otis");
    set_in_flight(true);
    const pending_turn = build_meeting_turn_record(user_message, wraps);
    reply_container.replaceChildren();
    status_line.textContent = text.onboarding.meet_otis.waiting_for_otis_line;
    scroll_viewport_to_top();
    let committed = false;
    try {
      const api_key = read_stored_api_key();
      if (!api_key) {
        status_line.textContent = text.prompt_box.no_api_key;
        return;
      }
      const write_set = create_turn_write_set();
      let otis_ended_meeting = false;
      const end_meeting_bundle: Tool_bundle = {
        tools: [end_meeting_tool],
        dispatch: async () => {
          otis_ended_meeting = true;
          return {
            text: "The meeting is closed. Leave them with one warm, forward-looking line — glad to have met them, and there whenever they have something to think through. This is the last thing they read before they go on.",
            is_error: false,
          };
        },
      };
      const replayed_turns = replayed_prefix_from_turns(turns);
      const recall_context = await build_recall_context();
      const recall_message = recall_message_to_append(render_recall_message(recall_context), replayed_turns);
      // Only the rather-not-say turn wraps, so `wraps` selects its two-block message; a typed turn keeps the one-string message a conversation turn sends.
      const new_user_message = wraps
        ? compose_rather_not_say_user_message(user_message)
        : compose_new_user_message(user_message);
      // One read per turn, so a setting change mid-turn cannot make the log and the request disagree.
      const selected_model = read_selected_otis_model();
      const selected_effort = read_selected_reasoning_effort();
      const outcome = await run_otis_turn({
        api_key,
        prose_layers: {
          character: otis_character_layer,
          intent: otis_meet_otis_script_layer,
          notebook_stance: otis_notebook_stance_layer,
        },
        language_hint: language_hint_for_locale(read_language()),
        conversation_opening: render_meeting_opening(text.onboarding.meet_otis),
        recall_message,
        replayed_turns,
        new_user_message,
        tool_bundles: [...otis_tool_bundles(write_set), realm_tool_bundle, end_meeting_bundle],
        model: selected_model,
        max_tokens: otis_model_max_tokens,
        reasoning_effort: selected_effort,
        thinking_type: otis_thinking_type,
        usage_context: { purpose: "meet_otis" },
      });
      if (outcome.status !== "reply_ready") {
        status_line.textContent = `${text.conversation.thinking_interrupted} ${describe_reply_failure(outcome)}`;
        return;
      }
      const closes_meeting = wraps || otis_ended_meeting;
      const complete_turn: Complete_meeting_turn = {
        ...pending_turn,
        messages: compose_turn_transcript(recall_message, new_user_message, outcome),
        message_id: outcome.message_id,
      };
      await commit_meeting_turn({
        meeting_kind: meet_otis_meeting_kind,
        turn: complete_turn,
        closes_meeting,
        staged_steps: write_set.staged_steps(),
      });
      turns.push(complete_turn);
      committed = true;
      status_line.textContent = "";
      if (closes_meeting) {
        wrapped = true;
        end_meeting_guard();
        show_wrapped_state();
      }
    } catch (caught_error) {
      status_line.textContent = `${text.conversation.thinking_interrupted} ${
        caught_error instanceof Error ? caught_error.message : String(caught_error)
      }`;
    } finally {
      if (!committed && text_at_send !== null) {
        prompt_input.value = text_at_send;
      }
      render_latest_reply();
      set_in_flight(false);
      // A detached page has been replaced by a halt notice, and a reload from the notice asks nothing.
      if (!page_heading.isConnected) end_meeting_guard();
      if (API_key_entry_needed(page_heading)) {
        end_meeting_guard();
        navigate({ name: "technical_config" });
      }
    }
  }

  render_latest_reply();

  if (scene_image) mount_point.append(scene_image);
  mount_point.append(page_heading, reply_container, status_line, composer);

  // The text area is deliberately left unfocused: the person reads the greeting first, then comes to the box on their own.
  if (wrapped) show_wrapped_state();
  // After a failed load the page shows the error, and a reload is the retry, so no guard begins.
  if (!wrapped && meeting_loaded) begin_meeting_guard();
}
