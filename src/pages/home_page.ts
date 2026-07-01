import type { Navigate } from "../app_router";
import { current_UI_strings, type UI_strings } from "../localisation/current_UI_strings";
import { find_intent_by_id } from "../otis/otis_prose_layers";
import { set_active_topic_pointer } from "../storage/session_state_store";
import {
  read_topics_for_user,
  type Stored_topic,
} from "../storage/topic_store";
import { read_current_user } from "../storage/user_store";

// The hub the whole journey joins at: it shows the current user's shelf of previous Topics
// and the way into configuration. A new Topic can be started only from here; clicking a
// shelved Topic continues it (sets the active-Topic pointer). See planning/application_flow.md.
export function render_home_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();
  void render_home(mount_point, navigate);
}

async function render_home(mount_point: HTMLElement, navigate: Navigate): Promise<void> {
  const current_user = read_current_user();
  if (!current_user) {
    navigate({ name: "onboarding", step: "language" });
    return;
  }

  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.home.page_heading;

  const config_button = document.createElement("button");
  config_button.type = "button";
  config_button.textContent = text.home.configuration;
  config_button.addEventListener("click", () => navigate({ name: "config_hub" }));

  const start_new_topic_button = document.createElement("button");
  start_new_topic_button.type = "button";
  start_new_topic_button.textContent = text.home.start_new_topic;
  start_new_topic_button.addEventListener("click", () => navigate({ name: "topic_start" }));

  const shelf_heading = document.createElement("h2");
  shelf_heading.textContent = text.home.previous_topics_heading;

  const shelf_container = document.createElement("div");
  const topics = await read_topics_for_user(current_user.user_id);
  for (const topic of topics) {
    shelf_container.append(build_shelf_entry(topic, text, navigate));
  }

  mount_point.append(page_heading, config_button, start_new_topic_button, shelf_heading, shelf_container);
}

function build_shelf_entry(topic: Stored_topic, text: UI_strings, navigate: Navigate): HTMLButtonElement {
  const entry_button = document.createElement("button");
  entry_button.type = "button";
  entry_button.textContent = text.home.shelf_entry(shelf_title_for(topic, text), new Date(topic.created_at));
  entry_button.addEventListener("click", () => {
    set_active_topic_pointer(topic.topic_id);
    navigate({ name: "conversation" });
  });
  return entry_button;
}

// A Topic gets its title from the user's first words, but one persisted from an abandoned draft
// has none yet — there, the chosen question stands in so the shelf is never blank.
function shelf_title_for(topic: Stored_topic, text: UI_strings): string {
  const title = topic.description.trim();
  if (title) return title;
  const intent = find_intent_by_id(topic.intent_id);
  return intent ? text.topic_start.intent_questions[intent.intent_id] : text.home.untitled_topic;
}
