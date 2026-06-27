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
  },
  create_user: {
    page_heading: "Neuen Benutzer erstellen",
    nickname_label: "Spitzname",
    create: "Erstellen",
    nickname_required: "Bitte zuerst einen Spitznamen eingeben.",
  },
  appearance: {
    page_heading: "Darstellung",
    theme_heading: "Farbschema",
    visual_representation_heading: "Visuelle Darstellung",
  },
  prompt_box: {
    placeholder: "Schreib deine ersten Worte.",
    send: "Senden",
    no_api_key: "Kein API-Schlüssel gespeichert — öffne zuerst die Konfiguration.",
    choose_question_first: "Wähle zuerst eine Frage.",
    type_something_first: "Schreib zuerst etwas.",
  },
  conversation: {
    page_heading: "Otis",
    thinking_state_line: "Lass mich darüber nachdenken…",
    ready_state_line: "Dein Gedanke ist bereit, wenn du es bist.",
    reveal_button: "Zeig es mir",
    thinking_interrupted: "Das Nachdenken von Otis wurde unterbrochen. Lade neu, um es wieder aufzunehmen.",
    thinking_visuals_group_label: "Denkvisualisierungen",
    no_api_key_detail: "Kein API-Schlüssel — öffne zuerst die Konfiguration.",
    intent_not_recognised: "Die gespeicherte Absicht wird nicht mehr erkannt.",
  },
  technical_config: {
    page_heading: "Technische Konfiguration",
    explanation:
      "Otis spricht direkt von deinem Browser aus mit Anthropic. Füge deinen Anthropic-API-Schlüssel " +
      "ein und teste die Verbindung. Der Schlüssel wird nur auf diesem Gerät gespeichert.",
    api_key_label: "Anthropic-API-Schlüssel",
    test_connection: "Verbindung testen",
    paste_key_first: "Füge zuerst einen API-Schlüssel ein.",
    testing_connection: "Verbindung zu Anthropic wird getestet…",
    connection_ok: (reply_text) => `Verbindung OK — Schlüssel auf diesem Gerät gespeichert. Otis antwortete: ${reply_text}`,
    invalid_key: "Anthropic hat diesen Schlüssel abgelehnt (HTTP 401). Prüfe den Schlüssel und versuche es erneut.",
    connection_failed: (detail) => `Verbindung fehlgeschlagen. ${detail}`,
  },
  onboarding: {
    changeable_later: "Das lässt sich später noch ändern.",
    language: {
      page_heading: "Sprache",
    },
    theme: {
      page_heading: "Hallo, Mitwesen!",
      sub_line: "Bevor wir beginnen: Wie soll diese Seite aussehen?",
    },
    visual_representation: {
      page_heading: "Visuelle Darstellung",
    },
    welcome: {
      page_heading: "Alle Zeit der Welt.",
      body:
        "Neben mir ist ein freier Platz, und nirgendwo eine Uhr. Komm und setz dich — wir denken " +
        "gemeinsam, so langsam du magst. Hier muss nichts überstürzt und nichts zu Ende gebracht " +
        "werden.",
      take_a_seat: "Setz dich",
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
          "oder so wenig, wie du magst. Hör auf, wann immer du möchtest — nichts muss fertig werden.",
        "Und an den Tagen, an denen du einfach eine schnelle Antwort ohne Nachdenken willst, ist das " +
          "völlig in Ordnung — Otis wird sanft sagen, dass dir ein einfacher Chatbot besser dient, " +
          "und meint das freundlich. Die übrige Zeit ist es da, um an deiner Seite zu denken.",
      ],
    },
    meet_otis: {
      page_heading: "Triff Otis",
    },
    first_situation: {
      page_heading: "Deine Situation",
    },
  },
} satisfies UI_strings;
