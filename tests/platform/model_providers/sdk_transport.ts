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
    return answer(request);
  }
  class Client_with_test_transport extends Original_client {
    constructor(options?: ConstructorParameters<typeof Original_client>[0]) {
      super({ ...options, maxRetries: 0, fetch: test_fetch });
    }
  }
  return { ...original, default: Client_with_test_transport };
}
