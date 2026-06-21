import { render_technical_config_page } from "./pages/technical_config_page";

// M0 entry point. The technical-config page is the only screen for now; later milestones
// route between pages from here (see planning/application_pages_and_navigation.md).
const application_root = document.getElementById("app");
if (application_root) {
  render_technical_config_page(application_root);
}
