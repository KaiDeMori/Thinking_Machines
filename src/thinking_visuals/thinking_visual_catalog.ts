import { blank_screen_world_id, create_blank_screen } from "./visuals/blank_screen";
import { create_clouds_in_the_sky } from "./visuals/clouds_in_the_sky";
import { create_fractal_clouds } from "./visuals/fractal_clouds";
import { create_fractal_clouds_WebGL } from "./visuals/fractal_clouds_WebGL";
import { create_animated_typography } from "./visuals/animated_typography";
import { create_away } from "./visuals/away";
import { create_soundscape } from "./visuals/soundscape";
import type { Thinking_visual } from "./thinking_visual";

/** The worlds the shelf offers, in shelf order: the blank screen first as the base visual, then the cloud worlds. */
export const thinking_visuals: readonly Thinking_visual[] = [
  {
    world_id: blank_screen_world_id,
    hint_icon: "🌑",
    display_name: "Blank screen",
    create: () => create_blank_screen(),
  },
  {
    world_id: "clouds_in_the_sky",
    hint_icon: "☁️",
    display_name: "Clouds in the sky",
    create: () => create_clouds_in_the_sky(),
  },
  {
    world_id: "fractal_clouds",
    hint_icon: "⛅️",
    display_name: "Fractal clouds",
    create: () => create_fractal_clouds(),
  },
  {
    world_id: "fractal_clouds_WebGL",
    hint_icon: "⛅️",
    display_name: "Fractal clouds (WebGL)",
    create: () => create_fractal_clouds_WebGL(),
  },
];

/** Built worlds kept out of the shelf; the dev gallery still reaches them. Moving an entry into thinking_visuals offers it again. */
export const parked_thinking_visuals: readonly Thinking_visual[] = [
  {
    world_id: "animated_typography",
    hint_icon: "Aa",
    display_name: "Animated typography",
    create: create_animated_typography,
  },
  {
    world_id: "away",
    hint_icon: "☕️",
    display_name: "Away",
    create: create_away,
  },
  {
    world_id: "soundscape",
    hint_icon: "🎧",
    display_name: "Soundscape",
    create: create_soundscape,
  },
];
