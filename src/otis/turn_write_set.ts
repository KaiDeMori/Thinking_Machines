import {
  apply_staged_history_writes,
  to_storage_step,
  type Staged_history_write,
} from "../conversation_history/staged_history_writes";
import {
  read_conversation_history_snapshot,
  type Conversation_history_snapshot,
} from "../conversation_history/conversation_history_snapshot";
import type {
  Category_target,
  Conversation_history_write_effect,
} from "../conversation_history/conversation_history_write_tools";
import { build_category_record } from "../storage/conversation_category_store";
import { delete_notebook_page_step, write_notebook_page_step } from "../storage/notebook_store";
import { write_person_information_step } from "../storage/person_information_store";
import type { Storage_transaction_step } from "../storage/seam/database_seam";
import type { Notebook_effect } from "./notebook_tools";
import { direct_otis_tool_storage, type Otis_tool_storage } from "./otis_tool_storage";

// One staged write of the turn, in the order Otis's tool calls produced it — staged_steps() replays this same order as store steps.
type Staged_turn_write =
  | { kind: "notebook_write"; page_title: string; content: string }
  | { kind: "notebook_delete"; page_title: string }
  | { kind: "person_information"; content: string }
  | { kind: "history"; write: Staged_history_write };

export interface Turn_write_set extends Otis_tool_storage {
  read_history_snapshot(active_conversation_id: string | null): Promise<Conversation_history_snapshot>;
  stage_history_effect(effect: Conversation_history_write_effect): void;
  staged_steps(): Storage_transaction_step[];
}

// One ordered list holds every staged write of a turn, a conversation turn or a meeting turn, across the notebook, person information, and conversation history, so a read inside the turn can see the turn's own writes and staged_steps can replay the whole turn at commit time. A meeting turn stages no history write, because it composes no history bundle.
export function create_turn_write_set(): Turn_write_set {
  const staged_writes: Staged_turn_write[] = [];
  // The stores are read once per turn; every read lays the staged writes over that one reading.
  let notebook_pages_reading: Promise<Record<string, string>> | null = null;
  let person_information_reading: Promise<string> | null = null;
  let history_snapshot_reading: {
    active_conversation_id: string | null;
    snapshot: Promise<Conversation_history_snapshot>;
  } | null = null;

  async function read_notebook_pages(): Promise<Record<string, string>> {
    notebook_pages_reading ??= direct_otis_tool_storage.read_notebook_pages();
    const pages = { ...(await notebook_pages_reading) };
    for (const write of staged_writes) {
      if (write.kind === "notebook_write") {
        pages[write.page_title] = write.content;
      } else if (write.kind === "notebook_delete") {
        delete pages[write.page_title];
      }
    }
    return pages;
  }

  async function apply_notebook_effect(effect: Notebook_effect): Promise<void> {
    if (effect.kind === "write") {
      staged_writes.push({ kind: "notebook_write", page_title: effect.page_title, content: effect.content });
    } else if (effect.kind === "delete") {
      staged_writes.push({ kind: "notebook_delete", page_title: effect.page_title });
    }
  }

  async function read_person_information(): Promise<string> {
    person_information_reading ??= direct_otis_tool_storage.read_person_information();
    let content = await person_information_reading;
    for (const write of staged_writes) {
      if (write.kind === "person_information") content = write.content;
    }
    return content;
  }

  async function write_person_information(content: string): Promise<void> {
    staged_writes.push({ kind: "person_information", content });
  }

  async function read_history_snapshot(
    active_conversation_id: string | null,
  ): Promise<Conversation_history_snapshot> {
    if (history_snapshot_reading === null || history_snapshot_reading.active_conversation_id !== active_conversation_id) {
      history_snapshot_reading = {
        active_conversation_id,
        snapshot: read_conversation_history_snapshot(active_conversation_id),
      };
    }
    const snapshot = await history_snapshot_reading.snapshot;
    const history_writes = staged_writes.flatMap((write) => (write.kind === "history" ? [write.write] : []));
    return apply_staged_history_writes(snapshot, history_writes);
  }

  // A "new" category target is resolved into a record at staging time and staged as its own creation, so a later tool call in the same turn — its read going through read_history_snapshot — finds the category by name as "existing".
  function stage_category_target(target: Category_target): string {
    if (target.kind === "existing") return target.category_id;
    const category = build_category_record(target.name);
    staged_writes.push({ kind: "history", write: { kind: "create_category", category } });
    return category.category_id;
  }

  function stage_history_effect(effect: Conversation_history_write_effect): void {
    switch (effect.kind) {
      case "taxonomize": {
        const category_id = stage_category_target(effect.category);
        staged_writes.push({
          kind: "history",
          write: {
            kind: "taxonomize",
            conversation_id: effect.conversation_id,
            taxonomy_fields: { title: effect.title, summary: effect.summary, category_id },
            taxonomized_at: new Date().toISOString(),
          },
        });
        return;
      }
      case "move": {
        const category_id = stage_category_target(effect.category);
        staged_writes.push({
          kind: "history",
          write: { kind: "move", conversation_ids: effect.conversation_ids, category_id },
        });
        return;
      }
      case "rename_category":
        staged_writes.push({
          kind: "history",
          write: { kind: "rename_category", category_id: effect.category_id, new_name: effect.new_name },
        });
        return;
      case "none":
        return;
    }
  }

  function staged_steps(): Storage_transaction_step[] {
    return staged_writes.map((write) => {
      switch (write.kind) {
        case "notebook_write":
          return write_notebook_page_step(write.page_title, write.content);
        case "notebook_delete":
          return delete_notebook_page_step(write.page_title);
        case "person_information":
          return write_person_information_step(write.content);
        case "history":
          return to_storage_step(write.write);
      }
    });
  }

  return {
    read_notebook_pages,
    apply_notebook_effect,
    read_person_information,
    write_person_information,
    read_history_snapshot,
    stage_history_effect,
    staged_steps,
  };
}
