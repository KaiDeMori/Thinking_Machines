import otis_character_layer from "../../otis/Otis.md?raw";
import otis_no_hurry_layer from "../../otis/no_hurry.md?raw";
import otis_notebook_stance_layer from "../../otis/notebook_stance.md?raw";
import otis_calm_tools_layer from "../../otis/calm_tools.md?raw";
import otis_meet_otis_script_layer from "../../otis/onboarding/meet_otis.script.md?raw";
import otis_meet_otis_meeting_note from "../../otis/onboarding/meet_otis.meeting_note.md?raw";
import otis_chat_legend_layer from "../../otis/chat_legend.md?raw";
import learn_about_intent_layer from "../../otis/intents/learn_about.intent.md?raw";
import interests_intent_layer from "../../otis/intents/interests.intent.md?raw";
import on_your_mind_intent_layer from "../../otis/intents/on_your_mind.intent.md?raw";
import discuss_intent_layer from "../../otis/intents/discuss.intent.md?raw";
import soundscape_intent_layer from "../../otis/intents/soundscape.intent.md?raw";
import talked_about_intent_layer from "../../otis/intents/talked_about.intent.md?raw";
import help_with_this_place_intent_layer from "../../otis/intents/help_with_this_place.intent.md?raw";

export {
  otis_character_layer,
  otis_no_hurry_layer,
  otis_notebook_stance_layer,
  otis_calm_tools_layer,
  otis_meet_otis_script_layer,
  otis_meet_otis_meeting_note,
  otis_chat_legend_layer,
};

export type Intent_id =
  | "learn_about"
  | "interests"
  | "on_your_mind"
  | "discuss"
  | "soundscape"
  | "talked_about"
  | "help_with_this_place";

export interface Available_intent {
  intent_id: Intent_id;
  intent_layer: string;
}

/**
 *  The static conversation-start buttons, rendered every time.
 */
export const available_intents: Available_intent[] = [
  {
    intent_id: "learn_about",
    intent_layer: learn_about_intent_layer,
  },
  {
    intent_id: "interests",
    intent_layer: interests_intent_layer,
  },
  {
    intent_id: "on_your_mind",
    intent_layer: on_your_mind_intent_layer,
  },
  {
    intent_id: "discuss",
    intent_layer: discuss_intent_layer,
  },
  {
    intent_id: "soundscape",
    intent_layer: soundscape_intent_layer,
  },
  {
    intent_id: "help_with_this_place",
    intent_layer: help_with_this_place_intent_layer,
  },
  {
    intent_id: "talked_about",
    intent_layer: talked_about_intent_layer,
  },
];

export function find_intent_by_id(intent_id: string): Available_intent | undefined {
  return available_intents.find((intent) => intent.intent_id === intent_id);
}
