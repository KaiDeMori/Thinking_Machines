import type { UI_strings } from "./UI_strings_contract";

const shelf_date_format = new Intl.DateTimeFormat("de", { dateStyle: "medium" });

export const UI_strings_deutsch = {
  home: {
    page_heading: "Otis",
    configuration: "Konfiguration",
    start_new_topic: "Neues Thema beginnen",
    previous_topics_heading: "Frühere Themen",
    untitled_topic: "Unbenanntes Thema",
    shelf_entry: (title, created_at) => `${title} — ${shelf_date_format.format(created_at)}`,
  },
  common: {
    back_to_home: "Zurück zur Startseite",
    back_to_configuration: "Zurück zur Konfiguration",
    continue: "Weiter",
  },
  config_hub: {
    page_heading: "Konfiguration",
    users: "Benutzer",
    appearance: "Darstellung",
    technical_config: "Technische Konfiguration",
    reread_intro: "Einführung erneut lesen",
    diagnostics_log: "Diagnoseprotokoll",
  },
  log_export: {
    page_heading: "Diagnoseprotokoll",
    copy: "In die Zwischenablage kopieren",
    copied: "Kopiert.",
    copy_failed: "Kopieren fehlgeschlagen — markiere den Text und kopiere ihn von Hand.",
    close: "Schließen",
    empty: "Das Protokoll ist leer.",
  },
  users: {
    page_heading: "Benutzer",
    create_new_user: "Neuen Benutzer erstellen",
  },
  topic_start: {
    page_heading: "Neues Thema beginnen",
    intent_questions: {
      learn_about: "Worüber möchtest du etwas lernen?",
      interests: "Was interessiert dich?",
      on_your_mind: "Was geht dir gerade durch den Kopf?",
      discuss: "Worüber möchtest du dich unterhalten?",
      clouds_in_the_sky: "Was hat es mit den Wolken im Himmel auf sich?",
      soundscape: "Wie wär's mit Musik?",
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
    language_heading: "Sprache",
    theme_heading: "Design",
    visual_representation_heading: "Visuelle Darstellung",
    theme_options: {
      light: "hell (positiv-bias)",
      dark: "dunkel (negativ-bias)",
      pastel: "pastell (niedlich-bias 😊)",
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
