import Anthropic from "@anthropic-ai/sdk";

const API_key_input = document.getElementById("API_key_input");
const model_input = document.getElementById("model_input");
const forward_container_checkbox = document.getElementById("forward_container_checkbox");
const max_rounds_input = document.getElementById("max_rounds_input");
const prompt_input = document.getElementById("prompt_input");
const run_button = document.getElementById("run_button");
const output_area = document.getElementById("output_area");

const code_execution_tool = { type: "code_execution_20260120", name: "code_execution" };

// A stub of the calm_grep count: one string in, one line out, as the real tool will answer.
// Fixed counts per pattern, so a run's correctness can be read off the final sentence.
const stub_counts = {
  "black hole": 14,
  sourdough: 3,
  grandmother: 7,
  voyager: 1,
  entropy: 9,
};

function client_tool_definition(callers) {
  const definition = {
    name: "calm_grep",
    description:
      "Counts the lines that match a pattern across the person's previous conversations. " +
      "Input: one string, the line `count <pattern>`, with the pattern in double quotes when it has a space. " +
      "Output: one line, `<n> lines in <m> texts`, or `nowhere`.",
    input_schema: {
      type: "object",
      properties: { calm_grep: { type: "string", description: "The line, such as: count \"black hole\"" } },
      required: ["calm_grep"],
    },
  };
  if (callers === "code") definition.allowed_callers = ["code_execution_20260120"];
  if (callers === "both") definition.allowed_callers = ["direct", "code_execution_20260120"];
  return definition;
}

function dispatch_client_tool(block) {
  if (block.name !== "calm_grep") return "(spike stub: no dispatch registered for '" + block.name + "')";
  const line = typeof block.input?.calm_grep === "string" ? block.input.calm_grep : "";
  const match = /^count\s+"?([^"]+)"?\s*$/.exec(line.trim());
  if (!match) return "The line is not understood: " + JSON.stringify(line);
  const pattern = match[1].trim().toLowerCase();
  const count = stub_counts[pattern];
  if (count === undefined) return "nowhere";
  return count + " lines in " + Math.min(count, 4) + " texts";
}

function current_callers() {
  return document.querySelector('input[name="callers_radio"]:checked').value;
}

function write_line(line) {
  output_area.value += line + "\n";
  output_area.scrollTop = output_area.scrollHeight;
}

function begin_section(title) {
  const separator = output_area.value.trim() ? "\n" + "=".repeat(72) + "\n" : "";
  write_line(separator + title);
}

function make_anthropic_client() {
  const API_key_value = API_key_input.value.trim();
  if (!API_key_value) {
    write_line("Paste an API key first.");
    return null;
  }
  return new Anthropic({ apiKey: API_key_value, dangerouslyAllowBrowser: true });
}

function elide_long_strings(key, value) {
  if (typeof value === "string" && value.length > 300) {
    return value.slice(0, 150) + "…(elided, " + value.length + " chars)";
  }
  return value;
}

function block_types(content) {
  if (typeof content === "string") return ["(string)"];
  if (!Array.isArray(content)) return ["(unknown)"];
  return content.map((block) => block.type);
}

function client_tool_use_blocks(content) {
  if (!Array.isArray(content)) return [];
  return content.filter((block) => block.type === "tool_use");
}

function log_request(round, request) {
  write_line("--- round " + round + " — REQUEST ---");
  write_line(
    "  container field: " +
      (Object.prototype.hasOwnProperty.call(request, "container")
        ? JSON.stringify(request.container)
        : "(absent)"),
  );
  request.messages.forEach((message, index) => {
    write_line(
      "  messages[" + index + "] " + message.role + ": [" + block_types(message.content).join(", ") + "]",
    );
  });
}

// The decisive facts per response: the stop reason, the container, and every client
// tool_use block's caller. A caller naming code_execution is a programmatic call, and the
// next request must carry the container; a direct caller must not need it.
function log_response(message) {
  write_line("  --- RESPONSE ---");
  write_line("  stop_reason: " + message.stop_reason);
  write_line("  container: " + (message.container ? JSON.stringify(message.container) : "(none)"));
  write_line("  content block types: [" + block_types(message.content).join(", ") + "]");
  const client_blocks = client_tool_use_blocks(message.content);
  client_blocks.forEach((block) => {
    write_line(
      "  → client tool_use " + block.name + " caller=" +
        (block.caller ? JSON.stringify(block.caller) : "(no caller field)") +
        " input=" + JSON.stringify(block.input),
    );
  });
  message.content.forEach((block) => {
    if (block.type === "text") {
      write_line("  [text] " + block.text.slice(0, 400));
      return;
    }
    if (block.type === "server_tool_use" && block.input && typeof block.input.code === "string") {
      write_line("  [server_tool_use code_execution] code:\n" + indent(block.input.code));
      return;
    }
    if (block.type === "tool_use") return;
    write_line("  [" + block.type + "] " + JSON.stringify(block, elide_long_strings, 2));
  });
}

function indent(text) {
  return text
    .split("\n")
    .map((line) => "      " + line)
    .join("\n");
}

function log_error(error, elapsed_milliseconds) {
  write_line("\n  --- REQUEST FAILED after " + elapsed_milliseconds + " ms ---");
  write_line("  http status: " + (error && error.status ? error.status : "(none — CORS/offline)"));
  write_line("  request_id: " + (error && error.requestID ? error.requestID : "(none)"));
  write_line("  " + String(error));
}

// The manual loop, shaped like drive_tool_loop plus the one thing the app lacks: the
// container id of the last response goes on the next request while the toggle is on.
async function run_spike() {
  const anthropic_client = make_anthropic_client();
  if (!anthropic_client) return;

  const callers = current_callers();
  const model = model_input.value.trim();
  const forward_container = forward_container_checkbox.checked;
  const max_rounds = Number(max_rounds_input.value) || 12;
  const prompt = prompt_input.value.trim();

  run_button.disabled = true;
  begin_section(
    "Programmatic tool calling spike (" + model + ") — callers=" + callers +
      " forward_container=" + forward_container + "\n",
  );

  const tools = callers === "direct"
    ? [client_tool_definition(callers)]
    : [code_execution_tool, client_tool_definition(callers)];
  const messages = [{ role: "user", content: prompt }];
  const started_at = performance.now();
  let current_container_id;
  let round = 0;
  let client_calls = 0;

  try {
    while (round < max_rounds) {
      round += 1;

      const request = { model, max_tokens: 4096, tools, messages };
      if (forward_container && current_container_id) request.container = current_container_id;
      log_request(round, request);

      const message = await anthropic_client.beta.messages.create(request);
      log_response(message);
      current_container_id = message.container ? message.container.id : undefined;

      if (message.stop_reason === "pause_turn") {
        write_line("  → pause_turn: re-appending assistant content, continuing.\n");
        messages.push({ role: "assistant", content: message.content });
        continue;
      }

      if (message.stop_reason === "tool_use") {
        const client_blocks = client_tool_use_blocks(message.content);
        if (client_blocks.length === 0) {
          write_line("  → tool_use with no client tool_use block; stopping.\n");
          break;
        }
        client_calls += client_blocks.length;
        const tool_results = client_blocks.map((block) => ({
          type: "tool_result",
          tool_use_id: block.id,
          content: dispatch_client_tool(block),
        }));
        write_line("  → dispatching " + client_blocks.length + " client tool call(s): " +
          tool_results.map((result) => JSON.stringify(result.content)).join(" | ") + "\n");
        messages.push({ role: "assistant", content: message.content });
        messages.push({ role: "user", content: tool_results });
        continue;
      }

      break;
    }

    const elapsed_milliseconds = Math.round(performance.now() - started_at);
    write_line(
      "\n[done in " + elapsed_milliseconds + " ms, " + round + " round(s), " + client_calls +
        " client tool call(s)]",
    );
    if (round >= max_rounds) write_line("Hit the " + max_rounds + "-round cap without a final stop_reason.");
  } catch (error) {
    const elapsed_milliseconds = Math.round(performance.now() - started_at);
    log_error(error, elapsed_milliseconds);
  } finally {
    run_button.disabled = false;
  }
}

document.getElementById("copy_output_button").addEventListener("click", () => {
  output_area.select();
  if (navigator.clipboard) navigator.clipboard.writeText(output_area.value);
});
document.getElementById("clear_output_button").addEventListener("click", () => {
  output_area.value = "";
});
run_button.addEventListener("click", run_spike);
