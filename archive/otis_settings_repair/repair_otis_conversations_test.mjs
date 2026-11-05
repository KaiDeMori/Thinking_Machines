import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { resolveObjectURL } from "node:buffer";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const snippet_text = readFileSync(new URL("./repair_otis_conversations.js", import.meta.url), "utf8");
const Async_function = (async () => {}).constructor;

const local_storage_items = { otis_dio_otis_model: "claude-fable-5-1" };
const downloads = [];
globalThis.window = globalThis;
globalThis.localStorage = { getItem: (key) => local_storage_items[key] ?? null };
globalThis.document = {
  createElement: () => ({ click() { downloads.push({ href: this.href, download: this.download }); }, remove() {} }),
  body: { append() {} },
};
const original_console_table = console.table;
const reports = [];
console.table = (rows) => { reports.push(rows); original_console_table(rows); };

const request_result = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

function open_app_database() {
  return new Promise((resolve, reject) => {
    const open_request = indexedDB.open("otis_dio_personal_data", 1);
    open_request.onupgradeneeded = () => {
      const conversations = open_request.result.createObjectStore("conversations", { keyPath: "conversation_id" });
      conversations.createIndex("by_category", "category_id");
    };
    open_request.onsuccess = () => resolve(open_request.result);
    open_request.onerror = () => reject(open_request.error);
  });
}

async function put_records(records) {
  const database = await open_app_database();
  const transaction = database.transaction("conversations", "readwrite");
  for (const record of records) transaction.objectStore("conversations").put(record);
  await new Promise((resolve) => { transaction.oncomplete = resolve; });
  database.close();
}

async function read_records() {
  const database = await open_app_database();
  const records = await request_result(database.transaction("conversations").objectStore("conversations").getAll());
  database.close();
  return records;
}

async function read_by_category(category_id) {
  const database = await open_app_database();
  const records = await request_result(
    database.transaction("conversations").objectStore("conversations").index("by_category").getAll(category_id),
  );
  database.close();
  return records;
}

const turn = {
  turn_id: "t1",
  intent_id: "i1",
  user_prompt: "hi",
  turn_status: "complete",
  created_at: "2026-10-01T10:00:00.000Z",
  messages: [{ role: "user", content: "hi" }, { role: "assistant", content: [{ type: "text", text: "hello" }] }],
  message_id: "msg_1",
  request_tokens: 1200,
  cache_TTL: "5m",
};
const conversation_without_settings = {
  conversation_id: "c_old",
  intent_id: "i1",
  created_at: "2026-10-01T09:59:00.000Z",
  conversation_opening: { role: "user", content: "opening" },
  turns: [turn],
  title: "Old one",
  category_id: "cat_1",
};
const conversation_with_settings = {
  conversation_id: "c_new",
  intent_id: "i1",
  created_at: "2026-11-01T09:00:00.000Z",
  conversation_opening: { role: "user", content: "opening" },
  settings: { model: "claude-sonnet-5-5" },
  turns: [],
};
const conversation_with_empty_model = {
  conversation_id: "c_empty_model",
  intent_id: "i1",
  created_at: "2026-10-02T09:00:00.000Z",
  conversation_opening: { role: "user", content: "opening" },
  settings: { model: "" },
  turns: [turn],
};
const { message_id, ...turn_without_message_id } = turn;
const conversation_with_broken_turn = {
  conversation_id: "c_broken_turn",
  intent_id: "i1",
  created_at: "2026-10-03T09:00:00.000Z",
  conversation_opening: { role: "user", content: "opening" },
  turns: [turn_without_message_id],
};
const original_records = [
  conversation_without_settings,
  conversation_with_settings,
  conversation_with_empty_model,
  conversation_with_broken_turn,
];
await put_records(original_records);
const by_id = (records) => Object.fromEntries(records.map((record) => [record.conversation_id, record]));

console.log("\n# check run");
await new Async_function(snippet_text)();
assert.deepEqual(by_id(await read_records()), by_id(original_records), "the check run must write nothing");
assert.equal(downloads.length, 1);
assert.match(downloads[0].download, /^otis_conversations_backup_.*\.json$/);
const backup = JSON.parse(await resolveObjectURL(downloads[0].href).text());
assert.deepEqual(by_id(backup), by_id(original_records), "the backup must hold every record as stored");
assert.equal(reports.at(-1).find((row) => row.conversation_id === "c_old").problems, "settings");

console.log("\n# repair run");
await globalThis.repair_otis_conversations(true);
assert.equal(downloads.length, 2, "the repair run downloads its own backup before writing");
const repaired = by_id(await read_records());
assert.deepEqual(repaired.c_old, { ...conversation_without_settings, settings: { model: "claude-fable-5-1" } });
assert.deepEqual(repaired.c_new, conversation_with_settings);
assert.deepEqual(repaired.c_empty_model, { ...conversation_with_empty_model, settings: { model: "claude-fable-5-1" } });
assert.deepEqual(repaired.c_broken_turn, { ...conversation_with_broken_turn, settings: { model: "claude-fable-5-1" } });
assert.deepEqual((await read_by_category("cat_1")).map((record) => record.conversation_id), ["c_old"]);
const problems_after_repair = Object.fromEntries(reports.at(-1).map((row) => [row.conversation_id, row.problems]));
assert.deepEqual(problems_after_repair, {
  c_old: "none",
  c_new: "none",
  c_empty_model: "none",
  c_broken_turn: "turns[0].message_id",
});

console.log("\n# fallback model");
local_storage_items.otis_dio_otis_model = "claude-retired-1";
await put_records([{ ...conversation_without_settings, conversation_id: "c_old_2" }]);
await globalThis.repair_otis_conversations(true);
assert.deepEqual((by_id(await read_records())).c_old_2.settings, { model: "claude-opus-5-5" });

console.log("\n# wrong tab");
globalThis.indexedDB = new IDBFactory();
await assert.rejects(globalThis.repair_otis_conversations(), /No "otis_dio_personal_data" database in this tab/);
const databases_after_refusal = await indexedDB.databases();
console.log("databases after refusal:", JSON.stringify(databases_after_refusal));
assert.ok(
  !databases_after_refusal.some((database) => database.name === "otis_dio_personal_data" && database.version > 0),
  "the refusal must not leave a database behind",
);

console.log("\nall assertions passed");
