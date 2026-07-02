import { otis_testing_model_id } from "../anthropic/anthropic_models";

const artificial_thinking_delay_milliseconds = 5_000;

export async function apply_artificial_thinking_delay(model_id: string): Promise<void> {
  if (!import.meta.env.DEV) return;
  if (model_id !== otis_testing_model_id) return;
  await new Promise((resolve) => setTimeout(resolve, artificial_thinking_delay_milliseconds));
}
