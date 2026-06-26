import { create_clouds_in_the_sky } from "./visuals/clouds_in_the_sky";
import type { Thinking_visual } from "./thinking_visual";

// The catalog is the single place to add a thinking visual: drop a file in visuals/ and register it
// here. The order is fixed — the buttons always appear in the same place and the same order.
// Animated typography and away will join as further entries on the same contract (see
// planning/thinking_time.md).
export const thinking_visuals: readonly Thinking_visual[] = [
  {
    id: "clouds_in_the_sky",
    hint_icon: "☁",
    accessible_name: "Clouds in the sky",
    create: create_clouds_in_the_sky,
  },
];
