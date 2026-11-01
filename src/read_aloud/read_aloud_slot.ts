import "../styles/read_aloud_slot.css";
import type { UI_strings } from "../localisation/current_UI_strings";
import type { Reading_audio_outcome } from "./reading_audio";

export type Read_aloud_state = "idle" | "generating" | "ready" | "failed";

export interface Read_aloud_slot {
  element: HTMLElement;
  // The reply shown now, as its spoken text. A change ends the reading of the reply before it; an empty text hides the slot, since there is nothing to read.
  show_reply(spoken_text: string): void;
  dispose(): void;
  state(): Read_aloud_state;
}

/**
 * The one inline element of reading aloud, in one slot: the Read aloud button in `idle`, the disabled
 * button with its generating label while the request runs, the browser's own audio player with the
 * stitched audio in `ready`, and the button with one quiet line beneath it in `failed`. Nothing plays
 * without the person's press on the player, and nothing of a reading outlives the reply it was made for.
 */
export function create_read_aloud_slot(config: {
  text: UI_strings["read_aloud"];
  request_audio: (spoken_text: string) => Promise<Reading_audio_outcome>;
}): Read_aloud_slot {
  const element = document.createElement("div");
  element.className = "read-aloud-slot";

  // The stage has the player's height in every state, and the failure line keeps its line while empty, so the page below the slot holds still when the player comes and goes.
  const stage = document.createElement("div");
  stage.className = "read-aloud-stage";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "read-aloud-button";
  stage.append(button);
  const failure_line = document.createElement("p");
  failure_line.className = "read-aloud-failure";
  element.append(stage, failure_line);

  let spoken_text = "";
  let state: Read_aloud_state = "idle";
  let audio_element: HTMLAudioElement | null = null;
  let object_URL: string | null = null;
  // A reading that ends while its request is still out is told apart by its number, so a late answer finds no slot to fill.
  let reading_number = 0;
  let removal_observer: MutationObserver | null = null;

  function apply_state(next_state: Read_aloud_state, failure = ""): void {
    state = next_state;
    element.dataset.state = state;
    button.hidden = state === "ready";
    button.disabled = state === "generating";
    button.textContent = state === "generating" ? config.text.generating : config.text.button;
    failure_line.textContent = failure;
    failure_line.toggleAttribute("data-shown", failure !== "");
  }

  function release_audio(): void {
    if (audio_element) {
      audio_element.pause();
      audio_element.removeAttribute("src");
      audio_element.remove();
      audio_element = null;
    }
    if (object_URL !== null) {
      URL.revokeObjectURL(object_URL);
      object_URL = null;
    }
    removal_observer?.disconnect();
    removal_observer = null;
  }

  function dispose(): void {
    reading_number += 1;
    release_audio();
    apply_state("idle");
  }

  // Leaving the page removes the slot with it; the audio and its object URL go at that moment, not with the next reading.
  function release_when_removed(): void {
    removal_observer = new MutationObserver(() => {
      if (!element.isConnected) dispose();
    });
    removal_observer.observe(document.body, { childList: true, subtree: true });
  }

  function show_audio(audio: Blob): void {
    object_URL = URL.createObjectURL(audio);
    audio_element = document.createElement("audio");
    audio_element.controls = true;
    audio_element.className = "read-aloud-player";
    audio_element.src = object_URL;
    stage.append(audio_element);
    apply_state("ready");
    release_when_removed();
  }

  async function read_aloud(): Promise<void> {
    if (state === "generating" || spoken_text === "") return;
    const this_reading = ++reading_number;
    apply_state("generating");
    const outcome = await config.request_audio(spoken_text);
    if (this_reading !== reading_number) return;
    if (outcome.status === "ready") {
      show_audio(outcome.audio);
    } else {
      apply_state("failed", config.text.failed);
    }
  }

  button.addEventListener("click", () => {
    void read_aloud();
  });

  apply_state("idle");

  return {
    element,
    show_reply(next_spoken_text) {
      dispose();
      spoken_text = next_spoken_text;
      element.hidden = spoken_text === "";
    },
    dispose,
    state: () => state,
  };
}
