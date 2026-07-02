import anthropic_models_catalog from "./anthropic_models.json";

// The verbatim Anthropic Models API response (GET /v1/models), captured with the dev helper
// list_anthropic_models. Refresh by re-running it and replacing anthropic_models.json; the
// endpoint carries no pricing.
export const available_anthropic_models = anthropic_models_catalog;

export const otis_primary_model_id = "claude-sonnet-4-6";
export const otis_testing_model_id = "claude-haiku-4-5-20251001";
export const otis_quick_haiku_model_id = "claude-haiku-4-5-20251001";

export function find_anthropic_model(model_id: string) {
  return available_anthropic_models.find((model) => model.id === model_id);
}
