const artificial_thinking_delay_milliseconds = 5_000;

export async function apply_artificial_thinking_delay(): Promise<void> {
  if (!import.meta.env.DEV) return;
  await new Promise((resolve) => setTimeout(resolve, artificial_thinking_delay_milliseconds));
}
