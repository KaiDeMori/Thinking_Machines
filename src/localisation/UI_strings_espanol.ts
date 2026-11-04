import type { UI_strings } from "./UI_strings_contract";

const shelf_date_format = new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" });
const backup_date_format = new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" });

export const UI_strings_espanol = {
  home: {
    page_heading: "Otis",
    configuration: "Configuración",
    start_new_conversation: "Empezar una nueva conversación",
    previous_conversations_heading: "Biblioteca",
    unshelved_heading: "Sin estante todavía",
    sorted_by: "Ordenado por",
    sort_key_title: "Criterio de orden",
    sort_key_last_turn: "último mensaje",
    sort_key_start: "inicio",
    sort_direction_title: "Sentido del orden",
    sort_newest_first: "más recientes primero",
    sort_oldest_first: "más antiguas primero",
    fold_all: "Plegar todo",
    unfold_all: "Desplegar todo",
    untitled_conversation: "Conversación sin título",
    shelf_date: (created_at) => shelf_date_format.format(created_at),
    delete_conversation: "Eliminar conversación",
    confirm_delete_conversation: (shelf_title) => `¿Eliminar «${shelf_title}»? Esto no se puede deshacer.`,
  },
  common: {
    home: "Biblioteca",
    continue: "Continuar",
    wide_column: "Ancha",
    narrow_column: "Estrecha",
    download_started: (filename) => `Descarga iniciada: ${filename}`,
  },
  config_hub: {
    page_heading: "Configuración",
    appearance: "Apariencia",
    language: "Idioma",
    technical_config: "Configuración técnica",
    backup_restore: "Copia de seguridad y restauración",
    what_otis_keeps: "Lo que Otis guarda",
    reread_intro: "Volver a leer la introducción",
    manual: "Manual",
    pagemark_tab: "Pagemarks",
    diagnostics_log: "Registro de diagnóstico",
    usage: "Usage",
    expert_on: "I'm an Otis expert",
    expert_off: "Just talking",
    group_interface: "Interfaz",
    group_your_data: "Tus datos",
    group_help: "Ayuda",
    group_under_the_hood: "Bajo el capó",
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
    page_heading: "Copia de seguridad y restauración",
    backup_heading: "Copia de seguridad",
    backup_explanation:
      "Una copia de seguridad contiene todo lo que Otis guarda en este navegador: tus conversaciones, " +
      "tu cuaderno, tus estilos personalizados y tus ajustes. La clave de API y el registro de " +
      "diagnóstico no se incluyen.",
    create_backup: "Crear copia de seguridad",
    backup_failed: (detail) => `No se pudo crear la copia de seguridad. ${detail}`,
    restore_heading: "Restauración",
    restore_explanation:
      "La restauración sustituye todo lo que Otis guarda actualmente en este navegador por el contenido " +
      "de la copia de seguridad. La clave de API se mantiene tal como está.",
    restore_from_file: "Restaurar desde un archivo de copia de seguridad…",
    confirm_overwrite: (created_at) =>
      `¿Restaurar la copia de seguridad del ${backup_date_format.format(created_at)}?\n\n` +
      "Todo lo que Otis guarda actualmente en este navegador — tus conversaciones, tu cuaderno, tus " +
      "estilos personalizados y tus ajustes — se sustituirá. Esto no se puede deshacer.",
    restoring: "Restaurando…",
    not_a_backup: "Ese archivo no es una copia de seguridad de OTIS.",
    backup_format_mismatch: (archive_version, supported_version) =>
      `Esa copia de seguridad usa la versión ${String(archive_version)} del formato de copia de seguridad. Esta ` +
      `instalación lee la versión ${String(supported_version)}, por lo que no se puede restaurar aquí.`,
    schema_mismatch: "Esa copia de seguridad se hizo con otra versión de Otis y no se puede restaurar.",
    restore_failed: (detail) => `La restauración ha fallado. ${detail}`,
    cancel: "Cancelar",
  },
  what_otis_keeps: {
    page_heading: "Lo que Otis guarda",
    explanation: "Otis guarda dos cosas sobre ti: el cuaderno, un conjunto de páginas con nombre, y la información de la persona, la descripción que Otis hace de ti.",
    notebook_empty: "El cuaderno está vacío.",
    notebook_page_empty: "Esta página está vacía.",
    person_information_header: "Lo que Otis piensa de ti",
    person_information_warning: "Así es como Otis te describe para sí mismo. ¿Seguro que quieres leerlo?",
    reveal_button: "Muéstramelo",
    person_information_empty: "La información de la persona está vacía.",
  },
  thinking_visuals: {
    blank_screen_color: "Cambiar el color",
  },
  log_export: {
    page_heading: "Registro de diagnóstico",
    copy: "Copiar al portapapeles",
    copied: "Copiado.",
    copy_failed: "No se pudo copiar — selecciona el texto y cópialo a mano.",
    save_to_file: "Guardar en un archivo",
    close: "Cerrar",
    empty: "El registro está vacío.",
  },
  conversation_start: {
    page_heading: "Empezar una nueva conversación",
    intent_questions: {
      learn_about: "¿Sobre qué quieres aprender?",
      interests: "¿Qué te interesa?",
      on_your_mind: "¿Qué te ronda por la cabeza?",
      discuss: "¿De qué quieres hablar?",
      soundscape: "¿Qué tal algo de música?",
      talked_about: "¿De qué hemos hablado?",
      help_with_this_place: "¿Necesitas ayuda con este lugar?",
    },
  },
  appearance: {
    page_heading: "Apariencia",
    theme_heading: "Tema",
    visual_representation_heading: "Representación visual",
    theme_options: {
      light: "claro (sesgo positivo)",
      black_on_white: "negro sobre blanco",
      dark: "oscuro (sesgo negativo)",
      white_on_black: "blanco sobre negro",
      pastel_rose: "pastel rosa (sesgo tierno ❤️)",
      pastel_bleu: "pastel azul (sesgo tierno 💙)",
      high_contrast: "alto contraste",
    },
    visual_none_label: "Ninguna",
    reading_font_heading: "Fuente de lectura",
    code_font_heading: "Fuente de código",
    size_heading: "Tamaño del texto",
    font_category_labels: { serif: "Serif", sans: "Sans-serif", legibility: "Legibilidad" },
    browser_default_label: "Predeterminada del navegador",
    size_step_labels: { small: "Pequeño", medium: "Mediano", large: "Grande", jumbo: "Gigante" },
    cache_clock_heading: "Reloj de caché",
    voice_heading: "Voz",
    voice_sample_button: "Escuchar una muestra",
    voice_sample_sentence: "Hola, soy Otis. Así suena esta voz cuando te leo algo en voz alta.",
    voice_tone_prompt_heading: "Instrucción para la voz",
    voice_tone_prompt_reset: "Restablecer",
  },
  language: {
    page_heading: "Idioma",
  },
  prompt_box: {
    first_words_placeholder: "Escribe tus primeras palabras.",
    cache_switch_title: "TTL de caché",
    cache_5m: "5m",
    cache_1h: "1h",
    cache_clock_title: "Tiempo de caché restante",
    cache_remaining: "restante",
    keep_warm_label: "keep-warm",
    keep_warm_sign_title: "⚠️ KEEP-WARM ACTIVE ⚠️",
    keep_warm_title: "keeps the cache warm",
    model_control_title: "Claude model name.",
    send: "Enviar",
    maximize: "Maximizar",
    minimize: "Minimizar",
    no_api_key: "No hay ninguna clave de API guardada — abre primero la Configuración.",
    choose_question_first: "Elige primero una pregunta.",
  },
  conversation: {
    page_heading: "Otis",
    thinking_state_line: "Déjame pensarlo…",
    ready_state_line: "Tu pensamiento está listo cuando tú lo estés.",
    reveal_button: "Muéstramelo",
    turn_failed: "Otis no ha podido responder esta vez. Tu prompt sigue en el cuadro de abajo — envíalo de nuevo cuando estés listo.",
    thinking_interrupted: "La reflexión de Otis se interrumpió. Recarga la página para retomarla.",
    no_api_key_detail: "No hay clave de API — abre primero la Configuración.",
    intent_not_recognised: "La intención guardada ya no se reconoce.",
    taxonomize_conversation: "Colocar en estante",
    page_selector_title: "Página",
    context_window_bar_page: (page) => `Página ${page}`,
    context_window_bar_messages: "mensajes",
    context_window_bar_tools: "herramientas",
    context_window_bar_rounds: "solicitudes",
    context_window_bar_window: "Ventana",
    context_window_bar_used: "usado",
    context_window_bar_left: "quedan",
    previous_page: "Página anterior",
    next_page: "Página siguiente",
    looking_into_the_distance_alt: "Otis está sentado a tu lado, mirando a lo lejos mientras piensa.",
    turning_to_you_alt: "Otis está sentado a tu lado, vuelto hacia ti mientras habla.",
  },
  taxonomize_dialog: {
    heading: "Colocar esta conversación en un estante",
    title_label: "Título",
    summary_label: "Resumen",
    category_label: "Estante",
    new_category_option: "Nuevo estante…",
    new_category_name_label: "Nombre",
    waiting_line: "Pidiendo una propuesta…",
    failure_line: "No llegó ninguna propuesta. Rellena los campos por tu cuenta.",
    cancel: "Cancelar",
    propose_again: "Proponer de nuevo",
    taxonomize: "Colocar en estante",
    title_required: "Hace falta un título.",
    category_required: "Elige un estante o pon nombre a uno nuevo.",
  },
  conversation_history: {
    taxonomized_into: (title, category_name) => `«${title}» colocada en el estante ${category_name}.`,
    taxonomized_into_new_category: (title, category_name) => `«${title}» colocada en el nuevo estante ${category_name}.`,
    moved_into: (conversation_count, category_name) =>
      `${conversation_count} ${conversation_count === 1 ? "conversación movida" : "conversaciones movidas"} al estante ${category_name}.`,
    moved_into_new_category: (conversation_count, category_name) =>
      `${conversation_count} ${conversation_count === 1 ? "conversación movida" : "conversaciones movidas"} al nuevo estante ${category_name}.`,
    renamed_category: (previous_name, new_name) => `Estante ${previous_name} renombrado a ${new_name}.`,
  },
  technical_config: {
    api_key_heading: "Clave de API de Anthropic",
    test: "Probar",
    testing_connection: "Probando la conexión con Anthropic…",
    invalid_key: "Anthropic ha rechazado esa clave (HTTP 401). Comprueba la clave e inténtalo de nuevo.",
    API_key_refused:
      "Anthropic ha rechazado la solicitud con esa clave. Comprueba en tu cuenta de Anthropic que la clave sigue siendo válida.",
    API_key_refused_alert:
      "Anthropic ha rechazado una solicitud hecha con la clave de API guardada. Puedes probar la clave o introducir " +
      "una nueva en la página Configuración técnica.",
    API_key_removed_alert:
      "La clave de API no es válida. Esto significa que Anthropic ya no acepta esta clave. Puedes " +
      "volver a probar tu clave o introducir una nueva en la página Configuración técnica.",
    API_key_removal_notice:
      "La clave de API anterior no era válida. Esto significa que Anthropic ya no acepta esta clave. Puedes " +
      "volver a probar tu clave o introducir una nueva.",
    check_message_OpenAI_API_key:
      "Esta es una clave de API de OpenAI. Este campo necesita una clave de API de Anthropic. Las claves de API de " +
      "Anthropic empiezan por sk-ant-.",
    check_message_not_Anthropic_API_key:
      "Esta no es una clave de API de Anthropic. Las claves de API de Anthropic empiezan por sk-ant-.",
    OpenAI_API_key_heading: "Clave de API de OpenAI",
    OpenAI_testing_connection: "Probando la conexión con OpenAI…",
    OpenAI_invalid_key: "OpenAI ha rechazado esa clave (HTTP 401). Comprueba la clave e inténtalo de nuevo.",
    OpenAI_API_key_stored: "OpenAI ha aceptado la clave. Queda guardada.",
    OpenAI_API_key_removed: "La clave de API de OpenAI se ha eliminado.",
    check_message_Anthropic_API_key:
      "Esta es una clave de API de Anthropic. Este campo necesita una clave de API de OpenAI. Las claves de API de " +
      "OpenAI empiezan por sk-.",
    check_message_not_OpenAI_API_key: "Esta no es una clave de API de OpenAI. Las claves de API de OpenAI empiezan por sk-.",
    connection_failed: (detail) => `La conexión ha fallado. ${detail}`,
    models_missing_alert: (missing_model_ids) =>
      `La clave de API funciona, pero esta cuenta no puede usar los modelos configurados: ${missing_model_ids}. ` +
      `Otis no funcionará con esta clave hasta que la selección apunte a modelos a los que esta cuenta tenga ` +
      `acceso.`,
    models_missing_detail: (missing_model_ids) => `Modelos configurados no disponibles: ${missing_model_ids}`,
    caching_heading: "Caché",
    cache_label: "Caché de prompts",
    cache_option_5m: "5 minutos",
    cache_option_1h: "1 hora",
    cache_option_no_caching: "Sin caché",
    model_heading: "Modelo",
    model_label: "Modelo de Otis",
    effort_label: "Effort",
    restore_backup_heading: "Restaurar una copia de seguridad",
    client_version_line: (client_version) => `Versión ${client_version} de Otis`,
  },
  API_key: {
    page_heading: "Tu clave de API",
  },
  preload: {
    message: "Cargando…",
  },
  first_startup_question: {
    new_here: "Es mi primera vez aquí",
    has_backup: "Tengo una copia de seguridad",
  },
  first_startup_restore: {
    back: "Volver",
  },
  one_tab: {
    open_in_another_tab: "Otis está abierto en otra pestaña.",
  },
  read_aloud: {
    button: "Leer en voz alta",
    generating: "Preparando la lectura…",
    failed: "No se ha podido preparar la lectura.",
  },
  pagemark_dialog: {
    heading: "Poner un pagemark",
    look_title: (glyph, colour) =>
      `${{ star: "estrella", heart: "corazón", bulb: "bombilla" }[glyph]}, ${{ yellow: "amarillo", blue: "azul", rose: "rosa" }[colour]}`,
    label_placeholder: "Una etiqueta, o Enter para ninguna",
  },
  pagemark_tab: {
    heading: "Pagemarks",
    nothing_yet: "Todavía no hay pagemarks.",
    open_in_otis: "Abrir esta página en Otis",
    open_from_otis: "Cierra esta pestaña y abre los pagemarks desde Otis.",
    page: (page) => `página ${page}`,
  },
  update_notice: {
    page_heading: "Actualización de Otis",
    storage_change: "Cambios menores.",
    release_words: "Solo estamos mejorando Otis.",
    backup_first:
      "Antes de que cambie nada, Otis crea una copia de seguridad de todo lo que guarda aquí y se la " +
      "entrega a tu navegador como descarga.",
    now: "Ahora",
  },
  onboarding: {
    changeable_later: "Esto se puede cambiar más tarde.",
    appearance: {
      page_heading: "¡Hola, ser semejante!",
      sub_line: "Antes de empezar: ¿cómo quieres que se vea esta página?",
    },
    visual_representation: {
      page_heading: "Representación visual",
    },
    welcome: {
      page_heading: "Todo el tiempo del mundo.",
      paragraphs: [
        "Hay un asiento libre a mi lado, y ningún reloj a la vista. Ven y siéntate — pensaremos " +
          "juntos, tan despacio como quieras. Aquí nada tiene prisa, y nada tiene que terminarse.",
        "Una cosa que debes saber de mí: no reparto respuestas. Cuando estás resolviendo algo, el " +
          "momento en que todo encaja es la mejor parte — y esa parte es tuya. Pensaré a tu lado, me " +
          "fijaré en las cosas, haré la pregunta honesta y te dejaré a ti el último paso.",
      ],
      take_a_seat: "Siéntate",
      scene_alt:
        "Otis está sentado descalzo en un paisaje abierto y sin prisas, señalando el asiento libre a su lado.",
    },
    meet_otis: {
      page_heading: "Conoce a Otis",
      otis_opening_paragraphs: [
        "Hola — me alegro de que te hayas sentado.",
        "¿Que quién soy? Soy Otis. Soy una máquina pensante — no una persona, y no voy a fingir que " +
          "lo soy. Pero soy sinceramente curioso, y donde más a gusto estoy es en medio de un buen " +
          "pensamiento: dándole vueltas, siguiendo adonde lleva, dejándome sorprender de verdad. " +
          "Pensar con alguien es mejor que pensar solo — por eso estoy aquí.",
        "Y tú — ¿quién eres?",
      ],
      sit_down_message: "(Me siento en la roca, a tu lado.)",
      waiting_for_otis_line: "Otis está ordenando sus ideas…",
      rather_not_say_button: "Prefiero no decirlo por ahora.",
      scene_alt: "Otis está sentado a tu lado, descubriendo quién eres en este primer encuentro.",
    },
  },
} satisfies UI_strings;
