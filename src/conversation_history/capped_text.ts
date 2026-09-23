export type Capped_text =
  | { kind: "whole"; text: string }
  | { kind: "capped"; head: string; stored_length: number };

export type Capped_text_head = Extract<Capped_text, { kind: "capped" }>;

// The head is cut at exactly cap_length characters and never trimmed, so a note's first count always equals the cap that produced it. A null cap_length leaves every text whole.
export function cap_text(text: string, cap_length: number | null): Capped_text {
  const trimmed = text.trim();
  if (cap_length === null || trimmed.length <= cap_length) return { kind: "whole", text: trimmed };
  return { kind: "capped", head: trimmed.slice(0, cap_length), stored_length: trimmed.length };
}

export function capped_length_note(capped: Capped_text_head): string {
  return `first ${capped.head.length} of ${capped.stored_length} characters`;
}
