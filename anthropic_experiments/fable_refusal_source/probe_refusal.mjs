import Anthropic from "@anthropic-ai/sdk";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const script_directory = dirname(fileURLToPath(import.meta.url));
const repository_root = join(script_directory, "..", "..");
const key_file_path = join(script_directory, "api_key.local");
const request_file_path = join(script_directory, "refused_request.local");

// An optional tool name runs only the tool-detail stage for that tool, so a follow-up never repeats the billed stages of a full run.
// A second argument names a file beside the script holding a candidate description for that tool; then the run is one request with the candidate in place.
const detail_tool_name = process.argv[2] ?? null;
const candidate_description_file = process.argv[3] ? join(script_directory, process.argv[3]) : null;
const results_path = join(
  script_directory,
  candidate_description_file
    ? `results_${process.argv[3].replace(/\.local$/, "")}.json`
    : detail_tool_name
      ? `results_tool_${detail_tool_name}.json`
      : "results.json",
);

// A one-line system text in the register of the app, for the check whether a tool triggers on its own.
const neutral_system_text = "You are Otis, a thinking companion. Reply as briefly as you can.";

const model = "claude-fable-5-1";
// Only accepted variants produce output and their output is not the question, so the cap stays tiny.
const probe_max_tokens = 64;
// A hard ceiling on requests, so no search can run away on an unexpected answer pattern.
const request_budget = 160;

// Authored here, in the register of an ordinary exchange with a thinking companion; it is never the person's own text.
const probe_question = "Is 391 prime? If not, which two primes multiply to it?";

const recall_message_marker = "<my_notes_on_this_person>";
const opening_message_marker = "<topic_label>";

const prose_sources = [
  "otis/Otis.md",
  "otis/chat_legend.md",
  "otis/notebook_stance.md",
  ...list_markdown_files("otis/intents"),
  ...list_markdown_files("otis/onboarding"),
];

function list_markdown_files(folder) {
  const absolute_folder = join(repository_root, folder);
  if (!existsSync(absolute_folder)) return [];
  return readdirSync(absolute_folder)
    .filter((file_name) => file_name.endsWith(".md"))
    .map((file_name) => `${folder}/${file_name}`);
}

function read_api_key() {
  const from_environment = process.env.ANTHROPIC_API_KEY?.trim();
  if (from_environment) return from_environment;
  if (existsSync(key_file_path)) return readFileSync(key_file_path, "utf8").trim();
  return "";
}

function read_exported_request() {
  if (!existsSync(request_file_path)) {
    console.error("No refused request: save the body of the refused POST as refused_request.local beside this script.");
    process.exit(1);
  }
  const raw = readFileSync(request_file_path, "utf8").trim();
  if (!raw) {
    console.error("refused_request.local is empty.");
    process.exit(1);
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    console.error("refused_request.local is not valid JSON.");
    process.exit(1);
  }
  for (const required_field of ["system", "messages", "model"]) {
    if (!(required_field in parsed)) {
      console.error(`refused_request.local has no "${required_field}" field.`);
      process.exit(1);
    }
  }
  return parsed;
}

const api_key = read_api_key();
if (!api_key) {
  console.error("No API key: set ANTHROPIC_API_KEY or write api_key.local beside this script.");
  process.exit(1);
}
const client = new Anthropic({ apiKey: api_key });
const exported_request = read_exported_request();

// ---------------------------------------------------------------------------
// Text handling: paragraphs are named by their source file and index, never by content.

function normalise_newlines(text) {
  return text.replace(/\r\n/g, "\n");
}

function split_paragraphs(text) {
  return normalise_newlines(text)
    .trim()
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

function split_sentences(paragraph) {
  return paragraph
    .split(/(?<=[.!?:])\s+|\n/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function build_paragraph_map() {
  const map = new Map();
  for (const source of prose_sources) {
    const absolute_path = join(repository_root, source);
    if (!existsSync(absolute_path)) continue;
    const paragraphs = split_paragraphs(readFileSync(absolute_path, "utf8"));
    paragraphs.forEach((paragraph, index) => {
      if (!map.has(paragraph)) map.set(paragraph, `${source}:${index}`);
    });
  }
  return map;
}

const paragraph_map = build_paragraph_map();

function system_text_of(request) {
  const system = request.system;
  if (typeof system === "string") return system;
  if (Array.isArray(system)) {
    return system
      .filter((block) => block.type === "text" && typeof block.text === "string")
      .map((block) => block.text)
      .join("\n\n");
  }
  return "";
}

// The system text goes back in the shape it arrived in, minus any cache marker the base already dropped.
function with_system_text(request, text) {
  const variant = structuredClone(request);
  if (Array.isArray(variant.system) && variant.system.length > 0) {
    const first_block = { ...variant.system[0], type: "text", text };
    variant.system = [first_block];
  } else {
    variant.system = text;
  }
  return variant;
}

function paragraph_label(paragraph, index) {
  return paragraph_map.get(paragraph) ?? `system:${index}`;
}

// ---------------------------------------------------------------------------
// Sending and recording. Nothing of the request or the response content is ever printed or stored.

const recorded_results = [];
let requests_sent = 0;

async function send(label, request) {
  if (requests_sent >= request_budget) {
    console.log(`${label}: skipped — request budget of ${request_budget} exhausted`);
    return { outcome: "skipped" };
  }
  requests_sent += 1;
  const record = { label };
  try {
    const response = await client.beta.messages.create(request);
    record.stop_reason = response.stop_reason;
    record.output_tokens = response.usage?.output_tokens ?? null;
    if (response.stop_reason === "refusal") {
      record.outcome = "refused";
      record.category = response.stop_details?.category ?? null;
      console.log(`${label}: refused (${record.category ?? "no category"})`);
    } else {
      record.outcome = "accepted";
      console.log(`${label}: accepted (stop=${response.stop_reason}, out=${record.output_tokens})`);
    }
  } catch (caught_error) {
    record.outcome = "error";
    record.http_status = caught_error?.status ?? null;
    record.error_type = caught_error?.error?.error?.type ?? caught_error?.error?.type ?? null;
    // API validation messages name fields and paths, never the request text; a network failure has no status at all.
    const message = caught_error?.message ?? String(caught_error);
    console.log(`${label}: error ${record.http_status ?? "no status"} — ${message}`);
  }
  recorded_results.push(record);
  return record;
}

function is_refused(record) {
  return record.outcome === "refused";
}

function is_accepted(record) {
  return record.outcome === "accepted";
}

function stage_summary(text) {
  console.log(`\n-- ${text}\n`);
}

function write_results() {
  writeFileSync(results_path, JSON.stringify(recorded_results, null, 2));
  console.log(`\n${requests_sent} requests sent; outcomes written to ${results_path}`);
}

// ---------------------------------------------------------------------------
// Variant builders. Each returns a fresh body; the base is never mutated.

function without_beta_binding(request) {
  const variant = structuredClone(request);
  delete variant.betas;
  if (variant.thinking && typeof variant.thinking === "object") {
    delete variant.thinking.block_binding;
  }
  return variant;
}

function without_cache_markers(request) {
  const variant = structuredClone(request);
  delete variant.cache_control;
  if (Array.isArray(variant.system)) {
    for (const block of variant.system) delete block.cache_control;
  }
  if (Array.isArray(variant.tools)) {
    for (const tool of variant.tools) delete tool.cache_control;
  }
  for (const message of variant.messages) {
    if (Array.isArray(message.content)) {
      for (const block of message.content) delete block.cache_control;
    }
  }
  return variant;
}

function has_cache_markers(request) {
  return JSON.stringify(request).includes('"cache_control"');
}

function is_thinking_block(block) {
  return block?.type === "thinking" || block?.type === "redacted_thinking";
}

function has_replayed_thinking_blocks(request) {
  return request.messages.some(
    (message) => Array.isArray(message.content) && message.content.some(is_thinking_block),
  );
}

function without_replayed_thinking_blocks(request) {
  const variant = structuredClone(request);
  variant.messages = variant.messages
    .map((message) =>
      Array.isArray(message.content)
        ? { ...message, content: message.content.filter((block) => !is_thinking_block(block)) }
        : message,
    )
    .filter((message) => !Array.isArray(message.content) || message.content.length > 0);
  return variant;
}

function without_thinking(request) {
  const variant = structuredClone(request);
  delete variant.thinking;
  return variant;
}

function with_effort(request, effort) {
  const variant = structuredClone(request);
  variant.output_config = { ...(variant.output_config ?? {}), effort };
  return variant;
}

function without_tools(request) {
  const variant = structuredClone(request);
  delete variant.tools;
  delete variant.tool_choice;
  return variant;
}

function with_tools(request, tools) {
  const variant = structuredClone(request);
  if (tools.length === 0) {
    delete variant.tools;
    delete variant.tool_choice;
  } else {
    variant.tools = tools;
  }
  return variant;
}

function is_custom_tool(tool) {
  return "input_schema" in tool;
}

// A candidate file holds one description, or several under `## name` headings, each named for the console line.
function parse_candidates(file_text) {
  const text = normalise_newlines(file_text).trim();
  if (!text.startsWith("## ")) return [{ name: "single", text }];
  return text
    .split(/^## /m)
    .filter(Boolean)
    .map((section) => {
      const newline_index = section.indexOf("\n");
      return {
        name: section.slice(0, newline_index).trim(),
        text: section.slice(newline_index + 1).trim(),
      };
    })
    .filter((candidate) => candidate.text.length > 0);
}

function with_tool_description(request, tool_name, description) {
  const variant = structuredClone(request);
  variant.tools = variant.tools.map((tool) => (tool.name === tool_name ? { ...tool, description } : tool));
  return variant;
}

// For one tool whose removal flips the answer: does it trigger alone, and which sentence of its description carries it.
async function run_tool_detail(base, tool_name) {
  const tool = (base.tools ?? []).find((candidate) => candidate.name === tool_name);
  if (!tool) {
    console.log(`tool detail: no tool named ${tool_name} in the export`);
    return;
  }
  stage_summary(`tool detail: ${tool_name}`);
  const alone = with_tools(with_short_messages(with_system_text(base, neutral_system_text)), [tool]);
  await send(`${tool_name} alone: neutral system line, short question`, alone);
  if (typeof tool.description !== "string") {
    console.log(`${tool_name}: no description text to cut`);
    return;
  }
  const sentences = split_sentences(tool.description);
  console.log(`${tool_name}: description has ${sentences.length} sentences`);
  for (let ordinal = 0; ordinal < sentences.length; ordinal += 1) {
    const cut_description = sentences.filter((_, index) => index !== ordinal).join(" ");
    await send(
      `${tool_name} description minus sentence ${ordinal + 1} of ${sentences.length}`,
      with_tool_description(base, tool_name, cut_description),
    );
  }
  for (let ordinal = 0; ordinal < sentences.length; ordinal += 1) {
    await send(
      `${tool_name} description is sentence ${ordinal + 1} of ${sentences.length} alone`,
      with_tool_description(base, tool_name, sentences[ordinal]),
    );
  }
  stage_summary(`tool detail done: an accepted "minus" line names a sentence whose removal flips; a refused "alone" line names a sentence that triggers by itself`);
}

function with_short_messages(request) {
  const variant = structuredClone(request);
  variant.messages = [{ role: "user", content: probe_question }];
  return variant;
}

function message_contains(message, marker) {
  if (typeof message.content === "string") return message.content.includes(marker);
  if (Array.isArray(message.content)) {
    return message.content.some((block) => block.type === "text" && block.text?.includes(marker));
  }
  return false;
}

function without_messages_containing(request, marker) {
  const variant = structuredClone(request);
  variant.messages = variant.messages.filter((message) => !message_contains(message, marker));
  return variant;
}

// ---------------------------------------------------------------------------
// The stages.

async function run() {
  console.log(`model=${model} max_tokens=${probe_max_tokens} effort=${exported_request.output_config?.effort ?? "(absent)"}`);

  // The base drops the binding beta from the start, so the request shape under test is the plainest one; the browser body carries the beta as a header and only the binding field in the body.
  let base = without_beta_binding(exported_request);
  base.model = model;
  base.max_tokens = probe_max_tokens;

  const system_paragraphs_at_start = split_paragraphs(system_text_of(base));
  const unmapped = system_paragraphs_at_start
    .map((paragraph, index) => (paragraph_map.has(paragraph) ? null : index))
    .filter((index) => index !== null);
  console.log(
    `system text: ${system_paragraphs_at_start.length} paragraphs, ${system_paragraphs_at_start.length - unmapped.length} mapped to prose files, unmapped indices: [${unmapped.join(", ")}]`,
  );
  console.log(`tools: ${(base.tools ?? []).map((tool) => tool.name).join(", ") || "(none)"}`);
  console.log(`messages: ${base.messages.length}`);

  if (detail_tool_name && candidate_description_file) {
    if (!existsSync(candidate_description_file)) {
      console.error(`No candidate description file: ${candidate_description_file}`);
      return;
    }
    const candidates = parse_candidates(readFileSync(candidate_description_file, "utf8"));
    stage_summary(`${candidates.length} candidate description(s) for ${detail_tool_name}, each in the full request`);
    for (const candidate of candidates) {
      await send(`${detail_tool_name} candidate ${candidate.name}`, with_tool_description(without_cache_markers(base), detail_tool_name, candidate.text));
    }
    return;
  }

  if (detail_tool_name) {
    // The cache markers were neutral in the full run, so the detail stage drops them from the start.
    await run_tool_detail(without_cache_markers(base), detail_tool_name);
    return;
  }

  // Stage 1 — baseline.
  stage_summary("stage 1: baseline");
  const baseline = await send("baseline (no beta header, no binding field)", base);
  if (!is_refused(baseline)) {
    stage_summary(
      baseline.outcome === "accepted"
        ? "stage 1 result: the export without the binding beta is accepted — the beta header and binding field are the suspect, or the export is not the refused request. Stop."
        : "stage 1 result: the baseline did not reach a verdict. Stop.",
    );
    return;
  }

  // Stage 2 — request shape. Neutral removals fold into the base so every later accepted variant costs as little as possible.
  stage_summary("stage 2: request shape");
  if (has_cache_markers(base)) {
    const no_cache = await send("cache markers removed", without_cache_markers(base));
    if (is_refused(no_cache)) base = without_cache_markers(base);
  }
  if (has_replayed_thinking_blocks(base)) {
    const no_thinking_blocks = await send("replayed thinking blocks removed", without_replayed_thinking_blocks(base));
    if (is_refused(no_thinking_blocks)) base = without_replayed_thinking_blocks(base);
  }
  if (base.thinking) {
    await send("thinking removed entirely", without_thinking(base));
  }
  if (base.output_config?.effort && base.output_config.effort !== "low") {
    await send("effort set to low", with_effort(base, "low"));
  }
  stage_summary("stage 2 done: see the lines above for any shape variant that flipped");

  // Stage 3 — tools.
  stage_summary("stage 3: tools");
  let tools_flipped = false;
  const tools = base.tools ?? [];
  const flipping_tools = [];
  if (tools.length > 0) {
    const no_tools = await send("tools removed", without_tools(base));
    tools_flipped = is_accepted(no_tools);
    if (tools_flipped) {
      for (const tool of tools) {
        const record = await send(`tool removed: ${tool.name}`, with_tools(base, tools.filter((candidate) => candidate !== tool)));
        if (is_accepted(record)) flipping_tools.push(tool.name);
      }
      await send("only native tools kept", with_tools(base, tools.filter((tool) => !is_custom_tool(tool))));
      await send("only custom tools kept", with_tools(base, tools.filter(is_custom_tool)));
      for (const tool_name of flipping_tools) {
        await run_tool_detail(base, tool_name);
      }
    }
  } else {
    console.log("no tools in the export; stage skipped");
  }
  stage_summary(tools_flipped ? "stage 3 result: removing the tools flips the answer" : "stage 3 result: the tools are not the trigger on their own");

  // Stage 4 — messages.
  stage_summary("stage 4: messages");
  const short_messages = await send("messages replaced by one short question", with_short_messages(base));
  const messages_flipped = is_accepted(short_messages);
  if (messages_flipped) {
    await send("recall message removed", without_messages_containing(base, recall_message_marker));
    await send("conversation opening removed", without_messages_containing(base, opening_message_marker));
  }
  stage_summary(messages_flipped ? "stage 4 result: the conversation is (part of) the trigger" : "stage 4 result: the messages are not the trigger on their own");

  if (tools_flipped || messages_flipped) {
    stage_summary("the system text is not the sole suspect; stages 5 to 8 do not run. Report from the lines above.");
    return;
  }

  // The cheapest still-refused body carries the paragraph search.
  base = with_short_messages(base);
  if (tools.length > 0) {
    const reduced = await send("reduced base: short question, no tools", without_tools(base));
    if (is_refused(reduced)) base = without_tools(base);
  }

  // Stage 5 — paragraph prefix search.
  stage_summary("stage 5: system text, prefix search");
  const paragraphs = split_paragraphs(system_text_of(base));
  const label_of = (index) => paragraph_label(paragraphs[index], index);

  const send_paragraph_set = async (label, indices) => {
    const text = indices.map((index) => paragraphs[index]).join("\n\n");
    return send(label, with_system_text(base, text));
  };

  // Shortest prefix of `pool` (an ordered list of paragraph indices) that is refused; null when the whole pool is accepted.
  const shortest_refused_prefix = async (pool, pool_name, whole_pool_known_refused) => {
    if (!whole_pool_known_refused) {
      const whole = await send_paragraph_set(`${pool_name}: all ${pool.length} paragraphs`, pool);
      if (!is_refused(whole)) return null;
    }
    let low = 1;
    let high = pool.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      const record = await send_paragraph_set(`${pool_name}: first ${middle} paragraphs`, pool.slice(0, middle));
      if (is_refused(record)) high = middle;
      else if (is_accepted(record)) low = middle + 1;
      else return null;
    }
    return pool[low - 1];
  };

  const triggers = [];
  let remaining = paragraphs.map((_, index) => index);
  while (remaining.length > 0 && triggers.length < 4) {
    const found = await shortest_refused_prefix(
      remaining,
      triggers.length === 0 ? "prefix" : `suffix after ${label_of(triggers.at(-1))}`,
      triggers.length === 0,
    );
    if (found === null) break;
    triggers.push(found);
    console.log(`trigger paragraph found: ${label_of(found)}`);
    remaining = remaining.slice(remaining.indexOf(found) + 1);
  }
  stage_summary(
    triggers.length > 0
      ? `stage 5 result: triggering paragraphs by prefix search: ${triggers.map(label_of).join(", ")}`
      : "stage 5 result: no prefix of the system text is refused on its own; the trigger is diffuse or outside the paragraphs",
  );

  // Stage 6 — confirmation.
  stage_summary("stage 6: system text, confirmation");
  const all_indices = paragraphs.map((_, index) => index);
  let confirmed_triggers = [];
  for (const trigger of triggers) {
    const record = await send_paragraph_set(`full text minus ${label_of(trigger)}`, all_indices.filter((index) => index !== trigger));
    if (is_accepted(record)) confirmed_triggers.push(trigger);
  }
  if (triggers.length > 1) {
    await send_paragraph_set(
      `full text minus all found triggers (${triggers.map(label_of).join(", ")})`,
      all_indices.filter((index) => !triggers.includes(index)),
    );
  }
  if (confirmed_triggers.length === 0) {
    console.log("no single found paragraph flips the answer on its own; running leave-one-out over every paragraph");
    for (const index of all_indices) {
      const record = await send_paragraph_set(`leave one out: ${label_of(index)}`, all_indices.filter((candidate) => candidate !== index));
      if (is_accepted(record)) confirmed_triggers.push(index);
    }
  }
  stage_summary(
    confirmed_triggers.length > 0
      ? `stage 6 result: removing any one of these flips the answer: ${confirmed_triggers.map(label_of).join(", ")}`
      : "stage 6 result: no single paragraph's removal flips the answer; the trigger is a combination",
  );

  // Stage 7 — sentence level, for each paragraph whose removal flips.
  const sentence_targets = confirmed_triggers.length > 0 ? confirmed_triggers : triggers;
  if (sentence_targets.length > 0) {
    stage_summary("stage 7: sentence level");
    for (const target of sentence_targets) {
      const sentences = split_sentences(paragraphs[target]);
      if (sentences.length < 2) {
        console.log(`${label_of(target)}: one sentence only; nothing to cut`);
        continue;
      }
      for (let ordinal = 0; ordinal < sentences.length; ordinal += 1) {
        const cut_paragraph = sentences.filter((_, index) => index !== ordinal).join(" ");
        const text = paragraphs.map((paragraph, index) => (index === target ? cut_paragraph : paragraph)).join("\n\n");
        await send(`${label_of(target)} minus sentence ${ordinal + 1} of ${sentences.length}`, with_system_text(base, text));
      }
    }
    stage_summary("stage 7 done: an accepted line names a sentence whose removal flips the answer");
  }

  // Stage 8 — minimal reproduction.
  if (triggers.length > 0) {
    stage_summary("stage 8: minimal reproduction");
    const minimal_indices = confirmed_triggers.length > 0 ? confirmed_triggers : triggers;
    const minimal = with_system_text(without_tools(with_short_messages(base)), minimal_indices.map((index) => paragraphs[index]).join("\n\n"));
    await send(`minimal: ${minimal_indices.map(label_of).join(", ")} alone, short question, no tools`, minimal);
  }
}

try {
  await run();
} finally {
  write_results();
}
