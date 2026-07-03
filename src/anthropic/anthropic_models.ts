import type Anthropic from "@anthropic-ai/sdk";

/**
 * The only place models are selected — edited by hand.
 *
 * otis_model runs the main conversation turn and onboarding: 
 * Opus in production, Sonnet in testing and development. 
 * auxiliary_model runs the connection test and the quick thinking-time side-calls: Haiku throughout.
 *
 * - claude-opus-4-8
 * - claude-sonnet-5
 * - claude-haiku-4-5
 */
export const otis_model = "claude-sonnet-5";
export const auxiliary_model = "claude-haiku-4-5";

// The catalog fetched during the connection test, kept in memory for the session — not
// persisted. Held for later checks (e.g. on first page load); read nowhere else yet.
let remembered_anthropic_models: Anthropic.ModelInfo[] = [];

export function remember_anthropic_models(models: Anthropic.ModelInfo[]): void {
  remembered_anthropic_models = models;
}

export function get_remembered_anthropic_models(): Anthropic.ModelInfo[] {
  return remembered_anthropic_models;
}

export function missing_configured_model_ids(available_model_ids: readonly string[]): string[] {
  return [otis_model, auxiliary_model].filter(
    (id) => !available_model_ids.some((available_id) => available_id.startsWith(id)),
  );
}
