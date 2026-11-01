import { is_feature_available } from "../feature_availability";
import { current_UI_strings, type UI_strings } from "../localisation/current_UI_strings";
import { resolve_speech_voice, speech_voices } from "../openai/openai_models";
import { create_read_aloud_slot, type Read_aloud_slot } from "../read_aloud/read_aloud_slot";
import { request_reading } from "../read_aloud/reading_audio";
import {
  cache_clock_face_ids,
  read_cache_clock_face,
  read_visual_representation,
  read_voice,
  read_voice_tone_prompt,
  reset_voice_tone_prompt,
  write_cache_clock_face,
  write_visual_representation,
  write_voice,
  write_voice_tone_prompt,
} from "../storage/preference_store";
import { create_cache_clock_face } from "../ui/cache_clock_faces";
import { create_dropdown } from "../ui/dropdown";
import { build_appearance_controls, build_appearance_layout } from "./appearance_controls";
import { build_visual_representation_choices } from "./visual_representation_choice";

// The cache clock's face, an expert group: one button per face, each showing its face half run
// out, with the chosen one marked. A choice is stored and shows on the next prompt box.
function build_cache_clock_face_group(heading_text: string, face_title: string, remaining_word: string): HTMLElement {
  const group = document.createElement("div");
  group.className = "expert";
  const heading = document.createElement("h2");
  heading.textContent = heading_text;
  const row = document.createElement("div");
  row.className = "appearance-cache-clock-faces";

  const buttons = new Map<string, HTMLButtonElement>();
  for (const face_id of cache_clock_face_ids) {
    const button = document.createElement("button");
    button.type = "button";
    const face = create_cache_clock_face(face_id, face_title, remaining_word);
    face.render({ fraction_run_out: 0.5, minutes_left: 30 });
    button.append(face.element);
    button.classList.toggle("selected", face_id === read_cache_clock_face());
    button.addEventListener("click", () => {
      write_cache_clock_face(face_id);
      for (const [id, each] of buttons) each.classList.toggle("selected", id === face_id);
    });
    buttons.set(face_id, button);
    row.append(button);
  }

  group.append(heading, row);
  return group;
}

// The voice of a reading: every voice of the speech model to choose from, and a sample in the chosen voice through the same slot, the same seam and the same tone prompt as a reading. A change of the choice ends the sample that was made for the voice before.
function build_voice_group(text: UI_strings): { element: HTMLElement; sample_slot: Read_aloud_slot } {
  const group = document.createElement("div");
  group.className = "appearance-voice";
  const heading = document.createElement("h2");
  heading.textContent = text.appearance.voice_heading;

  const sample_slot = create_read_aloud_slot({
    text: {
      button: text.appearance.voice_sample_button,
      generating: text.read_aloud.generating,
      failed: text.read_aloud.failed,
    },
    request_audio: request_reading,
  });
  sample_slot.show_reply(text.appearance.voice_sample_sentence);

  const voice_entries = speech_voices.map((voice) => ({ value: voice, label: voice }));
  const voice_dropdown = create_dropdown({
    title: text.appearance.voice_heading,
    on_select: (value) => {
      const voice = resolve_speech_voice(value);
      if (!voice) return;
      write_voice(voice);
      voice_dropdown.render(voice_entries, voice);
      sample_slot.show_reply(text.appearance.voice_sample_sentence);
    },
  });
  voice_dropdown.element.id = "voice_select";
  voice_dropdown.render(voice_entries, read_voice());

  group.append(heading, voice_dropdown.element, sample_slot.element);
  return { element: group, sample_slot };
}

// The tone prompt, an expert group under the cache clock: the person's own instructions to the voice, committed when the field is left, and the sample made for the prompt before ends with the change. Reset brings the authored tuning back; an emptied field sends no instructions at all.
function build_voice_tone_prompt_group(text: UI_strings, sample_slot: Read_aloud_slot): HTMLElement {
  const group = document.createElement("div");
  group.className = "expert appearance-voice-tone-prompt";
  const tone_prompt_heading = document.createElement("h2");
  tone_prompt_heading.textContent = text.appearance.voice_tone_prompt_heading;
  const tone_prompt_field = document.createElement("textarea");
  tone_prompt_field.id = "voice_tone_prompt_input";
  tone_prompt_field.rows = 5;
  tone_prompt_field.spellcheck = false;
  tone_prompt_field.value = read_voice_tone_prompt();
  tone_prompt_field.addEventListener("change", () => {
    write_voice_tone_prompt(tone_prompt_field.value);
    sample_slot.show_reply(text.appearance.voice_sample_sentence);
  });
  const tone_prompt_reset = document.createElement("button");
  tone_prompt_reset.type = "button";
  tone_prompt_reset.textContent = text.appearance.voice_tone_prompt_reset;
  tone_prompt_reset.addEventListener("click", () => {
    reset_voice_tone_prompt();
    tone_prompt_field.value = read_voice_tone_prompt();
    sample_slot.show_reply(text.appearance.voice_sample_sentence);
  });

  group.append(tone_prompt_heading, tone_prompt_field, tone_prompt_reset);
  return group;
}

export function render_appearance_page(mount_point: HTMLElement): void {
  mount_point.replaceChildren();

  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.appearance.page_heading;

  const visual_heading = document.createElement("h2");
  visual_heading.textContent = text.appearance.visual_representation_heading;
  const selected_visual_id = read_visual_representation();
  const visual_group = build_visual_representation_choices(
    text.appearance.visual_none_label,
    selected_visual_id,
    (visual_representation) => {
      write_visual_representation(visual_representation);
    },
  );

  // The speech provider's settings close the page behind a divider, as its key closes the technical configuration.
  const voice = is_feature_available("read_aloud") ? build_voice_group(text) : null;
  const provider_divider = document.createElement("hr");

  mount_point.append(
    page_heading,
    build_appearance_layout([
      build_appearance_controls(),
      visual_heading,
      visual_group,
      build_cache_clock_face_group(
        text.appearance.cache_clock_heading,
        text.prompt_box.cache_clock_title,
        text.prompt_box.cache_remaining,
      ),
      ...(voice ? [provider_divider, voice.element, build_voice_tone_prompt_group(text, voice.sample_slot)] : []),
    ]),
  );
}
