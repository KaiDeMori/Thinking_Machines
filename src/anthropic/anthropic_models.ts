// The Anthropic models the app can address, captured as a const so the available choices
// are visible in one place (see planning/model_providers.md). This is a manual snapshot of
// what is currently offered; later it can be replaced by a live fetch through the Models
// API (the SDK's `client.models.list()` / `client.models.retrieve(id)`), hence the shape
// mirrors the fields that endpoint returns.
//
// Project-Glasswing-only models (e.g. Claude Mythos 5) are deliberately omitted — they are
// not generally available, so they are not real choices here.

export interface Anthropic_model {
  model_id: string;
  display_name: string;
  context_window_tokens: number;
  max_output_tokens: number;
  input_price_per_million_tokens_USD: number;
  output_price_per_million_tokens_USD: number;
  usage_note: string;
}

export const available_anthropic_models: Anthropic_model[] = [
  {
    model_id: "claude-fable-5",
    display_name: "Claude Fable 5",
    context_window_tokens: 1_000_000,
    max_output_tokens: 128_000,
    input_price_per_million_tokens_USD: 10,
    output_price_per_million_tokens_USD: 50,
    usage_note:
      "Most capable, most expensive; thinking is always on and behaves differently from the Opus family.",
  },
  {
    model_id: "claude-opus-4-8",
    display_name: "Claude Opus 4.8",
    context_window_tokens: 1_000_000,
    max_output_tokens: 128_000,
    input_price_per_million_tokens_USD: 5,
    output_price_per_million_tokens_USD: 25,
    usage_note: "Soki's real model — strongest reasoning, the 1M-context default.",
  },
  {
    model_id: "claude-opus-4-7",
    display_name: "Claude Opus 4.7",
    context_window_tokens: 1_000_000,
    max_output_tokens: 128_000,
    input_price_per_million_tokens_USD: 5,
    output_price_per_million_tokens_USD: 25,
    usage_note: "Previous-generation Opus.",
  },
  {
    model_id: "claude-opus-4-6",
    display_name: "Claude Opus 4.6",
    context_window_tokens: 1_000_000,
    max_output_tokens: 128_000,
    input_price_per_million_tokens_USD: 5,
    output_price_per_million_tokens_USD: 25,
    usage_note: "Older Opus.",
  },
  {
    model_id: "claude-sonnet-4-6",
    display_name: "Claude Sonnet 4.6",
    context_window_tokens: 1_000_000,
    max_output_tokens: 64_000,
    input_price_per_million_tokens_USD: 3,
    output_price_per_million_tokens_USD: 15,
    usage_note: "Best balance of speed and intelligence.",
  },
  {
    model_id: "claude-haiku-4-5",
    display_name: "Claude Haiku 4.5",
    context_window_tokens: 200_000,
    max_output_tokens: 64_000,
    input_price_per_million_tokens_USD: 1,
    output_price_per_million_tokens_USD: 5,
    usage_note: "Cheapest and fastest — the testing / eval and key-check model.",
  },
];

// The two roles the app actually binds to today. Everything else in the catalog is there so
// the choice is visible and easy to switch to. Soki proper runs on the primary model; the
// cheap model backs key validation, the M1 skeleton, and eval iteration.
export const soki_primary_model_id = "claude-opus-4-8";
export const soki_testing_model_id = "claude-haiku-4-5";

export function find_anthropic_model(model_id: string): Anthropic_model | undefined {
  return available_anthropic_models.find((model) => model.model_id === model_id);
}
