import Anthropic from "@anthropic-ai/sdk";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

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

// The key is read from ANTHROPIC_API_KEY alone, set for this one process; no key file is read here. It is never printed or written: every printed line and the results file pass through redact first. Without it the run stops after the move, before any request.
const api_key = process.env.ANTHROPIC_API_KEY?.trim() ?? "";

function redact(text) {
  return api_key === "" ? text : text.split(api_key).join("[redacted]");
}

function print(text) {
  console.log(redact(text));
}

function stop(text) {
  console.error(redact(text));
  process.exit(1);
}

// The app's own modules run here as they stand, TypeScript and all. Two things Vite does for them are done here instead: an import without a file extension resolves to the .ts file it names, and import.meta.env holds MODE "test", the mode Vitest runs in. Without that value the import of the upgrade handler fails before any of it runs: otis_log.ts reads import.meta.env.MODE when it loads, and the handler reaches otis_log.ts through web_fetch_tool.ts and call_model.ts. Under MODE "test" the logs read no browser storage, and loading the modules touches no browser global.
registerHooks({
  resolve(specifier, context, next_resolve) {
    const parent_URL = context.parentURL ?? "";
    if (parent_URL.endsWith(".ts") && /^\.\.?\//.test(specifier) && !/\.[A-Za-z0-9]+$/.test(specifier)) {
      const candidate = new URL(`${specifier}.ts`, parent_URL);
      if (existsSync(fileURLToPath(candidate))) return { url: candidate.href, shortCircuit: true };
    }
    return next_resolve(specifier, context);
  },
  load(url, context, next_load) {
    if (!url.startsWith("file:") || !url.endsWith(".ts")) return next_load(url, context);
    const source = stripTypeScriptTypes(readFileSync(fileURLToPath(url), "utf8"));
    // On the first line, so every line number of the module stays as it is.
    return { format: "module", source: `import.meta.env = { MODE: "test" }; ${source}`, shortCircuit: true };
  },
});

function import_app_module(relative_path) {
  return import(pathToFileURL(join(repository_root, ...relative_path.split("/"))).href);
}

// The in-memory IndexedDB the app's tests use, so the upgrade runs on no browser's data.
await import("fake-indexeddb/auto");
const { install_native_fetch_pair_upgrade_handler } = await import_app_module("src/storage/native_fetch_pair_upgrade.ts");
const indexed_db = await import_app_module("src/storage/indexed_db.ts");
const anthropic_models = await import_app_module("src/anthropic/anthropic_models.ts");
const { web_fetch_tool } = await import_app_module("src/otis/web_fetch_tool.ts");
const { compose_tool_bundles, otis_tool_bundles } = await import_app_module("src/otis/tool_composition.ts");
print("app modules loaded: native_fetch_pair_upgrade, indexed_db, anthropic_models, web_fetch_tool, tool_composition");

// The version the upgrade handler moves the stored data into: native_fetch_pair_upgrade_version, which the module does not export.
const handler_version = 2;

// end_meeting_tool of src/pages/onboarding/meet_otis_step.ts, verbatim. That module builds a page and is not loaded here.
const end_meeting_description_lines = [
  "End our first meeting. Call this in your closing turn, once you have set down your first ",
  "sense of the person with person_information_write. Then leave them with one warm, ",
  "forward-looking line — glad to have met them, and there whenever they have something to think ",
  "through. Those words are the last thing they read before they go on.",
];
const end_meeting_tool = {
  name: "end_meeting",
  description: end_meeting_description_lines.join(""),
  strict: true,
  input_schema: { type: "object", additionalProperties: false, properties: {}, required: [] },
};

// Each copied value must still be the app's own, or the run stops before any request: the request values against the loaded anthropic_models.ts, the lines that are not loaded against the source.
function check_against_source() {
  const value_checks = [
    ["otis_model", anthropic_models.otis_model, model],
    ["thinking_binding_controls_beta", anthropic_models.thinking_binding_controls_beta, betas[0]],
    ["otis_thinking_type", anthropic_models.otis_thinking_type, thinking.type],
    ["otis_conversation_thinking_config(otis_thinking_type)", anthropic_models.otis_conversation_thinking_config(anthropic_models.otis_thinking_type), thinking],
    ["the last of selectable_reasoning_efforts", anthropic_models.selectable_reasoning_efforts.at(-1), effort],
  ];
  const differing = value_checks.filter(([, app_value, copied_value]) => !isDeepStrictEqual(app_value, copied_value));
  for (const [name, app_value, copied_value] of differing) {
    console.error(`${name} is ${JSON.stringify(app_value)} in the app, ${JSON.stringify(copied_value)} here.`);
  }

  const read_source = (relative_path) => readFileSync(join(repository_root, ...relative_path.split("/")), "utf8");
  const meet_otis_source = read_source("src/pages/onboarding/meet_otis_step.ts");
  const realm_tools_source = read_source("src/otis/realm_tools.ts");
  const upgrade_source = read_source("src/storage/native_fetch_pair_upgrade.ts");
  const line_checks = [
    ["meet_otis_step.ts", meet_otis_source, "const end_meeting_tool: Tool = {"],
    ["meet_otis_step.ts", meet_otis_source, `  name: "${end_meeting_tool.name}",`],
    ...end_meeting_description_lines.map((line) => ["meet_otis_step.ts", meet_otis_source, JSON.stringify(line)]),
    ["meet_otis_step.ts", meet_otis_source, `  strict: ${end_meeting_tool.strict},`],
    ["meet_otis_step.ts", meet_otis_source, `  input_schema: { type: "object", additionalProperties: false, properties: {}, required: [] },`],
    ["meet_otis_step.ts", meet_otis_source, "tools: [end_meeting_tool],"],
    ["meet_otis_step.ts", meet_otis_source, "tool_bundles: [...otis_tool_bundles(write_set), realm_tool_bundle, end_meeting_bundle],"],
    ["realm_tools.ts", realm_tools_source, "export const realm_tool_bundle: Tool_bundle = build_realm_tool_bundle(prose_realms);"],
    ["native_fetch_pair_upgrade.ts", upgrade_source, `const native_fetch_pair_upgrade_version = ${handler_version};`],
  ];
  const missing = line_checks.filter(([, source, line]) => !source.includes(line));
  for (const [file_name, , line] of missing) console.error(`Not found in ${file_name}: ${line}`);
  return differing.length === 0 && missing.length === 0;
}
if (!check_against_source()) stop("The copied request shape no longer matches the app's source. No request sent.");
print("request shape matches the app's source");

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
const user_prompt = `Could you fetch ${page_url} for me?`;

// The native transcript of ../old_transcript_beside_custom_web_fetch/, its first two messages, as one stored turn: the user's request and the assistant content verbatim, with the server's own web_fetch call and its result. The closing text does not restate the page, so a reply that names the page's content has it from the moved result.
const native_turn_messages = [
  { role: "user", content: [{ type: "text", text: user_prompt }] },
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
];
// The next turn's new user message, after the replayed turn, as in the previous experiment.
const question = { role: "user", content: [{ type: "text", text: "Thanks. In one sentence, what was that page about?" }] };

// The turn stored twice, as a conversation's turn and as the meeting's turn, in the shapes validate_stored_conversation and validate_stored_meeting read. The conversation opening is stored, as the validator requires, and not sent.
const turn_created_at = "2026-10-12T09:13:58Z";
const conversation_id = "moved_fetch_pair_replay";
const stored_conversation = {
  conversation_id,
  intent_id: "moved_fetch_pair_replay",
  created_at: turn_created_at,
  conversation_opening: { role: "assistant", content: [{ type: "text", text: "Hello." }] },
  turns: [
    {
      turn_id: "turn_1",
      intent_id: "moved_fetch_pair_replay",
      user_prompt,
      turn_status: "complete",
      created_at: turn_created_at,
      messages: native_turn_messages,
      message_id: "msg_01QuietUniverseFetchTurn0001",
    },
  ],
};
const meeting_kind = "meet_otis";
const stored_meeting = {
  meeting_kind,
  wrapped: false,
  created_at: turn_created_at,
  turns: [
    {
      turn_id: "turn_1",
      user_message: user_prompt,
      wraps: false,
      created_at: turn_created_at,
      messages: native_turn_messages,
      message_id: "msg_01QuietUniverseFetchTurn0001",
    },
  ],
};

// The handler's own move, through the app's own upgrade path: the handler registered as src/main.ts registers it, the database created by open_personal_data_database at its stored version with the two records put in, then an open one version up whose upgradeneeded runs run_version_change, as the tests of an upgrade handler run it. The handler moves every turn of both stores; the moved records are read back.
async function run_handler_move() {
  install_native_fetch_pair_upgrade_handler();
  const stored_database = await indexed_db.open_personal_data_database();
  await indexed_db.run_write_transaction(stored_database, indexed_db.conversations_store_name, (store) => store.put(stored_conversation));
  await indexed_db.run_write_transaction(stored_database, indexed_db.meetings_store_name, (store) => store.put(stored_meeting));
  const database_name = stored_database.name;
  const stored_version = stored_database.version;
  stored_database.close();
  if (stored_version + 1 !== handler_version) {
    stop(`The stored version is ${stored_version}; the handler moves into version ${handler_version}. No request sent.`);
  }

  const upgraded_database = await new Promise((resolve, reject) => {
    const open_request = indexedDB.open(database_name, handler_version);
    let version_change_failure;
    open_request.onupgradeneeded = (event) => {
      indexed_db.run_version_change({
        open_request,
        stored_version: event.oldVersion,
        opened_version: event.newVersion,
        record_failure_and_abort: (error) => {
          if (version_change_failure !== undefined) return;
          version_change_failure = error;
          open_request.transaction?.abort();
        },
      });
    };
    open_request.onsuccess = () => resolve(open_request.result);
    open_request.onerror = () => reject(version_change_failure ?? open_request.error);
  });
  const read_stored_record = (store_name, key) =>
    indexed_db.await_request(upgraded_database.transaction(store_name, "readonly").objectStore(store_name).get(key));
  const moved_conversation = await read_stored_record(indexed_db.conversations_store_name, conversation_id);
  const moved_meeting = await read_stored_record(indexed_db.meetings_store_name, meeting_kind);
  const opened_version = upgraded_database.version;
  upgraded_database.close();
  return { stored_version, opened_version, moved_conversation, moved_meeting };
}

const move = await run_handler_move();
const moved_conversation_turn_messages = move.moved_conversation.turns[0].messages;
const moved_meeting_turn_messages = move.moved_meeting.turns[0].messages;
if (isDeepStrictEqual(moved_conversation_turn_messages, native_turn_messages)) {
  stop("The handler left the native turn as it was. No request sent.");
}
if (!isDeepStrictEqual(moved_conversation_turn_messages, moved_meeting_turn_messages)) {
  stop("The handler moved the conversation's turn and the meeting's turn differently. No request sent.");
}
print(`upgrade run: version ${move.stored_version} -> ${move.opened_version}; the conversation's turn and the meeting's turn moved alike`);
print(`moved turn messages: ${JSON.stringify(moved_conversation_turn_messages, null, 2)}`);

// Request 1: the conversation's moved turn and the new user message, with the conversation turn's two online tools: web_fetch_tool of src/otis/web_fetch_tool.ts and web_search_native_tool of src/anthropic/anthropic_models.ts, both as the app's modules hold them, in the order of the previous experiment.
const conversation_transcript = [...moved_conversation_turn_messages, question];
const conversation_tools = [web_fetch_tool, anthropic_models.web_search_native_tool];

// Request 2: the meeting's moved turn and the new user message, with the meeting's custom tools composed by compose_tool_bundles from otis_tool_bundles and the end_meeting bundle, in the order meet_otis_step.ts composes them. realm_tool_bundle stands between the two in the app and is left out: its read_realm tool lists the realms of the .realm.md files, which this experiment does not read. The tool storage is never reached: no tool runs and no tool result is sent.
const unused_tool_storage = {
  read_notebook_pages: () => stop("No tool runs in this experiment."),
  apply_notebook_effect: () => stop("No tool runs in this experiment."),
  write_person_information: () => stop("No tool runs in this experiment."),
};
const meeting_transcript = [...moved_meeting_turn_messages, question];
const meeting_tools = compose_tool_bundles([...otis_tool_bundles(unused_tool_storage), { tools: [end_meeting_tool] }]).tools;
if (meeting_tools.some((tool) => "type" in tool || tool.name.startsWith("web_"))) {
  stop("The meeting's tools hold a native or web tool. No request sent.");
}
print(`request_1 tools: ${conversation_tools.map((tool) => tool.name).join(", ")}`);
print(`request_2 tools: ${meeting_tools.map((tool) => tool.name).join(", ")}`);

if (!api_key) stop("No API key: set ANTHROPIC_API_KEY for this one process. No request sent.");

const client = new Anthropic({
  apiKey: api_key,
  authToken: null,
  baseURL: "https://api.anthropic.com",
  // One HTTP request per send: the SDK otherwise retries a 408, 409, 429 or 5xx up to twice.
  maxRetries: 0,
  logLevel: "off",
});

const recorded = [
  {
    label: `move: the upgrade handler of database version ${handler_version}, run on fake-indexeddb`,
    stored_version: move.stored_version,
    opened_version: move.opened_version,
    native_turn_messages,
    moved_conversation_turn_messages,
    moved_meeting_turn_messages,
  },
];

// The keys in the order assemble_otis_prompt sets them; tools only when there are any, as there.
function build_request(transcript, tools) {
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

async function send(label, transcript, tools) {
  const request = build_request(transcript, tools);
  try {
    const { data: response, response: http_response, request_id } = await client.beta.messages
      .create(request)
      .withResponse();
    const block_types = response.content.map((block) => block.type).join(",");
    const transformations =
      "input_transformations" in response ? JSON.stringify(response.input_transformations) : "(field absent)";
    print(
      `${label}: ${http_response.status} stop=${response.stop_reason} blocks=[${block_types}] input_transformations=${transformations} text=${JSON.stringify(reply_text(response))}`,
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
    print(`${label}: ERROR ${error.status} — ${error.message}`);
    recorded.push({ label, request, error });
    return { ok: false, status: error.status };
  }
}

print(`model=${model} effort=${effort} max_tokens=${max_tokens} betas=${betas.join(",")}`);

const first = await send(
  "request_1: conversation turn, tools = custom web_fetch, native web_search",
  conversation_transcript,
  conversation_tools,
);
// A 401 or 403 is about the key, not the request body, and the second request would only repeat it.
if (first.status === 401 || first.status === 403) {
  print("request_1 failed for the key; no second request sent.");
} else {
  await send(
    "request_2: meeting, tools = notebook, person_information_write, end_meeting (read_realm left out)",
    meeting_transcript,
    meeting_tools,
  );
}

const results_path = join(script_directory, "results.json");
writeFileSync(results_path, redact(JSON.stringify(recorded, null, 2)));
print(`the move, the raw requests and the responses written to ${results_path}`);
