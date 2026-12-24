import type Anthropic from "@anthropic-ai/sdk";

import type { Named_tool_union, Output_config, Thinking_block_binding, Thinking_config_param } from "./anthropic_types";

/**
 * The version each Otis model family runs on, edited by hand: a model update changes the family's line here and adds the version's prices in usage_analysis.ts.
 * A stored model id names its family, so a stored conversation and a stored default follow the family to its version (find_family_model). The order is the order of the model dropdowns.
 */
export const otis_model_by_family = {
  sonnet: "claude-sonnet-5-6",
  opus: "claude-opus-5-6",
  fable: "claude-fable-5-2",
} as const;

export type Otis_model_family = keyof typeof otis_model_by_family;

/**
 * Versions that the conversations stored with them keep running on, while new conversations run on the family's version.
 * The careful path for a model update that would cost a stored conversation something, such as its thinking blocks: the replaced version moves here.
 */
export const stored_only_otis_model_ids = ["claude-fable-5-1"] as const;

/**
 * The Sonnet/Opus/Fable tier: carries online tools (web_search / web_fetch). Any call that needs
 * online tools takes this type, so a Haiku-plus-online request cannot be expressed.
 */
export type Online_model_id =
  | (typeof otis_model_by_family)[Otis_model_family]
  | (typeof stored_only_otis_model_ids)[number];

/** Haiku: the thinking-time side-calls and the taxonomy proposal. No online tools. */
export type Auxiliary_model_id = "claude-haiku-4-5-20251001";

export type Model_id = Online_model_id | Auxiliary_model_id;

/**
 * otis_model and otis_reasoning_effort are the first default of the default conversation settings in technical_config_storage.ts (read_default_conversation_settings): what a fresh install starts with, edited by hand here. The Model section of the technical configuration changes the stored default from there.
 *
 * A new conversation copies the default settings and runs on its own model from then on, every request inside its turns included (conversation_turn.ts). Meet-Otis and the connection test run on the default. auxiliary_model runs the thinking-time side-calls and the taxonomy proposal: Haiku throughout, never selectable.
 */
export const otis_model: Online_model_id = otis_model_by_family.opus;
export const auxiliary_model: Auxiliary_model_id = "claude-haiku-4-5-20251001";

/**
 * The output cap for every call on otis_model: the most every Otis model generates in one request.
 * Under adaptive thinking, max_tokens bounds the thinking and the reply together, and a cap hit discards a paid reply.
 * The cap costs nothing: max_tokens does not count toward the output rate limit, and a reply that reaches the context window ends with model_context_window_exceeded.
 * The seam streams every request (stream_final_message), so the SDK's ceiling for requests without streaming does not apply.
 */
export const otis_model_max_tokens = 128_000;

/** Every model the Otis-model dropdowns offer: the model control of a conversation without turns and the Model section. */
export const selectable_otis_model_ids: readonly Online_model_id[] = Object.values(otis_model_by_family);

/** The context window that every Otis model has, in tokens. */
export const otis_model_context_window_tokens = 1_000_000;

/** The version that the family of a model id runs on; nothing for an id that names no Otis model family. */
export function find_family_model(model_id: string): Online_model_id | undefined {
  const families = Object.keys(otis_model_by_family) as Otis_model_family[];
  const family = families.find((candidate) => model_id.startsWith(`claude-${candidate}-`));
  return family === undefined ? undefined : otis_model_by_family[family];
}

/**
 * Toggle switch for the online-tools capability — edited by hand, not exposed in the UI. Gates
 * whether the online realm and its tools, the native web_search and the custom web_fetch, are ever
 * composed into the main turn, and whether the web_page kind of self_flow ever fetches a page.
 */
export const enable_online_mode = true;

/**
 * The native online tools: server-executed and dispatch-less, unlike the app's own custom tools.
 * Each is defined once, here. The main turn carries web_search_native_tool with the online realm,
 * and not web_fetch_native_tool: that one runs in the app's own requests, the fetch request of
 * the custom web_fetch (web_fetch_tool.ts) and every call_model or side-call request with
 * `online: true`, which carries online_native_tools, as the ruse_generator's audit steps do.
 */
export const web_search_native_tool: Named_tool_union = { name: "web_search", type: "web_search_20260318" };
export const web_fetch_native_tool: Named_tool_union = { name: "web_fetch", type: "web_fetch_20260318" };
export const online_native_tools: Named_tool_union[] = [web_search_native_tool, web_fetch_native_tool];

/**
 * The native code-execution tool: server-executed and dispatch-less, like the online tools. Runs
 * on every model tier (including Haiku), so nothing here restricts it to otis_model — access is
 * scoped instead by where it is composed (the conversation turn only, see conversation_turn.ts).
 */
export const code_execution_native_tools: Named_tool_union[] = [
  { name: "code_execution", type: "code_execution_20260521" },
];

export const thinking_binding_controls_beta = "thinking-binding-controls-2026-08-01";
export const thinking_prefix_mismatch_behavior: Thinking_block_binding["prefix_mismatch_behavior"] = "drop_block";

/**
 * Reasoning effort for otis_model's turns — edited by hand while tuning settings.
 * Derived from the SDK's own OutputConfig type, so only values the API actually accepts are
 * assignable here. auxiliary_model (Haiku) has no effort/thinking parameter; this does not apply
 * to it.
 *
 * - low
 * - medium
 * - high
 * - xhigh
 * - max
 */
export type Otis_reasoning_effort = NonNullable<Output_config["effort"]>;
export const otis_reasoning_effort: Otis_reasoning_effort = "high";

/**
 * Every reasoning effort the effort dropdown offers — every member of Otis_reasoning_effort,
 * written out by hand since a union has no runtime form.
 */
export const selectable_reasoning_efforts: readonly Otis_reasoning_effort[] = [
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
];

/**
 * Thinking mode for otis_model's turns — edited by hand while tuning settings.
 * Derived from the SDK's own ThinkingConfigParam type, minus "enabled" (a fixed budget_tokens),
 * which the API rejects on Sonnet 5.
 *
 * - adaptive
 * - disabled
 */
export type Otis_thinking_type = Exclude<Thinking_config_param["type"], "enabled">;
export const otis_thinking_type: Otis_thinking_type = "adaptive";

/**
 * Thinking display for every thinking-capable call — always sent explicitly, never left to the
 * API's own default, so a future change to that default cannot silently change what this app
 * shows or stores. Derived from the SDK's own adaptive-mode display field.
 *
 * - summarized
 * - omitted
 */
type Adaptive_thinking_config = Extract<Thinking_config_param, { type: "adaptive" }>;
export type Otis_thinking_display = NonNullable<Adaptive_thinking_config["display"]>;
export const otis_thinking_display: Otis_thinking_display = "omitted";

/**
 * The one place a thinking config object is built, for otis_model's own turns and for the
 * ruse_generator's call_model steps alike. Display only applies — and is only valid — alongside
 * "adaptive", never "disabled", so this is also the one place that distinction is handled.
 */
export function otis_thinking_config(thinking_type: Otis_thinking_type): Thinking_config_param {
  return thinking_type === "adaptive"
    ? { type: "adaptive", display: otis_thinking_display }
    : { type: "disabled" };
}

/**
 * The thinking config for the calls that replay a transcript — the conversation turn and
 * meet-Otis. The binding rides only on the adaptive configuration, the one that produces thinking
 * blocks; otis_thinking_config itself stays as it is for call_model. A replayed thinking block
 * whose prefix changed anyway is dropped and reported rather than rejected, so a persona or
 * tool-description edit between deploys degrades a continued conversation once instead of failing
 * it, and the behaviour is the same on an enforced and an unenforced organisation.
 */
export function otis_conversation_thinking_config(thinking_type: Otis_thinking_type): Thinking_config_param {
  const config = otis_thinking_config(thinking_type);
  return config.type === "adaptive"
    ? { ...config, block_binding: { prefix_mismatch_behavior: thinking_prefix_mismatch_behavior } }
    : config;
}

// The catalog fetched during the connection test, kept in memory for the session only — not persisted across reloads.
let remembered_anthropic_models: Anthropic.ModelInfo[] = [];

export function remember_anthropic_models(models: Anthropic.ModelInfo[]): void {
  remembered_anthropic_models = models;
}

export function get_remembered_anthropic_models(): Anthropic.ModelInfo[] {
  return remembered_anthropic_models;
}

/**
 * The label a model is shown by: its display_name from the catalog with a leading "Claude " removed,
 * "Fable 5.1" for "Claude Fable 5.1"; the id itself while the catalog holds no entry for it. A
 * catalog id may carry a date suffix, so an entry whose id starts with the model id counts, as
 * missing_configured_model_ids reads them.
 */
export function model_label(model_id: string, models: readonly Anthropic.ModelInfo[]): string {
  const entry = models.find((model) => model.id === model_id) ?? models.find((model) => model.id.startsWith(model_id));
  if (entry === undefined) return model_id;
  return entry.display_name.replace(/^Claude /, "");
}

export function missing_configured_model_ids(
  configured_model_ids: readonly Model_id[],
  available_model_ids: readonly string[],
): string[] {
  return configured_model_ids.filter(
    (id) => !available_model_ids.some((available_id) => available_id.startsWith(id)),
  );
}
