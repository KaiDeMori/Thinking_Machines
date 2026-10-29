import { context_window_bar_state_of } from "@src/ui/context_window_bar";

describe("Context window bar", () => {
  test("A page's total is its request size less the turn before, its tools the request's growth across its rounds, and its messages the rest.", () => {
    expect(
      context_window_bar_state_of(
        [
          { request_tokens: 9_200, first_round_request_tokens: 9_200, round_count: 1 },
          { request_tokens: 31_000, first_round_request_tokens: 12_400, round_count: 4 },
          { request_tokens: 58_000, first_round_request_tokens: 33_100, round_count: 3 },
        ],
        200_000,
      ),
    ).toEqual({
      pages: [
        { total_tokens: 9_200, message_tokens: 9_200, tool_tokens: 0, round_count: 1 },
        { total_tokens: 21_800, message_tokens: 3_200, tool_tokens: 18_600, round_count: 4 },
        { total_tokens: 27_000, message_tokens: 2_100, tool_tokens: 24_900, round_count: 3 },
      ],
      used_tokens: 58_000,
      window_tokens: 200_000,
    });
  });

  test("A turn without a request size is skipped, and a conversation without a sized turn has no state.", () => {
    expect({
      skipped: context_window_bar_state_of([{}, { request_tokens: 5_000 }], 200_000)?.pages.length,
      none: context_window_bar_state_of([{}, {}], 200_000),
    }).toEqual({ skipped: 1, none: null });
  });
});
