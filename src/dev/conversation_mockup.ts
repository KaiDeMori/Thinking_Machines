import "../styles/theme_tokens.css";
import "../styles/app.css";
import "../styles/conversation_page.css";
import configuration_icon from "../../assets/icons/configuration.svg?raw";
import library_icon from "../../assets/icons/library.svg?raw";
import taxonomized_icon from "../../assets/icons/taxonomy_taxonomized.svg?raw";
import unplaced_icon from "../../assets/icons/taxonomy_unplaced.svg?raw";

import { register_bundled_fonts } from "../fonts/bundled_fonts";
import { apply_font } from "../fonts/font_application";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { render_markdown_to_safe_html } from "../markdown/render_markdown";
import { create_conversation_title_and_category } from "../pages/conversation_title_and_category";
import { create_prompt_box } from "../pages/prompt_box";
import { create_turn_prompt } from "../pages/turn_prompt";
import type { Stored_conversation } from "../storage/conversation_store";
import { default_theme_id, theme_ids } from "../theme/theme_catalog";
import { context_window_bar_state_of, create_context_window_bar } from "../ui/context_window_bar";
import { fill_glyph_button, fixed_action_slot } from "../ui/fixed_actions";
import { create_page_selector, type Page_pagemark } from "../ui/page_selector";
import { pagemark_looks } from "../ui/pagemark";
import { build_visual_representation_scene_image } from "../visual_representation/visual_representation_scene_image";

/**
 * The conversation mock-up, a dev page: the Conversation page with every piece in place and nothing
 * behind it. The real modules draw it, with made-up content, so what the three of us look at is the
 * same screen, and a change to a piece shows here as it shows in the app. Clicks go nowhere. Open it
 * on the dev server at `src/dev/conversation_mockup.html`.
 */
register_bundled_fonts();
apply_font();
document.documentElement.dataset.expert = "";
document.documentElement.dataset.theme = default_theme_id;

const text = current_UI_strings();
const controls = document.getElementById("mockup_controls");
const app = document.getElementById("app");
if (!controls || !app) throw new Error("The mock-up page is missing its mount points.");

// The strip: one button per theme, and the wide column as a toggle.
for (const theme_id of theme_ids) {
  const theme_button = document.createElement("button");
  theme_button.type = "button";
  theme_button.textContent = theme_id;
  theme_button.dataset.selected = String(theme_id === default_theme_id);
  theme_button.addEventListener("click", () => {
    document.documentElement.dataset.theme = theme_id;
    for (const other of controls.querySelectorAll<HTMLButtonElement>("[data-theme-button]")) {
      other.dataset.selected = String(other === theme_button);
    }
  });
  theme_button.dataset.themeButton = "";
  controls.append(theme_button);
}
const wide_toggle = document.createElement("button");
wide_toggle.type = "button";
wide_toggle.textContent = "wide column";
wide_toggle.dataset.selected = "false";
wide_toggle.addEventListener("click", () => {
  const wide = document.documentElement.dataset.wideColumn === undefined;
  if (wide) document.documentElement.dataset.wideColumn = "";
  else delete document.documentElement.dataset.wideColumn;
  wide_toggle.dataset.selected = String(wide);
});
controls.append(wide_toggle);

// The corners, as the Conversation page has them, with no actions behind the buttons.
function corner_button(label: string, icon?: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  if (icon === undefined) button.textContent = label;
  else fill_glyph_button(button, icon, label);
  return button;
}
fixed_action_slot("top_left").append(corner_button(text.common.home, library_icon));
const page_count = 123;
const pagemarks = new Map<number, Page_pagemark>([
  [7, { look: pagemark_looks[0]!, label: "the table" }],
  [42, { look: pagemark_looks[2]! }],
]);
const page_selector = create_page_selector({
  title: text.conversation.page_selector_title,
  previous_title: text.conversation.previous_page,
  next_title: text.conversation.next_page,
  on_select: (page) => page_selector.render(page, page_count, pagemarks),
});
page_selector.render(7, page_count, pagemarks);
page_selector.set_visible(true);
fixed_action_slot("top_left").append(page_selector.element);
// The mock conversation has no shelf yet, so the shelve button shows the unplaced book; a click swaps it, so both states can be seen.
const shelve_button = corner_button(text.conversation.taxonomize_conversation, unplaced_icon);
let shelved = false;
shelve_button.addEventListener("click", () => {
  shelved = !shelved;
  fill_glyph_button(shelve_button, shelved ? taxonomized_icon : unplaced_icon, text.conversation.taxonomize_conversation);
});
fixed_action_slot("top_right").append(corner_button(text.home.configuration, configuration_icon));
fixed_action_slot("bottom_left").append(shelve_button, corner_button(text.common.wide_column));

// The page, top to bottom: Otis's presence, the heading, the title and category, the prompt and the reply, the prompt box.
const page_heading = document.createElement("h1");
page_heading.textContent = text.conversation.page_heading;

const turning_to_you_image = build_visual_representation_scene_image("turning_to_you", text.conversation.turning_to_you_alt);
const otis_presence = document.createElement("div");
otis_presence.className = "otis-presence";
if (turning_to_you_image) otis_presence.append(turning_to_you_image);
else otis_presence.hidden = true;

const mock_conversation: Stored_conversation = {
  conversation_id: "mockup",
  intent_id: "learn_about",
  created_at: "2026-10-25T12:00:00.000Z",
  conversation_opening: { role: "user", content: "opening" },
  settings: { model: "claude-opus-5" },
  turns: [],
  title: "Black holes and what falls in",
};
const title_and_category = create_conversation_title_and_category();
void title_and_category.show_title_and_category(mock_conversation);

const conversation_view = document.createElement("div");
conversation_view.className = "conversation-view";
const turn_prompt = create_turn_prompt();
turn_prompt.show_prompt("What actually falls into a black hole, and does anything ever come back out?");
const reply_container = document.createElement("div");
reply_container.className = "otis-reply";
reply_container.innerHTML = render_markdown_to_safe_html(`Before I answer, a question back: when you picture something falling in, where do you imagine it *stops*?

I ask because most pictures of a black hole have a surface, and the event horizon is not one. It is a place in space where the escape speed reaches the speed of light, and nothing marks it. A rock falling through it notices nothing at that moment.

Three things that are true at once:

- From far away, the rock seems to slow down as it nears the horizon, and its light stretches redder until it fades. You never see it cross.
- Riding the rock, you cross in finite time and keep falling. The horizon passes like any other point in space.
- What comes back out is not the rock. Hawking showed the horizon itself radiates, slowly, and the hole shrinks over a time longer than the age of the universe.

So "does anything come back out" has two honest answers, and they depend on who is asking: the one who fell, or the one who watched.

Which of the three surprised you most?`);
conversation_view.append(turn_prompt.element, reply_container);

const prompt_box = create_prompt_box({ get_session: () => null, on_turn_started: () => undefined });

const context_window_bar = create_context_window_bar(text.conversation);
context_window_bar.render(
  context_window_bar_state_of(
    [
      { request_tokens: 9_200, first_round_request_tokens: 9_200, round_count: 1 },
      { request_tokens: 31_000, first_round_request_tokens: 12_400, round_count: 4 },
      { request_tokens: 58_000, first_round_request_tokens: 33_100, round_count: 3 },
      { request_tokens: 94_000, first_round_request_tokens: 60_200, round_count: 5 },
      { request_tokens: 124_000, first_round_request_tokens: 96_500, round_count: 2 },
    ],
    200_000,
  ),
);

app.append(context_window_bar.element, otis_presence, page_heading, title_and_category.element, conversation_view, prompt_box.container);
