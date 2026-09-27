import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

// fileURLToPath is called on the plain string, not on a URL object built with the global URL constructor: under the jsdom test environment that constructor resolves a relative reference against its own fake document location instead of the given file: base, discarding it.
const source_root = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");

interface Forbidden_pattern {
  name: string;
  pattern: RegExp;
}

const forbidden_patterns: readonly Forbidden_pattern[] = [
  { name: "localStorage", pattern: /\blocalStorage\b/ },
  { name: "sessionStorage", pattern: /\bsessionStorage\b/ },
  { name: "indexedDB", pattern: /\bindexedDB\b/ },
  { name: "an IDB type name", pattern: /\bIDB[A-Z]\w*/ },
  { name: "open_personal_data_database", pattern: /\bopen_personal_data_database\b/ },
  { name: "a Stored_ cast", pattern: /\bas\s+Stored_/ },
];

const seam_path_prefix = "src/storage/seam/";

// An entry ending in a slash covers that folder and everything under it. src/backup/ enumerates storage at runtime by design, src/diagnostics/ owns the separate log database and the logging flag, src/dev/ holds the console helpers and the gallery, and the schema module is allowed for as long as the schema stays in it.
const allowlist: readonly string[] = [
  "src/backup/",
  "src/diagnostics/",
  "src/dev/",
  "src/storage/indexed_db.ts",
];

function list_source_files(): string[] {
  return readdirSync(source_root, { recursive: true })
    .map((entry) => entry.toString().replace(/\\/g, "/"))
    .filter((entry) => entry.endsWith(".ts"))
    .map((entry) => `src/${entry}`);
}

function absolute_path_for(file_path: string): string {
  return resolve(source_root, file_path.slice("src/".length));
}

function read_source_text(file_path: string): string {
  return readFileSync(absolute_path_for(file_path), "utf8");
}

function entry_covers_file(entry: string, file_path: string): boolean {
  return entry.endsWith("/") ? file_path.startsWith(entry) : file_path === entry;
}

function is_allowlisted_file(file_path: string): boolean {
  return allowlist.some((entry) => entry_covers_file(entry, file_path));
}

function files_covered_by_entry(entry: string, source_files: readonly string[]): string[] {
  return source_files.filter((file_path) => entry_covers_file(entry, file_path));
}

function is_comment_line(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*");
}

function matching_lines(text: string, pattern: RegExp): string[] {
  return text
    .split("\n")
    .filter((line) => !is_comment_line(line))
    .filter((line) => pattern.test(line));
}

// The check's whole decision for one file, given its path under src/ and its text: every forbidden-pattern violation that text raises, or none when the path lies in the seam or the allowlist. Kept apart from the file system so the decision itself is exercised with a path and a text, never a file written to disk.
function violations_in_file(file_path: string, text: string): string[] {
  if (file_path.startsWith(seam_path_prefix)) return [];
  if (is_allowlisted_file(file_path)) return [];
  const violations: string[] = [];
  for (const forbidden_pattern of forbidden_patterns) {
    for (const line of matching_lines(text, forbidden_pattern.pattern)) {
      violations.push(`${file_path}: ${forbidden_pattern.name} — "${line.trim()}"`);
    }
  }
  return violations;
}

describe("seam_boundary", () => {
  const source_files = list_source_files();

  it("matches no forbidden pattern outside src/storage/seam/ and outside the allowlist", () => {
    const violations = source_files.flatMap((file_path) => violations_in_file(file_path, read_source_text(file_path)));
    expect(violations).toEqual([]);
  });

  it("has every allowlist entry covering at least one file on disk", () => {
    const uncovered = allowlist.filter((entry) => files_covered_by_entry(entry, source_files).length === 0);
    expect(uncovered).toEqual([]);
  });

  it("has every allowlist entry still covering a file that matches a forbidden pattern", () => {
    const unmatched: string[] = [];
    for (const entry of allowlist) {
      const matches_any = files_covered_by_entry(entry, source_files).some((file_path) => {
        const text = read_source_text(file_path);
        return forbidden_patterns.some(
          (forbidden_pattern) => matching_lines(text, forbidden_pattern.pattern).length > 0,
        );
      });
      if (!matches_any) unmatched.push(entry);
    }
    expect(unmatched).toEqual([]);
  });
});

describe("seam_boundary — the rule applied to a path and a text", () => {
  it("reports a violation for a path outside the seam and outside the allowlist", () => {
    expect(violations_in_file("src/pages/example.ts", "open_personal_data_database();")).not.toEqual([]);
  });

  it("reports no violation for an allowlisted path", () => {
    expect(violations_in_file("src/backup/example.ts", "open_personal_data_database();")).toEqual([]);
  });

  it("reports no violation for the schema module", () => {
    expect(violations_in_file("src/storage/indexed_db.ts", "open_personal_data_database();")).toEqual([]);
  });

  it("reports no violation for a path inside the seam", () => {
    expect(violations_in_file("src/storage/seam/example.ts", "open_personal_data_database();")).toEqual([]);
  });
});
