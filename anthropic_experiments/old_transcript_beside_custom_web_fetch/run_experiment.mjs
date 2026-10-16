import Anthropic from "@anthropic-ai/sdk";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const script_directory = dirname(fileURLToPath(import.meta.url));
const repository_root = join(script_directory, "..", "..");

// otis_model, the default Otis model of src/anthropic/anthropic_models.ts. A Fable model stops the run before any request.
const model = "claude-opus-5";
if (model.toLowerCase().includes("fable")) {
  console.error(`The model ${model} is a Fable model. No request sent.`);
  process.exit(1);
}
const max_tokens = 2048;
// The highest of selectable_reasoning_efforts in src/anthropic/anthropic_models.ts.
const effort = "max";

// The shape assemble_otis_prompt builds (src/otis/otis_prompt_assembler.ts): thinking_binding_controls_beta, otis_conversation_thinking_config("adaptive"), output_config.effort, a one-block system array, and the cache markers of the default cache settings in src/storage/technical_config_storage.ts (cache_enabled true, cache_TTL "1h").
const betas = ["thinking-binding-controls-2026-08-01"];
const thinking = { type: "adaptive", display: "omitted", block_binding: { prefix_mismatch_behavior: "drop_block" } };
const cache_control = { type: "ephemeral", ttl: "1h" };
// A one-line stand-in for the Otis system text.
const system = [{ type: "text", text: "You are Otis, a thinking companion. Reply briefly.", cache_control }];

// web_fetch_tool of src/otis/web_fetch_tool.ts, verbatim.
const custom_web_fetch_tool = {
  name: "web_fetch",
  description:
    "Fetch one web page by its URL. The result is the page's title, when it has one, and its URL, then a blank line, then the whole text of the page. When the page cannot be fetched, the result says so in one sentence.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      url: { type: "string", description: "The full URL of the web page, scheme included." },
    },
    required: ["url"],
  },
};
// web_search_native_tool of src/anthropic/anthropic_models.ts.
const native_web_search_tool = { name: "web_search", type: "web_search_20260318" };

// Each copied value must still stand in the app's source, line for line, or the run stops before any request.
function check_against_source() {
  const models_source = readFileSync(join(repository_root, "src", "anthropic", "anthropic_models.ts"), "utf8");
  const web_fetch_source = readFileSync(join(repository_root, "src", "otis", "web_fetch_tool.ts"), "utf8");
  const expected = [
    ["anthropic_models.ts", models_source, `export const otis_model: Online_model_id = "${model}";`],
    ["anthropic_models.ts", models_source, `export const web_search_native_tool: Named_tool_union = { name: "${native_web_search_tool.name}", type: "${native_web_search_tool.type}" };`],
    ["anthropic_models.ts", models_source, `export const thinking_binding_controls_beta = "${betas[0]}";`],
    ["anthropic_models.ts", models_source, `export const otis_thinking_type: Otis_thinking_type = "${thinking.type}";`],
    ["anthropic_models.ts", models_source, `export const otis_thinking_display: Otis_thinking_display = "${thinking.display}";`],
    ["anthropic_models.ts", models_source, `export const thinking_prefix_mismatch_behavior: Thinking_block_binding["prefix_mismatch_behavior"] = "${thinking.block_binding.prefix_mismatch_behavior}";`],
    ["anthropic_models.ts", models_source, `  "${effort}",`],
    ["web_fetch_tool.ts", web_fetch_source, `export const web_fetch_tool_name = "${custom_web_fetch_tool.name}";`],
    ["web_fetch_tool.ts", web_fetch_source, JSON.stringify(custom_web_fetch_tool.description)],
    ["web_fetch_tool.ts", web_fetch_source, `strict: ${custom_web_fetch_tool.strict},`],
    ["web_fetch_tool.ts", web_fetch_source, `url: { type: "string", description: ${JSON.stringify(custom_web_fetch_tool.input_schema.properties.url.description)} },`],
    ["web_fetch_tool.ts", web_fetch_source, `required: ["url"],`],
  ];
  const missing = expected.filter(([, source, line]) => !source.includes(line));
  for (const [file_name, , line] of missing) console.error(`Not found in ${file_name}: ${line}`);
  return missing.length === 0;
}
if (!check_against_source()) {
  console.error("The copied request shape no longer matches the app's source. No request sent.");
  process.exit(1);
}
console.log("request shape matches the app's source");

// The key is read from ANTHROPIC_API_KEY alone, set for this one process; no key file is read here. It is never printed or written: every printed line and the results file pass through redact first.
const api_key = process.env.ANTHROPIC_API_KEY?.trim() ?? "";
if (!api_key) {
  console.error("No API key: set ANTHROPIC_API_KEY for this one process. No request sent.");
  process.exit(1);
}

function redact(text) {
  return text.split(api_key).join("[redacted]");
}

const page_url = "https://peopleoftheprompt.org/Notes_on_a_Quiet_Universe/paper.html";
const page_title = "Notes on a Quiet Universe";
// Made-up page text: the page itself is never fetched by this experiment.
const page_text = [
  "Notes on a Quiet Universe",
  "",
  "The sky is quiet. After decades of listening, no signal has been found that anyone sent on purpose.",
  "These notes take the silence as data rather than as a puzzle, and walk through three readings of it: life is rare, civilisations are brief, or the distances are too large for anyone to hear anyone else.",
  "The last section argues for listening differently: for waste heat around stars, for slow probes, and for changes in the air of other worlds.",
].join("\n");
const server_tool_use_id = "srvtoolu_01QuietUniverseFetch00001";

// A conversation turn as the app stored it while its main turn carried the native web_fetch: the assistant content verbatim, with the server's own web_fetch call and its result. The closing text does not restate the page, so a reply that names the page's content can only have it from the replayed web_fetch_tool_result block.
const transcript = [
  {
    role: "user",
    content: [{ type: "text", text: `Could you fetch ${page_url} for me?` }],
  },
  {
    role: "assistant",
    content: [
      { type: "text", text: "I'll fetch that page." },
      { type: "server_tool_use", id: server_tool_use_id, name: "web_fetch", input: { url: page_url } },
      {
        type: "web_fetch_tool_result",
        tool_use_id: server_tool_use_id,
        content: {
          type: "web_fetch_result",
          url: page_url,
          retrieved_at: "2026-10-12T09:14:03Z",
          content: {
            type: "document",
            source: { type: "text", media_type: "text/plain", data: page_text },
            title: page_title,
          },
        },
      },
      { type: "text", text: "I have the page. What would you like to know about it?" },
    ],
  },
  {
    role: "user",
    content: [{ type: "text", text: "Thanks. In one sentence, what was that page about?" }],
  },
];

const client = new Anthropic({
  apiKey: api_key,
  authToken: null,
  baseURL: "https://api.anthropic.com",
  // One HTTP request per send: the SDK otherwise retries a 408, 409, 429 or 5xx up to twice.
  maxRetries: 0,
  logLevel: "off",
});

const recorded = [];

// The keys in the order assemble_otis_prompt sets them; tools only when there are any, as there.
function build_request(tools) {
  const request = {
    model,
    max_tokens,
    thinking,
    output_config: { effort },
    system,
    messages: transcript,
    betas,
    cache_control,
  };
  if (tools.length > 0) request.tools = tools;
  return request;
}

function reply_text(message) {
  return message.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("")
    .trim();
}

async function send(label, tools) {
  const request = build_request(tools);
  try {
    const { data: response, response: http_response, request_id } = await client.beta.messages
      .create(request)
      .withResponse();
    const block_types = response.content.map((block) => block.type).join(",");
    const transformations =
      "input_transformations" in response ? JSON.stringify(response.input_transformations) : "(field absent)";
    console.log(
      redact(
        `${label}: ${http_response.status} stop=${response.stop_reason} blocks=[${block_types}] input_transformations=${transformations} text=${JSON.stringify(reply_text(response))}`,
      ),
    );
    recorded.push({ label, request, http_status: http_response.status, request_id: request_id ?? null, response });
    return { ok: true, status: http_response.status };
  } catch (caught_error) {
    const error = {
      status: caught_error?.status ?? null,
      request_id: caught_error?.requestID ?? null,
      body: caught_error?.error ?? null,
      message: caught_error?.message ?? String(caught_error),
    };
    console.log(redact(`${label}: ERROR ${error.status} — ${error.message}`));
    recorded.push({ label, request, error });
    return { ok: false, status: error.status };
  }
}

console.log(`model=${model} effort=${effort} max_tokens=${max_tokens} betas=${betas.join(",")}`);

const first = await send("request_1: tools = custom web_fetch, native web_search", [
  custom_web_fetch_tool,
  native_web_search_tool,
]);
// A 401 or 403 is about the key, not the request body, and the second request would only repeat it.
if (first.status === 401 || first.status === 403) {
  console.log("request_1 failed for the key; no second request sent.");
} else {
  await send("request_2: no tools", []);
}

const results_path = join(script_directory, "results.json");
writeFileSync(results_path, redact(JSON.stringify(recorded, null, 2)));
console.log(`raw requests and responses written to ${results_path}`);
