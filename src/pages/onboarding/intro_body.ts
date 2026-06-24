// The "explain the idea" content, shown once during onboarding and re-readable later from the
// config hub (see planning/new_user_onboarding.md). Static content is authored in a later
// milestone; for now it is a placeholder shared by both entry points.
export function build_intro_body(): HTMLElement {
  const container = document.createElement("div");

  const heading = document.createElement("h1");
  heading.textContent = "About Soki";

  const body = document.createElement("p");
  body.textContent = "Intro content placeholder.";

  container.append(heading, body);
  return container;
}
