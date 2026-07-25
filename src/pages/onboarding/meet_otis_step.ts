import { describe_reply_failure } from "../../anthropic/anthropic_client_seam";
import {
  otis_model,
  otis_reasoning_effort,
  otis_thinking_type,
} from "../../anthropic/anthropic_models";
import type { Tool } from "../../anthropic/anthropic_types";
import type { Navigate } from "../../app_router";
import { set_log_key } from "../../diagnostics/file_log";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import { language_hint_for_locale } from "../../localisation/language_hint";
import { resolve_locale_id } from "../../localisation/locale";
import { render_markdown_to_safe_html } from "../../markdown/render_markdown";
import { realm_tool_bundle } from "../../otis/realm_tools";
import { run_otis_turn } from "../../otis/run_otis_turn";
import { escape_shown_in_chat_markers } from "../../otis/shown_in_chat";
import { otis_tool_bundles, type Tool_bundle } from "../../otis/tool_composition";
import {
  otis_character_layer,
  otis_meet_otis_script_layer,
  otis_notebook_stance_layer,
} from "../../otis/otis_prose_layers";
import {
  append_conversation_turn,
  build_conversation_turn_record,
  conversation_turns_to_messages,
  read_conversation,
  store_conversation_reply,
  type Stored_conversation_turn,
} from "../../storage/conversation_store";
import {
  read_person_information,
  write_person_information,
} from "../../storage/person_information_store";
import { clear_onboarding_resume_step } from "../../storage/session_state_store";
import { read_stored_api_key } from "../../storage/technical_config_storage";
import { read_current_user } from "../../storage/user_store";
import { build_visual_representation_scene_image } from "../../visual_representation/visual_representation_scene_image";
import { build_continue_button } from "./onboarding";

const meet_otis_conversation_kind = "meet_otis";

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

const reply_max_tokens = 4096;

export function render_meet_otis_step(mount_point: HTMLElement, navigate: Navigate): void {
  void initialize_meet_otis_step(mount_point, navigate);
}

async function initialize_meet_otis_step(
  mount_point: HTMLElement,
  navigate: Navigate,
): Promise<void> {
  const text = current_UI_strings();

  const scene_image = build_visual_representation_scene_image(
    "create_user_character_sheet",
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
    mount_point.append(page_heading, build_continue_button(continue_to_next_step));
    return;
  }
  const user_id = current_user.user_id;
  const language_hint = language_hint_for_locale(resolve_locale_id(current_user.language));

  const reply_container = document.createElement("div");
  reply_container.className = "otis-reply";

  const status_line = document.createElement("p");

  const prompt_input = document.createElement("textarea");
  prompt_input.rows = 4;
  prompt_input.cols = 60;
  prompt_input.spellcheck = false;

  const send_button = document.createElement("button");
  send_button.type = "button";
  send_button.textContent = text.prompt_box.send;
  send_button.dataset.submitShortcut = "";
  send_button.addEventListener("click", () => {
    if (turn_in_flight) return;
    const user_message = prompt_input.value.trim();
    if (!user_message) {
      const pending_turn = trailing_pending_turn();
      if (pending_turn) {
        void run_pending_turn(pending_turn);
      } else {
        status_line.textContent = text.prompt_box.type_something_first;
      }
      return;
    }
    prompt_input.value = "";
    void submit_new_turn(user_message, false);
  });

  const rather_not_say_button = document.createElement("button");
  rather_not_say_button.type = "button";
  rather_not_say_button.textContent = text.onboarding.meet_otis.rather_not_say_button;
  rather_not_say_button.addEventListener("click", () => {
    if (turn_in_flight) return;
    const pending_turn = trailing_pending_turn();
    if (pending_turn) {
      void run_pending_turn(pending_turn);
      return;
    }
    void submit_new_turn(text.onboarding.meet_otis.rather_not_say_button, true);
  });

  const composer = document.createElement("div");
  composer.append(prompt_input, document.createElement("br"), send_button, rather_not_say_button);
  composer.hidden = true;

  const continue_button = build_continue_button(continue_to_next_step);
  continue_button.hidden = true;

  if (scene_image) mount_point.append(scene_image);
  mount_point.append(page_heading, reply_container, status_line, composer, continue_button);

  let turns: Stored_conversation_turn[] = [];
  let wrapped = false;
  let turn_in_flight = false;

  function set_in_flight(in_flight: boolean): void {
    turn_in_flight = in_flight;
    send_button.disabled = in_flight;
    rather_not_say_button.disabled = in_flight;
    rather_not_say_button.hidden = turns.length > 1;
    composer.hidden = in_flight || wrapped;
  }

  function trailing_pending_turn(): Stored_conversation_turn | null {
    const last_turn = turns[turns.length - 1];
    return last_turn && last_turn.otis_reply === null ? last_turn : null;
  }

  function render_latest_reply(): void {
    const latest_reply = [...turns].reverse().find((turn) => turn.otis_reply)?.otis_reply ?? "";
    reply_container.innerHTML = render_markdown_to_safe_html(latest_reply);
  }

  function show_wrapped_state(): void {
    composer.hidden = true;
    continue_button.hidden = false;
    continue_button.focus();
  }

  async function submit_new_turn(user_message: string, wraps: boolean): Promise<void> {
    set_in_flight(true);
    const turn = build_conversation_turn_record(user_message, wraps);
    turns.push(turn);
    try {
      await append_conversation_turn(user_id, meet_otis_conversation_kind, turn);
    } catch (caught_error) {
      turns.pop();
      status_line.textContent = String(caught_error);
      set_in_flight(false);
      return;
    }
    await run_pending_turn(turn);
  }

  async function run_pending_turn(pending_turn: Stored_conversation_turn): Promise<void> {
    set_log_key("meet_otis");
    set_in_flight(true);
    reply_container.replaceChildren();
    status_line.textContent = text.onboarding.meet_otis.waiting_for_otis_line;
    try {
      const api_key = read_stored_api_key();
      if (!api_key) {
        status_line.textContent = text.prompt_box.no_api_key;
        return;
      }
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
      const outcome = await run_otis_turn({
        api_key,
        prose_layers: {
          character: otis_character_layer,
          intent: otis_meet_otis_script_layer,
          notebook_stance: otis_notebook_stance_layer,
        },
        language_hint,
        conversation_opening: [],
        standing_note: null,
        replayed_turns: conversation_turns_to_messages(turns.slice(0, -1), escape_shown_in_chat_markers),
        new_user_message: {
          role: "user",
          content: escape_shown_in_chat_markers(pending_turn.user_message),
        },
        tool_bundles: [...otis_tool_bundles(user_id), realm_tool_bundle, end_meeting_bundle],
        model: otis_model,
        max_tokens: reply_max_tokens,
        reasoning_effort: otis_reasoning_effort,
        thinking_type: otis_thinking_type,
      });
      if (outcome.status !== "reply_ready") {
        status_line.textContent = `${text.conversation.thinking_interrupted} ${describe_reply_failure(outcome)}`;
        return;
      }
      const closes_meeting = pending_turn.wraps || otis_ended_meeting;
      // A reply_ready reply always carries non-empty text now (an empty reply resolves to reply_empty, caught above), so no empty-reply fallback is reachable here.
      const reply_to_store = outcome.reply_text;
      pending_turn.otis_reply = reply_to_store;
      await store_conversation_reply(
        user_id,
        meet_otis_conversation_kind,
        pending_turn.turn_id,
        reply_to_store,
        closes_meeting,
      );
      status_line.textContent = "";
      if (closes_meeting) {
        wrapped = true;
        show_wrapped_state();
      } else {
        prompt_input.focus();
      }
    } catch (caught_error) {
      status_line.textContent = `${text.conversation.thinking_interrupted} ${
        caught_error instanceof Error ? caught_error.message : String(caught_error)
      }`;
    } finally {
      render_latest_reply();
      set_in_flight(false);
    }
  }

  try {
    const person_information = await read_person_information(user_id);
    if (person_information === null) {
      await write_person_information(user_id, "");
    }

    const stored_conversation = await read_conversation(user_id, meet_otis_conversation_kind);
    turns = stored_conversation?.turns ?? [];
    wrapped =
      (stored_conversation?.wrapped ?? false) ||
      turns.some((turn) => turn.wraps && turn.otis_reply !== null);
    render_latest_reply();

    const last_turn = turns[turns.length - 1];
    if (!last_turn) {
      const opening_turn = build_conversation_turn_record(
        text.onboarding.meet_otis.sit_down_message,
        false,
      );
      opening_turn.otis_reply = text.onboarding.meet_otis.otis_opening_paragraphs.join("\n\n");
      await append_conversation_turn(user_id, meet_otis_conversation_kind, opening_turn);
      turns.push(opening_turn);
      render_latest_reply();
      set_in_flight(false);
      prompt_input.focus();
    } else if (last_turn.otis_reply === null) {
      await run_pending_turn(last_turn);
    } else if (wrapped) {
      show_wrapped_state();
    } else {
      set_in_flight(false);
    }
  } catch (caught_error) {
    status_line.textContent = String(caught_error);
    set_in_flight(false);
  }
}
