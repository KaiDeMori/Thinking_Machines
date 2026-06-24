import anthropic_models_catalog from "./anthropic_models.json";

// The catalog is the verbatim Anthropic Models API response (GET /v1/models), captured with
// the dev-console helper (list_anthropic_models — see ../dev/model_listing_console_helper.ts).
// Using the real metadata means no hand-maintained mirror to drift; refresh it by re-running
// the helper and replacing anthropic_models.json. Pricing is intentionally absent — it is
// not part of this endpoint.
export const available_anthropic_models = anthropic_models_catalog;

// The app's config is just a model id that exists in the catalog above. Soki proper runs on
// the primary model; the cheap model backs key validation, the M1 skeleton, and eval
// iteration. The ids are written exactly as the catalog lists them so lookups resolve.
export const soki_primary_model_id = "claude-sonnet-4-6";
export const soki_testing_model_id = "claude-haiku-4-5-20251001";

export function find_anthropic_model(model_id: string) {
  return available_anthropic_models.find((model) => model.id === model_id);
}
