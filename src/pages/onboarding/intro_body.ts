import { current_UI_strings } from "../../localisation/current_UI_strings";

// The "explain the idea" content, shown once during onboarding and re-readable later from the
// config hub (see planning/new_user_onboarding.md). Plain enough for a child and an adult
// alike — it sets what the app is *for* before anyone meets Otis. Authored copy, refined by
// hand; it lives in the localisation catalogs with the rest of the interface strings.
export function build_intro_body(): HTMLElement {
  const text = current_UI_strings();
  const container = document.createElement("div");

  const heading = document.createElement("h1");
  heading.textContent = text.onboarding.intro.page_heading;

  container.append(heading);
  for (const paragraph_text of text.onboarding.intro.paragraphs) {
    const paragraph = document.createElement("p");
    paragraph.textContent = paragraph_text;
    container.append(paragraph);
  }
  return container;
}
