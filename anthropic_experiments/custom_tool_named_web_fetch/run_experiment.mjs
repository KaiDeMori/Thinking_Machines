import Anthropic from "@anthropic-ai/sdk";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const script_directory = dirname(fileURLToPath(import.meta.url));
// The key is read from the environment, then from api_key.local beside this script, then from the one the refusal probe keeps. It is never printed or written.
const key_file_paths = [
  join(script_directory, "api_key.local"),
  join(script_directory, "..", "fable_refusal_source", "api_key.local"),
];

const model = process.argv[2] ?? "claude-fable-5-1";
const max_tokens = 300;

const user_message = {
  role: "user",
  content: "Please fetch https://peopleoftheprompt.org/Notes_on_a_Quiet_Universe/paper.html and tell me its title.",
};

function custom_tool(name, strict) {
  const tool = {
    name,
    description: "Fetches a web page by its URL and returns its text.",
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: { url: { type: "string" } },
      required: ["url"],
    },
  };
  if (strict) tool.strict = true;
  return tool;
}

function read_api_key() {
  const from_environment = process.env.ANTHROPIC_API_KEY?.trim();
  if (from_environment) return from_environment;
  for (const key_file_path of key_file_paths) {
    if (existsSync(key_file_path)) return readFileSync(key_file_path, "utf8").trim();
  }
  return "";
}

const api_key = read_api_key();
if (!api_key) {
  console.error("No API key: set ANTHROPIC_API_KEY or write api_key.local beside this script.");
  process.exit(1);
}
const client = new Anthropic({ apiKey: api_key });

const recorded = [];

async function send(label, tool) {
  const request = { model, max_tokens, tools: [tool], messages: [user_message] };
  try {
    const response = await client.messages.create(request);
    const block_types = response.content.map((block) => block.type).join(",");
    console.log(`${label}: 200 stop=${response.stop_reason} blocks=[${block_types}]`);
    recorded.push({ label, request, response });
    return { ok: true, response };
  } catch (caught_error) {
    const error = {
      status: caught_error?.status ?? null,
      request_id: caught_error?.requestID ?? null,
      body: caught_error?.error ?? null,
      message: caught_error?.message ?? String(caught_error),
    };
    console.log(`${label}: ERROR ${error.status} — ${error.message}`);
    recorded.push({ label, request, error });
    return { ok: false, error };
  }
}

console.log(`model=${model} max_tokens=${max_tokens}`);

const first = await send("request_1: custom tool named web_fetch", custom_tool("web_fetch", false));
// The second request runs only when the first reached the model (200) or was rejected as a request (400). Any other failure, such as a 401 for the key, says nothing about the name, so the run stops there.
if (first.ok) {
  await send("request_2: custom tool named web_fetch, strict: true", custom_tool("web_fetch", true));
} else if (first.error.status === 400) {
  await send("request_2: custom tool named fetch_web_page", custom_tool("fetch_web_page", false));
} else {
  console.log("request_1 failed with a status other than 400; no second request sent.");
}

const results_path = join(script_directory, "results.json");
writeFileSync(results_path, JSON.stringify(recorded, null, 2));
console.log(`raw requests and responses written to ${results_path}`);
