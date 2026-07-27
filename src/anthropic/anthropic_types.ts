import type Anthropic from "@anthropic-ai/sdk";

// The one seam onto the SDK's beta message surface. Every other module imports the message/tool/content/stop-reason surface from here and never from the SDK directly, so the eventual promotion out of beta is a one-file change. Transport/model-catalog concepts (Anthropic.ModelInfo, Anthropic.APIError, Anthropic.ErrorType) are unaffected by the endpoint move and stay direct SDK references at their call sites.

export type Message_param = Anthropic.Beta.BetaMessageParam;
export type Message = Anthropic.Beta.BetaMessage;
export type Usage = Anthropic.Beta.BetaUsage;
// The non-streaming variant — this app never streams.
export type Message_create_params = Anthropic.Beta.MessageCreateParamsNonStreaming;
export type Content_block_param = Anthropic.Beta.BetaContentBlockParam;
export type Cache_control = Anthropic.Beta.BetaCacheControlEphemeral;
export type Stop_reason = Anthropic.Beta.BetaStopReason;

export type Tool = Anthropic.Beta.BetaTool;
export type Tool_union = Anthropic.Beta.BetaToolUnion;
// This app never composes an MCP toolset — the one Tool_union member with no `name` field (it carries `mcp_server_name` instead). Bundle-composition code reads `.name` generically across every tool it holds, so it's typed against this narrower union instead.
export type Named_tool_union = Exclude<Tool_union, Anthropic.Beta.BetaMCPToolset>;
export type Tool_use_block = Anthropic.Beta.BetaToolUseBlock;
export type Tool_use_block_param = Anthropic.Beta.BetaToolUseBlockParam;
export type Tool_result_block_param = Anthropic.Beta.BetaToolResultBlockParam;
export type Text_block = Anthropic.Beta.BetaTextBlock;
export type Text_block_param = Anthropic.Beta.BetaTextBlockParam;
export type Redacted_thinking_block = Anthropic.Beta.BetaRedactedThinkingBlock;
export type Redacted_thinking_block_param = Anthropic.Beta.BetaRedactedThinkingBlockParam;
export type Web_search_tool_result_block = Anthropic.Beta.BetaWebSearchToolResultBlock;
export type Web_fetch_tool_result_block = Anthropic.Beta.BetaWebFetchToolResultBlock;
export type Refusal_stop_details = Anthropic.Beta.BetaRefusalStopDetails;
export type Output_config = Anthropic.Beta.BetaOutputConfig;
export type Thinking_config_param = Anthropic.Beta.BetaThinkingConfigParam;
export type Json_output_format = Anthropic.Beta.BetaJSONOutputFormat;
