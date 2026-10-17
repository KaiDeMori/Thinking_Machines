import type { Text_block_param } from "../anthropic/anthropic_types";

const message_timestamp_tag = "message_timestamp";

// The English weekdays, Sunday first as `Date.getDay` counts them: fixed strings, never a locale's, so the word is the same in every transcript whatever the selected language.
const english_weekday_names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

function two_digits(value: number): string {
  return String(value).padStart(2, "0");
}

// The browser's local time at `sent_at`, to the minute, with its offset from UTC, followed by the local weekday in English, as in `2026-10-15T00:19+02:00 Thursday`. The weekday is read from the same local Date as the date and the time, so it is the weekday of the date the block shows, never the UTC one. The time is a parameter, so a test can pass a fixed one; otis/chat_legend.md tells Otis what the block holds.
export function render_message_timestamp_block(sent_at: Date): Text_block_param {
  const minutes_ahead_of_UTC = -sent_at.getTimezoneOffset();
  const offset_sign = minutes_ahead_of_UTC < 0 ? "-" : "+";
  const offset_minutes = Math.abs(minutes_ahead_of_UTC);
  const local_date = `${sent_at.getFullYear()}-${two_digits(sent_at.getMonth() + 1)}-${two_digits(sent_at.getDate())}`;
  const local_time = `${two_digits(sent_at.getHours())}:${two_digits(sent_at.getMinutes())}`;
  const offset = `${offset_sign}${two_digits(Math.floor(offset_minutes / 60))}:${two_digits(offset_minutes % 60)}`;
  const local_weekday = english_weekday_names[sent_at.getDay()];
  return {
    type: "text",
    text: `<${message_timestamp_tag}>${local_date}T${local_time}${offset} ${local_weekday}</${message_timestamp_tag}>`,
  };
}
