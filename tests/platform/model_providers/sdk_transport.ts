// The stubbed transport of the SDK: what it saw and what it answers. This module imports nothing at runtime, so the module mock of `@anthropic-ai/sdk` in each chapter's file can import it without a cycle.

export interface Wire_request {
  method: string;
  url: string;
  headers: Headers;
  body: unknown;
}

export type Scripted_answer = (request: Wire_request) => Response | Promise<Response>;

export const sdk_transport = {
  requests: [] as Wire_request[],
  answers: [] as Scripted_answer[],
  unscripted_urls: [] as string[],
};

type Sdk_module = typeof import("@anthropic-ai/sdk");

interface Scripted_message {
  content: unknown[];
  stop_reason: unknown;
  stop_sequence: unknown;
  stop_details?: unknown;
  container?: unknown;
  context_management?: unknown;
  usage?: unknown;
}

function is_streamed(body: unknown): boolean {
  return typeof body === "object" && body !== null && (body as { stream?: unknown }).stream === true;
}

/** A streamed request reads server-sent events: a scripted JSON message becomes the events that build it, each block whole. Any other answer passes unchanged. */
export async function as_streamed_answer(response: Response): Promise<Response> {
  if (!response.ok || !(response.headers.get("content-type") ?? "").startsWith("application/json")) return response;
  const message = (await response.json()) as Scripted_message;
  const events: [string, unknown][] = [
    ["message_start", { type: "message_start", message: { ...message, content: [], stop_reason: null, stop_sequence: null } }],
    ...message.content.flatMap((content_block, index): [string, unknown][] => [
      ["content_block_start", { type: "content_block_start", index, content_block }],
      ["content_block_stop", { type: "content_block_stop", index }],
    ]),
    [
      "message_delta",
      {
        type: "message_delta",
        delta: {
          stop_reason: message.stop_reason,
          stop_sequence: message.stop_sequence,
          stop_details: message.stop_details ?? null,
          container: message.container ?? null,
        },
        usage: message.usage,
        context_management: message.context_management ?? null,
      },
    ],
    ["message_stop", { type: "message_stop" }],
  ];
  const body = events.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join("");
  return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
}

// The real SDK stays in place, so URLs, headers, bodies and error classes are the SDK's own. Only the transport is replaced, and retries are off so a scripted failure resolves at once.
export function with_test_transport(original: Sdk_module): Sdk_module {
  const Original_client = original.default;
  async function test_fetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const request: Wire_request = {
      method: init?.method ?? "GET",
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
    };
    sdk_transport.requests.push(request);
    const answer = sdk_transport.answers.shift();
    if (!answer) {
      sdk_transport.unscripted_urls.push(url);
      throw new Error(`no scripted answer for ${url}`);
    }
    const response = await answer(request);
    return is_streamed(request.body) ? as_streamed_answer(response) : response;
  }
  class Client_with_test_transport extends Original_client {
    constructor(options?: ConstructorParameters<typeof Original_client>[0]) {
      super({ ...options, maxRetries: 0, fetch: test_fetch });
    }
  }
  return { ...original, default: Client_with_test_transport };
}
