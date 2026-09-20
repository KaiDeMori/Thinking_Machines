import Anthropic from "@anthropic-ai/sdk";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const script_directory = dirname(fileURLToPath(import.meta.url));
const key_file_path = join(script_directory, "api_key.local");

const model = process.argv[2] ?? "claude-fable-5-1";
const default_effort = process.argv[3] ?? "low";
const binding_beta = "thinking-binding-controls-2026-08-01";
const max_tokens = 2048;

// Phrased as an ordinary companion exchange: a first draft that announced itself as an API experiment was refused outright as reasoning extraction, before any output.
// The questions ask for a factorisation rather than a lookup: a plain product was answered without any thinking block, even at effort high, leaving nothing to bind.
const system_prompt_v1 =
  "You are Otis, a thinking companion. The person is practising mental arithmetic with you. Reply as briefly as you can.";
const system_prompt_v2 = `${system_prompt_v1} Keep it short.`;

const tool_v1 = {
  name: "person_information_write",
  description: "Replace the notes on this person with the given text.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    properties: { text: { type: "string" } },
    required: ["text"],
  },
};
const tool_v2 = { ...tool_v1, description: `${tool_v1.description} Never call it during this experiment.` };

function recall_message(person_information) {
  return {
    role: "assistant",
    content: `<my_notes_on_this_person>\n\n# Who I'm thinking with\n\n${person_information}\n\n</my_notes_on_this_person>\n\n<my_notebook_pages>\n\n(empty — nothing written here yet)\n\n</my_notebook_pages>`,
  };
}
const recall_v1 = recall_message("(empty — nothing written here yet)");
const recall_v2 = recall_message("Likes trains. Asked about prime numbers.");

const user_1 = { role: "user", content: "Is 391 prime? If not, which two primes multiply to it?" };
const user_2 = { role: "user", content: "Same question for 589." };

function read_api_key() {
  const from_environment = process.env.ANTHROPIC_API_KEY?.trim();
  if (from_environment) return from_environment;
  if (existsSync(key_file_path)) return readFileSync(key_file_path, "utf8").trim();
  return "";
}

const api_key = read_api_key();
if (!api_key) {
  console.error("No API key: set ANTHROPIC_API_KEY or write api_key.local beside this script.");
  process.exit(1);
}
const client = new Anthropic({ apiKey: api_key });

const recorded_responses = [];

function thinking_config(binding) {
  const config = { type: "adaptive", display: "omitted" };
  if (binding) config.block_binding = { prefix_mismatch_behavior: binding };
  return config;
}

/**
 * One request in the app's shape. `binding` is "drop_block", "error", or null; the beta header
 * travels only with a binding value, so the null case shows what an unenforced organisation
 * sees today.
 */
async function send(label, { system, tools, messages, binding, effort }) {
  const request = {
    model,
    max_tokens,
    thinking: thinking_config(binding),
    output_config: { effort },
    tool_choice: { type: "none" },
    system: [{ type: "text", text: system }],
    tools,
    messages,
  };
  if (binding) request.betas = [binding_beta];
  try {
    const response = await client.beta.messages.create(request);
    const block_types = response.content.map((block) => block.type).join(",");
    const transformations =
      "input_transformations" in response
        ? JSON.stringify(response.input_transformations)
        : "(field absent)";
    console.log(
      `${label}: 200 stop=${response.stop_reason} blocks=[${block_types}] text=${JSON.stringify(reply_text(response))} input_transformations=${transformations} usage=in${response.usage.input_tokens}/out${response.usage.output_tokens}`,
    );
    recorded_responses.push({ label, request: describe_request(request), response: truncate_signatures(response) });
    return { ok: true, response };
  } catch (caught_error) {
    const status = caught_error?.status ?? "no status";
    const message = caught_error?.message ?? String(caught_error);
    console.log(`${label}: ERROR ${status} — ${message}`);
    recorded_responses.push({ label, request: describe_request(request), error: { status, message } });
    return { ok: false, status, message };
  }
}

function reply_text(response) {
  return response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("")
    .trim();
}

function describe_request(request) {
  return {
    betas: request.betas ?? null,
    thinking: request.thinking,
    effort: request.output_config.effort,
    system: request.system[0].text,
    tool_description: request.tools[0].description,
    messages: request.messages.map((message) =>
      typeof message.content === "string"
        ? { role: message.role, content: message.content }
        : { role: message.role, content: message.content.map((block) => block.type) },
    ),
  };
}

function truncate_signatures(response) {
  return {
    ...response,
    content: response.content.map((block) =>
      block.type === "thinking" && typeof block.signature === "string"
        ? { ...block, signature: `${block.signature.slice(0, 24)}… (${block.signature.length} chars)` }
        : block,
    ),
  };
}

function has_signed_thinking_block(response) {
  return response.content.some((block) => block.type === "thinking" && typeof block.signature === "string");
}

// The first request of a case; retried once at a higher effort when the model thought nothing, since an unsigned reply binds nothing.
async function first_request(label, { system, tools, messages }) {
  const first = await send(label, { system, tools, messages, binding: "drop_block", effort: default_effort });
  if (first.ok && has_signed_thinking_block(first.response)) return first.response;
  if (first.ok) {
    console.log(`${label}: no signed thinking block at effort ${default_effort}; retrying at high`);
    const retry = await send(`${label} (retry)`, { system, tools, messages, binding: "drop_block", effort: "high" });
    if (retry.ok && has_signed_thinking_block(retry.response)) return retry.response;
  }
  return null;
}

async function run_case(name, build_second_request, second_request_variants) {
  console.log(`\n== case ${name} ==`);
  const first = await first_request(`${name} / first`, {
    system: system_prompt_v1,
    tools: [tool_v1],
    messages: [recall_v1, user_1],
  });
  if (!first) {
    console.log(`${name}: void — no signed thinking block to replay`);
    return;
  }
  const replayed_reply = { role: "assistant", content: first.content };
  for (const variant of second_request_variants) {
    await send(`${name} / second [${variant.label}]`, {
      ...build_second_request(replayed_reply),
      binding: variant.binding,
      effort: default_effort,
    });
  }
}

const enforced_only = [{ label: "drop_block", binding: "drop_block" }];
const all_variants = [
  { label: "drop_block", binding: "drop_block" },
  { label: "error", binding: "error" },
  { label: "no beta", binding: null },
];

console.log(`model=${model} effort=${default_effort} max_tokens=${max_tokens}`);

await run_case(
  "control",
  (replayed_reply) => ({ system: system_prompt_v1, tools: [tool_v1], messages: [recall_v1, user_1, replayed_reply, user_2] }),
  enforced_only,
);

await run_case(
  "rebuild_recall",
  (replayed_reply) => ({ system: system_prompt_v1, tools: [tool_v1], messages: [recall_v2, user_1, replayed_reply, user_2] }),
  all_variants,
);

await run_case(
  "append_recall",
  (replayed_reply) => ({ system: system_prompt_v1, tools: [tool_v1], messages: [recall_v1, user_1, replayed_reply, recall_v2, user_2] }),
  enforced_only,
);

await run_case(
  "system_changed",
  (replayed_reply) => ({ system: system_prompt_v2, tools: [tool_v1], messages: [recall_v1, user_1, replayed_reply, user_2] }),
  enforced_only,
);

await run_case(
  "tool_changed",
  (replayed_reply) => ({ system: system_prompt_v1, tools: [tool_v2], messages: [recall_v1, user_1, replayed_reply, user_2] }),
  enforced_only,
);

const results_path = join(script_directory, `results_${model}.json`);
writeFileSync(results_path, JSON.stringify(recorded_responses, null, 2));
console.log(`\nraw responses written to ${results_path}`);
