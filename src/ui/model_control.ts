import { ensure_remembered_anthropic_models } from "../anthropic/anthropic_client_seam";
import { get_remembered_anthropic_models, model_label, selectable_otis_model_ids } from "../anthropic/anthropic_models";
import { registered_conversation_turn } from "../otis/conversation_turn";
import type { Conversation_session } from "../pages/conversation_session";
import { read_conversation_by_id } from "../storage/conversation_store";
import {
  read_default_conversation_settings,
  read_stored_api_key,
  resolve_stored_otis_model,
} from "../storage/technical_config_storage";
import { create_dropdown, type Dropdown_entry } from "./dropdown";

/**
 * The model control, an expert element at the end of the prompt box row: the model the conversation
 * runs on. A dropdown while the conversation has no turns, a label from the first send on, in the
 * same place with the same width. A model is shown by its label (`model_label`); the catalog behind
 * the labels is fetched once per page session, the first time a control needs it, and the ids stand
 * in until it lands.
 */
const tick_milliseconds = 10_000;

export interface Model_control {
  element: HTMLElement;
  // Reads the conversation again: a send locks the control, and a first turn that failed opens it again.
  reflect(): Promise<void>;
}

export function create_model_control(config: {
  get_session: () => Conversation_session | null;
  title: string;
}): Model_control {
  const element = document.createElement("span");
  element.className = "expert model-control";
  element.title = config.title;

  const dropdown = create_dropdown({
    title: config.title,
    on_select: (model) => {
      const session = config.get_session();
      if (!session) return;
      void session.set_settings({ model });
      shown_model = model;
      apply_labels();
    },
    quiet_button: true,
  });

  const label = document.createElement("span");
  label.className = "model-control-label";
  label.hidden = true;

  element.append(dropdown.element, label);

  let shown_model = "";

  function current_model(): string {
    const session = config.get_session();
    return session ? resolve_stored_otis_model(session.get_settings().model) : read_default_conversation_settings().model;
  }

  // The entries carry the catalog's labels, or the ids until the catalog lands. A stored model the dropdown does not offer leaves it blank rather than naming another one.
  function apply_labels(): void {
    const models = get_remembered_anthropic_models();
    const entries: Dropdown_entry[] = selectable_otis_model_ids.map((model_id) => ({
      value: model_id,
      label: model_label(model_id, models),
    }));
    dropdown.render(entries, shown_model);
    label.textContent = model_label(shown_model, models);
  }

  async function reflect(): Promise<void> {
    const session = config.get_session();
    const conversation_id = session?.get_conversation_id() ?? null;
    const stored = conversation_id ? await read_conversation_by_id(conversation_id) : null;
    const in_flight = conversation_id !== null && registered_conversation_turn(conversation_id) !== null;
    const locked = in_flight || (stored !== null && stored.turns.length > 0);
    shown_model = stored ? resolve_stored_otis_model(stored.settings.model) : current_model();
    dropdown.element.hidden = locked;
    label.hidden = !locked;
    apply_labels();
  }

  // The catalog, once per page session: fetched the first time a control needs it, with the stored API key; nothing to fetch with, or a fetch that fails, leaves the ids standing.
  function fetch_labels(): void {
    if (get_remembered_anthropic_models().length > 0) return;
    const api_key = read_stored_api_key();
    if (!api_key) return;
    void ensure_remembered_anthropic_models(api_key).then(() => {
      if (element.isConnected) apply_labels();
    });
  }

  // Every tick while the control is on a page, so a first turn that settled shows; the tick stops itself once the element is gone.
  const ticker = setInterval(() => {
    if (!element.isConnected) {
      clearInterval(ticker);
      return;
    }
    void reflect();
  }, tick_milliseconds);

  void reflect();
  fetch_labels();

  return { element, reflect };
}
