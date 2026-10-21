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
 * counts. The page reads and writes nothing.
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
  const report = build_usage_report(read_usage_records());
  const money = new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" });

  if (report.overall.request_count === 0) {
    overall_section.append(line(text.usage.nothing_recorded));
    return;
  }

  overall_section.append(
    line(text.usage.total_line(money.format(report.overall.total_usd))),
    line(text.usage.cache_line(money.format(saved_usd(report.overall)), `${Math.round(report.overall.savings_percentage)}%`)),
    line(text.usage.requests_line(report.overall.request_count)),
  );
  if (report.overall.unpriced_request_count > 0) {
    overall_section.append(line(text.usage.unpriced_line(report.overall.unpriced_request_count)));
  }

  const conversation_ids = Object.keys(report.by_conversation);
  if (conversation_ids.length === 0) return;

  const conversations = new Map((await read_all_conversations()).map((conversation) => [conversation.conversation_id, conversation]));
  const heading = document.createElement("h2");
  heading.textContent = text.usage.conversations_heading;
  const list = document.createElement("ul");
  list.className = "usage__list";
  // The costly ones first: that is the question a person brings to this page.
  const by_cost = conversation_ids
    .map((conversation_id) => ({ conversation_id, aggregate: report.by_conversation[conversation_id] }))
    .sort((first, second) => second.aggregate.total_usd - first.aggregate.total_usd);
  for (const { conversation_id, aggregate } of by_cost) {
    const item = document.createElement("li");
    const title = document.createElement("span");
    title.className = "usage__title";
    title.textContent = title_of(conversations.get(conversation_id), text);
    const cost = document.createElement("span");
    cost.className = "usage__cost";
    cost.textContent = money.format(aggregate.total_usd);
    item.append(title, cost);
    list.append(item);
  }
  conversations_section.append(heading, list);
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
