import { request_speech } from "@src/openai/openai_client_seam";
import { speech_model, speech_response_format } from "@src/openai/openai_models";

const key = "sk-proj-" + "x".repeat(40);

afterEach(() => {
  vi.unstubAllGlobals();
});

function answer_with(response: Response | Error, requests: { url: string; init: RequestInit }[] = []) {
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    requests.push({ url, init });
    if (response instanceof Error) throw response;
    return response;
  });
  return requests;
}

describe("The speech request", () => {
  test("One request posts the piece with the pinned model, the voice, the mp3 format and the instructions as JSON under the bearer key, and the audio body comes back as the outcome", async () => {
    const requests = answer_with(new Response("mp3 bytes", { status: 200, headers: { "content-type": "audio/mpeg" } }));

    const outcome = await request_speech(key, { input: "Read this.", voice: "cedar", instructions: "Tone: calm." });
    const request = requests[0];

    expect({
      url: request?.url,
      method: request?.init.method,
      authorization: new Headers(request?.init.headers).get("authorization"),
      content_type: new Headers(request?.init.headers).get("content-type"),
      body: JSON.parse(String(request?.init.body)) as unknown,
      status: outcome.status,
      audio: outcome.status === "audio" ? await outcome.audio.text() : null,
    }).toEqual({
      url: "https://api.openai.com/v1/audio/speech",
      method: "POST",
      authorization: `Bearer ${key}`,
      content_type: "application/json",
      body: { model: speech_model, input: "Read this.", voice: "cedar", response_format: speech_response_format, instructions: "Tone: calm." },
      status: "audio",
      audio: "mp3 bytes",
    });
  });

  test("Empty instructions are left out of the body; a 400 that names the input limit is `over_limit`, a 401 is `invalid_api_key`, any other status is `request_failed` with the status and the body, and a request that never reached OpenAI is `request_failed` naming the missing status", async () => {
    const requests = answer_with(new Response("bytes", { status: 200 }));
    await request_speech(key, { input: "Plain.", voice: "marin", instructions: "" });
    const body_without_instructions = JSON.parse(String(requests[0]?.init.body)) as Record<string, unknown>;

    answer_with(new Response('{"error":{"message":"Input of 4908 tokens is over the maximum input limit of 2000 tokens."}}', { status: 400 }));
    const over_limit = await request_speech(key, { input: "Long.", voice: "marin", instructions: "" });

    answer_with(new Response('{"error":{"code":"invalid_api_key"}}', { status: 401 }));
    const rejected = await request_speech(key, { input: "Any.", voice: "marin", instructions: "" });

    answer_with(new Response('{"error":{"code":"rate_limit_exceeded"}}', { status: 429 }));
    const limited = await request_speech(key, { input: "Any.", voice: "marin", instructions: "" });

    answer_with(new TypeError("Failed to fetch"));
    const unreached = await request_speech(key, { input: "Any.", voice: "marin", instructions: "" });

    expect({ has_instructions: "instructions" in body_without_instructions, over_limit, rejected, limited, unreached }).toEqual({
      has_instructions: false,
      over_limit: { status: "over_limit" },
      rejected: { status: "invalid_api_key" },
      limited: { status: "request_failed", detail: 'HTTP 429 — {"error":{"code":"rate_limit_exceeded"}}' },
      unreached: { status: "request_failed", detail: "The request did not reach OpenAI — no HTTP status came back. Failed to fetch" },
    });
  });
});
