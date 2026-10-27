export interface Calm_chapter {
  number: number;
  level: number;
  title: string;
  path: string[];
  first_line: number;
  last_line: number;
  word_count: number;
}

export interface Calm_text_index {
  lines: string[];
  chapters: Calm_chapter[];
}

export type Calm_chapter_lookup = { kind: "found"; chapter: Calm_chapter } | { kind: "refused"; text: string };

export type Calm_text_change = { kind: "changed"; text: string; result: string } | { kind: "refused"; text: string };

export const toc_page_size = 100;
export const find_hit_limit = 10;
export const find_context_words = 5;
export const grep_lines_limit = 10;
export const grep_texts_limit = 20;
export const grep_context_characters = 60;

const before_first_heading_title = "(before the first heading)";
const no_headings_title = "(no headings)";
const index_cache_limit = 32;
const heading_pattern = /^(#{1,6})\s+(.*\S)\s*$/;
const fence_pattern = /^\s{0,3}(```|~~~)/;

const index_cache = new Map<string, Calm_text_index>();

export function index_calm_text(text: string): Calm_text_index {
  const cached = index_cache.get(text);
  if (cached) return cached;
  const index = build_index(text);
  if (index_cache.size >= index_cache_limit) {
    const oldest = index_cache.keys().next().value;
    if (oldest !== undefined) index_cache.delete(oldest);
  }
  index_cache.set(text, index);
  return index;
}

function build_index(text: string): Calm_text_index {
  const lines = text.split(/\r?\n/);
  const headings: { level: number; title: string; line: number }[] = [];
  let in_fence = false;
  lines.forEach((line, line_index) => {
    if (fence_pattern.test(line)) {
      in_fence = !in_fence;
      return;
    }
    if (in_fence) return;
    const match = heading_pattern.exec(line);
    if (match) headings.push({ level: match[1]!.length, title: heading_title(match[2]!), line: line_index });
  });

  const chapters: Calm_chapter[] = [];
  const first_heading_line = headings[0]?.line ?? lines.length;
  const preamble_words = count_words(lines.slice(0, first_heading_line));
  if (headings.length > 0 && preamble_words > 0) {
    chapters.push({
      number: 1,
      level: 0,
      title: before_first_heading_title,
      path: [before_first_heading_title],
      first_line: 0,
      last_line: first_heading_line - 1,
      word_count: preamble_words,
    });
  }
  const ancestors: { level: number; title: string }[] = [];
  headings.forEach((heading, heading_index) => {
    const closing = headings.slice(heading_index + 1).find((later) => later.level <= heading.level);
    const last_line = (closing?.line ?? lines.length) - 1;
    while (ancestors.length > 0 && ancestors[ancestors.length - 1]!.level >= heading.level) ancestors.pop();
    const path = [...ancestors.map((ancestor) => ancestor.title), heading.title];
    ancestors.push({ level: heading.level, title: heading.title });
    chapters.push({
      number: chapters.length + 1,
      level: heading.level,
      title: heading.title,
      path,
      first_line: heading.line,
      last_line,
      word_count: count_words(lines.slice(heading.line, last_line + 1)),
    });
  });
  if (chapters.length === 0) {
    chapters.push({
      number: 1,
      level: 0,
      title: no_headings_title,
      path: [no_headings_title],
      first_line: 0,
      last_line: lines.length - 1,
      word_count: count_words(lines),
    });
  }
  return { lines, chapters };
}

function heading_title(raw: string): string {
  return raw
    .replace(/\s+#+\s*$/, "")
    .replace(/[`*]/g, "")
    .trim();
}

function count_words(lines: readonly string[]): number {
  let count = 0;
  for (const line of lines) count += line.split(/\s+/).filter((word) => word !== "").length;
  return count;
}

function render_path(chapter: Calm_chapter): string {
  return chapter.path.join(" > ");
}

export function find_calm_chapter(index: Calm_text_index, titles: readonly string[]): Calm_chapter_lookup {
  if (titles.length === 0) return { kind: "refused", text: "A title path or an @number names the chapter." };
  const only = titles[0]!;
  if (titles.length === 1 && /^@\d+$/.test(only)) {
    const number = Number(only.slice(1));
    const chapter = index.chapters.find((candidate) => candidate.number === number);
    if (chapter) return { kind: "found", chapter };
    return {
      kind: "refused",
      text: `There is no chapter ${only}; the toc shows @1 to @${index.chapters.length}.`,
    };
  }
  const own_title = titles[titles.length - 1]!;
  const parents = titles.slice(0, -1);
  const candidates = index.chapters.filter(
    (candidate) => candidate.title === own_title && parents_in_order(candidate.path.slice(0, -1), parents),
  );
  if (candidates.length === 1) return { kind: "found", chapter: candidates[0]! };
  if (candidates.length === 0) {
    return { kind: "refused", text: `No chapter titled '${titles.join(" > ")}'. The toc shows the chapters.` };
  }
  const listed = candidates.map((candidate) => `@${candidate.number} ${render_path(candidate)}`).join(", ");
  return {
    kind: "refused",
    text: `'${titles.join(" > ")}' fits ${candidates.length} chapters: ${listed}. Name more of the path, or use the @number.`,
  };
}

function parents_in_order(ancestors: readonly string[], parents: readonly string[]): boolean {
  let matched = 0;
  for (const ancestor of ancestors) {
    if (ancestor === parents[matched]) matched += 1;
  }
  return matched === parents.length;
}

function chapters_within(index: Calm_text_index, chapter: Calm_chapter): Calm_chapter[] {
  return index.chapters.filter(
    (candidate) => candidate.first_line >= chapter.first_line && candidate.last_line <= chapter.last_line,
  );
}

export function calm_toc(index: Calm_text_index, scope: Calm_chapter | null): string {
  const chapters = scope === null ? index.chapters : chapters_within(index, scope);
  const shown = chapters.slice(0, toc_page_size);
  const lines = shown.map((chapter) => {
    const indentation = "  ".repeat(Math.max(0, chapter.level - 1));
    const heading = chapter.level === 0 ? chapter.title : `${"#".repeat(chapter.level)} ${chapter.title}`;
    return `${`@${chapter.number}`.padEnd(4)} ${indentation}${heading} (${chapter.word_count} words)`;
  });
  if (chapters.length > shown.length) lines.push(`and ${chapters.length - shown.length} more`);
  return lines.join("\n");
}

export function calm_read(index: Calm_text_index, chapter: Calm_chapter): string {
  const lines = index.lines.slice(chapter.first_line, chapter.last_line + 1);
  while (lines.length > 0 && lines[lines.length - 1]!.trim() === "") lines.pop();
  return lines.join("\n");
}

function innermost_chapter_at(index: Calm_text_index, line_index: number): Calm_chapter | undefined {
  let innermost: Calm_chapter | undefined;
  for (const chapter of index.chapters) {
    if (line_index < chapter.first_line || line_index > chapter.last_line) continue;
    if (!innermost || chapter.first_line >= innermost.first_line) innermost = chapter;
  }
  return innermost;
}

function escape_regular_expression(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function calm_find(index: Calm_text_index, word: string, scope: Calm_chapter | null): string {
  const trimmed = word.trim();
  if (trimmed === "") return "A word to find is required.";
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}_])${escape_regular_expression(trimmed)}`, "iu");
  const first = scope?.first_line ?? 0;
  const last = scope?.last_line ?? index.lines.length - 1;
  const hits: string[] = [];
  let hit_count = 0;
  for (let line_index = first; line_index <= last; line_index += 1) {
    const line = index.lines[line_index]!;
    const match = pattern.exec(line);
    if (!match) continue;
    hit_count += 1;
    if (hits.length >= find_hit_limit) continue;
    const chapter = innermost_chapter_at(index, line_index);
    const before = line.slice(0, match.index).split(/\s+/).filter((part) => part !== "");
    const from_match = line.slice(match.index).split(/\s+/).filter((part) => part !== "");
    const snippet = [...before.slice(-find_context_words), ...from_match.slice(0, find_context_words + 1)].join(" ");
    hits.push(`${chapter ? `@${chapter.number}  ${render_path(chapter)}` : "@-"}: ${snippet}`);
  }
  if (hit_count === 0) return "no hits";
  if (hit_count > find_hit_limit) return `${hit_count} hits; search one chapter to see them.`;
  return hits.join("\n");
}

export function calm_write(index: Calm_text_index, chapter: Calm_chapter, new_chapter: string): Calm_text_change {
  const new_lines = new_chapter.replace(/\r?\n$/, "").split(/\r?\n/);
  if (new_lines.length === 0 || !heading_pattern.test(new_lines[0]!)) {
    return { kind: "refused", text: "The chapter starts with its heading line, in the shape calm_md_read gives it." };
  }
  const before = index.lines.slice(0, chapter.first_line);
  const after = index.lines.slice(chapter.last_line + 1);
  const needs_blank_line = after.length > 0 && new_lines[new_lines.length - 1] !== "";
  const text = [...before, ...new_lines, ...(needs_blank_line ? [""] : []), ...after].join("\n");
  const old_count = chapter.last_line - chapter.first_line + 1;
  return {
    kind: "changed",
    text,
    result: `${render_path(chapter)}: ${old_count} lines became ${new_lines.length} lines.`,
  };
}

export function calm_replace(
  index: Calm_text_index,
  chapter: Calm_chapter,
  old_text: string,
  new_text: string,
): Calm_text_change {
  if (old_text === "") return { kind: "refused", text: "An old_text to replace is required." };
  const occurrences: number[] = [];
  for (let line_index = chapter.first_line; line_index <= chapter.last_line; line_index += 1) {
    const line = index.lines[line_index]!;
    let from = 0;
    while (true) {
      const at = line.indexOf(old_text, from);
      if (at === -1) break;
      occurrences.push(line_index);
      from = at + old_text.length;
    }
  }
  if (occurrences.length === 0) {
    return { kind: "refused", text: `'${old_text}' does not occur in ${render_path(chapter)}.` };
  }
  if (occurrences.length > 1) {
    const line_numbers = occurrences.map((line_index) => line_index + 1).join(", ");
    return {
      kind: "refused",
      text: `'${old_text}' occurs ${occurrences.length} times in ${render_path(chapter)}, on lines ${line_numbers}. It has to occur once.`,
    };
  }
  const line_index = occurrences[0]!;
  const line = index.lines[line_index]!;
  const deletes_whole_line = new_text === "" && line.trim() === old_text.trim();
  const replaced_lines = deletes_whole_line ? [] : line.replace(old_text, new_text).split(/\r?\n/);
  if (line_index === chapter.first_line && chapter.level > 0 && !heading_pattern.test(replaced_lines[0] ?? "")) {
    return { kind: "refused", text: "The chapter keeps its heading line." };
  }
  const text = [...index.lines.slice(0, line_index), ...replaced_lines, ...index.lines.slice(line_index + 1)].join("\n");
  return { kind: "changed", text, result: `${render_path(chapter)}: replaced on line ${line_index + 1}.` };
}

export function compile_calm_pattern(pattern: string, case_sensitive: boolean): RegExp | { error: string } {
  if (pattern === "") return { error: "A pattern is required." };
  try {
    return new RegExp(pattern, case_sensitive ? "u" : "iu");
  } catch (caught) {
    return { error: `The pattern cannot be read: ${caught instanceof Error ? caught.message : String(caught)}` };
  }
}

export function grep_matching_lines(lines: readonly string[], pattern: RegExp): number[] {
  const matching: number[] = [];
  lines.forEach((line, line_index) => {
    if (pattern.test(line)) matching.push(line_index + 1);
  });
  return matching;
}

export function grep_what(lines: readonly string[], pattern: RegExp): string[] {
  const shown: string[] = [];
  for (let line_index = 0; line_index < lines.length && shown.length < grep_lines_limit; line_index += 1) {
    const line = lines[line_index]!;
    const match = pattern.exec(line);
    if (!match) continue;
    const start = Math.max(0, match.index - grep_context_characters);
    const end = Math.min(line.length, match.index + match[0].length + grep_context_characters);
    const cut = `${start > 0 ? "..." : ""}${line.slice(start, end)}${end < line.length ? "..." : ""}`;
    shown.push(`${line_index + 1}: ${cut}`);
  }
  return shown;
}
