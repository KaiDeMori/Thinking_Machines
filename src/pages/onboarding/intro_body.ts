// The "explain the idea" content, shown once during onboarding and re-readable later from the
// config hub (see planning/new_user_onboarding.md). Plain enough for a child and an adult
// alike — it sets what the app is *for* before anyone meets Soki. Authored copy, refined by
// hand; it lives here with the interface strings (translation is a later milestone).
export function build_intro_body(): HTMLElement {
  const container = document.createElement("div");

  const heading = document.createElement("h1");
  heading.textContent = "What this is";

  container.append(heading);
  for (const paragraph_text of intro_paragraphs) {
    const paragraph = document.createElement("p");
    paragraph.textContent = paragraph_text;
    container.append(paragraph);
  }
  return container;
}

const intro_paragraphs = [
  "This is a quiet place to think — and you won't be doing it alone. Soki sits beside you " +
    "while you work something out: a question, an idea, something you're trying to learn, or " +
    "just a thing you'd like to turn over in your head.",
  "Soki is a thinking machine, and it'll tell you so plainly. What it's here for is your " +
    "thinking, not its own — so it won't simply hand you answers. When you're working toward " +
    "something, the moment it clicks into place is the best part, and that part is yours. Soki " +
    "will think out loud beside you, notice things, ask the honest question, and leave the last " +
    "step for you to take.",
  "That doesn't mean it'll leave you stranded. If you're truly stuck and worn down, holding " +
    "back stops being kind — and Soki will help for real, all the way to the answer if that's " +
    "what you need. Being stuck and frustrated was never the point.",
  "There's no clock here, and no score. Take all the time you want. Share as much or as little " +
    "as you like. Stop whenever you please — nothing has to be finished.",
  "And on the days you just want a quick answer with no thinking attached, that's completely " +
    "fair — Soki will gently say a plain chatbot will serve you better, and mean it kindly. The " +
    "rest of the time, it's here to think alongside you.",
];
