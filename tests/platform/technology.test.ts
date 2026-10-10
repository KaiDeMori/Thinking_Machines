import "fake-indexeddb/auto";

import { readdirSync, readFileSync, statSync } from "node:fs";
import { builtinModules } from "node:module";
import { dirname, join, relative, resolve, sep } from "node:path";
import { Readable } from "node:stream";

import { IDBFactory as Fake_IDB_factory } from "fake-indexeddb";

import type { Message, Message_create_params, Message_param, Tool_use_block } from "@src/anthropic/anthropic_types";
import type { Onboarding_step } from "@src/app_router";
import type { Conversation_turn_result } from "@src/otis/conversation_turn";

vi.mock("fflate", async (import_original) => {
  const original = await import_original<typeof import("fflate")>();
  return { ...original, zipSync: vi.fn(original.zipSync), unzipSync: vi.fn(original.unzipSync) };
});

const manual_fixture = vi.hoisted(() => {
  const initial_markdown = "# Fixture Manual\n\n## Fixture Section\n\nFixture paragraph.\n";
  return { initial_markdown, markdown: initial_markdown };
});

vi.mock("node:fs/promises", () => {
  const read_file = vi.fn(async (path: string, encoding?: string) => {
    if (path.includes("Otis_Manual.md")) return manual_fixture.markdown;
    if (path.includes("manual_page_script.ts")) return "const fixture_value: number = 1;\n";
    if (path.endsWith(".woff2") || path.endsWith(".png")) return Buffer.from("fixture bytes");
    return encoding === undefined ? Buffer.from("fixture") : "/* fixture */";
  });
  return { readFile: read_file, default: { readFile: read_file } };
});

vi.mock("fs", async (import_original) => {
  const original = await import_original<typeof import("fs")>();
  const replaced = { ...original, appendFileSync: vi.fn(), mkdirSync: vi.fn() };
  return { ...replaced, default: replaced };
});

vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

const repository_root = resolve(import.meta.dirname, "../..");
const source_root = join(repository_root, "src");
const main_entry = join(source_root, "main.ts");

const anthropic_origin = "https://api.anthropic.com";
const probe_API_key = `sk-ant-${"a".repeat(101)}`;
const resize_observer_at_load = typeof ResizeObserver;
const indexed_database_at_load = typeof indexedDB;

interface Recorded_request {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string;
}

type Request_responder = (request: Recorded_request) => Response | Promise<Response>;

interface Log_entry {
  key: string;
  kind: string;
  detail: string;
  text: string;
}

interface Boot_snapshot {
  new_window_properties: string[];
  helper_names: string[];
  callable_names: string[];
  namespace_members: Record<string, string[]>;
  tabula_rasa_type: string;
  bundled_font_styles: string[];
}

interface Fake_dev_server {
  middlewares: { use: (...parameters: unknown[]) => void };
  watcher: { on: (...parameters: unknown[]) => void };
  ws: { send: (...parameters: unknown[]) => void };
}

type Middleware = (request: unknown, response: unknown, next: (error?: unknown) => void) => void;

let stop_tracking_listeners: () => void = () => {};

// Listeners that an application boot adds to the shared document and window would otherwise outlive the test that installed them.
function start_tracking_listeners(): () => void {
  const document_listeners = vi.spyOn(document, "addEventListener");
  const window_listeners = vi.spyOn(window, "addEventListener");
  return () => {
    for (const [type, listener, options] of document_listeners.mock.calls) document.removeEventListener(type, listener, options);
    for (const [type, listener, options] of window_listeners.mock.calls) window.removeEventListener(type, listener, options);
    document_listeners.mockRestore();
    window_listeners.mockRestore();
  };
}

beforeEach(() => {
  manual_fixture.markdown = manual_fixture.initial_markdown;
  window.localStorage.clear();
  window.sessionStorage.clear();
  Reflect.set(globalThis, "indexedDB", new Fake_IDB_factory());
  document.body.replaceChildren();
  document.querySelectorAll("style[data-bundled-fonts]").forEach((style) => style.remove());
  for (const attribute of ["data-theme", "style", "lang"]) document.documentElement.removeAttribute(attribute);
  Reflect.deleteProperty(window, "otis");
  vi.resetModules();
  vi.stubEnv("ANTHROPIC_BASE_URL", "");
  stop_tracking_listeners = start_tracking_listeners();
});

afterEach(() => {
  stop_tracking_listeners();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "clipboard");
  Reflect.deleteProperty(URL, "createObjectURL");
  Reflect.deleteProperty(URL, "revokeObjectURL");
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

function API_error_response(status: number, error_type: string, message: string): Response {
  return JSON_response({ type: "error", error: { type: error_type, message } }, status, { "x-should-retry": "false" });
}

function answer_like_anthropic(request: Recorded_request): Response {
  return request.url.includes("/v1/models") ? models_response() : message_response();
}

function press_key(target: EventTarget, key_options: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...key_options });
  target.dispatchEvent(event);
  return event;
}

function parse_log_entries(markdown: string): Log_entry[] {
  const entries: Log_entry[] = [];
  let key = "";
  for (const line of markdown.split("\n")) {
    if (line.startsWith("## ")) {
      const header_fields = line.slice(3).split(" · ");
      entries.push({ key, kind: header_fields[1] ?? "", detail: header_fields.slice(2).join(" · "), text: `${line}\n` });
    } else if (line.startsWith("# ")) {
      key = line.slice(2);
    } else {
      const last_entry = entries.at(-1);
      if (last_entry !== undefined) last_entry.text += `${line}\n`;
    }
  }
  return entries;
}

// Log writes land in call order, so an entry written last and seen in the store proves every earlier entry has landed.
async function read_log_entries(): Promise<Log_entry[]> {
  const { append_log_entry_to_browser_store, read_browser_log_as_markdown } = await import("@src/diagnostics/browser_log_store");
  append_log_entry_to_browser_store("flush", "## log_flush_marker\n\n");
  await vi.waitFor(
    async () => {
      expect(await read_browser_log_as_markdown()).toContain("log_flush_marker");
    },
    { timeout: 15_000, interval: 25 },
  );
  return parse_log_entries(await read_browser_log_as_markdown()).filter((entry) => entry.key !== "flush");
}

function log_to_browser_store_only(): void {
  vi.stubEnv("MODE", "production");
  vi.stubEnv("DEV", false);
}

function otis_console_object(): Record<string, unknown> {
  return (window as unknown as { otis: Record<string, unknown> }).otis;
}

function helper_named(name: string): () => unknown {
  const helper = otis_console_object()[name];
  if (typeof helper !== "function") throw new Error(`otis.${name} is not a function`);
  return helper as () => unknown;
}

async function database_names(): Promise<string[]> {
  const databases = await indexedDB.databases();
  return databases.flatMap((database) => (database.name === undefined ? [] : [database.name])).sort();
}

async function create_database(name: string): Promise<void> {
  await new Promise<void>((resolve_creation, reject_creation) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("records");
    };
    request.onsuccess = () => {
      request.result.close();
      resolve_creation();
    };
    request.onerror = () => reject_creation(request.error);
  });
}

async function store_raw_records(records_by_store: Record<string, unknown[]>): Promise<void> {
  const { open_personal_data_database } = await import("@src/storage/indexed_db");
  const database = await open_personal_data_database();
  try {
    await new Promise<void>((resolve_storing, reject_storing) => {
      const transaction = database.transaction(Object.keys(records_by_store), "readwrite");
      for (const [store_name, records] of Object.entries(records_by_store)) {
        for (const record of records) transaction.objectStore(store_name).put(record);
      }
      transaction.oncomplete = () => resolve_storing();
      transaction.onerror = () => reject_storing(transaction.error);
    });
  } finally {
    database.close();
  }
}

function normalised_html(html: string): string {
  const container = document.createElement("div");
  container.innerHTML = html;
  return container.innerHTML;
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

function resolve_relative_module(from_file: string, specifier: string): string | null {
  const base = resolve(dirname(from_file), specifier.split("?")[0] ?? specifier);
  for (const candidate of [base, `${base}.ts`, join(base, "index.ts")]) {
    try {
      if (statSync(candidate).isFile()) return candidate;
    } catch {
      continue;
    }
  }
  return null;
}

interface Reachable_application {
  files: Set<string>;
  packages: Set<string>;
}

// The application is what the entry point imports, directly or through other modules; build-time plugins are outside it.
function reachable_application(): Reachable_application {
  const files = new Set<string>();
  const packages = new Set<string>();
  const pending = [main_entry];
  while (pending.length > 0) {
    const file = pending.pop();
    if (file === undefined || files.has(file)) continue;
    files.add(file);
    if (!file.endsWith(".ts")) continue;
    for (const specifier of value_specifiers_of(read_source(file))) {
      if (!specifier.startsWith(".")) {
        packages.add(package_name_of(specifier));
        continue;
      }
      const target = resolve_relative_module(file, specifier);
      if (target !== null) pending.push(target);
    }
  }
  if (files.size < 2) throw new Error("the entry point imports nothing, so the import crawl is broken");
  return { files, packages };
}

function application_files_matching(pattern: RegExp): string[] {
  return [...reachable_application().files]
    .filter((file) => file.endsWith(".ts") && pattern.test(read_source(file)))
    .map(relative_source_path)
    .sort();
}

function plugin_hook<Hook_type>(hook: unknown): Hook_type {
  return (typeof hook === "function" ? hook : (hook as { handler: Hook_type }).handler) as Hook_type;
}

function serve_with(plugin: { configureServer?: unknown }): { middleware: () => Middleware } {
  let captured: Middleware | null = null;
  const server: Fake_dev_server = {
    middlewares: {
      use: (...parameters) => {
        captured = parameters.at(-1) as Middleware;
      },
    },
    watcher: { on: () => {} },
    ws: { send: () => {} },
  };
  plugin_hook<(server: Fake_dev_server) => void>(plugin.configureServer)(server);
  return {
    middleware: () => {
      if (captured === null) throw new Error("the plugin registered no middleware");
      return captured;
    },
  };
}

async function run_conversation_turn(user_prompt: string, conversation_id = "conversation_probe"): Promise<Conversation_turn_result> {
  const { start_conversation_turn, registered_conversation_turn } = await import("@src/otis/conversation_turn");
  const { create_conversation } = await import("@src/storage/conversation_store");
  const { available_intents } = await import("@src/otis/otis_prose_layers");
  const intent = available_intents[0];
  if (intent === undefined) throw new Error("the build offers no conversation intent");
  const conversation_opening = { role: "user", content: "opening" } as const;
  await create_conversation({ conversation_id, intent_id: intent.intent_id, conversation_opening });
  start_conversation_turn({ api_key: probe_API_key, conversation_id, intent, user_prompt, documents: [] });
  const registered_turn = registered_conversation_turn(conversation_id);
  if (registered_turn === null) throw new Error("the turn was not registered");
  return registered_turn.result;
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

describe("Shorthands", () => {
  test("fflate is the zip library behind the Backup.", async () => {
    const { zipSync } = await import("fflate");
    const { build_backup_archive } = await import("@src/backup/backup_archive");
    const archive = await build_backup_archive({ local_storage: {}, object_stores: {} }, new Date(0));
    expect(archive).toBe(vi.mocked(zipSync).mock.results[0]?.value);
  });

  test("The security boundary is the last step of the pipeline, the step that sanitises the result.", async () => {
    const { default: DOMPurify } = await import("dompurify");
    const sanitise = vi.spyOn(DOMPurify, "sanitize");
    const { render_markdown_to_safe_html } = await import("@src/markdown/render_markdown");
    const result = render_markdown_to_safe_html(String.raw`$x$ [a page](https://example.org) <img src="x" onerror="probe()">`);
    const sanitiser_input = String(sanitise.mock.calls[0]?.[0]);
    expect({
      earlier_steps_reached_the_boundary: sanitiser_input.includes("katex") && sanitiser_input.includes("onerror"),
      boundary_removed_the_handler: !result.includes("onerror"),
      pipeline_output_is_the_boundary_output: result === sanitise.mock.results[0]?.value,
    }).toEqual({ earlier_steps_reached_the_boundary: true, boundary_removed_the_handler: true, pipeline_output_is_the_boundary_output: true });
  });

  test("The helpers are what the app offers in the browser console, all under one name, `otis`.", async () => {
    const snapshot = await boot_snapshot_of({ dev: true });
    expect({
      helpers_that_cannot_be_typed_into_the_console: snapshot.helper_names.filter(
        (name) => !snapshot.callable_names.includes(name) && snapshot.namespace_members[name] === undefined,
      ),
      logging_offers_on_and_off: ["on", "off"].every((member) => snapshot.namespace_members["logging"]?.includes(member)),
    }).toEqual({ helpers_that_cannot_be_typed_into_the_console: [], logging_offers_on_and_off: true });
  });

  test("The console log stream is made of lines tagged by channel, such as `[otis:realms]`.", async () => {
    const { set_logging_enabled } = await import("@src/diagnostics/otis_log");
    set_logging_enabled(true);
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await import("@src/otis/realm_tools");
    expect(log.mock.calls.map((call) => call[0])).toContain("[otis:realms]");
  });

  test("The storage prefix is `otis_dio_`.", async () => {
    log_to_browser_store_only();
    const { storage_prefix } = await import("@src/storage/storage_prefix");
    const { write_language, write_theme } = await import("@src/storage/preference_store");
    const { write_stored_api_key } = await import("@src/storage/technical_config_storage");
    const { set_active_conversation_id } = await import("@src/storage/active_conversation_id_store");
    const { create_conversation } = await import("@src/storage/conversation_store");
    const { log_turn_outcome } = await import("@src/diagnostics/file_log");
    write_theme("dark");
    write_language("deutsch");
    write_stored_api_key(probe_API_key);
    set_active_conversation_id("conversation_one");
    const conversation_opening = { role: "user", content: "opening" } as const;
    await create_conversation({ conversation_id: "conversation_one", intent_id: "learn_about", conversation_opening });
    log_turn_outcome("probe outcome");
    await read_log_entries();
    const names = [...Object.keys(window.localStorage), ...(await database_names())];
    expect({
      prefix: storage_prefix,
      names_without_prefix: names.filter((name) => !name.startsWith(storage_prefix)),
      names_checked: names.length > 0,
    }).toEqual({ prefix: "otis_dio_", names_without_prefix: [], names_checked: true });
  });

  test("jsdom is a simulated browser.", () => {
    const element = document.createElement("div");
    document.body.append(element);
    const box = element.getBoundingClientRect();
    expect({
      user_agent_names_jsdom: navigator.userAgent.includes("jsdom"),
      offers_a_document_and_storage: typeof document.body === "object" && typeof window.localStorage === "object",
      lays_nothing_out: box.width === 0 && box.height === 0,
    }).toEqual({ user_agent_names_jsdom: true, offers_a_document_and_storage: true, lays_nothing_out: true });
  });
});

describe("Static client", () => {
  test("The app runs entirely in the browser.", () => {
    const { files, packages } = reachable_application();
    const node_modules_used = [...packages].filter((name) => name.startsWith("node:") || builtinModules.includes(name)).sort();
    const modules_that_prove_depth = ["anthropic/anthropic_client_seam.ts", "markdown/render_markdown.ts", "backup/backup_archive.ts"];
    expect({
      node_modules_used,
      reached_deep_modules: modules_that_prove_depth.every((path) => files.has(join(source_root, path))),
    }).toEqual({ node_modules_used: [], reached_deep_modules: true });
  });

  test("Beyond the app's own files, the hosted app's network traffic goes from the browser directly to Anthropic's API.", async () => {
    log_to_browser_store_only();
    const requests = stub_fetch(answer_like_anthropic);
    const { request_otis_reply, verify_api_key_connection } = await import("@src/anthropic/anthropic_client_seam");
    await verify_api_key_connection(probe_API_key);
    await request_otis_reply(probe_API_key, single_shot_request);
    await run_conversation_turn("probe prompt");
    expect({
      origins: origins_of(requests),
      direct_fetch_callers: application_files_matching(/\bfetch\(/),
    }).toEqual({ origins: [anthropic_origin], direct_fetch_callers: ["src/diagnostics/file_log.ts"] });
  });

  test("The hosted app's network traffic to Anthropic's API goes through the Anthropic SDK.", async () => {
    const requests = stub_fetch(answer_like_anthropic);
    const { create_anthropic_client, request_otis_reply } = await import("@src/anthropic/anthropic_client_seam");
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    await request_otis_reply(probe_API_key, single_shot_request);
    expect({
      request_count: requests.length,
      user_agents_name_the_SDK: requests.every((request) => request.headers["user-agent"]?.startsWith("Anthropic/JS") === true),
      client_is_an_SDK_instance: create_anthropic_client(probe_API_key) instanceof Anthropic,
      clients_built_in_application_code: application_files_matching(/new Anthropic\(/),
    }).toEqual({
      request_count: 1,
      user_agents_name_the_SDK: true,
      client_is_an_SDK_instance: true,
      clients_built_in_application_code: ["src/anthropic/anthropic_client_seam.ts"],
    });
  });

  test("An image that a reply embeds through markdown is loaded by the browser from the address the reply names.", async () => {
    const container = await render_into_container("![a picture](https://example.org/picture.png)");
    expect(container.querySelector("img")?.getAttribute("src")).toBe("https://example.org/picture.png");
  });

  test("A sound that a reply embeds through raw HTML that the markdown pipeline lets through is loaded by the browser from the address the reply names.", async () => {
    const container = await render_into_container(`<audio controls src="https://example.org/sound.mp3"></audio>`);
    expect(container.querySelector("audio")?.getAttribute("src")).toBe("https://example.org/sound.mp3");
  });

  test("A video that a reply embeds through raw HTML that the markdown pipeline lets through is loaded by the browser from the address the reply names.", async () => {
    const container = await render_into_container(`<video controls src="https://example.org/video.mp4"></video>`);
    expect(container.querySelector("video")?.getAttribute("src")).toBe("https://example.org/video.mp4");
  });

  test("A link is opened only when the person clicks it.", async () => {
    const reply = ["[a page](https://example.org/page)", "", `<meta http-equiv="refresh" content="0;url=https://example.org/redirect">`].join("\n");
    const container = await render_into_container(reply);
    expect({
      elements_carrying_an_address: Array.from(container.querySelectorAll("[href], [src], [srcset], [poster], [data]")).map((element) => element.tagName),
      meta_elements: container.querySelectorAll("meta").length,
    }).toEqual({ elements_carrying_an_address: ["A"], meta_elements: 0 });
  });

  test("The traffic to Anthropic is authenticated with the API key the person brings.", async () => {
    const requests = stub_fetch(answer_like_anthropic);
    const { request_otis_reply, verify_api_key_connection } = await import("@src/anthropic/anthropic_client_seam");
    await verify_api_key_connection(probe_API_key);
    await request_otis_reply(probe_API_key, single_shot_request);
    expect([...new Set(requests.map((request) => request.headers["x-api-key"]))]).toEqual([probe_API_key]);
  });

  test("The API key the person brings is stored in the browser.", async () => {
    stub_fetch(answer_like_anthropic);
    const { render_technical_config_page } = await import("@src/pages/technical_config_page");
    const mount_point = document.createElement("div");
    document.body.append(mount_point);
    render_technical_config_page(mount_point, vi.fn());
    const key_input = await vi.waitFor(() => {
      const input = mount_point.querySelector("textarea");
      if (input === null) throw new Error("the page has not rendered yet");
      return input;
    });
    key_input.value = probe_API_key;
    key_input.dispatchEvent(new Event("input", { bubbles: true }));
    mount_point.querySelector("button")?.click();
    const key_is_stored = () => Object.keys(window.localStorage).some((name) => window.localStorage.getItem(name) === probe_API_key);
    await vi.waitFor(() => expect(key_is_stored()).toBe(true), { timeout: 10_000 });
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

  test("When Otis searches the web, the request uses Anthropic's web search tool.", async () => {
    vi.stubEnv("DEV", false);
    const requests = stub_fetch(answer_like_anthropic);
    await run_conversation_turn("probe prompt");
    const turn_request = requests.find((request) => request.url.includes("/v1/messages"));
    const tools = (JSON.parse(turn_request?.body ?? "{}") as { tools?: { name: string; type?: string }[] }).tools ?? [];
    expect(tools.find((tool) => tool.name === "web_search")?.type).toMatch(/^web_search_[0-9]+$/);
  });

  test("When Otis searches the web, the search runs on Anthropic's servers.", async () => {
    const { drive_tool_loop } = await import("@src/anthropic/anthropic_client_seam");
    const { online_native_tools } = await import("@src/anthropic/anthropic_models");
    const dispatch = vi.fn();
    const message = {
      id: "msg_search",
      type: "message",
      role: "assistant",
      model: "claude-opus-5",
      content: [
        { type: "server_tool_use", id: "srvtoolu_probe", name: "web_search", input: { query: "probe" } },
        { type: "web_search_tool_result", tool_use_id: "srvtoolu_probe", content: [] },
        { type: "text", text: "found it" },
      ],
      stop_reason: "end_turn",
      stop_sequence: null,
      usage: { input_tokens: 3, output_tokens: 5 },
    } as unknown as Message;
    const outcome = await drive_tool_loop(async () => message, [{ role: "user", content: "search" }], dispatch);
    const web_search_tool = online_native_tools.find((tool) => tool.name === "web_search");
    expect({
      app_dispatches: dispatch.mock.calls.length,
      outcome_status: outcome.status,
      tool_is_defined_by_the_app: web_search_tool !== undefined && "input_schema" in web_search_tool,
    }).toEqual({ app_dispatches: 0, outcome_status: "reply_ready", tool_is_defined_by_the_app: false });
  });

  test("The app learns whether Anthropic can be reached from the outcome of each request.", async () => {
    const { request_otis_reply } = await import("@src/anthropic/anthropic_client_seam");
    const outcomes = [];
    stub_fetch(() => message_response());
    outcomes.push(await request_otis_reply(probe_API_key, single_shot_request));
    stub_fetch(() => API_error_response(500, "api_error", "probe failure"));
    outcomes.push(await request_otis_reply(probe_API_key, single_shot_request));
    stub_fetch(() => Promise.reject(new TypeError("Failed to fetch")));
    outcomes.push(await request_otis_reply(probe_API_key, single_shot_request));
    expect(outcomes.map((outcome) => [outcome.status, "http_status" in outcome ? outcome.http_status : null])).toEqual([
      ["reply_ready", null],
      ["provider_transient", 500],
      ["request_unreachable", null],
    ]);
  }, 30_000);

  test("When a request never reached Anthropic, the app learns that there is no connection.", async () => {
    const { request_otis_reply } = await import("@src/anthropic/anthropic_client_seam");
    stub_fetch(() => Promise.reject(new TypeError("Failed to fetch")));
    const outcome = await request_otis_reply(probe_API_key, single_shot_request);
    expect({ status: outcome.status, answered_with_an_http_status: "http_status" in outcome }).toEqual({
      status: "request_unreachable",
      answered_with_an_http_status: false,
    });
  }, 30_000);

  test("When a request is answered with an HTTP 401, the app learns that the API key is invalid.", async () => {
    stub_fetch(() => API_error_response(401, "authentication_error", "invalid x-api-key"));
    const { verify_api_key_connection } = await import("@src/anthropic/anthropic_client_seam");
    expect(await verify_api_key_connection(probe_API_key)).toEqual({ status: "invalid_api_key" });
  });
});

describe("Target platform", () => {
  test("Every hotkey that uses `Ctrl` works with `Cmd` as well, so the hotkeys work the same on macOS.", async () => {
    const { install_submit_shortcuts } = await import("@src/input_shortcuts");
    const { install_log_export_hotkey, is_log_export_overlay_open } = await import("@src/diagnostics/log_export_overlay");
    const { install_model_selection_hotkey, model_selection_section_id } = await import("@src/model_selection_hotkey");
    install_submit_shortcuts();
    install_log_export_hotkey();
    install_model_selection_hotkey();

    const form = document.createElement("div");
    const text_area = document.createElement("textarea");
    const submit_button = document.createElement("button");
    submit_button.dataset.submitShortcut = "";
    const send_button = document.createElement("button");
    send_button.dataset.sendShortcut = "";
    const model_selection_section = document.createElement("section");
    model_selection_section.id = model_selection_section_id;
    form.append(text_area, submit_button);
    document.body.append(form, send_button, model_selection_section);
    const clicks = { submit: 0, send: 0 };
    submit_button.addEventListener("click", () => (clicks.submit += 1));
    send_button.addEventListener("click", () => (clicks.send += 1));

    const outcome_with = (modifier: "ctrlKey" | "metaKey") => {
      clicks.submit = 0;
      clicks.send = 0;
      window.localStorage.clear();
      model_selection_section.hidden = true;
      press_key(text_area, { key: "Enter", [modifier]: true });
      press_key(document.body, { key: "Enter", [modifier]: true });
      press_key(document, { key: "F", shiftKey: true, [modifier]: true });
      const log_export_opened = is_log_export_overlay_open();
      press_key(document, { key: "Escape" });
      const log_export_closed_again = !is_log_export_overlay_open();
      press_key(document, { key: "L", code: "KeyL", shiftKey: true, [modifier]: true });
      return {
        submit_in_text_area: clicks.submit === 1,
        send_from_anywhere: clicks.send === 1,
        log_export_opens: log_export_opened && log_export_closed_again,
        model_selection_toggles: !model_selection_section.hidden,
      };
    };

    const works = { submit_in_text_area: true, send_from_anywhere: true, log_export_opens: true, model_selection_toggles: true };
    expect({ ctrl: outcome_with("ctrlKey"), cmd: outcome_with("metaKey") }).toEqual({ ctrl: works, cmd: works });
  });
});

interface Emitted_file {
  type: string;
  fileName: string;
  source: string;
}

async function emit_manual_files(): Promise<Emitted_file[]> {
  const { manual_page_plugin } = await import("@src/manual/manual_page_plugin");
  const emitted_files: Emitted_file[] = [];
  const context = { emitFile: (file: Emitted_file) => emitted_files.push(file) };
  await plugin_hook<(this: typeof context) => Promise<void>>(manual_page_plugin(repository_root).generateBundle).call(context);
  return emitted_files;
}

async function request_manual_from_dev_server(): Promise<{ body: string; content_type: string | undefined }> {
  const { manual_page_plugin } = await import("@src/manual/manual_page_plugin");
  const { middleware } = serve_with(manual_page_plugin(repository_root));
  return new Promise((resolve_request, reject_request) => {
    const headers: Record<string, string> = {};
    const response = {
      setHeader: (name: string, value: string) => {
        headers[name] = value;
      },
      end: (body: string) => resolve_request({ body, content_type: headers["Content-Type"] }),
    };
    middleware()({ url: "/Otis_Manual.html?probe=1" }, response, reject_request);
  });
}

describe("Build", () => {
  test("The app is a TypeScript project.", () => {
    const javascript_files = source_files().filter((path) => /[.](?:js|jsx|mjs|cjs)$/.test(path));
    expect({
      javascript_files: javascript_files.map(relative_source_path),
      entry_is_typescript: statSync(main_entry).isFile(),
    }).toEqual({ javascript_files: [], entry_is_typescript: true });
  });

  test("Beside the app, the build emits the manual as one self-contained HTML file, `Otis_Manual.html`.", async () => {
    const emitted_files = await emit_manual_files();
    const manual_document = emitted_files.find((file) => file.fileName === "Otis_Manual.html");
    const parsed = new DOMParser().parseFromString(manual_document?.source ?? "", "text/html");
    const references = Array.from(parsed.querySelectorAll("[src], [href]")).map((element) => element.getAttribute("src") ?? element.getAttribute("href") ?? "");
    expect({
      emitted_as_an_asset: manual_document?.type === "asset",
      references_to_other_files: references.filter((reference) => !reference.startsWith("data:") && !reference.startsWith("#")),
      heading_of_the_fixture_is_rendered: parsed.querySelector("h2")?.textContent,
    }).toEqual({ emitted_as_an_asset: true, references_to_other_files: [], heading_of_the_fixture_is_rendered: "Fixture Section" });
  });

  test("The build emits the markdown source of the manual beside `Otis_Manual.html`.", async () => {
    const emitted_files = await emit_manual_files();
    const manual_document = emitted_files.find((file) => file.fileName === "Otis_Manual.html");
    const markdown_source = emitted_files.find((file) => file.fileName.endsWith(".md"));
    expect({
      same_folder:
        markdown_source !== undefined && manual_document !== undefined && dirname(markdown_source.fileName) === dirname(manual_document.fileName),
      source: markdown_source?.source,
    }).toEqual({ same_folder: true, source: manual_fixture.markdown });
  });

  test("The dev server renders the manual on request.", async () => {
    const first_response = await request_manual_from_dev_server();
    manual_fixture.markdown = "# Changed Manual\n\n## Changed Section\n";
    const second_response = await request_manual_from_dev_server();
    expect({
      first_shows_first_source: first_response.body.includes("Fixture Section"),
      second_shows_changed_source: second_response.body.includes("Changed Section") && !second_response.body.includes("Fixture Section"),
      content_type: second_response.content_type,
    }).toEqual({ first_shows_first_source: true, second_shows_changed_source: true, content_type: "text/html; charset=utf-8" });
  });

  test("The bundle carries the Anthropic SDK.", () => {
    expect(["@anthropic-ai/sdk"].filter((name) => !reachable_application().packages.has(name))).toEqual([]);
  });

  test("The bundle carries the libraries of the markdown pipeline (Markdown rendering): markdown-it with its TeX plugin, KaTeX, and DOMPurify.", () => {
    const pipeline_libraries = ["markdown-it", "@mdit/plugin-tex", "katex", "dompurify"];
    expect(pipeline_libraries.filter((name) => !reachable_application().packages.has(name))).toEqual([]);
  });

  test("The bundle carries fflate, the zip library behind the Backup.", () => {
    expect(["fflate"].filter((name) => !reachable_application().packages.has(name))).toEqual([]);
  });
});

describe("Delivering an update", () => {
  test("An open page keeps running the version it loaded.", () => {
    expect(application_files_matching(/serviceWorker|import[.]meta[.]hot|EventSource|WebSocket/)).toEqual([]);
  });
});

function button_labelled(container: ParentNode, label: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll("button")).find((candidate) => candidate.textContent === label);
  if (button === undefined) throw new Error(`no button is labelled "${label}"`);
  return button;
}

function group_headed(container: ParentNode, heading: string): HTMLElement {
  const group = Array.from(container.querySelectorAll("h2")).find((candidate) => candidate.textContent === heading)?.parentElement;
  if (group === null || group === undefined) throw new Error(`no group is headed "${heading}"`);
  return group;
}

function theme_of_document(): string | null {
  return document.documentElement.getAttribute("data-theme");
}

function rule_body_of(stylesheet: string, selector: string): string {
  const selector_start = stylesheet.indexOf(selector);
  if (selector_start === -1) return "";
  const body_start = stylesheet.indexOf("{", selector_start);
  return stylesheet.slice(body_start, stylesheet.indexOf("}", body_start));
}

const boot_snapshots = new Map<boolean, Promise<Boot_snapshot>>();

async function boot_application(dev: boolean): Promise<Boot_snapshot> {
  vi.stubEnv("DEV", dev);
  vi.resetModules();
  Reflect.deleteProperty(window, "otis");
  const properties_before = new Set(Object.keys(window));
  await import("@src/main");
  const helpers = otis_console_object();
  const namespace_members: Record<string, string[]> = {};
  for (const [name, value] of Object.entries(helpers)) {
    if (typeof value === "object" && value !== null) namespace_members[name] = Object.keys(value).sort();
  }
  return {
    new_window_properties: Object.keys(window).filter((name) => !properties_before.has(name)),
    helper_names: Object.keys(helpers).sort(),
    callable_names: Object.keys(helpers).filter((name) => typeof helpers[name] === "function").sort(),
    namespace_members,
    tabula_rasa_type: typeof helpers.tabula_rasa,
    bundled_font_styles: Array.from(document.querySelectorAll("style[data-bundled-fonts]")).map((style) => style.textContent ?? ""),
  };
}

// Booting evaluates the whole application, so each kind of build is booted once and every test reads the same recorded result.
function boot_snapshot_of(parts: { dev: boolean }): Promise<Boot_snapshot> {
  const existing_snapshot = boot_snapshots.get(parts.dev);
  if (existing_snapshot !== undefined) return existing_snapshot;
  const started_snapshot = boot_application(parts.dev);
  boot_snapshots.set(parts.dev, started_snapshot);
  return started_snapshot;
}

describe("Themes", () => {
  test("The theme is a preference.", async () => {
    const { read_theme, write_theme } = await import("@src/storage/preference_store");
    write_theme("pastel_bleu");
    expect({
      read_back: read_theme(),
      stored_under: Object.keys(window.localStorage).filter((name) => window.localStorage.getItem(name) === "pastel_bleu"),
    }).toEqual({ read_back: "pastel_bleu", stored_under: ["otis_dio_theme"] });
  });

  test("The theme is resolved through the theme catalog.", async () => {
    const { default_theme_id, theme_ids } = await import("@src/theme/theme_catalog");
    const { read_theme, write_theme } = await import("@src/storage/preference_store");
    const catalog_themes_read_back = theme_ids.map((theme_id) => {
      write_theme(theme_id);
      return read_theme();
    });
    write_theme("not_in_the_catalog");
    expect({ catalog_themes_read_back, off_catalog_theme_reads_as: read_theme() }).toEqual({
      catalog_themes_read_back: [...theme_ids],
      off_catalog_theme_reads_as: default_theme_id,
    });
  });

  test("The default theme is `light`.", async () => {
    const { read_theme } = await import("@src/storage/preference_store");
    const { apply_theme } = await import("@src/theme/theme_application");
    apply_theme();
    expect({ read: read_theme(), applied: theme_of_document() }).toEqual({ read: "light", applied: "light" });
  });

  test("`apply_theme` writes the theme's id to the `data-theme` attribute of the document root.", async () => {
    const { theme_ids } = await import("@src/theme/theme_catalog");
    const { write_theme } = await import("@src/storage/preference_store");
    const { apply_theme } = await import("@src/theme/theme_application");
    const applied = theme_ids.map((theme_id) => {
      write_theme(theme_id);
      apply_theme();
      return theme_of_document();
    });
    expect(applied).toEqual([...theme_ids]);
  });

  test("The stylesheets select their colour tokens by the `data-theme` attribute.", async () => {
    const { default_theme_id, theme_ids } = await import("@src/theme/theme_catalog");
    const tokens = read_source(join(source_root, "styles", "theme_tokens.css"));
    const other_themes = theme_ids.filter((theme_id) => theme_id !== default_theme_id);
    const themes_selected_by_attribute = other_themes.filter((theme_id) =>
      rule_body_of(tokens, `[data-theme="${theme_id}"]`).includes("--color-canvas"),
    );
    expect(themes_selected_by_attribute).toEqual(other_themes);
  });

  test("The router applies the theme on every navigation.", async () => {
    const { create_navigate } = await import("@src/app_router");
    const { write_theme } = await import("@src/storage/preference_store");
    const mount_point = document.createElement("div");
    document.body.append(mount_point);
    const navigate = create_navigate(mount_point);
    const applied: (string | null)[] = [];
    for (const [theme_id, route] of [
      ["dark", { name: "preload" }],
      ["pastel_bleu", { name: "config_hub" }],
      ["white_on_black", { name: "appearance" }],
    ] as const) {
      write_theme(theme_id);
      navigate(route);
      applied.push(theme_of_document());
    }
    expect(applied).toEqual(["dark", "pastel_bleu", "white_on_black"]);
  });

  test("The Appearance page applies the theme live.", async () => {
    const { render_appearance_page } = await import("@src/pages/appearance_page");
    const { current_UI_strings } = await import("@src/localisation/current_UI_strings");
    const mount_point = document.createElement("div");
    document.body.append(mount_point);
    render_appearance_page(mount_point, vi.fn());
    const theme_labels = current_UI_strings().appearance.theme_options;
    const applied: (string | null)[] = [];
    for (const theme_id of ["pastel_rose", "black_on_white", "dark"] as const) {
      button_labelled(mount_point, theme_labels[theme_id]).click();
      applied.push(theme_of_document());
    }
    expect(applied).toEqual(["pastel_rose", "black_on_white", "dark"]);
  });
});

interface Declared_face {
  family: string;
  url: string;
  format: string;
}

function font_faces_declared_in(css: string): Declared_face[] {
  return css
    .split("@font-face")
    .slice(1)
    .map((rule) => ({
      family: /font-family:\s*"([^"]+)"/.exec(rule)?.[1] ?? "",
      url: /url\("([^"]+)"\)/.exec(rule)?.[1] ?? "",
      format: /format\("([^"]+)"\)/.exec(rule)?.[1] ?? "",
    }));
}

function applied_fonts(): { body: string; mono: string; size: string } {
  const style = document.documentElement.style;
  return { body: style.getPropertyValue("--font-body"), mono: style.getPropertyValue("--font-mono"), size: style.fontSize };
}

function names_holding(value: string): string[] {
  return Object.keys(window.localStorage).filter((name) => window.localStorage.getItem(name) === value);
}

async function fonts_the_catalog_names(reading_font_id: string, code_font_id: string, size_id: string): Promise<ReturnType<typeof applied_fonts>> {
  const { code_font_options, reading_font_options, size_steps } = await import("@src/fonts/font_catalog");
  return {
    body: reading_font_options.find((option) => option.id === reading_font_id)?.css_font_family ?? "missing",
    mono: code_font_options.find((option) => option.id === code_font_id)?.css_font_family ?? "missing",
    size: `${size_steps.find((step) => step.id === size_id)?.root_percent}%`,
  };
}

describe("Fonts", () => {
  test("The app ships its own font faces: Atkinson Hyperlegible, Fira Code, DejaVu Serif, DejaVu Sans, DejaVu Sans Mono, and Noto Color Emoji.", async () => {
    const { register_bundled_fonts } = await import("@src/fonts/bundled_fonts");
    register_bundled_fonts();
    const css = document.querySelector("style[data-bundled-fonts]")?.textContent ?? "";
    const families = [...new Set(font_faces_declared_in(css).map((face) => face.family))].sort();
    const shipped = ["Atkinson Hyperlegible", "Fira Code", "DejaVu Serif", "DejaVu Sans", "DejaVu Sans Mono", "Noto Color Emoji"];
    expect(families).toEqual(shipped.sort());
  });

  test("The font faces are shipped as woff2 files.", async () => {
    const { register_bundled_fonts } = await import("@src/fonts/bundled_fonts");
    register_bundled_fonts();
    const faces = font_faces_declared_in(document.querySelector("style[data-bundled-fonts]")?.textContent ?? "");
    expect({
      faces_are_declared: faces.length > 0,
      urls_not_ending_in_woff2: faces.filter((face) => !face.url.endsWith(".woff2")).map((face) => face.url),
      formats_other_than_woff2: faces.filter((face) => face.format !== "woff2").map((face) => face.format),
    }).toEqual({ faces_are_declared: true, urls_not_ending_in_woff2: [], formats_other_than_woff2: [] });
  });

  test("At boot, `register_bundled_fonts` injects one `@font-face` rule per face.", async () => {
    const snapshot = await boot_snapshot_of({ dev: false });
    const { bundled_faces } = await import("@src/fonts/bundled_fonts");
    const rules = snapshot.bundled_font_styles.flatMap((css) => font_faces_declared_in(css));
    expect({
      style_elements: snapshot.bundled_font_styles.length,
      rules: rules.length,
      faces_with_exactly_one_rule: bundled_faces.filter((face) => rules.filter((rule) => rule.url === face.url).length === 1).length,
    }).toEqual({ style_elements: 1, rules: bundled_faces.length, faces_with_exactly_one_rule: bundled_faces.length });
  });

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

  test("`apply_font` resolves the reading font, the code font and the text size through the font catalog.", async () => {
    const catalog = await import("@src/fonts/font_catalog");
    const { write_code_font, write_font_size, write_reading_font } = await import("@src/storage/preference_store");
    const { apply_font } = await import("@src/fonts/font_application");
    write_reading_font("dejavu_serif");
    write_code_font("dejavu_sans_mono");
    write_font_size("jumbo");
    apply_font();
    const chosen_from_the_catalog = applied_fonts();
    write_reading_font("not_in_the_catalog");
    write_code_font("not_in_the_catalog");
    write_font_size("not_in_the_catalog");
    apply_font();
    expect({ chosen_from_the_catalog, outside_the_catalog: applied_fonts() }).toEqual({
      chosen_from_the_catalog: await fonts_the_catalog_names("dejavu_serif", "dejavu_sans_mono", "jumbo"),
      outside_the_catalog: await fonts_the_catalog_names(catalog.default_reading_font_id, catalog.default_code_font_id, catalog.default_size_id),
    });
  });

  test("`apply_font` writes the body font, the mono font and the root font size to the document root.", async () => {
    const { write_code_font, write_font_size, write_reading_font } = await import("@src/storage/preference_store");
    const { apply_font } = await import("@src/fonts/font_application");
    write_reading_font("atkinson");
    write_code_font("fira_code");
    write_font_size("large");
    apply_font();
    expect(Array.from(document.documentElement.style).sort()).toEqual(["--font-body", "--font-mono", "font-size"]);
  });

  test("The router applies the reading font, the code font and the text size on every navigation.", async () => {
    const { create_navigate } = await import("@src/app_router");
    const { write_code_font, write_font_size, write_reading_font } = await import("@src/storage/preference_store");
    const mount_point = document.createElement("div");
    document.body.append(mount_point);
    const navigate = create_navigate(mount_point);
    const choices = [
      ["dejavu_serif", "fira_code", "small", { name: "preload" }],
      ["atkinson", "dejavu_sans_mono", "large", { name: "config_hub" }],
      ["fira_code", "mono_default", "jumbo", { name: "appearance" }],
    ] as const;
    const applied = [];
    const expected = [];
    for (const [reading_font_id, code_font_id, size_id, route] of choices) {
      write_reading_font(reading_font_id);
      write_code_font(code_font_id);
      write_font_size(size_id);
      navigate(route);
      applied.push(applied_fonts());
      expected.push(await fonts_the_catalog_names(reading_font_id, code_font_id, size_id));
    }
    expect(applied).toEqual(expected);
  });

  test("The Appearance page applies the reading font, the code font and the text size live.", async () => {
    const { code_font_options, reading_font_options } = await import("@src/fonts/font_catalog");
    const { render_appearance_page } = await import("@src/pages/appearance_page");
    const { current_UI_strings } = await import("@src/localisation/current_UI_strings");
    const text = current_UI_strings();
    const mount_point = document.createElement("div");
    document.body.append(mount_point);
    render_appearance_page(mount_point, vi.fn());
    const reading_font_name = reading_font_options.find((option) => option.id === "dejavu_sans")?.display_name ?? "missing";
    const code_font_name = code_font_options.find((option) => option.id === "fira_code")?.display_name ?? "missing";
    const size_label = (text.appearance.size_step_labels as Record<string, string>)["jumbo"] ?? "missing";
    button_labelled(group_headed(mount_point, text.appearance.reading_font_heading), reading_font_name).click();
    button_labelled(group_headed(mount_point, text.appearance.code_font_heading), code_font_name).click();
    button_labelled(group_headed(mount_point, text.appearance.size_heading), size_label).click();
    expect(applied_fonts()).toEqual(await fonts_the_catalog_names("dejavu_sans", "fira_code", "jumbo"));
  });
});

function tool_use_of(name: string): Tool_use_block {
  return { type: "tool_use", id: `toolu_${name}`, name, input: { question: "probe" } } as unknown as Tool_use_block;
}

function probe_tool(name: string) {
  return { name, description: "a tool of the probe", input_schema: { type: "object" as const, properties: {} } };
}

describe("Diagnostics log", () => {
  test("The diagnostics log records the requests to the model.", async () => {
    log_to_browser_store_only();
    stub_fetch(answer_like_anthropic);
    const { request_otis_reply } = await import("@src/anthropic/anthropic_client_seam");
    await request_otis_reply(probe_API_key, single_shot_request);
    const entries = await read_log_entries();
    expect(entries.filter((entry) => entry.kind === "model →").map((entry) => entry.text.includes("request marker"))).toEqual([true]);
  });

  test("The diagnostics log records the responses to the requests to the model.", async () => {
    log_to_browser_store_only();
    stub_fetch(answer_like_anthropic);
    const { request_otis_reply } = await import("@src/anthropic/anthropic_client_seam");
    await request_otis_reply(probe_API_key, single_shot_request);
    const entries = await read_log_entries();
    expect(entries.filter((entry) => entry.kind === "model ←").map((entry) => entry.text.includes("msg_probe_response"))).toEqual([true]);
  });

  test("The diagnostics log records every tool call.", async () => {
    log_to_browser_store_only();
    const { compose_tool_bundles } = await import("@src/otis/tool_composition");
    const { dispatch } = compose_tool_bundles([
      { tools: [probe_tool("probe_answer")], dispatch: async () => ({ text: "answered", is_error: false }) },
      { tools: [probe_tool("probe_refusal")], dispatch: async () => ({ text: "refused", is_error: true }) },
    ]);
    await dispatch(tool_use_of("probe_answer"));
    await dispatch(tool_use_of("probe_refusal"));
    const entries = await read_log_entries();
    expect(entries.filter((entry) => entry.kind === "tool").map((entry) => entry.detail)).toEqual(["probe_answer", "probe_refusal"]);
  });

  test("The diagnostics log records the start of a conversation turn.", async () => {
    log_to_browser_store_only();
    stub_fetch(answer_like_anthropic);
    await run_conversation_turn("start marker");
    const entries = await read_log_entries();
    expect(entries.filter((entry) => entry.kind === "turn_start").map((entry) => entry.text.includes("start marker"))).toEqual([true]);
  });

  test("The diagnostics log records the outcome of a conversation turn.", async () => {
    log_to_browser_store_only();
    stub_fetch(answer_like_anthropic);
    await run_conversation_turn("first turn", "conversation_answered");
    stub_fetch(() => API_error_response(400, "invalid_request_error", "probe refusal"));
    await run_conversation_turn("second turn", "conversation_failed");
    const entries = await read_log_entries();
    const outcomes = entries.filter((entry) => entry.kind === "turn_outcome").map((entry) => entry.detail.split(" ")[0]);
    expect(outcomes).toEqual(["reply_ready", "request_invalid"]);
  });

  test("The diagnostics log records each onboarding step.", async () => {
    log_to_browser_store_only();
    const { render_onboarding_step } = await import("@src/pages/onboarding/onboarding");
    const steps: Onboarding_step[] = ["language", "appearance", "visual_representation", "welcome", "meet_otis"];
    for (const step of steps) {
      const mount_point = document.createElement("div");
      document.body.append(mount_point);
      render_onboarding_step(mount_point, vi.fn(), step);
      if (step === "welcome" || step === "meet_otis") {
        await vi.waitFor(() => expect(mount_point.querySelector("h1")).not.toBeNull(), { timeout: 15_000 });
      }
    }
    const entries = await read_log_entries();
    expect(entries.filter((entry) => entry.kind === "onboarding").map((entry) => entry.detail.replace("reached step: ", ""))).toEqual(steps);
  });

  test("The diagnostics log records every uncaught error.", async () => {
    log_to_browser_store_only();
    const { install_uncaught_error_logging } = await import("@src/diagnostics/uncaught_error_logging");
    install_uncaught_error_logging();
    window.dispatchEvent(new ErrorEvent("error", { message: "probe script error", error: new Error("probe script error") }));
    window.dispatchEvent(Object.assign(new Event("unhandledrejection"), { reason: new Error("probe rejection") }));
    const entries = await read_log_entries();
    expect(
      entries
        .filter((entry) => entry.kind === "uncaught")
        .map((entry) => [entry.detail, entry.text.includes("probe script error") || entry.text.includes("probe rejection")]),
    ).toEqual([
      ["error", true],
      ["unhandledrejection", true],
    ]);
  });

  test("The diagnostics log records the fallbacks of the preferences, once per entry and page load.", async () => {
    log_to_browser_store_only();
    const first_page_load = await import("@src/storage/preference_store");
    first_page_load.write_theme("not_a_theme");
    first_page_load.write_reading_font("not_a_font");
    first_page_load.read_theme();
    first_page_load.read_theme();
    first_page_load.read_reading_font();
    await read_log_entries();
    vi.resetModules();
    const second_page_load = await import("@src/storage/preference_store");
    second_page_load.read_theme();
    const entries = await read_log_entries();
    expect(entries.filter((entry) => entry.kind === "preference").map((entry) => entry.detail)).toEqual([
      "otis_dio_theme",
      "otis_dio_reading_font",
      "otis_dio_theme",
    ]);
  });

  test("Each entry is a markdown block.", async () => {
    log_to_browser_store_only();
    const { log_tool_call } = await import("@src/diagnostics/file_log");
    log_tool_call({ tool_name: "probe_tool", input: { question: "probe" }, result: { answer: "probe" } });
    const entry_text = (await read_log_entries())[0]?.text ?? "";
    expect({
      starts_with_a_level_two_heading: /^## /.test(entry_text),
      has_a_fenced_JSON_block: /^```json\n[\s\S]+?\n```$/m.test(entry_text),
    }).toEqual({ starts_with_a_level_two_heading: true, has_a_fenced_JSON_block: true });
  });

  test("The entries are stored in the browser, in their own database, `otis_dio_log`.", async () => {
    log_to_browser_store_only();
    const { log_turn_outcome } = await import("@src/diagnostics/file_log");
    log_turn_outcome("probe outcome");
    await read_log_entries();
    expect(await database_names()).toEqual(["otis_dio_log"]);
  });

  test("The database `otis_dio_log` keeps only the most recent entries.", async () => {
    log_to_browser_store_only();
    const { append_log_entry_to_browser_store } = await import("@src/diagnostics/browser_log_store");
    const written_entries = 600;
    for (let index = 0; index < written_entries; index += 1) append_log_entry_to_browser_store("session", `## entry ${index}\n\n`);
    const kept = (await read_log_entries()).map((entry) => entry.text);
    expect({
      newest_is_kept: kept.some((text) => text.startsWith(`## entry ${written_entries - 1}\n`)),
      oldest_is_kept: kept.some((text) => text.startsWith("## entry 0\n")),
      fewer_than_written: kept.length < written_entries,
    }).toEqual({ newest_is_kept: true, oldest_is_kept: false, fewer_than_written: true });
  });

  test("On the dev server, the same entries are also written to files under `logs/`.", async () => {
    vi.stubEnv("MODE", "development");
    vi.stubEnv("DEV", true);
    const { file_log_dev_plugin } = await import("@src/dev/file_log_dev_plugin");
    const { file_log_route } = await import("@src/dev/file_log_route");
    const { appendFileSync } = await import("fs");
    const { log_turn_outcome, set_log_key } = await import("@src/diagnostics/file_log");
    const { read_browser_log_as_markdown } = await import("@src/diagnostics/browser_log_store");
    const { middleware } = serve_with(file_log_dev_plugin("logs"));
    stub_fetch(async (request) => {
      if (request.url !== file_log_route) return JSON_response({});
      await new Promise<void>((resolve_delivery) => {
        const incoming = Object.assign(Readable.from([Buffer.from(request.body)]), { method: "POST" });
        middleware()(incoming, { setHeader: () => {}, end: () => resolve_delivery() }, () => {});
      });
      return JSON_response({ ok: true });
    });
    set_log_key("probe_key");
    log_turn_outcome("first outcome");
    log_turn_outcome("second outcome");
    const appended = vi.mocked(appendFileSync).mock.calls;
    await vi.waitFor(() => expect(appended.length).toBe(2), { timeout: 10_000 });
    await read_log_entries();
    const browser_log = await read_browser_log_as_markdown();
    expect({
      file_paths: appended.map(([path]) => String(path).split(sep).join("/")),
      entries_also_in_the_browser_log: appended.map(([, text]) => browser_log.includes(String(text))),
    }).toEqual({ file_paths: ["logs/probe_key.log.md", "logs/probe_key.log.md"], entries_also_in_the_browser_log: [true, true] });
  });

  test("The log is read through its export.", async () => {
    log_to_browser_store_only();
    const { log_uncaught_error } = await import("@src/diagnostics/file_log");
    const { open_log_export_overlay } = await import("@src/diagnostics/log_export_overlay");
    log_uncaught_error({ source: "probe_source", detail: "export marker" });
    await read_log_entries();
    await open_log_export_overlay();
    expect(document.querySelector("textarea")?.value).toContain("export marker");
  });

  test("`Ctrl+Shift+F` or `Cmd+Shift+F` opens the log's export on any page, in a full-page overlay.", async () => {
    const { create_navigate } = await import("@src/app_router");
    const { install_log_export_hotkey, is_log_export_overlay_open } = await import("@src/diagnostics/log_export_overlay");
    install_log_export_hotkey();
    const app_root = document.createElement("div");
    document.body.append(app_root);
    const navigate = create_navigate(app_root);
    const opened_on_every_page = [];
    for (const route of [{ name: "preload" }, { name: "config_hub" }, { name: "appearance" }] as const) {
      navigate(route);
      for (const modifier of ["ctrlKey", "metaKey"] as const) {
        const was_closed_before = !is_log_export_overlay_open();
        press_key(document, { key: "F", shiftKey: true, [modifier]: true });
        const is_in_the_body = document.querySelector(".log-export-overlay")?.parentElement === document.body;
        opened_on_every_page.push(was_closed_before && is_log_export_overlay_open() && is_in_the_body);
        press_key(document, { key: "Escape" });
      }
    }
    const overlay_rule = rule_body_of(read_source(join(source_root, "styles", "log_export_overlay.css")), ".log-export-overlay {");
    expect({
      opened_on_every_page,
      covers_the_viewport: overlay_rule.includes("position: fixed") && overlay_rule.includes("inset: 0"),
    }).toEqual({ opened_on_every_page: [true, true, true, true, true, true], covers_the_viewport: true });
  });

  test("The overlay copies the log to the clipboard.", async () => {
    log_to_browser_store_only();
    const copied_texts: string[] = [];
    const clipboard = {
      writeText: async (copied_text: string) => {
        copied_texts.push(copied_text);
      },
    };
    Object.defineProperty(navigator, "clipboard", { value: clipboard, configurable: true });
    const { log_uncaught_error } = await import("@src/diagnostics/file_log");
    const { open_log_export_overlay } = await import("@src/diagnostics/log_export_overlay");
    const { current_UI_strings } = await import("@src/localisation/current_UI_strings");
    log_uncaught_error({ source: "probe_source", detail: "clipboard marker" });
    await read_log_entries();
    await open_log_export_overlay();
    button_labelled(document, current_UI_strings().log_export.copy).click();
    await vi.waitFor(() => expect(copied_texts.length).toBe(1));
    expect(copied_texts[0]).toContain("clipboard marker");
  });

  test("The overlay saves the log as a file.", async () => {
    log_to_browser_store_only();
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    const saved_blobs: Blob[] = [];
    const download_names: string[] = [];
    Object.defineProperty(URL, "createObjectURL", {
      value: (blob: Blob) => {
        saved_blobs.push(blob);
        return "blob:probe";
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(URL, "revokeObjectURL", { value: () => {}, configurable: true, writable: true });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      download_names.push(this.download);
    });
    const { log_uncaught_error } = await import("@src/diagnostics/file_log");
    const { open_log_export_overlay } = await import("@src/diagnostics/log_export_overlay");
    const { current_UI_strings } = await import("@src/localisation/current_UI_strings");
    log_uncaught_error({ source: "probe_source", detail: "file marker" });
    await read_log_entries();
    await open_log_export_overlay();
    button_labelled(document, current_UI_strings().log_export.save_to_file).click();
    expect({
      saved_text_holds_the_entry: (await saved_blobs[0]?.text())?.includes("file marker"),
      media_type: saved_blobs[0]?.type,
      file_extension: download_names[0]?.split(".").at(-1),
    }).toEqual({ saved_text_holds_the_entry: true, media_type: "text/markdown", file_extension: "md" });
  });

  test("The Configuration hub opens the same overlay with a button.", async () => {
    const { render_config_hub_page } = await import("@src/pages/config_hub_page");
    const { install_log_export_hotkey } = await import("@src/diagnostics/log_export_overlay");
    const { current_UI_strings } = await import("@src/localisation/current_UI_strings");
    install_log_export_hotkey();
    press_key(document, { key: "F", shiftKey: true, ctrlKey: true });
    const overlay_from_the_hotkey = document.querySelector(".log-export-overlay")?.outerHTML;
    press_key(document, { key: "Escape" });
    const closed_before_the_hub = document.querySelector(".log-export-overlay") === null;
    const mount_point = document.createElement("div");
    document.body.append(mount_point);
    render_config_hub_page(mount_point, vi.fn());
    button_labelled(mount_point, current_UI_strings().config_hub.diagnostics_log).click();
    const overlay_from_the_hub = document.querySelector(".log-export-overlay")?.outerHTML;
    expect({
      closed_before_the_hub,
      hub_opened_an_overlay: overlay_from_the_hub !== undefined,
      same_overlay: overlay_from_the_hub === overlay_from_the_hotkey,
    }).toEqual({ closed_before_the_hub: true, hub_opened_an_overlay: true, same_overlay: true });
  });

  test("The overlay opens even when the app failed to render.", async () => {
    const { install_log_export_hotkey, is_log_export_overlay_open } = await import("@src/diagnostics/log_export_overlay");
    const { render_storage_failure_notice } = await import("@src/storage_failure_notice");
    install_log_export_hotkey();
    const app_root = document.createElement("div");
    document.body.append(app_root);
    const opened_after_each_failure = [];
    for (const show_failure of [() => app_root.replaceChildren(), () => render_storage_failure_notice(app_root, "stored data probe failure")]) {
      show_failure();
      const was_closed_before = !is_log_export_overlay_open();
      press_key(document, { key: "F", shiftKey: true, ctrlKey: true });
      const overlay = document.querySelector(".log-export-overlay");
      const is_outside_the_app_root = overlay?.parentElement === document.body && !app_root.contains(overlay);
      opened_after_each_failure.push(was_closed_before && is_log_export_overlay_open() && is_outside_the_app_root);
      press_key(document, { key: "Escape" });
    }
    expect(opened_after_each_failure).toEqual([true, true]);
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
  test("Otis's replies render through one pipeline.", async () => {
    const { create_conversation } = await import("@src/storage/conversation_store");
    const { commit_conversation_turn } = await import("@src/storage/conversation_turn_commit");
    const { set_active_conversation_id } = await import("@src/storage/active_conversation_id_store");
    const { available_intents } = await import("@src/otis/otis_prose_layers");
    const { render_conversation_page } = await import("@src/pages/conversation_page");
    const { render_markdown_to_safe_html } = await import("@src/markdown/render_markdown");
    const intent = available_intents[0];
    if (intent === undefined) throw new Error("the build offers no conversation intent");
    const reply = String.raw`**bold** and ![a picture](https://example.org/picture.png) and $\frac{a}{b}$ <script>probe()</script>`;
    const messages: Message_param[] = [
      { role: "user", content: "probe prompt" },
      { role: "assistant", content: [{ type: "text", text: reply }] },
    ];
    await create_conversation({ conversation_id: "conversation_shown", intent_id: intent.intent_id, conversation_opening: { role: "user", content: "opening" } });
    const turn = { turn_id: "turn_shown", intent_id: intent.intent_id, user_prompt: "probe prompt", turn_status: "complete", created_at: new Date().toISOString(), messages, message_id: "msg_shown" } as const;
    await commit_conversation_turn({ conversation_id: "conversation_shown", turn, tool_results: [], staged_steps: [] });
    set_active_conversation_id("conversation_shown");
    const mount_point = document.createElement("div");
    document.body.append(mount_point);
    render_conversation_page(mount_point, vi.fn());
    await vi.waitFor(() => expect(mount_point.querySelector(".otis-reply")?.innerHTML ?? "").not.toBe(""), { timeout: 15_000 });
    const shown = mount_point.querySelector(".otis-reply")?.innerHTML ?? "";
    expect({
      page_shows_the_pipeline_output: shown === normalised_html(render_markdown_to_safe_html(reply)),
      script_survives: shown.includes("<script"),
    }).toEqual({ page_shows_the_pipeline_output: true, script_survives: false });
  });

  test("Every other markdown text shown inside the app renders through the same pipeline.", async () => {
    const { default: DOMPurify } = await import("dompurify");
    const sanitise = vi.spyOn(DOMPurify, "sanitize");
    const { render_appearance_page } = await import("@src/pages/appearance_page");
    const { render_onboarding_step } = await import("@src/pages/onboarding/onboarding");
    const appearance_mount = document.createElement("div");
    const meeting_mount = document.createElement("div");
    document.body.append(appearance_mount, meeting_mount);
    render_appearance_page(appearance_mount, vi.fn());
    render_onboarding_step(meeting_mount, vi.fn(), "meet_otis");
    await vi.waitFor(() => expect(meeting_mount.querySelector("h1")).not.toBeNull(), { timeout: 15_000 });
    const pipeline_outputs = sanitise.mock.results.map((result) => normalised_html(String(result.value)));
    const preview = appearance_mount.querySelector(".appearance-preview")?.innerHTML ?? "";
    const opening = meeting_mount.querySelector(".otis-reply")?.innerHTML ?? "";
    expect({
      appearance_preview_is_pipeline_output: preview !== "" && pipeline_outputs.includes(preview),
      meeting_opening_is_pipeline_output: opening !== "" && pipeline_outputs.includes(opening),
      modules_importing_markdown_it: files_importing_package("markdown-it"),
      modules_importing_dompurify: files_importing_package("dompurify"),
      modules_importing_katex: files_importing_package("katex"),
    }).toEqual({
      appearance_preview_is_pipeline_output: true,
      meeting_opening_is_pipeline_output: true,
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

  test("The pipeline is built on markdown-it, with its TeX plugin, which parses the markdown and renders it as HTML.", async () => {
    const { render_markdown_to_safe_html } = await import("@src/markdown/render_markdown");
    const beside_a_formula = await render_into_container("*em* and $a*b*c$");
    expect({
      markdown_as_html: render_markdown_to_safe_html("# Title\n\n*em* **strong**\n\n- a\n- b"),
      emphasis_elements_beside_a_formula: beside_a_formula.querySelectorAll("em").length,
      formulas_beside_emphasis: beside_a_formula.querySelectorAll(".katex").length,
    }).toEqual({
      markdown_as_html: "<h1>Title</h1>\n<p><em>em</em> <strong>strong</strong></p>\n<ul>\n<li>a</li>\n<li>b</li>\n</ul>\n",
      emphasis_elements_beside_a_formula: 1,
      formulas_beside_emphasis: 1,
    });
  });

  test("The pipeline is built on KaTeX, which typesets formulas written in LaTeX notation.", async () => {
    const container = await render_into_container(String.raw`$\frac{a}{b}$`);
    expect(container.querySelectorAll(".katex .mfrac").length).toBe(1);
  });

  test("The pipeline is built on DOMPurify, which sanitises the HTML.", async () => {
    const { default: DOMPurify } = await import("dompurify");
    const { render_markdown_to_safe_html } = await import("@src/markdown/render_markdown");
    const html_the_renderer_passes_through = `<div onclick="probe()"><script>probe()</script>kept</div>`;
    expect(render_markdown_to_safe_html(html_the_renderer_passes_through)).toBe(DOMPurify.sanitize(html_the_renderer_passes_through));
  });
});

async function install_data_helpers(): Promise<void> {
  const { install_otis_console } = await import("@src/dev/otis_console");
  const { install_storage_reset_console_helper } = await import("@src/dev/storage_reset_console_helper");
  const { install_notebook_dump_console_helper } = await import("@src/dev/notebook_dump_console_helper");
  const { install_meeting_dump_console_helper } = await import("@src/dev/meeting_dump_console_helper");
  const { install_usage_report_console_helper } = await import("@src/dev/usage_report_console_helper");
  const { install_conversation_history_console_helper } = await import("@src/dev/conversation_history_console_helper");
  install_storage_reset_console_helper();
  install_notebook_dump_console_helper();
  install_meeting_dump_console_helper();
  install_usage_report_console_helper();
  install_conversation_history_console_helper();
  install_otis_console();
}

async function store_data_that_fails_the_seam_check(): Promise<void> {
  const { conversations_store_name, meetings_store_name, notebooks_store_name } = await import("@src/storage/indexed_db");
  const { usage_records_storage_key } = await import("@src/storage/usage_records_store");
  await store_raw_records({
    [notebooks_store_name]: [{ notebook_id: "notebook", pages: { notebook_probe_page: 5 } }],
    [meetings_store_name]: [{ meeting_kind: "meet_otis", wrapped: "yes", created_at: "", turns: [] }],
    [conversations_store_name]: [
      { conversation_id: "conversation_probe", intent_id: "", created_at: "2026-01-01T00:00:00.000Z", conversation_opening: {}, turns: [] },
    ],
  });
  window.localStorage.setItem(usage_records_storage_key, JSON.stringify([{ ledger_probe: "unreadable" }]));
}

async function text_shown_by(helper_name: string): Promise<string> {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  try {
    const returned = await helper_named(helper_name)();
    return [JSON.stringify(log.mock.calls), typeof returned === "string" ? returned : ""].join("\n");
  } catch {
    return "";
  } finally {
    log.mockRestore();
  }
}

async function install_logging_control() {
  const { create_logger, install_otis_log_console_control } = await import("@src/diagnostics/otis_log");
  const { install_otis_console } = await import("@src/dev/otis_console");
  vi.spyOn(console, "log").mockImplementation(() => {});
  install_otis_log_console_control();
  install_otis_console();
  const logging = otis_console_object().logging as { on(): void; off(): void };
  return { create_logger, logging };
}

describe("Console helpers", () => {
  test("The app offers helpers in the browser console, all under one name, `otis`.", async () => {
    const snapshot = await boot_snapshot_of({ dev: true });
    expect({
      new_window_properties: snapshot.new_window_properties,
      helpers_are_offered: snapshot.helper_names.length > 0,
    }).toEqual({ new_window_properties: ["otis"], helpers_are_offered: true });
  });

  test("Typing `otis` in the console shows every helper the running build offers.", async () => {
    const { install_otis_console, register_otis_console } = await import("@src/dev/otis_console");
    install_otis_console();
    const shown_at_the_start = Object.keys(otis_console_object());
    register_otis_console({ early_helper: () => 1 });
    register_otis_console({ late_helper: () => 2 });
    expect({ shown_at_the_start, shown_later: Object.keys(otis_console_object()) }).toEqual({
      shown_at_the_start: [],
      shown_later: ["early_helper", "late_helper"],
    });
  });

  test("Some helpers exist in every build, the hosted one included.", async () => {
    const hosted = await boot_snapshot_of({ dev: false });
    const dev = await boot_snapshot_of({ dev: true });
    expect({
      hosted_helpers: hosted.helper_names,
      dev_offers_every_hosted_helper: hosted.helper_names.every((name) => dev.helper_names.includes(name)),
    }).toEqual({ hosted_helpers: ["dump_meetings", "dump_notebook", "logging", "tabula_rasa"], dev_offers_every_hosted_helper: true });
  });

  test("Other helpers exist only on the dev server.", async () => {
    const hosted = await boot_snapshot_of({ dev: false });
    const dev = await boot_snapshot_of({ dev: true });
    expect(dev.helper_names.filter((name) => !hosted.helper_names.includes(name))).toEqual([
      "list_anthropic_models",
      "list_anthropic_models_abbreviated",
      "list_conversations",
      "usage_export",
      "usage_report",
      "usage_reset",
    ]);
  });

  test("The helpers stand outside the app.", () => {
    const helper_modules = source_files().filter((path) => path.endsWith("_console_helper.ts"));
    const importers_of_helper_modules = source_files()
      .filter((path) => path.endsWith(".ts"))
      .filter((path) => value_specifiers_of(read_source(path)).some((specifier) => specifier.endsWith("_console_helper")));
    expect({
      helper_modules_exist: helper_modules.length > 0,
      modules_importing_a_helper: importers_of_helper_modules.map(relative_source_path),
    }).toEqual({ helper_modules_exist: true, modules_importing_a_helper: ["src/main.ts"] });
  });

  test("The helpers read stored data directly, outside the storage seam.", async () => {
    await install_data_helpers();
    await store_data_that_fails_the_seam_check();
    const { register_storage_failure_handler } = await import("@src/storage/seam/storage_failure");
    const seam_failures = vi.fn();
    register_storage_failure_handler(seam_failures);
    const seam_failures_per_helper: Record<string, number> = {};
    for (const helper_name of ["dump_notebook", "dump_meetings", "list_conversations", "usage_export", "usage_report"]) {
      seam_failures.mockClear();
      await text_shown_by(helper_name);
      seam_failures_per_helper[helper_name] = seam_failures.mock.calls.length;
    }
    expect(seam_failures_per_helper).toEqual({ dump_notebook: 0, dump_meetings: 0, list_conversations: 0, usage_export: 0, usage_report: 0 });
  });

  test("The helpers also show data that fails the storage seam's check.", async () => {
    await install_data_helpers();
    await store_data_that_fails_the_seam_check();
    expect({
      dump_notebook: (await text_shown_by("dump_notebook")).includes("notebook_probe_page"),
      dump_meetings: (await text_shown_by("dump_meetings")).includes("meet_otis"),
      list_conversations: (await text_shown_by("list_conversations")).includes("conversation_probe"),
      usage_export: (await text_shown_by("usage_export")).includes("ledger_probe"),
    }).toEqual({ dump_notebook: true, dump_meetings: true, list_conversations: true, usage_export: true });
  });

  test("A failure inside a helper is reported in the console it was typed into.", async () => {
    await install_data_helpers();
    vi.spyOn(indexedDB, "open").mockImplementation(() => {
      throw new Error("probe open failure");
    });
    const reported = await Promise.resolve()
      .then(() => helper_named("dump_notebook")())
      .then(
        () => "the helper finished",
        (failure: unknown) => (failure instanceof Error ? failure.message : String(failure)),
      );
    expect(reported).toBe("probe open failure");
  });

  test("When a helper fails, the running app stays as it is.", async () => {
    await install_data_helpers();
    await store_data_that_fails_the_seam_check();
    const { install_storage_failure_halt } = await import("@src/storage_failure_halt");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const app_root = document.createElement("div");
    document.body.append(app_root);
    const running_app = "<p>running app</p>";
    const app_after_failure: Record<string, boolean> = {};
    for (const helper_name of ["list_conversations", "usage_export", "usage_report"]) {
      app_root.innerHTML = running_app;
      install_storage_failure_halt(app_root);
      await text_shown_by(helper_name);
      app_after_failure[helper_name] = app_root.innerHTML === running_app;
    }
    app_root.innerHTML = running_app;
    install_storage_failure_halt(app_root);
    const open_failure = vi.spyOn(indexedDB, "open").mockImplementation(() => {
      throw new Error("probe open failure");
    });
    await text_shown_by("dump_notebook");
    open_failure.mockRestore();
    app_after_failure["dump_notebook"] = app_root.innerHTML === running_app;
    expect(app_after_failure).toEqual({ list_conversations: true, usage_export: true, usage_report: true, dump_notebook: true });
  });

  test("`otis.logging.on()` switches on the console log stream.", async () => {
    const { create_logger, logging } = await install_logging_control();
    logging.off();
    const log = vi.mocked(console.log);
    log.mockClear();
    create_logger("realms").log("while off");
    logging.on();
    create_logger("realms").log("while on");
    expect(log.mock.calls).toEqual([["[otis:realms]", "while on"]]);
  });

  test("The lines of the console log stream are tagged by channel, such as `[otis:realms]`.", async () => {
    const { create_logger, logging } = await install_logging_control();
    logging.on();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const log = vi.mocked(console.log);
    log.mockClear();
    create_logger("realms").log("first line");
    create_logger("tools").warn("second line");
    expect([log.mock.calls[0]?.[0], warn.mock.calls[0]?.[0]]).toEqual(["[otis:realms]", "[otis:tools]"]);
  });

  test("`otis.logging.off()` switches the console log stream off.", async () => {
    const { create_logger, logging } = await install_logging_control();
    logging.on();
    const log = vi.mocked(console.log);
    log.mockClear();
    create_logger("realms").log("while on");
    logging.off();
    create_logger("realms").log("while off");
    expect(log.mock.calls).toEqual([["[otis:realms]", "while on"]]);
  });

  test("The choice made with `otis.logging.on()` or `otis.logging.off()` is stored, so it survives a reload.", async () => {
    const { logging: first_logging } = await install_logging_control();
    first_logging.on();
    vi.resetModules();
    const after_on = (await import("@src/diagnostics/otis_log")).is_logging_enabled();
    vi.stubEnv("MODE", "production");
    vi.resetModules();
    const { logging: second_logging } = await install_logging_control();
    second_logging.off();
    vi.resetModules();
    const after_off = (await import("@src/diagnostics/otis_log")).is_logging_enabled();
    expect([after_on, after_off]).toEqual([true, false]);
  });

  test("After a confirmation, `otis.tabula_rasa()` deletes every localStorage entry whose name starts with the storage prefix `otis_dio_`.", async () => {
    await install_data_helpers();
    vi.spyOn(console, "log").mockImplementation(() => {});
    const { storage_prefix } = await import("@src/storage/storage_prefix");
    const { write_theme } = await import("@src/storage/preference_store");
    write_theme("dark");
    window.localStorage.setItem(`${storage_prefix}other_entry`, "app entry");
    window.localStorage.setItem("entry_of_another_app", "foreign entry");
    window.localStorage.setItem("Otis_dio_wrong_case", "foreign entry");
    vi.stubGlobal("confirm", vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true));
    await helper_named("tabula_rasa")();
    const kept_after_decline = Object.keys(window.localStorage).sort();
    await helper_named("tabula_rasa")();
    expect({ kept_after_decline, kept_after_confirmation: Object.keys(window.localStorage).sort() }).toEqual({
      kept_after_decline: ["Otis_dio_wrong_case", "entry_of_another_app", "otis_dio_other_entry", "otis_dio_theme"],
      kept_after_confirmation: ["Otis_dio_wrong_case", "entry_of_another_app"],
    });
  });

  test("After a confirmation, `otis.tabula_rasa()` deletes every IndexedDB database whose name starts with the storage prefix `otis_dio_`.", async () => {
    await install_data_helpers();
    vi.spyOn(console, "log").mockImplementation(() => {});
    for (const name of ["otis_dio_first", "otis_dio_second", "database_of_another_app"]) await create_database(name);
    vi.stubGlobal("confirm", vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true));
    await helper_named("tabula_rasa")();
    const kept_after_decline = await database_names();
    await helper_named("tabula_rasa")();
    expect({ kept_after_decline, kept_after_confirmation: await database_names() }).toEqual({
      kept_after_decline: ["database_of_another_app", "otis_dio_first", "otis_dio_second"],
      kept_after_confirmation: ["database_of_another_app"],
    });
  });

  test("`otis.tabula_rasa()` exists in every build.", async () => {
    const hosted = await boot_snapshot_of({ dev: false });
    const dev = await boot_snapshot_of({ dev: true });
    expect([hosted.tabula_rasa_type, dev.tabula_rasa_type]).toEqual(["function", "function"]);
  });
});

describe("Testing", () => {
  test("The tests run on Vitest.", () => {
    expect(process.env.VITEST).toBe("true");
  });

  test("The tests run in jsdom, a simulated browser.", () => {
    expect(navigator.userAgent).toContain("jsdom");
  });

  test("A shared setup file, `tests/setup.ts`, runs before the test files.", () => {
    expect(resize_observer_at_load).toBe("function");
  });

  test("`tests/setup.ts` stubs the browser features jsdom lacks.", () => {
    const element = document.createElement("div");
    const observer = new ResizeObserver(() => {});
    observer.observe(element);
    observer.unobserve(element);
    observer.disconnect();
    const dialog = document.createElement("dialog");
    const close_events: string[] = [];
    dialog.addEventListener("close", () => close_events.push("close"));
    dialog.showModal();
    const opened = dialog.open;
    dialog.close();
    expect({
      canvas_context: document.createElement("canvas").getContext("2d"),
      dialog_opened: opened,
      dialog_closed: !dialog.open,
      close_events: close_events.length,
    }).toEqual({ canvas_context: null, dialog_opened: true, dialog_closed: true, close_events: 1 });
  });

  test("The test functions are available without imports.", () => {
    expect([typeof describe, typeof test, typeof expect, typeof vi]).toEqual(["function", "function", "function", "object"]);
  });

  test("`fake-indexeddb/auto` provides IndexedDB inside jsdom.", async () => {
    const stored = await new Promise<unknown>((resolve_read, reject_read) => {
      const open_request = indexedDB.open("roundtrip_database", 1);
      open_request.onupgradeneeded = () => {
        open_request.result.createObjectStore("records");
      };
      open_request.onsuccess = () => {
        const database = open_request.result;
        const transaction = database.transaction("records", "readwrite");
        transaction.objectStore("records").put("stored value", "key");
        const read_request = transaction.objectStore("records").get("key");
        read_request.onsuccess = () => {
          database.close();
          resolve_read(read_request.result);
        };
        read_request.onerror = () => reject_read(read_request.error);
      };
      open_request.onerror = () => reject_read(open_request.error);
    });
    expect({ present_when_the_file_loaded: indexed_database_at_load, stored }).toEqual({ present_when_the_file_loaded: "object", stored: "stored value" });
  });
});
