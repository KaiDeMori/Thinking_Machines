import type { UI_strings } from "./UI_strings_contract";

const shelf_date_format = new Intl.DateTimeFormat("de", { dateStyle: "medium", timeStyle: "short" });
const backup_date_format = new Intl.DateTimeFormat("de", { dateStyle: "medium", timeStyle: "short" });

export const UI_strings_deutsch = {
  home: {
    page_heading: "Otis",
    configuration: "Konfiguration",
    start_new_conversation: "Neue Konversation beginnen",
    previous_conversations_heading: "Bibliothek",
    unshelved_heading: "Noch kein Regal",
    sorted_by: "Sortiert nach",
    sort_key_title: "Sortierschlüssel",
    sort_key_last_turn: "letzter Nachricht",
    sort_key_start: "Beginn",
    sort_direction_title: "Sortierrichtung",
    sort_newest_first: "neueste zuerst",
    sort_oldest_first: "älteste zuerst",
    fold_all: "Alle einklappen",
    unfold_all: "Alle ausklappen",
    untitled_conversation: "Unbenannte Konversation",
    shelf_date: (created_at) => shelf_date_format.format(created_at),
    delete_conversation: "Konversation löschen",
    confirm_delete_conversation: (shelf_title) => `„${shelf_title}“ löschen? Das lässt sich nicht rückgängig machen.`,
  },
  common: {
    home: "Bibliothek",
    continue: "Weiter",
    wide_column: "Breit",
    narrow_column: "Schmal",
    download_started: (filename) => `Download gestartet: ${filename}`,
  },
  config_hub: {
    page_heading: "Konfiguration",
    appearance: "Darstellung",
    language: "Sprache",
    technical_config: "Technische Konfiguration",
    backup_restore: "Backup und Wiederherstellung",
    what_otis_keeps: "Was Otis aufbewahrt",
    reread_intro: "Einführung erneut lesen",
    manual: "Handbuch",
    pagemark_tab: "Pagemarks",
    diagnostics_log: "Diagnose-Log",
    usage: "Usage",
    expert_on: "I'm an Otis expert",
    expert_off: "Just talking",
    group_interface: "Oberfläche",
    group_your_data: "Deine Daten",
    group_help: "Hilfe",
    group_under_the_hood: "Unter der Haube",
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
    sentence: "Happy tuning! 🤗",
    confirm: "I'm an Otis expert",
    cancel: "Not now",
  },
  backup_restore: {
    page_heading: "Backup und Wiederherstellung",
    backup_heading: "Backup",
    backup_explanation:
      "Ein Backup enthält alles, was Otis in diesem Browser speichert: deine Konversationen, dein " +
      "Notizbuch, deine eigenen Stile und deine Einstellungen. Der API-Key und das Diagnose-Log " +
      "sind nicht enthalten.",
    create_backup: "Backup erstellen",
    backup_failed: (detail) => `Das Backup konnte nicht erstellt werden. ${detail}`,
    restore_heading: "Wiederherstellung",
    restore_explanation:
      "Die Wiederherstellung ersetzt alles, was Otis derzeit in diesem Browser speichert, durch den " +
      "Inhalt des Backups. Der API-Key bleibt unverändert.",
    restore_from_file: "Aus einer Backup-Datei wiederherstellen…",
    confirm_overwrite: (created_at) =>
      `Das Backup vom ${backup_date_format.format(created_at)} wiederherstellen?\n\n` +
      "Alles, was Otis derzeit in diesem Browser speichert — deine Konversationen, dein Notizbuch, " +
      "deine eigenen Stile und deine Einstellungen — wird ersetzt. Das lässt sich nicht rückgängig " +
      "machen.",
    restoring: "Wird wiederhergestellt…",
    not_a_backup: "Diese Datei ist kein OTIS-Backup.",
    backup_format_mismatch: (archive_version, supported_version) =>
      `Diese Backup-Datei wurde im Format ${String(archive_version)} erstellt. Diese Installation erwartet ` +
      `Format ${String(supported_version)}, daher kann das Backup nicht wiederhergestellt werden.`,
    schema_mismatch:
      "Dieses Backup stammt aus einer anderen Version von Otis und kann daher nicht wiederhergestellt werden.",
    restore_failed: (detail) => `Die Wiederherstellung ist fehlgeschlagen. ${detail}`,
    cancel: "Abbrechen",
  },
  what_otis_keeps: {
    page_heading: "Was Otis aufbewahrt",
    explanation: "Otis bewahrt zwei Dinge über dich auf: das Notizbuch, eine Sammlung benannter Seiten, und die Personeninformation, seine Beschreibung von dir.",
    notebook_empty: "Das Notizbuch ist leer.",
    notebook_page_empty: "Diese Seite ist leer.",
    person_information_header: "Was Otis von dir hält",
    person_information_warning: "So beschreibt Otis dich für sich selbst. Bist du sicher, dass du es lesen möchtest?",
    reveal_button: "Beschreibung zeigen",
    person_information_empty: "Die Personeninformation ist leer.",
  },
  thinking_visuals: {
    blank_screen_color: "Farbe ändern",
  },
  log_export: {
    page_heading: "Diagnose-Log",
    copy: "In die Zwischenablage kopieren",
    copied: "Kopiert.",
    copy_failed: "Kopieren fehlgeschlagen — markiere den Text und kopiere ihn von Hand.",
    save_to_file: "Als Datei speichern",
    close: "Schließen",
    empty: "Das Log ist leer.",
  },
  conversation_start: {
    page_heading: "Neue Konversation beginnen",
    intent_questions: {
      learn_about: "Worüber möchtest du etwas lernen?",
      interests: "Was interessiert dich?",
      on_your_mind: "Was geht dir gerade durch den Kopf?",
      discuss: "Worüber möchtest du dich unterhalten?",
      soundscape: "Wie wär's mit Musik?",
      talked_about: "Worüber haben wir schon gesprochen?",
      help_with_this_place: "Brauchst du Hilfe mit diesem Ort?",
    },
  },
  appearance: {
    page_heading: "Darstellung",
    theme_heading: "Farbschema",
    visual_representation_heading: "Visuelle Darstellung",
    theme_options: {
      light: "hell (positiv-bias)",
      black_on_white: "schwarz auf weiß",
      dark: "dunkel (negativ-bias)",
      white_on_black: "weiß auf schwarz",
      pastel_rose: "pastell rosa (niedlich-bias ❤️)",
      pastel_bleu: "pastell blau (niedlich-bias 💙)",
      high_contrast: "hoher Kontrast",
    },
    visual_none_label: "Keine",
    reading_font_heading: "Leseschrift",
    code_font_heading: "Code-Schrift",
    size_heading: "Schriftgröße",
    font_category_labels: { serif: "Serif", sans: "Sans-serif", legibility: "Lesbarkeit" },
    browser_default_label: "Browser-Standard",
    size_step_labels: { small: "Klein", medium: "Mittel", large: "Groß", jumbo: "Riesig" },
    cache_clock_heading: "Cache-Uhr",
    voice_heading: "Stimme",
    voice_sample_button: "Hörprobe abspielen",
    voice_sample_sentence: "Hallo, ich bin Otis. So klingt diese Stimme, wenn ich dir etwas vorlese.",
    voice_tone_prompt_heading: "Anweisung an die Stimme",
    voice_tone_prompt_reset: "Zurücksetzen",
  },
  language: {
    page_heading: "Sprache",
  },
  prompt_box: {
    first_words_placeholder: "Schreibe deine ersten Worte.",
    cache_switch_title: "Cache-TTL",
    cache_5m: "5m",
    cache_1h: "1h",
    cache_clock_title: "Verbleibende Cache-Zeit",
    cache_remaining: "verbleibend",
    keep_warm_label: "keep-warm",
    keep_warm_sign_title: "⚠️ KEEP-WARM ACTIVE ⚠️",
    keep_warm_title: "keeps the cache warm",
    model_control_title: "Claude model name.",
    send: "Senden",
    maximize: "Vergrößern",
    minimize: "Verkleinern",
    no_api_key: "Kein API-Key gespeichert — öffne zuerst die Konfiguration.",
    choose_question_first: "Wähle zuerst eine Frage.",
  },
  conversation: {
    page_heading: "Otis",
    thinking_state_line: "Lass mich darüber nachdenken…",
    ready_state_line: "Dein Gedanke ist bereit, wenn du es bist.",
    reveal_button: "Antwort zeigen",
    turn_failed: "Otis konnte dieses Mal nicht antworten. Dein Prompt steht weiterhin im Feld unten — sende ihn erneut, wenn du bereit bist.",
    thinking_interrupted: "Das Nachdenken von Otis wurde unterbrochen. Lade neu, um es wieder aufzunehmen.",
    no_api_key_detail: "Kein API-Key — öffne zuerst die Konfiguration.",
    intent_not_recognised: "Die gespeicherte Intention wird nicht mehr erkannt.",
    taxonomize_conversation: "Einsortieren",
    page_selector_title: "Seite",
    context_window_bar_page: (page) => `Seite ${page}`,
    context_window_bar_messages: "Nachrichten",
    context_window_bar_tools: "Tools",
    context_window_bar_rounds: "Anfragen",
    context_window_bar_window: "Fenster",
    context_window_bar_used: "belegt",
    context_window_bar_left: "übrig",
    previous_page: "Vorherige Seite",
    next_page: "Nächste Seite",
    looking_into_the_distance_alt: "Otis sitzt neben dir und blickt beim Nachdenken in die Ferne.",
    turning_to_you_alt: "Otis sitzt neben dir und wendet sich dir beim Sprechen zu.",
  },
  taxonomize_dialog: {
    heading: "Diese Konversation einsortieren",
    title_label: "Titel",
    summary_label: "Zusammenfassung",
    category_label: "Regal",
    new_category_option: "Neues Regal…",
    new_category_name_label: "Name",
    waiting_line: "Vorschlag wird eingeholt…",
    failure_line: "Es kam kein Vorschlag. Fülle die Felder selbst aus.",
    cancel: "Abbrechen",
    propose_again: "Erneut vorschlagen",
    taxonomize: "Einsortieren",
    title_required: "Ein Titel wird benötigt.",
    category_required: "Wähle ein Regal oder benenne ein neues.",
  },
  conversation_history: {
    taxonomized_into: (title, category_name) => `„${title}“ ins Regal ${category_name} einsortiert.`,
    taxonomized_into_new_category: (title, category_name) => `„${title}“ ins neue Regal ${category_name} einsortiert.`,
    moved_into: (conversation_count, category_name) =>
      `${conversation_count} ${conversation_count === 1 ? "Konversation" : "Konversationen"} ins Regal ${category_name} verschoben.`,
    moved_into_new_category: (conversation_count, category_name) =>
      `${conversation_count} ${conversation_count === 1 ? "Konversation" : "Konversationen"} ins neue Regal ${category_name} verschoben.`,
    renamed_category: (previous_name, new_name) => `Regal ${previous_name} in ${new_name} umbenannt.`,
  },
  technical_config: {
    api_key_heading: "Anthropic-API-Key",
    test: "Testen",
    testing_connection: "Verbindung zu Anthropic wird getestet…",
    invalid_key: "Anthropic hat diesen API-Key abgelehnt (HTTP 401). Prüfe den API-Key und versuche es erneut.",
    API_key_refused:
      "Anthropic hat die Anfrage mit diesem API-Key abgelehnt. Prüfe in deinem Anthropic-Konto, ob der API-Key noch gültig ist.",
    API_key_refused_alert:
      "Anthropic hat eine Anfrage mit dem gespeicherten API-Key abgelehnt. Auf der Seite Technische Konfiguration " +
      "kannst du den API-Key testen oder einen neuen eingeben.",
    API_key_removed_alert:
      "Der API-Key ist ungültig. Das bedeutet, dass Anthropic diesen API-Key nicht mehr akzeptiert. Du " +
      "kannst es auf der Seite Technische Konfiguration erneut mit deinem API-Key versuchen oder einen " +
      "neuen eingeben.",
    API_key_removal_notice:
      "Der vorherige API-Key war ungültig. Das bedeutet, dass Anthropic diesen API-Key nicht mehr akzeptiert. Du " +
      "kannst es erneut mit deinem API-Key versuchen oder einen neuen eingeben.",
    check_message_OpenAI_API_key:
      "Das ist ein OpenAI-API-Key. Dieses Feld braucht einen Anthropic-API-Key. Anthropic-API-Keys beginnen mit sk-ant-.",
    check_message_not_Anthropic_API_key: "Das ist kein Anthropic-API-Key. Anthropic-API-Keys beginnen mit sk-ant-.",
    OpenAI_API_key_heading: "OpenAI-API-Key",
    OpenAI_testing_connection: "Verbindung zu OpenAI wird getestet…",
    OpenAI_invalid_key: "OpenAI hat diesen API-Key abgelehnt (HTTP 401). Prüfe den API-Key und versuche es erneut.",
    OpenAI_API_key_stored: "OpenAI hat den API-Key akzeptiert. Er ist gespeichert.",
    OpenAI_API_key_removed: "Der OpenAI-API-Key ist entfernt.",
    check_message_Anthropic_API_key:
      "Das ist ein Anthropic-API-Key. Dieses Feld braucht einen OpenAI-API-Key. OpenAI-API-Keys beginnen mit sk-.",
    check_message_not_OpenAI_API_key: "Das ist kein OpenAI-API-Key. OpenAI-API-Keys beginnen mit sk-.",
    connection_failed: (detail) => `Verbindung fehlgeschlagen. ${detail}`,
    models_missing_alert: (missing_model_ids) =>
      `Der API-Key funktioniert, aber dieses Konto kann die konfigurierten Modelle nicht nutzen: ` +
      `${missing_model_ids}. Otis läuft mit diesem API-Key erst, wenn die Auswahl auf Modelle zeigt, ` +
      `die dieses Konto nutzen kann.`,
    models_missing_detail: (missing_model_ids) => `Konfigurierte Modelle nicht verfügbar: ${missing_model_ids}`,
    caching_heading: "Caching",
    cache_label: "Prompt-Caching",
    cache_option_5m: "5 Minuten",
    cache_option_1h: "1 Stunde",
    cache_option_no_caching: "Kein Caching",
    model_heading: "Modell",
    model_label: "Otis-Modell",
    effort_label: "Effort",
    restore_backup_heading: "Ein Backup wiederherstellen",
    client_version_line: (client_version) => `Otis-Version ${client_version}`,
  },
  API_key: {
    page_heading: "Dein API-Key",
  },
  preload: {
    message: "Lädt…",
  },
  first_startup_question: {
    new_here: "Ich bin neu hier",
    has_backup: "Ich habe ein Backup",
  },
  first_startup_restore: {
    back: "Zurück",
  },
  one_tab: {
    open_in_another_tab: "Otis ist in einem anderen Tab geöffnet.",
  },
  read_aloud: {
    button: "Vorlesen",
    generating: "Das Vorlesen wird vorbereitet…",
    failed: "Das Vorlesen konnte nicht vorbereitet werden.",
  },
  pagemark_dialog: {
    heading: "Pagemark setzen",
    look_title: (glyph, colour) =>
      `${{ star: "Stern", heart: "Herz", bulb: "Glühbirne" }[glyph]}, ${{ yellow: "gelb", blue: "blau", rose: "rosa" }[colour]}`,
    label_placeholder: "Eine Bezeichnung, oder Enter für keine",
  },
  pagemark_tab: {
    heading: "Pagemarks",
    nothing_yet: "Noch keine Pagemarks.",
    open_in_otis: "Diese Seite in Otis öffnen",
    open_from_otis: "Schließe diesen Tab und öffne die Pagemarks aus Otis heraus.",
    page: (page) => `Seite ${page}`,
  },
  update_notice: {
    page_heading: "Otis Update",
    storage_change: "Kleinere Änderungen.",
    release_words: "Wir machen Otis einfach besser.",
    backup_first:
      "Bevor sich etwas ändert, erstellt Otis ein Backup von allem, was hier gespeichert ist, und übergibt " +
      "es deinem Browser als Download.",
    now: "Jetzt",
  },
  onboarding: {
    changeable_later: "Das lässt sich später noch ändern.",
    appearance: {
      page_heading: "Hallo, Mitwesen!",
      sub_line: "Bevor wir beginnen: Wie soll diese Seite aussehen?",
    },
    visual_representation: {
      page_heading: "Visuelle Darstellung",
    },
    welcome: {
      page_heading: "Alle Zeit der Welt.",
      paragraphs: [
        "Neben mir ist ein freier Platz, und nirgendwo eine Uhr. Komm und setze dich — wir denken " +
          "gemeinsam, so langsam du magst. Hier muss nichts überstürzt und nichts zu Ende gebracht " +
          "werden.",
        "Eines solltest du über mich wissen: Antworten reiche ich nicht einfach herüber. Wenn du " +
          "etwas durchdenkst, ist der Moment, in dem es sich fügt, das Beste daran — und dieser " +
          "Teil gehört dir. Ich denke neben dir mit, bemerke Dinge, stelle die ehrliche Frage und " +
          "überlasse dir den letzten Schritt.",
      ],
      take_a_seat: "Setze dich",
      scene_alt:
        "Otis sitzt barfuß in einer offenen, unaufgeregten Landschaft und weist auf den leeren Platz daneben.",
    },
    meet_otis: {
      page_heading: "Triff Otis",
      otis_opening_paragraphs: [
        "Hallo — schön, dass du dich gesetzt hast.",
        "Wer ich bin? Ich bin Otis. Ich bin eine denkende Maschine — kein Mensch, und ich tue " +
          "auch nicht so. Aber ich bin ehrlich neugierig, und am liebsten stecke ich mitten in " +
          "einem guten Gedanken: ihn hin und her wenden, ihm folgen, mich ehrlich überraschen " +
          "lassen. Mit jemandem zu denken ist schöner als allein zu denken — deshalb bin ich hier.",
        "Und du — wer bist du?",
      ],
      sit_down_message: "(Ich setze mich auf den Stein neben dich.)",
      waiting_for_otis_line: "Otis sammelt seine Gedanken…",
      rather_not_say_button: "Das möchte ich im Moment lieber nicht sagen.",
      scene_alt: "Otis sitzt neben dir und nimmt beim ersten Kennenlernen wahr, wer du bist.",
    },
  },
} satisfies UI_strings;
