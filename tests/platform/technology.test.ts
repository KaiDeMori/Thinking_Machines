import "fake-indexeddb/auto";

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

import { IDBFactory as Fake_IDB_factory } from "fake-indexeddb";

import type { Message_create_params } from "@src/anthropic/anthropic_types";

vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

const repository_root = resolve(import.meta.dirname, "../..");
const source_root = join(repository_root, "src");

const anthropic_origin = "https://api.anthropic.com";
const probe_API_key = `sk-ant-${"a".repeat(101)}`;

interface Recorded_request {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string;
}

type Request_responder = (request: Recorded_request) => Response | Promise<Response>;

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  Reflect.set(globalThis, "indexedDB", new Fake_IDB_factory());
  vi.resetModules();
  vi.stubEnv("ANTHROPIC_BASE_URL", "");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function stub_fetch(responder: Request_responder): Recorded_request[] {
  const recorded_requests: Recorded_request[] = [];
  vi.stubGlobal("fetch", async (request_input: RequestInfo | URL, request_options?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    new Headers(request_options?.headers).forEach((value, name) => {
      headers[name] = value;
    });
    const recorded_request: Recorded_request = {
      url: String(request_input),
      method: request_options?.method ?? "GET",
      headers,
      body: typeof request_options?.body === "string" ? request_options.body : "",
    };
    recorded_requests.push(recorded_request);
    return responder(recorded_request);
  });
  return recorded_requests;
}

function JSON_response(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
}

function message_response(text = "probe reply"): Response {
  return JSON_response({
    id: "msg_probe_response",
    type: "message",
    role: "assistant",
    model: "claude-opus-5",
    content: [{ type: "text", text }],
    stop_reason: "end_turn",
    stop_sequence: null,
    usage: { input_tokens: 3, output_tokens: 5 },
  });
}

function models_response(): Response {
  const model = (id: string) => ({ id, display_name: id, created_at: "2026-01-01T00:00:00Z", type: "model" });
  return JSON_response({
    data: [model("claude-opus-5"), model("claude-haiku-4-5-20251001")],
    has_more: false,
    first_id: "claude-opus-5",
    last_id: "claude-haiku-4-5-20251001",
  });
}

function answer_like_anthropic(request: Recorded_request): Response {
  return request.url.includes("/v1/models") ? models_response() : message_response();
}

// Log writes land in call order, so a marker written last and seen in the store proves every earlier write has landed.
async function wait_for_log_writes(): Promise<void> {
  const { append_log_entry_to_browser_store, read_browser_log_as_markdown } = await import("@src/diagnostics/browser_log_store");
  append_log_entry_to_browser_store("flush", "## log_flush_marker\n\n");
  await vi.waitFor(
    async () => {
      expect(await read_browser_log_as_markdown()).toContain("log_flush_marker");
    },
    { timeout: 15_000, interval: 25 },
  );
}

function log_to_browser_store_only(): void {
  vi.stubEnv("MODE", "production");
  vi.stubEnv("DEV", false);
}

async function database_names(): Promise<string[]> {
  const databases = await indexedDB.databases();
  return databases.flatMap((database) => (database.name === undefined ? [] : [database.name])).sort();
}

function relative_source_path(path: string): string {
  return relative(repository_root, path).split(sep).join("/");
}

function source_files(): string[] {
  return readdirSync(source_root, { recursive: true, encoding: "utf8" })
    .map((entry) => join(source_root, entry))
    .filter((path) => statSync(path).isFile());
}

function read_source(path: string): string {
  return readFileSync(path, "utf8");
}

const static_import_pattern = /^(?:import|export)\s+(type\s+)?(?:[^;]*?\sfrom\s+)?[\x22\x27]([^\x22\x27]+)[\x22\x27]/gm;
const dynamic_import_pattern = /\bimport\(\s*[\x22\x27]([^\x22\x27]+)[\x22\x27]\s*\)/g;

function value_specifiers_of(source: string): string[] {
  const specifiers: string[] = [];
  for (const match of source.matchAll(static_import_pattern)) {
    if (match[1] === undefined && match[2] !== undefined) specifiers.push(match[2]);
  }
  for (const match of source.matchAll(dynamic_import_pattern)) {
    if (match[1] !== undefined) specifiers.push(match[1]);
  }
  return specifiers;
}

function package_name_of(specifier: string): string {
  const segments = specifier.split("/");
  return specifier.startsWith("@") ? segments.slice(0, 2).join("/") : (segments[0] ?? specifier);
}

async function render_into_container(markdown_source: string): Promise<HTMLElement> {
  const { render_markdown_to_safe_html } = await import("@src/markdown/render_markdown");
  const container = document.createElement("div");
  container.innerHTML = render_markdown_to_safe_html(markdown_source);
  return container;
}

function origins_of(requests: Recorded_request[]): string[] {
  return [...new Set(requests.map((request) => new URL(request.url, "http://app.invalid").origin))].sort();
}

const single_shot_request: Message_create_params = {
  model: "claude-opus-5",
  max_tokens: 16,
  messages: [{ role: "user", content: "request marker" }],
};

describe("Static client", () => {
  test("A link is opened only when the person clicks it.", async () => {
    const reply = ["[a page](https://example.org/page)", "", `<meta http-equiv="refresh" content="0;url=https://example.org/redirect">`].join("\n");
    const container = await render_into_container(reply);
    expect({
      elements_carrying_an_address: Array.from(container.querySelectorAll("[href], [src], [srcset], [poster], [data]")).map((element) => element.tagName),
      meta_elements: container.querySelectorAll("meta").length,
    }).toEqual({ elements_carrying_an_address: ["A"], meta_elements: 0 });
  });

  test("The API key the person brings travels only to Anthropic.", async () => {
    vi.stubEnv("MODE", "development");
    vi.stubEnv("DEV", true);
    const requests = stub_fetch(answer_like_anthropic);
    const { request_otis_reply, verify_api_key_connection } = await import("@src/anthropic/anthropic_client_seam");
    await verify_api_key_connection(probe_API_key);
    await request_otis_reply(probe_API_key, single_shot_request);
    expect({
      origins_that_receive_the_key: origins_of(requests.filter((request) => JSON.stringify(request).includes(probe_API_key))),
      other_origins_were_contacted: origins_of(requests).some((origin) => origin !== anthropic_origin),
    }).toEqual({ origins_that_receive_the_key: [anthropic_origin], other_origins_were_contacted: true });
  });
});

describe("Themes", () => {
  test("The theme is a preference.", async () => {
    const { read_theme, write_theme } = await import("@src/storage/preference_store");
    write_theme("pastel_bleu");
    expect({
      read_back: read_theme(),
      stored_under: Object.keys(window.localStorage).filter((name) => window.localStorage.getItem(name) === "pastel_bleu"),
    }).toEqual({ read_back: "pastel_bleu", stored_under: ["otis_dio_theme"] });
  });
});

function names_holding(value: string): string[] {
  return Object.keys(window.localStorage).filter((name) => window.localStorage.getItem(name) === value);
}

describe("Fonts", () => {
  test("The reading font, the code font and the text size are preferences.", async () => {
    const { read_code_font, read_font_size, read_reading_font, write_code_font, write_font_size, write_reading_font } = await import("@src/storage/preference_store");
    write_reading_font("atkinson");
    write_code_font("fira_code");
    write_font_size("large");
    expect({
      read_back: [read_reading_font(), read_code_font(), read_font_size()],
      stored_under: [names_holding("atkinson"), names_holding("fira_code"), names_holding("large")],
    }).toEqual({
      read_back: ["atkinson", "fira_code", "large"],
      stored_under: [["otis_dio_reading_font"], ["otis_dio_code_font"], ["otis_dio_font_size"]],
    });
  });
});

describe("Diagnostics log", () => {
  test("The entries are stored in the browser, in their own database, `otis_dio_log`.", async () => {
    log_to_browser_store_only();
    const { log_turn_outcome } = await import("@src/diagnostics/file_log");
    log_turn_outcome("probe outcome");
    await wait_for_log_writes();
    expect(await database_names()).toEqual(["otis_dio_log"]);
  });
});

function files_importing_package(name: string): string[] {
  return source_files()
    .filter((path) => path.endsWith(".ts"))
    .filter((path) => value_specifiers_of(read_source(path)).some((specifier) => !specifier.startsWith(".") && package_name_of(specifier) === name))
    .map(relative_source_path)
    .sort();
}

function holds_unsafe_markup(container: ParentNode): boolean {
  const unsafe_elements = container.querySelectorAll("script, iframe, object, embed, style, [onerror], [onload], [onclick]");
  const scripting_links = Array.from(container.querySelectorAll("a")).filter((link) => link.getAttribute("href")?.startsWith("javascript:"));
  return unsafe_elements.length > 0 || scripting_links.length > 0;
}

describe("Markdown rendering", () => {
  test("Every other markdown text shown inside the app renders through the same pipeline.", () => {
    expect({
      modules_importing_markdown_it: files_importing_package("markdown-it"),
      modules_importing_dompurify: files_importing_package("dompurify"),
      modules_importing_katex: files_importing_package("katex"),
    }).toEqual({
      modules_importing_markdown_it: ["src/manual/render_manual_markdown.ts", "src/markdown/render_markdown.ts"],
      modules_importing_dompurify: ["src/markdown/render_markdown.ts"],
      modules_importing_katex: ["src/markdown/render_markdown.ts"],
    });
  });

  test("The last step of the pipeline sanitises the result.", async () => {
    const { default: DOMPurify } = await import("dompurify");
    const sanitise = vi.spyOn(DOMPurify, "sanitize");
    const { render_markdown_to_safe_html } = await import("@src/markdown/render_markdown");
    const result = render_markdown_to_safe_html("**bold** <script>probe()</script>");
    const sanitiser_input = String(sanitise.mock.calls[0]?.[0]);
    expect({
      sanitiser_calls: sanitise.mock.calls.length,
      input_was_already_rendered: sanitiser_input.includes("<strong>bold</strong>"),
      input_still_held_the_script: sanitiser_input.includes("<script>"),
      result_is_the_sanitiser_output: result === sanitise.mock.results[0]?.value,
    }).toEqual({ sanitiser_calls: 1, input_was_already_rendered: true, input_still_held_the_script: true, result_is_the_sanitiser_output: true });
  });

  test("The last step of the pipeline is the security boundary.", async () => {
    const hostile_replies = [
      `<script>probe()</script>`,
      `<img src="x" onerror="probe()">`,
      `<a href="javascript:probe()">link</a>`,
      `<iframe src="https://example.org"></iframe>`,
      `<svg onload="probe()"></svg>`,
      `<div onclick="probe()">text</div>`,
      `<style>body { display: none }</style>`,
      `<object data="https://example.org"></object>`,
    ];
    const replies_with_surviving_markup = [];
    for (const reply of hostile_replies) {
      if (holds_unsafe_markup(await render_into_container(reply))) replies_with_surviving_markup.push(reply);
    }
    expect(replies_with_surviving_markup).toEqual([]);
  });
});
