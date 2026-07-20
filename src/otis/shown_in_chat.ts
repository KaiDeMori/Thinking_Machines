// The one producer of the <shown_in_chat> marker (otis/chat_legend.md, string_templating.md §
// Reserved markers) — never hand-write the tag elsewhere. Only the closing sequence is sanitized:
// an open tag embedded in content can't prematurely end the span, but a closing tag can, and
// wrapped content may be model-generated (e.g. the ruse's faulty_statement), so the reservation
// can't be guaranteed by authoring convention alone.

const shown_in_chat_open = "<shown_in_chat>";
const shown_in_chat_close = "</shown_in_chat>";

export function wrap_shown_in_chat(content: string): string {
  const sanitized = content.split(shown_in_chat_close).join("");
  return `${shown_in_chat_open}${sanitized}${shown_in_chat_close}`;
}
