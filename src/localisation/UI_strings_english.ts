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
  },
  create_user: {
    page_heading: "Create a new user",
    nickname_label: "Nickname",
    create: "Create",
    nickname_required: "Enter a nickname first.",
  },
  appearance: {
    page_heading: "Appearance",
    theme_heading: "Theme",
    visual_representation_heading: "Visual representation",
  },
  prompt_box: {
    placeholder: "Type your first words.",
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
    thinking_visuals_group_label: "Thinking visuals",
    no_api_key_detail: "No API key — open Configuration first.",
    intent_not_recognised: "The saved intent is no longer recognised.",
  },
  technical_config: {
    page_heading: "Technical configuration",
    explanation:
      "Otis talks directly to Anthropic from your browser. Paste your Anthropic API key " +
      "and test the connection. The key is stored only on this device.",
    api_key_label: "Anthropic API key",
    test_connection: "Test connection",
    paste_key_first: "Paste an API key first.",
    testing_connection: "Testing connection to Anthropic…",
    connection_ok: (reply_text) => `Connection OK — key saved on this device. Otis replied: ${reply_text}`,
    invalid_key: "Anthropic rejected that key (HTTP 401). Check the key and try again.",
    connection_failed: (detail) => `Connection failed. ${detail}`,
  },
  onboarding: {
    changeable_later: "This can still be changed later.",
    language: {
      page_heading: "Language",
    },
    theme: {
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
    },
    first_situation: {
      page_heading: "Your situation",
    },
  },
} satisfies UI_strings;
