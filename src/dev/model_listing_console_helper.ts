import { fetch_available_models } from "../anthropic/anthropic_client_seam";
import { read_stored_api_key } from "../storage/technical_config_storage";
import { register_otis_console } from "./otis_console";

async function list_anthropic_models(api_key?: string): Promise<unknown[]> {
  const resolved_api_key = api_key ?? read_stored_api_key();
  if (!resolved_api_key) {
    console.warn(
      'No API key found. Save one on the technical-config page, or call otis.list_anthropic_models("sk-ant-...").',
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

function read_optional_number(source: object, field_name: string): number | null {
  const value = (source as Record<string, unknown>)[field_name];
  return typeof value === "number" ? value : null;
}

async function list_anthropic_models_abbreviated(api_key?: string): Promise<string> {
  const resolved_api_key = api_key ?? read_stored_api_key();
  if (!resolved_api_key) {
    console.warn(
      'No API key found. Save one on the technical-config page, or call otis.list_anthropic_models_abbreviated("sk-ant-...").',
    );
    return "";
  }

  const models = await fetch_available_models(resolved_api_key);

  const entries = models.map((model) => `* ${model.display_name} -> \`${model.id}\``).join("\n");
  const markdown = `# Available Anthropic models\n\n${entries}\n\n`;

  console.log(markdown);

  return markdown;
}

export function install_model_listing_console_helper(): void {
  register_otis_console({ list_anthropic_models, list_anthropic_models_abbreviated });
}
