import "fake-indexeddb/auto";

import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { speech_voices } from "@src/openai/openai_models";
import { render_appearance_page } from "@src/pages/appearance_page";
import { authored_voice_tone_prompt } from "@src/read_aloud/voice_tone_prompt";
import {
  read_voice,
  read_voice_tone_prompt,
  reset_voice_tone_prompt,
  write_voice,
  write_voice_tone_prompt,
} from "@src/storage/preference_store";
import { write_stored_OpenAI_API_key } from "@src/storage/technical_config_storage";

import { clean_up_after_the_test, create_mount_point, prepare_a_fresh_browser, until } from "../experience/application_flow/helpers";

beforeEach(prepare_a_fresh_browser);

afterEach(clean_up_after_the_test);

describe("The voice", () => {
  test("The voice is a preference: a fresh install reads the default, a written voice reads back, and a stored name the build does not offer reads as the default", () => {
    const fresh = read_voice();
    write_voice("cedar");
    const written = read_voice();
    localStorage.setItem("otis_dio_voice", "nightingale");
    const unknown = read_voice();

    expect({ fresh, written, unknown }).toEqual({ fresh: "marin", written: "cedar", unknown: "marin" });
  });

  test("The voice tone prompt is the person's own: a fresh install reads the authored tuning, a written text reads back as written, an empty text is a text of its own, and a reset brings the authored tuning back", () => {
    const fresh = read_voice_tone_prompt();
    write_voice_tone_prompt("Tone: brisk.");
    const written = read_voice_tone_prompt();
    write_voice_tone_prompt("");
    const emptied = read_voice_tone_prompt();
    reset_voice_tone_prompt();
    const reset = read_voice_tone_prompt();

    expect({ fresh, written, emptied, reset, authored_starts_with: authored_voice_tone_prompt.slice(0, 13) }).toEqual({
      fresh: authored_voice_tone_prompt,
      written: "Tone: brisk.",
      emptied: "",
      reset: authored_voice_tone_prompt,
      authored_starts_with: "Voice Affect:",
    });
  });

  test("On the Appearance page the tone prompt field commits when it is left, the sample then carries the person's instructions, an emptied field sends none, and Reset refills the field with the authored tuning", async () => {
    write_stored_OpenAI_API_key("sk-proj-" + "x".repeat(40));
    const bodies: Record<string, unknown>[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)) as Record<string, unknown>);
      return new Response("bytes", { status: 200, headers: { "content-type": "audio/mpeg" } });
    });
    const mount_point = create_mount_point();
    render_appearance_page(mount_point);
    const group = mount_point.querySelector<HTMLElement>(".appearance-voice") as HTMLElement;
    const prompt_group = mount_point.querySelector<HTMLElement>(".appearance-voice-tone-prompt") as HTMLElement;
    const field = prompt_group.querySelector<HTMLTextAreaElement>("#voice_tone_prompt_input") as HTMLTextAreaElement;
    const sample_button = (): HTMLButtonElement => group.querySelector<HTMLButtonElement>(".read-aloud-button") as HTMLButtonElement;
    const reset_button = Array.from(prompt_group.querySelectorAll("button")).find(
      (button) => button.textContent === UI_strings_english.appearance.voice_tone_prompt_reset,
    ) as HTMLButtonElement;
    const initial_value = field.value;

    field.value = "Tone: brisk.";
    field.dispatchEvent(new Event("change", { bubbles: true }));
    sample_button().click();
    await until(() => bodies.length === 1, "the sample with the person's prompt has been requested");

    field.value = "";
    field.dispatchEvent(new Event("change", { bubbles: true }));
    sample_button().click();
    await until(() => bodies.length === 2, "the sample without instructions has been requested");

    reset_button.click();

    expect({
      initial_value,
      with_own_prompt: bodies[0]?.instructions,
      emptied_sends_instructions: "instructions" in (bodies[1] ?? {}),
      after_reset: { field: field.value, stored: localStorage.getItem("otis_dio_voice_tone_prompt") },
    }).toEqual({
      initial_value: authored_voice_tone_prompt,
      with_own_prompt: "Tone: brisk.",
      emptied_sends_instructions: false,
      after_reset: { field: authored_voice_tone_prompt, stored: null },
    });
  });

  test("The Appearance page shows the voice choice only while an OpenAI key is stored: every voice of the model to choose from, the current one marked, and the sample slot with its own button", () => {
    const without_key = create_mount_point();
    render_appearance_page(without_key);
    const group_without_key = without_key.querySelector(".appearance-voice");

    write_stored_OpenAI_API_key("sk-proj-" + "x".repeat(40));
    write_voice("sage");
    const with_key = create_mount_point();
    render_appearance_page(with_key);
    const group = with_key.querySelector<HTMLElement>(".appearance-voice");
    const entries = Array.from(group?.querySelectorAll<HTMLButtonElement>(".dropdown-entry") ?? []);

    expect({
      group_without_key,
      offered: entries.map((entry) => entry.dataset.value),
      marked: entries.filter((entry) => entry.dataset.selected !== undefined).map((entry) => entry.dataset.value),
      shown: group?.querySelector(".dropdown-label")?.textContent,
      sample_button: group?.querySelector<HTMLButtonElement>(".read-aloud-button")?.textContent,
    }).toEqual({
      group_without_key: null,
      offered: [...speech_voices],
      marked: ["sage"],
      shown: "sage",
      sample_button: UI_strings_english.appearance.voice_sample_button,
    });
  });

  test("Choosing a voice stores it, and the sample is requested in the chosen voice with the sample sentence of the interface language, through the same request as a reading", async () => {
    write_stored_OpenAI_API_key("sk-proj-" + "x".repeat(40));
    const bodies: Record<string, unknown>[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)) as Record<string, unknown>);
      return new Response("bytes", { status: 200, headers: { "content-type": "audio/mpeg" } });
    });
    const mount_point = create_mount_point();
    render_appearance_page(mount_point);
    const group = mount_point.querySelector<HTMLElement>(".appearance-voice") as HTMLElement;

    group.querySelector<HTMLButtonElement>('.dropdown-entry[data-value="ballad"]')?.click();
    const stored = read_voice();
    group.querySelector<HTMLButtonElement>(".read-aloud-button")?.click();
    await until(() => bodies.length === 1, "the sample has been requested");

    expect({ stored, voice: bodies[0]?.voice, input: bodies[0]?.input }).toEqual({
      stored: "ballad",
      voice: "ballad",
      input: UI_strings_english.appearance.voice_sample_sentence,
    });
  });
});
