import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

// fileURLToPath is called on the plain string, not on a URL object built with the global URL constructor: under the jsdom test environment that constructor resolves a relative reference against its own fake document location instead of the given file: base, discarding it.
const repo_root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source_root = resolve(repo_root, "src");

const deleted_files: readonly string[] = [
  "src/storage/user_store.ts",
  "src/storage/user_deletion.ts",
  "src/pages/users_page.ts",
  "src/styles/users.css",
  "src/pages/onboarding/name_step.ts",
  "src/pages/user_appearance_page.ts",
];

const forbidden_regexes: readonly RegExp[] = [
  /\bcurrent_user\b/,
  /\bonboarding_user\b/,
  /\bStored_user\b/,
  /\busers_storage_key\b/,
  /\brender_user_appearance_page\b/,
  /\brender_users_page\b/,
  /\bto_user\b/,
  /\brender_entries_to_user\b/,
  /\bBrowser_storage_area\b/,
  /\bselect_storage_area\b/,
  /\bassert_user_records_readable\b/,
  /\bbuild_username_control\b/,
];

const forbidden_texts: readonly string[] = [
  "end-user",
  "user-tunable",
  "user-selectable",
  "user band",
  "user settings",
  "sessionStorage",
];

const excluded_prefix = "src/dev/lab/";

function list_source_files(): string[] {
  return readdirSync(source_root, { recursive: true })
    .map((entry) => entry.toString().replace(/\\/g, "/"))
    .filter((entry) => statSync(resolve(source_root, entry)).isFile())
    .map((entry) => `src/${entry}`)
    .filter((entry) => !entry.startsWith(excluded_prefix));
}

function read_source_text(file_path: string): string {
  return readFileSync(resolve(repo_root, file_path), "utf8");
}

describe("onboarding without users — deleted files", () => {
  it.each(deleted_files)("%s does not exist", (file_path) => {
    expect(existsSync(resolve(repo_root, file_path))).toBe(false);
  });

  it("src/pages/appearance_page.ts exports render_appearance_page", () => {
    expect(read_source_text("src/pages/appearance_page.ts")).toMatch(/export function render_appearance_page/);
  });
});

describe("onboarding without users — no leftover reference outside src/dev/lab/", () => {
  const source_files = list_source_files();

  it("matches none of the removed-user regular expressions", () => {
    const violations: string[] = [];
    for (const file_path of source_files) {
      const text = read_source_text(file_path);
      for (const pattern of forbidden_regexes) {
        if (pattern.test(text)) violations.push(`${file_path}: ${pattern}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("contains none of the removed-user or sessionStorage texts", () => {
    const violations: string[] = [];
    for (const file_path of source_files) {
      const text = read_source_text(file_path);
      for (const needle of forbidden_texts) {
        if (text.includes(needle)) violations.push(`${file_path}: "${needle}"`);
      }
    }
    expect(violations).toEqual([]);
  });
});
