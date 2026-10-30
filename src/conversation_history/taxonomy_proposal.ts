import { auxiliary_model } from "../anthropic/anthropic_models";
import { call_model, extract_structured_output } from "../anthropic/call_model";
import { create_logger } from "../diagnostics/otis_log";
import { fill_template } from "../otis/text_template";
import type { Stored_conversation_category } from "../storage/conversation_category_store";
import type { Stored_conversation } from "../storage/conversation_store";
import { render_abbreviated_transcript } from "./abbreviated_transcript";
import { render_conversation_history_overview } from "./conversation_history_overview";
import taxonomy_proposal_instruction from "./prompts/taxonomy_proposal_instruction.md?raw";

const taxonomy_proposal_log = create_logger("taxonomy-proposal");
const taxonomy_proposal_max_tokens = 512;
export const taxonomy_proposal_usage_purpose = "taxonomy_proposal";
// Decided by testing: how much of each reply the proposal call sees.
export const proposal_reply_head_length = 400;

export interface Taxonomy_proposal {
  title: string;
  summary: string;
  category: string;
}

export type Taxonomy_proposal_outcome =
  | { status: "proposed"; proposal: Taxonomy_proposal }
  | { status: "refused" }
  | { status: "failed"; detail: string };

const taxonomy_proposal_schema = {
  type: "object",
  additionalProperties: false,
  properties: {
    title: { type: "string" },
    summary: { type: "string" },
    category: { type: "string" },
  },
  required: ["title", "summary", "category"],
};

type Call_model_fn = typeof call_model;

export const taxonomy_proposal_instruction_keys = ["language"] as const;
export type Taxonomy_proposal_instruction_values = Record<(typeof taxonomy_proposal_instruction_keys)[number], string>;

// Exported so the test can assert the filled text without a model call.
export function build_taxonomy_proposal_instruction(language: string): string {
  const values: Taxonomy_proposal_instruction_values = { language };
  return fill_template(taxonomy_proposal_instruction, values);
}

// One structured-output request on the auxiliary model. The returned category is a name; matching it against the existing categories is the caller's, through the one matching rule. The instruction names the interface language, the shelf's language.
export async function request_taxonomy_proposal(
  api_key: string,
  conversation: Stored_conversation,
  conversations: readonly Stored_conversation[],
  categories: readonly Stored_conversation_category[],
  language: string,
  call: Call_model_fn = call_model,
): Promise<Taxonomy_proposal_outcome> {
  const outcome = await call(
    api_key,
    {
      model: auxiliary_model,
      max_tokens: taxonomy_proposal_max_tokens,
      instruction: build_taxonomy_proposal_instruction(language),
      context: build_taxonomy_proposal_context(conversation, conversations, categories),
      output_format: { type: "json_schema", schema: taxonomy_proposal_schema },
    },
    { purpose: taxonomy_proposal_usage_purpose, conversation_id: conversation.conversation_id },
  );
  if (outcome.status === "request_failed") {
    taxonomy_proposal_log.warn(`proposal failed — ${outcome.detail}`);
    return { status: "failed", detail: outcome.detail };
  }
  if (outcome.status === "refused") {
    taxonomy_proposal_log.warn(`proposal refused${outcome.category ? ` (${outcome.category})` : ""}`);
    return { status: "refused" };
  }
  const proposal = parse_taxonomy_proposal(extract_structured_output(outcome.message));
  if (!proposal) {
    taxonomy_proposal_log.warn("proposal returned no usable title and category");
    return { status: "failed", detail: "The proposal call returned no usable proposal." };
  }
  taxonomy_proposal_log.log(`proposal — "${proposal.title}" → ${proposal.category}`);
  return { status: "proposed", proposal };
}

// Two labelled sections: the shelf without the conversation being taxonomized, then that conversation abbreviated.
export function build_taxonomy_proposal_context(
  conversation: Stored_conversation,
  conversations: readonly Stored_conversation[],
  categories: readonly Stored_conversation_category[],
): string {
  return [
    labelled_section(
      "Conversation history overview",
      render_conversation_history_overview(conversations, categories, {
        exclude_conversation_id: conversation.conversation_id,
      }),
    ),
    labelled_section("Conversation to shelve", render_abbreviated_transcript(conversation, proposal_reply_head_length)),
  ].join("\n\n");
}

// A proposal is usable with a title and a category; the summary may be empty.
export function parse_taxonomy_proposal(value: unknown): Taxonomy_proposal | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (
    typeof record.title !== "string" ||
    typeof record.summary !== "string" ||
    typeof record.category !== "string"
  ) {
    return null;
  }
  const title = record.title.trim();
  const category = record.category.trim();
  if (!title || !category) return null;
  return { title, summary: record.summary.trim(), category };
}

function labelled_section(label: string, body: string): string {
  return `${label}:\n${body}`;
}
