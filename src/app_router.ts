import { render_backup_restore_page } from "./pages/backup_restore_page";
import { render_conversation_page } from "./pages/conversation_page";
import { render_config_hub_page } from "./pages/config_hub_page";
import { render_home_page } from "./pages/home_page";
import { render_onboarding_step } from "./pages/onboarding/onboarding";
import { render_preload_page } from "./pages/preload_page";
import { render_reread_intro_page } from "./pages/reread_intro_page";
import { render_API_key_page } from "./pages/API_key_page";
import { render_first_startup_language_page } from "./pages/first_startup_language_page";
import { render_first_startup_question_page } from "./pages/first_startup_question_page";
import { render_first_startup_restore_page } from "./pages/first_startup_restore_page";
import { render_technical_config_page } from "./pages/technical_config_page";
import { render_conversation_start_page } from "./pages/conversation_start_page";
import { render_appearance_page } from "./pages/appearance_page";
import { render_language_page } from "./pages/language_page";
import { render_what_otis_keeps_page } from "./pages/what_otis_keeps_page";
import { render_usage_page } from "./pages/usage_page";
import { apply_theme } from "./theme/theme_application";
import { apply_font } from "./fonts/font_application";
import { apply_document_language } from "./localisation/document_language";
import { apply_column_width } from "./ui/column_width";
import { apply_expert } from "./ui/expert";
import { mount_route_fixed_actions } from "./ui/fixed_actions";
import { scroll_viewport_to_top } from "./ui/viewport";

export type Onboarding_step =
  | "appearance"
  | "visual_representation"
  | "welcome"
  | "meet_otis";

export type Route =
  | { name: "first_startup_language" }
  | { name: "API_key" }
  | { name: "technical_config" }
  | { name: "preload" }
  | { name: "first_startup_question" }
  | { name: "first_startup_restore" }
  | { name: "onboarding"; step: Onboarding_step }
  | { name: "home" }
  | { name: "config_hub" }
  | { name: "appearance" }
  | { name: "language" }
  | { name: "reread_intro" }
  | { name: "backup_restore" }
  | { name: "what_otis_keeps" }
  | { name: "usage" }
  | { name: "conversation_start" }
  | { name: "conversation"; page?: number };

export type Navigate = (route: Route) => void;

export function create_navigate(mount_point: HTMLElement): Navigate {
  const navigate: Navigate = (route) => {
    apply_theme();
    apply_font();
    apply_document_language();
    apply_expert();
    render_route(route, mount_point, navigate);
  };
  return navigate;
}

function render_route(route: Route, mount_point: HTMLElement, navigate: Navigate): void {
  const wants_wide_layout =
    route.name === "appearance" ||
    route.name === "config_hub" ||
    (route.name === "onboarding" && route.step === "appearance");
  mount_point.classList.toggle("app-wide", wants_wide_layout);
  mount_point.classList.toggle("app-home", route.name === "home");
  apply_column_width(route);

  // The route's own fixed actions are mounted before the page renders, so a page can add its forward step on top.
  mount_route_fixed_actions(route, navigate);
  mount_point.replaceChildren();
  scroll_viewport_to_top();

  switch (route.name) {
    case "first_startup_language":
      return render_first_startup_language_page(mount_point, navigate);
    case "API_key":
      return render_API_key_page(mount_point, navigate);
    case "technical_config":
      return render_technical_config_page(mount_point, navigate);
    case "preload":
      return render_preload_page(mount_point);
    case "first_startup_question":
      return render_first_startup_question_page(mount_point, navigate);
    case "first_startup_restore":
      return render_first_startup_restore_page(mount_point, navigate);
    case "onboarding":
      return render_onboarding_step(mount_point, navigate, route.step);
    case "home":
      return render_home_page(mount_point, navigate);
    case "config_hub":
      return render_config_hub_page(mount_point, navigate);
    case "appearance":
      return render_appearance_page(mount_point);
    case "language":
      return render_language_page(mount_point, navigate);
    case "reread_intro":
      return render_reread_intro_page(mount_point);
    case "backup_restore":
      return render_backup_restore_page(mount_point);
    case "what_otis_keeps":
      return render_what_otis_keeps_page(mount_point);
    case "usage":
      return render_usage_page(mount_point);
    case "conversation_start":
      return render_conversation_start_page(mount_point, navigate);
    case "conversation":
      return render_conversation_page(mount_point, navigate, route.page);
  }
}
