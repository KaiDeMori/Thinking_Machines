import "../styles/usage_page.css";
import { build_usage_report, type Usage_aggregate } from "../anthropic/usage_analysis";
import { shelf_title_of } from "../conversation_history/shelf";
import { current_UI_strings, type UI_strings } from "../localisation/current_UI_strings";
import { find_intent_by_id } from "../otis/otis_prose_layers";
import { read_all_conversations, type Stored_conversation } from "../storage/conversation_store";
import { read_usage_records } from "../storage/usage_records_store";

/**
 * Usage, an expert page of the Configuration hub: what Otis has cost in this browser, in words,
 * from the usage records every reply leaves (`record_model_usage`) and the price table
 * (`usage_analysis.ts`). An estimate from the current prices; Anthropic's invoice is the one that
 * counts. The page only reads. It writes nothing.
 */
export function render_usage_page(mount_point: HTMLElement): void {
  mount_point.replaceChildren();

  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.usage.page_heading;

  const explanation = document.createElement("p");
  explanation.textContent = text.usage.explanation;

  const overall_section = document.createElement("div");
  overall_section.className = "usage__overall";

  const conversations_section = document.createElement("div");
  conversations_section.className = "usage__conversations";

  mount_point.append(page_heading, explanation, overall_section, conversations_section);
  void fill_sections(overall_section, conversations_section, text);
}

async function fill_sections(
  overall_section: HTMLElement,
  conversations_section: HTMLElement,
  text: UI_strings,
): Promise<void> {
  const report = build_usage_report(await read_usage_records());

  if (report.overall.request_count === 0) {
    overall_section.append(line(text.usage.nothing_recorded));
    return;
  }

  const rows: [string, string][] = [
    [text.usage.total_label, amount(report.overall.total_usd)],
    [text.usage.cache_savings_label, amount(saved_usd(report.overall))],
    [text.usage.relative_label, `${Math.round(report.overall.savings_percentage)}%`],
    [text.usage.requests_label, String(report.overall.request_count)],
  ];
  if (report.overall.unpriced_request_count > 0) {
    rows.push([text.usage.unpriced_label, String(report.overall.unpriced_request_count)]);
  }
  overall_section.append(table(rows));

  const conversation_ids = Object.keys(report.by_conversation);
  if (conversation_ids.length === 0) return;

  const conversations = new Map((await read_all_conversations()).map((conversation) => [conversation.conversation_id, conversation]));
  const heading = document.createElement("h2");
  heading.textContent = text.usage.conversations_heading;
  // The costly ones first: that is the question a person brings to this page.
  const by_cost = conversation_ids
    .map((conversation_id) => ({ conversation_id, aggregate: report.by_conversation[conversation_id] }))
    .sort((first, second) => second.aggregate.total_usd - first.aggregate.total_usd);
  conversations_section.append(
    heading,
    table(by_cost.map(({ conversation_id, aggregate }) => [title_of(conversations.get(conversation_id), text), amount(aggregate.total_usd)])),
  );
}

// The unit is named once, in the explanation; the numbers stand bare, two decimals, in the mono font.
function amount(usd: number): string {
  return usd.toFixed(2);
}

// Labels left, values right: one table for the overall lines and one for the conversations.
function table(rows: readonly (readonly [string, string])[]): HTMLTableElement {
  const element = document.createElement("table");
  element.className = "usage__table";
  for (const [label, value] of rows) {
    const row = document.createElement("tr");
    const label_cell = document.createElement("td");
    label_cell.className = "usage__label";
    label_cell.textContent = label;
    const value_cell = document.createElement("td");
    value_cell.className = "usage__value";
    value_cell.textContent = value;
    row.append(label_cell, value_cell);
    element.append(row);
  }
  return element;
}

function saved_usd(aggregate: Usage_aggregate): number {
  return Math.max(0, aggregate.baseline_input_usd - aggregate.actual_input_usd);
}

// The shelf title, as Home shows it; a conversation whose records outlived it is named as such.
function title_of(conversation: Stored_conversation | undefined, text: UI_strings): string {
  if (!conversation) return text.usage.deleted_conversation;
  const title = shelf_title_of(conversation);
  if (title) return title;
  const intent = find_intent_by_id(conversation.intent_id);
  return intent ? text.conversation_start.intent_questions[intent.intent_id] : text.home.untitled_conversation;
}

function line(content: string): HTMLParagraphElement {
  const paragraph = document.createElement("p");
  paragraph.textContent = content;
  return paragraph;
}
