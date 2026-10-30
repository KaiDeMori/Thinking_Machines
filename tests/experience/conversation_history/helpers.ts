import { IDBFactory } from "fake-indexeddb";

import type { Message } from "@src/anthropic/anthropic_types";
import type { Navigate } from "@src/app_router";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import { render_home_page } from "@src/pages/home_page";
import { create_category, type Stored_conversation_category } from "@src/storage/conversation_category_store";
import {
  create_conversation,
  read_conversation_by_id,
  taxonomize_conversation,
  type Stored_conversation,
  type Stored_turn,
} from "@src/storage/conversation_store";
import { commit_conversation_turn } from "@src/storage/conversation_turn_commit";
import { fixed_action_slot } from "@src/ui/fixed_actions";

// Only a test file can call vi.mock, so each test file here mocks the model seam it needs and resets its own fakes.

export const test_API_key = "sk-ant-test-key";
const fixed_action_positions = ["top_left", "top_right", "bottom_left", "bottom_centre", "bottom_right"] as const;

// A fresh element per test, read through the live binding.
export let mount_point: HTMLElement;

export function set_clock(iso: string): void {
  vi.setSystemTime(new Date(iso));
}

// Measured on the performance clock, which the fake Date leaves alone.
export async function wait_until(condition: () => boolean | Promise<boolean>, description: string): Promise<void> {
  const started_at = performance.now();
  while (performance.now() - started_at < 15_000) {
    if (await condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  throw new Error(`Timed out waiting for ${description}.`);
}

export function must_find<Found>(found: Found | null | undefined, description: string): Found {
  if (found === null || found === undefined) throw new Error(`Expected to find ${description}.`);
  return found;
}

export function prepare_a_fresh_browser(): void {
  // Only Date is faked: stored timestamps become exact and ordered by the test, while fake-indexeddb and the polling keep running on real timers.
  vi.useFakeTimers({ toFake: ["Date"] });
  set_clock("2026-01-01T00:00:00.000Z");
  vi.stubGlobal("indexedDB", new IDBFactory());
  localStorage.clear();
  vi.spyOn(console, "log").mockImplementation(() => {});
  mount_point = document.createElement("div");
  document.body.append(mount_point);
  // The fixed-action layer outlives every page, so each test starts with empty slots.
  for (const position of fixed_action_positions) fixed_action_slot(position).replaceChildren();
}

export function clean_up_after_the_test(): void {
  mount_point.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
}

export interface Seeded_turn {
  user_prompt: string;
  reply: string;
}

interface Seed_parts {
  created_at: string;
  turns?: Seeded_turn[];
  taxonomized?: { title: string; summary: string; category: Stored_conversation_category };
}

export function stored_turn_of(seeded: Seeded_turn, created_at: string, intent_id: string): Stored_turn {
  return {
    turn_id: crypto.randomUUID(),
    intent_id,
    user_prompt: seeded.user_prompt,
    turn_status: "complete",
    created_at,
    messages: [
      { role: "user", content: seeded.user_prompt },
      { role: "assistant", content: [{ type: "text", text: seeded.reply }] },
    ],
    message_id: `msg_${crypto.randomUUID()}`,
  };
}

export async function read_stored(conversation_id: string): Promise<Stored_conversation> {
  return must_find(await read_conversation_by_id(conversation_id), `the stored conversation ${conversation_id}`);
}

export async function append_seeded_turn(conversation_id: string, seeded: Seeded_turn, created_at: string): Promise<void> {
  const conversation = await read_stored(conversation_id);
  await commit_conversation_turn({
    conversation_id,
    turn: stored_turn_of(seeded, created_at, conversation.intent_id),
    tool_results: [],
    staged_steps: [],
  });
}

export async function seed_category(name: string, created_at: string): Promise<Stored_conversation_category> {
  set_clock(created_at);
  return create_category(name);
}

export async function seed_conversation(parts: Seed_parts): Promise<Stored_conversation> {
  set_clock(parts.created_at);
  const conversation_id = crypto.randomUUID();
  await create_conversation({
    conversation_id,
    intent_id: "discuss",
    conversation_opening: render_conversation_opening(),
    settings: { model: "claude-opus-5" },
  });
  for (const seeded of parts.turns ?? []) {
    await append_seeded_turn(conversation_id, seeded, parts.created_at);
  }
  if (parts.taxonomized) {
    set_clock(parts.created_at);
    await taxonomize_conversation(conversation_id, {
      title: parts.taxonomized.title,
      summary: parts.taxonomized.summary,
      category_id: parts.taxonomized.category.category_id,
    });
  }
  return read_stored(conversation_id);
}

export function model_message(parts: { content: unknown[]; stop_reason: string }): Message {
  return {
    id: `msg_${crypto.randomUUID()}`,
    type: "message",
    role: "assistant",
    model: "claude-haiku-4-5-20251001",
    content: parts.content,
    stop_reason: parts.stop_reason,
    stop_sequence: null,
    usage: { input_tokens: 10, output_tokens: 5 },
  } as unknown as Message;
}

export type Shelf_entry =
  | { kind: "category_header"; element: HTMLButtonElement }
  | { kind: "row"; title: string; delete_button: HTMLButtonElement };

export async function show_home(): Promise<void> {
  render_home_page(mount_point, vi.fn<Navigate>());
  await wait_until(() => mount_point.querySelector(".home-shelf") !== null, "the shelf on Home");
}

export function read_shelf(): Shelf_entry[] {
  const shelf = must_find(mount_point.querySelector<HTMLElement>(".home-shelf"), "the shelf");
  return Array.from(shelf.children, (child): Shelf_entry => {
    if (child instanceof HTMLButtonElement && child.classList.contains("home-shelf__category-name")) {
      return { kind: "category_header", element: child };
    }
    if (child instanceof HTMLElement && child.classList.contains("home-shelf__row")) {
      return {
        kind: "row",
        title: must_find(child.querySelector(".home-shelf__title"), "the row title").textContent ?? "",
        delete_button: must_find(child.querySelector<HTMLButtonElement>(".home-shelf__delete"), "the delete control"),
      };
    }
    throw new Error(`Unexpected shelf child: ${child.outerHTML}`);
  });
}
