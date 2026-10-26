import "fake-indexeddb/auto";

import * as typescript from "typescript";

import { create_category, read_all_categories } from "@src/storage/conversation_category_store";
import {
  append_turn_step,
  create_conversation,
  mark_turn_revealed,
  read_all_conversations,
  read_conversation_by_id,
  type Stored_turn,
} from "@src/storage/conversation_store";
import { build_custom_style_record, put_custom_style, read_all_custom_styles } from "@src/storage/custom_style_store";
import { read_folded_categories, set_category_folded } from "@src/storage/folded_categories_store";
import { conversations_store_name, meetings_store_name, tool_results_store_name } from "@src/storage/indexed_db";
import { append_meeting_turn_step, read_meeting } from "@src/storage/meeting_store";
import { read_notebook, write_notebook_page } from "@src/storage/notebook_store";
import { read_person_information, write_person_information } from "@src/storage/person_information_store";
import { run_storage_transaction_steps } from "@src/storage/seam/database_seam";
import { Storage_failure } from "@src/storage/seam/storage_failure";
import {
  put_tool_results_step,
  read_tool_results_for_turns,
  to_stored_tool_results,
  type Stored_tool_result_outcome,
} from "@src/storage/tool_result_store";
import { append_usage_record, read_usage_records, type Usage_record } from "@src/storage/usage_records_store";

import {
  clear_all_storage,
  reset_storage_around_every_test,
  sample_meeting_turn,
  sample_opening,
  sample_timestamp,
  snapshot_storage,
} from "./helpers";

reset_storage_around_every_test();

const source_file_texts = import.meta.glob<string>("/src/**/*.ts", { query: "?raw", import: "default", eager: true });

interface Parsed_source_file {
  path: string;
  identifiers: ReadonlySet<string>;
  member_names: ReadonlySet<string>;
}

function parse_source_file(path: string, text: string): Parsed_source_file {
  const source_file = typescript.createSourceFile(path, text, typescript.ScriptTarget.Latest);
  const identifiers = new Set<string>();
  const member_names = new Set<string>();
  const visit = (node: typescript.Node): void => {
    if (typescript.isIdentifier(node)) identifiers.add(node.text);
    if (typescript.isPropertyAccessExpression(node)) member_names.add(node.name.text);
    typescript.forEachChild(node, visit);
  };
  visit(source_file);
  return { path, identifiers, member_names };
}

let parsed_source_files_cache: Parsed_source_file[] | undefined;

function parsed_source_files(): Parsed_source_file[] {
  parsed_source_files_cache ??= Object.entries(source_file_texts).map(([path, text]) =>
    parse_source_file(path.slice(1), text),
  );
  return parsed_source_files_cache;
}

const browser_storage_identifiers = new Set([
  "localStorage",
  "sessionStorage",
  "indexedDB",
  "open_personal_data_database",
  "run_write_transaction",
]);
const reading_member_names = new Set(["getItem", "key", "get", "getAll", "getAllKeys", "count", "openCursor", "databases"]);
const writing_member_names = new Set(["setItem", "removeItem", "clear", "put", "add", "delete", "deleteDatabase"]);

const allowed_file_outside_the_seam = "src/backup/persisted_state_transfer.ts";
const allowed_directories_outside_the_seam = ["src/diagnostics/", "src/dev/"];

// A property name alone cannot tell a Map from an object store, so a file only counts when it also names a browser storage API.
function files_outside_the_seam_using(member_names: ReadonlySet<string>): string[] {
  return parsed_source_files()
    .filter((file) => !file.path.startsWith("src/storage/seam/"))
    .filter((file) => file.path !== allowed_file_outside_the_seam)
    .filter((file) => !allowed_directories_outside_the_seam.some((directory) => file.path.startsWith(directory)))
    .filter((file) =>
      [...file.identifiers].some(
        (identifier) => browser_storage_identifiers.has(identifier) || /^IDB[A-Z]/.test(identifier),
      ),
    )
    .filter((file) => [...file.member_names].some((name) => member_names.has(name)))
    .map((file) => file.path)
    .sort();
}

// The scans compare their findings with an empty list, so they would also pass over no file at all. The seam's own file, found under the path form the scans filter on, is their canary.
const seam_file_the_scans_must_find = "src/storage/seam/local_storage_seam.ts";

function scanned_source_paths(): string[] {
  return parsed_source_files().map((file) => file.path);
}

type Write_outcome =
  | "refused"
  | "refused_but_changed_storage"
  | "failed_otherwise"
  | "stored_and_readable"
  | "stored_but_unreadable";

interface Write_case {
  name: string;
  attempt: () => unknown;
  read_back: () => unknown;
  written_value: unknown;
}

// Every case writes a value that the reader of the same entry or record cannot read, so the seam is expected to refuse it.
const write_cases: Write_case[] = [
  // The one case that reaches write_JSON_entry; the other cases reach mutate_JSON_entry or the record writes.
  {
    name: "folded categories",
    attempt: () => set_category_folded("", true),
    read_back: read_folded_categories,
    written_value: [""],
  },
  {
    name: "usage ledger",
    attempt: () => append_usage_record({} as Usage_record),
    read_back: read_usage_records,
    written_value: [{}],
  },
  {
    name: "conversation",
    attempt: () =>
      create_conversation({
        conversation_id: "",
        intent_id: "discuss",
        conversation_opening: sample_opening,
        settings: { model: "claude-opus-5" },
      }),
    read_back: read_all_conversations,
    written_value: [],
  },
  { name: "category", attempt: () => create_category(""), read_back: read_all_categories, written_value: [] },
  {
    name: "notebook",
    attempt: () => write_notebook_page("Page one", 42 as unknown as string),
    read_back: read_notebook,
    written_value: null,
  },
  {
    name: "person information",
    attempt: () => write_person_information(42 as unknown as string),
    read_back: read_person_information,
    written_value: 42,
  },
  {
    name: "meeting",
    attempt: () =>
      run_storage_transaction_steps({
        store_names: [meetings_store_name],
        steps: [
          append_meeting_turn_step({
            meeting_kind: "meet_otis",
            turn: { ...sample_meeting_turn, wraps: "yes" as unknown as boolean },
            closes_meeting: false,
          }),
        ],
      }),
    read_back: () => read_meeting("meet_otis"),
    written_value: null,
  },
  {
    name: "custom style",
    attempt: () =>
      put_custom_style(
        build_custom_style_record({
          style_id: "style_one",
          world_id: "world_one",
          display_name: "Style one",
          hotkey: undefined,
          created_at: sample_timestamp,
          image_blob: "not_a_blob" as unknown as Blob,
          settings: {},
        }),
      ),
    read_back: read_all_custom_styles,
    written_value: [],
  },
  {
    name: "tool results",
    attempt: () =>
      run_storage_transaction_steps({
        store_names: [tool_results_store_name],
        steps: [
          put_tool_results_step(
            to_stored_tool_results("turn_one", [
              {
                tool_use_id: "use_one",
                tool_name: "tool_one",
                result: { outcome: "unknown" } as unknown as Stored_tool_result_outcome,
              },
            ]),
          ),
        ],
      }),
    read_back: () => read_tool_results_for_turns(["turn_one"]),
    written_value: null,
  },
];

async function outcome_of_write(write_case: Write_case): Promise<Write_outcome> {
  await clear_all_storage();
  const before = JSON.stringify(await snapshot_storage());
  let failure: unknown;
  try {
    await write_case.attempt();
  } catch (caught) {
    failure = caught;
  }
  const storage_unchanged = JSON.stringify(await snapshot_storage()) === before;
  if (failure instanceof Storage_failure) return storage_unchanged ? "refused" : "refused_but_changed_storage";
  if (failure !== undefined) return "failed_otherwise";
  try {
    const read_back = await write_case.read_back();
    return JSON.stringify(read_back) === JSON.stringify(write_case.written_value)
      ? "stored_and_readable"
      : "stored_but_unreadable";
  } catch {
    return "stored_but_unreadable";
  }
}

async function observe_write_outcomes(): Promise<Record<string, Write_outcome>> {
  const outcomes: Record<string, Write_outcome> = {};
  for (const write_case of write_cases) outcomes[write_case.name] = await outcome_of_write(write_case);
  return outcomes;
}

const turn_created_at = "2026-02-01T10:00:00.000Z";

function kept_turn(turn_id: string, turn_status: Stored_turn["turn_status"] = "complete"): Stored_turn {
  return {
    turn_id,
    intent_id: "discuss",
    user_prompt: `prompt of ${turn_id}`,
    turn_status,
    created_at: turn_created_at,
    messages: [{ role: "user", content: `prompt of ${turn_id}` }],
    message_id: `message of ${turn_id}`,
  };
}

describe("The storage seam", () => {
  test("Every read of personal data passes through one layer, the storage seam, in `src/storage/seam/`; the Backup restore, the diagnostics log and the dev tools are the only readers outside it.", () => {
    expect(scanned_source_paths()).toContain(seam_file_the_scans_must_find);
    expect(files_outside_the_seam_using(reading_member_names)).toEqual([]);
  });

  test("Every write of personal data passes through one layer, the storage seam, in `src/storage/seam/`; the Backup restore, the diagnostics log and the dev tools are the only writers outside it.", () => {
    expect(scanned_source_paths()).toContain(seam_file_the_scans_must_find);
    expect(files_outside_the_seam_using(writing_member_names)).toEqual([]);
  });

  test("The storage seam checks every structured value on every write, so a value can only be written in a shape it can be read back in", async () => {
    expect(await observe_write_outcomes()).toEqual(
      Object.fromEntries(write_cases.map((write_case) => [write_case.name, "refused"])),
    );
  });

  test("A stored turn keeps its request size when its conversation is written again, and a turn stored without a request size stays without one.", async () => {
    const conversation_id = "conversation_one";
    const turn_without_request_size = kept_turn("turn_without_request_size");
    // Ready to reveal, because mark_turn_revealed writes the conversation only for such a turn.
    const turn_with_request_size: Stored_turn = {
      ...kept_turn("turn_with_request_size", "ready_to_reveal"),
      request_tokens: 123456,
    };
    await create_conversation({
      conversation_id,
      intent_id: "discuss",
      conversation_opening: sample_opening,
      settings: { model: "claude-opus-5" },
    });
    await run_storage_transaction_steps({
      store_names: [conversations_store_name],
      steps: [
        append_turn_step(conversation_id, turn_without_request_size),
        append_turn_step(conversation_id, turn_with_request_size),
      ],
    });
    // toStrictEqual, because toEqual does not tell an absent request_tokens from one that holds undefined.
    expect((await read_conversation_by_id(conversation_id))?.turns).toStrictEqual([
      turn_without_request_size,
      turn_with_request_size,
    ]);
    await mark_turn_revealed(conversation_id, turn_with_request_size.turn_id);
    expect((await read_conversation_by_id(conversation_id))?.turns).toStrictEqual([
      turn_without_request_size,
      { ...turn_with_request_size, turn_status: "complete" },
    ]);
  });
});
