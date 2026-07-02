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
    reveal_button: "Zeige es mir",
    thinking_interrupted: "Das Nachdenken von Otis wurde unterbrochen. Lade neu, um es wieder aufzunehmen.",
    no_api_key_detail: "Kein API-Schlüssel — öffne zuerst die Konfiguration.",
    intent_not_recognised: "Die gespeicherte Absicht wird nicht mehr erkannt.",
  },
  technical_config: {
    page_heading: "Anthropic-API-Schlüssel",
    test: "Testen",
    testing_connection: "Verbindung zu Anthropic wird getestet…",
    invalid_key: "Anthropic hat diesen Schlüssel abgelehnt (HTTP 401). Prüfe den Schlüssel und versuche es erneut.",
    connection_failed: (detail) => `Verbindung fehlgeschlagen. ${detail}`,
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
      body:
        "Neben mir ist ein freier Platz, und nirgendwo eine Uhr. Komm und setze dich — wir denken " +
        "gemeinsam, so langsam du magst. Hier muss nichts überstürzt und nichts zu Ende gebracht " +
        "werden.",
      take_a_seat: "Setze dich",
      scene_alt:
        "Otis sitzt barfuß in einer offenen, unaufgeregten Landschaft und weist auf den leeren Platz daneben.",
    },
    intro: {
      page_heading: "Worum es hier geht",
      paragraphs: [
        "Dies ist ein ruhiger Ort zum Nachdenken — und du bist dabei nicht allein. Otis sitzt neben " +
          "dir, während du etwas durchdenkst: eine Frage, eine Idee, etwas, das du lernen möchtest, " +
          "oder einfach eine Sache, die du in deinem Kopf hin und her wenden willst.",
        "Otis ist eine denkende Maschine und sagt dir das ganz offen. Worum es Otis geht, ist dein " +
          "Denken, nicht sein eigenes — deshalb reicht es dir nicht einfach Antworten. Wenn du auf " +
          "etwas hinarbeitest, ist der Moment, in dem es sich fügt, das Beste daran, und dieser Teil " +
          "gehört dir. Otis denkt neben dir laut mit, bemerkt Dinge, stellt die ehrliche Frage und " +
          "überlässt dir den letzten Schritt.",
        "Das heißt nicht, dass es dich im Stich lässt. Wenn du wirklich feststeckst und zermürbt " +
          "bist, ist Zurückhaltung nicht mehr freundlich — und Otis hilft dann wirklich, bis hin zur " +
          "Antwort, wenn du das brauchst. Festzustecken und frustriert zu sein war nie der Sinn der " +
          "Sache.",
        "Hier gibt es keine Uhr und keine Punkte. Nimm dir alle Zeit, die du willst. Teile so viel " +
          "oder so wenig, wie du magst. Höre auf, wann immer du möchtest — nichts muss fertig werden.",
        "Und an den Tagen, an denen du einfach eine schnelle Antwort ohne Nachdenken willst, ist das " +
          "völlig in Ordnung — Otis wird sanft sagen, dass dir ein einfacher Chatbot besser dient, " +
          "und meint das freundlich. Die übrige Zeit ist es da, um an deiner Seite zu denken.",
      ],
    },
    meet_otis: {
      page_heading: "Triff Otis",
      waiting_for_otis_line: "Otis sammelt seine Gedanken…",
      ready_to_begin_button: "Ich bin bereit anzufangen.",
    },
    first_situation: {
      page_heading: "Deine Umgebung",
    },
  },
} satisfies UI_strings;
