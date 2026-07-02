import type Anthropic from "@anthropic-ai/sdk";

import {
  otis_no_text_reply_notice,
  run_otis_tool_turn,
  type Tool_dispatch,
} from "../../anthropic/anthropic_client_seam";
import { otis_testing_model_id } from "../../anthropic/anthropic_models";
import type { Navigate } from "../../app_router";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import { render_markdown_to_safe_html } from "../../markdown/render_markdown";
import { create_notebook_dispatch, notebook_tools } from "../../otis/notebook_tools";
import { assemble_otis_prompt } from "../../otis/otis_prompt_assembler";
import { build_user_context_for_current_user } from "../../otis/otis_user_context";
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
  notebook_reserved_page_title,
  read_notebook,
  write_notebook_page,
} from "../../storage/notebook_store";
import { clear_onboarding_resume_step } from "../../storage/session_state_store";
import { read_stored_api_key } from "../../storage/technical_config_storage";
import { read_current_user } from "../../storage/user_store";
import { build_visual_representation_scene_image } from "../../visual_representation/visual_representation_scene_image";
import { build_continue_button } from "./onboarding";

// Meet Otis — the conversation that begins the notebook's reserved page "Who I'm thinking with".
// The reserved page is created empty as the conversation opens (the one page a new notebook must
// hold); Otis is the only hand that ever writes it. Otis's opening — its self-introduction and the
// one open "who are you?"
// question — is authored interface copy persisted as a completed first turn, so first contact
// is exact; the model speaks only from the user's first answer onward, steered by the meet-otis
// script layer, running the same tool loop as a live Topic turn (banter-light — replies show
// directly, no deferred-reveal gate), and persisting in full, turn by turn. Either party can
// close the meeting: the decline button under the opening question sends its label verbatim as
// the user's closing message, and Otis closes it itself through the end_meeting tool — by
// default right after the first answer, per the script (see planning/new_user_onboarding.md,
// planning/otis_notebook.md, planning/data_and_storage.md).

const meet_otis_conversation_kind = "meet_otis";

// Otis's side of "either party can wrap". Without a real way to end the meeting, the model
// drifts past its own close into starting the actual thinking — which belongs to Topics,
// never here. The tool makes the ending an explicit act the step can observe.
const end_meeting_tool: Anthropic.Tool = {
  name: "end_meeting",
  description:
    "End our first meeting. Call this in your closing turn, once you have written your first " +
    "sense of the person into the notebook. Then leave them with one warm, forward-looking line " +
    "— glad to have met them, and there whenever they have something to think through. Those " +
    "words are the last thing they read before they go on.",
  strict: true,
  input_schema: { type: "object", additionalProperties: false, properties: {}, required: [] },
};

// A tool-using turn must fit the reply plus a whole-page notebook write it may make along the
// way (same reasoning as the live Topic turn).
const reply_max_tokens = 4096;

// The onboarding hand-off line shown if Otis closes the meeting with only tool calls and no
// spoken closing line — the gentle hand-off from "who are you?" into the app. Placeholder: it is
// user-facing but not yet localised, and may be replaced by advancing straight on or by steering
// Otis to always end on a line (see planning/internationalisation.md, Open).
const meet_otis_continue_line = "Let's go on, then.";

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
    // Meeting Otis is the last onboarding step: finishing it completes onboarding, so clear the
    // resume marker (a reload now lands on Home, not back here) and enter the app.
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
  // Ctrl/Cmd+Enter sends, plain Enter inserts a new line — the app-wide handler in
  // input_shortcuts.ts reads this marker.
  send_button.dataset.submitShortcut = "";
  send_button.addEventListener("click", () => {
    if (turn_in_flight) return;
    const user_message = prompt_input.value.trim();
    if (!user_message) {
      // An empty send with a stranded pending turn is the natural retry gesture; a duplicate
      // message would otherwise be the only way to nudge a failed request.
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
  // The decline is a real turn, not a silent exit: the button's label is the user's closing
  // message, and the script has Otis write its first sense of the person before the send-off. A
  // stranded pending turn is retried instead of duplicated, so re-clicking after a failure never
  // appends a second closing message.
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
  // The composer shows only when it is actually the user's turn to speak — never while the
  // stored conversation is still loading, never while Otis is thinking, never after the wrap —
  // so it is always clear whose turn it is.
  composer.hidden = true;

  const continue_button = build_continue_button(continue_to_next_step);
  continue_button.hidden = true;

  if (scene_image) mount_point.append(scene_image);
  mount_point.append(page_heading, reply_container, status_line, composer, continue_button);

  // The in-memory mirror of the persisted conversation, so each turn is built from the same
  // record it was written to without re-reading the store.
  let turns: Stored_conversation_turn[] = [];
  let wrapped = false;
  let turn_in_flight = false;

  function set_in_flight(in_flight: boolean): void {
    turn_in_flight = in_flight;
    send_button.disabled = in_flight;
    rather_not_say_button.disabled = in_flight;
    // The decline belongs to the opening question alone: once the user has chosen to say
    // something, the meeting runs on words (and on Otis's own close), so the button retires.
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
    // In flight from the first synchronous moment, so a double-click cannot append the same
    // message twice or race two model turns over the notebook.
    set_in_flight(true);
    const turn = build_conversation_turn_record(user_message, wraps);
    turns.push(turn);
    try {
      await append_conversation_turn(user_id, meet_otis_conversation_kind, turn);
    } catch (caught_error) {
      // The mirror must stay honest: an unpersisted turn may not ride in later requests.
      turns.pop();
      status_line.textContent = String(caught_error);
      set_in_flight(false);
      return;
    }
    await run_pending_turn(turn);
  }

  async function run_pending_turn(pending_turn: Stored_conversation_turn): Promise<void> {
    set_in_flight(true);
    // While Otis gathers its thoughts, its previous words leave the stage too — only the status
    // line speaks, so old words are never on screen as if they answered the new message. The
    // finally block repaints the latest stored reply whatever the turn's outcome.
    reply_container.replaceChildren();
    status_line.textContent = text.onboarding.meet_otis.waiting_for_otis_line;
    try {
      const api_key = read_stored_api_key();
      if (!api_key) {
        status_line.textContent = text.prompt_box.no_api_key;
        return;
      }
      const request = assemble_otis_prompt({
        prose_layers: {
          character: otis_character_layer,
          intent: otis_meet_otis_script_layer,
          notebook_stance: otis_notebook_stance_layer,
          active_activity: null,
        },
        user_context: await build_user_context_for_current_user(),
        conversation: conversation_turns_to_messages(turns),
        model: otis_testing_model_id,
        max_tokens: reply_max_tokens,
        tools: [...notebook_tools, end_meeting_tool],
      });
      // Otis's end_meeting call is observed here rather than parsed from the reply: the notebook
      // dispatch handles everything else, and the flag closes the meeting once the closing reply lands.
      // Only the loop's final text reaches the screen, so the result steers the model to speak
      // its closing words after the call rather than falling silent.
      let otis_ended_meeting = false;
      const notebook_dispatch = create_notebook_dispatch(user_id);
      const dispatch: Tool_dispatch = async (tool_use) => {
        if (tool_use.name === end_meeting_tool.name) {
          otis_ended_meeting = true;
          return {
            text: "The meeting is closed. Leave them with one warm, forward-looking line — glad to have met them, and there whenever they have something to think through. This is the last thing they read before they go on.",
            is_error: false,
          };
        }
        return notebook_dispatch(tool_use);
      };
      const outcome = await run_otis_tool_turn(api_key, request, dispatch);
      if (outcome.status !== "reply_ready") {
        status_line.textContent = `${text.conversation.thinking_interrupted} ${outcome.detail}`;
        return;
      }
      // Either party's close lands the same way: the wrapped flag rides in the same write as the
      // closing reply, so a reload can never show the close yet reopen the meeting.
      const closes_meeting = pending_turn.wraps || otis_ended_meeting;
      // Otis can close the meeting with only tool calls and no spoken closing line; rather than show
      // the neutral no-text notice as the meeting closes into the app, the onboarding hand-off
      // gets its own gentle line. A textless turn that is not a close still falls back to neutral.
      const reply_to_store = outcome.reply_text
        ? outcome.reply_text
        : closes_meeting
          ? meet_otis_continue_line
          : otis_no_text_reply_notice;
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
    // A new notebook must hold exactly one page: the reserved page, created empty here as the
    // conversation opens. Otis is the only hand that ever writes it; once the page exists it is
    // left untouched, so a page Otis has since made its own is never clobbered on re-entry.
    const notebook = await read_notebook(user_id);
    const reserved_page_exists =
      notebook != null &&
      Object.prototype.hasOwnProperty.call(notebook.pages, notebook_reserved_page_title);
    if (!reserved_page_exists) {
      await write_notebook_page(user_id, notebook_reserved_page_title, "");
    }

    const stored_conversation = await read_conversation(user_id, meet_otis_conversation_kind);
    turns = stored_conversation?.turns ?? [];
    // A completed wraps-turn also counts as wrapped, so a close whose flag write was interrupted
    // still resumes past the composer.
    wrapped =
      (stored_conversation?.wrapped ?? false) ||
      turns.some((turn) => turn.wraps && turn.otis_reply !== null);
    render_latest_reply();

    const last_turn = turns[turns.length - 1];
    if (!last_turn) {
      // A fresh meeting: the opening is authored, not generated — first contact is exact
      // interface copy in the user's language, persisted as a completed turn so the record stays
      // the whole truth of what the model later receives. The user's side is the empty seat from
      // the welcome scene, taken; the model speaks only from the user's first answer onward.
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
      // A reload mid-turn: the user's words are already persisted, so just run the request again.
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
