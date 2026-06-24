import { fetch_available_models } from "../anthropic/anthropic_client_seam";
import { read_stored_api_key } from "../storage/technical_config_storage";

// Dev-console convenience: list the models the API key can actually reach, live from the
// Anthropic Models API, and dump them to the console. Installed on window only in dev (see
// main.ts), so it never ships in a build.
//
// Usage, in the browser dev tools while the dev server is running:
//   await list_anthropic_models()             — uses the key saved on the technical-config page
//   await list_anthropic_models("sk-ant-...") — uses the key you pass
//
// Note: the Models API reports context window (max_input_tokens) and capabilities, but not
// pricing — pricing lives in the model docs / anthropic_models.ts.
async function list_anthropic_models(api_key?: string): Promise<unknown[]> {
  const resolved_api_key = api_key ?? read_stored_api_key();
  if (!resolved_api_key) {
    console.warn(
      'No API key found. Save one on the technical-config page, or call list_anthropic_models("sk-ant-...").',
    );
    return [];
  }

  const models = await fetch_available_models(resolved_api_key);

  console.log(JSON.stringify(models, null, 2));
  console.table(
    models.map((model) => ({
      id: model.id,
      display_name: model.display_name,
      context_window_tokens: read_optional_number(model, "max_input_tokens"),
      max_output_tokens: read_optional_number(model, "max_tokens"),
    })),
  );

  return models;
}

// The context-window/output fields are newer than the SDK's typed ModelInfo, so read them
// defensively from the raw object rather than asserting a shape that may not be typed yet.
function read_optional_number(source: object, field_name: string): number | null {
  const value = (source as Record<string, unknown>)[field_name];
  return typeof value === "number" ? value : null;
}

export function install_model_listing_console_helper(): void {
  Object.assign(window, { list_anthropic_models });
}
