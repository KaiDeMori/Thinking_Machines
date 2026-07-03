import anthropic_models_catalog from "./anthropic_models.json";

// The verbatim Anthropic Models API response (GET /v1/models), captured with the dev helper
// list_anthropic_models. Refresh by re-running it and replacing anthropic_models.json; the
// endpoint carries no pricing.
export const available_anthropic_models = anthropic_models_catalog;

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

export function find_anthropic_model(model_id: string) {
  return available_anthropic_models.find((model) => model.id === model_id);
}
