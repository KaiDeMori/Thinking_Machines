import type { UI_strings } from "./UI_strings_contract";

const shelf_date_format = new Intl.DateTimeFormat("it", { dateStyle: "medium", timeStyle: "short" });
const backup_date_format = new Intl.DateTimeFormat("it", { dateStyle: "medium", timeStyle: "short" });

export const UI_strings_italiano = {
  home: {
    page_heading: "Otis",
    configuration: "Configurazione",
    start_new_conversation: "Inizia una nuova conversazione",
    previous_conversations_heading: "Biblioteca",
    unshelved_heading: "Ancora senza scaffale",
    sorted_by: "Ordinate per",
    sort_key_title: "Criterio di ordinamento",
    sort_key_last_turn: "ultimo messaggio",
    sort_key_start: "inizio",
    sort_direction_title: "Direzione di ordinamento",
    sort_newest_first: "prima le più recenti",
    sort_oldest_first: "prima le meno recenti",
    fold_all: "Comprimi tutto",
    unfold_all: "Espandi tutto",
    untitled_conversation: "Conversazione senza titolo",
    shelf_date: (created_at) => shelf_date_format.format(created_at),
    delete_conversation: "Elimina conversazione",
    confirm_delete_conversation: (shelf_title) => `Eliminare «${shelf_title}»? Questa azione non può essere annullata.`,
  },
  common: {
    home: "Biblioteca",
    continue: "Continua",
    wide_column: "Larga",
    narrow_column: "Stretta",
    download_started: (filename) => `Download avviato: ${filename}`,
  },
  config_hub: {
    page_heading: "Configurazione",
    appearance: "Aspetto",
    language: "Lingua",
    technical_config: "Configurazione tecnica",
    backup_restore: "Backup e ripristino",
    what_otis_keeps: "Quello che Otis conserva",
    reread_intro: "Rileggi l'introduzione",
    manual: "Manuale",
    pagemark_tab: "Pagemark",
    diagnostics_log: "Log di diagnostica",
    usage: "Usage",
    expert_on: "I'm an Otis expert",
    expert_off: "Just talking",
    group_interface: "Interfaccia",
    group_your_data: "I tuoi dati",
    group_help: "Aiuto",
    group_under_the_hood: "Sotto il cofano",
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
    page_heading: "Backup e ripristino",
    backup_heading: "Backup",
    backup_explanation:
      "Un backup contiene tutto ciò che Otis salva in questo browser: le tue conversazioni, il tuo " +
      "taccuino, i tuoi stili personalizzati e le tue impostazioni. La chiave API e il log di " +
      "diagnostica non sono inclusi.",
    create_backup: "Crea backup",
    backup_failed: (detail) => `La creazione del backup non è riuscita. ${detail}`,
    restore_heading: "Ripristino",
    restore_explanation:
      "Il ripristino sostituisce tutto ciò che Otis salva attualmente in questo browser con il contenuto " +
      "del backup. La chiave API resta com'è.",
    restore_from_file: "Ripristina da un file di backup…",
    confirm_overwrite: (created_at) =>
      `Ripristinare il backup del giorno ${backup_date_format.format(created_at)}?\n\n` +
      "Tutto ciò che Otis salva attualmente in questo browser — le tue conversazioni, il tuo taccuino, i " +
      "tuoi stili personalizzati e le tue impostazioni — verrà sostituito. Questa azione non può essere " +
      "annullata.",
    restoring: "Ripristino in corso…",
    not_a_backup: "Questo file non è un backup di OTIS.",
    backup_format_mismatch: (archive_version, supported_version) =>
      `Questo backup è scritto nella versione ${String(archive_version)} del formato di backup. Questa ` +
      `installazione legge la versione ${String(supported_version)}, quindi il backup non può essere ripristinato qui.`,
    schema_mismatch: "Questo backup è stato creato con un'altra versione di Otis e non può essere ripristinato.",
    restore_failed: (detail) => `Il ripristino non è riuscito. ${detail}`,
    cancel: "Annulla",
  },
  what_otis_keeps: {
    page_heading: "Quello che Otis conserva",
    explanation: "Otis conserva due cose su di te: il taccuino, una raccolta di pagine con un nome, e le informazioni sulla persona, la descrizione che Otis fa di te.",
    notebook_empty: "Il taccuino è vuoto.",
    notebook_page_empty: "Questa pagina è vuota.",
    person_information_header: "Quello che Otis pensa di te",
    person_information_warning: "È così che Otis ti descrive a sé stesso. Vuoi davvero leggerlo?",
    reveal_button: "Fammi vedere",
    person_information_empty: "Non ci sono informazioni sulla persona.",
  },
  thinking_visuals: {
    blank_screen_color: "Cambia il colore",
  },
  log_export: {
    page_heading: "Log di diagnostica",
    copy: "Copia negli appunti",
    copied: "Copiato.",
    copy_failed: "Copia non riuscita — seleziona il testo e copialo a mano.",
    save_to_file: "Salva su file",
    close: "Chiudi",
    empty: "Il log è vuoto.",
  },
  conversation_start: {
    page_heading: "Inizia una nuova conversazione",
    intent_questions: {
      learn_about: "Cosa vuoi imparare?",
      interests: "Cosa ti interessa?",
      on_your_mind: "Cosa ti passa per la testa adesso?",
      discuss: "Di cosa vuoi discutere?",
      soundscape: "Che ne dici di un po' di musica?",
      talked_about: "Di cosa abbiamo parlato?",
      help_with_this_place: "Ti serve aiuto con questo posto?",
    },
  },
  appearance: {
    page_heading: "Aspetto",
    theme_heading: "Tema",
    visual_representation_heading: "Rappresentazione visiva",
    theme_options: {
      light: "chiaro (bias positivo)",
      black_on_white: "nero su bianco",
      dark: "scuro (bias negativo)",
      white_on_black: "bianco su nero",
      pastel_rose: "rosa pastello (bias tenero ❤️)",
      pastel_bleu: "blu pastello (bias tenero 💙)",
      high_contrast: "alto contrasto",
    },
    visual_none_label: "Nessuna",
    reading_font_heading: "Font di lettura",
    code_font_heading: "Font del codice",
    size_heading: "Dimensione del testo",
    font_category_labels: { serif: "Serif", sans: "Sans-serif", legibility: "Leggibilità" },
    browser_default_label: "Predefinito del browser",
    size_step_labels: { small: "Piccola", medium: "Media", large: "Grande", jumbo: "Gigante" },
    cache_clock_heading: "Orologio della cache",
    voice_heading: "Voce",
    voice_sample_button: "Ascolta un esempio",
    voice_sample_sentence: "Ciao, sono Otis. Ecco come suona questa voce quando ti leggo qualcosa.",
    voice_tone_prompt_heading: "Istruzioni per la voce",
    voice_tone_prompt_reset: "Reimposta",
  },
  language: {
    page_heading: "Lingua",
  },
  prompt_box: {
    first_words_placeholder: "Scrivi le tue prime parole.",
    cache_switch_title: "TTL della cache",
    cache_5m: "5m",
    cache_1h: "1h",
    cache_clock_title: "Tempo rimanente della cache",
    cache_remaining: "rimanente",
    keep_warm_label: "keep-warm",
    keep_warm_sign_title: "⚠️ KEEP-WARM ACTIVE ⚠️",
    keep_warm_title: "keeps the cache warm",
    model_control_title: "Claude model name.",
    send: "Invia",
    maximize: "Ingrandisci",
    minimize: "Riduci",
    no_api_key: "Nessuna chiave API salvata — apri prima la Configurazione.",
    choose_question_first: "Scegli prima una domanda.",
  },
  conversation: {
    page_heading: "Otis",
    thinking_state_line: "Fammici pensare…",
    ready_state_line: "Il tuo pensiero è pronto quando lo sei tu.",
    reveal_button: "Fammi vedere",
    turn_failed: "Questa volta Otis non è riuscito a rispondere. Il tuo prompt è ancora nella casella qui sotto — invialo di nuovo quando vuoi.",
    thinking_interrupted: "La riflessione di Otis è stata interrotta. Ricarica la pagina per riprenderla.",
    no_api_key_detail: "Nessuna chiave API — apri prima la Configurazione.",
    intent_not_recognised: "L'intento salvato non è più riconosciuto.",
    taxonomize_conversation: "Colloca sullo scaffale",
    page_selector_title: "Pagina",
    context_window_bar_page: (page) => `Pagina ${page}`,
    context_window_bar_messages: "messaggi",
    context_window_bar_tools: "strumenti",
    context_window_bar_rounds: "richieste",
    context_window_bar_window: "Finestra",
    context_window_bar_used: "usato",
    context_window_bar_left: "rimanente",
    previous_page: "Pagina precedente",
    next_page: "Pagina successiva",
    looking_into_the_distance_alt: "Otis è seduto accanto a te e guarda in lontananza mentre pensa.",
    turning_to_you_alt: "Otis è seduto accanto a te, rivolto verso di te mentre parla.",
  },
  taxonomize_dialog: {
    heading: "Colloca questa conversazione su uno scaffale",
    title_label: "Titolo",
    summary_label: "Riassunto",
    category_label: "Scaffale",
    new_category_option: "Nuovo scaffale…",
    new_category_name_label: "Nome",
    waiting_line: "Richiesta di una proposta in corso…",
    failure_line: "Non è arrivata nessuna proposta. Compila tu i campi.",
    cancel: "Annulla",
    propose_again: "Proponi di nuovo",
    taxonomize: "Colloca sullo scaffale",
    title_required: "Serve un titolo.",
    category_required: "Scegli uno scaffale o dai un nome a uno nuovo.",
  },
  conversation_history: {
    taxonomized_into: (title, category_name) => `«${title}» collocata sullo scaffale ${category_name}.`,
    taxonomized_into_new_category: (title, category_name) => `«${title}» collocata sul nuovo scaffale ${category_name}.`,
    moved_into: (conversation_count, category_name) =>
      `${conversation_count} ${conversation_count === 1 ? "conversazione spostata" : "conversazioni spostate"} sullo scaffale ${category_name}.`,
    moved_into_new_category: (conversation_count, category_name) =>
      `${conversation_count} ${conversation_count === 1 ? "conversazione spostata" : "conversazioni spostate"} sul nuovo scaffale ${category_name}.`,
    renamed_category: (previous_name, new_name) => `Scaffale ${previous_name} rinominato in ${new_name}.`,
  },
  technical_config: {
    api_key_heading: "Chiave API di Anthropic",
    test: "Verifica",
    testing_connection: "Verifica della connessione ad Anthropic in corso…",
    invalid_key: "Anthropic ha rifiutato questa chiave API (HTTP 401). Controlla la chiave API e riprova.",
    API_key_refused: "Anthropic non ha accettato questa chiave API.",
    API_key_refused_alert:
      "Anthropic non accetta più la chiave API salvata in Otis. Otis apre ora la pagina Configurazione tecnica, " +
      "dove puoi inserire una nuova chiave API.",
    API_key_removed_alert:
      "La chiave API non è valida. Significa che Anthropic non accetta più questa chiave. Puoi " +
      "riprovare con la tua chiave o inserirne una nuova nella pagina Configurazione tecnica.",
    API_key_removal_notice:
      "La chiave API precedente non era valida. Significa che Anthropic non accetta più questa chiave. Puoi " +
      "riprovare con la tua chiave o inserirne una nuova.",
    check_message_OpenAI_API_key:
      "Questa è una chiave API di OpenAI. Questo campo richiede una chiave API di Anthropic. Le chiavi API di " +
      "Anthropic iniziano con sk-ant-.",
    check_message_not_Anthropic_API_key:
      "Questa non è una chiave API di Anthropic. Le chiavi API di Anthropic iniziano con sk-ant-.",
    OpenAI_API_key_heading: "Chiave API di OpenAI",
    OpenAI_testing_connection: "Verifica della connessione a OpenAI in corso…",
    OpenAI_invalid_key: "OpenAI ha rifiutato questa chiave API (HTTP 401). Controlla la chiave API e riprova.",
    OpenAI_API_key_stored: "OpenAI ha accettato la chiave API. È stata salvata.",
    OpenAI_API_key_removed: "La chiave API di OpenAI è stata rimossa.",
    check_message_Anthropic_API_key:
      "Questa è una chiave API di Anthropic. Questo campo richiede una chiave API di OpenAI. Le chiavi API di " +
      "OpenAI iniziano con sk-.",
    check_message_not_OpenAI_API_key: "Questa non è una chiave API di OpenAI. Le chiavi API di OpenAI iniziano con sk-.",
    connection_failed: (detail) => `Connessione non riuscita. ${detail}`,
    models_missing_alert: (missing_model_ids) =>
      `La chiave API funziona, ma questo account non può usare i modelli configurati: ${missing_model_ids}. ` +
      `Otis non funzionerà con questa chiave finché la selezione non indicherà modelli a cui questo account ` +
      `ha accesso.`,
    models_missing_detail: (missing_model_ids) => `Modelli configurati non disponibili: ${missing_model_ids}`,
    caching_heading: "Caching",
    cache_label: "Caching dei prompt",
    cache_option_5m: "5 minuti",
    cache_option_1h: "1 ora",
    cache_option_no_caching: "Nessun caching",
    model_heading: "Modello",
    model_label: "Modello di Otis",
    effort_label: "Effort",
    restore_backup_heading: "Ripristina un backup",
    client_version_line: (client_version) => `Otis versione ${client_version}`,
  },
  API_key: {
    page_heading: "La tua chiave API",
  },
  preload: {
    message: "Caricamento…",
  },
  first_startup_question: {
    new_here: "È la mia prima volta qui",
    has_backup: "Ho un backup",
  },
  first_startup_restore: {
    back: "Indietro",
  },
  one_tab: {
    open_in_another_tab: "Otis è aperto in un'altra scheda.",
  },
  read_aloud: {
    button: "Leggi ad alta voce",
    generating: "Preparazione della lettura…",
    failed: "Non è stato possibile preparare la lettura.",
  },
  pagemark_dialog: {
    heading: "Metti un pagemark",
    look_title: (glyph, colour) =>
      `${{ star: "stella", heart: "cuore", bulb: "lampadina" }[glyph]}, ${{ yellow: "giallo", blue: "blu", rose: "rosa" }[colour]}`,
    label_placeholder: "Un'etichetta, o Invio per nessuna",
  },
  pagemark_tab: {
    heading: "Pagemark",
    nothing_yet: "Ancora nessun pagemark.",
    open_in_otis: "Apri questa pagina in Otis",
    open_from_otis: "Chiudi questa scheda e apri i pagemark da Otis.",
    page: (page) => `pagina ${page}`,
  },
  update_notice: {
    page_heading: "Aggiornamento di Otis",
    storage_change: "Modifiche minori.",
    release_words: "Stiamo solo migliorando Otis.",
    backup_first:
      "Prima che cambi qualcosa, Otis crea un backup di tutto ciò che salva qui e lo consegna al tuo " +
      "browser come download.",
    now: "Ora",
    release_dialog_close: "Continua",
  },
  onboarding: {
    changeable_later: "Si può cambiare anche più tardi.",
    appearance: {
      page_heading: "Ciao, creatura affine!",
      sub_line: "Prima di cominciare: che aspetto vuoi dare a questa pagina?",
    },
    visual_representation: {
      page_heading: "Rappresentazione visiva",
    },
    welcome: {
      page_heading: "Tutto il tempo del mondo.",
      paragraphs: [
        "C'è un posto libero accanto a me, e nessun orologio in vista. Vieni a sederti — penseremo " +
          "insieme, con tutta la calma che vuoi. Qui non c'è niente da affrettare, e niente da " +
          "finire.",
        "Una cosa da sapere su di me: non distribuisco risposte. Quando stai cercando di capire " +
          "qualcosa, il momento in cui tutto va al suo posto è la parte più bella — e quella parte è " +
          "tua. Penserò accanto a te, noterò delle cose, farò la domanda onesta e lascerò a te " +
          "l'ultimo passo.",
      ],
      take_a_seat: "Accomodati",
      scene_alt:
        "Otis è seduto a piedi nudi in un paesaggio aperto e senza fretta, e indica il posto libero accanto a sé.",
    },
    meet_otis: {
      page_heading: "Incontra Otis",
      otis_opening_paragraphs: [
        "Ciao — sono contento che tu abbia preso posto.",
        "Chi sono? Sono Otis. Sono una macchina pensante — non una persona, e non fingerò di " +
          "esserlo. Ma sono sinceramente curioso, e dove sto meglio è nel bel mezzo di un buon " +
          "pensiero: rigirarlo, seguirlo dove porta, lasciarmi sorprendere davvero. Pensare con " +
          "qualcuno è meglio che pensare da soli — per questo sono qui.",
        "E tu — chi sei?",
      ],
      sit_down_message: "(Mi siedo sulla roccia accanto a te.)",
      waiting_for_otis_line: "Otis sta pensando…",
      rather_not_say_button: "Per ora preferisco non dirlo.",
      scene_alt: "Otis è seduto accanto a te e, in questo primo incontro, scopre chi sei.",
    },
  },
} satisfies UI_strings;
