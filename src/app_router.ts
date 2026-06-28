import { render_conversation_page } from "./pages/conversation_page";
import { render_config_hub_page } from "./pages/config_hub_page";
import { render_home_page } from "./pages/home_page";
import { render_onboarding_step } from "./pages/onboarding/onboarding";
import { render_preload_page } from "./pages/preload_page";
import { render_reread_intro_page } from "./pages/reread_intro_page";
import { render_technical_config_page } from "./pages/technical_config_page";
import { render_topic_start_page } from "./pages/topic_start_page";
import { render_user_appearance_page } from "./pages/user_appearance_page";
import { render_users_page } from "./pages/users_page";
import { apply_current_user_theme } from "./theme/theme_application";
import { apply_current_user_font } from "./fonts/font_application";

// The whole journey is in-memory: one route is live at a time and navigate swaps the page
// into #app. No URLs, no history stack — Back to Home is the only way out of a Topic (see
// planning/application_flow.md). Pages depend on this module only for the Route and Navigate
// types; they never import one another.

export type Onboarding_step =
  | "language"
  | "appearance"
  | "name"
  | "visual_representation"
  | "welcome"
  | "explain"
  | "meet_otis"
  | "first_situation";

export type Route =
  | { name: "technical_config" }
  | { name: "preload" }
  | { name: "onboarding"; step: Onboarding_step }
  | { name: "home" }
  | { name: "config_hub" }
  | { name: "users" }
  | { name: "appearance" }
  | { name: "reread_intro" }
  | { name: "topic_start" }
  | { name: "conversation" };

export type Navigate = (route: Route) => void;

export function create_navigate(mount_point: HTMLElement): Navigate {
  const navigate: Navigate = (route) => {
    // Re-applied on every navigation so the theme and fonts always match whoever is currently
    // chosen (they can change on the appearance step or when switching users).
    apply_current_user_theme();
    apply_current_user_font();
    render_route(route, mount_point, navigate);
  };
  return navigate;
}

function render_route(route: Route, mount_point: HTMLElement, navigate: Navigate): void {
  // The Appearance settings — in configuration and as the onboarding appearance step — use a wider
  // two-column layout with a side-by-side live preview; every other route keeps the single calm
  // reading column. Toggled on each navigation, so leaving the page restores the narrow column.
  const wants_wide_layout =
    route.name === "appearance" || (route.name === "onboarding" && route.step === "appearance");
  mount_point.classList.toggle("app-wide", wants_wide_layout);

  switch (route.name) {
    case "technical_config":
      return render_technical_config_page(mount_point, navigate);
    case "preload":
      return render_preload_page(mount_point);
    case "onboarding":
      return render_onboarding_step(mount_point, navigate, route.step);
    case "home":
      return render_home_page(mount_point, navigate);
    case "config_hub":
      return render_config_hub_page(mount_point, navigate);
    case "users":
      return render_users_page(mount_point, navigate);
    case "appearance":
      return render_user_appearance_page(mount_point, navigate);
    case "reread_intro":
      return render_reread_intro_page(mount_point, navigate);
    case "topic_start":
      return render_topic_start_page(mount_point, navigate);
    case "conversation":
      return render_conversation_page(mount_point, navigate);
  }
}
