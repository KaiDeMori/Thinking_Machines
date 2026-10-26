import { create_blank_screen } from "@src/thinking_visuals/visuals/blank_screen";
import { clean_up_after_the_test, prepare_a_fresh_browser, track } from "./helpers";

beforeEach(prepare_a_fresh_browser);

afterEach(clean_up_after_the_test);

describe("The worlds", () => {
  test("The colour of `blank_screen` is stored as the preference `otis_dio_blank_screen_color`.", () => {
    const visual = track(create_blank_screen());
    document.body.append(visual.element);
    const input = visual.element.querySelector<HTMLInputElement>("input[type=color]")!;
    input.value = "#ff8800";
    input.dispatchEvent(new Event("change", { bubbles: true }));
    expect(localStorage.getItem("otis_dio_blank_screen_color")).toBe("#ff8800");
  });
});
