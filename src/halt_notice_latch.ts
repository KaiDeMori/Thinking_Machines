let notice_was_claimed = false;

/**
 * Answers whether the caller may replace the application with its own halt notice.
 * The first failure is the cause and every failure behind it is a consequence, so the notice that reaches the screen first is the one that stays there.
 */
export function claim_halt_notice(): boolean {
  if (notice_was_claimed) return false;
  notice_was_claimed = true;
  return true;
}

export function release_halt_notice_claim(): void {
  notice_was_claimed = false;
}
