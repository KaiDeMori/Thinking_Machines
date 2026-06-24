// The thin seam that loads Soki's authored prose layers (soki/*.md) into the app. Kept
// separate from the assembler (soki_prompt_assembler.ts) so the composer stays pure and the
// eval harness can supply alternate persona files without touching the filesystem. Vite
// inlines these at build time via the ?raw suffix, so the static client ships the prose
// with no runtime fetch (see planning/prompt_composition.md and planning/technology.md).

import soki_character_layer from "../../soki/character/soki.character.md?raw";
import learn_about_intent_layer from "../../soki/intents/learn_about.intent.md?raw";
import interests_intent_layer from "../../soki/intents/interests.intent.md?raw";
import on_your_mind_intent_layer from "../../soki/intents/on_your_mind.intent.md?raw";
import discuss_intent_layer from "../../soki/intents/discuss.intent.md?raw";

export { soki_character_layer };

// The four session-start questions are the one place Soki offers fixed options: each sets
// the goal, not the content (see planning/interaction_loop.md). Clicking one selects its
// intent layer for the assembled prompt. Order follows the interaction loop.
export interface Available_intent {
  intent_id: string;
  question_label: string;
  intent_layer: string;
}

export const available_intents: Available_intent[] = [
  {
    intent_id: "learn_about",
    question_label: "What do you want to learn about?",
    intent_layer: learn_about_intent_layer,
  },
  {
    intent_id: "interests",
    question_label: "What interests you?",
    intent_layer: interests_intent_layer,
  },
  {
    intent_id: "on_your_mind",
    question_label: "What is currently on your mind?",
    intent_layer: on_your_mind_intent_layer,
  },
  {
    intent_id: "discuss",
    question_label: "What do you want to discuss?",
    intent_layer: discuss_intent_layer,
  },
];

export function find_intent_by_id(intent_id: string): Available_intent | undefined {
  return available_intents.find((intent) => intent.intent_id === intent_id);
}
