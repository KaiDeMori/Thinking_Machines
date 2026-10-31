import { interpret_OpenAI_connection_failure, type OpenAI_connection_outcome } from "./openai_connection_outcome";

export const OpenAI_API_origin = "https://api.openai.com";

/**
 * The acceptance check and nothing more: OpenAI answers the model listing with 200 on an accepted key and
 * 401 on a rejected one. Every other problem with a key, a missing permission or a blocked endpoint, surfaces
 * at the request that needs it. Plain fetch, as every call of this seam: no SDK stands between the app and OpenAI.
 */
export async function verify_OpenAI_API_key_connection(api_key: string): Promise<OpenAI_connection_outcome> {
  let response: Response;
  try {
    response = await fetch(`${OpenAI_API_origin}/v1/models`, {
      headers: { authorization: `Bearer ${api_key}` },
    });
  } catch (caught_error) {
    return interpret_OpenAI_connection_failure({
      http_status: null,
      detail: caught_error instanceof Error ? caught_error.message : String(caught_error),
    });
  }
  if (response.ok) return { status: "connection_ok" };
  return interpret_OpenAI_connection_failure({ http_status: response.status, detail: await response.text() });
}
