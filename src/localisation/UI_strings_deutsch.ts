import type { UI_strings } from "./UI_strings_contract";

const shelf_date_format = new Intl.DateTimeFormat("de", { dateStyle: "medium", timeStyle: "short" });
const backup_date_format = new Intl.DateTimeFormat("de", { dateStyle: "medium", timeStyle: "short" });

export const UI_strings_deutsch = {
  home: {
    page_heading: "Otis",
    configuration: "Konfiguration",
    start_new_conversation: "Neues Thema beginnen",
    previous_conversations_heading: "Frühere Themen",
    unsorted_heading: "Unsortiert",
    untitled_conversation: "Unbenanntes Thema",
    shelf_date: (created_at) => shelf_date_format.format(created_at),
    delete_conversation: "Thema löschen",
    confirm_delete_conversation: (shelf_title) => `„${shelf_title}“ löschen? Das lässt sich nicht rückgängig machen.`,
  },
  common: {
    home: "Startseite",
    continue: "Weiter",
    wide_column: "Breit",
    narrow_column: "Schmal",
    download_started: (filename) => `Download gestartet: ${filename}`,
  },
  config_hub: {
    page_heading: "Konfiguration",
    users: "Benutzer",
    appearance: "Darstellung",
    technical_config: "Technische Konfiguration",
    backup_restore: "Sicherung und Wiederherstellung",
    reread_intro: "Einführung erneut lesen",
    manual: "Handbuch",
    diagnostics_log: "Diagnoseprotokoll",
  },
  backup_restore: {
    page_heading: "Sicherung und Wiederherstellung",
    backup_heading: "Sicherung",
    backup_explanation:
      "Eine Sicherung enthält alles, was Otis in diesem Browser speichert: jeden Benutzer mit seinen " +
      "Themen, seinem Notizbuch, seinen Gesprächen, eigenen Stilen und Einstellungen. Der API-Schlüssel " +
      "und das Diagnoseprotokoll sind nicht enthalten.",
    create_backup: "Sicherung erstellen",
    backup_failed: (detail) => `Die Sicherung konnte nicht erstellt werden. ${detail}`,
    restore_heading: "Wiederherstellung",
    restore_explanation:
      "Die Wiederherstellung ersetzt alles, was Otis derzeit in diesem Browser speichert, durch den " +
      "Inhalt der Sicherung. Der API-Schlüssel bleibt unverändert.",
    restore_from_file: "Aus einer Sicherungsdatei wiederherstellen…",
    confirm_overwrite: (created_at) =>
      `Die Sicherung vom ${backup_date_format.format(created_at)} wiederherstellen?\n\n` +
      "Alles, was Otis derzeit in diesem Browser speichert — jeder Benutzer, jedes Thema, Notizbuch, " +
      "Gespräch, jeder eigene Stil und jede Einstellung — wird ersetzt. Das lässt sich nicht rückgängig " +
      "machen.",
    restoring: "Wird wiederhergestellt…",
    not_a_backup: "Diese Datei ist keine OTIS-Sicherung.",
    backup_format_mismatch: (archive_version, supported_version) =>
      `Diese Sicherung liegt im Sicherungsformat Version ${String(archive_version)} vor. Diese Installation liest ` +
      `Sicherungsformat Version ${String(supported_version)} und kann die Sicherung daher nicht wiederherstellen.`,
    schema_mismatch:
      "Diese Sicherung stammt aus einer anderen Version von Otis und kann nicht wiederhergestellt werden.",
    restore_failed: (detail) => `Die Wiederherstellung ist fehlgeschlagen. ${detail}`,
  },
  thinking_visuals: {
    blank_screen_color: "Farbe ändern",
  },
  log_export: {
    page_heading: "Diagnoseprotokoll",
    copy: "In die Zwischenablage kopieren",
    copied: "Kopiert.",
    copy_failed: "Kopieren fehlgeschlagen — markiere den Text und kopiere ihn von Hand.",
    save_to_file: "Als Datei speichern",
    close: "Schließen",
    empty: "Das Protokoll ist leer.",
  },
  users: {
    page_heading: "Benutzer",
    create_new_user: "Neuen Benutzer erstellen",
    delete_user: "Benutzer löschen",
    confirm_delete_user: (username) =>
      `Benutzer „${username}“ mit allen Themen und Einstellungen löschen? Das lässt sich nicht rückgängig machen.`,
  },
  conversation_start: {
    page_heading: "Neues Thema beginnen",
    intent_questions: {
      learn_about: "Worüber möchtest du etwas lernen?",
      interests: "Was interessiert dich?",
      on_your_mind: "Was geht dir gerade durch den Kopf?",
      discuss: "Worüber möchtest du dich unterhalten?",
      clouds_in_the_sky: "Was hat es mit den Wolken im Himmel auf sich?",
      soundscape: "Wie wär's mit Musik?",
      talked_about: "Worüber haben wir schon gesprochen?",
      help_with_this_place: "Brauchst du Hilfe mit diesem Ort?",
    },
  },
  create_user: {
    page_heading: "Neuen Benutzer erstellen",
    username_label: "Name",
    create: "Erstellen",
    username_required: "Bitte zuerst einen Namen eingeben.",
  },
  appearance: {
    page_heading: "Darstellung",
    name_heading: "Name",
    language_heading: "Sprache",
    theme_heading: "Design",
    visual_representation_heading: "Visuelle Darstellung",
    theme_options: {
      light: "hell (positiv-bias)",
      black_on_white: "schwarz auf weiß",
      dark: "dunkel (negativ-bias)",
      white_on_black: "weiß auf schwarz",
      pastel_rose: "pastell rosa (niedlich-bias ❤️)",
      pastel_bleu: "pastell blau (niedlich-bias 💙)",
    },
    visual_none_label: "Keine",
    reading_font_heading: "Leseschrift",
    code_font_heading: "Code-Schrift",
    size_heading: "Schriftgröße",
    font_category_labels: { serif: "Serif", sans: "Serifenlos", legibility: "Lesbarkeit" },
    browser_default_label: "Browser-Standard",
    size_step_labels: { small: "Klein", medium: "Mittel", large: "Groß", jumbo: "Riesig" },
  },
  prompt_box: {
    first_words_placeholder: "Schreibe deine ersten Worte.",
    send: "Senden",
    maximize: "Vergrößern",
    minimize: "Verkleinern",
    no_api_key: "Kein API-Schlüssel gespeichert — öffne zuerst die Konfiguration.",
    choose_question_first: "Wähle zuerst eine Frage.",
    type_something_first: "Schreibe zuerst etwas.",
  },
  conversation: {
    page_heading: "Otis",
    thinking_state_line: "Lasse mich darüber nachdenken…",
    ready_state_line: "Dein Gedanke ist bereit, wenn du es bist.",
    reveal_button: "Antwort zeigen",
    thinking_interrupted: "Das Nachdenken von Otis wurde unterbrochen. Lade neu, um es wieder aufzunehmen.",
    no_api_key_detail: "Kein API-Schlüssel — öffne zuerst die Konfiguration.",
    intent_not_recognised: "Die gespeicherte Absicht wird nicht mehr erkannt.",
    sort_conversation: "Thema einsortieren",
    looking_into_the_distance_alt: "Otis sitzt neben dir und blickt beim Nachdenken in die Ferne.",
    turning_to_you_alt: "Otis sitzt neben dir und wendet sich dir beim Sprechen zu.",
  },
  sort_dialog: {
    heading: "Dieses Thema einsortieren",
    title_label: "Titel",
    summary_label: "Zusammenfassung",
    category_label: "Kategorie",
    new_category_option: "Neue Kategorie…",
    new_category_name_label: "Name",
    waiting_line: "Vorschlag wird eingeholt…",
    failure_line: "Es kam kein Vorschlag. Fülle die Felder selbst aus.",
    cancel: "Abbrechen",
    propose_again: "Erneut vorschlagen",
    sort: "Thema einsortieren",
    title_required: "Ein Titel wird benötigt.",
    category_required: "Wähle eine Kategorie oder benenne eine neue.",
  },
  conversation_history: {
    sorted_into: (title, category_name) => `„${title}“ in ${category_name} einsortiert.`,
    sorted_into_new_category: (title, category_name) => `„${title}“ in die neue Kategorie ${category_name} einsortiert.`,
    moved_into: (conversation_count, category_name) =>
      `${conversation_count} ${conversation_count === 1 ? "Thema" : "Themen"} in ${category_name} verschoben.`,
    moved_into_new_category: (conversation_count, category_name) =>
      `${conversation_count} ${conversation_count === 1 ? "Thema" : "Themen"} in die neue Kategorie ${category_name} verschoben.`,
    renamed_category: (previous_name, new_name) => `Kategorie ${previous_name} in ${new_name} umbenannt.`,
  },
  technical_config: {
    api_key_heading: "Anthropic-API-Schlüssel",
    test: "Testen",
    testing_connection: "Verbindung zu Anthropic wird getestet…",
    invalid_key: "Anthropic hat diesen Schlüssel abgelehnt (HTTP 401). Prüfe den Schlüssel und versuche es erneut.",
    connection_failed: (detail) => `Verbindung fehlgeschlagen. ${detail}`,
    caching_heading: "Caching",
    cache_label: "Prompt-Caching",
    cache_option_5m: "5 Minuten",
    cache_option_1h: "1 Stunde",
    cache_option_no_caching: "Kein Caching",
    model_heading: "Modell",
    model_label: "Otis-Modell",
    effort_label: "Effort",
    restore_backup_heading: "Eine Sicherung wiederherstellen",
  },
  preload: {
    message: "Lädt…",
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
    },
  },
} satisfies UI_strings;
