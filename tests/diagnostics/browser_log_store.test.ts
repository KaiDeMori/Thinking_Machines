import "fake-indexeddb/auto";

import { describe, it, expect } from "vitest";

import {
  append_log_entry_to_browser_store,
  read_browser_log_as_markdown,
  render_log_entries_as_markdown,
} from "@src/diagnostics/browser_log_store";

describe("browser_log_store — render_log_entries_as_markdown", () => {
  it("renders no entries as an empty string", () => {
    expect(render_log_entries_as_markdown([])).toBe("");
  });

  it("puts one heading before a run of entries sharing a key and keeps the entries verbatim", () => {
    const markdown = render_log_entries_as_markdown([
      { key: "conversation-1", text: "## t1 · turn_start\n\n" },
      { key: "conversation-1", text: "## t2 · turn_outcome · reply_ready\n\n" },
    ]);
    expect(markdown).toBe(
      "# conversation-1\n\n## t1 · turn_start\n\n## t2 · turn_outcome · reply_ready\n\n",
    );
  });

  it("starts a new heading at every change of key, including a return to an earlier key", () => {
    const markdown = render_log_entries_as_markdown([
      { key: "onboarding", text: "a\n\n" },
      { key: "meet_otis", text: "b\n\n" },
      { key: "onboarding", text: "c\n\n" },
    ]);
    expect(markdown).toBe("# onboarding\n\na\n\n# meet_otis\n\nb\n\n# onboarding\n\nc\n\n");
  });
});

describe("browser_log_store — the log database", () => {
  it("names the database otis_dio_log once an entry has been written and read back", async () => {
    append_log_entry_to_browser_store("key_a", "text_a");
    await read_browser_log_as_markdown();
    const names = (await indexedDB.databases()).map((database) => database.name);
    expect(names).toContain("otis_dio_log");
  });
});
