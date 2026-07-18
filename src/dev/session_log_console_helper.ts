/**
 * `otis.log_session()` — write the active topic's transcript to the log folder for inspection.
 *
 * The browser cannot write files, so this hands the two views the human and the agent actually
 * read — the raw stored topic (JSON, every turn and tool entry) and the rendered chat (the markdown
 * source the conversation page renders from) — to the dev-server middleware, which persists them as
 * a timestamped pair. It logs the written paths so they can be opened directly, no copy-paste.
 */

import { read_active_topic, type Stored_topic, type Stored_turn } from "../storage/topic_store";
import { render_entries_to_user } from "../otis/tool_entry_registry";
import { register_otis_console } from "./otis_console";
import { session_log_route } from "./session_log_dev_plugin";

interface Session_log_response {
  ok: boolean;
  files?: string[];
  error?: string;
}

async function log_session(): Promise<void> {
  const active_topic = await read_active_topic();
  if (!active_topic) {
    console.warn("No active topic to log — open a topic first.");
    return;
  }

  const request_body = {
    raw: JSON.stringify(active_topic, null, 2),
    chat: format_topic_as_chat_markdown(active_topic),
  };

  let response: Response;
  try {
    response = await fetch(session_log_route, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request_body),
    });
  } catch (error) {
    console.error(
      "Could not reach the session-log endpoint — this only works while `npm run dev` is running.",
      error,
    );
    return;
  }

  const result = (await response.json()) as Session_log_response;
  if (!result.ok) {
    console.error("Session log failed:", result.error);
    return;
  }
  console.log("✓ session logged:");
  for (const file of result.files ?? []) console.log(`  ${file}`);
}

function format_topic_as_chat_markdown(topic: Stored_topic): string {
  const header = [
    `# ${topic.description || "(untitled topic)"}`,
    "",
    `topic_id: ${topic.topic_id}`,
    `intent_id: ${topic.intent_id}`,
    `created_at: ${topic.created_at}`,
  ].join("\n");
  const turns = topic.turns.map(format_turn_as_chat_markdown).join("\n\n");
  return `${header}\n\n${turns}\n`;
}

function format_turn_as_chat_markdown(turn: Stored_turn): string {
  const parts = [`─── user ───\n${turn.user_prompt}`];
  for (const block of render_entries_to_user(turn.tool_entries ?? [])) parts.push(block);
  parts.push(`─── otis ───\n${turn.otis_reply ?? "(awaiting reply)"}`);
  return parts.join("\n\n");
}

export function install_session_log_console_helper(): void {
  register_otis_console({ log_session });
}
