import type { Pagemark_colour_id, Pagemark_glyph_id } from "../storage/pagemark_store";

export interface UI_strings {
  home: {
    page_heading: string;
    configuration: string;
    start_new_conversation: string;
    previous_conversations_heading: string;
    unshelved_heading: string;
    sorted_by: string;
    sort_key_title: string;
    sort_key_last_turn: string;
    sort_key_start: string;
    sort_direction_title: string;
    sort_newest_first: string;
    sort_oldest_first: string;
    fold_all: string;
    unfold_all: string;
    untitled_conversation: string;
    shelf_date: (created_at: Date) => string;
    delete_conversation: string;
    confirm_delete_conversation: (shelf_title: string) => string;
  };
  common: {
    home: string;
    continue: string;
    wide_column: string;
    narrow_column: string;
    download_started: (filename: string) => string;
  };
  config_hub: {
    page_heading: string;
    appearance: string;
    language: string;
    technical_config: string;
    backup_restore: string;
    what_otis_keeps: string;
    reread_intro: string;
    manual: string;
    pagemark_tab: string;
    diagnostics_log: string;
    usage: string;
    expert_on: string;
    expert_off: string;
    group_interface: string;
    group_your_data: string;
    group_help: string;
    group_under_the_hood: string;
  };
  expert: {
    sentence: string;
    confirm: string;
    cancel: string;
  };
  usage: {
    page_heading: string;
    explanation: string;
    nothing_recorded: string;
    total_label: string;
    cache_savings_label: string;
    relative_label: string;
    requests_label: string;
    unpriced_label: string;
    conversations_heading: string;
    deleted_conversation: string;
  };
  backup_restore: {
    page_heading: string;
    backup_heading: string;
    backup_explanation: string;
    create_backup: string;
    backup_failed: (detail: string) => string;
    restore_heading: string;
    restore_explanation: string;
    restore_from_file: string;
    confirm_overwrite: (created_at: Date) => string;
    restoring: string;
    not_a_backup: string;
    backup_format_mismatch: (archive_version: number, supported_version: number) => string;
    schema_mismatch: string;
    restore_failed: (detail: string) => string;
    cancel: string;
  };
  what_otis_keeps: {
    page_heading: string;
    explanation: string;
    notebook_empty: string;
    notebook_page_empty: string;
    person_information_header: string;
    person_information_warning: string;
    reveal_button: string;
    person_information_empty: string;
  };
  thinking_visuals: {
    blank_screen_color: string;
  };
  log_export: {
    page_heading: string;
    copy: string;
    copied: string;
    copy_failed: string;
    save_to_file: string;
    close: string;
    empty: string;
  };
  conversation_start: {
    page_heading: string;
    intent_questions: {
      learn_about: string;
      interests: string;
      on_your_mind: string;
      discuss: string;
      soundscape: string;
      talked_about: string;
      help_with_this_place: string;
    };
  };
  appearance: {
    page_heading: string;
    theme_heading: string;
    visual_representation_heading: string;
    theme_options: {
      light: string;
      black_on_white: string;
      dark: string;
      white_on_black: string;
      pastel_rose: string;
      pastel_bleu: string;
      high_contrast: string;
    };
    visual_none_label: string;
    reading_font_heading: string;
    code_font_heading: string;
    size_heading: string;
    font_category_labels: { serif: string; sans: string; legibility: string };
    browser_default_label: string;
    size_step_labels: { small: string; medium: string; large: string; jumbo: string };
    cache_clock_heading: string;
    voice_heading: string;
    voice_sample_button: string;
    voice_sample_sentence: string;
    voice_tone_prompt_heading: string;
    voice_tone_prompt_reset: string;
  };
  language: {
    page_heading: string;
  };
  prompt_box: {
    first_words_placeholder: string;
    cache_switch_title: string;
    cache_5m: string;
    cache_1h: string;
    cache_clock_title: string;
    cache_remaining: string;
    keep_warm_label: string;
    keep_warm_title: string;
    keep_warm_sign_title: string;
    model_control_title: string;
    send: string;
    maximize: string;
    minimize: string;
    no_api_key: string;
    choose_question_first: string;
  };
  conversation: {
    page_heading: string;
    thinking_state_line: string;
    ready_state_line: string;
    reveal_button: string;
    turn_failed: string;
    thinking_interrupted: string;
    no_api_key_detail: string;
    intent_not_recognised: string;
    taxonomize_conversation: string;
    page_selector_title: string;
    context_window_bar_page: (page: number) => string;
    context_window_bar_messages: string;
    context_window_bar_tools: string;
    context_window_bar_rounds: string;
    context_window_bar_window: string;
    context_window_bar_used: string;
    context_window_bar_left: string;
    previous_page: string;
    next_page: string;
    looking_into_the_distance_alt: string;
    turning_to_you_alt: string;
  };
  taxonomize_dialog: {
    heading: string;
    title_label: string;
    summary_label: string;
    category_label: string;
    new_category_option: string;
    new_category_name_label: string;
    waiting_line: string;
    failure_line: string;
    cancel: string;
    propose_again: string;
    taxonomize: string;
    title_required: string;
    category_required: string;
  };
  conversation_history: {
    taxonomized_into: (title: string, category_name: string) => string;
    taxonomized_into_new_category: (title: string, category_name: string) => string;
    moved_into: (conversation_count: number, category_name: string) => string;
    moved_into_new_category: (conversation_count: number, category_name: string) => string;
    renamed_category: (previous_name: string, new_name: string) => string;
  };
  technical_config: {
    api_key_heading: string;
    test: string;
    testing_connection: string;
    invalid_key: string;
    API_key_refused: string;
    API_key_refused_alert: string;
    API_key_removed_alert: string;
    API_key_removal_notice: string;
    check_message_OpenAI_API_key: string;
    check_message_not_Anthropic_API_key: string;
    OpenAI_API_key_heading: string;
    OpenAI_testing_connection: string;
    OpenAI_invalid_key: string;
    OpenAI_API_key_stored: string;
    OpenAI_API_key_removed: string;
    check_message_Anthropic_API_key: string;
    check_message_not_OpenAI_API_key: string;
    connection_failed: (detail: string) => string;
    models_missing_alert: (missing_model_ids: string) => string;
    models_missing_detail: (missing_model_ids: string) => string;
    caching_heading: string;
    cache_label: string;
    cache_option_5m: string;
    cache_option_1h: string;
    cache_option_no_caching: string;
    model_heading: string;
    model_label: string;
    effort_label: string;
    restore_backup_heading: string;
    client_version_line: (client_version: string) => string;
  };
  API_key: {
    page_heading: string;
  };
  preload: {
    message: string;
  };
  first_startup_question: {
    new_here: string;
    has_backup: string;
  };
  first_startup_restore: {
    back: string;
  };
  one_tab: {
    open_in_another_tab: string;
  };
  read_aloud: {
    button: string;
    generating: string;
    failed: string;
  };
  pagemark_dialog: {
    heading: string;
    look_title: (glyph: Pagemark_glyph_id, colour: Pagemark_colour_id) => string;
    label_placeholder: string;
  };
  pagemark_tab: {
    heading: string;
    nothing_yet: string;
    open_in_otis: string;
    open_from_otis: string;
    page: (page: number) => string;
  };
  update_notice: {
    page_heading: string;
    storage_change: string;
    // The release's own words, written anew for each release.
    release_words: string;
    backup_first: string;
    now: string;
    release_dialog_close: string;
  };
  onboarding: {
    changeable_later: string;
    appearance: {
      page_heading: string;
      sub_line: string;
    };
    visual_representation: {
      page_heading: string;
    };
    welcome: {
      page_heading: string;
      paragraphs: string[];
      take_a_seat: string;
      scene_alt: string;
    };
    meet_otis: {
      page_heading: string;
      otis_opening_paragraphs: string[];
      sit_down_message: string;
      waiting_for_otis_line: string;
      rather_not_say_button: string;
      scene_alt: string;
    };
  };
}
