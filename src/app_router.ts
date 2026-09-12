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
import { build_app_header } from "./ui/app_header";
import { scroll_viewport_to_top } from "./ui/viewport";

export type Onboarding_step =
  | "language"
  | "appearance"
  | "name"
  | "visual_representation"
  | "welcome"
  | "meet_otis";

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
    apply_current_user_theme();
    apply_current_user_font();
    render_route(route, mount_point, navigate);
  };
  return navigate;
}

function render_route(route: Route, mount_point: HTMLElement, navigate: Navigate): void {
  const wants_wide_layout =
    route.name === "appearance" || (route.name === "onboarding" && route.step === "appearance");
  mount_point.classList.toggle("app-wide", wants_wide_layout);

  // The header belongs to the router, never to a page: every page renders into its own root beneath it.
  const page_root = document.createElement("main");
  page_root.className = "app-page";
  mount_point.replaceChildren(build_app_header(route, navigate), page_root);
  scroll_viewport_to_top();

  switch (route.name) {
    case "technical_config":
      return render_technical_config_page(page_root, navigate);
    case "preload":
      return render_preload_page(page_root);
    case "onboarding":
      return render_onboarding_step(page_root, navigate, route.step);
    case "home":
      return render_home_page(page_root, navigate);
    case "config_hub":
      return render_config_hub_page(page_root, navigate);
    case "users":
      return render_users_page(page_root, navigate);
    case "appearance":
      return render_user_appearance_page(page_root, navigate);
    case "reread_intro":
      return render_reread_intro_page(page_root);
    case "topic_start":
      return render_topic_start_page(page_root, navigate);
    case "conversation":
      return render_conversation_page(page_root, navigate);
  }
}
