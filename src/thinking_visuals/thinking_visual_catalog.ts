import { create_clouds_in_the_sky } from "./visuals/clouds_in_the_sky";
import { create_animated_typography } from "./visuals/animated_typography";
import { create_away } from "./visuals/away";
import type { Thinking_visual } from "./thinking_visual";

// The catalog is the single place to add a thinking visual: drop a file in visuals/ and register it
// here. The order is fixed — the buttons always appear in the same place and the same order. The set
// runs from the visual that carries the mind away to the one that keeps it nearest the topic (see
// planning/thinking_time.md).
export const thinking_visuals: readonly Thinking_visual[] = [
  {
    id: "clouds_in_the_sky",
    hint_icon: "☁",
    accessible_name: "Clouds in the sky",
    create: create_clouds_in_the_sky,
  },
  {
    id: "animated_typography",
    hint_icon: "Aa",
    accessible_name: "Animated typography",
    create: create_animated_typography,
  },
  {
    id: "away",
    hint_icon: "☕",
    accessible_name: "Away",
    create: create_away,
  },
];
