import type { UI_strings } from "./UI_strings_contract";

const shelf_date_format = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

export const UI_strings_english = {
  home: {
    page_heading: "Otis",
    configuration: "Configuration",
    start_new_topic: "Start new Topic",
    previous_topics_heading: "Previous Topics",
    untitled_topic: "Untitled Topic",
    shelf_entry: (title, created_at) => `${title} — ${shelf_date_format.format(created_at)}`,
  },
} satisfies UI_strings;
