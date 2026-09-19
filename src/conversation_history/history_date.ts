// The local calendar date in ISO order, for every rendering the model reads: unambiguous across languages, and the person's own day rather than UTC's.
export function format_history_date(created_at: string): string {
  const date = new Date(created_at);
  if (Number.isNaN(date.getTime())) return created_at;
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}
