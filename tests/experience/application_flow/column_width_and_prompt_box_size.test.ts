import "fake-indexeddb/auto";

import { clean_up_after_the_test, open_conversation_through_router, prepare_a_fresh_browser } from "./helpers";

beforeEach(prepare_a_fresh_browser);

afterEach(clean_up_after_the_test);

function wide_column_attribute_is_set(): boolean {
  return document.documentElement.hasAttribute("data-wide-column");
}

describe("Column width and prompt box size", () => {
  test("`otis_dio_wide_column` and `otis_dio_prompt_box_maximized` apply on Conversation start and the Conversation only", async () => {
    // The preferences are written raw under their stored names, so a renamed key fails here.
    localStorage.setItem("otis_dio_wide_column", "true");
    localStorage.setItem("otis_dio_prompt_box_maximized", "true");
    const { navigate } = await open_conversation_through_router();
    // Each effect is read on its own, so that one preference cannot stand in for the other.
    const effects_of_both_preferences = () => ({
      wide_column: wide_column_attribute_is_set(),
      maximized_prompt_box: document.querySelector(".prompt-box-maximized") !== null,
    });

    const on_the_conversation = effects_of_both_preferences();
    navigate({ name: "conversation_start" });
    const on_conversation_start = effects_of_both_preferences();
    navigate({ name: "home" });

    expect({ on_the_conversation, on_conversation_start, on_home: effects_of_both_preferences() }).toEqual({
      on_the_conversation: { wide_column: true, maximized_prompt_box: true },
      on_conversation_start: { wide_column: true, maximized_prompt_box: true },
      on_home: { wide_column: false, maximized_prompt_box: false },
    });
  });
});
