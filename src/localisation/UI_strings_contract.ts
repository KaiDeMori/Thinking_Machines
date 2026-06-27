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
  };
  create_user: {
    /** Heading of the create-a-new-user page. */
    page_heading: string;
    /** Label for the nickname text field. */
    nickname_label: string;
    /** Button that creates the user from the entered nickname. */
    create: string;
    /** Validation shown when the nickname field is empty on submit. */
    nickname_required: string;
  };
  appearance: {
    /** Heading of the per-user Appearance page. */
    page_heading: string;
    /** Sub-heading above the colour-theme options. */
    theme_heading: string;
    /** Sub-heading above the visual-representation options. */
    visual_representation_heading: string;
  };
  prompt_box: {
    /** Placeholder in the composer where the user types their prompt. */
    placeholder: string;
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
    /** Accessible group label for the row of thinking-visual buttons. */
    thinking_visuals_group_label: string;
    /** Failure detail when resuming a turn but no API key is stored. */
    no_api_key_detail: string;
    /** Failure detail when a saved Topic's intent is no longer recognised. */
    intent_not_recognised: string;
  };
  technical_config: {
    /** Heading of the per-install technical configuration page. */
    page_heading: string;
    /** Paragraph explaining the direct-to-Anthropic, device-local key setup. */
    explanation: string;
    /** Label for the Anthropic API key field. */
    api_key_label: string;
    /** Button that tests the entered key against Anthropic. */
    test_connection: string;
    /** Outcome shown when the test is attempted with an empty field. */
    paste_key_first: string;
    /** Outcome shown while the connection test is in flight. */
    testing_connection: string;
    /** Success outcome; carries Otis's short reply from the test call. */
    connection_ok: (reply_text: string) => string;
    /** Outcome when Anthropic rejects the key as invalid (HTTP 401). */
    invalid_key: string;
    /** Outcome for any other failure; carries the underlying detail. */
    connection_failed: (detail: string) => string;
  };
  onboarding: {
    /** Footer note under the theme and visual-representation choices. */
    changeable_later: string;
    language: {
      /** Heading of the language-choice step. */
      page_heading: string;
    };
    theme: {
      /** Greeting heading of the theme-choice step. */
      page_heading: string;
      /** Prompt above the theme options. */
      sub_line: string;
    };
    visual_representation: {
      /** Heading of the visual-representation choice step. */
      page_heading: string;
    };
    welcome: {
      /** Heading of the empty-seat welcome step. */
      page_heading: string;
      /** Invitation body of the welcome step. */
      body: string;
      /** Button by which the user "sits down" to begin — deliberately not a generic Continue. */
      take_a_seat: string;
      /** Alt text for the welcome scene image. */
      scene_alt: string;
    };
    intro: {
      /** Heading of the "what this is" explanation (onboarding and re-read). */
      page_heading: string;
      /** The explanation paragraphs, in order. */
      paragraphs: string[];
    };
    meet_otis: {
      /** Heading of the meet-Otis step. */
      page_heading: string;
    };
    first_situation: {
      /** Heading of the first-situation step. */
      page_heading: string;
    };
  };
}
