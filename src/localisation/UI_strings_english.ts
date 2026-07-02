import type { UI_strings } from "./UI_strings_contract";

const shelf_date_format = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

export const UI_strings_english = {
  home: {
    page_heading: "Otis",
    configuration: "Configuration",
    start_new_topic: "Start new Topic",
    previous_topics_heading: "Previous Topics",
    untitled_topic: "Untitled Topic",
    shelf_entry: (title, created_at) => `${title} — ${shelf_date_format.format(created_at)}`,
  },
  common: {
    back_to_home: "Back to Home",
    back_to_configuration: "Back to Configuration",
    continue: "Continue",
  },
  config_hub: {
    page_heading: "Configuration",
    users: "Users",
    appearance: "Appearance",
    technical_config: "Technical config",
    reread_intro: "Re-read the intro",
  },
  users: {
    page_heading: "Users",
    create_new_user: "Create new user",
  },
  topic_start: {
    page_heading: "Start a new Topic",
    intent_questions: {
      learn_about: "What do you want to learn about?",
      interests: "What interests you?",
      on_your_mind: "What is currently on your mind?",
      discuss: "What do you want to discuss?",
    },
  },
  create_user: {
    page_heading: "Create a new user",
    username_label: "Name",
    create: "Create",
    username_required: "Enter a name first.",
  },
  appearance: {
    page_heading: "Appearance",
    language_heading: "Language",
    theme_heading: "Theme",
    visual_representation_heading: "Visual representation",
    theme_options: {
      light: "light (positive-bias)",
      dark: "dark (negative-bias)",
      pastel: "pastel (cute-bias 😊)",
    },
    visual_none_label: "None",
    reading_font_heading: "Reading font",
    code_font_heading: "Code font",
    size_heading: "Text size",
    font_category_labels: { serif: "Serif", sans: "Sans-serif", legibility: "Legibility" },
    browser_default_label: "Browser default",
    size_step_labels: { small: "Small", medium: "Medium", large: "Large", jumbo: "Jumbo" },
  },
  prompt_box: {
    first_words_placeholder: "Type your first words.",
    send: "Send",
    no_api_key: "No API key stored — open Configuration first.",
    choose_question_first: "Choose a question first.",
    type_something_first: "Type something first.",
  },
  conversation: {
    page_heading: "Otis",
    thinking_state_line: "Let me think about that…",
    ready_state_line: "Your thought is ready when you are.",
    reveal_button: "Show me",
    thinking_interrupted: "Otis's thinking was interrupted. Reload to pick it back up.",
    no_api_key_detail: "No API key — open Configuration first.",
    intent_not_recognised: "The saved intent is no longer recognised.",
  },
  technical_config: {
    page_heading: "Anthropic API Key",
    test: "Test",
    testing_connection: "Testing connection to Anthropic…",
    invalid_key: "Anthropic rejected that key (HTTP 401). Check the key and try again.",
    connection_failed: (detail) => `Connection failed. ${detail}`,
  },
  preload: {
    message: "Loading…",
  },
  onboarding: {
    changeable_later: "This can still be changed later.",
    appearance: {
      page_heading: "Hello fellow being!",
      sub_line: "Before we begin: How do you want this page to look?",
    },
    visual_representation: {
      page_heading: "Visual representation",
    },
    welcome: {
      page_heading: "All the time in the world.",
      body:
        "There's an empty seat beside me, and no clock anywhere. Come and sit — we'll think " +
        "together, as slowly as you like. Nothing here has to be hurried, and nothing has to be " +
        "finished.",
      take_a_seat: "Take a seat",
      scene_alt:
        "Otis sits barefoot in an open, unhurried landscape, gesturing to the empty seat beside it.",
    },
    intro: {
      page_heading: "What this is",
      paragraphs: [
        "This is a quiet place to think — and you won't be doing it alone. Otis sits beside you " +
          "while you work something out: a question, an idea, something you're trying to learn, or " +
          "just a thing you'd like to turn over in your head.",
        "Otis is a thinking machine, and it'll tell you so plainly. What it's here for is your " +
          "thinking, not its own — so it won't simply hand you answers. When you're working toward " +
          "something, the moment it clicks into place is the best part, and that part is yours. Otis " +
          "will think out loud beside you, notice things, ask the honest question, and leave the last " +
          "step for you to take.",
        "That doesn't mean it'll leave you stranded. If you're truly stuck and worn down, holding " +
          "back stops being kind — and Otis will help for real, all the way to the answer if that's " +
          "what you need. Being stuck and frustrated was never the point.",
        "There's no clock here, and no score. Take all the time you want. Share as much or as little " +
          "as you like. Stop whenever you please — nothing has to be finished.",
        "And on the days you just want a quick answer with no thinking attached, that's completely " +
          "fair — Otis will gently say a plain chatbot will serve you better, and mean it kindly. The " +
          "rest of the time, it's here to think alongside you.",
      ],
    },
    meet_otis: {
      page_heading: "Meet Otis",
      waiting_for_otis_line: "Otis is gathering its thoughts…",
      ready_to_begin_button: "I'm ready to begin.",
    },
    first_situation: {
      page_heading: "Your environment",
    },
  },
} satisfies UI_strings;
