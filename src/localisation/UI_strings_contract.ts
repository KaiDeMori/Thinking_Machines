// The single source of truth for every translatable interface string. Each field's doc-comment
// is its context note — where and how the string appears — and is the translator's brief; the
// notes live here only, in English, and are never translated (see planning/internationalisation.md).
// Every locale catalog is declared `satisfies UI_strings`, so a missing key fails the build.
// Strings that take a runtime value are typed functions, so interpolation is checked at the call
// site rather than parsed from placeholders.
export interface UI_strings {
  home: {
    /** Heading on the hub page: the app/persona name. A proper name — usually left as "Otis". */
    page_heading: string;
    /** Button on the hub that opens the configuration area. */
    configuration: string;
    /** Button on the hub that begins a new Topic. */
    start_new_topic: string;
    /** Heading above the shelf of the user's earlier Topics. */
    previous_topics_heading: string;
    /** Fallback shelf title for a Topic that has none yet (started from an abandoned draft). */
    untitled_topic: string;
    /** One shelf row: the Topic's title followed by its locale-formatted creation date. */
    shelf_entry: (title: string, created_at: Date) => string;
  };
  common: {
    /** Button returning to the Home hub, shown on most secondary pages. */
    back_to_home: string;
    /** Button returning to the configuration hub, shown on its sub-pages. */
    back_to_configuration: string;
    /** Button that advances to the next step (onboarding, technical config). */
    continue: string;
  };
  config_hub: {
    /** Heading of the configuration hub. */
    page_heading: string;
    /** Button opening the per-user Users page. */
    users: string;
    /** Button opening the per-user Appearance page. */
    appearance: string;
    /** Button opening the per-install technical configuration (the API key). */
    technical_config: string;
    /** Button reopening the onboarding intro to read it again. */
    reread_intro: string;
  };
  users: {
    /** Heading of the Users page. */
    page_heading: string;
    /** Button starting the create-a-new-user flow. */
    create_new_user: string;
  };
  topic_start: {
    /** Heading of the page where a new Topic's question is chosen. */
    page_heading: string;
    /** The four session-start questions, keyed by intent id; each is a choice button and the shelf's fallback title. */
    intent_questions: { learn_about: string; interests: string; on_your_mind: string; discuss: string };
  };
  create_user: {
    /** Heading of the create-a-new-user page. */
    page_heading: string;
    /** Label for the name text field (the user's freely-chosen name for themselves). */
    username_label: string;
    /** Button that creates the user from the entered name. */
    create: string;
    /** Validation shown when the name field is empty on submit. */
    username_required: string;
  };
  appearance: {
    /** Heading of the per-user Appearance page. */
    page_heading: string;
    /** Sub-heading above the interface-language options. */
    language_heading: string;
    /** Sub-heading above the colour-theme options. */
    theme_heading: string;
    /** Sub-heading above the visual-representation options. */
    visual_representation_heading: string;
    /** Labels for the colour-theme choices, keyed by the stored theme id. */
    theme_options: { light: string; dark: string; pastel: string };
    /** Label for the "no visual representation" choice (the representations' own names are proper nouns, not translated). */
    visual_none_label: string;
    /** Sub-heading above the reading-font (prose) options. */
    reading_font_heading: string;
    /** Sub-heading above the code-font (monospace, for code) option. */
    code_font_heading: string;
    /** Sub-heading above the text-size options. */
    size_heading: string;
    /** Labels for the reading-font categories, keyed by category id. */
    font_category_labels: { serif: string; sans: string; legibility: string };
    /** Label for the per-category "use the browser's default font" choice (named fonts show their own proper names, not translated). */
    browser_default_label: string;
    /** Labels for the text-size steps, keyed by the stored size id. */
    size_step_labels: { small: string; medium: string; large: string; jumbo: string };
  };
  prompt_box: {
    /** Placeholder in the composer, shown only until the Topic's first exchange exists — an invitation for the very first words, not a permanent label. */
    first_words_placeholder: string;
    /** Button that sends the composed prompt to Otis. */
    send: string;
    /** Status shown on send when no API key is stored yet. */
    no_api_key: string;
    /** Status shown on send before a question (intent) has been chosen. */
    choose_question_first: string;
    /** Status shown on send when the composer is empty. */
    type_something_first: string;
  };
  conversation: {
    /** Heading of the conversation view: the persona name. Usually left as "Otis". */
    page_heading: string;
    /** Calm, fuzzy line shown while Otis is thinking (no timer). */
    thinking_state_line: string;
    /** Line shown once the reply is ready behind the "Show me" gate. */
    ready_state_line: string;
    /** Button that reveals the waiting reply. */
    reveal_button: string;
    /** Line shown when a turn's thinking was interrupted and needs a reload. */
    thinking_interrupted: string;
    /** Failure detail when resuming a turn but no API key is stored. */
    no_api_key_detail: string;
    /** Failure detail when a saved Topic's intent is no longer recognised. */
    intent_not_recognised: string;
  };
  technical_config: {
    /** Heading of the per-install API key page; doubles as the field's accessible label. */
    page_heading: string;
    /** Button that tests the entered key against Anthropic (a successful test proceeds at once). */
    test: string;
    /** Outcome shown while the connection test is in flight. */
    testing_connection: string;
    /** Outcome when Anthropic rejects the key as invalid (HTTP 401). */
    invalid_key: string;
    /** Outcome for any other failure; carries the underlying detail. */
    connection_failed: (detail: string) => string;
  };
  preload: {
    /** Line on the brief preload screen shown after the API key while the bundled fonts finish loading, before onboarding begins. */
    message: string;
  };
  onboarding: {
    /** Footer note under the theme and visual-representation choices. */
    changeable_later: string;
    appearance: {
      /** Greeting heading of the appearance step (theme, fonts, size). */
      page_heading: string;
      /** Prompt line under the greeting, above the appearance controls. */
      sub_line: string;
    };
    visual_representation: {
      /** Heading of the visual-representation choice step. */
      page_heading: string;
    };
    welcome: {
      /** Heading of the empty-seat welcome step, which also carries the short what-this-is explanation (shown in onboarding and re-readable from the config hub). */
      page_heading: string;
      /** The welcome paragraphs, in order: the invitation to sit, then what thinking here is like. */
      paragraphs: string[];
      /** Button by which the user "sits down" to begin — deliberately not a generic Continue. */
      take_a_seat: string;
      /** Alt text for the welcome scene image. */
      scene_alt: string;
    };
    meet_otis: {
      /** Heading of the meet-Otis step. */
      page_heading: string;
      /** Otis's authored first words, in paragraphs: a brief honest self-introduction and the one open "who are you?" question. Persisted as Otis's opening turn of the conversation; the model speaks only from the user's first answer onward. */
      otis_opening_paragraphs: string[];
      /** The user's side of the opening — taking the empty seat. Persisted as the first user turn and read by the model; never shown on screen, but written as the user's own words. */
      sit_down_message: string;
      /** Shown while Otis composes its next words in the meet-Otis conversation. */
      waiting_for_otis_line: string;
      /** Button by which the user declines the opening question and closes the meeting. Its label is sent verbatim as the user's closing message, so it must read as the user's own words. */
      rather_not_say_button: string;
    };
    first_situation: {
      /** Heading of the first-situation step. */
      page_heading: string;
    };
  };
}
