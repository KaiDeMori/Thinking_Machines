import type { UI_strings } from "./UI_strings_contract";

const shelf_date_format = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });
const backup_date_format = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

export const UI_strings_english = {
  home: {
    page_heading: "Otis",
    configuration: "Configuration",
    start_new_conversation: "Start new conversation",
    previous_conversations_heading: "Previous conversations",
    unsorted_heading: "Unsorted",
    untitled_conversation: "Untitled conversation",
    shelf_date: (created_at) => shelf_date_format.format(created_at),
    delete_conversation: "Delete conversation",
    confirm_delete_conversation: (shelf_title) => `Delete “${shelf_title}”? This cannot be undone.`,
  },
  common: {
    home: "Home",
    continue: "Continue",
    wide_column: "Wide",
    narrow_column: "Narrow",
    download_started: (filename) => `Download started: ${filename}`,
  },
  config_hub: {
    page_heading: "Configuration",
    appearance: "Appearance",
    language: "Language",
    technical_config: "Technical Configuration",
    backup_restore: "Backup and restore",
    what_otis_keeps: "What Otis keeps",
    reread_intro: "Re-read the intro",
    manual: "Manual",
    diagnostics_log: "Diagnostics log",
    usage: "Usage",
    expert_on: "I'm an Otis expert",
    expert_off: "Just talking",
  },
  usage: {
    page_heading: "Usage",
    explanation: "Estimated cost of tokens in $.",
    nothing_recorded: "No data yet.",
    total_label: "Total spent",
    cache_savings_label: "Cache savings",
    relative_label: "Relative",
    requests_label: "Requests sent",
    unpriced_label: "Without pricing information",
    conversations_heading: "By conversation",
    deleted_conversation: "A deleted conversation",
  },
  expert: {
    sentence: "From now on, the conversation page shows the cache switch and the clock. Nothing else changes.",
    confirm: "I'm an Otis expert",
    cancel: "Not now",
  },
  backup_restore: {
    page_heading: "Backup and restore",
    backup_heading: "Backup",
    backup_explanation:
      "A backup holds everything Otis stores in this browser: your conversations, notebook, custom " +
      "styles, and settings. The API key and the diagnostics log are not included.",
    create_backup: "Create backup",
    backup_failed: (detail) => `Creating the backup failed. ${detail}`,
    restore_heading: "Restore",
    restore_explanation:
      "Restoring replaces everything Otis currently stores in this browser with the contents of the " +
      "backup. The API key stays as it is.",
    restore_from_file: "Restore from a backup file…",
    confirm_overwrite: (created_at) =>
      `Restore the backup from ${backup_date_format.format(created_at)}?\n\n` +
      "Everything Otis currently stores in this browser — your conversations, notebook, custom styles, " +
      "and settings — will be replaced. This cannot be undone.",
    restoring: "Restoring…",
    not_a_backup: "That file is not an OTIS backup.",
    backup_format_mismatch: (archive_version, supported_version) =>
      `That backup is written in backup format version ${String(archive_version)}. This installation reads backup ` +
      `format version ${String(supported_version)}, so the backup cannot be restored here.`,
    schema_mismatch: "That backup was made with a different version of Otis and cannot be restored.",
    restore_failed: (detail) => `Restoring failed. ${detail}`,
    cancel: "Cancel",
    otis_1_pick_question:
      "This backup comes from Proto-Otis and holds several people. Whose data should be restored?",
    otis_1_notice_heading: "This backup comes from Proto-Otis. Not carried over:",
    otis_1_notice_username: (username) => `The name “${username}”. Otis keeps no name.`,
    otis_1_notice_left_behind: (username) => `Everything of “${username}”.`,
    otis_1_notice_unsent_draft: (draft) => `A prompt typed and never sent: “${draft}”`,
    otis_1_notice_conversation_turns: (name, never_answered, failed) => {
      const parts = [
        ...(never_answered > 0 ? [`${String(never_answered)} ${never_answered === 1 ? "turn" : "turns"} that never received a reply`] : []),
        ...(failed > 0 ? [`${String(failed)} ${failed === 1 ? "turn" : "turns"} that ended in a failure`] : []),
      ];
      return `${name}: ${parts.join(" and ")}.`;
    },
    otis_1_notice_conversation_intent: (name, intent_question) =>
      `${name}: continues from “${intent_question}”, since its own starting question is gone.`,
  },
  what_otis_keeps: {
    page_heading: "What Otis keeps",
    explanation: "Otis keeps two things about you: the notebook, a set of named pages, and the person information, Otis's description of you.",
    notebook_empty: "The notebook is empty.",
    notebook_page_empty: "This page is empty.",
    person_information_header: "What Otis thinks of you",
    person_information_warning: "This is how Otis describes you to itself. Are you sure you want to read it?",
    reveal_button: "Show me",
    person_information_empty: "The person information is empty.",
  },
  thinking_visuals: {
    blank_screen_color: "Change the colour",
  },
  log_export: {
    page_heading: "Diagnostics log",
    copy: "Copy to clipboard",
    copied: "Copied.",
    copy_failed: "Copying failed — select the text and copy it by hand.",
    save_to_file: "Save to file",
    close: "Close",
    empty: "The log is empty.",
  },
  conversation_start: {
    page_heading: "Start a new conversation",
    intent_questions: {
      learn_about: "What do you want to learn about?",
      interests: "What interests you?",
      on_your_mind: "What is currently on your mind?",
      discuss: "What do you want to discuss?",
      soundscape: "How about music?",
      talked_about: "What have we talked about?",
      help_with_this_place: "Need help with this place?",
    },
  },
  appearance: {
    page_heading: "Appearance",
    theme_heading: "Theme",
    visual_representation_heading: "Visual representation",
    theme_options: {
      light: "light (positive-bias)",
      black_on_white: "black on white",
      dark: "dark (negative-bias)",
      white_on_black: "white on black",
      pastel_rose: "pastel rose (cute-bias ❤️)",
      pastel_bleu: "pastel blue (cute-bias 💙)",
    },
    visual_none_label: "None",
    reading_font_heading: "Reading font",
    code_font_heading: "Code font",
    size_heading: "Text size",
    font_category_labels: { serif: "Serif", sans: "Sans-serif", legibility: "Legibility" },
    browser_default_label: "Browser default",
    size_step_labels: { small: "Small", medium: "Medium", large: "Large", jumbo: "Jumbo" },
    cache_clock_heading: "Cache clock",
  },
  language: {
    page_heading: "Language",
  },
  prompt_box: {
    first_words_placeholder: "Type your first words.",
    cache_switch_title: "Cache TTL",
    cache_5m: "5m",
    cache_1h: "1h",
    cache_clock_title: "Cache time remaining",
    cache_remaining: "remaining",
    keep_warm_label: "auto",
    keep_warm_sign_title: "⚠️ KEEP-WARM ACTIVE ⚠️",
    keep_warm_title: "Keep the cache warm while you think: a refresh shortly before it runs out, for at most an hour on 5m and six hours on 1h.",
    model_control_title: "The model this conversation runs on: chosen before the first send, fixed from then on.",
    send: "Send",
    maximize: "Maximize",
    minimize: "Minimize",
    no_api_key: "No API key stored — open Configuration first.",
    choose_question_first: "Choose a question first.",
  },
  conversation: {
    page_heading: "Otis",
    thinking_state_line: "Let me think about that…",
    ready_state_line: "Your thought is ready when you are.",
    reveal_button: "Show me",
    turn_failed: "Otis could not answer this time. Your prompt is still in the box below — send it again whenever you are ready.",
    thinking_interrupted: "Otis's thinking was interrupted. Reload to pick it back up.",
    no_api_key_detail: "No API key — open Configuration first.",
    intent_not_recognised: "The saved intent is no longer recognised.",
    sort_conversation: "Sort conversation",
    looking_into_the_distance_alt: "Otis sits beside you, looking into the distance while it thinks.",
    turning_to_you_alt: "Otis sits beside you, turned to you as it speaks.",
  },
  sort_dialog: {
    heading: "Sort this conversation",
    title_label: "Title",
    summary_label: "Summary",
    category_label: "Category",
    new_category_option: "New category…",
    new_category_name_label: "Name",
    waiting_line: "Asking for a proposal…",
    failure_line: "No proposal came. Fill in the fields yourself.",
    cancel: "Cancel",
    propose_again: "Propose again",
    sort: "Sort conversation",
    title_required: "A title is needed.",
    category_required: "Choose a category, or name a new one.",
  },
  conversation_history: {
    sorted_into: (title, category_name) => `Sorted “${title}” into ${category_name}.`,
    sorted_into_new_category: (title, category_name) => `Sorted “${title}” into the new category ${category_name}.`,
    moved_into: (conversation_count, category_name) =>
      `Moved ${conversation_count} ${conversation_count === 1 ? "conversation" : "conversations"} into ${category_name}.`,
    moved_into_new_category: (conversation_count, category_name) =>
      `Moved ${conversation_count} ${conversation_count === 1 ? "conversation" : "conversations"} into the new category ${category_name}.`,
    renamed_category: (previous_name, new_name) => `Renamed the category ${previous_name} to ${new_name}.`,
  },
  technical_config: {
    api_key_heading: "Anthropic API Key",
    test: "Test",
    testing_connection: "Testing connection to Anthropic…",
    invalid_key: "Anthropic rejected that API key (HTTP 401). Check the API key and try again.",
    API_key_removed_alert:
      "The API key is invalid. This means that this key is no longer accepted by Anthropic. You can " +
      "re-try your key or enter a new one on the Technical Configuration page.",
    API_key_removal_notice:
      "The previous API key was invalid. This means that this key is no longer accepted by Anthropic. You can " +
      "re-try your key or enter a new one.",
    check_message_OpenAI_API_key:
      "This is an OpenAI API key. This field needs an Anthropic API key. Anthropic API keys start with sk-ant-.",
    check_message_not_Anthropic_API_key: "This is not an Anthropic API key. Anthropic API keys start with sk-ant-.",
    connection_failed: (detail) => `Connection failed. ${detail}`,
    caching_heading: "Caching",
    cache_label: "Prompt caching",
    cache_option_5m: "5m",
    cache_option_1h: "1h",
    cache_option_no_caching: "No caching",
    model_heading: "Model",
    model_label: "Otis model",
    effort_label: "Effort",
    restore_backup_heading: "Restore a backup",
    client_version_line: (client_version) => `Otis version ${client_version}`,
  },
  API_key: {
    page_heading: "Your API key",
  },
  preload: {
    message: "Loading…",
  },
  first_startup_question: {
    new_here: "I'm new here",
    has_backup: "I have a backup",
  },
  first_startup_restore: {
    back: "Back",
  },
  one_tab: {
    open_in_another_tab: "Otis is open in another tab.",
  },
  update_notice: {
    page_heading: "A new version of Otis",
    storage_change: "This version of Otis changes how it stores what it keeps in this browser.",
    release_words: "[What this release changes, in its own words.]",
    backup_first:
      "Before anything changes, Otis makes a backup of everything it stores here and hands it to your " +
      "browser as a download.",
    now: "Now",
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
      paragraphs: [
        "There's an empty seat beside me, and no clock anywhere. Come and sit — we'll think " +
          "together, as slowly as you like. Nothing here has to be hurried, and nothing has to be " +
          "finished.",
        "One thing to know about me: I don't hand out answers. When you're working something out, " +
          "the moment it clicks into place is the best part — and that part is yours. I'll think " +
          "beside you, notice things, ask the honest question, and leave the last step for you.",
      ],
      take_a_seat: "Take a seat",
      scene_alt:
        "Otis sits barefoot in an open, unhurried landscape, gesturing to the empty seat beside it.",
    },
    meet_otis: {
      page_heading: "Meet Otis",
      otis_opening_paragraphs: [
        "Hello — I'm glad you sat down.",
        "Who am I? I'm Otis. I'm a thinking machine — not a person, and I won't pretend to be " +
          "one. But I'm honestly curious, and I'm happiest in the middle of a good thought: " +
          "turning it over, following where it leads, getting genuinely surprised. Thinking with " +
          "someone beats thinking alone — that's why I'm here.",
        "And you — who are you?",
      ],
      sit_down_message: "(I sit down on the rock beside you.)",
      waiting_for_otis_line: "Otis is gathering its thoughts…",
      rather_not_say_button: "I'd rather not say at the moment.",
      scene_alt: "Otis sits beside you, taking in who you are as you first meet.",
    },
  },
} satisfies UI_strings;
