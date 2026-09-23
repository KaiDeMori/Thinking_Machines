import { describe, it, expect } from "vitest";
import chevron_down_icon from "../../assets/icons/chevron_down.svg?raw";
import chevron_up_icon from "../../assets/icons/chevron_up.svg?raw";

import { create_turn_prompt } from "@src/pages/turn_prompt";

// innerHTML serialises the parsed icon, so a self-closing tag in the source file comes back with an explicit end tag.
function serialised(markup: string): string {
  const container = document.createElement("div");
  container.innerHTML = markup;
  return container.innerHTML;
}

const chevron_down_markup = serialised(chevron_down_icon);
const chevron_up_markup = serialised(chevron_up_icon);

function text_element_of(element: HTMLElement): HTMLElement {
  return element.querySelector<HTMLElement>(".turn-prompt-text")!;
}

function toggle_of(element: HTMLElement): HTMLButtonElement {
  return element.querySelector<HTMLButtonElement>(".turn-prompt-toggle")!;
}

describe("turn_prompt", () => {
  it("shows the prompt verbatim, collapsed, with the down chevron", () => {
    const turn_prompt = create_turn_prompt();
    turn_prompt.show_prompt("first line\nsecond line");

    expect(text_element_of(turn_prompt.element).textContent).toBe("first line\nsecond line");
    expect(turn_prompt.element.hidden).toBe(false);
    expect(turn_prompt.element.classList.contains("turn-prompt-expanded")).toBe(false);
    expect(toggle_of(turn_prompt.element).innerHTML).toBe(chevron_down_markup);
  });

  it("hides the box for an empty prompt", () => {
    const turn_prompt = create_turn_prompt();
    turn_prompt.show_prompt("");
    expect(turn_prompt.element.hidden).toBe(true);
  });

  it("expands on one toggle click and collapses on the next, switching the chevron each time", () => {
    const turn_prompt = create_turn_prompt();
    turn_prompt.show_prompt("a prompt");
    const toggle = toggle_of(turn_prompt.element);

    toggle.click();
    expect(turn_prompt.element.classList.contains("turn-prompt-expanded")).toBe(true);
    expect(toggle.innerHTML).toBe(chevron_up_markup);

    toggle.click();
    expect(turn_prompt.element.classList.contains("turn-prompt-expanded")).toBe(false);
    expect(toggle.innerHTML).toBe(chevron_down_markup);
  });

  it("collapses an expanded box when the next prompt is shown", () => {
    const turn_prompt = create_turn_prompt();
    turn_prompt.show_prompt("a prompt");
    toggle_of(turn_prompt.element).click();

    turn_prompt.show_prompt("other");
    expect(turn_prompt.element.classList.contains("turn-prompt-expanded")).toBe(false);
    expect(toggle_of(turn_prompt.element).innerHTML).toBe(chevron_down_markup);
  });

  it("keeps markup and markdown in the prompt as literal text", () => {
    const turn_prompt = create_turn_prompt();
    turn_prompt.show_prompt("<b>x</b> **y**");

    const text_element = text_element_of(turn_prompt.element);
    expect(text_element.textContent).toBe("<b>x</b> **y**");
    expect(text_element.querySelector("b")).toBeNull();
    expect(text_element.querySelector("strong")).toBeNull();
  });

  it("gives the toggle the button type and no tooltip", () => {
    const toggle = toggle_of(create_turn_prompt().element);
    expect(toggle.type).toBe("button");
    expect(toggle.hasAttribute("title")).toBe(false);
  });
});
