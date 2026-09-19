import { render_backup_restore_page } from "./pages/backup_restore_page";
import { render_conversation_page } from "./pages/conversation_page";
import { render_config_hub_page } from "./pages/config_hub_page";
import { render_home_page } from "./pages/home_page";
import { render_onboarding_step } from "./pages/onboarding/onboarding";
import { render_preload_page } from "./pages/preload_page";
import { render_reread_intro_page } from "./pages/reread_intro_page";
import { render_technical_config_page } from "./pages/technical_config_page";
import { render_conversation_start_page } from "./pages/conversation_start_page";
import { render_user_appearance_page } from "./pages/user_appearance_page";
import { render_users_page } from "./pages/users_page";
import { apply_current_user_theme } from "./theme/theme_application";
import { apply_current_user_font } from "./fonts/font_application";
import { apply_current_user_document_language } from "./localisation/document_language";
import { apply_column_width } from "./ui/column_width";
import { mount_route_fixed_actions } from "./ui/fixed_actions";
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
  | { name: "backup_restore" }
  | { name: "conversation_start" }
  | { name: "conversation" };

export type Navigate = (route: Route) => void;

export function create_navigate(mount_point: HTMLElement): Navigate {
  const navigate: Navigate = (route) => {
    apply_current_user_theme();
    apply_current_user_font();
    apply_current_user_document_language();
    render_route(route, mount_point, navigate);
  };
  return navigate;
}

function render_route(route: Route, mount_point: HTMLElement, navigate: Navigate): void {
  const wants_wide_layout =
    route.name === "appearance" || (route.name === "onboarding" && route.step === "appearance");
  mount_point.classList.toggle("app-wide", wants_wide_layout);
  mount_point.classList.toggle("app-home", route.name === "home");
  apply_column_width(route);

  // The route's own fixed actions are mounted before the page renders, so a page can add its forward step on top.
  mount_route_fixed_actions(route, navigate);
  mount_point.replaceChildren();
  scroll_viewport_to_top();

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
      return render_reread_intro_page(mount_point);
    case "backup_restore":
      return render_backup_restore_page(mount_point);
    case "conversation_start":
      return render_conversation_start_page(mount_point, navigate);
    case "conversation":
      return render_conversation_page(mount_point, navigate);
  }
}
