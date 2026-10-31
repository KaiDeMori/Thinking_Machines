// A paragraph boundary, then the whitespace after a sentence end with its closing quote or bracket, then any whitespace: the order the cuts are tried in. Each match is whitespace alone, so the halves keep every character that is spoken.
const boundaries: readonly RegExp[] = [/\n[ \t]*\n/g, /(?<=[.!?…]["»”)]?)[ \t\n]+/g, /\s+/g];

/**
 * Halves one speech piece the endpoint refused for its length: at the paragraph boundary nearest its middle,
 * else at the sentence end nearest its middle, else at the whitespace nearest its middle, and nowhere else.
 * Null for a piece with no such cut, so the caller fails the reading instead of cutting a word.
 */
export function halve_piece(piece: string): [string, string] | null {
  for (const boundary of boundaries) {
    const halves = cut_nearest_the_middle(piece, boundary);
    if (halves) return halves;
  }
  return null;
}

function cut_nearest_the_middle(piece: string, boundary: RegExp): [string, string] | null {
  const middle = piece.length / 2;
  let nearest: [string, string] | null = null;
  let nearest_distance = Number.POSITIVE_INFINITY;
  for (const match of piece.matchAll(boundary)) {
    const start = match.index ?? 0;
    const first = piece.slice(0, start).trimEnd();
    const second = piece.slice(start + match[0].length).trimStart();
    if (first === "" || second === "") continue;
    const distance = Math.abs(start + match[0].length / 2 - middle);
    if (distance < nearest_distance) {
      nearest = [first, second];
      nearest_distance = distance;
    }
  }
  return nearest;
}
